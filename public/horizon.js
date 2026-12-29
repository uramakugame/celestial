// Draw the invitation scene locally so the single-file game needs no image requests.
(() => {
  const horizon = document.querySelector('.skyline');
  const title = document.querySelector('.frontTitle');
  const layer = document.createElement('canvas');
  horizon.appendChild(layer);
  const pen = layer.getContext('2d');
  function landscape() {
    if (!horizon.clientWidth) return;
    const w = horizon.clientWidth, h = horizon.clientHeight;
    const rect = title.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.bottom - horizon.getBoundingClientRect().top;
    const size = parseFloat(getComputedStyle(title).paddingBottom);
    const scale = Math.min(size / 315, w / 670);
    // A collapsed title has no drawing area. Dividing by zero below would
    // produce infinite ridge bounds and freeze the entire lobby.
    if (!(scale > 0)) return;
    const dpr = Math.min(devicePixelRatio, 2);
    layer.width = Math.round(w * dpr);
    layer.height = Math.round(h * dpr);
    pen.setTransform(scale * dpr, 0, 0, scale * dpr, x * dpr, y * dpr);
    const left = -x / scale, right = (w - x) / scale, bottom = (h - y) / scale;
    let seed = 1543;
    const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296);
    function gradient(g, colors) {
      colors.forEach((c,i) => g.addColorStop(i / (colors.length - 1), c));
      return g;
    }
    function fade(a,b,colors) {
      return gradient(pen.createLinearGradient(0,a,0,b), colors);
    }
    function circle(r,fill,stroke,width=1) {
      pen.beginPath();
      pen.arc(0,-142,r,0,Math.PI*2);
      if (fill) { pen.fillStyle = fill; pen.fill(); }
      if (stroke) { pen.strokeStyle = stroke; pen.lineWidth = width; pen.stroke(); }
    }
    function line(ax,ay,bx,by,color,width=1) {
      pen.beginPath();
      pen.moveTo(ax,ay);
      pen.lineTo(bx,by);
      pen.lineWidth = width;
      pen.strokeStyle = color;
      pen.stroke();
    }
    pen.fillStyle = fade(-406,26,['#332c6000','#403665b3','#93617a','#f0a86f']);
    pen.fillRect(left,-406,right-left,432);
    for (let i=0; i<570; i++) {
      const lx = left + random()*(right-left), ly = random()*375 - 425;
      pen.fillStyle = 'rgba(255,223,184,' + (random()*.75) + ')';
      const m = .6 + random()*1.35;
      pen.fillRect(lx,ly,m,m);
    }
    circle(370,gradient(pen.createRadialGradient(0,-142,0,0,-142,370),
      ['#ffda87','#ffb36555','#eba67516','#83609c00']));
    for (let i=0;i<120;i++) {
      const angle = i * Math.PI / 60;
      const u = Math.cos(angle), v = Math.sin(angle);
      const ray = i%15===0 ? 155 : i%5===0 ? 134 : 78 + random()*29;
      line(64*u,64*v-142,ray*u,ray*v-142,'#ffda8f88',i%5===0 ? 1.4 : .6);
    }
    for (const r of [59,79,114,118,156]) circle(r,null,'#ffdf9980',.85);
    for (let i=0;i<12;i++) {
      const t = i*Math.PI/6, lx=116*Math.cos(t), ly=116*Math.sin(t)-142;
      line(lx-5,ly,lx+5,ly,'#fff0b5',1.6);
      line(lx,ly-9,lx,ly+9,'#ffdfa8',2);
    }
    circle(52,fade(-194,-90,['#211d3f','#43345a','#eaa67e']),'#ffebad',1.7);
    pen.beginPath();
    pen.arc(0,-142,51,0,Math.PI*2);
    pen.fillStyle = fade(-197,-90,['#ffffc8','#ffdf9d','#fda870']);
    pen.fill();
    pen.beginPath();
    pen.arc(2,-146,46,0,Math.PI*2);
    pen.fillStyle=fade(-195,-99,['#211d40','#42315c','#bc7565']);
    pen.fill();
    // Layered ridges with fine, irregular silhouettes.
    function ridge(base,slope,noise,color,trees=false) {
      let f = 0;
      const a = random()*10, b = random()*10;
      pen.beginPath();
      pen.moveTo(left,bottom+1);
      for(let i=left-1;i<=right+3;i+=1.4) {
        f = .89*f + (random()-.5)*3.6;
        const v = Math.sin(a+i/59)*.59+Math.sin(b+i/27)*.36+Math.sin(i/13+a)*.17;
        const z = base-slope*Math.min(Math.abs(i),650)+v*noise+f;
        pen.lineTo(i,z);
        if (trees && Math.abs(i)>116 && random()>.63) {
          const tall = (7+random()*39)*Math.min(1,Math.abs(i)/400);
          pen.lineTo(i-tall*.14,z-1);
          pen.lineTo(i,z-tall);
          pen.lineTo(i+tall*.14,z);
        }
      }
      pen.lineTo(right,bottom+1);
      pen.closePath();
      pen.fillStyle = color;
      pen.fill();
    }
    ridge(-77,.18,31,'#a46e78');
    ridge(-42,.23,34,'#765273');
    ridge(-29,.19,34,'#503f65');
    ridge(-6,.23,26,'#293051',true);
    pen.fillStyle = fade(0,Math.max(90,bottom),['#b28287','#534069','#252a49','#10182b']);
    pen.fillRect(left,0,right-left,bottom+2);
    for (let i=0;i<850;i++) {
      const py = random()*Math.max(150,bottom);
      const px = (random()-.5)*(py*3+530);
      const length = 3+random()*19;
      line(px,py,px+length,py,Math.abs(px)<18+py*.2 ? '#ffdb8c99' : '#dbbed62a',random()*2);
    }
    ridge(87,.42,17,'#161f39',true);
    ridge(170,.53,28,'#10172c',true);
    ridge(245,.56,19,'#0b1224',true);
    pen.fillStyle=fade(0,Math.max(180,bottom),['#10132600','#10132655','#080e1cce']);
    pen.fillRect(left,0,right-left,bottom+2);
  }
  new ResizeObserver(landscape).observe(horizon);
})();
