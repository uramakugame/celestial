// Sky and sprites share the projected coordinates of the 3D terrain. No external textures.
(() => {
  'use strict';
  const {project,worldPoint,seatAt,mix3,lerp,clamp,ease,item} = window.CelestialScene;
  const {sin,cos,min,max,abs,PI} = Math;
  const tau = PI*2;
  const accent = n => n<0 ? '#d7b4ff' : n>0 ? '#ffe3a1' : '#95ffde';
  const darkGuide = '#bcaaff';
  const profile = ()=>window.CelestialProfile.data;
  const hue = n => n<0 ? profile().moon : n>0 ? profile().sun : '#57ffca';
  const bits = Array.from({length:130},(_,i)=>[(i*.381966)%1, (i*.53597)%1, .27+(i*61%79)/85]);
  function oval(g,x,y,rx,ry,fill,border,line=1) {
    g.beginPath(); g.ellipse(x,y,rx,ry,0,0,tau);
    if (fill) {g.fillStyle=fill;g.fill()}
    if (border) {g.strokeStyle=border;g.lineWidth=line;g.stroke()}
  }
  function light(g,x,y,r,col,alpha) {
    const h=g.createRadialGradient(x,y,0,x,y,r);
    h.addColorStop(0,col); h.addColorStop(.41,col+'70'); h.addColorStop(1,col+'00');
    g.save(); g.globalAlpha*=alpha; g.fillStyle=h; g.fillRect(x-r,y-r,r*2,r*2); g.restore();
  }
  function star(g,x,y,r,color) {
    g.fillStyle=color;
    g.beginPath(); g.moveTo(x-r,y);
    g.lineTo(x-r*.2,y-r*.18);g.lineTo(x,y-r*1.6); g.lineTo(x+r*.2,y-r*.18);
    g.lineTo(x+r,y);g.lineTo(x+r*.2,y+r*.18);g.lineTo(x,y+r*1.6);g.lineTo(x-r*.2,y+r*.18);
    g.closePath();g.fill();
  }
  function aura(g,view,node,t) {
    const {x,y,q}=node.pt;
    const {haze,contrast}=profile();
    const a=clamp(abs(node.n)/(node.extent||5),0,1)*contrast*.01*(node.skyLight??1);
    if(!a || q<4*view.pixel)return;
    // Anchor the light field to the island. Only the particles drift.
    const tone=hue(node.n), dawn=node.n>0, offset=node.n*.71;
    const s=q*window.CelestialScene.tileScale(node.n);
    // Faint vertical shafts rise toward the Summit. At the other end, cool
    // vapor sinks past the ledges and small violet cinders fall into the void.
    g.save();
    if(dawn){
      light(g,x,y-1.22*s,3.1*s,tone,a*.27);
      for(let j=0;j<7;j++){
        const d=sin(offset*.23+j*2.4)*.18+j*.41-1.2;
        const rx=s*(.05+.013*(j%3)),xx=x+s*d;
        const length=s*(2.2+.9*cos(j+offset)+2*a);
        g.globalAlpha=a*(.049+.026*sin(j*7+offset*2));
        g.fillStyle=tone;g.beginPath();
        g.moveTo(xx-rx,y);g.lineTo(xx+rx,y);
        g.lineTo(xx+s*.36+rx*.3,y-length);g.lineTo(xx+s*.36-rx*.25,y-length);
        g.closePath();g.fill();
      }
    }else{
      light(g,x,y+.88*s,s*4.7,'#0a082b',a*.91);
      for(let j=0;j<4;j++) {
        const dx=sin(j*2.24+offset*.53)*1.32;
        light(g,x+dx*s,y+(.45+j*.53)*s,s*(1.7+j*.16),tone,a*haze*.0024);
      }
    }
    const time=t*.42+offset;
    for(let j=0;j<18*a;j++){
      const phase=((time*.33+bits[j][0]+10)%1);
      const xx=x+(cos(j*2.4)*1.67+.32*sin(time+j))*s;
      const yy=y+(dawn?-1:1)*phase*3.25*s;
      g.globalAlpha=sin(PI*phase)*a*.85;
      star(g,xx,yy,(.85+bits[j][2])*view.pixel,tone);
    }
    g.restore();
  }
  function islandLight(g,view,node,t) {
    const {x,y,q}=node.pt;
    aura(g,view,node,t);
    light(g,x,y-q*.25,3.2*q,hue(node.n),(node.can?.34:.18)*(node.skyLight??1));
  }
  function skies(g,view,nodes,t,offerTarget) {
    const w=view.width,h=view.height;
    g.clearRect(0,0,w,h);
    for (const node of nodes) {
      // Radiance pauses before the move is committed. Light the selected
      // mist just like a Guide offering, without revealing or enabling it.
      if (node.faceDown && !threshold(node) && node.n!==offerTarget) continue;
      const {x,q}=node.pt;
      if (x < -q*4 || x > w+q*4) continue;
      islandLight(g,view,node,t);
    }
    for (let i=0;i<bits.length;i++) {
      const [u,v,k]=bits[i],a=(u+.01*sin(t*k*.21+10*i)+.07*view.yaw*k+2)%1;
      const b=(v-(t*.009*k)%1+1)%1;
      const x=a*w,y=b*h;
      g.globalAlpha=.38+.34*cos(t*k*2+i*4);
      star(g,x,y,(i%7?.9:2.5)*k*view.pixel,a<.42?'#d7d4ff':'#ffefb3');
    }
    g.globalAlpha=1;
  }
  const moving = p => p.can && !p.primary && !['Select','Deselect','Swap'].includes(p.cue);
  function stroke(g,ink,width) {
    g.strokeStyle=ink;g.lineWidth=width;g.stroke();
  }
  // The arc and its arrowheads are drawn above the stone but behind the party.
  // Its two endpoints are public. A leap never samples any intervening Path.
  function trailPair(v,from,to){
    // Leave clipping at the screen edges to the canvas. At steep angles one
    // endpoint can pass behind the camera, so clip only at the near plane.
    const a=from.pt.depth, b=to.pt.depth;
    if(a<1 && b<1)return null;
    if(a>=1 && b>=1)return {from,to};
    const point=mix3(worldPoint(from.n,from.extent),worldPoint(to.n,to.extent),(1-a)/(b-a));
    const pt=project(v,point);
    return a<1?{from:{...from,pt},to}:{from,to:{...to,pt}};
  }
  function ribbon(g,v,from,p,t,quiet) {
    const a=from.pt, b=p.pt, r=v.pixel, tone=accent(p.n), glow=hue(p.n);
    const dx=b.x-a.x, sign=Math.sign(dx);
    const opacity=profile().trails*.01;
    if(!opacity || abs(dx)<r) return;
    const x0=a.x+sign*min(a.q*.95,abs(dx)*.36), y0=a.y-a.q*.32;
    const w=b.x-x0, h=b.y-b.q*.18-y0;
    const arch=min(abs(w)*.31,v.height*.145);
    const y=k=>y0+k*h-4*arch*k*(1-k);
    const weight=clamp(b.q*.04,1.7*r,3*r)*(quiet?1:1.45);
    g.save();g.globalAlpha*=min(1,opacity*1.85);
    g.beginPath();g.moveTo(x0,y0);
    for(let i=1;i<=32;i++) g.lineTo(x0+w*i/32,y(i/32));
    stroke(g,glow+'26',weight*5);
    stroke(g,glow+'64',weight*2.4);
    stroke(g,'#fffef4',weight);
    const count=quiet?1:clamp(Math.floor(abs(w)/(96*r)),1,4);
    // Keep arrows visible even when animation is disabled (t=0).
    for (let i=0;i<count;i++) {
      const k=.23+.54*(i+.5+.14*sin(t*3-i))/count;
      const x=x0+w*k, yy=y(k), slope=h-4*arch*(1-2*k);
      const unit=clamp(abs(w)*.074,min(abs(w)*.22,4*r),8*r)/Math.hypot(w,slope);
      const u=w*unit, d=slope*unit;
      g.beginPath();g.moveTo(x-u-d,yy-d+u);g.lineTo(x+u*.48,yy+d*.48);
      g.lineTo(x-u+d,yy-d-u);
      stroke(g,'#13132be6',6*r);stroke(g,tone,3.5*r);
    }
    if(quiet){g.restore();return}
    const progress=(.14+t*.64)%1;
    const x=x0+progress*w, yy=y(progress);
    light(g,x,yy,weight*6,glow,.86);
    star(g,x,yy,weight*2,'#fffbe7');
    g.restore();
  }
  function ringSize(v,p) {
    const radius=!p.found?1.23:threshold(p)?2.16:p.n===0?window.CelestialIsland.originRadius+.06:1.58;
    const rx=radius*p.pt.q*window.CelestialScene.tileScale(p.n);
    return {rx,ry:rx*clamp(sin(v.pitch),.31,.75)};
  }
  // The Architect draws a luminous compass in the plane of the chosen Path.
  // Its rim, points and rising sparks share the stone's actual 3D transform.
  function architectMark(surface,v,p,stone,t) {
    const g=surface.front,r=v.pixel,{x,y,q}=p.pt;
    const scale=stone.scale,unit=q*scale,weight=clamp(unit*.036,1.65*r,3*r);
    const pulse=.5+.5*sin(t*2.8),angle=t*.48,ink='#56ffe0';
    const point=(a,d,h=.055)=>project(v,[stone.x+cos(a)*d*scale,stone.y+h*scale,stone.z+sin(a)*d*scale]);
    const path=(count,position)=>{
      g.beginPath();
      for(let i=0;i<count;i++){
        const pt=position(i);
        if(!i)g.moveTo(pt.x,pt.y);else g.lineTo(pt.x,pt.y);
      }
      g.closePath();
    };
    light(surface.sky,x,y+unit*.36,unit*2.8,ink,.64+pulse*.18);
    g.save();
    light(g,x,y,unit*1.78,ink,p.hover?.52:.34);
    // Two inset bearings and four long compass points. A dark edge keeps
    // the bright filaments distinct even against the Summit's golden sky.
    path(64,i=>point(tau*i/64,1.65));
    stroke(g,'#083b47dc',weight*2.2);
    stroke(g,'#27fdd579',weight*4);
    stroke(g,'#cdfff7',weight);
    path(16,i=>point(angle+tau*i/16,i%2?.59:i%4?1.18:1.88));
    g.fillStyle='#2cffe031';g.fill();
    stroke(g,'#086861bc',weight*1.55);
    stroke(g,'#bbfff2',weight*.7);
    for(let i=0;i<4;i++){
      const a=angle+i*PI*.5,tip=point(a,1.88);
      light(g,tip.x,tip.y,weight*6,ink,.93);
      star(g,tip.x,tip.y,weight*(2.1+pulse*.6),'#f2fffa');
    }
    // Thin shafts climb from the outer circle. Leave the center clear for
    // the Path artwork, waiting Guide and any travelers sharing the deck.
    for(let i=0;i<36;i++){
      const [offset,start,amplitude]=bits[i],phase=(start+t*.48)%1;
      const a=offset*tau-angle*.4,h=phase*(.8+amplitude*.95);
      const base=point(a,1.63),tip=point(a,1.63,h+.055);
      g.globalAlpha=sin(PI*phase);
      g.beginPath();g.moveTo(base.x,base.y);g.lineTo(tip.x,tip.y);
      stroke(g,'#48fbdc30',weight*(.6+amplitude));
      star(g,tip.x,tip.y,weight*(.35+amplitude*.65),i%3?ink:'#ffffff');
    }
    g.restore();
  }
  // Echo Benevolence's two leaves and diamond bud on the eight long
  // needles of the compass. The buds break into light as the star folds.
  function pathBloom(surface,v,stone,t,{start,duration}) {
    const u=(t*1000-start)/duration;
    if(!t || u<=0 || u>=1)return;
    const g=surface.front, {x,y,z,scale:k}=stone;
    const center=project(v,[x,y+.05*k,z]),unit=center.q*k;
    const visible=p=>p.depth>.5 && !surface.terrain.occluded?.(p.x,p.y,p.depth-.025*k);
    const width=clamp(unit*.015,.8*v.pixel,2.2*v.pixel);
    const open=ease(clamp((u-.08)/.46,0,1)),fade=1-ease(clamp((u-.54)/.36,0,1));
    const pulse=sin(PI*u)**2;
    g.save();
    if(visible(center)){
      g.save();
      g.translate(center.x,center.y);
      g.scale(1,max(.26,sin(v.pitch)));
      light(g,0,0,unit*(.6+1.48*open),'#ffcf67',pulse*.60);
      g.restore();
    }
    for(let i=0;i<8;i++){
      const a=i*tau/8,c=cos(a),s=sin(a);
      const at=(r,w=0,h=.06)=>project(v,[x+k*(c*r-s*w),y+k*h,z+k*(s*r+c*w)]);
      const tip=at(.22+open*.98,0,.06+.08*open);
      if(open && fade && visible(tip)){
        const root=at(.15+.45*(1-fade)),bud=at(.22+open*.60);
        g.globalAlpha=fade*open;
        g.beginPath();g.moveTo(root.x,root.y);g.lineTo(tip.x,tip.y);
        stroke(g,'#ffbd4966',width*4);
        stroke(g,'#fff9d7',width);
        for(const side of [-1,1]){
          g.beginPath();g.moveTo(bud.x,bud.y);
          for(const [r,w] of [[.17,.015],[.29,.21],[.09,.16]]){
            const q=at(.22+open*(.60+r),side*w*open,.06+open*w*.48);
            g.lineTo(q.x,q.y);
          }
          g.closePath();g.fillStyle='#ffe59da6';g.fill();
          stroke(g,'#fff8ce',width*.72);
        }
        light(g,tip.x,tip.y,unit*.30,'#ffd369',.77);
        star(g,tip.x,tip.y,width*(1+2.7*pulse),'#fffde9');
      }
      // The last motes lift clear of the rim. Depth-test them individually
      // so branches of the Woods or an arch can hide some of the drifting light.
      for(let j=0;j<3;j++){
        const [offset,delay,size]=bits[3*i+j];
        const rise=(u-.49-delay*.12)/.39;
        if(rise<=0 || rise>=1)continue;
        const q=at(1.18+.46*rise,(offset-.5)*rise,.12+rise*(.52+size));
        if(!visible(q))continue;
        g.globalAlpha=sin(PI*rise)**2;
        light(g,q.x,q.y,width*6,'#ffc451',.74);
        star(g,q.x,q.y,width*(.6+size),'#fffce7');
      }
    }
    g.restore();
  }
  function beacon(g,v,p,t) {
    const {x,y,q}=p.pt, r=v.pixel, tone=accent(p.n), glow=hue(p.n);
    const pulse=.5+.5*sin(t*3.3);
    const {rx,ry}=ringSize(v,p);
    const weight=clamp(q*.043,1.8*r,3.2*r)*(p.hover?1.38:1);
    light(g,x,y,rx*1.32,glow,p.hover?.56:.28);
    oval(g,x,y,rx,ry,null,'#120f29cb',weight*2.35);
    oval(g,x,y,rx,ry,null,p.hover?'#fffef4':tone,weight);
    const halo=1.09+.08*pulse;
    oval(g,x,y,rx*halo,ry*halo,null,p.hover?tone:tone+'ae',weight*(p.hover?.75:.46));
    for (let i=0;i<4;i++) {
      const a=t*.62+i*PI*.5;
      star(g,x+cos(a)*rx,y+sin(a)*ry,weight*1.6,'#fffcea');
    }
  }
  function landingPointer(g,p,r,x,top,d) {
    const tone=accent(p.n);
    light(g,x,top,d*2.3,hue(p.n),.75);
    g.beginPath();
    g.moveTo(x-d,top-d*.48);g.lineTo(x,top-d*.05);g.lineTo(x+d,top-d*.48);
    g.lineTo(x+d,top+d*.04);g.lineTo(x,top+d);g.lineTo(x-d,top+d*.04);
    g.closePath();stroke(g,'#0c0e24',3*r);
    g.fillStyle=p.hover?'#fffef4':tone;g.fill();stroke(g,'#fffbeb',r);
    star(g,x,top-d*.74,d*.54,'#fffcec');
  }
  // An empty, discovered Path still has a place where a Guide would hover.
  // Project that point without adding a jewel or a Guide inspection target.
  function guideSlot(v,p) {
    if(p.lamp)return p.lamp;
    const scale=window.CelestialScene.tileScale(p.n),point=worldPoint(p.n,p.extent);
    point[1]+=window.CelestialScene.guideHeight(scale);
    const {x,y,q}=project(v,point);
    return {x,top:y-max(5*v.pixel,.20*q*scale)};
  }
  function movePointer(g,v,p,people,reserved,t) {
    const r=v.pixel;
    // A fully revealed portrait map can have less than 20px between stops.
    const size=clamp(p.pt.q*.18,clamp(p.pt.q*1.22,5*r,7*r),12*r);
    const slot=p.found && p.n && !p.primary ? guideSlot(v,p) : null;
    const x=slot?.x??p.pt.x;
    let edge=p.primary?p.bounds.top:min(p.bounds.top,p.pt.y-ringSize(v,p).ry*1.17);
    if(slot)edge=min(edge,slot.top);
    for(const a of people)if(a.person.n===p.n)edge=min(edge,a.y-1.28*a.size);
    if(p.primary && p.lamp && abs(x-p.lamp.px)<p.lamp.r+size+4*r)edge=min(edge,p.lamp.top);
    const name=p.watchRect;
    if(name && abs(x-name.px)<name.w*.5+size+4*r)edge=min(edge,name.py-name.h*.5);
    // In the mist aim at the cloud, below any anonymous jewel. On a
    // compact map fit the pointer into the remaining gap between them.
    const waiting=!p.found && p.lamp;
    const gap=waiting?p.pt.y-waiting.bottom:Infinity;
    const d=min(size,edge*.5-4*r,max(4*r,(gap-6*r)*.5));
    let py=max(d+4*r,edge-d-7*r);
    if(waiting)py=min(p.pt.y-d,max(py,waiting.bottom+d+5*r));
    if(d<4*r || py>v.height || x<0 || x>v.width)return;
    const marker={px:x,py,w:2*d+8*r,h:2*d+8*r};
    p.moveArrow=marker;
    reserved.push(marker);
    landingPointer(g,p,r,x,py-2*r*sin(t*2.5),d);
  }
  // Projected companions can overlap when the camera looks down the line.
  // Keep their faces and the lights just overhead readable, including during turns.
  function spaceParty(list,aerial,v) {
    const groups=new Map();
    for (const p of list) {
      if(p.inTransit)continue;
      const n=p.person.n;
      if(!groups.has(n))groups.set(n,[]);
      groups.get(n).push(p);
    }
    for (const party of groups.values()) {
      if(party.length<2)continue;
      party.sort((a,b)=>a.seatX-b.seatX);
      const spread=(1-aerial)*(1-party[0].opening)*ease(min(...party.map(p=>p.walk)));
      const spots=party.map(p=>p.x);
      for(let pass=0;pass<5;pass++)for(let i=1;i<party.length;i++) {
        const a=party[i-1],b=party[i];
        const gap=min((a.size+b.size)*.274,(a.q+b.q)*.36);
        const shift=max(0,gap-spots[i]+spots[i-1])*.5;
        spots[i-1]-=shift; spots[i]+=shift;
      }
      party.forEach((p,i)=>{
        // A horizontal screen correction follows the deck's local X/Z
        // tangent. Keep the entire contact shadow on the carved top face.
        let dx=(spots[i]-p.x)*spread;
        const center=worldPoint(p.person.n);
        const limit=1.06*p.radius;
        for(const axis of [0,2]){
          const step=dx*(axis===0?cos(v.yaw):sin(v.yaw))/p.ground.q;
          if(!step)continue;
          const room=limit-Math.sign(step)*(p.seat[axis]-center[axis]);
          dx*=clamp(room/abs(step),0,1);
        }
        p.x+=dx; p.ground.x+=dx;
      });
    }
  }
  function wisp(p,slot,count,t,v) {
    const a=p.i*2.4+slot*1.8+t*2.3;
    const r=clamp(.041*p.size,1.45*v.pixel,6.7*v.pixel);
    return {x:p.x+(slot-(count-1)*.5)*max(.228*p.size,4.25*r)+.018*p.size*sin(a*.75),
      y:p.y-p.size-max(.121*p.size,2.65*r)+.032*p.size*sin(a),r};
  }
  function guideLight(g,{x,y,r},color,intensity,pulse=0) {
    light(g,x,y,r*(4.8+1.9*pulse),color,min(.95,intensity*(.58+.3*pulse)));
    // A narrow dusk outline keeps each core distinct against the sunlit valley.
    oval(g,x,y,r,r,color,'#311b4766',.28*r);
    oval(g,x,y,r*.67,r*.67,'#fffef0');
    star(g,x,y,r*(1.07+pulse*.35),'#fffde4');
  }
  function guideShine(g,v,where,elapsed,color){
    if(!where || elapsed<=0 || elapsed>=1)return;
    // A fast white glint with a slower colored halo. Stay attached to the
    // actual moving wisp, or to its island jewel under Transcendence.
    const {x,y}=where, r=clamp(where.r,3*v.pixel,8*v.pixel);
    const power=sin(PI*Math.sqrt(elapsed)), fade=1-ease(elapsed);
    g.save();
    light(g,x,y,r*(7+7*power),color,.88*power);
    g.globalAlpha=power;
    star(g,x,y,r*(1+3.8*power),'#fffde6');
    const ring=r*(1.6+6*ease(elapsed));
    oval(g,x,y,ring,ring,null,color,1.5*v.pixel);
    for(let j=0;j<9;j++){
      const a=tau*j/9+elapsed*.84, d=ring*(1.1+.5*bits[j][2]);
      star(g,x+d*cos(a),y+d*sin(a),v.pixel*(1+2*fade),'#fffce2');
    }
    g.restore();
  }
  function exchangeLights(g,v,p,t,trade,profile) {
    const {take,leave,oldCount,guide,progress:k}=trade;
    const count=p.person.h.length, strength=profile.lights*.01, color=profile.guide;
    if(k===0 && take<0){
      for(let i=0;i<oldCount;i++)guideLight(g,wisp(p,i,oldCount,t,v),color,strength);
      return;
    }
    const jewel=project(v,[guide.x,guide.y,guide.z]);
    const unit=guide.scale*jewel.q;
    // A retained companion gently makes room when the hand changes size.
    for(let i=0;i<count;i++){
      if(i===take)continue;
      const oldIndex=oldCount>count && i>=leave?i+1:i;
      const a=wisp(p,oldIndex,oldCount,t,v), b=wisp(p,i,count,t,v);
      const u=ease(clamp((k-.20)/.62,0,1));
      guideLight(g,{x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,r:b.r},color,strength);
    }
    function flight(incoming,slot){
      const hand=wisp(p,slot,incoming?count:oldCount,t,v);
      const u=clamp((k-(incoming?.03:.12))/.84,0,1);
      // A Dark jewel takes on the traveler's light as it changes hands.
      let tone=color;
      if(trade.n<0){
        const blend=ease(incoming?u:1-u);
        tone='#'+[1,3,5].map(i=>{
          const from=parseInt(darkGuide.slice(i,i+2),16), to=parseInt(color.slice(i,i+2),16);
          return Math.round(from+(to-from)*blend).toString(16).padStart(2,'0');
        }).join('');
      }
      const side=incoming?-1:1;
      // Opposite, slightly offset arcs keep both lights distinct during a swap.
      const path=z=>{
        const a=ease(z), weight=incoming?1-a:a, lift=sin(PI*a);
        return {
          x:hand.x+(jewel.x-hand.x)*weight+side*lift*p.size*.42,
          y:hand.y+(jewel.y-hand.y)*weight-lift*p.size*.12,
          r:hand.r+(.112*unit-hand.r)*weight,weight
        };
      };
      const spot=path(u);
      g.save();
      for(let j=1;j<=16;j++){
        const a=path(max(0,u-j*.012)), b=path(max(0,u-(j-1)*.012));
        const fade=(1-j/17)*min(1,(1-u)*8);
        g.globalAlpha=fade*.86;
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
        stroke(g,tone+'5a',a.r*1.6*fade);stroke(g,'#fff4d0',max(.6*v.pixel,a.r*.45*fade));
        if(j%4===0)star(g,a.x+side*fade*a.r,a.y,a.r*.54*fade,tone);
      }
      g.globalAlpha=1;
      const {x,y,r,weight}=spot;
      guideLight(g,spot,tone,strength,sin(PI*u)*.8);
      if(weight>.01){
        // The long facets fold into the round light above a traveler's head.
        g.globalAlpha=weight;
        const h=r*(1+.77*weight);
        g.beginPath();g.moveTo(x,y-h);g.lineTo(x+r,y);g.lineTo(x,y+h);
        g.lineTo(x-r,y);g.closePath();g.fillStyle=tone;g.fill();
        g.beginPath();g.moveTo(x,y-h);g.lineTo(x+r,y);g.lineTo(x-r,y);
        g.closePath();g.fillStyle='#fffbe4';g.fill();
      }
      if(u>.78){
        const f=(u-.78)/.22;
        g.globalAlpha=.85*sin(PI*f);
        oval(g,x,y,r*(1+3*f),r*(1+3*f),null,tone,v.pixel*1.5);
      }
      g.restore();
    }
    if(take>=0)flight(true,take);
    if(leave>=0 && !trade.aid)flight(false,leave);
  }
  // The light passes from one traveler's own color to the other's.
  // Use the real boot position and keep the soft rim beneath the sprite.
  function handoffLight(g,v,p,shadow,tilt,phase) {
    if(phase<=0 || phase>=1)return;
    const {size,ground:{x,y},person:{color}}=p;
    const k=sin(PI*phase)**2;
    g.save();
    g.globalAlpha*=k;
    light(g,p.x,p.y-.47*size,size*.72,color,.54);
    // An arriving traveler may still be in the air when the Guide arrives.
    g.globalAlpha*=1-ease(clamp(p.jump/.5,0,1));
    const radius=shadow*(1.12+.21*ease(phase));
    oval(g,x,y,radius,radius*tilt,color+'24',color,1.5*v.pixel);
    const shine=clamp(size*.028,1.5*v.pixel,4*v.pixel);
    for(const side of [-1,1])star(g,x+side*radius,y,shine,'#fff9dc');
    g.restore();
  }
  // The Shepherd calls once. Carry the existing light between the moving
  // crowns, with twin streams of stardust following the same arc.
  function guideFlight(g,v,source,destination,progress,profile,direction) {
    const pixel=v.pixel, gold=profile.guide, mint=direction==='guardian'?darkGuide:'#8affeb';
    const route=v.guideRoute;
    const from=route && project(v,route.from), to=route && project(v,route.to);
    // A participant behind the near plane has no drawable sprite this frame.
    source ??= {...from,r:4*pixel};
    destination ??= {...to,r:4*pixel};
    // In a tracking shot the launch pulse belongs with the moving light.
    const caller=!route && direction==='shepherdReceive'?destination:source;
    const dx=destination.x-source.x, dy=destination.y-source.y;
    const span=Math.hypot(dx,dy), high=min(source.y,destination.y);
    const rise=max(0,min(high-v.height*.095,clamp(.28*span,36*pixel,.19*v.height)));
    const u=window.CelestialScene.guideFlightProgress(progress);
    function arc(f){
      const w=ease(f), height=sin(PI*f), r=lerp(source.r,destination.r,w)+height*3.8*pixel;
      if(!route)return {x:source.x+w*dx,y:source.y+w*dy-rise*height,r};
      // Reproject the same world arc the camera follows, including the trail.
      // Ease out the sprite's head bob and hand spacing by mid-flight.
      const point=project(v,window.CelestialScene.guidePoint(route,f));
      const anchor=f<.5?from:to, tip=f<.5?source:destination;
      const k=ease(abs(2*f-1));
      return {x:point.x+k*(tip.x-anchor.x),y:point.y+k*(tip.y-anchor.y),r};
    }
    const head=arc(u);
    g.save();
    g.lineCap='round';
    function pulse(at,k,ink) {
      if(k<=0 || k>=1)return;
      const radius=max(4*pixel,at.r)*(1+6*ease(k));
      g.save();g.globalAlpha*=sin(k*PI);
      light(g,at.x,at.y,radius*1.6,ink,.52);
      oval(g,at.x,at.y,radius,radius*.54,null,ink,pixel);
      for(let j=0;j<8;j++){
        const a=j*tau/8+k*.65;
        star(g,at.x+cos(a)*radius,at.y+sin(a)*radius*.54,pixel*(1.4+j%2),ink);
      }
      g.restore();
    }
    pulse(caller,(progress-.04)/.27,mint);
    pulse(destination,(progress-.76)/.24,gold);
    travelingLight(g,v,head,arc,u,progress,span,mint,gold,direction==='guardian' && u>.78?darkGuide:gold);
    g.restore();
  }
  // The same twin filament, halo and core for a distant Guide and the
  // returning traveler. The sampler can follow a handoff or a world route.
  function travelingLight(g,v,head,arc,u,progress,span,mint,gold,ink) {
    const pixel=v.pixel,flight=sin(PI*u);
    if(u>0 && u<1){
      const curl=min(12*pixel,span*.13);
      g.save();
      g.lineCap='round';
      let q=head;
      for(let i=1;i<=32;i++){
        const f=u-i*.007;
        if(f<0)break;
        const p=arc(f), weight=(1-i/33)*min(1,(1-u)*8);
        const sway=z=>sin(PI*z)*sin(z*5*PI-progress*7)*curl;
        g.globalAlpha=weight;
        g.beginPath();g.moveTo(p.x,p.y);g.lineTo(q.x,q.y);
        stroke(g,mint+'36',head.r*1.8*weight);stroke(g,'#fffde6',head.r*.46*weight);
        for(const sign of [-1,1]){
          const ink=sign<0?mint:gold;
          g.beginPath();g.moveTo(p.x,p.y+sign*sway(f));g.lineTo(q.x,q.y+sign*sway(f+.007));
          stroke(g,ink,pixel*(.7+weight));
          if(i%5===1)star(g,p.x,p.y+sign*(sway(f)+bits[i][1]*curl),pixel*weight*2.4,ink);
        }
        q=p;
      }
      g.restore();
      light(g,head.x,head.y,head.r*8,mint,.62*flight);
      star(g,head.x,head.y,head.r*1.8*flight,'#fffbe4');
    }
    guideLight(g,head,ink,profile().lights*.01,flight);
  }
  function drawGuides(g,v,list,t,gift,progress,profile,trade) {
    const color=profile.guide, strength=profile.lights*.01;
    const donor=gift && list.find(p=>p.i===gift.from);
    const receiver=gift && list.find(p=>p.i===gift.to);
    const routed=gift?.shepherd && v.guideRoute;
    const right=donor && receiver && donor.x<receiver.x;
    // Use the inner light of a pair so the handoff never crosses the other one.
    // The matching Guide ID was checked before this exchange was drawn.
    for (const p of list) {
      if(trade && p.i===trade.i){
        exchangeLights(g,v,p,t,trade,profile);
        continue;
      }
      // Keep the light over the sender while a close camera finds the recipient.
      const waiting=p===donor && !receiver && !routed && progress<.21;
      const sending=p===donor && !!(receiver || routed), taking=p===receiver;
      const count=(p.person.h?.length||0)+(waiting?1:0)-(taking?1:0);
      for (let i=0;i<count;i++) {
        const spot=wisp(p,i,count,t,v);
        if (sending || taking) {
          const paired=wisp(p,sending===right?0:1,count+1,t,v);
          const u=ease(clamp((sending ? .34-progress : progress-.58)/.26,0,1));
          spot.x+=(paired.x-spot.x)*u;
          spot.y+=(paired.y-spot.y)*u;
        }
        guideLight(g,spot,color,strength);
      }
    }
    if ((!donor || !receiver) && !routed) return;
    const source=donor && wisp(donor,right?donor.person.h.length:0,donor.person.h.length+1,t,v);
    const destination=receiver && wisp(receiver,right?0:receiver.person.h.length-1,receiver.person.h.length,t,v);
    // The Guide may cross several nameplates. Paint it over them in the final pass.
    if(gift.shepherd)return ()=>guideFlight(g,v,source,destination,progress,profile,gift.shepherd);
    // Exactly one light leaves the donor's crown. Its route passes through the
    // space between the lanterns, rising to the receiver as they nod.
    const height=min(donor.size,receiver.size);
    const adjacent=gift.local && !list.some(p=>p.person.n===donor.person.n &&
      (p.x-donor.x)*(p.x-receiver.x)<0);
    const crest=min(...list.map(p=>p.y-1.23*p.size))-.22*height;
    const arc=u=>{
      const q=ease(u), lift=sin(PI*u);
      let x=source.x+q*(destination.x-source.x),y=source.y+q*(destination.y-source.y);
      if (adjacent) {
        const mid=(donor.x+receiver.x)*.5;
        x+=(mid-x)*lift*lift;
        y+=(min(donor.y,receiver.y)-height*.42-y)*lift*lift;
      } else if (gift.local) {
        // With a companion between them, pass high above that traveler's lights.
        const cross=ease(clamp((u-.17)/.66,0,1));
        x=source.x+cross*(destination.x-source.x);
        y+=(crest-.13*height*lift-y)*ease(min(1,u/.34,(1-u)/.34));
      } else y-=lift*min(height*.68,abs(destination.x-source.x)*.29);
      return {x,y,r:(source.r+(destination.r-source.r)*q)*(1+.38*lift)};
    };
    const u=clamp((progress-.12)/.74,0,1),spot=arc(u);
    if (u>0 && u<1) {
      g.beginPath();
      for(let i=0;i<=12;i++) {
        const p=arc(max(0,u-i*.012));
        if(i) g.lineTo(p.x,p.y);else g.moveTo(p.x,p.y);
      }
      stroke(g,color+'30',spot.r*2.3);stroke(g,color+'9c',spot.r*.58);
    }
    if(progress>.77) {
      const f=(progress-.77)/.23, r=spot.r*(1+5.5*f);
      g.save();g.globalAlpha*=sin(PI*f)*.74;
      oval(g,destination.x,destination.y,r,r,null,color,v.pixel);g.restore();
    }
    guideLight(g,spot,color,strength,sin(PI*u));
  }
  // The final roll leaves the rules token at its threshold. Draw its last
  // motion separately so the departing traveler has no shadow or hit target.
  function departure(g,v,scene,p,k,t,style,profile) {
    if(k>=1)return;
    const dawn=scene.final>0, r=v.pixel;
    const range=(a,b)=>clamp((k-a)/(b-a),0,1);
    const start=seatAt(scene,p.i), origin=project(v,start);
    const rim=worldPoint(scene.here,scene.here<0?scene.dark:scene.light), scale=window.CelestialScene.tileScale(scene.here);
    const step=ease(range(.08,.49)), flight=range(.14,.86), drop=range(.38,.89);
    const rise=flight*flight*(2-flight);
    const pos=start.slice();
    const returning=v.epilogue?.home;
    const lift=returning?ease(range(0,.69)):0;
    if(returning){
      const goal=v.epilogue.point;
      for(let i=0;i<3;i++)pos[i]=lerp(start[i],goal[i],lift);
      pos[1]+=.32*lift;
    }else if(dawn) {
      pos[1]+=2.35*rise;
      pos[0]+=.15*sin(PI*rise);
    } else if(v.epilogue?.abyss) {
      for(let i=0;i<3;i++)pos[i]=v.epilogue.point[i];
    } else {
      // Jump clear of the near edge, then accelerate downward under gravity.
      const side=-2.53*scale, near=.82*scale;
      const x=rim[0]+side*cos(v.yaw)-near*sin(v.yaw);
      const z=rim[2]+side*sin(v.yaw)+near*cos(v.yaw);
      pos[0]+=(x-start[0])*step;
      pos[2]+=(z-start[2])*step;
      pos[1]+=.55*sin(PI*step)-4.9*drop*drop;
    }
    const pt=project(v,pos);
    const fade=ease(range(dawn?.49:.62,dawn?.79:.87));
    const x=pt.x+(p.x-origin.x)*(1-(returning?lift:dawn?rise:step)),y=pt.y;
    const h=p.size*pt.q/origin.q*(1-fade*(dawn?.54:.44));
    const u=dawn?p.size:pt.q*(p.size/origin.q),mid=y-h*.52, q=dawn?p.q:pt.q;
    const tone=dawn?'#ffd37d':'#ac84ff', pale=dawn?'#fff7d8':'#e6d7ff';
    const charge=ease(range(0,.18))*(1-ease(range(.72,1)));
    const blaze=sin(PI*fade);
    g.save();
    if(dawn) {
      // Unequal tapered sunbeams gather around the body and reach above it.
      for(let i=0;i<13;i++){
        const a=bits[i][0]-.5,b=bits[i][1],w=u*(.018+b*.055);
        const foot=p.x+u*a*.73, top=foot+u*a*(1.25+rise);
        const high=p.y-u*(1.8+b*2.25)*(.42+.58*ease(range(0,.45)));
        g.globalAlpha=charge*(.05+.095*b);
        g.fillStyle=i%3?tone:pale;
        g.beginPath();g.moveTo(foot-w,p.y);g.lineTo(foot+w,p.y);
        g.lineTo(top+w*.45,high);g.lineTo(top-w*.45,high);g.closePath();g.fill();
      }
    }else{
      const descent=y+q*.42;
      light(g,x,descent+u,u*1.95,'#0d052e',charge);
      light(g,x,descent+u*.66,u*1.32,'#6632d4',charge*.73);
    }
    g.globalAlpha=1;
    light(g,x,mid,u*(1.10+.44*blaze),tone,charge*(.55+.35*blaze));
    // Independent threads of light rise from the Summit or trail behind the fall.
    for(let i=0;i<48;i++){
      const [a,b,f]=bits[i],j=clamp((k-.25*b)/(.61+.13*a),0,1);
      if(j<=0||j>=1)continue;
      const dx=cos(19*a+3*j)*(.21+f*.48)*(1-.55*j);
      const xx=dawn?p.x+u*dx:x+u*dx*(1-.5*drop);
      const yy=dawn?p.y-u*j*(1.7+f*1.66):mid+u*(j*j*1.7-.92)*f;
      g.globalAlpha=sin(PI*j)*charge;
      star(g,xx,yy,clamp(q*.024,1.4*r,3.4*r)*f,i%3?tone:pale);
    }
    if(fade<1){
      g.globalAlpha=1-fade;
      drawTraveler(g,Math.round(x),Math.round(y),h,t,dawn?flight:step*.75+drop*.25,
        dawn?p.facing:-1,style);
      drawGuides(g,v,[{...p,x,y,size:h}],t,null,1,profile);
    }
    // A brief flare replaces the silhouette. The last fragments disperse
    // before the stable end frame, also used when motion is reduced.
    g.globalAlpha=1;
    if(dawn){
      light(g,x,mid,u*.81,'#fff7bd',blaze*.96);
      if(blaze>0)star(g,x,mid,u*blaze*.21,pale);
    }else{
      light(g,x,mid,u*1.1,'#130632',blaze*.85);
    }
    const burst=range(.58,.999);
    if(burst>0 && burst<1)for(let i=0;i<32;i++){
      const [a,b,f]=bits[56+i];
      const d=u*(.18+f*.97)*burst;
      const xx=x+d*cos(tau*a);
      const yy=(dawn?mid:y)+d*(sin(tau*a)+(dawn?-.55:.7));
      g.globalAlpha=sin(PI*burst);
      star(g,xx,yy,clamp(q*.032,1.7*r,4*r)*(.4+b),i%2?pale:tone);
    }
    g.restore();
  }
  function sunlight(g,v,p,k,t,opacity=1) {
    const {x,y,size}=p;
    const strength=ease(clamp(k*1.7,0,1))*opacity, glow=strength*(.64+.25*sin(PI*k));
    const source=x+size*1.18;
    g.save();
    // Broad, warm shafts open from the upper sky onto the winner's mark.
    // They stay behind the sprite, so the face and cloak keep their colors.
    for(let i=0;i<12;i++){
      const [a,b,c]=bits[i], offset=(a-.5)*size;
      const foot=x+offset*.98+sin(t*.52+3*b)*size*.04;
      const top=source+offset*2.1;
      const w=size*(.045+b*.14)*strength;
      g.globalAlpha=glow*(.08+.17*c);
      g.fillStyle=i%3?'#ffe79b':'#fffce5';
      g.beginPath();g.moveTo(foot-w,y);g.lineTo(foot+w,y);
      g.lineTo(top+w*1.85,-1);g.lineTo(top-w*1.85,-1);g.closePath();g.fill();
    }
    g.globalAlpha=1;
    light(g,source,0,size*2.1,'#fff0b5',glow);
    light(g,x,y-size*.56,size*1.48,'#ffe186',glow);
    for(let i=0;i<33;i++){
      const [a,b,c]=bits[i],u=(a+t*(.13+.05*b))%1;
      g.globalAlpha=sin(PI*u)*strength;
      star(g,x+size*((b-.5)*1.38+u*.57),y-u*size*2.3,c*2.2*v.pixel,'#fff5c8');
    }
    g.globalAlpha=glow;
    oval(g,x,y,.58*size,.17*size,null,'#fff4c1',1.3*v.pixel);
    g.restore();
  }
  function returnLight(g,v,t) {
    const f=v.epilogue;
    if(f.lift<.624 || f.form===1)return;
    const gold=profile().guide;
    // Reproject the preceding half second with this frame's camera. The
    // ribbon stays attached through every pan and the final tilt to Origin.
    const sample=u=>project(v,f.position(f.time+(u-.5)*2500));
    const head=project(v,f.point);
    head.r=clamp(head.q*.151,5*v.pixel,16*v.pixel)*(1+.05*sin(t*4));
    const forming=ease(clamp((f.lift-.624)/(.79-.624),0,1));
    g.save();
    g.globalAlpha=forming*(1-f.form);
    const flying=f.time>f.depart && f.time<f.arrival+1310;
    travelingLight(g,v,head,sample,flying?.5:0,t,head.q*3,'#8affeb',gold,gold);
    if(!flying)light(g,head.x,head.y,head.r*5.8,gold,.35);
    g.restore();
  }
  function halo(g,v,p,t,flight){
    const {x,y,size}=p;
    const bloom=1-flight.form;
    const k=clamp((flight.time-flight.arrival-1080)/970,0,1);
    g.save();
    const pulse=.5+.5*sin(t*2.1);
    light(g,x,y-size*.51,size*(.98+.44*bloom),'#ffbe41',.68+.12*pulse+bloom*.2);
    light(g,x,y-size*.48,size*.67,'#fff4b1',.85);
    // A little of the Summit light settles around the traveler's feet.
    g.save();
    g.translate(x,y);g.scale(1,.31);
    light(g,0,0,size*.64,'#ffc349',.9);
    light(g,0,0,size*.37,'#fff5ba',.92);
    g.restore();
    g.globalAlpha=.63+.16*pulse;
    oval(g,x,y,size*.37,size*.118,null,'#fff3aa',v.pixel*1.25);
    if(k<1){
      const r=size*(.23+.77*ease(k));
      g.globalAlpha=sin(PI*k)*.78;
      oval(g,x,y,r,r*.33,null,'#fff5bf',1.6*v.pixel);
    }
    for(let i=0;i<24;i++){
      const [a,b,c]=bits[i],u=(a+t*(.16+c*.075))%1;
      g.globalAlpha=sin(u*PI)*.95;
      const side=i%2?1:-1;
      star(g,x+size*(side*(.22+.32*b)+.056*sin(u*tau)),y-size*u*1.43,
        v.pixel*(1.05+1.6*c),i%3?'#fff8c7':'#ffca44');
    }
    g.restore();
  }
  // Open a space at the front of a crowded landing. The two companions
  // step back to the sides, leaving the hands visible between the pair.
  // Work in the deck plane so depth sorting, shadows and lanterns follow.
  function catchSeat(v,scene,i,helper,radius,others) {
    const active=scene.active, n=scene.here;
    const pair=i===active || i===helper;
    const side=pair ? (i===Math.min(active,helper)?-1:1) : i===others[0].i?-1:1;
    const dx=side*radius*(pair?.38:.98), dz=radius*(pair?.69:-.60);
    const [x,y,z]=worldPoint(n,n<0?scene.dark:scene.light);
    return [x+dx*cos(v.yaw)-dz*sin(v.yaw),y+.025,z+dx*sin(v.yaw)+dz*cos(v.yaw)];
  }
  // A waiting traveler takes a small step into the landing and steadies
  // the other by the hand. Both shadows follow their owners' boots.
  function helpingHand(list,scene,motions) {
    const assist=motions[scene.active]?.assist;
    if(!assist || scene.final)return;
    const {i,u,brace}=assist;
    const helper=list.find(p=>p.i===i),arrival=list.find(p=>p.i===scene.active);
    if(!helper || !arrival || helper.person.n!==arrival.person.n)return;
    const reach=ease(clamp(u/.2,0,1))*(1-ease(clamp((u-.65)/.33,0,1)));
    const h=min(helper.size,arrival.size),dir=i>scene.active?1:-1;
    // Aim at the final seat, not at the approach from the previous island.
    const gap=(helper.x-arrival.x)*dir;
    const distance=clamp(gap-h*.63,0,h*.38)*reach;
    const lower=clamp((arrival.ground.y-helper.ground.y)*.28,-h*.09,h*.09)*reach;
    const step=(p,x,y)=>{
      p.x+=x;p.ground.x+=x;
      p.y+=y;p.ground.y+=y;
    };
    step(helper,-dir*distance*.63,lower);
    step(arrival,dir*distance*.37*min(1,u/.2),-lower);
    helper.pose={angle:.10*reach+.10*brace,compression:.54*brace,assistance:{kind:'steady',u}};
    if(u<.20)return;
    arrival.pose.assistance={kind:'rise',u};
    const fade=ease(clamp((u-.20)/.12,0,1))*(1-ease(clamp((u-.45)/.33,0,1)));
    if(!fade)return;
    const x=(helper.x+arrival.x)*.5;
    const y=(helper.y+arrival.y)*.5-h*(.46-.115*brace);
    return {x,y,h,fade,u};
  }
  function claspLight(g,{x,y,h,fade,u}){
    // A short glint where their hands meet, distinct from a flying Guide.
    const warm='#ffe3a1';
    light(g,x,y,h*.28,warm,.6*fade);
    g.save();
    g.globalAlpha*=fade;
    star(g,x,y,h*(.026+.029*fade),'#fff8d8');
    for(let j=0;j<5;j++){
      const side=(j%2?-1:1)*(.09+.045*j);
      const age=clamp((u-.22-.027*j)*2.15,0,1);
      const r=h*.019*sin(PI*age);
      if(r>0)star(g,x+side*h*age,y-h*age*(.2+.08*j),r,warm);
    }
    g.restore();
  }
  // The first wave leaves the lowered jewel and opens out at boot level.
  // Two fainter echoes follow it. Keep all three behind the sprite.
  function cradleLight(g,v,lamp,p) {
    const {dip,wave,recover}=p.pose.cradle;
    const h=p.size,tilt=.14+.28*sin(v.pitch);
    light(g,lamp.x,lamp.y,lamp.r*3.4,darkGuide,.76*dip);
    light(g,lamp.x,lamp.y,lamp.r*1.22,'#f7efff',.55*dip);
    if(wave<=0)return;
    const seat=project(v,p.seat);
    const contact=ease(clamp((wave-.52)/.48,0,1));
    const groundX=lerp(seat.x,p.x,contact),groundY=lerp(seat.y,p.y,contact);
    for(let i=0;i<3;i++){
      const u=wave-i*.46;
      if(u<=0 || u>=2.28)continue;
      const descend=ease(min(u,1)), spread=ease(clamp((u-1)/1.28,0,1));
      const power=ease(min(1,u*4))*(1-spread)*(1-.21*i);
      const x=lerp(lamp.x,groundX,descend);
      const y=lerp(lamp.y+lamp.r*.5,groundY,descend);
      const r=h*(.11+.40*descend+.32*spread);
      g.save();
      g.globalAlpha*=power;
      g.beginPath();g.ellipse(x,y,r,r*tilt,0,0,tau);
      stroke(g,'#9668ff2e',.088*h);
      stroke(g,'#c4a2ff9c',.038*h);
      stroke(g,'#fffaff',max(v.pixel,.010*h));
      g.restore();
    }
    if(recover>0){
      const fade=1-ease(clamp((recover-.18)/.7,0,1));
      light(g,p.x,p.y,h*.59,darkGuide,.74*fade);
      for(let j=0;j<10;j++){
        const [a,b,c]=bits[j];
        const u=clamp((recover-.12*b)*1.26,0,1);
        const dx=(j%2?1:-1)*(.14+.5*a)*h*ease(min(1,u*4));
        star(g,p.x+dx,p.y-h*u*(.25+.46*b),(.011+.013*c)*h*sin(PI*u),j%3?'#fffaff':darkGuide);
      }
    }
  }
  function avatars(g,v,scene,motions,t,styles,finale,trade,catchLamp) {
    const profile=window.CelestialProfile?.data||{size:100,hop:100,lights:90,guide:'#ffdf8a'};
    const ending=v.epilogue;
    const sun=scene.final>0 && (!ending?.home || ending.lift===0);
    const home=ending?.home && ending.progress>scene.light*.5;
    if(home){
      // Switch the seating plan while both thresholds are outside the shot.
      scene=ending.home;
      motions=motions.map((m,i)=>({...m,from:seatAt(scene,i),walk:1,moved:false,
        facing:i===scene.active?(seatAt(scene,i)[0]>worldPoint(0)[0]?-1:1):m.facing}));
    }
    // No special overhead pose. A lone traveler stays on their mark unless
    // there is a jewel to clear. Let groups open out gradually as the deck
    // comes into view, with their feet and shadows inside the compass.
    const aerial=ease(clamp((v.pitch-.48)/.59,0,1));
    const gift=scene.gift;
    const progress=t && gift?(t*1000-gift.start)/gift.duration:1;
    const exchanging=progress>=0 && progress<1 && scene.pawns[gift.to].h.includes(gift.id);
    const assist=motions[scene.active]?.assist;
    const opening=assist?ease(clamp(assist.u/.2,0,1))*(1-ease(clamp((assist.u-.64)/.36,0,1))):0;
    const others=assist && scene.pawns.filter(p=>p.n===scene.here && p.i!==assist.i && p.i!==scene.active);
    const handoff=exchanging?gift:trade?.aid?trade:null;
    const giver=exchanging?gift.from:trade?.i, recipient=exchanging?gift.to:trade?.mover;
    const list = scene.pawns.map((person,i)=>{
      // A side map can exclude the island this traveler stands on.
      if(v.survey && !scene.nodes.some(p=>p.n===person.n))return null;
      const {from,walk,facing,to,step,contact,pose}=motions[i];
      const group=scene.pawns.filter(a=>a.n===person.n), j=group.indexOf(person);
      const crowded=group.length>2, radius=window.CelestialScene.tileScale(person.n);
      let guided=scene.nodes.some(p=>p.n===person.n && p.watcher)?1:0;
      if(trade && trade.n===person.n){
        const progress=ease(trade.progress);
        guided=(trade.take>=0?1-progress:0)+(trade.leave>=0?progress:0);
      }
      const spread=group.length===1?guided*aerial:aerial;
      let seat=seatAt(scene,i);
      const seatX=seat[0]; // Preserve left/right order through the entire tilt.
      if(spread>0){
        const left=j===0 || (crowded && j===1);
        const front=j===0 || j===group.length-1;
        const dx=(left?-1:1)*(crowded?.65:.80)*radius;
        const dz=(crowded?(front?.79:-.33):.35)*radius;
        const [x,y,z]=worldPoint(person.n,person.n<0?scene.dark:scene.light);
        seat=mix3(seat,[x+dx*cos(v.yaw)-dz*sin(v.yaw),y+.025,z+dx*sin(v.yaw)+dz*cos(v.yaw)],spread);
      }
      const room=crowded && person.n===scene.here?opening:0;
      if(room)seat=mix3(seat,catchSeat(v,scene,i,assist.i,radius,others),room);
      const landing=to||seat;
      const pos=mix3(from,landing,ease(walk));
      if(step!=null)pos[1]=from[1]+(landing[1]-from[1])*walk;
      const ground=project(v,pos);
      const arc=min(1.65,.48+Math.hypot(landing[0]-from[0],landing[2]-from[2])*.15);
      // A fall skims across the intervening footholds with a much lower bounce.
      const lift=pose?(pose.hard?.24:.36):1;
      const jump=motions[i].moved===false?0:4*walk*(1-walk)*arc*lift*profile.hop*.01;
      pos[1]+=jump;
      const pt=project(v,pos);
      const standing=(crowded?1.19:1.47)*profile.size*.01;
      const fit=min(standing,(crowded?.90:1.43)*radius);
      const settle=contact?sin(PI*contact):0;
      const size=pt.q*(standing+(fit-standing)*spread)*(1-.052*settle);
      return {...pt,size,ground,person,walk,facing,jump,i,seatX,seat,radius,opening:room,
        inTransit:!!to,step,contact,pose};
    // Keep both anchors while following a Guide, even when neither end
    // of a long journey is inside the camera frame.
    }).filter(p=>p && p.depth>.5 && ((ending?.abyss && p.i===scene.active) ||
      (handoff && (p.i===giver || p.i===recipient)) ||
      (p.x>-2*p.q && p.x<v.width+2*p.q))).sort((a,b)=>b.depth-a.depth);
    spaceParty(list,aerial,v);
    const clasp=helpingHand(list,scene,motions);
    // Keep the party's separation fixed as one of them leaves.
    const index=scene.final && !sun && !(home && ending.form>0)?list.findIndex(p=>p.i===scene.active):-1;
    const departing=index>=0?list.splice(index,1)[0]:null;
    if(trade){
      const actor=list.find(p=>p.i===trade.i);
      if(actor)actor.y+=sin(PI*trade.progress)*.041*actor.size;
    }
    const donor=list.find(p=>p.i===gift?.from),receiver=list.find(p=>p.i===gift?.to);
    if (exchanging && donor && receiver && (gift.local || gift.shepherd)) {
      // The sprite rig's lantern is on its right. Face inward, offer, then acknowledge.
      const sign=receiver.x>=donor.x?1:-1;
      donor.facing=sign;receiver.facing=-sign;
      for (const p of [donor,receiver]) {
        const start=gift.shepherd ? (p===donor ? .09 : .64) : (p===donor ? .08 : .41);
        const bow=sin(PI*clamp((progress-start)/(gift.shepherd ? .3 : .47),0,1));
        p.x+=p.facing*bow*min(.052*p.size,.047*abs(receiver.x-donor.x));
        p.y+=bow*.042*p.size;
      }
    }
    for (const p of list) {
      const {x,y,q}=p.ground;
      const turn=p.i===scene.active;
      const shadow=min(.42*q*p.radius,.31*p.size);
      if(p.contact>0 && p.contact<1 && !p.pose?.cradle){
        const radius=q*(.18+(p.pose?.hard?1.02:.76)*ease(p.contact));
        const tone=accent(p.step);
        g.save();g.globalAlpha*=.84*sin(PI*p.contact);
        oval(g,x,y,radius,radius*(.34+.42*aerial),null,tone,2*v.pixel);
        for(let j=0;j<7;j++){
          const a=tau*j/7;
          star(g,x+cos(a)*radius,y+sin(a)*radius*.37-q*.26*p.contact,2.2*v.pixel,tone);
        }
        g.restore();
      }
      const tilt=.32+.15*aerial;
      if (p.jump<.55) oval(g,x,y,shadow,shadow*tilt,'#07112591',turn?p.person.color:null,v.pixel*1.6);
      if (handoff && t && (p.i===giver || p.i===recipient)) {
        const k=exchanging?progress:trade.progress;
        handoffLight(g,v,p,shadow,tilt,(p.i===giver?k:k-.55)/.45);
      }
      if(turn && catchLamp && p.pose?.cradle)cradleLight(g,v,catchLamp,p);
      if(turn && sun)sunlight(g,v,p,ending?ending.time/sunlightMs:finale,t);
      else if(turn && home)halo(g,v,p,t,ending);
      else if(turn)light(g,p.x,p.y-p.size*.55,p.size*.83,p.person.color,.19);
    }
    for (const p of list) {
      const x=Math.round(p.x),y=Math.round(p.y);
      if (p.walk<1) light(g,x,y,p.q*.53,p.person.color,.48);
      const forming=home && p.i===scene.active && ending.form<1;
      if(forming){g.save();g.globalAlpha=ending.form}
      const reaction=p.walk===1 && p.step==null && !p.pose && !scene.final && !exchanging && !trade
        ? window.CelestialReactions?.pose(p.i) : null;
      drawTraveler(g,x,y,p.size,t,p.walk,p.facing,styles[p.i],p.pose,home && p.i===scene.active,reaction);
      if(forming)g.restore();
    }
    if(clasp)claspLight(g,clasp);
    let flight=drawGuides(g,v,list,t,exchanging?gift:null,progress,profile,trade);
    if(trade?.aid && trade.progress>0){
      const donor=list.find(p=>p.i===trade.i);
      const src=donor?wisp(donor,trade.leave,trade.oldCount,t,v):v.guideRoute?null:{
        x:scene.pawns[trade.i].n<trade.n?-10*v.pixel:v.width+10*v.pixel,
        y:v.height*.40,r:4*v.pixel
      };
      const {x,y,z,scale}=trade.guide;
      const dest=project(v,[x,y,z]);
      dest.r=.112*scale*dest.q;
      flight=()=>guideFlight(g,v,src,dest,trade.progress,profile,trade.aid);
    }
    if(ending?.abyss){
      const k=ending.progress, depth=ease(clamp((k-.34)/.57,0,1));
      // Darken the world behind the falling traveler, leaving only distant
      // flecks of violet light. Their upward motion follows the descent.
      g.save();
      g.fillStyle='#05051b';g.globalAlpha=depth*.978;
      g.fillRect(0,0,v.width,v.height);
      g.globalAlpha=depth;
      light(g,v.width*.5,v.height*.66,min(v.width,v.height)*.51,'#432579',.41);
      for(const [u,b,r] of bits){
        const y=(b+1-depth*r*.56)%1;
        g.globalAlpha=depth*(.14+.42*b)*sin(PI*y);
        star(g,u*v.width,y*v.height,v.pixel*(.58+r*.94),'#c8b3fd');
      }
      g.restore();
    }
    if(departing){
      // Let the familiar sunlight fade into the column of rising sparks.
      if(ending?.home && ending.lift<.22)
        sunlight(g,v,departing,ending.time/sunlightMs,t,1-ease(ending.lift/.22));
      departure(g,v,scene,departing,ending?.abyss?ending.progress:ending?.lift??finale,t,styles[departing.i],profile);
    }
    if(ending?.home)returnLight(g,v,t);
    return {people:list.reverse(),flight};
  }
  // Reserve a whole hover cycle against the silhouette once per camera
  // pose. Never push a moving jewel out of the rock one frame at a time.
  function crystalTracks(v,stone,terrain){
    const gems=window.CelestialIsland.crystals(stone.mesh),k=stone.scale;
    if(!gems?.length || !stone.alpha)return [];
    return gems.map((gem,i)=>{
      const point=rise=>project(v,[
        stone.x+k*gem.x,stone.y+k*(gem.y+rise),stone.z+k*gem.z
      ]);
      // Keep the old low point within a few pixels. The upper tip now
      // turns around below the old midpoint, even on the longest swing.
      const high=point(-.026),low=point(-.026-.103-.067*bits[i+12][0]);
      if(min(high.depth,low.depth)<1)return null;
      const unit=max(high.q,low.q)*k,w=unit*gem.r,h=unit*gem.h;
      const top=min(high.y,low.y)-h,base=max(high.y,low.y)+h;
      const gap=max(1.5*v.pixel,.046*unit),limit=.24*unit;
      const edge=terrain?.bottomIn?.(min(high.x,low.x)-w,top-gap,
        max(high.x,low.x)+w,base+limit)??(top-gap);
      const drop=max(0,edge+gap-top);
      // A far-side jewel stays behind the deck at steep angles instead
      // of sliding down the screen to clear the entire island.
      if(drop>=limit)return null;
      const slack=.35*abs(low.y-high.y);
      high.y+=drop;
      low.y+=max(0,drop-slack);
      return {high,low,gem,opacity:clamp((limit-drop)/(.15*unit),0,1)};
    });
  }
  // Anchor labels to a fixed silhouette so they never bob with the crystals.
  // Reuse this footprint while the terrain layer stays still.
  const footprints=new WeakMap();
  function footprint(v,stone,origin,tracks) {
    const {mesh,scale}=stone, x=stone.x-v.x, y=stone.y-v.y, z=stone.z-v.z;
    const u=cos(v.yaw), a=sin(v.yaw), c=cos(v.pitch), b=sin(v.pitch);
    let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
    for(let i=0;i<mesh.length;i+=10){
      const X=x+scale*mesh[i], Y=y+scale*mesh[i+1], Z=z+scale*mesh[i+2];
      const away=X*a-Z*u, depth=v.distance+away*c-Y*b;
      if(depth<=.5)continue;
      const q=v.focal/depth, px=v.cx+(X*u+Z*a)*q, py=v.cy-(Y*c+away*b)*q;
      left=min(left,px);right=max(right,px);top=min(top,py);bottom=max(bottom,py);
    }
    // Leave room for the lowest tip throughout its hover. On a distant map
    // the crystals fade out and names already have very little space.
    let crystalBottom=bottom;
    if(!v.wide)for(const track of tracks)if(track){
      const {high,low,gem}=track;
      crystalBottom=max(crystalBottom,high.y+high.q*scale*gem.h,low.y+low.q*scale*gem.h);
    }
    // Use the deck's actual clipped corners for picking, even after a camera turn.
    const edge=origin && window.CelestialIsland.originEdge.map(([dx,dy,dz])=>
      project(v,[stone.x+dx*scale,stone.y+dy*scale,stone.z+dz*scale]));
    return {left,right,top,bottom,crystalBottom,px:(left+right)*.5,py:(top+bottom)*.5,w:right-left,h:bottom-top,edge};
  }
  // Draw the passing step in the plane of the mist, behind the traveler.
  function passingStep(g,v,p,stone,strength){
    const {x,y,q}=p.pt,tone=accent(p.n),unit=q*stone.scale;
    const radius=stone.scale*(.84+.20*strength);
    g.save();
    g.globalAlpha=strength;
    light(g,x,y,unit*1.34,hue(p.n),.34);
    g.beginPath();
    for(let i=0;i<40;i++){
      const a=tau*i/40;
      const pt=project(v,[stone.x+cos(a)*radius,stone.y,stone.z+sin(a)*radius]);
      if(i)g.lineTo(pt.x,pt.y);else g.moveTo(pt.x,pt.y);
    }
    g.closePath();
    g.fillStyle=tone+'4a';g.fill();
    stroke(g,tone+'4a',5*v.pixel);
    stroke(g,tone,1.45*v.pixel);
    g.restore();
  }
  // Suspended facets move in world space. Their layer is behind every
  // deck, including when the camera looks down through the island.
  const crystalTones=[
    ['#5f538f','#b7a4f7','#e3d9ff','#8f7bde'],
    ['#24606a','#60cabc','#c2ffec','#419e96'],
    ['#965847','#edb361','#fff1bd','#da8e48']
  ];
  function islandCrystals(g,v,stone,p,t,framed=false,tracks=crystalTracks(v,stone)){
    const k=stone.scale;
    const opacity=stone.alpha*(p.skyLight??1)*(framed?1:clamp((p.pt.q*k/v.pixel-11)/16,0,1));
    if(!tracks.length || opacity<=0)return;
    const ink=crystalTones[1+Math.sign(p.n)],glow=accent(p.n);
    g.save();
    for(let i=0;i<tracks.length;i++){
      const track=tracks[i];
      if(!track)continue;
      const {high,low,gem}=track,seed=bits[i+12],phase=2.4*i+1.81*p.n;
      const amount=.5+.5*sin(phase+t*(.86+.49*seed[1]));
      const x=lerp(low.x,high.x,amount),y=lerp(low.y,high.y,amount);
      const q=lerp(low.q,high.q,amount),w=k*q*gem.r,h=k*q*gem.h;
      // Stagger both phase and pace across islands, independently of the hover.
      const period=5.2+cos(2.4*i-1.71*p.n);
      const pulse=.5+.5*sin(t*tau/period+1.95*i+2.67*p.n);
      const radius=h*(2.15+.42*pulse);
      if(x<-radius || x>v.width+radius || y<-radius || y>v.height+radius)continue;
      if(framed && abs(x-v.cx)<v.height*.18+w && y-h<v.height*.71)continue;
      const split=x+w*.33*sin(v.yaw+phase+t*.44);
      const visible=opacity*track.opacity;
      g.globalAlpha=visible;
      light(g,x,y,radius,glow,.02+.07*pulse);
      g.globalAlpha=visible*(i%3?.75+.035*pulse:.95+.02*pulse);
      g.fillStyle=ink[0];
      g.beginPath();g.moveTo(x,y-h);g.lineTo(x+w,y);g.lineTo(x,y+h);g.lineTo(x-w,y);g.closePath();g.fill();
      const face=(tone,a,b)=>{
        g.fillStyle=ink[tone];g.beginPath();g.moveTo(split,y+h*.12);
        g.lineTo(x+a*w,y);g.lineTo(x,y+b*h);g.closePath();g.fill();
      };
      face(1,1,-1);face(2,-1,-1);face(3,-1,1);
    }
    g.restore();
  }
  // Low, spread-out light from the island itself. This layer is behind
  // the rock. The lamp above the deck has an independent intensity.
  function islandGlow(g,v,stone,p,t=0) {
    const strength=profile().ambience*.01*stone.alpha*(p.skyLight??1);
    if(!stone.ambient || !strength)return;
    const unit=stone.scale;
    const point=project(v,[stone.x,stone.y-(p.kind==='precipice'?1.85:1.05)*stone.scale,stone.z]);
    const width=unit*point.q;
    if(point.depth<.5 || width<2)return;
    const enhanced=!window.CelestialIsland.classic;
    const abyss=enhanced && p.kind==='precipice';
    for(const side of [-1,0,1]){
      light(g,point.x+side*width*.78,point.y,width*(abyss?1.48:1.24),stone.ambient,strength*(abyss?.96:.68));
    }
    if(!enhanced || !threshold(p) || width<9*v.pixel)return;
    g.save();
    if(abyss){
      // Pale falling sparks collect under the inverted peak. Keep this
      // behind the terrain so its upper edge cannot tint the compass.
      const tip=project(v,[stone.x-.12*unit,stone.y-2.68*unit,stone.z]);
      if(tip.depth>.5){
        light(g,tip.x,tip.y,width*.96,'#be9cff',strength*1.18);
        for(let i=0;i<15;i++){
          const [a,b,c]=bits[i],f=(b+t*.21)%1,weight=sin(f*PI);
          const x=tip.x+(a-.5)*width*(2.52-f*1.47);
          const y=tip.y+width*(-.92+1.93*f+.22*c);
          g.globalAlpha=min(1,strength*2.44)*weight;
          g.beginPath();g.moveTo(x,y);g.lineTo(x+(a-.5)*width*.051,y-width*(.048+.118*c));
          stroke(g,'#b59eff91',clamp(width*.01,.67*v.pixel,1.35*v.pixel));
          star(g,x,y,clamp(width*.015*c,.7*v.pixel,2.3*v.pixel),'#e3dbff');
        }
      }
    }else{
      // A small, steady wash of warm backlight just behind the high peaks.
      const crest=project(v,[stone.x-.38*unit,stone.y+1.18*unit,stone.z-1.26*unit]);
      if(crest.depth>.5){
        light(g,crest.x,crest.y,width*2.64,'#ffda88',strength*.51);
        g.translate(crest.x,crest.y);
        g.scale(.52,1.98);
        light(g,0,-.56*width,width*1.54,'#fff3bf',strength*.42);
      }
    }
    g.restore();
  }
  // Small, reusable banks of vapor. Fractal noise breaks up the wisps
  // without sampling a full screen of pixels or rerolling them every frame.
  const banks=new Map();
  function mistBank(dark,shadow=false){
    const key=Number(dark)+(shadow?2:0);
    if(banks.has(key))return banks.get(key);
    const canvas=document.createElement('canvas'),w=canvas.width=192,h=canvas.height=72;
    const brush=canvas.getContext('2d'),image=brush.createImageData(w,h);
    const color=shadow?(dark?[91,65,172]:[255,171,85]):(dark?[207,200,255]:[255,237,203]);
    const field=Array.from({length:1024},(_,i)=>(sin(123.45*i+41)*18113.47%1+1)%1);
    const sample=(x,y)=>field[(x&31)+32*(y&31)];
    function noise(x,y){
      const a=Math.floor(x),b=Math.floor(y),u=ease(x-a);
      return lerp(lerp(sample(a,b),sample(a+1,b),u),
        lerp(sample(a,b+1),sample(a+1,b+1),u),ease(y-b));
    }
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      const u=x/w,v=y/h,warp=v+.46*(noise(u*4,v*2)-.5);
      const density=.54*noise(6*u,warp*5)+.29*noise(13*u,warp*11)+.17*noise(29*u,warp*24);
      const edge=max(0,1-(u*2-1)**2-(v*2-1)**2);
      const i=(x+w*y)*4;
      image.data.set(color,i);
      image.data[i+3]=255*edge**1.35*clamp((density-.22)*1.8,0,1);
    }
    brush.putImageData(image,0,0);
    banks.set(key,canvas);
    return canvas;
  }
  // A cloud seen from the side is tall enough to suggest a destination
  // without a disc underneath. Its two halves drift apart on first contact.
  // A first footfall sends light up the crest or down past the brink.
  // Use the same world-space clock as the parting mist so the effect stops
  // on undo and a restored journey never repeats it.
  function landmarkLight(g,v,p,stone){
    const u=p.mist,up=p.n>0;
    if(!u || u>=1)return;
    const k=stone.scale,tone=up?'#ffd075':'#9475ff',tip=up?'#fff6cd':'#dacfff';
    const point=(a,r,h)=>project(v,[stone.x+k*r*cos(a),stone.y+k*h,stone.z+k*r*sin(a)]);
    const size=k*p.pt.q;
    g.save();
    g.globalCompositeOperation='lighter';
    const arc=sin(PI*u);
    light(g,p.pt.x,p.pt.y+(up?-1:1)*size*u*2.1,size*(2+u),tone,.43*arc);
    for(let i=0;i<26;i++){
      const [a,b,c]=bits[i],t=clamp((u-b*.21)/.79,0,1);
      if(t<=0 || t>=1)continue;
      const angle=tau*a;
      const offset=up?-.28:-.13;
      const rise=up?1-(1-t)**2:t*t;
      const d=(up?1:-1)*(1.43+2.26*b);
      const r=1.52+.68*c+(up?.3:-.2)*rise;
      const high=point(angle,r,offset+d*rise);
      const low=point(angle,r,offset+d*rise*(.38+.38*a));
      g.globalAlpha=sin(PI*t)*.4;
      g.beginPath();g.moveTo(low.x,low.y);g.lineTo(high.x,high.y);
      stroke(g,tone,max(.7*v.pixel,size*.015*c));
      g.globalAlpha=sin(PI*t)*.87;
      star(g,high.x,high.y,max(.8*v.pixel,size*(.012+c*.02)),tip);
    }
    g.restore();
  }
  function thresholdMist(g,v,p,t,x,y,unit){
    const dark=p.n<0,fade=1-ease(p.mist),open=1-(1-p.mist)**2;
    const time=t*.32+p.n;
    g.save();
    g.translate(x,y);
    g.scale(unit,unit);
    const haze=profile().haze*.002;
    // A narrow pool of sunlight, or violet light sinking into the valley.
    light(g,0,dark?.54:-.12,1.66,dark?'#8d72ff':'#ffe297',fade*.47);
    if(!dark){
      g.save();
      g.transform(1,0,-.10,1,0,0);
      g.scale(.52,2.55);
      light(g,0,-.61,1.53,'#fff2b9',fade*.38);
      g.restore();
    }
    const height=.7+.53*sin(v.pitch);
    for(let layer=0;layer<3;layer++){
      const bank=mistBank(dark,layer===0);
      const span=[2.28,1.88,1.68][layer];
      const depth=height*[1.27,1,.59][layer];
      g.globalAlpha=fade*([.67,.54,.46][layer]+haze);
      for(const side of [-1,1]){
        const phase=time*(1+layer*.35)+side*1.6+layer*2.3;
        const lift=(dark?1:-1)*(.23*(1-layer)+open*.68);
        g.save();
        g.translate(side*(.46+.15*layer+open*1.73)+.21*sin(phase),lift+.12*cos(phase));
        g.scale(side,layer===1?-1:1);
        g.drawImage(bank,-span,-depth,2*span,2*depth);
        g.restore();
      }
    }
    g.restore();
  }
  function pathMist(g,v,p,t){
    const scale=window.CelestialScene.tileScale(p.n);
    const center=worldPoint(p.n,p.extent);
    center[1]+=.24*scale;
    const {x,y,q}=project(v,center),unit=q*scale;
    if(unit<2*v.pixel || y<-unit || y>v.height+unit*2)return;
    if(threshold(p))return thresholdMist(g,v,p,t,x,y,unit);
    const texture=mistBank(p.n<0),open=1-(1-p.mist)**2;
    const time=t*.37+p.n*2.4;
    // Give small, distant wisps enough contrast to count the steps on the map.
    // On contact the center opens first, then the last wisps lift off the rim.
    g.save();
    const far=clamp((46-unit/v.pixel)/32,0,1);
    g.globalAlpha=(.26+.002*profile().haze+.17*far+(v.wide?.13:0))*(1-ease(p.mist));
    for(const side of [-1,1]){
      const drift=sin(time+side*1.4)*.21;
      const lift=side*.068+cos(time*1.4+side)*.054;
      g.save();
      g.translate(x+unit*(drift+side*(.43+open*1.49)),y-unit*(lift+open*.40));
      g.scale(side*unit,unit*(.46+1.10*sin(v.pitch)));
      g.drawImage(texture,-1.84,-.90,3.68,1.80);
      g.restore();
    }
    g.restore();
  }
  // Suspended above the carved chart, slightly left of the waiting jewel.
  // The same eligibility check drives the bright star and this pattern.
  function constellation(surface,v,stone,t,chart){
    const g=surface.front,k=stone.scale,r=v.pixel;
    const {points,lines}=chart;
    const sites=points.map(([u,y],i)=>project(v,[stone.x+k*(chart.x+u),
      stone.y+k*(1.993+y+.035*sin(1.33*t+i*.61)),stone.z-1.22*k]));
    const scale=sites[2].q*k, alpha=stone.alpha*clamp((scale/r-9)/13,0,1);
    if(!alpha || sites[2].depth<1)return;
    const visible=sites.map(pt=>pt.depth>.5 && !surface.terrain?.occluded?.(pt.x,pt.y,pt.depth-.025*k));
    g.save();
    g.globalAlpha=alpha*.78;
    g.beginPath();
    for(const [i,j] of lines){
      if(!visible[i] || !visible[j])continue;
      g.moveTo(sites[i].x,sites[i].y);g.lineTo(sites[j].x,sites[j].y);
    }
    stroke(g,'#8beaff42',clamp(scale*.055,2*r,6*r));
    stroke(g,'#bff8ff',clamp(scale*.012,.8*r,1.8*r));
    sites.forEach(({x,y},i)=>{
      if(!visible[i])return;
      const shimmer=.5+.5*sin(2.12*t-i*.87);
      const width=clamp(scale*(i===2?.088:.052),1.8*r,(i===2?10:6)*r);
      g.globalAlpha=alpha;
      light(g,x,y,width*3.8,'#66e6ff',.53+.20*shimmer);
      star(g,x,y,width*(.85+.30*shimmer),'#f4ffff');
    });
    g.restore();
  }
  function watchLight(surface,v,stone,hill,t){
    const k=stone.scale,bowl=window.CelestialIsland.brazier;
    const chart=window.CelestialIsland.scenery.sighting;
    const classic=window.CelestialIsland.classic;
    if(!hill && !classic)constellation(surface,v,stone,t,chart);
    const lip=classic?.79:bowl.lip;
    const cx=stone.x+(hill?bowl.x:chart.x)*k,cz=stone.z+(hill?bowl.z:classic?-1.27:chart.z)*k;
    const {x,y,q,depth}=project(v,[cx,stone.y+(hill?lip+.17:chart.y)*k,cz]);
    if(depth<=.5 || surface.terrain?.occluded?.(x,y,depth-.23*k))return;
    const g=surface.front, pulse=.5+.5*sin(t*2.5);
    const size=clamp(q*k*.115,1.6*v.pixel,14*v.pixel);
    g.save();
    g.globalAlpha=stone.alpha;
    light(g,x,y,size*(5.4+.6*pulse),hill?'#a48aff':'#83eaff',.48+.10*pulse);
    if(hill){
      const base=project(v,[cx,stone.y+lip*k,cz]);
      const unit=q*k;
      // The base stays in the bowl while the tips curl and split.
      const flame=(offset,width,height,phase,color)=>{
        const a=base.x+offset*unit, b=base.y;
        const lean=unit*(.04*sin(t*3+phase)+.018*cos(t*7+phase));
        const w=width*unit,h=height*unit*(1+.085*sin(t*6+phase))*cos(v.pitch*.78);
        g.fillStyle=color;
        g.beginPath();g.moveTo(a,b+.02*unit);
        g.lineTo(a-w,b-h*.21);g.lineTo(a-w*.7,b-h*.54);
        g.lineTo(a+lean-w*.35,b-h*.69);g.lineTo(a+lean*1.7,b-h);
        g.lineTo(a+lean+w*.56,b-h*.65);g.lineTo(a+w,b-h*.26);
        g.lineTo(a+w*.73,b-h*.06);g.closePath();g.fill();
      };
      flame(-.107,.118,.43,1,'#8963dd');
      flame(.102,.121,.50,3,'#a080f1');
      flame(0,.154,.67,0,'#b99bff');
      flame(-.026,.114,.49,3,'#e4d8ff');
      flame(.015,.081,.33,2,'#fffaff');
      for(let j=0;j<5;j++){
        const f=(bits[j][0]+t*.57)%1;
        g.globalAlpha=stone.alpha*sin(f*PI);
        star(g,x+unit*(.17*sin(j*9+f*2)+.06*f),base.y-unit*(.32+f*.63),
          max(.65*v.pixel,unit*.015),'#e7dfff');
      }
    }else star(g,x,y,size*(1+.24*pulse),'#e3ffff');
    g.restore();
  }
  // A reflection climbs the snow line from left to right. Let it crest
  // against the sky on the two high peaks, where it has room to shine.
  function ridgeLight(g,v,stone,t,strength,at,clear){
    const sweep=t%10.5;
    for(const [left,peak,right] of window.CelestialIsland.ridges(stone.mesh)??[]){
      const u=(sweep-.45-(peak[0]+1.52)*1.08)/2.12;
      if(u<=0 || u>=1)continue;
      const a=at(...left),b=at(...peak),c=at(...right);
      const climb=ease(min(1,u/.68)),spot=at(...mix3(left,peak,climb));
      if(!clear(spot,.05))continue;
      const level=strength*sin(PI*u)**2,unit=spot.q*stone.scale;
      g.save();
      if(clear(a,.05) && clear(b,.05) && clear(c,.05)){
        g.globalAlpha=level*.48;
        g.fillStyle='#ffffe6';
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.lineTo(c.x,c.y);g.fill();
        g.globalAlpha=level*.9;
        g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);
        stroke(g,'#fffef6',clamp(unit*.032,v.pixel,4*v.pixel));
      }
      g.globalAlpha=level;
      light(g,spot.x,spot.y,unit*.46,'#ffce66',.76);
      light(g,spot.x,spot.y,unit*.19,'#fffdda',.98);
      if(peak[1]>1.4){
        const flash=sin(PI*clamp((u-.39)/.56,0,1))**2;
        g.globalAlpha=strength*flash;
        star(g,spot.x,spot.y,unit*.118*flash,'#fffff2');
      }
      g.restore();
    }
  }
  // Each wisp keeps its bearing. Stagger the flow around the entire rim
  // so the mist never turns as a group or falls in a single wave.
  const abyssWisps=bits.slice(0,108).map(([a,b,c],j,all)=>({
    x:cos(a*tau),z:sin(a*tau),phase:j/all.length,seconds:88+12*b,width:c,opacity:b
  }));
  function abyssMist(surface,v,stone,t,strength,at,clear){
    if(!surface.front.drawImage || !surface.sky.drawImage)return;
    const vapor=mistBank(true),rim=.39;
    const rightX=cos(v.yaw),rightZ=sin(v.yaw),tilt=1-sin(v.pitch);
    for(const w of abyssWisps){
      const u=(t/w.seconds+w.phase)%1;
      const across=min(1,u/rim),lip=clamp((u-rim)/(.5-rim),0,1),drop=max(0,2*u-1);
      // A shallow sheet rounds the lip, hugs the slope of the underside,
      // then drifts straight down past the slightly off-center rock tip.
      const gather=min(1,drop/.83)**1.28;
      const radius=2.04*across+.29*sin(lip*PI/2)-2.21*gather;
      const y=.105+.064*sin(PI*across)-.36*(1-cos(lip*PI/2))-3.62*drop**1.14;
      const pt=at(radius*w.x-.12*gather,y,radius*w.z+.39*gather);
      if(pt.depth<=.5)continue;
      const unit=pt.q*stone.scale,side=w.x*rightX+w.z*rightZ;
      const span=unit*(.35+.23*across+.14*w.width);
      const thickness=unit*(.13+.155*across+.08*w.width-.09*gather);
      // The near side streams in front of the rock. Far-side mist can
      // still spill out past the silhouette, without showing through it.
      const g=clear(pt)?surface.front:surface.sky;
      g.save();
      // Start thinning on the rounded rim and keep fading as wisps
      // overlap in front of the violet glow beneath the platform.
      const fall=max(0,(u-rim)/(1-rim));
      const density=(.195+.09*w.opacity)*(1-fall)**1.8;
      g.globalAlpha=strength*density*ease(min(1,u*16));
      g.translate(pt.x,pt.y);
      g.rotate(.16*side+ease(lip)*(PI/2+.42*side)*tilt);
      g.drawImage(vapor,-span,-thickness,span*2,thickness*2);
      g.restore();
    }
  }
  function woodsAndOath(surface,v,p,stone,t,strength,at,clear){
    const g=surface.front,k=stone.scale;
    g.save();
    if(p.kind===Path.HiddenValley && g.drawImage){
      // Keep the compass open. Wisps drift between the roots and slip over
      // the sides, drifting independently inside their projected banks.
      const vapor=mistBank(false);
      for(const side of [-1,1]){
        const wisp=(x,y,z,span,h,opacity,phase)=>{
          const pt=at(side*x,y,z);
          if(!clear(pt,.038))return;
          const a=t*(.31+phase*.031)+side*1.71+phase;
          const width=span*(1+.09*sin(a)),height=h*(1+.22*sin(v.pitch));
          g.save();
          g.globalAlpha=strength*opacity*(.88+.12*cos(a*1.42));
          g.translate(pt.x,pt.y);
          g.scale(side*pt.q*k,pt.q*k);
          g.drawImage(vapor,.24*sin(a)-width*.5,.068*cos(a*1.22)-height*.5,width,height);
          g.restore();
        };
        wisp(.83,.59,-.82,2.04,.68,.59,0);
        wisp(1.29,.26,-.45,1.92,.82,.68,2);
        wisp(1.48,.085,.36,1.51,.72,.69,4);
        wisp(.98,.035,1.33,1.96,.56,.46,6);
      }
      for(const [x,y,z] of window.CelestialIsland.scenery.woodsLights){
        const lamp=at(x,y,z+.067);
        if(!clear(lamp,.04))continue;
        g.globalAlpha=strength;
        light(g,lamp.x,lamp.y,.387*k*lamp.q,'#ffad43',.48+.055*sin(t*2.4+x*4));
      }
    }else if(p.kind===Path.ShrineOfVows){
      for(const [x,y,z] of window.CelestialIsland.scenery.oathCandles){
        const wick=at(x,y,z);
        if(!clear(wick,.038))continue;
        const u=wick.q*k,phase=x*5.1;
        const flicker=.08*sin(t*5.7+phase)+.044*sin(t*9.3-phase);
        const lean=u*(.028*sin(t*3.5+phase)+.012*sin(t*6.6));
        const h=.217*u*(1+flicker)*cos(v.pitch*.74),w=.056*u*(1-flicker*.51);
        g.save();
        g.translate(wick.x,wick.y);
        g.globalAlpha=strength;
        light(g,0,-h*.37,.39*u,'#ff9b42',.57+flicker);
        // Anchor the foot to the wick. A smaller, bright heart stays
        // upright while the outer tip moves in the breeze.
        g.fillStyle='#ff9b33';
        g.beginPath();g.moveTo(0,0);g.lineTo(-w,-h*.26);
        g.lineTo(-w*.68+lean*.3,-h*.59);g.lineTo(lean,-h);
        g.lineTo(w*.73+lean*.55,-h*.55);g.lineTo(w,-h*.25);
        g.closePath();g.fill();
        oval(g,0,-h*.3,w*.61,h*.29,'#fff5bc');
        g.restore();
      }
    }
    g.restore();
  }
  // A few projected accents move independently of the cached terrain.
  // Sample the same depth buffer as the Guide, so leaves, water and motes
  // disappear behind stone when the camera turns. Travelers draw last.
  function pathWeather(surface,v,p,stone,t){
    const kind=p.kind;
    const k=stone.scale, unit=p.pt.q*k;
    if(unit<14*v.pixel || p.pt.y<-3*unit || p.pt.y>v.height+3*unit)return;
    const {willowCrown,spring,twilight}=window.CelestialIsland.scenery;
    const g=surface.front, strength=stone.alpha*ease(clamp(p.mist*2,0,1))*clamp((unit/v.pixel-14)/15,0,1);
    if(!strength)return;
    const at=(x,y,z)=>project(v,[stone.x+k*x,stone.y+k*y,stone.z+k*z]);
    const clear=(q,d=.026)=>q.depth>.5 && !surface.terrain.occluded?.(q.x,q.y,q.depth-d*k);
    if(threshold(p)){
      // Wait for the silhouette to finish unfolding. A zero clock is
      // reduced motion, in which the existing landmark lighting stays still.
      if(!t || p.mist<1 || v.epilogue)return;
      if(kind==='summit')ridgeLight(g,v,stone,t,strength,at,clear);
      else abyssMist(surface,v,stone,t,strength,at,clear);
      return;
    }
    if(kind===Path.HiddenValley || kind===Path.ShrineOfVows)
      return woodsAndOath(surface,v,p,stone,t,strength,at,clear);
    if(kind===Path.HallowedGrove || kind===Path.TempleOfReturn || kind===Path.SunrisePass || kind===Path.EchoCave)
      return glimmers(surface,v,p,stone,t,strength,at,clear);
    if(kind===Path.GlassRidge){
      // A loose chip skips over the lip, then accelerates away below it.
      const u=(t%12.7-1.6)/1.64;
      if(u<=0 || u>=1)return;
      const fall=max(0,u-.34);
      const q=at(.39+.32*u,.078+.088*sin(PI*min(1,u/.34))-5.7*fall*fall,1.22+.92*u);
      if(!clear(q))return;
      const a=u*9.7,r=max(1.1*v.pixel,.055*k*q.q),c=r*cos(a),s=r*sin(a);
      g.save();
      g.globalAlpha=strength*ease(min(1,u*9))*ease(min(1,(1-u)*3.5));
      g.translate(q.x,q.y);
      g.beginPath();g.moveTo(-c,-s);g.lineTo(s,-c);g.lineTo(c,s);
      g.lineTo(.48*c-s,.48*s+c);g.lineTo(-.76*c-.62*s,-.76*s+.62*c);
      g.closePath();g.fillStyle='#b58054';g.fill();
      g.beginPath();g.moveTo(-c,-s);g.lineTo(s,-c);g.lineTo(c,s);g.closePath();
      g.fillStyle='#ffe6b3';g.fill();
      g.restore();
      return;
    }
    if(kind!==Path.WeepingWillow && kind!==Path.MercysWell &&
       kind!==Path.SunlessCourt && kind!==Path.TempleOfSilence)return;
    const mote=(pt,size,ink,alpha)=>{
      if(!clear(pt))return;
      g.globalAlpha=alpha*strength;
      const w=max(v.pixel*.72,size*pt.q*k);
      oval(g,pt.x,pt.y,w,w,ink);
    };
    g.save();
    if(kind===Path.WeepingWillow){
      for(let i=0;i<14;i++){
        const [x,y,z,r]=willowCrown[i%willowCrown.length];
        const a=i*2.4, length=.55+.29*bits[i][2];
        const drift=.093*sin(1.12*t+i*.61)+.046*sin(1.48*t+a);
        const leaf=u=>at(x+r*.81*cos(a)+drift*u*u,y-.045-u*length,z+r*.52*sin(a)+.082+.041*u);
        const tip=leaf(1);
        if(!clear(tip))continue;
        const color=i%4?'#91efda':'#d9c4ff';
        g.globalAlpha=strength*.72;
        let last=leaf(.18);
        for(let j=2;j<=5;j++){
          const b=leaf(j*.2);
          if(clear(last) && clear(b)){
            g.beginPath();g.moveTo(last.x,last.y);g.lineTo(b.x,b.y);
            stroke(g,color,max(.8*v.pixel,k*b.q*(.025-.0025*j)));
          }
          last=b;
        }
        if(i%3)continue;
        const u=(t*.217+bits[i][1])%1;
        const petal=at(x+r*.92*cos(a)+drift+.24*sin(u*5+a),y-length-u*.94,z+.27+.145*sin(5*u));
        if(!clear(petal))continue;
        g.save();g.translate(petal.x,petal.y);g.rotate(u*5+i);
        g.globalAlpha=strength*sin(PI*u);
        oval(g,0,0,.024*petal.q*k,.055*petal.q*k,color);g.restore();
      }
    }else if(kind===Path.MercysWell){
      const {x,z,lip}=spring, center=at(x,lip+.026,z);
      // Ripples contract as drops rise from the mirror into the canopy.
      if(clear(center,.067)){
        g.globalAlpha=strength;
        light(g,center.x,center.y,unit*.625,'#39dfff',.55);
        for(let i=0;i<2;i++){
          const u=(t*.61+.5*i)%1,R=.354*(1-u);
          g.beginPath();
          let joined=false;
          for(let j=0;j<=22;j++){
            const q=at(x+R*cos(j*tau/22),lip+.018,z+R*sin(j*tau/22));
            if(!clear(q)){joined=false;continue}
            if(joined)g.lineTo(q.x,q.y);else g.moveTo(q.x,q.y);
            joined=true;
          }
          g.globalAlpha=strength*sin(u*PI);
          stroke(g,'#ceffff',max(v.pixel,.019*unit));
        }
      }
      const rise=.33+.071*sin(t*1.6);
      const drop=at(x,lip+rise,z);
      if(clear(drop)){
        g.globalAlpha=strength;
        light(g,drop.x,drop.y,unit*.31,'#56e5ff',.72);
        const w=drop.q*k;
        g.fillStyle='#a0faff';g.beginPath();
        g.moveTo(drop.x,drop.y+w*.117);g.lineTo(drop.x-.067*w,drop.y);
        g.lineTo(drop.x,drop.y-.084*w);g.lineTo(drop.x+.067*w,drop.y);g.fill();
        oval(g,drop.x-.015*w,drop.y-.016*w,w*.032,w*.042,'#f6ffff');
      }
      for(let i=0;i<16;i++){
        const u=(bits[i][1]+t*(.46+bits[i][2]*.26))%1;
        const R=.253*(1-u),a=i*2.4+u*2;
        const q=i<9?at(x+R*cos(a),lip+rise*u,z+R*sin(a)):
          at(.775+.264*sin(i*21)+.038*sin(t+i),-1.29+u*1.042,1.532);
        mote(q,.012+.012*bits[i][2],i%2?'#8aefff':'#e5ffff',sin(PI*u));
      }
    }else if(kind===Path.SunlessCourt){
      const {x,y,z}=twilight;
      const sun=at(x,y+.073,z+.069);
      if(clear(sun)){
        g.globalAlpha=strength;
        light(g,sun.x,sun.y,unit*.76,'#ff8b8a',.27+.055*sin(t*.82));
      }
      // Two shifting banks of rose cloud skim the horizon, always in dusk.
      for(let i=0;i<6;i++){
        const u=(t*.067+bits[i][1])%1;
        const a=x+(u-.5)*1.35,b=y-.18+.079*i;
        const q=at(a,b,z+.112),w=at(a+.08+.161*bits[i][2],b,z+.112);
        if(!clear(q)||!clear(w))continue;
        g.globalAlpha=strength*.85*sin(PI*u);
        g.beginPath();g.moveTo(q.x,q.y);g.lineTo(w.x,w.y);
        stroke(g,i%2?'#ffd4b5':'#f09ab1',max(v.pixel,.024*unit));
      }
      for(let j=0;j<11;j++){
        const u=(bits[j][1]+t*.122)%1;
        mote(at(1.22*sin(j*4)+.19*cos(u*4),.22+.5*u,1.29*sin(2.18*j)),.021,'#ffb49c',sin(PI*u));
      }
    }else{
      for(let i=0;i<23;i++){
        const u=(bits[i][1]+t*(.084+.07*bits[i][2]))%1,a=t*.53+i*2.03;
        const q=at(-1.043+bits[i][0]*2.3+.088*sin(a),1.485-1.37*u,-.973+.15*cos(a)+.23*u);
        mote(q,.008+.015*bits[i][2],i%3?'#ffe7ac':'#fff8d8',sin(u*PI)*(.65+.3*sin(a)));
      }
    }
    g.restore();
  }
  // Paint above the cached terrain, testing each light against the same
  // depth buffer as the guide jewels and the rest of the path weather.
  function glimmers(surface,v,p,stone,t,strength,at,clear){
    const g=surface.front,k=stone.scale;
    function gleam(q,r,color,a){
      if(a<=0 || !clear(q,.085))return;
      const size=r*q.q*k;
      g.globalAlpha=strength*a;
      light(g,q.x,q.y,size,color,.78);
      star(g,q.x,q.y,max(v.pixel,size*.235),'#fffbe4');
    }
    g.save();
    if(p.kind===Path.HallowedGrove){
      const lamps=window.CelestialIsland.scenery.groveLights;
      for(let i=0;i<lamps.length;i++){
        const glow=(.5+.5*sin(t*(1.08+.48*bits[i][0])+i*2.4))**2;
        gleam(at(...lamps[i]),.21+.10*glow,'#ffcca0',.10+.57*glow);
      }
    }else if(p.kind===Path.TempleOfReturn && p.watcher && p.watcher!=='?'){
      // Trace the split in the marker, then linger on the compass needle.
      const u=(t+1.2)%5.9;
      if(u<2.6){
        const h=ease(min(1,u/1.72)),flash=sin(PI*u/2.6);
        gleam(at(0,.284+.596*h,-1.05+.142*h),.17+.19*h,'#66ffdf',flash);
      }
    }else if(p.kind===Path.SunrisePass){
      // Light spills over the brink and runs down the five gilded risers.
      const phase=(t+3.3)%6.7;
      for(let j=5;j>=0;j--){
        const u=(phase-(5-j)*.26)/.97;
        if(u<=0 || u>=1)continue;
        const pt=j===5?at(.522,.778,-1.282):at(.522,.094*(j+1),-.862-.111*j);
        gleam(pt,j===5?.425:.24,'#ffb352',.91*sin(PI*u)**2);
      }
    }else if(p.kind===Path.EchoCave){
      // Two echoes leave the tilted geode mouth, then die in the clearing.
      for(let i=0;i<2;i++){
        const u=((t+.51)%7.3-i*.77)/2.28;
        if(u<=0 || u>=1)continue;
        const r=.092+.59*u;
        let joined=false,visible=false;
        g.beginPath();
        for(let j=0;j<=28;j++){
          const a=j*tau/28,d=r*sin(a);
          const q=at(-.81+r*cos(a),.54+.19*u+.80*d,-1.077+u*.83-.20*d);
          if(!clear(q)){joined=false;continue}
          if(joined){g.lineTo(q.x,q.y);visible=true}
          else g.moveTo(q.x,q.y);
          joined=true;
        }
        if(!visible)continue;
        g.globalAlpha=strength*(i?.31:.46)*sin(PI*u)*(1-u*.5);
        stroke(g,i?'#cbb8ff':'#a6f8ff',max(v.pixel,.017*k*p.pt.q));
      }
    }
    g.restore();
  }
  function pathGuide(surface,v,p,guide,t) {
    if(!guide || !guide.alpha)return;
    const {x,y,q,depth}=project(v,[guide.x,guide.y,guide.z]);
    const scale=q*guide.scale, radius=.20*scale;
    if(depth<=.5 || x<0 || x>v.width || y<0 || y>v.height)return;
    if(surface.terrain?.occluded?.(x,y,depth-.205*guide.scale))return;
    const dark=p.n<0, color=dark?darkGuide:profile().guide;
    const strength=profile().lights*.01;
    const hit=max(5*v.pixel,radius);
    p.lamp={x,y,px:x,py:y,r:hit,w:hit*2,h:hit*2,top:y-hit,bottom:y+hit,tone:accent(p.n)};
    const g=surface.front;
    g.save();
    g.globalAlpha=guide.alpha;
    light(g,x,y,scale*.68,color,min(1,strength*.60));
    light(g,x,y,scale*.33,dark?'#ece5ff':'#fff3ab',min(1,strength*.35));
    // Near maximum tilt the jewel can overlap the compass on a high
    // island. A dark rim keeps the two silhouettes distinct.
    if(v.pitch>.97){
      const fade=ease(clamp((v.pitch-.97)/.38,0,1));
      g.globalAlpha=guide.alpha*fade;
      const ring=max(v.pixel*3.6,scale*.164);
      oval(g,x,y,ring,ring,null,'#211532cc',max(2*v.pixel,ring*.21));
      oval(g,x,y,ring,ring,null,color,v.pixel);
    }
    if(scale>32*v.pixel){
      for(let i=0;i<9;i++){
        const phase=(bits[i][1]+t*.24)%1;
        const a=bits[i][0]*tau;
        const d=(.19+.13*bits[i][2])*guide.scale;
        const mote=project(v,[guide.x+d*cos(a),guide.y+(.61*phase-.28)*guide.scale,guide.z+d*sin(a)]);
        g.globalAlpha=guide.alpha*min(1,strength)*sin(PI*phase);
        star(g,mote.x,mote.y,v.pixel*(.75+bits[i][2]),color);
      }
    }
    if(p.guideHover && !v.cinema){
      // The outline stays legible even when the waiting jewel is dim.
      const ring=hit+2*v.pixel;
      g.globalAlpha=1;
      oval(g,x,y,ring,ring,null,'#111329cb',3.5*v.pixel);
      oval(g,x,y,ring,ring,null,color,1.6*v.pixel);
    }
    g.restore();
  }
  // Measure both board labels with the same responsive font as their DOM layer.
  const nameSize=v=>v.width<1120*v.pixel?12*v.pixel:clamp(.0085*v.width,10*v.pixel,14*v.pixel);
  const nameFont=v=>'normal '+nameSize(v)+'px Georgia, serif';
  // In follow view a name belongs to its jewel. The map groups it with
  // the Path instead, keeping the entire pair a single inspection target.
  function guideCaption(g,v,p,reserved) {
    if(!p.lamp || !p.found || p.watcher==='?' || p.faceDown || v.cinema || v.wide)return;
    const l=p.lamp,r=v.pixel,label='The '+p.watcher;
    g.font=nameFont(v);
    const w=g.measureText(label).width+8*r,h=nameSize(v)*1.1+6*r;
    let px=l.x,top=l.top-clamp(l.r*.36,4*r,12*r);
    // On short screens leave the top of the jewel free for the arrow.
    if(moving(p) && top-h<16*r){
      px+=Math.sign(v.cx-px)*(w*.5+max(l.r,12*r)+7*r);
      top=l.y+h*.5;
    }
    if(px<w/2 || px+w/2>v.width)return;
    if(v.pitch>.97)for(const a of reserved){
      if(a.traveler===p.n && abs(a.px-px)<(w+a.w)*.5+2*r)
        top=min(top,a.py-a.h*.5-4*r);
    }
    const py=top-h*.5;
    if(py<h/2+3*r || reserved.some(a=>a!==p.bounds && abs(a.px-px)<(w+a.w)*.5+2*r && abs(a.py-py)<(h+a.h)*.5+2*r))return;
    if(p.nameOpacity===0)return;
    p.watchRect={px,py,w,h};
    p.watchCaption={text:label,tone:accent(p.n),opacity:p.nameOpacity??1};
    reserved.push(p.watchRect);
  }
  const threshold=p=>p.kind==='summit'||p.kind==='precipice';
  function plaque(g,p,v,reserved) {
    if(v.cinema || p.inactive || p.faceDown)return;
    // Only the map prints Path names. In follow view reserve an anchor
    // for the hovered card and keep pending action cues readable.
    const offering=p.cue==='Offer a guide';
    const instruction=offering || p.cue==='Landing';
    // A legal landing in the mist gets an arrow, never a name or an
    // invisible name hit area. Pending movement prompts are independent.
    if(!instruction && (!p.found || (!v.wide && v.pathHover!==p.n)))return;
    const {x,y,q}=p.pt,r=v.pixel,stone=p.bounds;
    const right=v.width-(v.party?0:(v.safeRight||0))-5*r;
    if(x<0 || x>right+8*r || y<0 || y>v.height)return;
    const endpoint=threshold(p), active=p.can, hot=ease(p.labelFade || 0), tone=accent(p.n);
    const current=p.primary && !p.cue && !v.wide;
    // Keep the hit area stable when a pointer moves onto a label.
    const closeToTools=active && !p.found && v.tray?.some(box=>
      abs(box.px-x)<box.w*.5+52*r && box.py-box.h*.5>=stone.bottom && box.py-box.h*.5-stone.bottom<62*r);
    const compact=v.survey || closeToTools || (v.wide && q<30*r) || (active && q<36*r && !!p.place);
    const small=v.width/r<540 || v.height/r<480;
    const title=!p.found?'':compact && endpoint && small?p.title.replace(/^The /,''):p.title;
    const subtitle=instruction?p.cue:'';
    const tight=compact && small;
    const dense=tight && v.survey && (v.width<380*r || v.height<360*r);
    const titleFont=nameFont(v);
    // Reserve both thin rules flanking the offering prompt, including on the map.
    g.font=offering?'italic '+(small?14:17)*r+'px Georgia, serif':
      '600 '+(small?10:12)*r+'px -apple-system, sans-serif';
    const subWidth=g.measureText(subtitle).width+(offering?(small?24:40)*r:0);
    g.font=titleFont;
    let textWidth=g.measureText(title).width,lines=[title];
    if((compact || (small && current)) && !subtitle && textWidth>max(56*r,3.6*q)){
      // Break long names at a word boundary before trying a lower row.
      const words=title.split(' ');
      for(let i=1;i<words.length;i++){
        const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
        const span=max(...pair.map(line=>g.measureText(line).width));
        if(span<textWidth){textWidth=span;lines=pair}
      }
    }
    // Reserve the watching Guide and Path as one label so they stay
    // together, with the Guide first on either side of the platform.
    const guide=v.wide && p.found && p.lamp && p.watcher && p.watcher!=='?' ?
      (tight?'':'The ')+p.watcher : '';
    const guideHeight=guide ? 1.1*nameSize(v)+3*r : 0;
    const guideWidth=guide ? g.measureText(guide).width : 0;
    const w=max(42*r,max(textWidth,subWidth,guideWidth)+(compact?(tight?9:12):active?24:22)*r);
    const h=(subtitle?(active?45:40):lines.length>1?(dense?30:34):compact?(dense?20:23):active?31:26)*r+guideHeight;
    const left=w*.5+5*r;
    if(left>right-w*.5)return;
    const padding=clamp(q*.11,6*r,14*r);
    // Start below the deck so Path names stay distinct from Guide names.
    // Reserve the maximum pulse so the name never bobs into the ring.
    const bottom=active?max(stone.bottom,y+ringSize(v,p).ry*1.17+3*r):stone.bottom;
    const below=bottom+padding+h*.5;
    const clearGems=max(below,stone.crystalBottom+3*r+h*.5);
    // Stagger Path names on both sides of the panorama.
    const preferAbove=v.survey && p.n%2!==0;
    const upperEdge=min(stone.py-stone.h*.5,p.lamp?.top??y,y-2.3*q,
      p.moveArrow?p.moveArrow.py-p.moveArrow.h*.5:y);
    const stagger=tight || (small && p.primary);
    const rowGap=stagger?(dense?3:4)*r:h+6*r;
    const step=min(q*(stagger?.82:.51),w*.38);
    const shifts=tight && v.survey?[0,-step,step,-2*step,2*step]:v.wide?[0]:[0,-step,step];
    if(tight && endpoint && !v.wide)shifts.unshift(Math.sign(p.n)*min(w*.36,q*2));
    if(stagger && current)shifts.push(-2*step,2*step);
    const rows=stagger?Math.floor((v.survey?185:126)*r/rowGap):v.wide?7:3;
    const passes=[[preferAbove,shifts,clearGems]];
    // A name always gets priority over a hanging crystal near the HUD.
    if(clearGems>below && !preferAbove)passes.push([false,shifts,below]);
    if(v.survey)passes.push([!preferAbove,shifts]);
    // On a long pan even a regular island can reach the turn controls.
    // Keep its reading available above if the lower positions are blocked.
    else if(v.wide || endpoint || v.pathHover===p.n || (small && (active || p.cue)))passes.push([true,shifts]);
    // On compact panoramas a Guide column and the dice can block both
    // sides. Only then try a wider offset, keeping the leader on the deck.
    if(tight && v.survey){
      const wider=[-.32*w,.32*w,-.55*w,.55*w];
      if(dense)wider.push(-.73*w,.73*w,-.9*w,.9*w);
      passes.push([preferAbove,wider],[!preferAbove,wider]);
    }
    for(const [above,offsets,base=below] of passes) for(let row=0;row<=rows;row++){
      const edge=above?upperEdge:bottom;
      const py=above?edge-padding-h*.5-row*rowGap:base+row*rowGap;
      if(py+h*.5>v.height-5*r || py-h*.5<5*r)break;
      for(const dx of offsets){
        const px=clamp(x+dx,left,right-w*.5);
        if(abs(px-x)>max(w*(dense?.92:.6),stone.w*.51))continue;
        if(!v.tray && abs(px-v.width*.5)<v.width*.23+w*.5 && py+h*.5>v.height-(v.safeBottom||0)-4*r)continue;
        const margin=(dense?2:3)*r;
        if(reserved.some(a=>abs(a.px-px)<(w+a.w)*.5+margin && abs(a.py-py)<(h+a.h)*.5+margin))continue;
        p.rect={px,py,w,h};
        reserved.push(p.rect);
        g.save();
        if(v.survey || (above && (v.wide || subtitle))){
          g.beginPath();g.moveTo(x,edge);g.lineTo(px,py+(above?1:-1)*h*.5);
          stroke(g,tone+'69',r);
        }
        // Keep the hit area stable while the DOM name fades into its reading.
        p.caption={text:v.wide?lines.join('\n'):'',subtitle,tone,opacity:p.found?1-hot:1,
          guide,guideHeight};
        g.restore();
        return;
      }
    }
  }
  // Project each point of the first star's wake with the moving lens.
  // At contact use the same on-screen traveler as the regular Celestial effect.
  function firstStar(g,v,spark,player){
    const {point,t,descent,follow}=v.descent,r=v.pixel,ink=spark.ink;
    const charge=ease(clamp(t/.27,0,1)),contact=clamp((t-.69)/.25,0,1);
    const head=project(v,point(descent));
    const size=clamp(min(v.width,v.height)*.036,12*r,39*r);
    const land=ease(clamp((descent-.75)*4,0,1));
    if(player){
      head.x=lerp(head.x,player.x,land);
      head.y=lerp(head.y,player.y-player.size*.78,land);
    }
    g.save();
    if(descent>0 && contact<.6){
      for(let i=1;i<=52;i++){
        const u=descent+contact*.59-i*.0065;
        if(u<0 || u>=1)continue;
        const p=project(v,point(u)),f=1-i/53;
        const spread=size*.96*(1-f);
        g.globalAlpha=f*f;
        star(g,p.x+cos(i*2.4)*spread,p.y+sin(i*2.4)*spread,size*(.06+.10*f),i%3?ink:'#fffce8');
      }
    }
    const radius=size*(.31+.56*charge-.39*ease(descent));
    g.globalAlpha=1-ease(clamp(contact*2.3,0,1));
    light(g,head.x,head.y,radius*5.8,ink,.72);
    light(g,head.x,head.y,radius*2.3,'#fffbe1',.8);
    if(descent<.5){
      const orbit=(2.15-.65*charge)*size;
      g.globalAlpha=follow*(1-2*descent);
      oval(g,head.x,head.y,orbit,orbit,null,ink,r*.95);
      for(let j=0;j<36;j++){
        const a=j*tau/36+t*2.3;
        star(g,head.x+cos(a)*orbit,head.y+sin(a)*orbit,(j%6?1:2.8)*r,ink);
      }
    }
    star(g,head.x,head.y,radius,'#fffbe2');
    if(contact>0 && contact<1 && player){
      const size=player.size, opening=1-(1-contact)**2;
      g.globalAlpha=1-contact;
      light(g,head.x,head.y,size*1.1,ink,.84);
      oval(g,player.x,player.y,opening*size*1.65,opening*size*.54,null,ink,2.4*r);
      for(let i=0;i<44;i++){
        const [a,b,c]=bits[i],d=opening*size*(.48+c);
        star(g,head.x+cos(a*tau)*d,head.y+sin(a*tau)*d*.73-b*size*contact,2.7*r*c,i%3?ink:'#fffbe5');
      }
    }
    g.restore();
  }
  // Cut only the fabric from the terrain cache. Each patch restores the
  // depth-tested backdrop, so keep cloth static if a rescue needs that area.
  function flagDetails(v,terrain,reserved=[]){
    const flags=[];
    for(let i=0;i<terrain.length;i++){
      const stone=terrain[i],rig=window.CelestialIsland.flag(stone.mesh);
      if(!rig || !stone.alpha)continue;
      const unit=project(v,[stone.x,stone.y,stone.z]).q*stone.scale/v.pixel;
      const strength=ease(clamp((unit-16)/15,0,1));
      if(!strength)continue;
      const rect=rig.type==='bridge'?detailRect(v,stone,[-.55,.55],[.2,.55],[-1.12,-.84]):
        rig.type==='banner'?detailRect(v,stone,[.38,1.08],[1.26,1.86],[-1.33,-.94]):
          detailRect(v,stone,[-1.1,-.1],[1.19,1.87],[-1.56,-1.06]);
      if(rect.left>=rect.right || rect.top>=rect.bottom || reserved.some(r=>r &&
        rect.left<r.right && rect.top<r.bottom && rect.right>r.left && rect.bottom>r.top))continue;
      reserved.push(rect);
      const source=stone.mesh.subarray(rig.start);
      terrain[i]={...stone,mesh:stone.mesh.subarray(0,rig.start)};
      flags.push({rig,rect,strength,source,cloth:{...stone,mesh:source.slice()}});
    }
    return flags;
  }
  function waveFlags(surface,v,flags,t){
    for(const {rig,source,cloth,rect,strength} of flags){
      const out=cloth.mesh,banner=rig.type==='banner';
      // A gust passes from the pole to the tip. The heavier banner droops
      // between gusts while the narrow cliff pennant ripples continuously.
      const gust=(.5+.5*sin(t*.91+.53*sin(.54*t)))**3;
      const wind=strength*(banner?.16+.84*gust:.77+.23*sin(t*1.69));
      const phase=banner?t*3.8:t*6.6+.74*sin(t*2.1);
      for(let i=0;i<out.length;i+=10){
        const x=source[i],y=source[i+1],z=source[i+2];
        if(rig.type==='bridge'){
          // All three hang from the planks. Swing each about its fixed
          // top seam, delaying the same breeze as it crosses the bridge.
          const index=1+Math.round(x/rig.spacing),hem=rig.hems[index];
          const d=hem-y,beat=t*3.3-index*.95;
          if(d<.00001)continue;
          const angle=strength*(.29*sin(beat)+.15*sin(beat*1.63));
          out[i]=x+.15*d*strength*sin(beat+.8);
          out[i+1]=hem-d*cos(angle);
          out[i+2]=z+d*sin(angle);
        }else{
          const u=clamp((x-rig.pole)/rig.span,0,1);
          if(u<.00001)continue;
          const wave=phase-u*(banner?4.4:6.1),amplitude=wind*u;
          const slack=banner?strength*u*u*(1-gust):0;
          out[i]=x+.039*slack-.022*rig.span*amplitude*(1-cos(wave));
          out[i+1]=y-.131*slack+amplitude*(.067*sin(wave)+.017*sin(wave*1.86));
          out[i+2]=z+.101*amplitude*cos(wave+.32);
        }
      }
      // Re-light both sides from the bent triangles, including the hem.
      for(let i=0;i<out.length;i+=30){
        const ax=out[i+10]-out[i],ay=out[i+11]-out[i+1],az=out[i+12]-out[i+2];
        const bx=out[i+20]-out[i],by=out[i+21]-out[i+1],bz=out[i+22]-out[i+2];
        const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx;
        const scale=1/Math.hypot(x,y,z);
        for(let j=i;j<i+30;j+=10){
          out[j+3]=x*scale;out[j+4]=y*scale;out[j+5]=z*scale;
        }
      }
      surface.terrain.detail(v,cloth,rect,rig.type);
    }
  }
  // Project the full range once so each frame restores the last position
  // without repainting the islands, including at a tilted camera angle.
  function detailRect(v,{x,y,z,scale},xs,ys,zs){
    let left=v.width,top=v.height,right=0,bottom=0;
    for(const dx of xs)for(const dy of ys)for(const dz of zs){
      const p=project(v,[x+dx*scale,y+dy*scale,z+dz*scale]);
      left=min(left,Math.floor(p.x));right=max(right,Math.ceil(p.x));
      top=min(top,Math.floor(p.y));bottom=max(bottom,Math.ceil(p.y));
    }
    return {left:max(0,left),top:max(0,top),right:min(v.width,right),bottom:min(v.height,bottom)};
  }
  function sparrowDetail(v,stone,rig,perched,watcher){
    const {mesh}=stone;
    // With a jewel above the nest, arc to the left of its glow.
    const drift=watcher ? .82 : .19;
    const rect=perched?detailRect(v,stone,[-.06,.79],[.81,1.52],[-1.31,-.67]):
      detailRect(v,stone,[-.13-drift,1.36],[.5,2.6],[-2,.06]);
    const start=perched?rig.head:rig.start;
    return {rect,rig,mesh,perched,drift,start,bird:{...stone,mesh:mesh.slice(start,rig.end)}};
  }
  function chirp(detail,t){
    // Tilt at the neck and part the two halves of the bill. Only redraw
    // this small patch while the bird is moving, leaving the nest still.
    const {rig,mesh,bird}=detail;
    const u=t%9.8-3.5,rest=u<=0 || u>=1.84;
    if(rest && detail.rest)return;
    detail.rest=rest;
    if(rest){
      bird.mesh.set(mesh.subarray(rig.head,rig.end));
      return bird;
    }
    const open=sin(PI*clamp((u-.42)/.32,0,1))**2+.76*sin(PI*clamp((u-.91)/.26,0,1))**2;
    const tilt=-.22*sin(PI*u/1.84)**2-.066*open;
    const c=cos(tilt),s=sin(tilt),out=bird.mesh;
    for(let i=rig.head;i<rig.end;i+=10){
      const j=i-rig.head,x=mesh[i]-.43;
      let y=mesh[i+1]-.978;
      if(i>=rig.beak && mesh[i]<.15){
        const lower=i>=rig.beak+30 && i<rig.beak+90;
        y+=open*(lower?-.063:.016);
      }
      out[j]=.43+x*c-y*s;
      out[j+1]=.978+x*s+y*c;
      out[j+3]=mesh[i+3]*c-mesh[i+4]*s;
      out[j+4]=mesh[i+3]*s+mesh[i+4]*c;
    }
    return bird;
  }
  function flutter({rig,mesh,bird,drift},ms){
    // Crouch, spring out of the nest, then tuck the wings and settle.
    const u=clamp((ms-75)/1080,0,1),arc=sin(PI*u);
    const dip=sin(PI*clamp(ms/75,0,1))+sin(PI*clamp((ms-1155)/245,0,1));
    const spread=ease(clamp(ms/125,0,1))*ease(clamp((1170-ms)/210,0,1));
    const beat=cos(tau*(ms-110)/177),lift=.73*arc-.045*dip+.026*beat*spread;
    const pitch=-.19*sin(tau*u),c=cos(pitch),s=sin(pitch),out=bird.mesh;
    for(let i=rig.start;i<rig.end;i+=10){
      const j=i-rig.start;
      let x=mesh[i]-.56,y=mesh[i+1]-.96,z=mesh[i+2];
      let nx=mesh[i+3],ny=mesh[i+4],nz=mesh[i+5];
      if(i>=rig.wings && i<rig.tail){
        // Unfold the two wings away from the shoulders in opposite directions.
        const side=z< -1.058?-1:1;
        const a=1-.5*spread,b=(.86+1.37*beat)*spread,d=side*(1.56-.45*beat)*spread;
        const span=x+.055;
        x+=(a-1)*span;y+=b*span;z+=d*span;
        // Transform the wing normals with the same deformation for lighting.
        nx=(nx-b*ny-d*nz)/a;
        const k=1/Math.hypot(nx,ny,nz);
        nx*=k;ny*=k;nz*=k;
      }
      out[j]=.56+x*c-y*s-drift*arc;
      out[j+1]=.96+x*s+y*c+lift;
      out[j+2]=z+.16*arc;
      out[j+3]=nx*c-ny*s;
      out[j+4]=nx*s+ny*c;
      out[j+5]=nz;
    }
    return bird;
  }
  function draw(surface,v,scene,anim,t,styles,redraw) {
    const nodes=[];
    let source=null;
    const targets=[];
    // Ease this in as the lens narrows, avoiding a flash at the viewport edge.
    const feather=v.aperture?ease(clamp((1-.89*v.aperture/v.width)/.11,0,1)):0;
    for (const node of scene.nodes) {
      const pt=project(v,worldPoint(node.n,node.extent));
      // World-space movement survives culling of either island. Offscreen
      // stones still stay out of the terrain cache, labels and hit targets.
      if(!v.cinema){
        if(node.primary)source={...node,pt};
        else if((node.trail || node.hover) && moving(node))targets.push({...node,pt});
      }
      if (pt.depth<1 || pt.x<-pt.q*3 || pt.x>v.width+pt.q*3) continue;
      const mist=node.found?(anim.clearing?.get(node.n)??1):0;
      // A committed move can still be several hops away. Keep the waiting
      // jewel anonymous and the stone invisible right up to the final step.
      const p={...node,pt,mist};
      // Fade each neighboring light at its source instead of cropping the
      // central island's halo with the terrain mask on a Close shot.
      if(feather)
        p.skyLight=1-feather*ease(clamp((abs(pt.x-v.cx)/v.aperture-.40)/.21,0,1));
      if(mist===0 && p.n<0 && p.watcher)p.watcher='?';
      if(node.found && mist===0){
        p.faceDown=true;
        p.title=threshold(p)?'???':p.place;
        if(threshold(p)){
          p.found=false;p.watcher=p.n<0 && p.watcher?'?':null;
        }
      }
      nodes.push(p);
    }
    skies(surface.sky,v,nodes,t,scene.offerTarget);
    window.CelestialAir?.paint(surface.sky,v,scene,nodes,t);
    const elapsed=t*1000-scene.sparrow?.start;
    const airborne=surface.terrain.detail && elapsed>=0 && elapsed<1400 &&
      nodes.some(p=>p.n===scene.sparrow.n && p.found && p.kind===Path.Ledge) ? scene.sparrow.n : undefined;
    const cradle=anim.motions[scene.active]?.pose?.cradle;
    const dipping=cradle && surface.terrain.detail ? scene.here : undefined;
    let frame=footprints.get(surface);
    const animateDetail=!!(surface.terrain.detail && t && !window.CelestialIsland.classic);
    if(airborne!==frame?.airborne || dipping!==frame?.dipping || animateDetail!==frame?.animateDetail)redraw=true;
    if(redraw || !frame){
      const stones=nodes.map(p=>{
        const stone=item(p,anim.reveals.get(p.n)??1);
        if(threshold(p) && p.found && p.mist<1){
          // The stone takes the traveler's weight first, then the skyline
          // rises into place or the hanging cliffs fall away below the deck.
          const u=clamp((p.mist-.065)/.84,0,1);
          stone.heightScale=.14+.86*(p.n>0?1-(1-u)**3:ease(u));
        }
        return stone;
      });
      const guides=nodes.map((p,i)=>{
        if(p.n===scene.exchange?.n)return null;
        const guide=window.CelestialScene.guideItem(p,stones[i]);
        // Even on a phone map, leave room for a chevron between the
        // waiting jewel and the mist. Keep the gap steady between rolls.
        if(v.wide && guide && !p.found){
          const gem=project(v,[guide.x,guide.y,guide.z]);
          const clearance=p.pt.y-ringSize(v,p).ry-gem.y;
          const lift=22*v.pixel-clearance;
          if(lift>0)guide.y+=lift/(gem.q*cos(v.pitch));
        }
        return guide;
      });
      let flight,descent,flags;
      if(dipping!==undefined){
        const jewel=guides[nodes.findIndex(p=>p.n===dipping)];
        if(jewel){
          const drop=min(.70,profile().floatGap*window.CelestialScene.cm*.72+.04);
          descent={jewel,drop,rect:detailRect(v,jewel,[-.15,.15],[-.23-drop/jewel.scale,.23],[-.15,.15])};
        }
      }
      if(redraw){
        const terrain=stones.concat(guides.filter(guide=>guide && guide!==descent?.jewel));
        if(airborne!==undefined || (animateDetail && !descent)){
          const perched=airborne===undefined;
          const i=nodes.findIndex(p=>perched?p.kind===Path.Ledge && p.found && p.mist>0 && p.pt.q>22*v.pixel:p.n===airborne);
          const stone=stones[i],rig=stone && window.CelestialIsland.sparrow(stone.mesh);
          if(rig){
            const detail=sparrowDetail(v,stone,rig,perched,guides[i]);
            const {left,top,right,bottom}=detail.rect;
            if(left<right && top<bottom){
              flight=detail;
              terrain.splice(i,1,{...stone,mesh:stone.mesh.subarray(0,flight.start)},
                {...stone,mesh:stone.mesh.subarray(rig.end)});
            }
          }
        }
        // Each inset restores its backdrop. Draw overlapping wings and
        // the moving jewel in one depth buffer so neither erases the other.
        if(flight && descent){
          const a=flight.rect,b=descent.rect;
          descent.rect={left:min(a.left,b.left),right:max(a.right,b.right),
            top:min(a.top,b.top),bottom:max(a.bottom,b.bottom)};
        }
        if(animateDetail)flags=flagDetails(v,terrain,[flight?.rect,descent?.rect]);
        surface.terrain(v,terrain);
      }
      const items=new Map(nodes.map((p,i)=>{
        const stone=stones[i],tracks=crystalTracks(v,stone,surface.terrain);
        return [p.n,{bounds:footprint(v,stone,p.n===0,tracks),stone,guide:guides[i],tracks}];
      }));
      frame={items,airborne,flight,dipping,descent,flags,animateDetail};
      footprints.set(surface,frame);
    }
    const {items:cached,flight:birdFlight,descent}=frame;
    if(frame.flags)waveFlags(surface,v,frame.flags,t);
    const bird=birdFlight && (birdFlight.perched?chirp(birdFlight,t):flutter(birdFlight,elapsed));
    if(descent){
      const {jewel,drop,rect}=descent;
      const guide={...jewel,y:jewel.y-drop*cradle.dip};
      surface.terrain.detail(v,bird?[bird,guide]:guide,rect,bird?'nestCatch':'guideCatch');
      cached.get(dipping).guide=guide;
    }else if(bird)surface.terrain.detail(v,bird,birdFlight.rect);
    const g=surface.front, r=v.pixel;
    g.clearRect(0,0,v.width,v.height);
    for(const p of nodes){
      const {bounds,stone,guide,tracks}=cached.get(p.n);
      p.bounds=bounds;
      if(p.found){
        islandGlow(surface.sky,v,stone,p,t);
        islandCrystals(surface.sky,v,stone,p,t,false,tracks);
      }
      if(threshold(p) && p.found && p.mist<1)landmarkLight(surface.sky,v,p,stone);
      if(p.mist<1 && g.drawImage)pathMist(g,v,p,t);
      if(!p.found){
        const step=anim.motions.find(m=>m.step===p.n && m.foothold>0);
        if(step)passingStep(g,v,p,stone,step.foothold);
      }
      if(p.picked && !v.cinema)architectMark(surface,v,p,stone,t);
      if(p.kind===Path.BeaconHill || p.kind===Path.Observatory){
        if(window.CelestialScene.keeperAt(scene,p.n,anim.motions)>=0)
          watchLight(surface,v,stone,p.kind===Path.BeaconHill,t);
      }
      if(p.found && !window.CelestialIsland.classic)pathWeather(surface,v,p,stone,t);
      if(p.found && p.mist===1 && p.n===scene.blessing?.n)pathBloom(surface,v,stone,t,scene.blessing);
      pathGuide(surface,v,p,guide,t);
      if(p.lamp && p.n===scene.meeting?.n && !v.cinema){
        // The name still fades in after discovery. A rescue ripple already
        // drew attention to the jewel, so skip the second flash on a catch.
        const elapsed=t*1000-scene.meeting.start;
        p.nameOpacity=p.guideHover?1:ease(clamp((elapsed-1020)/570,0,1));
        const u=(elapsed-860)/1220;
        if(!scene.meeting.caught && u>0 && u<1){
          const lamp=p.lamp;
          const bell=sin(PI*u)**2;
          light(g,lamp.x,lamp.y,lamp.r*(2.1+bell*1.6),'#b490ff',bell*.6);
          light(g,lamp.x,lamp.y,lamp.r*1.24,'#fff6ff',bell*.7);
        }
      }
      if(v.epilogue?.home && p.n>0 && p.lamp){
        const pass=v.epilogue.depart+(scene.light-p.n)*v.epilogue.stride;
        const u=(v.epilogue.time-pass+460)/1290;
        if(u>0 && u<1)guideShine(g,v,p.lamp,u,profile().guide);
      }
    }
    // Keep a single fall bright. In a fan of routes, accent the inspected
    // one and use a quieter, thinner stroke for the other destinations.
    if(source && targets.length){
      const preview=targets.find(node=>node.hover);
      if(preview)targets.push(...targets.splice(targets.indexOf(preview),1));
      for(const target of targets){
        const pair=trailPair(v,source,target);
        if(!pair)continue;
        const quiet=targets.length>1 && !target.hover;
        g.save();
        if(quiet)g.globalAlpha*=preview ? .36 : .72;
        ribbon(g,v,pair.from,pair.to,t,quiet);
        g.restore();
      }
    }
    for (const p of nodes) {
      const {x,y,q}=p.pt;
      if (p.can && !p.picked && !v.cinema){
        g.save();g.globalAlpha*=p.hover?1:.51+profile().trails*.0049;
        beacon(g,v,p,t);g.restore();
      }
      else if (p.cue && !p.picked && !v.cinema) {
        const wave=sin(t*2.8)*.06+1;
        oval(g,x,y,1.52*q*wave,.53*q*wave,null,accent(p.n)+'ce',r*1.6);
        light(g,x,y,q*1.6,hue(p.n),.23);
      }
      const amount=anim.reveals.get(p.n)??1;
      if (amount<1) {
        for(let i=0;i<30;i++){
          const phase=i*2.4;
          g.globalAlpha=sin(amount*PI);
          star(g,x+cos(phase)*q*(.9+amount),y+(sin(phase)*.55-amount*bits[i][2]*2)*q,
            (2+i%3)*r,accent(p.n));
        }
        g.globalAlpha=1;
      }
    }
    anim.selection?.(g,v,nodes);
    let trade;
    if(scene.exchange){
      const e=scene.exchange;
      // The destination may still be offscreen. Keep the old companion in
      // flight with its traveler even before the destination comes into view.
      const node=scene.nodes.find(p=>p.n===e.n);
      const stone=cached.get(e.n)?.stone || (node && item(node,anim.reveals.get(e.n)??1));
      if(stone){
        const guide=window.CelestialScene.guideItem({n:e.n,watcher:e.hidden?'?':true},stone);
        trade={...e,guide,progress:clamp((t*1000-e.start)/e.duration,0,1)};
      }
    }
    const catchLamp=cradle && nodes.find(p=>p.n===scene.here)?.lamp;
    const {people,flight}=avatars(g,v,scene,anim.motions,t,styles,anim.finale??1,trade,catchLamp);
    const spark=scene.arrival;
    if(v.descent)firstStar(g,v,spark,people.find(pt=>pt.i===spark.player));
    else if (spark && !spark.opening && !v.cinema) {
      const t0=(t*1000-spark.start)*1.8/spark.duration;
      const p=spark.player===null ? nodes.find(node=>node.n===0)?.pt : people.find(pt=>pt.i===spark.player);
      if(p && t0>=0 && t0<1.8) {
        const height=p.size??0;
        const dx=p.x-spark.x*v.width, dy=p.y-height*.8-spark.y*v.height;
        for(let i=0;i<38;i++){
          const u=t0-i*.009;
          if(u<0 || u>1) continue;
          const x=spark.x*v.width+u*dx+sin(u*PI)*(.055*v.width+cos(i*4)*i*r*.49);
          const y=spark.y*v.height+u*u*dy+sin(i*1.5)*i*.38*r;
          const f=(1-i/38)*(1-i/38);
          if (!i) light(g,x,y,46*r,spark.ink,.65);
          star(g,x,y,Math.max(1,f*(i?3:9))*r,i?spark.ink:'#fff4ba');
        }
        const after=clamp((t0-.95)/.85,0,1);
        if(after>0){
          g.save();g.globalAlpha=1-after;
          const size=p.q*2*after;
          oval(g,p.x,p.y,size,.33*size,null,spark.ink,2*r);
          const glow=height||p.q;
          light(g,p.x,p.y-height*.6,glow*1.36,spark.ink,.68);
          for(let i=0;i<20;i++)star(g,p.x+size*cos(i*tau/20),p.y+size*.33*sin(i*tau/20)-glow*after*bits[i][2],3*r,spark.ink);
          g.restore();
        }
      }
    }
    const priority=p=>p.can?5:p.cue?4:p.primary?3:threshold(p)?2:p.watcher?1:0;
    // On the narrowest maps reserve the outer labels first. They can only
    // shift inward, while names near Origin have room on either side.
    const edgeFirst=v.survey && v.width<380*r;
    const sorted=nodes.sort((a,b)=>priority(b)-priority(a) || (edgeFirst?abs(b.n)-abs(a.n):0));
    const reserved=people.map(p=>({traveler:p.person.n,px:p.x,py:p.y-p.size*.52,w:p.size*.69,h:p.size*1.14}));
    if(v.party)reserved.push(v.party);
    if(v.tray)reserved.push(...v.tray);
    for(const {bounds,lamp} of nodes){
      reserved.push(bounds);
      if(lamp)reserved.push(lamp);
    }
    if(!v.descent && !v.epilogue){
      if(!v.wide)for(const p of sorted) if ((anim.reveals.get(p.n)??1)>.4) guideCaption(g,v,p,reserved);
      if(!v.cinema)for(const p of sorted){
        if(moving(p) || (p.can && (p.cue==='Stay' || p.cue==='Keep watch')))
          movePointer(g,v,p,people,reserved,t);
      }
      for(const p of sorted) if ((anim.reveals.get(p.n)??1)>.4) plaque(g,p,v,reserved);
    }
    flight?.();
    const shine=scene.shine;
    if(shine){
      const actor=people.find(p=>p.i===shine.i);
      const spot=actor?wisp(actor,shine.slot,actor.person.h.length,t,v):nodes.find(p=>p.n===shine.n)?.lamp;
      guideShine(g,v,spot,(t*1000-shine.start)/shine.duration,shine.n<0?darkGuide:profile().guide);
    }
    sorted.people=people;
    return sorted;
  }
  function pick(nodes,x,y,touchRadius=0) {
    const inside=box=>box && abs(x-box.px)<=box.w*.5 && abs(y-box.py)<=box.h*.5;
    // A caption must never activate a destination behind it.
    if(nodes.some(p=>inside(p.watchRect)))return null;
    const label=nodes.find(p=>inside(p.rect));
    if (label) return label;
    // Adjacent arrows can share a few pixels of tap padding on small maps.
    let arrow,bestDistance=Infinity;
    for(const p of nodes)if(inside(p.moveArrow)){
      const distance=Math.hypot(x-p.moveArrow.px,y-p.moveArrow.py);
      if(distance<bestDistance){arrow=p;bestDistance=distance}
    }
    if(arrow)return arrow;
    const light=nodes.find(p=>p.lamp && Math.hypot(x-p.lamp.x,y-p.lamp.y)<=p.lamp.r);
    if(light)return light;
    if(touchRadius){
      let nearest=null,distance=touchRadius;
      for(const p of nodes)if(p.lamp){
        const d=Math.hypot(x-p.lamp.x,y-p.lamp.y);
        if(d<distance && y<p.bounds.top){distance=d;nearest=p}
      }
      if(nearest)return nearest;
    }
    const middle=nodes.find(p=>Math.abs(p.pt.x-x)<p.pt.q*.52 && Math.abs(p.pt.y-y)<p.pt.q*.4);
    if(middle)return middle;
    const origin=nodes.find(p=>p.n===0);
    if(origin?.bounds?.edge?.every((a,i,edge)=>{
      const b=edge[(i+1)%edge.length];
      return (b.x-a.x)*(y-a.y)>=(b.y-a.y)*(x-a.x);
    }))return origin;
    let hit=null,best=1;
    for(const node of nodes) {
      const r=node.pt.q*window.CelestialScene.tileScale(node.n);
      const end=threshold(node) && node.found;
      const width=end?2.15:node.n===0?window.CelestialIsland.originRadius+.04:1.67;
      const u=(x-node.pt.x)/(r*width);
      const v=(y-node.pt.y)/(r*(end?1.72:node.n===0?width*.75:1.23));
      if (u*u+v*v<best) {best=u*u+v*v; hit=node;}
    }
    return hit;
  }
  window.CelestialArt = {draw,pick,islandGlow,islandLight,islandCrystals,crystalTracks};
})();
