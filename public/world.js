// The 3D camera observes a public snapshot. Picks invoke the existing Path buttons,
// which also provide keyboard, screen-reader and tabletop access to every destination.
(() => {
  'use strict';
  const {snapshot,frame,view,clamp,lerp,seatAt,hopMotion,hopFrame} = window.CelestialScene;
  const {draw,pick}=window.CelestialArt;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const read=(key,def)=>{try{return JSON.parse(localStorage.getItem('celestial-3d-'+key))??def}catch{return def}};
  const write=(key,val)=>{try{localStorage.setItem('celestial-3d-'+key,JSON.stringify(val))}catch{}};
  const standalone=typeof skywardEdition==='undefined' || skywardEdition;
  const preferred=localPlayEnabled?read('view',standalone):true;
  let mode=window.CelestialEdition.designer || (typeof preferred==='boolean'?preferred:standalone);
  let wide=false, scene=null, cam=null, lastKey='';
  let root, area, surface, button, shown=[], raf=0, lastTime=0, drag=null, pendingPaint=true;
  let yaw=.39,pitch=.48,zoom=1,ratio=1,finaleAt=null,idleTimer=null, reveals=new Map(),movements=[];
  // A discovery can be committed several hops before the traveler gets there.
  const mistLandings=new Map();
  const model=window.CelestialProfile;
  const {worldPoint,cm}=window.CelestialScene;
  let locked=false,editor=null,live=null,pinned=null;
  const editing=()=>!!live;
  // Endings are local playback. A guest can be a full shot behind the host
  // after backgrounding a phone. A closed tab never holds a room open.
  let watching=false, hiddenSince=null;
  function watchEnding(on) {
    watching=on;
    window.Skyward?.endingLock?.(on);
    if(!on)hiddenSince=null;
    else if(document.hidden && hiddenSince===null)hiddenSince=performance.now();
  }
  const [minZoom,maxZoom]=SceneProfile.cameraBounds.zoom.map(percent=>percent/100);
  const maxTilt=SceneProfile.cameraBounds.pitch[1]*Math.PI/180;
  const camera=()=>({zoom:zoom*100,yaw:yaw*180/Math.PI,pitch:pitch*180/Math.PI,locked,
    limits:SceneProfile.cameraBounds});
  function setCamera(value) {
    if(Number.isFinite(value.zoom)){zoom=value.zoom/100;locked=value.locked??true;wide=false}
    if(Number.isFinite(value.yaw))yaw=value.yaw*Math.PI/180;
    if(Number.isFinite(value.pitch))pitch=value.pitch*Math.PI/180;
    limitCamera();
  }
  const redraw=()=>{pendingPaint=true;wake()};
  function transfer(before, shepherd=null) {
    if(!scene || editing() || reduced.matches)return;
    const change=SceneProfile.gift(before,s.p);
    if(!change)return;
    // Leave time for the camera to find a distant donor before lift-off.
    const duration=model.data.giftTime+(shepherd?900:0);
    scene.gift={...change,shepherd,start:performance.now(),duration};
    wake();
  }
  function pathExchange(before) {
    if(!scene || editing() || reduced.matches)return;
    const activation=SceneProfile.guideActivation(before,s);
    if(activation){
      // The picker closes immediately, but its exact framing is still the
      // best view of both changing Paths. Hold it through the full swap cue.
      const hold=s.used===Guide.Architect && scene.fromPick && !!cam;
      if(hold)resetPan();
      scene.shine={...activation,id:s.used,start:performance.now(),duration:1050,hold};
      wake();
    }
    const change=SceneProfile.pathExchange(before,s);
    if(!change)return;
    const move=movements[change.mover??change.i];
    const now=performance.now();
    // A personal offering leaves the hand on contact. Allies send their light
    // ahead, so the flight reaches its endpoint (80%) on that same frame.
    const landing=change.mover!=null && move?.count ? move.end-move.pause-move.recovery : move?.end;
    let start=Math.max(now,landing||0),duration=model.data.giftTime;
    if(change.aid && move?.count){
      // For a short Martyr rescue, let the light leave the donor before the
      // first hop. Keep the approved stride and the final footfall sound.
      const lead=change.aid==='martyr'?Math.max(0,.8*duration-(landing-now)):0;
      move.start+=lead;move.end+=lead;
      const impact=landing+lead;
      duration=Math.min(duration+900,(impact-now)/.8);
      start=impact-.8*duration;
    }
    scene.exchange={...change,start,duration};
    redraw();
  }
  // Only a committed trip can delay a decision. Reseating, Undo and Studio
  // rehearsals also move pawns but are never player actions.
  function beginTravel(player) {
    const move=movements[player];
    if(!scene || editing() || reduced.matches || !move?.count)return;
    move.deciding=true;
    setTravelPending(true);
    wake();
  }
  function syncTravel(now,restoreFocus=false) {
    const pending=!editing() && !reduced.matches &&
      (scene.arrival?.opening || movements.some(m=>m.deciding && now<m.end));
    setTravelPending(pending,restoreFocus);
  }
  // Reactions also wait for effects that don't delay a game decision. Include
  // the pause between hops, recovery, and the complete Guide flight after a landing.
  function scriptedAnimation(now=performance.now()) {
    return !!(scene && !editing() && !reduced.matches &&
      (scene.arrival || scene.gift || scene.exchange || scene.shine ||
       reveals.size || mistLandings.size || movements.some(m=>m.end>now)));
  }
  function stepSounds(cues) {
    const move=movements[s.a];
    if(!scene || editing() || reduced.matches || !move?.count)return false;
    if(move.fall?move.count===1:move.count!==cues.length)return false;
    beginFootfalls(move,cues);
    wake();
    return true;
  }
  // Keep saved sprite IDs stable. Display them in the same order as journey setup.
  const originalLooks=[1,3,2,0];
  const originalName=look=>defaults(4)[originalLooks.indexOf(look)];
  const savedLooks=read('travelers',[]);
  const localStyles=originalLooks.map((d,i)=>window.CelestialWardrobe?.restore(savedLooks?.[i],d)??d);
  const styles=localStyles.slice();
  const tileAt=n=>document.querySelector('.board .tile[data-x="'+n+'"]');
  // Panning changes the camera's world-space aim, never an island or a token.
  // Keep the same projection for terrain, billboards, Studio dragging and picks.
  const held=new Set();
  let pan=null, centered=false, pendingPick=null;
  // Fit only the current movement decision. The player's lens lives separately
  // so a long roll never writes its wider view into the following turn.
  let routeFit=false;
  let partyWidth=0, partyInset=0, partyBox=null, tray=null, stageTop=1, measureParty=true;
  function layout(){measureParty=true;wake()}
  function resetPan() {
    cancelPick();
    held.clear();pan=null;centered=false;
    document.body.classList.toggle('freeCamera',false);
  }
  function focus() {
    if(!scene || drag?.tile)return;
    shotStart=null;
    toggleAll(false);
    centered=true;
    highlight(null);
  }
  // The first shot must stay anchored to Origin. Later star choices and
  // Studio rehearsals retain all their usual camera controls.
  const panLocked=()=>!editing() && (scene?.opening || scene?.arrival?.opening || scene?.epilogue);
  function lookAt(side) {
    if(!scene || editing() || scene.epilogue || drag)return;
    lookAtPoint(worldPoint(side<0?-scene.dark:scene.light));
  }
  function followTraveler(i) {
    if(!scene?.pawns[i] || editing() || scene.epilogue || drag)return;
    // A book is a camera bookmark only. The normal handoff still resets
    // this aim when a traveler moves or the game passes to the next seat.
    lookAtPoint(seatAt(scene,i));
  }
  function lookAtPoint([x,y,z]) {
    if(panLocked())return;
    shotStart=null;
    toggleAll(false);
    pan={x,y,z};
    document.body.classList.toggle('freeCamera',true);
    highlight(null);
  }
  function panBy(right,up) {
    if(!cam || !scene || panLocked() || !(right||up))return;
    if(scene.shine)scene.shine.hold=false;
    if(!pan) {
      const origin=view(cam,0,0);
      pan={x:origin.x,y:origin.y,z:origin.z};
      document.body.classList.toggle('freeCamera',true);
      shotStart=null;
    }
    // Invert a screen displacement on the board's vertical plane. A horizontal
    // swipe stays level even when viewing the route from a tilted angle.
    const unit=ratio*cam.distance/cam.focal;
    const stride=cm*model.data.stride,rise=cm*model.data.rise;
    const xs=scene.nodes.map(node=>worldPoint(node.n)[0]);
    // Freeze both horizontal stops at the closest lens. Zooming out
    // reveals more sky without allowing the aim to drift beyond either end.
    const closestUnit=ratio/(surface.layers[0].height*baseScale()*maxZoom);
    const margin=closestUnit*area.clientWidth*.28;
    const x=clamp(pan.x+right*unit/Math.cos(cam.yaw),Math.min(...xs)-margin,Math.max(...xs)+margin);
    const level=x*rise/stride;
    const reach=area.clientHeight*unit*.306/Math.cos(cam.pitch);
    const y=pan.y+up*unit/Math.cos(cam.pitch)-(x-pan.x)*Math.sin(cam.yaw)*Math.tan(cam.pitch);
    pan.x=x;pan.y=clamp(y,level-reach,level+reach);
    highlight(null);
  }
  function busy() {
    const sound=$('soundPanel');
    return !scene || scene.arrival?.opening || document.hidden || mainTable.hidden || m.open || $('opening')?.open || window.CelestialReactions?.isOpen() ||
      (typeof sound?.showPopover==='function' && sound.matches(':popover-open'));
  }
  function keyPan(e) {
    const key=e.key.toLowerCase();
    if(!['w','a','s','d','f'].includes(key) || panLocked() || drag || e.defaultPrevented || e.isComposing ||
      e.metaKey || e.ctrlKey || e.altKey || busy())return;
    const target=e.composedPath?.()[0]||e.target;
    if(target?.isContentEditable || target?.matches?.('input,textarea,select,[role=textbox]'))return;
    e.preventDefault();
    if(e.repeat)return;
    cancelPick();
    if(key==='f'){focus();return}
    held.add(key);
    // Register even a short key tap delivered between two rendered frames.
    panBy(12*((key==='d')-(key==='a')),12*((key==='w')-(key==='s')));
    wake();
  }
  function advancePan(dt) {
    if(!held.size)return;
    if(busy() || drag){held.clear();return}
    const dx=held.has('d')-held.has('a'),dy=held.has('w')-held.has('s');
    const step=dt*.00074*Math.min(area.clientHeight,area.clientWidth)/(Math.hypot(dx,dy)||1);
    panBy(dx*step,dy*step);
    wake();
  }
  function toggleAll(value) {
    if(scene?.shine)scene.shine.hold=false;
    if(scene)delete scene.pickLens;
    resetPan();
    wide=value;
    $('entirePath').setAttribute('aria-pressed',String(wide));
    $('entirePath').textContent=wide?'Follow':'View all';
    document.body.classList.toggle('mapped',wide);
    wake();
  }
  function recenter() {
    toggleAll(false);
    setCamera(model.home);
  }
  // Room snapshots only paint appearances. Never write another player's
  // design into a local seat, interrupt a turn or restart an animation.
  function refreshLooks(){
    if(scene && !mainTable.hidden) {
      window.Skyward?.repaintLooks();
      redraw();
    }
    window.refreshHavenTravelers?.();
    for(const c of document.querySelectorAll('canvas[data-lobbyface]')){
      const pen=c.getContext('2d'),look=styles[+c.dataset.lobbyface];
      pen.clearRect(0,0,88,84);
      drawTraveler(pen,44,81,82,1,1,1,look);
      c.title=look.name || originalName(look);
    }
  }
  function syncLooks(room){
    originalLooks.forEach((d,i)=>{
      styles[i]=room ? window.CelestialWardrobe.restore(room.looks?.[i],d) : localStyles[i];
    });
    refreshLooks();
  }
  async function setStyle(i,look){
    if(online){
      if(!controls(i))throw Error('Choose a traveler you lead.');
      if(!session?.ready || !session.socket.connected)throw Error('Reconnecting. Try again in a moment.');
      const client=session;
      // Use the normal state broadcast, independently of the game decision queue.
      await requestRoom('appearance',{seat:i,look});
      if(client!==session || JSON.stringify(styles[i])!==JSON.stringify(look))
        throw Error('The room changed. Check your traveler and try again.');
      return;
    }
    styles[i]=localStyles[i]=look;
    write('travelers',localStyles);
    refreshLooks();
  }
  function chooseStyle(names,initial){
    const roster=Array.isArray(names)?names:scene.pawns.map(p=>p.name);
    window.CelestialWardrobe.open(roster,styles,originalLooks,originalName,setStyle,initial);
  }
  function hit(e) {
    const box=area.getBoundingClientRect();
    const x=(e.clientX-box.left)*ratio,y=(e.clientY-box.top-hover)*ratio;
    const p=pick(shown,x,y);
    if(!p || editing())return p;
    const label=p.rect;
    // The caption always inspects the Path, even before its first visit.
    if(!architectPick && !lesson && label && Math.abs(x-label.px)<=label.w/2 && Math.abs(y-label.py)<=label.h/2)
      return {...p,pathLabel:true};
    if(!p.watcher)return p;
    const b=p.watchRect,l=p.lamp;
    const badge=(b && Math.abs(x-b.px)<=b.w/2 && Math.abs(y-b.py)<=b.h/2) ||
      (l && Math.hypot(x-l.x,y-l.y)<=l.r);
    return badge?{...p,badge:true,can:false}:p;
  }
  let highlighted=null,highlightedPart='island';
  function highlight(n,label=false){
    pointAt(n,label?'label':'island');
  }
  function pointAt(n,part){
    if(!scene || (n===highlighted && part===highlightedPart))return;
    highlighted=n;
    highlightedPart=part;
    // The jewel and its caption share an inspection target, never a move.
    const landing=part==='guide'?null:n;
    window.Skyward?.previewLanding?.(landing,false,part==='label');
    for(const p of scene.nodes){
      p.hover=p.can && n===p.n && part==='island';
      p.labelHover=n===p.n && part==='label';
      p.guideHover=n===p.n && part==='guide';
    }
    for(const b of document.querySelectorAll('.landingRow button')){
      b.classList.toggle('pointed',landing!==null && Number(b.dataset.landing)===landing);
    }
    wake();
  }
  function zoomBy(factor) {
    // Convert auto-framing to a fixed lens at its current apparent magnification.
    if((wide || !locked || routeFit || scene?.pickLens) && cam && area.clientHeight){
      zoom=cam.focal/cam.distance/(surface.layers[0].height*baseScale());
    }
    routeFit=false;
    if (wide) toggleAll(false);
    locked=true;zoom*=factor;
  }
  function baseScale(){
    if(editing())return Math.min(.126,.079*area.clientWidth/Math.max(1,area.clientHeight));
    return lesson ? .091 : area.clientWidth<700&&area.clientHeight>550 ? .103 : .126;
  }
  function cameraKeys(e) {
    if(scene?.arrival?.opening || scene?.epilogue)return;
    const changes={
      ArrowLeft:()=>yaw-=.08,ArrowRight:()=>yaw+=.08,
      ArrowUp:()=>pitch+=.06,ArrowDown:()=>pitch-=.06,
      '+':()=>zoomBy(1.12),'=':()=>zoomBy(1.12),'-':()=>zoomBy(1/1.12),
      '0':recenter, Home:recenter, m:()=>toggleAll(!wide)
    };
    if (Object.hasOwn(changes,e.key)) {e.preventDefault();changes[e.key]();limitCamera()}
  }
  let shotStart=null,hover=0;
  function cinema(enter) { cancelPick();shotStart=enter?performance.now():null;pendingPaint=true;wake() }
  function limitCamera() {
    if(scene?.shine)scene.shine.hold=false;
    if(scene)delete scene.pickLens;
    cancelPick();
    shotStart=null;
    yaw=clamp(yaw,-.76,.76);pitch=clamp(pitch,.22,maxTilt);
    zoom=clamp(zoom,minZoom,maxZoom);
    editor?.sync();
    wake();
  }
  function cancelPick() {
    if(!pendingPick)return;
    clearTimeout(pendingPick.timer);
    pendingPick=null;
  }
  function selectAt(e,pressed) {
    // Capture what was under the cursor on release. The scene keeps animating
    // while a mouse click waits for the possible second press.
    const node=hit(e);
    // A moving camera must not turn a touch on a caption, another island
    // or empty sky into a move when the finger lifts.
    if(e.pointerType==='touch' && node?.can && !node.pathLabel &&
       (pressed?.n!==node.n || pressed.pathLabel || pressed.badge))return;
    const box=area.getBoundingClientRect();
    const x=(e.clientX-box.left)*ratio,y=(e.clientY-box.top-hover)*ratio;
    const person=shown.people?.find(p=>Math.abs(x-p.x)<p.size*.36 && y>p.y-p.size && y<p.y+5);
    const target=node ? tileAt(node.n) : null;
    const activate=()=>{
      // Reading a Guide never commits a landing, even on a legal destination.
      if(node?.badge) {
        if(!architectPick && !lesson)inspectWatcher(node.n);
        return;
      }
      if(node?.pathLabel){
        if(!architectPick && !lesson && target===tileAt(node.n))inspect(node.n);
        return;
      }
      if (person && !node?.can && !architectPick && window.Skyward) {window.Skyward.guideBook(person.i);return}
      if (target && target===tileAt(node.n) && !target.disabled && !target.closest('[inert]')){
        target.click();
      }
    };
    if(e.pointerType!=='mouse'){activate();return}
    const pick=pendingPick={x:e.clientX,y:e.clientY};
    pick.timer=setTimeout(()=>{
      if(pick!==pendingPick)return;
      pendingPick=null;
      if(!busy() && !editing() && !document.body.classList.contains('cleanSky'))activate();
    },320);
  }
  function cancelDrag() {
    if(!drag)return;
    if(drag.tile)editor.drop(drag.tile,true);
    drag=null;
    area.style.cursor='grab';
  }
  function pinch(prior,gap) {
    if(prior<8 || gap<8 || gap===prior || busy() || scene.epilogue)return;
    zoomBy(gap/prior);
    limitCamera();
  }
  function touchPair(touches){
    if(touches.size!==2)return null;
    const [a,b]=touches.values();
    return {x:(a.clientX+b.clientX)/2,y:(a.clientY+b.clientY)/2,
      gap:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)};
  }
  // Pointer moves arrive one finger at a time. Read both together before
  // painting so parallel drags don't briefly pinch or clip the zoom limit.
  function applyTouch(){
    if(!drag?.touchMoved)return;
    drag.touchMoved=false;
    const prev=drag.pair,now=touchPair(drag.touches);
    if(!prev || !now || busy() || scene.epilogue || !cam){drag.pair=now;return}
    // Accumulate small movements independently so a steady hand doesn't
    // switch off the automatic lens or detach the camera from the traveler.
    if(Math.abs(now.gap-prev.gap)>=Math.max(2,prev.gap*.015)){
      pinch(prev.gap,now.gap);
      prev.gap=now.gap;
    }
    const dx=now.x-prev.x,dy=now.y-prev.y;
    if(panLocked() || Math.hypot(dx,dy)>=2){
      panBy(-dx,dy);
      prev.x=now.x;prev.y=now.y;
    }
  }
  function bindCamera() {
    area.addEventListener('pointerleave',()=>highlight(null));
    area.addEventListener('contextmenu',e=>e.preventDefault());
    area.addEventListener('pointerdown',e=>{
      // Only pair contacts that started on this board. Lifting either finger
      // must never turn a pinch into a tap on the island underneath it.
      if(e.pointerType==='touch' && !e.isPrimary && drag?.touches){
        area.setPointerCapture(e.pointerId);
        drag.touches.set(e.pointerId,e);
        if(drag.tile){editor.drop(drag.tile,true);drag.tile=null}
        drag.pinching=drag.moved=true;
        drag.pair=touchPair(drag.touches);
        drag.touchMoved=false;
        return;
      }
      if (![0,1,2].includes(e.button) || !e.isPrimary) return;
      highlight(null);
      held.clear();
      const panning=e.shiftKey || e.button!==0;
      if(panning){
        e.preventDefault();
        if(panLocked()){cancelPick();return}
      }
      // Cancel on the second press, even if the button is held past the timer.
      const double=e.pointerType==='mouse' && !!pendingPick &&
        Math.hypot(e.clientX-pendingPick.x,e.clientY-pendingPick.y)<9;
      cancelPick();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,pitch,moved:false,key:scene,panning,double};
      if(e.pointerType==='touch'){
        drag.touches=new Map([[e.pointerId,e]]);
        if(!editing())drag.pressed=hit(e);
      }
      if(editing() && !drag.panning) {
        const node=hit(e);
        if(node)drag.tile=editor.grab(node,cam,ratio,surface.layers[0]);
      }
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove',e=>{
      if(e.pointerType==='touch'){
        const touches=drag?.touches;
        if(!touches?.has(e.pointerId))return;
        touches.set(e.pointerId,e);
        if(drag.pinching){
          if(touches.size===2){
            drag.touchMoved=true;
            wake();
          }
          return;
        }
      }
      if (!drag) {
        const hitNode=hit(e);
        const node=hitNode?.badge && (architectPick || lesson)?null:hitNode;
        if(node?.badge)pointAt(node.n,'guide');
        else highlight(node?.can || node?.pathLabel ? node.n : null,!!node?.pathLabel);
        const shiftPan=e.shiftKey && !panLocked();
        area.style.cursor=shiftPan || (node && editing())?'move':node?'pointer':'grab';
        const hint=shiftPan?'Drag to pan · F to focus':editing()?(node?'Drag '+node.title+' to move':'Drag the sky to orbit'):node?.badge?'Inspect '+(node.watcher==='?'?'hidden Guide':'the '+node.watcher):node?.pathLabel?'Preview '+node.title:node?tileAt(node.n)?.title:panLocked()?'Choose a Celestial to begin':'Right-drag to pan · Double-click to focus';
        if (area.title!==(hint||'')) area.title=hint||'';
        return;
      }
      if (drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if (!drag.moved && Math.hypot(dx,dy)<5) return;
      drag.moved=true; area.style.cursor='grabbing';
      if(drag.panning){
        panBy(-dx,dy);
        drag.x=e.clientX;drag.y=e.clientY;
        wake();return;
      }
      if(drag.tile){editor.move(drag.tile,dx,dy);return}
      yaw=drag.yaw+dx*.005; pitch=drag.pitch+dy*.004;
      limitCamera();
    });
    function release(e,canceled){
      if(drag?.touches){
        if(!drag.touches.has(e.pointerId))return;
        // Keep a short drag that ended between frames. Canceled input and
        // extra contacts only reset the baseline for the remaining fingers.
        if(!canceled)applyTouch();
        drag.touches.delete(e.pointerId);
        if(drag.touches.size){
          drag.pair=touchPair(drag.touches);
          drag.touchMoved=false;
          return;
        }
        if(drag.pinching)return cancelDrag();
      }
      if (drag?.id!==e.pointerId) return;
      if(canceled)return cancelDrag();
      if(editing()){
        if(drag.tile)editor.drop(drag.tile,drag.moved);
        drag=null;area.style.cursor='grab';return;
      }
      const tap=e.button===0 && !drag.panning && !drag.moved && scene===drag.key && !document.body.classList.contains?.('cleanSky');
      const {double,pressed}=drag;
      // A quick swipe can end without an intermediate pointermove.
      if(drag.touches && Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>=5)return cancelDrag();
      drag=null; area.style.cursor='grab';
      if(tap && !busy())double?focus():selectAt(e,pressed);
    }
    area.addEventListener('pointerup',e=>release(e,false));
    area.addEventListener('pointercancel',e=>release(e,true));
    area.addEventListener('lostpointercapture',e=>release(e,true));
    // Respect the browser's double-click tolerance if it is more generous.
    area.addEventListener('dblclick',e=>{
      if(e.button!==0 || !pendingPick || busy() || editing())return;
      e.preventDefault();focus();
    });
    area.addEventListener('auxclick',e=>{if(e.button===1)e.preventDefault()});
    area.addEventListener('keydown',cameraKeys);
    area.addEventListener('wheel',e=>{
      if (e.metaKey) return;
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY*.003)); limitCamera();
    },{passive:false});
    $('zoomIn3D').onclick=()=>{zoomBy(1.14);limitCamera()};
    $('zoomOut3D').onclick=()=>{zoomBy(1/1.14);limitCamera()};
    $('center3D').onclick=recenter;
    $('entirePath').onclick=()=>toggleAll(!wide);
    $('looks3D').onclick=chooseStyle;
    new ResizeObserver(()=>{measureParty=true;cam=null;wake()}).observe(area);
    reduced.addEventListener?.('change',wake);
  }

  function setView(value) {
    if(!localPlayEnabled || typeof value!=='boolean' || editing() || watching)return;
    const changed=mode!==value;
    mode=value;
    if(typeof journeyPreview==='undefined' || !journeyPreview)write('view',mode);
    for(const b of document.querySelectorAll('.viewPicker [data-view]'))
      b.setAttribute('aria-pressed',String(mode===(b.dataset.view==='skyward')));
    // Keep any open setup form, planned action and room connection intact.
    if(!changed || mainTable.hidden || !s)return;
    document.body.classList.toggle('is-world',mode);
    render(null,architectPick);
    if(!m.open && $('table').firstChild)focusDecision();
  }
  function init() {
    // Register once, including when a journey rebuilds its canvas. Capture
    // keyup across the Studio shadow root so a focus change cannot stick a key.
    document.addEventListener('keydown',keyPan,true);
    document.addEventListener('keyup',e=>held.delete(e.key.toLowerCase()),true);
    document.addEventListener('focusin',()=>held.clear());
    document.addEventListener('visibilitychange',()=>{
      held.clear();cancelPick();
      if(document.hidden){
        if(watching && hiddenSince===null)hiddenSince=performance.now();
        cancelDrag();
      }else{
        if(watching && hiddenSince!==null && finaleAt!==null)finaleAt+=performance.now()-hiddenSince;
        hiddenSince=null;
        wake();
      }
    });
    window.addEventListener('blur',()=>{held.clear();cancelPick();cancelDrag()});
    // A short object URL also works on engines which cap CSS variable lengths.
    let imageURL=window.CelestialSky;
    try {
      const encoded=imageURL.slice(imageURL.indexOf(',')+1), raw=atob(encoded);
      const bytes=new Uint8Array(raw.length);
      for(let n=0;n<raw.length;n++) bytes[n]=raw.charCodeAt(n);
      imageURL=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
    } catch { /* Direct data URLs work in environments without blob URLs. */ }
    document.documentElement.style.setProperty('--valley','url("'+imageURL+'")');
    button=$('changeView');
    if(button){
      button.hidden=!localPlayEnabled;
      if(localPlayEnabled)button.onclick=()=>setView(!mode);
    }
  }
  function mount() {
    if (root?.isConnected) return;
    root=document.createElement('section');root.id='vista';
    root.setAttribute('aria-label','Floating journey board');
    root.innerHTML='<div class="worldSky"></div>'+
      '<div class="shootingStars" aria-hidden="true"><i></i><i></i><i></i></div>'+
      '<div class="space" tabindex="0" role="group" '+
      'aria-label="3D camera. Drag or use arrow keys to turn. After the first star lands, drag with two fingers, right-drag, Shift-drag, middle-drag or use WASD to pan. Double-click or press F to focus the active traveler. Pinch, scroll or use plus and minus to zoom. Zero resets. Select any Path name to preview. Select a highlighted island to move.">'+
      '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas></div>'+
      '<div class="lens"><button id="entirePath" aria-pressed="false">View all</button>'+
      '<button id="zoomOut3D" aria-label="Zoom out" title="Zoom out">−</button>'+
      '<button id="zoomIn3D" aria-label="Zoom in" title="Zoom in">+</button>'+
      '<button id="center3D" title="Reset camera" aria-label="Reset camera">◎</button>'+
      '<button id="looks3D">Travelers</button></div>'+
      '<div id="worldTitle"></div><div class="orbitHint">Drag to turn · Right-drag to pan · Double-click to focus</div>';
    $('table').querySelector('.board').before(root);
    area=root.querySelector('.space');
    const [sky,mesh,front]=area.querySelectorAll('canvas');
    surface={layers:[sky,mesh,front],sky:sky.getContext('2d'),terrain:window.CelestialSoftware(mesh),
      front:front.getContext('2d'),base:root.querySelector('.worldSky')};
    bindCamera();
    if(window.CelestialEdition.designer){
      editor=makeDirection({
        model,camera,setCamera,redraw,
        enter(){
          resetPan();
          area.inert=false;
          live={scene,wide,finaleAt};
          drag=null;wide=false;finaleAt=null;cam=null;reveals.clear();mistLandings.clear();
          const n=scene.here;
          document.body.classList.add('editing');
          return n;
        },
        exit(){
          if(!live)return;
          resetPan();
          scene=live.scene;wide=live.wide;finaleAt=live.finaleAt;live=null;pinned=null;drag=null;
          area.inert=!!scene.epilogue;
          delete scene.gift;
          area.title='';area.style.cursor='grab';highlighted=null;highlightedPart='island';
          for(const node of scene.nodes)node.hover=node.labelHover=node.guideHover=false;
          movements=still(scene);
          document.body.classList.remove('editing');
          cam=null;redraw();
        },
        show(shot,pan,all,motion){
          if(!drag?.tile)resetPan();
          scene=shot;pinned=pan;wide=all;
          finaleAt=scene.final ? performance.now()+600 : null;
          movements=motion||still(scene);redraw();
        },
        get look(){return styles.slice()}
      });
    }
  }
  function still(shot) {
    return shot.pawns.map((p,i)=>({from:seatAt(shot,i),start:0,end:0,facing:i%2?-1:1,moved:false}));
  }
  // Teach the Skyward board from the foyer without changing the saved view.
  const isSkyward=()=>mode || !!(lesson && tutorialFromHome && !lesson.tableFallback);
  function sync(options) {
    cancelPick();
    if(editing()) editor.close();
    const on=isSkyward();
    document.body.classList.toggle('is-world',on);
    if(button){
      button.hidden=!localPlayEnabled || !!lesson;
      button.textContent=on?'Table':'Skyward';
    }
    if (!on) {watchEnding(false);setTravelPending(false);document.body.classList.toggle('starFlight',false);resetPan();window.Skyward?.release();scene=null;cam=null;shown=[];return}
    if(localPlayEnabled)return syncBoard(options);
    if($('skywardFailure').open)return skywardUnavailable();
    try {syncBoard(options)} catch(e) {
      console.error('3D board unavailable',e);
      skywardUnavailable();
    }
  }
  function syncBoard(options) {
    mount();
    const next=snapshot(options),stamp=performance.now();
    const prev=scene && scene.journey===next.journey && scene.mode===next.mode &&
      scene.pawns.length===next.pawns.length && next.turn>=scene.turn &&
      (!next.opening || scene.opening) ? scene:null;
    if(!prev){
      nextStreak=stamp+streakGaps[0];
      streakIndex=0;
      delete root.dataset.streak;
    }
    next.fromPick=!!prev?.nodes.some(node=>node.picked);
    // Selecting Paths and returning from the swap are pans. Preserve the
    // displayed scale even if a long roll already widened the current view.
    if(prev && cam && !wide && prev.turn===next.turn && prev.here===next.here){
      if(architectPick){
        next.picking=true;
        next.pickLens=prev.pickLens??{distance:cam.distance,yaw:cam.yaw};
      }else if(prev.picking)next.pickLens=prev.pickLens;
    }
    if(!prev || prev.active!==next.active || prev.here!==next.here || prev.turn!==next.turn)resetPan();
    else if(prev.phase!==next.phase)centered=false;
    const canMove=!architectPick && next.nodes.some(p=>p.can && !p.primary);
    if(!canMove)routeFit=false;
    else if(!prev || prev.turn!==next.turn || prev.active!==next.active ||
        prev.phase!==next.phase || prev.here!==next.here || prev.focus.join()!==next.focus.join()){
      resetPan();
      routeFit=true;
    }
    if(prev?.gift && stamp<prev.gift.start+prev.gift.duration && prev.turn===next.turn &&
      next.pawns.every((p,i)=>p.n===prev.pawns[i].n && p.h.join()===prev.pawns[i].h.join()))next.gift=prev.gift;
    // A quick End turn can change the active traveler before the star lands.
    const spark=prev?.arrival;
    if(spark && !reduced.matches && stamp<spark.start+spark.duration &&
      s.sky===spark.celestial && s.revealed.includes(spark.celestial))next.arrival=spark;
    const exchange=prev?.exchange;
    const shine=prev?.shine;
    if(shine && stamp<shine.start+shine.duration && next.turn===prev.turn &&
      next.here===prev.here && s.used===shine.id &&
      next.pawns[next.active].h.join()===prev.pawns[next.active].h.join()){
      next.shine=shine;
    }
    if(exchange && stamp<exchange.start+exchange.duration &&
      (exchange.mover!=null || (prev.turn===next.turn && prev.active===next.active)) &&
      next.pawns[exchange.mover??exchange.i].n===exchange.n &&
      next.pawns[exchange.i].h.join()===prev.pawns[exchange.i].h.join() &&
      next.nodes.find(p=>p.n===exchange.n)?.watcher===prev.nodes.find(p=>p.n===exchange.n)?.watcher)
      next.exchange=exchange;
    const previous = movements;
    movements=next.pawns.map((p,i)=>{
      const q=prev?.pawns[i],old=previous[i];
      if (q && q.n===p.n && old && old.end>stamp) return old;
      const moved=q && p.n!==q.n;
      const facing=moved?Math.sign(p.n-q.n):q?old.facing:p.n<0?-1:1;
      const seat=seatAt(next,i);
      const from=prev?seatAt(prev,i):seat;
      // A move resolves once. Undo and loading a practice position aren't moves.
      if(moved && !reduced.matches && prev.turn===next.turn &&
          (i!==next.active || next.phase==='done' || next.phase==='discover')){
        const fall=i===next.active && p.n<q.n ? s.landingFall : null;
        return hopMotion(from,q.n,p.n,stamp,fall,old.facing);
      }
      const shift=!moved && from.some((a,j)=>a!==seat[j]);
      return {from:moved?seat:from,start:stamp,end:stamp+(shift?31500/model.data.speed:0),facing,moved:false};
    });
    const newReveals=new Map();
    if(!prev || reduced.matches)mistLandings.clear();
    else for(const p of next.nodes){
      if(!p.found){mistLandings.delete(p.n);continue}
      if(prev.nodes.find(o=>o.n===p.n)?.found===false){
        const move=movements.find((m,i)=>m.count && next.pawns[i].n===p.n && m.end>stamp);
        if(move)mistLandings.set(p.n,move);
      }
    }
    if (prev) for (const p of next.nodes) {
      const old=prev.nodes.find(o=>o.n===p.n);
      if (!old || old.kind!==p.kind) {
        const arrival=movements.find((m,i)=>m.count>1 && next.pawns[i].n===p.n && m.end>stamp);
        newReveals.set(p.n,arrival?Math.max(stamp,arrival.end-arrival.recovery-arrival.pause-465):stamp);
      }
      else if (reveals.has(p.n)) newReveals.set(p.n,reveals.get(p.n));
    }
    reveals=newReveals;
    // Keep Origin in view for the invitation. The orbit never edits the saved lens.
    if (!prev) {
      cam=null;recenter();
    }else if(next.final!==prev.final || (wide && prev.opening && !next.opening))toggleAll(false);
    if(next.opening && !lesson)next.orbitStart=prev?.orbitStart??stamp;
    if(!next.arrival?.opening)document.body.classList.toggle('starFlight',false);
    if (!next.final || reduced.matches) finaleAt=null;
    else if (!prev || !prev.final) finaleAt=prev || online?.endingWait>0 ? stamp : null;
    // This is the journey length, independent of the identically named card.
    next.epilogue=next.final>0 && !lesson;
    if(next.epilogue){
      next.launch=prev?.epilogue?prev.launch:prev && !prev.final?lastView:null;
      drag=null;
      area.title='';
    }
    area.inert=next.epilogue;
    highlighted=null;highlightedPart='island';
    scene=next;
    if(!prev || prev.opening!==next.opening)area.title='';
    window.Skyward?.sync(next,styles);
    watchEnding(finaleAt!==null && !editing() && !lesson);
    syncTravel(stamp);
    measureParty=true;
    editor?.button();
    root.dataset.region=next.final>0?'dawn':next.final<0?'night':next.here<0?'dark':next.here>0?'light':'origin';
    $('worldTitle').textContent=next.final?(next.final>0?'Enlightenment':'The Abyss'):journeyNames[next.journey];
    pendingPaint=true;wake();
  }
  function wake() {
    if (!raf && scene && !document.hidden && !mainTable.hidden) raf=requestAnimationFrame(tick);
  }
  function tick(now) {
    raf=0;
    if (!scene || mainTable.hidden || document.hidden || !area.clientWidth || !area.clientHeight) return;
    try {paintFrame(now)} catch(e) {
      console.error('3D board unavailable',e);
      if(!localPlayEnabled)return skywardUnavailable();
      // Development and offline games retain their Table fallback.
      if(lesson)lesson.tableFallback=true;
      mode=false;sync([]);centerPaths();
    }
  }
  let launchView=null,lastView=null;
  function replayEnding() {
    if(!scene?.epilogue || editing() || watching || reduced.matches)return;
    finaleAt=performance.now();
    watchEnding(true);
    scene.launch=null;
    journeyAudio.play(['enlightenment']);
    redraw();
  }
  function followEnding(v,flight){
    const {ease,mix3}=window.CelestialScene;
    const {time,arrival,progress,gap}=flight;
    const end=flight.home?ease(clamp((time-arrival+460)/2070,0,1)):0;
    const takeoff=ease(clamp(time/1900,0,1));
    const launch=scene.launch;
    const h=v.height,w=v.width;
    // Let the camera glide steadily as the light slows over each jewel.
    // Keep the trip between the sky above and the roll of names below.
    const lead=flight.home?Math.sin(Math.PI*progress/scene.light):0;
    const track=flight.anchor||worldPoint(scene.light);
    const scale=flight.home?Math.min(h*.079,h*.327/gap,w*.15):Math.min(h*.11,w*.197);
    const aim=lerp(scale,Math.min(h*.122,w*.21),end);
    const centerX=w*(.5+.065*lead);
    const compact=Math.min(h,w)/v.pixel<600;
    const centerY=h*(flight.home?lerp(.654,.555,end):compact?.62:.59);
    const pitch=flight.home?lerp(.35,.46,end):.39;
    const yaw=flight.home?lerp(-.23,.17,end):.22;
    const begin=launch && takeoff<1;
    const q=begin?lerp(launch.focal/launch.distance*h/launch.height,aim,takeoff):aim;
    v.distance=v.focal/q;
    v.cx=begin?lerp(launch.cx*w/launch.width,centerX,takeoff):centerX;
    v.cy=begin?lerp(launch.cy*h/launch.height,centerY,takeoff):centerY;
    v.yaw=begin?lerp(launch.yaw,yaw,takeoff):yaw;
    v.pitch=begin?lerp(launch.pitch,pitch,takeoff):pitch;
    [v.x,v.y,v.z]=begin?mix3([launch.x,launch.y,launch.z],track,takeoff):track;
    v.epilogue=flight;
  }
  function startDescent(){
    resetPan();
    const star=scene.arrival;
    // Store the pose seen on the click, before the turn controls change the frame.
    star.launch=launchView;
    document.body.classList.toggle('starFlight',true);
    wake();
  }
  function followStar(v,star,now){
    const {ease,mix3}=window.CelestialScene;
    const t=clamp((now-star.start)/star.duration,0,1);
    const settle=1-ease(clamp((t-.77)/.23,0,1));
    const follow=ease(clamp(t/.26,0,1))*settle;
    const descent=clamp((t-.27)/.42,0,1);
    const a=star.launch||v;
    // Unproject the chosen star at the focal plane. This makes the leftmost
    // and rightmost stars enter from their real positions on both sky arcs.
    if(!star.source){
      const u=(star.x*a.width-a.cx)*a.distance/a.focal;
      const up=(a.cy-star.y*a.height)*a.distance/a.focal;
      const sy=Math.sin(a.yaw),cy=Math.cos(a.yaw),sp=Math.sin(a.pitch);
      star.source=[a.x+u*cy-up*sy*sp,a.y+up*Math.cos(a.pitch),a.z+u*sy+up*cy*sp];
    }
    const seat=seatAt(scene,star.player);
    const point=u=>{
      const p=mix3(star.source,seat,ease(u));
      p[1]+=.72*ease(u)+.66*Math.sin(Math.PI*u);
      return p;
    };
    const anchor=point(descent);
    const approach=(.65*ease(clamp(t/.26,0,1))+.35*ease(descent))*settle;
    // The shot is a temporary view, independent of both user zoom and pan.
    const home=ease(clamp(t/.32,0,1));
    const q=Math.min(v.height*.202,v.width*.227);
    const distance=lerp(a.distance,v.distance,home);
    v.distance=lerp(distance,Math.min(distance,v.focal/q),approach);
    v.pitch=lerp(lerp(a.pitch,v.pitch,home),.24+.14*descent,follow);
    v.yaw=lerp(lerp(a.yaw,v.yaw,home),a.yaw*.62+(star.x-.5)*.18*(1-descent),follow);
    v.cx=lerp(lerp(a.cx/a.width*v.width,v.cx,home),v.width*.5,follow);
    v.cy=lerp(lerp(a.cy/a.height*v.height,v.cy,home),v.height*(.37+.13*descent),follow);
    [v.x,v.y,v.z]=mix3(mix3([a.x,a.y,a.z],[v.x,v.y,v.z],home),anchor,follow);
    v.descent={follow,descent,point,t};
  }
  // A separate sky clock survives turn changes. Stagger the three trails
  // without consuming the game's dice randomness or queuing hidden-tab events.
  const streakGaps=[60_000,135_000,90_000,180_000,105_000];
  let nextStreak=Infinity,streakIndex=0;
  function paintFrame(now) {
    if(now>=nextStreak && !reduced.matches && !scene.final && !editing()){
      root.dataset.streak=String(1+streakIndex%3);
      nextStreak=now+streakGaps[++streakIndex%streakGaps.length];
    }
    const w=area.clientWidth,h=area.clientHeight;
    ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(1450000/(w*h)));
    const width=Math.round(w*ratio),height=Math.round(h*ratio);
    if (surface.layers[0].width!==width || surface.layers[0].height!==height) {
      for (const layer of surface.layers) {layer.width=width;layer.height=height}
      pendingPaint=true;cam=null;
    }
    const film=document.body.classList.contains?.('cleanSky');
    const unobstructed=editing() || film || scene.epilogue;
    const landscape=h<=550 && w>=540;
    if(measureParty && !unobstructed) {
      measureParty=false;
      const roster=$('company'),box=roster?.getBoundingClientRect?.();
      // Moving the roster must not drag the board with it. Keep the natural
      // framing while reserving its actual rectangle for projected labels.
      const side=box && box.width>0 && (w>=760 || landscape);
      const floating=roster?.classList?.contains?.('floating');
      partyBox=box?.width && box.height?box:null;
      // Keep both tiers of board labels clear of the sky controls and tray.
      const stage=$('table')?.querySelector?.('.stage');
      const top=stage?.getBoundingClientRect?.().top;
      stageTop=top>0?top/h:1;
      const rects=[...(stage?.querySelectorAll?.('#turnTools,.controls button,.dice,h2,.turnReadout,.openingWays')||[]),
        $('routeLens'),$('upperWest'),$('upperEast'),...(lesson?[$('lessonStrip')]:[]),
        ...($('table')?.querySelectorAll?.('.skyRow button, .skyRow .starName, .starPrompt')||[]),
        ...(architectPick ? stage?.querySelectorAll?.('.sub,.hint')||[] : [])]
        .map(el=>el?.getBoundingClientRect?.()).filter(b=>b?.width && b.height && b.height<h*.7);
      tray=rects.length?rects.map(b=>({
        px:(b.left+b.width*.5)*ratio,py:(b.top+b.height*.5)*ratio,
        w:(b.width+6)*ratio,h:(b.height+6)*ratio
      })):null;
      // The horizontal roster only occupies the lower corner. Reserve its
      // real bounds for labels without shrinking the whole board to match.
      const compact=side && h>550 && ['row','grid'].includes(roster?.dataset?.layout);
      partyWidth=side?(compact?clamp(w*.175,166,285):box.width):0;
      partyInset=side?(floating || compact?partyWidth+clamp(w*.024,16,48):w-box.left)+8:0;
    }
    const inset=unobstructed?0:partyInset*ratio;
    const shift=unobstructed?0:landscape?inset*.5:partyWidth*ratio*.4;
    const frameWidth=Math.max(.5*width,width-2*(inset-shift));
    const dt=clamp(now-lastTime,0,64);
    applyTouch();
    advancePan(dt);
    const orbit=!!(film && shotStart!==null && !reduced.matches && !drag);
    const beat=orbit?(now-shotStart)*.00026:0;
    const waiting=scene.orbitStart!=null && !unobstructed && !wide && !pan && !drag && !reduced.matches;
    const drift=waiting?Math.sin((now-scene.orbitStart)*.00043-.85)*.145:0;
    const angle=orbit?clamp(yaw+Math.sin(beat)*.31,-.72,.72):clamp(yaw+drift,-.76,.76);
    const tilt=orbit?clamp(pitch+.075*Math.sin(beat*.89),.23,.84):pitch;
    const fit=routeFit && !wide && !unobstructed;
    const goal=frame(scene,wide,angle,tilt,wide || fit?1:zoom,frameWidth,height);
    // On shorter boards the second action row needs space below the
    // island. Fit the unzoomed view into that space and ease the adjustment.
    const space=unobstructed || lesson || wide ? 0 :
      clamp((landscape?.765:w<760?.6:.705)-stageTop,0,.19);
    goal.lift=space*.56+(fit && landscape && stageTop<.72?.025:0);
    // When two rows of actions leave little room, lift the routes as a group.
    // Keep the same lens and leave manual panning alone.
    const shortStrip=fit && h<=550 && !landscape && stageTop<.65;
    if(fit && w<720 && h<=640) {
      // A landscape bottom strip needs a full line for the path name.
      const clear=shortStrip?.75:landscape?.72:.65;
      goal.lift+=clamp((clear-stageTop)*(shortStrip?.94:.8),0,shortStrip?.213:.135);
    }
    if(film && !wide) goal.distance=Math.max(goal.distance,goal.focal/(height*.151*zoom));
    if(!film){
      const phone=w<700 && h>550;
      const teaching=!!lesson;
      // Frame both levels of labels in the normal follow view. A manual
      // zoom always replaces this fit, including after handing off a turn.
      const scale=editing()?baseScale():teaching?.091:fit && landscape?.071:
        shortStrip && !locked?.063:
        fit && locked?baseScale():phone?.095:h<590?.087:.098;
      const maxQ=height*scale*(1-space*(phone?1.44:2.15));
      goal.distance=Math.max(goal.distance,goal.focal/(maxQ*(wide || fit?1:zoom)));
      if (wide) goal.distance*=1.04;
    }
    if(fit){
      // frame() encloses the actor, all reachable islands and the arcs between
      // them. Keep a wider user-selected lens if it already fits this roll.
      if(locked)goal.distance=Math.max(goal.distance,goal.focal/(height*baseScale()*zoom));
    }else if(!wide && (locked || editing())){
      goal.distance=goal.focal/(height*baseScale()*zoom);
      goal.yaw=angle;
      // Manual zoom and pan are still available during a move.
      const n=scene.here;
      const aim=worldPoint(n);
      const maxSpan=frameWidth/(height*baseScale()*zoom)*.23;
      const target=clamp((goal.center-n)*model.data.stride*cm,-maxSpan,maxSpan);
      goal.center=n;
      goal.focusX=aim[0]-n*model.data.stride*cm+target;
      goal.focusY=aim[1]-n*model.data.rise*cm+target*model.data.rise/model.data.stride;
      goal.focusZ=aim[2];
      if(editing() && pinned)Object.assign(goal,pinned);
    }else if(!wide && scene.focus.length===1){
      const n=scene.here,aim=worldPoint(n);
      goal.focusX=aim[0]-n*model.data.stride*cm;
      goal.focusY=aim[1]-n*model.data.rise*cm;
      goal.focusZ=aim[2];
    }
    if(scene.pickLens && !wide && !unobstructed){
      goal.distance=scene.pickLens.distance;
      goal.yaw=scene.pickLens.yaw;
    }
    // Keep the camera over the last real island while the traveler departs.
    // Opening an already completed save shows its settled state.
    if(reduced.matches)finaleAt=null;
    const elapsed=scene.final && finaleAt!==null?now-finaleAt:Infinity;
    const finale=clamp(elapsed/2500,0,1);
    if(pan || centered) {
      const n=scene.here;
      const [x,y,z]=pan?[pan.x,pan.y,pan.z]:worldPoint(n);
      goal.center=x/(model.data.stride*cm);
      goal.focusX=0;
      goal.focusY=y-goal.center*model.data.rise*cm;
      goal.focusZ=z;
    }
    // Track along the line of islands, independently of the vertical hop.
    // Ease into the destination without changing the chosen lens or manual pan.
    const traveling=!wide && !pan && !centered && !reduced.matches &&
      movements.find(m=>m.count>1 && now<m.end);
    if(traveling){
      const {origin,count,direction,start,stride}=traveling;
      const cursor=clamp((now-start)/stride+.32,0,count);
      const i=Math.min(count-1,Math.floor(cursor)),n=origin+i*direction;
      const a=worldPoint(n),b=worldPoint(n+direction);
      const [x,y,z]=a.map((value,j)=>lerp(value,b[j],cursor-i));
      goal.center=x/(model.data.stride*cm);
      goal.focusX=0;goal.focusY=y-goal.center*model.data.rise*cm;goal.focusZ=z;
      goal.distance=Math.max(goal.distance,goal.focal/(height*.151),
        goal.focal*model.data.stride*cm*1.65/frameWidth);
    }
    // Frame both ends of a Shepherd handoff temporarily. Keep the player's
    // chosen zoom, pan, and the pending roll's route fit for the return.
    const gift=scene.gift;
    if(gift && (reduced.matches || now>=gift.start+gift.duration))delete scene.gift;
    const aid=scene.exchange?.aid && now>=scene.exchange.start &&
      now<scene.exchange.start+scene.exchange.duration && scene.exchange;
    const crossing=!wide && !reduced.matches && (aid || (scene.gift?.shepherd && !gift.local));
    if(crossing){
      const endpoints=aid?[scene.pawns[aid.i].n,aid.n]:[scene.pawns[gift.from].n,scene.pawns[gift.to].n];
      if(aid && movements[aid.mover]?.count)endpoints.push(movements[aid.mover].origin);
      const flight=frame({focus:endpoints},false,angle,tilt,.90,frameWidth,height);
      flight.distance=Math.max(flight.distance,goal.distance,flight.focal/(height*.091));
      Object.assign(goal,flight);
    }
    let moving=false;
    const k=1-Math.exp(-dt/(crossing?88:(drag?.moved || held.size?38:143)*100/model.data.tracking));
    lastTime=now;
    const hold=scene.shine?.hold && now<scene.shine.start+scene.shine.duration;
    if (!cam || reduced.matches) cam=goal;
    else if(!hold)for(const key of Object.keys(goal)) {
      if (Math.abs(goal[key]-cam[key])<.00012) cam[key]=goal[key];
      else {cam[key]=lerp(cam[key],goal[key],k);moving=true}
    }
    const v=view(cam,width,height);v.pixel=ratio;v.wide=wide;v.cy=height*(film ? .5 : lesson ? .525 : w<700&&h>550 ? .48 : s.dice ? .479 : .525);v.cinema=film;
    v.editing=editing();v.finale=!!scene.final;
    if(v.editing)v.cy=height*.5;
    else v.cy-=height*cam.lift;
    v.cx-=shift;
    if(scene.orbitStart!=null && !unobstructed && !wide && !pan){
      v.cy=height*(h<=550?.56:w<700?.54:.56);
      v.cx=width*.5-(landscape?shift*.45:0);
    }
    if(scene.opening)launchView=v;
    if(scene.arrival?.opening && !reduced.matches && !unobstructed)followStar(v,scene.arrival,now);
    if(scene.epilogue){
      const flight=window.CelestialScene.victoryFrame(scene,elapsed);
      followEnding(v,flight);
      window.Skyward?.endingFrame?.(flight);
    }else if(!editing())lastView=v;
    v.safeRight=inset;
    if(tray && !unobstructed)v.tray=tray;
    if(partyBox && !unobstructed)v.party={px:(partyBox.left+partyBox.width*.5)*ratio,
      py:(partyBox.top+partyBox.height*.5)*ratio,w:(partyBox.width+10)*ratio,h:(partyBox.height+10)*ratio};
    v.safeBottom=unobstructed?0:height*Math.max(1-stageTop,landscape?.33:w<760?.36:.27);
    const progress=new Map();
    const wasRising=reveals.size>0;
    for (const [n,start] of reveals) {
      const value=reduced.matches?1:clamp((now-start)/465,0,1);
      if(value>=1) reveals.delete(n); else progress.set(n,value);
    }
    // Advance from the animation clock so undo, scene switches and speed
    // changes can't leave timers behind. Never replay a backlog after hiding.
    for(const m of movements)if(m.cues)soundFootfalls(m,reduced.matches?m.end:now);
    const clearing=new Map();
    for(const [n,m] of mistLandings){
      // Use the live motion so the Martyr's lead-in also delays the clearing.
      const contact=m.end-m.recovery-m.pause;
      const amount=reduced.matches?1:clamp((now-contact)/680,0,1);
      if(amount===1)mistLandings.delete(n);else clearing.set(n,amount);
    }
    for(const p of scene.nodes)p.hover=p.can && highlightedPart==='island' && p.n===highlighted;
    const motions=movements.map(m=>m.count && !reduced.matches && now<m.end
      ? hopFrame(m,now,scene)
      : {...m,walk:reduced.matches || m.start===m.end?1:clamp((now-m.start)/(m.end-m.start),0,1)});
    const key=[...Object.values(cam),v.cx,v.cy,v.x,v.y,v.z,v.distance,v.pitch,v.yaw].join('/');
    if(scene.exchange && (reduced.matches || now>=scene.exchange.start+scene.exchange.duration)){
      delete scene.exchange;pendingPaint=true;
    }
    const dirty=pendingPaint || wasRising || key!==lastKey;
    if (dirty) {
      const reach=v.descent?.follow||0;
      const center=scene.epilogue?v.x/(cm*model.data.stride):cam.center;
      const skyX=-v.yaw*3-Math.tanh(center*.16)*2.6-6*reach*(scene.arrival?.x-.5||0);
      const skyY=(v.pitch-.48)*6+Math.tanh(center*.16)*1.7+5*reach;
      surface.base.style.transform='translate('+skyX+'%,'+skyY+'%) scale('+(1.15+.25*reach)+')';
      const region=clamp(center/(center>0?scene.light:scene.dark),-1,1);
      const weight=Math.abs(region)*model.data.contrast*.01;
      const tone=region>0?model.data.sun:model.data.moon;
      const brightness=model.data.exposure*(1+weight*(region>0?.13:-.48));
      surface.base.style.filter='brightness('+brightness+'%)';
      root.style.setProperty('--region-weight',String(weight));
      root.style.setProperty('--region-tint',tone);
      lastKey=key;pendingPaint=false;
    }
    // Drift the terrain and its billboards together without re-rasterizing the meshes.
    hover=reduced.matches?0:Math.sin(now*.00122)*Math.min(4,h*.0055);
    if(!reduced.matches)for(const canvas of surface.layers)canvas.style.transform='translateY('+hover+'px)';
    shown=draw(surface,v,scene,{motions,finale,reveals:progress,clearing,selection:editing()?editor.overlay:null},reduced.matches?0:now*.001,styles,dirty);
    if(dirty && !unobstructed && window.Skyward?.offscreen){
      let outside=0;
      for(const node of scene.nodes)if(node.can){
        const p=shown.find(a=>a.n===node.n)?.pt;
        if(!p || p.x<0 || p.x>width || p.y<0 || p.y>height ||
           [v.party,...(v.tray||[])].some(b=>b && Math.abs(b.px-p.x)<b.w/2 && Math.abs(b.py-p.y)<b.h/2))outside++;
      }
      window.Skyward.offscreen(outside);
    }
    if(scene.arrival && (reduced.matches || now>=scene.arrival.start+scene.arrival.duration)){
      if(scene.arrival.opening)document.body.classList.toggle('starFlight',false);
      delete scene.arrival;
    }
    // Unlock after drawing the final pose, including any Fall recovery or
    // Martyr lead-in. A hidden tab catches up with the same animation clock.
    if(travelPending())syncTravel(now,true);
    if(watching && elapsed>=endingDuration(scene.journey,s.end)+(online?endingReadMs:0)){
      finaleAt=null;
      watchEnding(false);
      if(online && typeof finishRoomEnding==='function')finishRoomEnding();
    }
    if(scene.shine && (reduced.matches || now>=scene.shine.start+scene.shine.duration))delete scene.shine;
    if (!reduced.matches) {
      if (watching || moving || orbit || waiting || finale<1 || (v.epilogue && !v.epilogue.done) || scene.gift || scene.exchange || scene.arrival || scene.shine || reveals.size || mistLandings.size || movements.some(m=>m.end>now)) wake();
      else {clearTimeout(idleTimer);idleTimer=setTimeout(wake,32)}
    }
  }
  // The speech bubble follows the same projection as the avatar, including
  // the camera drift. No focus, zoom or turn changes are needed to react.
  function reactionTarget(i){
    const p=shown.people?.find(p=>p.i===i);
    if(!p || !scene || editing())return null;
    const size=p.size/ratio;
    return {x:p.x/ratio,y:p.y/ratio+hover,size};
  }
  init();
  window.CelestialWorld={sync,startDescent,replayEnding,watchingEnding:()=>watching,setView,isSkyward,cinema,highlight,transfer,pathExchange,beginTravel,stepSounds,camera,focus,lookAt,followTraveler,layout,edit:()=>editor?.open(),
    scriptedAnimation,reactionTarget,chooseStyle,syncLooks,refreshLooks,styleFor:i=>styles[i]};
})();
