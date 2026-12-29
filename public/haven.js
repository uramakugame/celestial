// The title uses the same Origin mesh, camera and travelers as the board.
(() => {
  'use strict';
  const box=document.getElementById('haven');
  const [base,people]=box.querySelectorAll('canvas');
  const draw=window.CelestialSoftware(base);
  const g=people.getContext('2d');
  const S=window.CelestialScene;
  const node={n:0,found:true,kind:'origin'};
  const pawns=[0,1,2,3].map(i=>({n:0,i}));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let seats=[], timer;

  // The mesh is static. Only redraw the four idle sprites at pixel-art speed.
  function animate(){
    if (document.hidden) return;
    const seconds=reduced.matches?1:performance.now()/1000;
    g.clearRect(0,0,people.width,people.height);
    for (const {x,y,q,i} of seats) {
      g.fillStyle='#06102bae';
      g.beginPath();
      g.ellipse(x,y,q*.39,q*.12,0,0,Math.PI*2);
      g.fill();
      drawTraveler(g,Math.round(x),Math.round(y),1.2*q,seconds,1,1,window.CelestialWorld.styleFor(i));
    }
    if (!reduced.matches) timer=setTimeout(animate,80);
  }
  function refresh(){
    clearTimeout(timer);
    if (document.hidden || !box.clientWidth || !box.clientHeight) return;
    const r=Math.min(2,window.devicePixelRatio||1);
    const w=Math.round(box.clientWidth*r),h=Math.round(box.clientHeight*r);
    base.width=people.width=w;
    base.height=people.height=h;
    const v=S.view(S.frame({nodes:[node],focus:[0]},false,.39,.49,1.23,w,h),w,h);
    v.cy=h*.52;
    draw(v,[S.item(node)]);
    seats=pawns.map(({i})=>({...S.project(v,S.seatAt({pawns},i)),i}))
      .sort((a,b)=>b.depth-a.depth);
    animate();
  }
  // The observer also stops the idle loop when the foyer leaves the screen.
  window.refreshHavenTravelers=()=>{if(reduced.matches)refresh()};
  new ResizeObserver(refresh).observe(box);
  reduced.addEventListener?.('change',refresh);
  document.addEventListener('visibilitychange',refresh);
})();
