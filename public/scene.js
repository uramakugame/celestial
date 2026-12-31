// Every position is public, even when the card on it is still face down.
(() => {
  'use strict';
  const {sin, cos, min, max, abs, PI} = Math;
  const clamp = (v, lo, hi) => max(lo, min(hi,v));
  // Keep the original 4.25 world-unit stride at the Unreal board's 220 cm.
  const cm = 4.25/220, settings=()=>window.CelestialProfile.data;
  const tileScale = n => (settings().tiles[n]?.scale??100)/100;
  // The Summit's gold tiers hide more of the step than the Precipice's
  // slim rim. Correct by +12 / -6 cm at the default 40 cm rise. Keep a
  // flat Studio board flat and preserve manual offsets.
  const lift = (n,p,extent) => {
    const up=p.tiles[n]?.up||0;
    if(!n || (extent==null ? !isThreshold(n) : abs(n)!==extent) || window.CelestialIsland.classic)return up;
    return up+p.rise*(n>0 ? .30 : -.15);
  };
  const worldPoint = (n,extent) => {
    const p=settings(), tile=p.tiles[n];
    return [(n*p.stride+(tile?.across||0))*cm,(n*p.rise+lift(n,p,extent))*cm,(tile?.depth||0)*cm];
  };
  const ease = n => n*n*(3-2*n);
  const lerp = (a,b,k) => a+(b-a)*k;
  const mix3 = (a,b,k) => a.map((v,i)=>lerp(v,b[i],k));
  const meshes = new Map();

  // Short readings for the board and movement tray use the same public card.
  function pathSummary(p) {
    if(!p.found)return '';
    if(Number.isInteger(p.kind))return paths[p.kind][1];
    if(p.kind==='origin')return 'No Guide can watch over this Path.';
    return ''; // Thresholds are read by selecting the platform.
  }

  function snapshot(options) {
    const pawns = s.p.map((p,i)=>({
      n:p.x, i, h:p.h.slice(), name:who(i), color:colors[i], canWatch:canWatch(i)
    }));
    const nodes = [], hereNow = here();
    const pending = s.phase==='offer' || s.phase==='catch';
    const finishing = s.phase==='end';
    const focus = [hereNow];
    const final = finishing ? Math.sign(hereNow) : 0;
    for (const n of boardNums()) {
      const route = options.find(r=>r.x===n);
      const picked = architectPick?.first===n;
      const arch = picked || architectPick?.targets.has(n);
      const chosen = pending && (s.to===n || (s.phase==='catch' && s.catchAt===n));
      const threshold = isThreshold(n);
      const found = threshold ? thresholdReached(n) : !n || !!s.seen[n];
      const faceDown = !found && !route && !chosen && !arch;
      const kind = !n ? 'origin' : threshold ? n<0 ? 'precipice' : 'summit' : !found ? 'unknown' : at(n);
      // The renderer needs the kind for the mist, but even a legal move
      // must leave an unvisited threshold unnamed.
      const place = threshold && !found ? '???' : loc(n);
      const title = threshold && found ? (n<0 ? 'The Precipice' : 'The Summit') :
        n && found ? paths[kind][0] : place;
      // The scene needs only the public name, never an unrevealed Guide ID.
      const watcher = !n || !slot(n) ? null : n<0 && !s.known[n] ? '?' : gname(s.slot[n]);
      const status = watcher==='?' ? 'Waiting' : watcher || (!n ? '' : n<0 ? 'Empty' : 'Unguarded');
      const cue = arch ? (picked ? 'Deselect' : architectPick.first==null ? 'Select' : 'Swap') :
        chosen ? (s.phase==='offer' ? 'Offer a guide' : n===s.catchAt ? 'Catch' : 'Landing') :
        !route ? '' : route.stay==='Keep watch' ? route.stay : route.stay ? 'Stay' :
        route.thresholdReturn ? route.thresholdReturn :
        n>0 && !slot(n) ? hand().length ? 'Offer Guide' : 'Martyr' :
        route.travel==='Retrace' || route.travel===pathName(Path.BeaconHill) ? route.travel : route.travel ? 'Return' : 'Move';
      nodes.push({n,extent:n<0?darkLimit():lightLimit(),kind,title,place,found,faceDown,status,watcher,cue,picked,can:!!(route||arch),primary:n===hereNow});
      if (chosen || arch || route) focus.push(n);
    }
    return {nodes,pawns,focus,dark:darkLimit(),light:lightLimit(),active:s.a,final,turn:s.turn,phase:s.phase,here:hereNow,
      opening:s.phase==='spread' && !s.rolled,
      journey:s.journey,mode:lesson?'lesson':practice?'practice':online?'room':'local'};
  }

  // Without motion data this describes the committed destination. The painter
  // waits for contact on the final hop before showing the same keeper.
  function keeperAt(scene,n,motions) {
    return scene.pawns.findIndex((person,i)=>{
      const move=motions?.[i];
      return person.canWatch && person.n===n && (!move?.moved || (!move.to && move.walk===1));
    });
  }

  // The map frames the supplied islands. Normal play frames only the current decision.
  function frame(scene,wide,yaw,pitch,zoom,w,h) {
    const ns = wide ? scene.nodes.map(node=>node.n) : scene.focus;
    let lo=min(...ns), hi=max(...ns);
    const span = hi-lo, config=settings();
    const X=cm*config.stride, Y=cm*config.rise;
    const extra=ns.reduce((bounds,n)=>{
      const tile=config.tiles[n];
      bounds.y=max(bounds.y,abs(lift(n,config,n<0?scene.dark:scene.light))*cm);
      if(tile){
        bounds.x=max(bounds.x,abs(tile.across)*cm+1.7*(tileScale(n)-1));
        bounds.z=max(bounds.z,abs(tile.depth)*cm+1.6*(tileScale(n)-1));
      }
      return bounds;
    },{x:0,y:0,z:0});
    const f = max(1.7*h,.82*w);
    const ang = yaw * (span>2 ? 2/span : 1);
    // Bound by both horizontal and vertical extents of the stones, including their depth.
    const rx = (X*span/2+1.64+extra.x), ry=Y*span/2+1.75+extra.y;
    const dz=(rx*abs(sin(ang))+(1.6+extra.z)*cos(ang));
    const paddingDepth=dz*cos(pitch)+ry*sin(pitch);
    const needW = f*(rx*cos(ang)+(1.6+extra.z)*abs(sin(ang)))/(.46*w)+paddingDepth*.68;
    const needH = f*(ry*cos(pitch)+dz*sin(pitch))/(.44*h)+paddingDepth*.48;
    const base = max(f/(h*.181),needW,needH);
    const center = (lo+hi)/2 - Math.sign(ang)*min(.35,.055*span);
    return {center,focusX:0,focusY:0,focusZ:0,yaw:ang,pitch,distance:max(4.9, base/zoom),focal:f};
  }
  function view(camera,w,h) {
    const {center, yaw, pitch, distance, focal} = camera;
    return {x:settings().stride*cm*center+(camera.focusX||0),y:settings().rise*cm*center+(camera.focusY||0),z:camera.focusZ||0,width:w,height:h,cx:w*.5,cy:h*.495,
      yaw,pitch,distance,focal};
  }
  function project(v,[x,y,z]) {
    const dx=x-v.x,dy=y-v.y,dz=z-v.z;
    const away=dx*sin(v.yaw)-dz*cos(v.yaw);
    const depth=v.distance+away*cos(v.pitch)-dy*sin(v.pitch);
    const q=v.focal/max(.1,depth);
    return {x:v.cx+(dx*cos(v.yaw)+dz*sin(v.yaw))*q,
      y:v.cy-(dy*cos(v.pitch)+away*sin(v.pitch))*q, q,depth};
  }
  function seatAt(scene,i) {
    const n=scene.pawns[i].n;
    const party=scene.pawns.filter(p=>p.n===n);
    const j=party.findIndex(p=>p.i===i);
    const [x,y,z]=worldPoint(n,n<0?scene.dark:scene.light), k=tileScale(n);
    const offsets=[null,[[0,.32]],[[-.55,.2],[.54,.23]],
        [[-.9,.15],[.08,.42],[.92,.12]],
        [[-.66,.70],[-1.06,-.50],[.58,-.55],[1.02,.75]]][party.length];
    return [x+offsets[j][0]*k,y+.025,z+offsets[j][1]*k];
  }
  // Both the camera and the sprite sample the same arc. Turning the camera
  // during the plunge cannot rotate the traveler back through the island.
  function abyssFrame(scene,elapsed){
    const duration=endingDuration(scene.journey,'the Abyss'),time=clamp(elapsed,0,duration);
    const progress=time/duration;
    const step=ease(clamp((progress-.08)/.41,0,1));
    const drop=clamp((progress-.38)/.51,0,1);
    const rim=worldPoint(scene.here,scene.dark),scale=tileScale(scene.here);
    const start=seatAt(scene,scene.active);
    const lip=[rim[0]-2.53*scale,start[1],rim[2]+.82*scale];
    const point=mix3(start,lip,step);
    point[1]+=.55*sin(PI*step)-4.9*drop*drop;
    // Let the traveler lead the camera. Ease to a stop just below the
    // last glimmer, leaving the Precipice above the frame.
    const slide=ease(clamp((progress-.14)/.47,0,1));
    const anchor=mix3(rim,lip,slide);
    anchor[1]-=4.62*ease(clamp((progress-.5)/.48,0,1));
    return {abyss:true,time,duration,progress,anchor,point,step,drop,
      landed:progress>=.89,done:time>=duration};
  }
  // One clock drives the camera, the light and the list of Guides. An
  // already completed save uses the last frame without replaying the trip.
  function victoryFrame(scene,elapsed) {
    const {active,light}=scene;
    if(scene.journey!=='9/9'){
      const duration=endingDuration(scene.journey),time=clamp(elapsed,0,duration);
      return {time,duration,progress:light*clamp(time/(duration-400),0,1),
        landed:time>=duration-600,done:time>=duration};
    }
    const depart=lightDepartureMs;
    const gap=guideHeight(1)+1.65;
    // Give the traveler a real spot on a crowded Origin without touching
    // any pawn in the rules snapshot or in the saved game.
    const home={...scene,pawns:scene.pawns.map(p=>p.i===active?{...p,n:0}:p)};
    const seat=seatAt(home,active);
    const {stride,sun,ascent}=returnTiming;
    const arrival=depart+light*stride, duration=endingDuration(scene.journey);
    const time=clamp(elapsed,0,duration);
    const progress=clamp((time-depart)/stride,0,light);
    // Ease past each jewel without stopping between islands. A short rise in
    // the middle of each span keeps the light clear of both Guide crowns.
    function route(steps,tracking=false) {
      const d=clamp(steps,0,light);
      const i=min(light-1,Math.floor(d)), f=d-i;
      const u=lerp(f,ease(f),tracking?.17:.76);
      const n=light-i;
      const floor=mix3(worldPoint(n,light),worldPoint(n-1,light),u);
      const point=floor.slice();
      point[1]+=gap+.24*sin(PI*f)**2;
      return {floor,point};
    }
    const descent=ease(clamp((time-arrival)/1310,0,1));
    const returnSpot=[seat[0],seat[1]+.58,seat[2]];
    function position(ms){
      const head=route((ms-depart)/stride).point;
      if(ms<=arrival)return head;
      return mix3(head,returnSpot,ease(clamp((ms-arrival)/1310,0,1)));
    }
    const lift=clamp((time-sun)/ascent,0,1);
    return {time,duration,home,seat,progress,stride,depart,arrival,descent,gap,lift,
      position,anchor:route(progress,true).floor,point:position(time),
      form:ease(clamp((time-arrival-1080)/570,0,1)),
      landed:time>=arrival+1650,done:time>=duration};
  }
  // A single legal move can cross many islands. These are only footholds
  // for the renderer. Nothing here discovers a Path or changes a hand.
  function hopMotion(from,origin,target,start,fall=null,priorFacing=1,catcher=null) {
    const count=abs(target-origin), direction=Math.sign(target-origin);
    const speed=100/settings().speed;
    const stride=(count===1?640:count<=3?545:count<=6?485:410)*speed;
    const pause=min(100*speed,stride*.20);
    const recovery=fall?(fall==='Hard Fall'?510:350)*speed:0;
    const end=start+count*stride+recovery;
    // A forced descent keeps the old stance. A voluntary step turns to lead.
    const motion={from,origin,count,start,end,stride,pause,direction,fall,recovery,
      facing:fall?priorFacing:direction,moved:true,catcher:null,priorFacing};
    if(catcher!=null)assistFall(motion,catcher);
    return motion;
  }
  function assistFall(motion,catcher) {
    // A helping hand extends recovery only, preserving the impact frame.
    if(!motion?.fall || motion.catcher!=null)return;
    const hold=730*100/settings().speed;
    motion.catcher=catcher;
    motion.end+=hold;
    motion.recovery+=hold;
  }
  function hopFrame(m,now,scene) {
    const elapsed=clamp(now-m.start,0,m.end-m.start);
    const leg=min(m.count-1,Math.floor(elapsed/m.stride));
    const phase=elapsed-leg*m.stride;
    const n=m.origin+leg*m.direction;
    const air=m.stride-m.pause, walk=clamp(phase/air,0,1);
    const foothold=x=>{
      const [a,b,c]=worldPoint(x,x<0?scene.dark:scene.light);
      // Land near the front edge when passing a group at Origin.
      const occupied=scene.pawns.some(p=>p.n===x);
      return [a,b+.025,c+(occupied?1.02:.32)*tileScale(x)];
    };
    const from=leg?foothold(n):m.from;
    const to=leg===m.count-1?null:foothold(n+m.direction);
    const landed=phase>=air;
    const contact=landed?min(1,(phase-air)/m.pause):0;
    let pose=null,assist=null,facing=m.facing;
    if(m.fall){
      facing=m.priorFacing;
      const hard=m.fall==='Hard Fall', backward=m.direction!==facing;
      const recover=to?0:clamp((phase-air)/(m.pause+m.recovery),0,1);
      // Buckle on contact, brace, then lift the torso and rebalance over the boots.
      const lean=ease(clamp(elapsed/(air*.66),0,1));
      const rise=ease(clamp((recover-.16)/.84,0,1));
      const pitch=backward?-(hard?1.13:.73):(hard?1.30:.88);
      const compression=to?.32*sin(PI*contact):sin(PI*Math.sqrt(recover));
      pose={angle:pitch*lean*(1-rise)-Math.sign(pitch)*.12*sin(PI*rise),
        brace:lean*(1-rise),compression,backward,hard};
      if(!to && m.guideCatchAt!=null){
        // The jewel dips first. The leading ripple reaches the boots
        // at contact, regardless of hop duration or playback speed.
        const approach=clamp((walk-.08)/.92,0,1);
        if(approach>0){
          const dip=ease(clamp(approach/.66,0,1))*(1-ease(clamp((recover-.08)/.70,0,1)));
          const impact=m.end-m.recovery-m.pause;
          const wave=landed?1+recover*2.35:(now-m.guideCatchAt)/(impact-m.guideCatchAt);
          const brace=ease(clamp(wave,0,1));
          pose.cradle={dip,wave,recover};
          pose.angle*=1-.57*brace;
          pose.compression*=1-.44*brace;
          pose.brace*=1-.50*brace;
        }
      }else if(!to && m.catcher!=null){
        // Turn to meet the helper only as the boots touch down. Before
        // that, the stumble still follows the traveler's previous facing.
        const reach=ease(clamp((walk-.39)/.61,0,1));
        const u=.20*reach+.80*recover;
        const brace=ease(clamp((u-.19)/.17,0,1))*(1-ease(clamp((u-.39)/.34,0,1)));
        if(landed)facing=m.facing;
        if(reach>0)assist={i:m.catcher,u,brace};
        pose.angle=pose.angle*(1-reach)+.255*brace;
        pose.brace*=1-reach;
        pose.compression=brace;
      }
    }
    const step=n+m.direction;
    // Only skipped, undiscovered Paths briefly support a foot. Follow the
    // current jump clock through speed changes, hard falls and pauses.
    const support=to && scene.nodes.some(p=>p.n===step && !p.found)
      ? ease(clamp((walk-.65)/.35,0,1))*(1-ease(contact)) : 0;
    return {from,to,walk,contact,pose,facing,assist,moved:true,step,foothold:support,
      progress:elapsed/(m.end-m.start)};
  }
  function geometry(node) {
    const key = node.kind+'/'+Math.sign(node.n);
    if (!meshes.has(key)) meshes.set(key,window.CelestialIsland(node.kind, Math.sign(node.n)));
    return meshes.get(key);
  }
  const hiddenAlpha = .55;
  function item(node,t=1) {
    const [x,y,z] = worldPoint(node.n,node.extent), k=ease(t);
    // Keep a footprint for labels and picking, never paint a platform in the mist.
    const endpoint=node.kind==='summit'||node.kind==='precipice';
    const mesh=geometry(node.found===false ? {kind:'marker',n:node.n} : node);
    // The traveler is already touching a threshold when its mist starts to part.
    const rise=endpoint?1:k;
    return {mesh,x,y:y-(1-rise)*1.15,z,alpha:node.found===false ? 0 : k,
      reveal:k,
      scale:(.64+.36*rise)*tileScale(node.n),
      ambient:node.extent?(node.n>0?settings().sun:node.n<0?settings().moon:'#70e3ce'):null,
      region:clamp(node.n/(node.extent||5),-1,1)};
  }
  const guideHeight=scale=>1.25*settings().size*.01+.20*scale+settings().floatGap*cm;
  function guideItem(node,stone) {
    if(!node.watcher)return null;
    // A Dark Guide is already waiting above the mist. Anchor it to the
    // finished deck so only the catch animation can lower the jewel.
    const dark=node.n<0;
    const {x,z}=stone;
    const y=dark && stone.reveal<1 ? worldPoint(node.n,node.extent)[1] : stone.y;
    const scale=dark ? tileScale(node.n) : stone.scale;
    const mesh=geometry({kind:'guide',n:dark?-1:1});
    const alpha=node.watcher==='?' ? hiddenAlpha : dark ? 1 : stone.alpha;
    return {mesh,x,z,y:y+guideHeight(scale),scale,alpha};
  }
  window.CelestialScene = {snapshot,pathSummary,keeperAt,frame,view,project,worldPoint,seatAt,abyssFrame,victoryFrame,hopMotion,assistFall,hopFrame,item,guideItem,guideHeight,clamp,ease,lerp,mix3,tileScale,cm};
})();
