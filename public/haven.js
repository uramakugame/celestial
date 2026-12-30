// The title uses the same Origin mesh, camera and travelers as the board.
(() => {
  'use strict';
  const box=document.getElementById('haven');
  const frame=box.querySelector('canvas');
  // Keep the cached rock out of the DOM. Only the complete scene can be displayed.
  const base=document.createElement('canvas');
  const g=frame.getContext('2d');
  const draw=window.CelestialSoftware(base);
  const S=window.CelestialScene;
  const node={n:0,found:true,kind:'origin',extent:1,primary:true};
  const pawns=[0,1,2,3].map(i=>({n:0,i}));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let seats=[], timer, view;

  // Composite the particles, island and travelers in that order on every frame.
  function animate(){
    if (document.hidden) return;
    const seconds=reduced.matches?1:performance.now()/1000;
    // Whole device pixels keep the fine compass inlay steady as Origin floats.
    const ratio=window.devicePixelRatio||1;
    const lift=Math.round(Math.cos(seconds*2*Math.PI/6.8)*frame.height*.013*ratio/view.pixel);
    box.style.transform=reduced.matches?'none':`translateY(${lift/ratio}px)`;
    g.clearRect(0,0,frame.width,frame.height);
    g.save();
    window.CelestialAir.flecks(g,view,node,seconds,true);
    g.restore();
    g.drawImage(base,0,0);
    g.globalCompositeOperation='source-over';
    for (const {x,y,q,i} of seats) {
      g.fillStyle='#06102bae';
      g.beginPath();
      g.ellipse(x,y,q*.39,q*.12,0,0,Math.PI*2);
      g.fill();
      drawTraveler(g,Math.round(x),Math.round(y),1.19*q,seconds,1,1,window.CelestialWorld.styleFor(i));
    }
    if (!reduced.matches) timer=setTimeout(animate,80);
  }
  function refresh(){
    clearTimeout(timer);
    if (document.hidden || !box.clientWidth || !box.clientHeight) return;
    const r=Math.min(2,window.devicePixelRatio||1);
    const w=Math.round(box.clientWidth*r),h=Math.round(box.clientHeight*r);
    frame.width=base.width=w;
    frame.height=base.height=h;
    // A shallower angle keeps the nearest lantern clear of the compass.
    view=S.view(S.frame({nodes:[node],focus:[0]},false,.21,.49,1.23,w,h),w,h);
    view.pixel=r;
    view.cy=h*.52;
    node.pt=S.project(view,S.worldPoint(0));
    const stone=S.item(node);
    draw(view,[stone]);
    // Origin's illumination is time-independent, so cache both layers.
    const terrain=base.getContext('2d');
    terrain.save();
    terrain.globalCompositeOperation='destination-over';
    window.CelestialArt.islandGlow(terrain,view,stone,node);
    window.CelestialArt.islandLight(terrain,view,node,0);
    terrain.restore();
    seats=pawns.map(({i})=>({...S.project(view,S.seatAt({pawns},i)),i}))
      .sort((a,b)=>b.depth-a.depth);
    animate();
  }
  // The observer also stops the idle loop when the foyer leaves the screen.
  window.refreshHavenTravelers=()=>{if(reduced.matches)refresh()};
  for(const canvas of [frame,base])canvas.addEventListener('contextrestored',refresh);
  new ResizeObserver(refresh).observe(box);
  reduced.addEventListener?.('change',refresh);
  document.addEventListener('visibilitychange',refresh);
})();
