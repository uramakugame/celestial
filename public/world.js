// The 3D camera observes a public snapshot. Picks invoke the existing Path buttons,
// which also provide keyboard, screen-reader and tabletop access to every destination.
(() => {
  'use strict';
  const {snapshot,frame,view,clamp,lerp,mix3,ease,worldPoint,project,cm,seatAt,hopMotion,hopFrame,
    guideRoute,followGuide,blendView,glideCamera,giftDuration,landingTime,scheduleExchange,focusPoint,closeUp,closeUps}=window.CelestialScene;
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
  const mistLandings=new Map(),pathRiseMs=465;
  const model=window.CelestialProfile;
  let locked=false,editor=null,live=null,pinned=null;
  const editing=()=>!!live;
  // Endings are local playback. A guest can be a full shot behind the host
  // after backgrounding a phone. A closed tab never holds a room open.
  let watching=false, hiddenSince=null;
  function watchEnding(on) {
    const starting=on && !watching;
    watching=on;
    window.Skyward?.endingLock?.(on);
    if(!on)hiddenSince=null;
    else if(document.hidden && hiddenSince===null)hiddenSince=performance.now();
    if(starting && scene.final>0 && scene.journey==='9/9')
      journeyAudio.cueAscent?.(returnTiming.sun,()=>finaleAt===null?null:(hiddenSince??performance.now())-finaleAt);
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
    const steps=Math.abs(scene.pawns[change.from].n-scene.pawns[change.to].n);
    scene.gift={...change,shepherd,start:performance.now(),duration:giftDuration(shepherd,steps)};
    if(shepherd)scene.gift.route=guideRoute(scene,scene.gift);
    wake();
  }
  // Start only on a committed Quiet. A resumed board may still have
  // blessedAt set, but should never replay the effect or delay its controls.
  function blessPath(n) {
    if(!scene || editing() || reduced.matches || document.hidden || mainTable.hidden ||
        n!==scene.here || n!==s.blessedAt || !scene.nodes.some(p=>p.n===n && p.found))return 0;
    const duration=1150;
    scene.blessing={n,start:performance.now(),duration};
    wake();
    return duration;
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
    const steps=change.aid==='martyr'?Math.abs(scene.pawns[change.i].n-change.n):0;
    scene.exchange=scheduleExchange(change,move,performance.now(),steps);
    if(change.aid==='martyr')scene.exchange.route=guideRoute(scene,scene.exchange);
    redraw();
  }
  // Captions travel with the same motion as the piece. In particular, a
  // delayed Martyr offering and a long fall can move the contact frame.
  function showMoment(id,sparrow=id==='sparrow'){
    if(!scene || editing() || lesson || scene.final)return;
    const now=performance.now(),move=movements[scene.active];
    const contact=move?.count ? landingTime(move) : now;
    if(!reduced.matches){
      if(sparrow)scene.sparrow={n:scene.here,start:contact};
      if(id==='four')scene.gathering={start:contact,end:contact+3900};
    }
    // Suppress the default discovery line, but never the reveal or the
    // meeting with a Guide. Midpoint words begin with the score change.
    const midpoint=id==='midDark' || id==='midLight';
    const newPlace=midpoint && (scene.newLanding===scene.here || arrivingAt(scene.here));
    scene.newLanding=null;
    if(move?.count)move.narrated=true;
    if(!id)return;
    // Ordinary gifts, a parting, a swap and a Martyr's offer speak at
    // commitment. A Martyr's light can take off before the first hop.
    let at=now;
    if(move?.count && !midpoint && !['martyrGive','martyrGet'].includes(id)){
      if(['fall','hardFall','undertow','cloud','crossing','harmony','wanderer','waystone','followBeacon','beaconEscape'].includes(id))
        at=move.start;
      else if(id==='empty')at=contact-move.stride;
      else at=contact;
    }
    if(reduced.matches || at<=now){
      window.Skyward?.showMoment?.(id,newPlace ? Math.max(0,contact-now) : null);
    }else{
      scene.words={id,at};
    }
    wake();
  }
  function faceHelper(active,helper){
    // Both travelers keep facing one another after the catch.
    const toward=helper>active?1:-1;
    movements[active].facing=toward;
    movements[helper].facing=-toward;
  }
  function cushionLanding(move){
    if(reduced.matches)journeyAudio.play(['guideCatch']);
    else if(move?.fall && move.guideCatchAt==null){
      // Hold only the recovery. The jewel, mist and footstep keep their
      // shared contact time, including on the final hop of a Hard Fall.
      const hold=360*100/model.data.speed;
      const contact=landingTime(move);
      move.guideCatchAt=contact-(move.stride-move.pause)*.48;
      move.end+=hold;
      move.recovery+=hold;
    }
  }
  function narrate(previous){
    if(!scene || editing())return;
    const x=here(),moved=previous.p[s.a].x!==x;
    if(lesson){
      // Dark II still costs the extra step. Let the waiting jewel cushion
      // the final landing on Dark III without interrupting the instructions.
      if(moved && s.landingFall && x<0 && isPath(x) && previous.slot[x]!=null)
        cushionLanding(movements[s.a]);
      return;
    }
    if(!window.CelestialMoments)return;
    const owns=practice?.momentViewer!=null ? i=>i===practice.momentViewer : controls;
    const {id,catcher,sparrow,guideCatch}=window.CelestialMoments.select(previous,s,owns);
    const move=movements[s.a];
    if(catcher!=null && move?.fall && move.catcher==null){
      window.CelestialScene.assistFall(move,catcher);
      faceHelper(s.a,catcher);
    }
    if(guideCatch)cushionLanding(move);
    if(id || moved)showMoment(id,sparrow);
  }
  function resetRehearsal(){
    if((!journeyPreview && !practice?.moments) || online)return;
    cancelDrag(); resetPan(); highlight(null);
    if(scene && wide)toggleAll(false);
    watchEnding(false);
    setTravelPending(false);
    window.Skyward?.clearCaption?.();
    cam=scene=shot=finaleAt=guideShot=null;
    lastKey=''; shown=[]; movements=[]; routeFit=false;
    reveals.clear(); mistLandings.clear();
    pendingPaint=measureParty=true;
  }
  // Only a committed trip can delay a decision. Reseating, Undo and Studio
  // rehearsals also move pawns but are never player actions.
  function beginTravel(player, onContact) {
    const move=movements[player];
    // With motion off there is no contact frame. Still wait for a
    // committed trip, so loading a board never announces a discovery.
    if(!scene || editing())return;
    if(reduced.matches){
      if(scene.newLanding && scene.newLanding===scene.pawns[player].n)
        window.Skyward?.firstLanding?.(scene.newLanding);
      return;
    }
    if(!move?.count)return;
    move.deciding=true;
    if(onContact)move.onContact=onContact;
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
  // The sparrow can settle back into the nest while travelers react.
  function scriptedAnimation(now=performance.now()) {
    return !!(scene && !editing() && !reduced.matches &&
      (scene.arrival || scene.gift || scene.exchange || scene.shine || scene.blessing || scene.gathering ||
       reveals.size || mistLandings.size || movements.some(m=>m.end>now)));
  }
  function arrivingAt(n) {
    const move=mistLandings.get(n);
    return !!move && !move.named && !reduced.matches && isSkyward();
  }
  function stepSounds(cues) {
    const move=movements[s.a];
    if(!scene || editing() || reduced.matches || !move?.count)return false;
    if(move.fall?move.count===1:move.count!==cues.length)return false;
    beginFootfalls(move,cues);
    wake();
    return true;
  }
  // Called for live decisions only. Loading a save, switching views, Undo and
  // rehearsing a preset can all change the flame without making a sound.
  function watchfireSound() {
    if(!scene?.fireCue || editing())return;
    const cue=scene.fireCue;
    delete scene.fireCue;
    const m=movements[scene.fireKeeper];
    if(cue==='ignite' && m?.count && !reduced.matches && performance.now()<landingTime(m)){
      m.ignite=true;
      wake();
    }else journeyAudio.play([cue]);
  }
  // Keep saved sprite IDs stable. Display them in the same order as journey setup.
  const originalLooks=[1,3,2,0];
  const originalName=look=>defaults(4)[originalLooks.indexOf(look)];
  function savedLineup(){
    const saved=read('travelers',[]);
    return originalLooks.map((d,i)=>window.CelestialWardrobe?.restore(saved?.[i],d)??d);
  }
  const styles=savedLineup();
  const styleName=i=>styles[i].name || originalName(styles[i]);
  // Send only these four choices when hosting. The saved gallery is private.
  const roomLooks=()=>styles.map(window.CelestialWardrobe.shareable);
  // A second tab can change the title team without changing a running room.
  window.addEventListener('storage',event=>{
    if(event.key==='celestial-3d-travelers' && mainTable.hidden && !$('home').hidden && !m.open && !session && !online)
      syncLooks(null);
  });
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
    if(shot || !scene || scene.architectRange || drag?.tile)return;
    toggleAll(false);
    centered=true;
    highlight(null);
  }
  // The first shot must stay anchored to Origin. Later star choices and
  // Studio rehearsals retain all their usual camera controls.
  const panLocked=()=>!editing() && (scene?.opening || scene?.arrival?.opening || scene?.epilogue || scene?.architectRange);
  // Never send the tutorial's thresholds to the renderer, even for one
  // frame of a camera transition. Leave the rules and movement data intact.
  function boardNodes(){
    return lesson && !editing()?scene.nodes.filter(p=>!isThreshold(p.n)):scene.nodes;
  }
  // Keep the whole board in the scene. Only the camera uses the limits
  // of the explored route, and a new landing counts at touchdown.
  function mapNode(p){
    if(p.found && !arrivingAt(p.n))return p;
    const end=isThreshold(p.n),place=end?'???':p.place;
    const watcher=p.n<0 && p.watcher?'?':null;
    return {...p,found:false,faceDown:false,kind:end?p.kind:'unknown',place,title:place,
      watcher,status:watcher?'Waiting':''};
  }
  function cameraRange(nodes){
    // Discoveries belong to the party and persist after everyone leaves.
    // Origin always anchors the explored stretch, including after a leap.
    let dark=0,light=0,first=0,last=0,discovered=0;
    for(const p of nodes){
      first=Math.min(first,p.n);last=Math.max(last,p.n);
      if(!p.found || arrivingAt(p.n))continue;
      if(p.n)discovered++;
      dark=Math.min(dark,p.n);light=Math.max(light,p.n);
    }
    // A roll can reach past the usual two islands of mist. Allow the
    // landing itself, without granting the two neighbors of a discovery.
    const left=Math.max(first,Math.min(dark,scene.leftLanding??0));
    const right=Math.min(last,Math.max(light,scene.rightLanding??0));
    const lo=Math.max(first,Math.min(dark-2,left)),hi=Math.min(last,Math.max(light+2,right));
    return {dark,light,left,right,lo,hi,discovered,partial:lo>first || hi<last};
  }
  const mapMargin=.55; // Half an island with a little room for its rim.
  // Project the gaps just outside the two outer islands onto the edges of
  // the screen. The board climbs in perspective, so each side needs its
  // own distance per step. Leave the full-board panorama its usual margins.
  function frameMap(goal,range,width,shift){
    const step=model.data.stride*cm,rise=model.data.rise*cm;
    const depth=step*Math.sin(goal.yaw)*Math.cos(goal.pitch)-rise*Math.sin(goal.pitch);
    const horizontal=goal.focal*step*Math.cos(goal.yaw);
    const left=horizontal/(width*.5-shift)+depth;
    const right=horizontal/(width*.5+shift)-depth;
    const lo=range.lo-mapMargin,hi=range.hi+mapMargin;
    goal.center=lo+(hi-lo)*right/(left+right);
    goal.distance=(goal.center-lo)*left;
  }
  function lookAt(side) {
    if(!scene || editing() || scene.epilogue || drag)return;
    const range=cameraRange(boardNodes());
    const n=side<0?range.lo:range.hi;
    lookAtPoint(worldPoint(n));
  }
  function followTraveler(i) {
    if(!scene?.pawns[i] || editing() || scene.epilogue || drag)return;
    // A book is a camera bookmark only. The normal handoff still resets
    // this aim when a traveler moves or the game passes to the next seat.
    lookAtPoint(seatAt(scene,i));
  }
  function panOrigin(x,y,z){
    return {x,y,z,startX:x,offset:y-x*model.data.rise/model.data.stride};
  }
  function lookAtPoint([x,y,z]) {
    if(shot || panLocked())return;
    toggleAll(false);
    pan=panOrigin(x,y,z);
    document.body.classList.toggle('freeCamera',true);
    highlight(null);
  }
  let localZoomFloor=0;
  // Each new landing widens the available lens, not the chosen zoom.
  // Count discoveries, not skipped mist, temporary routes or repeated visits.
  function limitCameraTravel(goal,width,height,range,film){
    const localReach=2.36+.17*Math.min(2,range.discovered);
    let shift=goal.shift;
    // A slightly longer lens on landscape screens keeps the two sides
    // similar in size and the higher island's jewel below the sky.
    const tele=Math.max(1,Math.min(3.4*height,width*2.2)/goal.focal);
    goal.distance*=tele;
    goal.focal*=tele;
    const unit=goal.focal/(height*baseScale());
    const step=cm*model.data.stride,slope=model.data.rise/model.data.stride;
    const sin=Math.sin(goal.yaw),cos=Math.cos(goal.yaw);
    const tilt=Math.sin(goal.pitch),flat=Math.cos(goal.pitch);
    // At the widest follow zoom, compensate for perspective and the
    // roster offset. Otherwise the near side loses most of its second
    // island before the far side reaches the edge. At close zoom the
    // roster keeps its normal clearance.
    if(!film && locked){
      const reach=localReach*cm;
      const depth=reach*(model.data.stride*sin*flat-model.data.rise*tilt);
      const span=reach*model.data.stride*cos*goal.focal;
      const half=span/width;
      const far=half+Math.hypot(half,depth);
      // Tall phones can reach the lens slider's minimum before both
      // neighbors fit. Extend just the widest end of the zoom range.
      const extra=Math.max(0,far-unit/minZoom);
      goal.distance+=extra*clamp((.5-zoom)/(.5-minZoom),0,1);
      const distance=Math.min(goal.distance,far);
      const left=span/Math.max(.1,distance-depth);
      const right=span/Math.max(.1,distance+depth);
      shift=clamp(shift,width*.5-left,right-width*.5);
      goal.shift=shift;
    }
    // Distance per horizontal world unit along the rising route, measured
    // from each side of the viewport. The pinch rehearsal uses the map rim.
    const edge=side=>{
      const scale=goal.focal/(width*.5+side*shift);
      const rate=scale*cos-side*(sin*flat-slope*tilt);
      const discovered=side<0?range.dark:range.light;
      const end=side<0?range.lo:range.hi;
      const reach=film?Math.abs(end-discovered)+mapMargin:localReach;
      return {side,rate,scale,discovered,end,distance:rate*step*reach};
    };
    const left=edge(-1),right=edge(1);
    const far=Math.max(goal.focal/(height*.106),Math.min(left.distance,right.distance));
    localZoomFloor=unit/far;
    goal.distance=Math.min(goal.distance,far);
    if(!pan)return;
    // Keep short adjustments level on screen. A longer drag tracks the
    // incline, so a distant path stays in sight without a vertical drag.
    const reach=height*goal.distance/goal.focal*.306/flat;
    pan.offset=clamp(pan.offset,-reach,reach);
    const stop=({side,rate,scale,discovered,end,distance})=>{
      const depth=pan.offset*tilt+pan.z*(side*scale*sin+cos*flat);
      const room=(distance-goal.distance-depth)/rate;
      const slack=step*.075;
      const normal=discovered*step+side*clamp(room,slack,Math.abs(end-discovered)*step+slack);
      // The camera can center a legal move even after manual zoom cancels
      // the wider automatic shot. Keep the normal zoom floor and vertical pan.
      return side<0?Math.min(normal,range.left*step):Math.max(normal,range.right*step);
    };
    pan.x=clamp(pan.x,stop(left),stop(right));
    const nudge=clamp(pan.x-pan.startX,-step*.15,step*.15);
    const lift=pan.offset-nudge*(slope+sin*Math.tan(goal.pitch));
    pan.y=pan.x*slope+clamp(lift,-reach,reach);
  }
  // Feather the solid islands and actors in cinematic view. Leave their
  // diffuse light free to reach into the sky on either side of the shot.
  function frameEdges(v){
    let mask='';
    if(v.aperture){
      const px=x=>Math.round(x)+'px';
      const mid=v.width*.5/v.pixel,r=v.aperture*.5/v.pixel;
      const inner=r*.89,outer=r*1.015;
      if(inner<mid)mask='linear-gradient(to right,transparent '+px(mid-outer)+',#000 '+px(mid-inner)+
        ',#000 '+px(mid+inner)+',transparent '+px(mid+outer)+')';
    }
    for(const layer of surface.layers.slice(1)){
      if(layer.style.maskImage!==mask)layer.style.maskImage=mask;
    }
  }
  function panBy(right,up) {
    if(shot || !cam || !scene || wide || panLocked() || !(right||up))return;
    if(scene.shine)scene.shine.hold=false;
    if(!pan) {
      const origin=view(cam,0,0);
      pan=panOrigin(origin.x,origin.y,origin.z);
      document.body.classList.toggle('freeCamera',true);
    }
    // Invert a screen displacement on the board's vertical plane. A horizontal
    // swipe stays level even when viewing the route from a tilted angle.
    const unit=ratio*cam.distance/cam.focal;
    const stride=cm*model.data.stride,rise=cm*model.data.rise;
    if(!editing()){
      // Keep the input in world coordinates. The final lens, including a
      // simultaneous pinch, determines the available pan in paintFrame.
      pan.x+=right*unit/Math.cos(cam.yaw);
      pan.offset+=up*unit/Math.cos(cam.pitch);
      highlight(null);
      return;
    }
    const xs=scene.nodes.map(node=>worldPoint(node.n)[0]);
    // Freeze both horizontal stops at the closest lens. Zooming out
    // reveals more sky without allowing the aim to drift beyond either end.
    const closestUnit=ratio/(surface.layers[0].height*baseScale()*maxZoom);
    const margin=closestUnit*area.clientWidth*.28;
    const x=clamp(pan.x+right*unit/Math.cos(cam.yaw),
      Math.min(...xs)-margin*1.10,Math.max(...xs)+margin*1.05);
    const level=x*rise/stride;
    const reach=area.clientHeight*unit*.306/Math.cos(cam.pitch);
    const y=pan.y+up*unit/Math.cos(cam.pitch)-(x-pan.x)*Math.sin(cam.yaw)*Math.tan(cam.pitch);
    pan.x=x;pan.y=clamp(y,level-reach,level+reach);
    highlight(null);
  }
  // A temporary shot only. Leave the player's map, lens and pan intact.
  let missingSeat=null;
  function holdForTraveler(i) {
    if (i===missingSeat) return;
    missingSeat=i;
    if (i!==null) {
      held.clear(); cancelDrag(); cancelPick();
    }
    layout();
  }
  function busy() {
    if(missingSeat!==null || scene?.offerTarget!=null)return true;
    const sound=$('soundPanel');
    return !scene || scene.arrival?.opening || document.hidden || mainTable.hidden || m.open || $('opening')?.open || window.CelestialReactions?.isOpen() ||
      (typeof sound?.showPopover==='function' && sound.matches(':popover-open'));
  }
  function keyPan(e) {
    const key=e.key.toLowerCase();
    if(shot || !['w','a','s','d','f'].includes(key) || panLocked() || drag || e.defaultPrevented || e.isComposing ||
      e.metaKey || e.ctrlKey || e.altKey || busy())return;
    const target=e.composedPath?.()[0]||e.target;
    if(target?.isContentEditable || target?.matches?.('input,textarea,select,[role=textbox]'))return;
    e.preventDefault();
    if(e.repeat)return;
    cancelPick();
    if(key==='f'){focus();return}
    if(wide)return;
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
  // A map visit pauses a manual pan. Returning to play must never
  // re-trigger the temporary wide shot used when a long roll first lands.
  function toggleMap(){
    if(shot || scene?.architectRange)return;
    routeFit=false;
    toggleAll(!wide,true);
  }
  function toggleAll(value,keepPan=false) {
    if(scene?.shine)scene.shine.hold=false;
    if(keepPan){
      cancelPick();held.clear();
      document.body.classList.toggle('freeCamera',!value && !!pan);
    }else resetPan();
    if(wide!==value){
      highlight(null);
      area.title='';
    }
    wide=value;
    $('entirePath').setAttribute('aria-pressed',String(wide));
    $('entirePath').textContent=wide?'Follow':'View all';
    document.body.classList.toggle('mapped',wide);
    layout();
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
      c.setAttribute('aria-label',styleName(+c.dataset.lobbyface));
      const label=$('seatName'+c.dataset.lobbyface);
      if(label)label.textContent=label.dataset.owner;
    }
  }
  function syncLooks(room){
    const next=room ? originalLooks.map((d,i)=>window.CelestialWardrobe.restore(room.looks?.[i],d)) : savedLineup();
    styles.splice(0,styles.length,...next);
    refreshLooks();
  }
  async function setStyle(i,look){
    if(online){
      if(!controls(i))throw Error('Choose a traveler you lead.');
      if(!session?.ready || !session.socket.connected)throw Error('Reconnecting. Try again in a moment.');
      const client=session;
      // Use the normal state broadcast, independently of the game decision queue.
      look=window.CelestialWardrobe.shareable(look);
      await requestRoom('appearance',{seat:i,look});
      if(client!==session || JSON.stringify(styles[i])!==JSON.stringify(look))
        throw Error('The room changed. Check your traveler and try again.');
      return;
    }
    equipLocal(i,look);
  }
  function equipLocal(i,look){
    const next=savedLineup();
    next[i]=look;
    try{localStorage.setItem('celestial-3d-travelers',JSON.stringify(next))}
    catch{throw Error('Could not save your lineup in this browser. Check site storage or free up some space.')}
    styles.splice(0,styles.length,...next);
    refreshLooks();
  }
  function chooseLineup(){
    if(online || session || lesson || !mainTable.hidden)return;
    window.CelestialWardrobe.open(defaults(4),styles,originalLooks,originalName,equipLocal,0,'lineup');
  }
  function chooseStyle(names,initial){
    const roster=Array.isArray(names)?names:scene.pawns.map(p=>p.name);
    window.CelestialWardrobe.open(roster,styles,originalLooks,originalName,setStyle,initial,online?'room':'local');
  }
  function hit(e) {
    const box=area.getBoundingClientRect();
    const x=(e.clientX-box.left)*ratio,y=(e.clientY-box.top)*ratio;
    const touchRadius=e.pointerType==='touch'?16*ratio:0;
    const p=pick(shown,x,y,touchRadius);
    if(!p || editing())return p;
    // The expanded touch area around a jewel can reach the movement arrow
    // on compact maps. Tapping the arrow still selects the platform.
    const arrow=p.moveArrow;
    if(arrow && Math.abs(x-arrow.px)<=arrow.w/2 && Math.abs(y-arrow.py)<=arrow.h/2)return p;
    const label=p.rect;
    // The name inspects the Path even during movement or an Architect pick.
    if(!lesson && label && Math.abs(x-label.px)<=label.w/2 && Math.abs(y-label.py)<=label.h/2)
      return {...p,pathLabel:true};
    if(!p.watcher)return p;
    const l=p.lamp;
    const badge=l && Math.hypot(x-l.x,y-l.y)<=Math.max(l.r,y<p.bounds.top?touchRadius:0);
    if(badge && p.watcher==='?')return null;
    return badge?{...p,badge:true,can:false}:p;
  }
  let highlighted=null,highlightedPart='island',pathHint,hintAnchor=null;
  // Use the same native text layer as Celestials. The terrain canvas can
  // render below screen resolution, particularly on large displays.
  const boardNames=[];
  function positionBoardNames(r){
    let index=0;
    function place(className,rect,{text,subtitle='',tone,opacity},dy=0){
      if(!text && !subtitle)return;
      let el=boardNames[index++];
      if(!el){
        el=document.createElement('span');
        el.setAttribute('aria-hidden','true');
        area.append(el);
        boardNames.push(el);
      }
      if(el.className!==className)el.className=className;
      if(el.textContent!==text)el.textContent=text;
      if(el.dataset.cue!==subtitle)el.dataset.cue=subtitle;
      el.style.setProperty('--glimmer',tone);
      el.style.opacity=opacity;
      el.style.transform='translate('+Math.round(rect.px/r)+'px,'+Math.round((rect.py+dy)/r)+'px) translate(-50%,-50%)';
    }
    for(const p of shown){
      if(p.watchCaption)place('guideName',p.watchRect,p.watchCaption);
      if(!p.caption)continue;
      const {guide,guideHeight,tone,opacity}=p.caption;
      if(guide)place('guideName mapGuide',p.rect,{text:guide,tone,opacity},(guideHeight-p.rect.h)/2);
      place('pathName',p.rect,p.caption,guideHeight/2);
    }
    while(boardNames.length>index)boardNames.pop().remove();
  }
  // Look up only the public name on the drawn jewel. Keep extended notes
  // in the click-through reading, even while a Celestial changes the rules.
  const guideHints=new Map(guides.map(([name,timing,effect])=>
    [name,{title:'The '+name,text:timing+' · '+effect}]));
  function positionPathHint(v){
    if(highlighted===null && !hintAnchor)return;
    const p=shown.find(node=>node.n===highlighted);
    const visible=p?.found && !p.faceDown && p.mist>0 && !v.cinema && !v.editing && !lesson;
    const jewel=highlightedPart==='guide';
    const ready=visible && (jewel || (p.rect && p.labelFade>0 && (!v.wide || p.labelFade>=.35)));
    // Match the map's Guide-first order. Thresholds have a name but no
    // summary, and hovering a jewel always reads just that Guide.
    const guide=ready && (jewel || v.wide) && p.lamp && guideHints.get(p.watcher);
    const path=ready && !jewel && {title:p.title,text:window.CelestialScene.pathSummary(p)};
    if(!guide && !path){
      if(hintAnchor)pathHint.classList.toggle('visible',false);
      hintAnchor=null;
      return;
    }
    const anchor=jewel?p.watchRect || p.lamp:p.rect;
    const {px,py,w,h}=anchor,r=v.pixel;
    const first=guide || path;
    const next=guide && path;
    const tone=jewel?p.lamp.tone:p.caption.tone;
    // The terrain cache replaces bounds when the lens or viewport changes.
    const same=hintAnchor && hintAnchor.title===first.title && hintAnchor.text===first.text &&
      hintAnchor.nextTitle===next?.title && hintAnchor.nextText===next?.text && hintAnchor.tone===tone;
    if(same && hintAnchor.bounds===p.bounds && hintAnchor.px===px && hintAnchor.py===py &&
       hintAnchor.w===w && hintAnchor.h===h && hintAnchor.tray===v.tray)return;
    if(!same){
      pathHint.querySelector('strong').textContent=first.title;
      pathHint.querySelector('span').textContent=first.text;
      pathHint.querySelector('.secondName').textContent=next?.title || '';
      pathHint.querySelector('.secondEffect').textContent=next?.text || '';
      pathHint.style.setProperty('--glimmer',tone);
    }
    hintAnchor={bounds:p.bounds,px,py,w,h,title:first.title,text:first.text,
      nextTitle:next?.title,nextText:next?.text,tone,tray:v.tray};
    const width=pathHint.offsetWidth*r,height=pathHint.offsetHeight*r,gap=8*r;
    const panel=[v.party,...(v.tray||[])];
    // Expand away from the stone. On the map, try small shifts to keep
    // neighboring names readable, preferring to cover the original name.
    const dx=Math.max(0,(width-w)/2-gap);
    const side=py<p.pt.y?-1:1;
    const dy=Math.max(0,(height-h)/2)*side;
    const rows=[py+dy,py+side*(height/2-5*r),py,py-dy];
    // On compact maps the threshold controls may block the space above
    // the arrows. Allow the reading to clear the board on either side.
    if(v.wide && side<0 && shown.some(q=>q.moveArrow)){
      const highest=Math.min(...shown.map(q=>q.moveArrow?q.moveArrow.py-q.moveArrow.h/2:Infinity));
      const lowest=Math.max(...shown.map(q=>q.bounds.bottom));
      rows.push(highest-gap-height/2,lowest+gap+height/2);
    }
    let best=Infinity,left,top;
    candidates: for(const y of rows)for(const shift of [0,-.5,.5,-1,1]){
      const cx=clamp(px+dx*shift,width/2+gap,v.width-width/2-gap);
      const cy=clamp(y,height/2+gap,v.height-height/2-gap);
      const overlaps=b=>b && Math.abs(b.px-cx)<(b.w+width)/2+3*r && Math.abs(b.py-cy)<(b.h+height)/2+3*r;
      const score=(panel.some(overlaps)?50:0)+(overlaps(p.bounds)?10:0)+
        (shown.some(q=>overlaps(q.moveArrow))?8:0)+
        (shown.some(q=>q!==p && overlaps(q.rect))?5:0)+(shown.some(q=>overlaps(q.bounds))?1:0);
      if(score<best){best=score;left=cx;top=cy-height/2}
      if(!score)break candidates;
    }
    pathHint.style.left=left/r+'px';
    pathHint.style.top=top/r+'px';
    pathHint.classList.toggle('visible',true);
  }
  // Keep the reading visible while the pointer crosses the hanging jewels.
  // This corridor is for hover only. It never counts as a tap on the board.
  function crossingToName(e){
    if(wide || highlighted===null || highlightedPart==='guide')return false;
    const p=shown.find(node=>node.n===highlighted);
    if(!p?.rect || !p.found)return false;
    const box=area.getBoundingClientRect(),{px,py,w,h}=p.rect;
    const x=(e.clientX-box.left)*ratio,y=(e.clientY-box.top)*ratio;
    return y>=Math.min(p.pt.y,py-h/2) && y<=Math.max(p.pt.y,py+h/2) &&
      x>=Math.min(p.bounds.left,px-w/2) && x<=Math.max(p.bounds.right,px+w/2);
  }
  function highlight(n,label=false){
    pointAt(n,label?'label':'island');
  }
  function pointAt(n,part){
    if(!scene || (n===highlighted && part===highlightedPart))return;
    highlighted=n;
    highlightedPart=part;
    // Inspecting the jewel never previews or commits a move.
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
    if(scene?.architectRange || (wide && factor<=1))return;
    // Convert auto-framing to a fixed lens at its current apparent magnification.
    if((wide || !locked || routeFit) && cam && area.clientHeight){
      zoom=cam.focal/cam.distance/(surface.layers[0].height*baseScale());
    }
    if (wide) toggleAll(false);
    routeFit=false;
    // Start the next zoom-in at the displayed limit, even after a long
    // pinch or many wheel ticks against the widest possible view.
    if(factor>1 && !editing())zoom=Math.max(zoom,localZoomFloor);
    locked=true;zoom*=factor;
  }
  function baseScale(){
    if(editing())return Math.min(.126,.079*area.clientWidth/Math.max(1,area.clientHeight));
    return lesson ? .091 : area.clientWidth<700&&area.clientHeight>550 ? .103 : .126;
  }
  function cameraKeys(e) {
    if(e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented)return;
    if(shot || scene?.arrival?.opening || scene?.epilogue || scene?.architectRange)return;
    const changes={
      ArrowLeft:()=>yaw-=.08,ArrowRight:()=>yaw+=.08,
      ArrowUp:()=>pitch+=.06,ArrowDown:()=>pitch-=.06,
      '+':()=>zoomBy(1.12),'=':()=>zoomBy(1.12),'-':()=>zoomBy(1/1.12),
      '0':recenter, Home:recenter, m:toggleMap
    };
    if (Object.hasOwn(changes,e.key)) {e.preventDefault();changes[e.key]();limitCamera()}
  }
  // Cinematic follows a traveler without changing the play or map camera.
  // Switching the subject or the framing leaves the sweep clock running.
  let shot=null;
  function cinema(enter) {
    if(enter && scene && !shot){
      cancelDrag();cancelPick();held.clear();highlight(null);
      area.title='';area.style.cursor='';
      shot={start:performance.now(),close:false,seat:window.Skyward?.cameraPin?.()??null};
    }else if(!enter)shot=null;
    if(area)area.inert=!!(shot || scene?.epilogue);
    measureParty=true;
    redraw();
  }
  function cinemaShot(close,seat) {
    if(!shot)return;
    shot.close=close;
    shot.seat=scene.pawns[seat]?seat:null;
    wake();
  }
  function cinemaFrame(now,width,height) {
    const i=shot.seat??scene.active;
    const m=movements[i],n=scene.pawns[i].n;
    let aim=worldPoint(n);
    // Follow each step along the route, without bobbing with the jump.
    if(m?.count && now<m.end && !reduced.matches){
      const {step,walk}=hopFrame(m,now,scene);
      aim=mix3(worldPoint(step-m.direction),worldPoint(step),ease(walk));
    }
    const beat=reduced.matches?0:(now-shot.start)*.00026;
    // A long lens keeps the two neighbors similar in scale as we orbit.
    const focal=Math.max(width*2.75,height*2.8);
    const stride=model.data.stride*cm;
    const scale=shot.close ? Math.min(width/(stride*1.10),height*.236)
      : Math.min(width/(stride*2.62),height*.18);
    // Keep the full height of the island on wide screens. The unused
    // sides of the shot feather into the sky.
    const aperture=Math.min(width*1.22,scale*stride*(shot.close ? .97 : 2.96));
    // Keep a near-frontal sweep for the single platform so the far
    // corner of its neighbor never swings through the edge of the shot.
    const orbitYaw=(shot.close ? .015 : .15)+.22*Math.sin(beat);
    return focusPoint({aperture,yaw:orbitYaw,pitch:.435+.075*Math.sin(beat*.89),
      focal,distance:focal/scale},aim);
  }
  function limitCamera() {
    if(scene?.shine)scene.shine.hold=false;
    cancelPick();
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
    const x=(e.clientX-box.left)*ratio,y=(e.clientY-box.top)*ratio;
    const person=shown.people?.find(p=>Math.abs(x-p.x)<p.size*.36 && y>p.y-p.size && y<p.y+5);
    const target=node ? tileAt(node.n) : null;
    const activate=()=>{
      // Reading a Guide never commits a landing, even on a legal destination.
      if(node?.badge) {
        if(!lesson)inspectWatcher(node.n);
        return;
      }
      if(node?.pathLabel){
        if(!lesson && target===tileAt(node.n))inspect(node.n);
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
    if(shot || prior<8 || gap<8 || gap===prior || busy() || scene.epilogue)return;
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
      if(shot)return;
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
      held.clear();
      const panning=e.shiftKey || e.button!==0;
      // Keep a mouse-hovered name present through pointerup, even across frames.
      if(panning || e.pointerType==='touch')highlight(null);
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
      if(shot)return;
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
        const node=hitNode?.badge && lesson?null:hitNode;
        if(node?.badge)pointAt(node.n,'guide');
        else if(node)highlight(node.n,!!node.pathLabel);
        else highlight(crossingToName(e)?highlighted:null);
        const shiftPan=e.shiftKey && !panLocked();
        area.style.cursor=shiftPan || (node && editing())?'move':node?'pointer':'grab';
        return;
      }
      if (drag.id!==e.pointerId) return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if (!drag.moved && Math.hypot(dx,dy)<5) return;
      if(!drag.moved)highlight(null);
      drag.moved=true; area.style.cursor='grabbing';
      if(drag.panning){
        panBy(-dx,dy);
        drag.x=e.clientX;drag.y=e.clientY;
        wake();return;
      }
      if(drag.tile){editor.move(drag.tile,dx,dy);return}
      if(scene?.architectRange)return;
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
      if(shot)return;
      zoomBy(Math.exp(-e.deltaY*.003)); limitCamera();
    },{passive:false});
    $('entirePath').onclick=toggleMap;
    new ResizeObserver(()=>{measureParty=true;cam=null;wake()}).observe(area);
    reduced.addEventListener?.('change',wake);
  }

  function setView(value) {
    if(!localPlayEnabled || typeof value!=='boolean' || editing() || watching)return;
    const changed=mode!==value;
    mode=value;
    if((typeof journeyPreview==='undefined' || !journeyPreview) && !practice?.moments)write('view',mode);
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
    window.addEventListener('blur',()=>{held.clear();cancelPick();cancelDrag();highlight(null)});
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
      'aria-label="3D camera. Drag or use arrow keys to turn. After the first star lands, drag with two fingers, right-drag, Shift-drag, middle-drag or use WASD to pan. Double-click or press F to recenter on the traveler you’re following. Pinch, scroll or use plus and minus to zoom. Zero resets. Select a name on the map to preview a Path. Select a highlighted island to move.">'+
      '<canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas><canvas aria-hidden="true"></canvas></div>'+
      '<div class="pathHint" aria-hidden="true"><strong></strong><span></span>'+
        '<strong class="secondName"></strong><span class="secondEffect"></span></div>'+
      '<button id="entirePath" hidden aria-pressed="false">View all</button>'+
      '<div id="worldTitle"></div><div class="orbitHint">Drag to turn · Right-drag to pan · Double-click to focus</div>';
    $('table').querySelector('.board').before(root);
    area=root.querySelector('.space');
    boardNames.length=0;
    hintAnchor=null;
    pathHint=root.querySelector('.pathHint');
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
    document.body.classList.toggle('pathSurvey',false);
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
    // Mark only the landings permitted by the lesson.
    if (lesson) options=options.filter(r=>tileAt(r.x)?.classList.contains('lessonTarget'));
    const next=snapshot(options),stamp=performance.now();
    // The same temporary camera range applies to the party. Other seats
    // get no controls, and only the tutorial's allowed moves count there.
    if(next.phase==='after' && !architectPick){
      const moves=online && !mayPlay()?routes():options;
      for(const move of moves){
        if(move.block || move.stay)continue;
        next.leftLanding=Math.min(next.leftLanding??0,move.x);
        next.rightLanding=Math.max(next.rightLanding??0,move.x);
      }
    }else if(next.phase==='offer' || next.phase==='catch'){
      next.leftLanding=Math.min(0,s.to);
      next.rightLanding=Math.max(0,s.to);
    }
    const prev=scene && scene.journey===next.journey && scene.mode===next.mode &&
      scene.pawns.length===next.pawns.length && next.turn>=scene.turn &&
      (!next.opening || scene.opening) ? scene:null;
    if(!prev){
      nextStreak=stamp+streakGaps[0];
      streakIndex=0;
      delete root.dataset.streak;
    }
    const hill=next.nodes.find(node=>node.kind===Path.BeaconHill);
    next.fireKeeper=hill?window.CelestialScene.keeperAt(next,hill.n):-1;
    if(prev && (prev.fireKeeper>=0)!==(next.fireKeeper>=0))
      next.fireCue=next.fireKeeper>=0?'ignite':'extinguish';
    // Each side is a local map. The first choice stays in frame and merely
    // changes the second-choice markers. Neither action edits the saved lens.
    next.fromPick=prev?.architectRange;
    if(architectPick?.side){
      const choices=next.nodes.filter(p=>p.can).map(p=>p.n);
      next.architectRange={lo:Math.min(...choices),hi:Math.max(...choices)};
      if(!prev?.architectRange || prev.architectRange.lo!==next.architectRange.lo){
        cancelDrag();
        held.clear();
        cam=null;
      }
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
    if(prev && !next.final && next.pawns.every((p,i)=>p.n===prev.pawns[i].n)){
      if(prev.sparrow && stamp<prev.sparrow.start+1400)next.sparrow=prev.sparrow;
      if(prev.gathering && stamp<prev.gathering.end)next.gathering=prev.gathering;
      if(prev.words && next.turn===prev.turn && next.active===prev.active &&
          next.pawns.every((p,i)=>p.h.join()===prev.pawns[i].h.join()))next.words=prev.words;
    }
    const blessing=prev?.blessing;
    if(blessing && stamp<blessing.start+blessing.duration && !reduced.matches &&
       next.turn===prev.turn && next.active===prev.active && next.here===blessing.n &&
       s.blessedAt===blessing.n)next.blessing=blessing;
    const meeting=prev?.meeting;
    if(meeting && prev.turn===next.turn && next.here===meeting.n && stamp-meeting.start<2080 &&
       next.nodes.some(p=>p.n===meeting.n && p.watcher===meeting.watcher))next.meeting=meeting;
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
        const helper=fall && s.caughtBy!=null &&
          prev.pawns[s.caughtBy]?.n===p.n && next.pawns[s.caughtBy]?.n===p.n ? s.caughtBy : null;
        return hopMotion(from,q.n,p.n,stamp,fall,old.facing,helper);
      }
      const shift=!moved && from.some((a,j)=>a!==seat[j]);
      return {from:moved?seat:from,start:stamp,end:stamp+(shift?31500/model.data.speed:0),facing,moved:false};
    });
    const trip=movements[next.active];
    if(trip?.catcher!=null && trip.end>stamp)faceHelper(next.active,trip.catcher);
    const newReveals=new Map();
    if(!prev || reduced.matches)mistLandings.clear();
    if(prev)for(const p of next.nodes){
      if(!p.found){mistLandings.delete(p.n);continue}
      if(prev.nodes.find(o=>o.n===p.n)?.found===false){
        if(reduced.matches){next.newLanding=p.n;continue}
        const move=movements.find((m,i)=>m.count && next.pawns[i].n===p.n && m.end>stamp);
        if(move)mistLandings.set(p.n,move);
      }
    }
    if (prev) for (const p of next.nodes) {
      const old=prev.nodes.find(o=>o.n===p.n);
      if (!old || old.kind!==p.kind) {
        const arrival=movements.find((m,i)=>m.count>1 && next.pawns[i].n===p.n && m.end>stamp);
        newReveals.set(p.n,arrival?Math.max(stamp,landingTime(arrival)-pathRiseMs):stamp);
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
    next.epilogue=!!next.final && !lesson;
    if(next.epilogue){
      next.launch=prev?.epilogue?prev.launch:prev && !prev.final?lastView:null;
      drag=null;
      area.title='';
    }
    area.inert=!!(shot || next.epilogue);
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
    journeyAudio.play([scene.final<0?'abyss':'enlightenment']);
    redraw();
  }
  function followEnding(v,flight){
    const {ease,mix3}=window.CelestialScene;
    const {time,arrival,progress,gap}=flight;
    const end=flight.home?ease(clamp((time-arrival+460)/2070,0,1)):0;
    const plunge=flight.abyss?ease(clamp((progress-.28)/.61,0,1)):0;
    const takeoff=flight.abyss?flight.orbit:ease(clamp(time/1900,0,1));
    const launch=scene.launch;
    const h=v.height,w=v.width;
    // Let the camera glide steadily as the light slows over each jewel.
    // Keep the trip between the sky above and the roll of names below.
    const lead=flight.home?Math.sin(Math.PI*progress/scene.light):0;
    const track=flight.anchor||worldPoint(scene.light);
    // Match the other endings until the traveler starts to rise.
    const rise=flight.home?ease(clamp(flight.lift/.62,0,1)):0;
    const summitScale=Math.min(h*.11,w*.197);
    const scale=flight.home?lerp(summitScale,Math.min(h*.079,h*.327/gap,w*.15),rise):summitScale;
    const aim=flight.abyss?lerp(Math.min(h*.188,w*.265),Math.min(h*.119,w*.195),plunge):
      lerp(scale,Math.min(h*.122,w*.21),end);
    const centerX=w*(.5+.065*lead);
    const compact=Math.min(h,w)/v.pixel<600;
    const centerY=h*(flight.abyss?lerp(.62,.535,plunge):lerp(compact?.62:.59,lerp(.654,.555,end),rise));
    const pitch=flight.abyss?lerp(.265,.83,plunge):lerp(.39,lerp(.35,.46,end),rise);
    // Hold the traveler's face near center while the mountains move behind
    // them. Cross from the side the player was viewing before the final roll.
    const side=(launch?.yaw??.22)<-.10?1:-1;
    const yaw=flight.abyss?lerp(side*.51,.12,plunge):lerp(.22,lerp(-.23,.17,end),rise);
    const begin=launch && takeoff<1;
    const q=begin?lerp(launch.focal/launch.distance*h/launch.height,aim,takeoff):aim;
    v.distance=v.focal/q;
    v.cx=begin?lerp(launch.cx*w/launch.width,centerX,takeoff):centerX;
    v.cy=begin?lerp(launch.cy*h/launch.height,centerY,takeoff):centerY;
    v.yaw=begin?lerp(launch.yaw,yaw,takeoff):
      flight.abyss && !launch?lerp(.22,yaw,takeoff):yaw;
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
  // The flight is already eased on the jewel's clock. Never filter its
  // position a second time. Preserve the viewer's own lens, pin and pan.
  let guideShot=null,velocity={};
  function guideCamera(goal,event,now,width,height){
    if(guideShot?.event!==event){
      const route=event.route;
      // When a donor was looking at the requester, cut straight to the
      // source. If already nearby, ease into the launch during the pulse.
      const nearby=cam && Math.abs(view(cam,width,height).x-route.from[0])*cam.focal/cam.distance<width*.30;
      guideShot={event,entry:nearby?cam:null,end:event.start+event.duration};
    }
    const progress=(now-event.start)/event.duration;
    followGuide(goal,event.route,progress,width,height);
    if(guideShot.entry && progress<event.route.depart)
      blendView(goal,guideShot.entry,progress/event.route.depart,width);
    guideShot.last=goal;
  }
  function approachCamera(goal,dt,now,{hold,direct,searching,gathering,crossing}){
    if(!cam || reduced.matches || direct){cam=goal;velocity={};return false}
    if(hold){velocity={};return false}
    const tracking=shot && movements[shot.seat??scene.active];
    const onStep=tracking?.count && now>=tracking.start && now<tracking.end;
    // Keep direct manipulation responsive. Automatic changes ease in as
    // well as out, including picker navigation and ordinary turn changes.
    const manual=drag?.moved || held.size;
    const time=searching || (!shot && gathering)?135:
      onStep?30:crossing?50:(manual?21:78)*100/model.data.tracking;
    return glideCamera(cam,goal,velocity,dt,time);
  }
  function paintFrame(now) {
    if(scene.words && (reduced.matches || now>=scene.words.at)){
      if(now-scene.words.at<1200)window.Skyward?.showMoment?.(scene.words.id);
      delete scene.words;
    }
    if(scene.sparrow && (reduced.matches || now>=scene.sparrow.start+1400)){
      delete scene.sparrow; pendingPaint=true;
    }
    if(scene.gathering && (reduced.matches || now>=scene.gathering.end))delete scene.gathering;
    if(scene.blessing && (reduced.matches || now>=scene.blessing.start+scene.blessing.duration))delete scene.blessing;
    const gathering=scene.gathering && now>=scene.gathering.start && !editing() && !scene.epilogue;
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
    const film=!!shot || document.body.classList.contains?.('cleanSky');
    const searching=missingSeat!==null && scene.pawns[missingSeat] && !scene.final && !editing();
    const picker=m.open && $('shepherdChoice');
    const shepherdSeat=searching?null:picker?Number(picker.dataset.seat):
      !editing()?window.Skyward?.waitingForShepherd?.():null;
    const shepherd=shepherdSeat!=null;
    const choosingGuide=shepherd || (m.open && !searching && !!$('watcherChoice'));
    const offering=scene.offerTarget!=null && !searching && !editing();
    const exchange=scene.exchange;
    const aid=exchange?.aid && now>=exchange.start && now<exchange.start+exchange.duration && exchange;
    if(scene.gift && (reduced.matches || now>=scene.gift.start+scene.gift.duration))delete scene.gift;
    const gift=scene.gift;
    const available=!searching && !editing() && !reduced.matches && !scene.epilogue && !choosingGuide && !offering;
    const participant=gift && (controls(gift.from) || controls(gift.to));
    const flight=available && (aid?.route ? aid : gift?.route && (!shot && !wide || participant) ? gift : null);
    const nearbyGift=available && gift?.local && !gift.shepherd && !wide && !shot;
    const unobstructed=editing() || film || scene.epilogue || searching || choosingGuide || offering || flight || nearbyGift;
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
      // An inline confirmation replaces the tray. Keep its previous camera
      // clearance even if Quiet and Keep take fewer rows than the actions.
      if(!stage?.classList?.contains?.('confirmingHere'))stageTop=top>0?top/h:1;
      const rects=[...(stage?.querySelectorAll?.('#turnTools,.controls button,.dice,h2,.turnReadout,.openingWays')||[]),
        $('routeLens'),$('upperWest'),$('upperEast'),document.querySelector('#awakening.sing'),...(lesson?[$('lessonStrip')]:[]),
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
    // On compact maps use both sides of the route for labels, just as in
    // the panorama. Returning to Follow restores the full traveler controls.
    const compactMap=wide && !unobstructed && (w<540 || h<480);
    const hold=!shot && !choosingGuide && scene.shine?.hold && now<scene.shine.start+scene.shine.duration;
    const plan=!unobstructed && (scene.architectRange || (hold && scene.fromPick));
    const survey=!!plan || (wide && (scene.survey || compactMap) && !unobstructed);
    const inset=unobstructed || survey?0:partyInset*ratio;
    const shift=unobstructed || survey?0:landscape?inset*.5:partyWidth*ratio*.4;
    const frameWidth=Math.max(.5*width,width-2*(inset-shift));
    const dt=clamp(now-lastTime,0,64);
    applyTouch();
    advancePan(dt);
    const orbit=shot && !reduced.matches;
    const waiting=scene.orbitStart!=null && !unobstructed && !wide && !pan && !drag && !reduced.matches;
    const drift=waiting?Math.sin((now-scene.orbitStart)*.00043-.85)*.145:0;
    const angle=clamp(yaw+drift,-.76,.76),tilt=pitch;
    // Resolve the seat every frame so a pin follows its traveler through
    // movement and turn changes. Map and scripted shots keep their own framing.
    const followSeat=shot || wide || editing() || panLocked() || architectPick ? null : window.Skyward?.cameraPin?.();
    const followingOther=followSeat!=null && followSeat!==scene.active;
    const fit=routeFit && !wide && !unobstructed && !followingOther;
    const overview=(wide || film) && !editing() && !searching && !scene.epilogue;
    const board=boardNodes();
    const range=cameraRange(board);
    const nodes=plan?board.filter(p=>p.n>=plan.lo && p.n<=plan.hi):overview?board.map(mapNode):board;
    const chart=nodes===scene.nodes?scene:{...scene,nodes};
    const partial=!shot && wide && range?.partial;
    const focus=partial?[range.lo,range.hi]:followingOther?[scene.pawns[followSeat].n]:null;
    const framing=focus?{focus,dark:scene.dark,light:scene.light}:chart;
    const goal=shot?cinemaFrame(now,width,height):
      frame(framing,wide && !partial,angle,tilt,wide || fit?1:zoom,frameWidth,height);
    goal.shift=shift;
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
    if(film && !shot && !wide) goal.distance=Math.max(goal.distance,goal.focal/(height*.151*zoom));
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
    }else if(!shot && !wide && (locked || editing())){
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
    }else if(!shot && !wide && scene.focus.length===1){
      const n=scene.here,aim=worldPoint(n);
      goal.focusX=aim[0]-n*model.data.stride*cm;
      goal.focusY=aim[1]-n*model.data.rise*cm;
      goal.focusZ=aim[2];
    }
    // Keep the camera over the last real island while the traveler departs.
    // Opening an already completed save shows its settled state.
    if(reduced.matches)finaleAt=null;
    const elapsed=scene.final && finaleAt!==null?now-finaleAt:Infinity;
    const finale=clamp(elapsed/2500,0,1);
    const follow=followSeat!=null && !fit;
    localZoomFloor=0;
    // A long roll may temporarily need a wider shot for choosing a landing.
    // Returning to the traveler or manually adjusting the lens restores the limit.
    const distant=fit && !pan && scene.focus.some(n=>Math.abs(n-scene.here)>1);
    const local=!wide && !unobstructed && !scene.arrival?.opening && !distant && !plan;
    if(partial)frameMap(goal,range,width,shift);
    if(local || (film && !shot && !wide && overview && !panLocked()))
      limitCameraTravel(goal,width,height,range,film);
    // Keep short rolls centered inside the same limits as the first swipe.
    if(plan){
      // Frame the outermost swappable platforms, retaining mist in any gaps.
      // Use a shallow angle so both rows of labels fit on longer routes.
      const span=plan.hi-plan.lo,step=model.data.stride*cm;
      const scale=Math.min(.94*width/(step*(span+1)),height*.56/(4.8+span*model.data.rise*cm));
      Object.assign(goal,{center:(plan.lo+plan.hi)/2,focusX:0,focusY:0,focusZ:0,
        yaw:.08,pitch:.55,lift:.035,distance:goal.focal/scale});
    }else if(!shot && !wide && (pan || centered || follow || (local && !architectPick))) {
      focusPoint(goal,pan?[pan.x,pan.y,pan.z]:follow?seatAt(scene,followSeat):worldPoint(scene.here));
    }
    // Track along the line of islands, independently of the vertical hop.
    // Ease into the destination without changing the chosen lens or manual pan.
    const traveling=!shot && !wide && !pan && !centered && !followingOther && !reduced.matches &&
      movements.find(m=>m.count>1 && now<m.end);
    if(traveling){
      const {origin,count,direction,start,stride}=traveling;
      const cursor=clamp((now-start)/stride+.32,0,count);
      const i=Math.min(count-1,Math.floor(cursor)),n=origin+i*direction;
      const a=worldPoint(n),b=worldPoint(n+direction);
      focusPoint(goal,mix3(a,b,cursor-i));
      goal.distance=Math.max(goal.distance,goal.focal/(height*.151),
        goal.focal*model.data.stride*cm*1.65/frameWidth);
    }
    // The Guardian must remain legible during a short, uninterrupted
    // fall. Keep the rescuer, the falling traveler and the landing together.
    const crossing=available && !shot && !wide && aid?.aid==='guardian';
    if(crossing){
      const endpoints=[scene.pawns[aid.i].n,aid.n];
      if(movements[aid.mover]?.count)endpoints.push(movements[aid.mover].origin);
      const rescue=frame({focus:endpoints},false,angle,tilt,.90,frameWidth,height);
      rescue.distance=Math.max(rescue.distance,goal.distance*rescue.focal/goal.focal,rescue.focal/(height*.091));
      Object.assign(goal,rescue);
    }
    if(nearbyGift){
      const pair=mix3(seatAt(scene,gift.from),seatAt(scene,gift.to),.5);
      closeUp(goal,pair,closeUps.shepherd,width,height);
      goal.distance=Math.max(goal.distance,goal.focal/(width*.194));
      goal.shift=0;
    }
    if(gathering && !shot && !wide)
      closeUp(goal,worldPoint(-scene.dark),closeUps.gathering,width,height);
    // Borrow the lens for a local decision. Keep the underlying map, pin,
    // manual pan and zoom untouched so dismissing it restores the same view.
    if(searching || choosingGuide){
      const seat=shepherd?shepherdSeat:choosingGuide?scene.active:missingSeat;
      const lens=shepherd?closeUps.shepherd:choosingGuide?closeUps.watcher:closeUps.missing;
      closeUp(goal,seatAt(scene,seat),lens,width,height);
    }
    if(offering){
      closeUp(goal,worldPoint(scene.offerTarget),closeUps.offer,width,height);
      goal.shift=0;
    }
    if(!shot || searching || choosingGuide || offering)goal.aperture=width*1.22;
    let direct=false;
    if(flight){
      guideCamera(goal,flight,now,width,height);
      direct=true;
    }else if(guideShot){
      // Glide home only after a completed transfer. A new choice, a
      // rehearsal reset or manual control should immediately take priority.
      const {last,end}=guideShot;
      // Set this once so a moving subject cannot change the speed mid-return.
      guideShot.returnMs??=clamp(560+Math.abs(goal.center-last.center)*55,560,1350);
      if(available && cam && now>=end && now<end+guideShot.returnMs && !drag && !held.size && !architectPick && !m.open && !nearbyGift && !aid){
        blendView(goal,last,(now-end)/guideShot.returnMs,width);
        direct=true;
      }else guideShot=null;
    }
    const moving=approachCamera(goal,dt,now,{hold,direct,searching,gathering,crossing});
    lastTime=now;
    const v=view(cam,width,height);v.pixel=ratio;v.wide=!!plan || (wide && !shot);v.cy=height*(film ? .5 : lesson ? .525 : w<700&&h>550 ? .48 : s.dice ? .479 : .525);v.cinema=film;
    v.editing=editing();v.finale=!!scene.final;
    v.survey=survey;
    if(plan)v.cy=height*.50;
    else if(compactMap)v.cy=height*(w<h?.49:.50);
    v.pathHover=highlightedPart==='guide'?null:highlighted;
    if(v.editing)v.cy=height*.5;
    else v.cy-=height*cam.lift;
    v.cx-=cam.shift;
    if(scene.orbitStart!=null && !unobstructed && !wide && !pan){
      v.cy=height*(h<=550?.56:w<700?.54:.56);
      if(!locked)v.cx=width*.5-(landscape?shift*.45:0);
    }
    if(flight)v.guideRoute=flight.route;
    if(searching || choosingGuide || flight || offering || nearbyGift){v.cinema=true;v.wide=false;v.survey=false}
    if(scene.opening)launchView=v;
    if(scene.arrival?.opening && !reduced.matches && !unobstructed)followStar(v,scene.arrival,now);
    if(scene.epilogue || (editing() && scene.final<0)){
      const endingFrame=scene.final<0?window.CelestialScene.abyssFrame:window.CelestialScene.victoryFrame;
      const flight=endingFrame(scene,elapsed);
      followEnding(v,flight);
      if(!editing())window.Skyward?.endingFrame?.(flight);
    }else if(!editing())lastView=v;
    if(shot && !searching)v.aperture=cam.aperture;
    frameEdges(v);
    v.safeRight=inset;
    if(tray && !unobstructed)v.tray=tray;
    if(partyBox && !unobstructed && !survey)v.party={px:(partyBox.left+partyBox.width*.5)*ratio,
      py:(partyBox.top+partyBox.height*.5)*ratio,w:(partyBox.width+10)*ratio,h:(partyBox.height+10)*ratio};
    v.safeBottom=unobstructed?0:height*Math.max(1-stageTop,landscape?.33:w<760?.36:.27);
    const progress=new Map();
    let wasRising=reveals.size>0;
    for (const [n,start] of reveals) {
      const value=reduced.matches?1:clamp((now-start)/pathRiseMs,0,1);
      if(value>=1) reveals.delete(n); else progress.set(n,value);
    }
    // Advance from the animation clock so undo, scene switches and speed
    // changes can't leave timers behind. Never replay a backlog after hiding.
    for(const m of movements){
      if(m.onContact && (reduced.matches || now>=landingTime(m))){
        m.onContact();
        delete m.onContact;
      }
      if(m.cues)soundFootfalls(m,reduced.matches?m.end:now);
      if(m.guideCatchAt!=null && !m.pulsed && now>=m.guideCatchAt){
        m.pulsed=true;
        if(now<m.guideCatchAt+150)journeyAudio.play(['guideCatch'],m.guideCatchAt);
      }
      if(!m.ignite)continue;
      const contact=landingTime(m);
      if(now<contact && !reduced.matches)continue;
      delete m.ignite;
      if(now<contact+250 && m===movements[scene.fireKeeper])journeyAudio.play(['ignite']);
    }
    const clearing=new Map();
    for(const [n,m] of mistLandings){
      // Use the live motion so the Martyr's lead-in also delays the clearing.
      const contact=landingTime(m);
      const endpoint=isThreshold(n);
      const amount=reduced.matches?1:clamp((now-contact)/(endpoint?940:680),0,1);
      // The rules know both ends from the start, so their kind never changes.
      // Fade in the stone at footfall, even after a long fall or a Martyr flight.
      if((reduced.matches || now>=contact) && !m.named){
        m.named=true;
        window.Skyward?.revealLanding?.(n);
        if(m.deciding && now-contact<1000 && !lesson){
          if(!m.narrated)window.Skyward?.firstLanding?.(n);
          const watcher=n<0 && scene.nodes.find(p=>p.n===n)?.watcher;
          if(watcher && watcher!=='?' && !reduced.matches)scene.meeting={n,watcher,start:contact,
            caught:m.guideCatchAt!=null || m.catcher!=null || scene.sparrow?.n===n};
        }
      }
      if(endpoint && (reduced.matches || now>=contact)){
        wasRising=true;
        if(!reduced.matches && now-contact<220)progress.set(n,(now-contact)/220);
      }
      if(amount===1)mistLandings.delete(n);else clearing.set(n,amount);
    }
    let fading=false;
    for(const p of scene.nodes){
      p.hover=p.can && highlightedPart==='island' && p.n===highlighted;
      const lit=!lesson && !v.editing && v.pathHover===p.n;
      if(!lit && !p.labelFade)continue;
      p.labelFade=reduced.matches?Number(lit):clamp((p.labelFade||0)+dt/(lit?240:-170),0,1);
      if(p.labelFade>0 && p.labelFade<1)fading=true;
    }
    const motions=movements.map(m=>m.count && !reduced.matches && now<m.end
      ? hopFrame(m,now,scene)
      : {...m,walk:reduced.matches || m.start===m.end?1:clamp((now-m.start)/(m.end-m.start),0,1)});
    const mapKey=chart===scene?'':nodes.map(p=>p.found?p.n:'?').join(',');
    const key=[...Object.values(cam),v.cx,v.cy,v.x,v.y,v.z,v.distance,v.pitch,v.yaw,mapKey].join('/');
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
    shown=draw(surface,v,chart,{motions,finale,reveals:progress,clearing,selection:editing()?editor.overlay:null},reduced.matches?0:now*.001,styles,dirty);
    positionBoardNames(ratio);
    positionPathHint(v);
    if(searching)window.JourneyPause?.mark(reactionTarget(missingSeat),w,h);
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
    if(scene.meeting && (reduced.matches || now-scene.meeting.start>=2080))delete scene.meeting;
    if(scene.shine && (reduced.matches || now>=scene.shine.start+scene.shine.duration))delete scene.shine;
    if (!reduced.matches) {
      if (scene.words || scene.sparrow || scene.blessing || scene.gathering || fading || watching || moving || guideShot || orbit || waiting || finale<1 || (v.epilogue && !v.epilogue.done) || scene.gift || scene.exchange || scene.arrival || scene.shine || reveals.size || mistLandings.size || movements.some(m=>m.end>now)) wake();
      else {clearTimeout(idleTimer);idleTimer=setTimeout(wake,32)}
    }
  }
  // The speech bubble uses the same projection as its traveler.
  function reactionTarget(i){
    const p=shown.people?.find(p=>p.i===i);
    if(!p || !scene || editing())return null;
    const size=p.size/ratio;
    return {x:p.x/ratio,y:p.y/ratio,size};
  }
  init();
  window.CelestialWorld={sync,narrate,resetRehearsal,holdForTraveler,startDescent,replayEnding,watchingEnding:()=>watching,setView,isSkyward,cinema,cinemaShot,highlight,transfer,pathExchange,blessPath,beginTravel,stepSounds,arrivingAt,camera,focus,lookAt,followTraveler,layout,edit:()=>editor?.open(),
    showAllPaths(){
      // Scope the showcase to this practice position. The next turn or
      // returning to a saved game builds an ordinary scene again.
      if(!scene)return;
      scene.survey=true;
      document.body.classList.toggle('pathSurvey',true);
      toggleAll(true);
    },
    watchfireSound,scriptedAnimation,reactionTarget,chooseStyle,chooseLineup,roomLooks,syncLooks,refreshLooks,styleName,styleFor:i=>styles[i]};
  window.CelestialWorld.studyPath=n=>{
    if(!scene?.survey || !(isPath(n) || isThreshold(n)))return;
    if(!pan || Math.abs(worldPoint(n)[0]-pan.x)>model.data.stride*cm*3)cam=null;
    lookAtPoint(worldPoint(n));
    layout();
  };
})();
