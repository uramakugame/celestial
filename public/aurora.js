// The lights live far beyond the valley. The little stone satellites, in contrast,
// share the islands' world coordinates, so they drift past one another on a turn.
(() => {
  'use strict';
  const {sin,cos,abs,min,max,PI} = Math;
  const tau=2*PI;
  const sat=x=>min(1,max(0,x));
  const blend=(a,b,n)=>a+(b-a)*n;
  const rgb=(a,b,n)=>{
    let hex='#';
    for (let shift=16;shift>=0;shift-=8) {
      const c=blend((a>>shift)&255,(b>>shift)&255,n);
      hex+=Math.round(c).toString(16).padStart(2,'0');
    }
    return hex;
  };
  // Keeping the same samples at every frame avoids glittering noise at rest.
  let seed=417;
  const uniform=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const grain=Float32Array.from({length:320},uniform);
  const X=new Float32Array(161),Y=new Float32Array(161),height=new Float32Array(161);

  function curtain(g,v,t,right,nodeTint) {
    const w=v.width,h=v.height;
    const s=right?-1:1, edge=right?w:0;
    const portrait=w<h;
    const length=(portrait ? .45 : .48)*w;
    const n=portrait?72:132;
    const shift=t*.081+v.yaw*s*.62+v.x*.014+(right?3.9:0);
    const base=h*((portrait ? .32 : .265)+(right?-.018:.008)+.044*(v.pitch-.48));
    const strength=right?sat(nodeTint):sat(-nodeTint);
    const main=right?rgb(0x63fae0,0xffc77d,strength):rgb(0x69c7ed,0xb697ff,strength);
    const halo=right?rgb(0x509df2,0xff7182,strength):rgb(0xa99afa,0x8071f5,strength);
    const rise=min(h,w*.9);
    for(let j=0;j<=n;j++) {
      const u=j/n;
      // The lower edge doubles back on itself at intervals like a pleated fabric.
      const fold=17*u+shift+sin(9*u-shift*.9);
      const chute=.06*sin(fold)+.016*sin(fold*2.6+.53*shift);
      const taper=sin(PI*u);
      X[j]=edge+s*length*(1.32*u-.25+chute+.02*sin(6*u+shift*.52));
      Y[j]=base+rise*(.095*(u-.5)+.047*sin(7*u+.54*shift)+
        .013*cos(fold)+.011*cos(26*u-shift*.79)+.002*sin(51*u+shift));
      height[j]=rise*(.156+.047*sin(13*u-shift)+.029*cos(fold*1.8))*taper*taper;
    }
    const slant=.15*s;
    function band(under,over,ink,opacity) {
      g.globalAlpha=opacity;
      g.fillStyle=ink;
      g.beginPath();g.moveTo(X[0],Y[0]);
      for(let j=1;j<=n;j++) {
        const dh=height[j]*under;
        g.lineTo(X[j]+dh*slant,Y[j]-dh);
      }
      for(let j=n;j>=0;j--) {
        const dh=height[j]*over;
        g.lineTo(X[j]+dh*slant,Y[j]-dh);
      }
      g.closePath();g.fill();
    }
    // Nested bands concentrate light at the base without expensive blur filters.
    band(-.24,1.22,halo,.020);
    band(-.13,.96,halo,.025);
    band(-.055,.71,halo,.024);
    band(0,.52,main,.032);
    band(0,.37,main,.031);
    band(0,.23,main,.030);
    band(0,.14,main,.030);
    band(0,.076,main,.035);
    band(0,.029,main,.049);
    // Short luminous threads, gathered into larger waves by the fold angles.
    for(let layer=0;layer<2;layer++) {
      g.fillStyle=layer?'#ddfbe7':main;
      g.globalAlpha=layer ? .08 : .055;
      g.beginPath();
      for(let j=1+layer;j<n;j+=layer?5:2) {
        const k=grain[j+(right?149:0)],x=X[j],y=Y[j];
        const ray=height[j]*(.08+.64*k*k+.1*sin(t*.3+j*.4))*(layer ? .47 : 1);
        const size=(.24+.61*k)*v.pixel;
        g.moveTo(x-size,y);
        g.lineTo(x+slant*ray,y-ray);
        g.lineTo(x+size,y);
      }
      g.fill();
    }
  }

  const stoneColors=[
    ['#1c1e3e','#514a82','#9785cb','#e2cbff'],
    ['#0a2936','#236271','#67bcb1','#beffef'],
    ['#472d31','#965b42','#d79957','#fff1b3']
  ];
  const satellites=Array.from({length:24},(_,i)=>({
    a:(i*.61803399+uniform()*.07)*tau,
    speed:.052+uniform()*.12,
    distance:1.74+uniform()*.58,
    height:.2+uniform()*.83,
    r:.58+.47*uniform(),
    skew:uniform()*.66-.33
  }));

  function fragment(g,x,y,size,lean,palette,phase,opacity) {
    const dx=lean*size;
    const left=x-size,right=x+size*.86;
    const shoulder=y-.42*size;
    const top=y-1.03*size;
    const split=x+size*(.31*sin(phase)+.1);
    const bottom=y+1.4*size;
    g.globalAlpha=opacity;
    g.fillStyle=palette[0];
    g.beginPath();g.moveTo(left,shoulder);g.lineTo(right,y-.58*size);
    g.lineTo(x+dx,bottom);g.lineTo(left+.27*size,y+.53*size);g.closePath();g.fill();
    g.fillStyle=palette[1];
    g.beginPath();g.moveTo(split,y);g.lineTo(right,y-.58*size);
    g.lineTo(x+dx,bottom);g.closePath();g.fill();
    g.fillStyle=palette[2];
    g.beginPath();g.moveTo(left,shoulder);g.lineTo(x-dx,top);
    g.lineTo(right,y-.58*size);g.lineTo(split,y);g.closePath();g.fill();
    g.fillStyle=palette[3];g.globalAlpha=opacity*(.5+.36*cos(phase));
    g.beginPath();g.moveTo(x-dx,top);g.lineTo(right,y-.58*size);
    g.lineTo(split,y);g.closePath();g.fill();
  }

  function flecks(g,v,node,t,framed=false) {
    const {pt,n}=node;
    const unit=pt.q, pixel=v.pixel, h=v.height;
    // The title is a tight crop with no HUD. Keep particles visible below
    // the stone even when the title shrinks to a short landscape strip.
    const scale=framed ? 1 : sat((unit/pixel-14)/29);
    if (!node.found || scale<=0 || pt.y>h*.77 || pt.x<-unit*2.7 || pt.x>v.width+unit*2.7) return;
    const palette=stoneColors[1+Math.sign(n)];
    const strength=scale*(node.primary || node.kind==='summit' || node.kind==='precipice' ? .96 : .56);
    const base=n*2.71+v.yaw;
    const cp=cos(v.pitch),sp=sin(v.pitch);
    const count=node.primary?24:14;
    for(let i=0;i<count;i++) {
      const bit=satellites[(i+n*5+72)%satellites.length];
      const a=base+bit.a+bit.speed*t;
      const cycle=(bit.a/tau+t*bit.speed*.44)%1;
      const rock=i%4===0;
      const rise=rock?-bit.height+.086*sin(t*.59+bit.a):-1.33+cycle*2.45;
      const away=bit.distance*sin(a);
      const depth=pt.depth+away*cp-rise*sp;
      if (depth<=1) continue;
      const q=v.focal/depth;
      const x=v.cx+(pt.x-v.cx)*(q/unit)+bit.distance*cos(a)*q;
      const y=v.cy+(pt.y-v.cy)*(q/unit)-(rise*cp+away*sp)*q;
      if (x<0 || x>v.width || y<0 || y>h) continue;
      // Keep the same clear center on the title. Only open it below the rock.
      const side=sat((abs(x-pt.x)/unit-1.03)*2.5);
      const visible=framed
        ? sat(min(x,v.width-x,y,h-y)/(unit*.36))*max(side,sat(((y-pt.y)/unit-1.1)*2.5))
        : sat((y/h-.23)*15)*sat((.75-y/h)*17)*side;
      const alpha=strength*visible;
      if(alpha<.04) continue;
      if(rock) {
        const size=min(8*pixel,q*.067)*bit.r;
        fragment(g,x,y,size,bit.skew,palette,a*3,alpha);
      } else {
        const spark=sin(PI*cycle)*(.77+.23*cos(a*9));
        const size=min(2.2*pixel,q*.025)*bit.r;
        g.globalAlpha=alpha*spark;
        g.fillStyle=i%3?palette[3]:'#ffedac';
        g.beginPath();g.moveTo(x-size,y);g.lineTo(x,y-size*(1.2+spark));
        g.lineTo(x+size,y);g.lineTo(x,y+size*(1.7+spark));g.closePath();g.fill();
      }
    }
  }

  // The quiet camera leaves a trail of physical lights where the star controls were.
  // Only revealed stars influence the light field.
  function arc(g,v,scene,t) {
    if (!v.cinema) return;
    const w=v.width,h=v.height,r=v.pixel,step=Math.min(w,v.aperture??w)*.71/11;
    const sx=i=>w*.5+(i-5.5)*step;
    const sy=i=>h*(.086+.097*(i/5.5-1)**2);
    const size=Math.min(h*.025,step*.27);
    globalThis.CelestialStars?.cinema?.(v,sx,sy,size);
    const rays=(x,y,s,col)=>{
      g.fillStyle=col;
      g.beginPath();
      for(let j=0;j<16;j++) {
        const a=j*PI/8,rad=s*(j%2?.15:j%4?.48:1);
        const cx=x+cos(a)*rad,cy=y+sin(a)*rad;
        if(!j)g.moveTo(cx,cy);else g.lineTo(cx,cy);
      }
      g.closePath();g.fill();
    };
    g.save();
    g.strokeStyle='#ffe2ad50';g.lineWidth=.8*r;g.beginPath();
    for(let i=0;i<=132;i++) {
      const p=i/12;
      if(i===0)g.moveTo(sx(p),sy(p));else g.lineTo(sx(p),sy(p));
    }
    g.stroke();
    for(let i=0;i<12;i++) {
      const col=scene.lights?.[i],x=sx(i),y=sy(i);
      const a=col?1:.54+.18*cos(t*1.6+i*1.84);
      g.globalAlpha=a;
      const color=col||'#ffe3a0';
      const glow=g.createRadialGradient(x,y,0,x,y,size*2.8);
      glow.addColorStop(0,color+'94');glow.addColorStop(.3,color+'27');glow.addColorStop(1,color+'00');
      g.fillStyle=glow;g.fillRect(x-size*2.8,y-size*2.8,size*5.6,size*5.6);
      const glowSize=size*(col?1.45:.86+.16*sin(t*1.8+i));
      rays(x,y,glowSize,color);rays(x,y,glowSize*.67,'#fffee2');
      if(col){
        g.strokeStyle=color;g.lineWidth=.7*r;g.beginPath();
        g.ellipse(x,y,size*1.13,size*1.13,0,0,tau);g.stroke();
        for(let n=0;n<4;n++){
          const a=t*.29+n*PI*.5;rays(x+cos(a)*size*1.13,y+sin(a)*size*1.13,size*.24,color);
        }
      }
    }
    g.restore();
  }

  function paint(g,v,scene,nodes,t) {
    g.save();
    try {
      // Camera position eases the color through Origin when turns change.
      const tint=max(-1,min(1,v.x/14));
      curtain(g,v,t,false,tint);
      curtain(g,v,t,true,tint);
      arc(g,v,scene,t);
      for (const node of nodes) flecks(g,v,node,t);
    } finally {
      g.restore();
    }
  }
  window.CelestialAir={paint,flecks};
})();
