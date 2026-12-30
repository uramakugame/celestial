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
    const a=clamp(abs(node.n)/(node.extent||5),0,1)*contrast*.01;
    if(!a || q<4*view.pixel)return;
    const tone=hue(node.n), dawn=node.n>0, time=t*.42+node.n*.71;
    const s=q*window.CelestialScene.tileScale(node.n);
    // Faint vertical shafts rise toward the Summit. At the other end, cool
    // vapor sinks past the ledges and small violet cinders fall into the void.
    g.save();
    if(dawn){
      light(g,x,y-1.22*s,3.1*s,tone,a*.27);
      for(let j=0;j<7;j++){
        const d=sin(time*.23+j*2.4)*.18+j*.41-1.2;
        const rx=s*(.05+.013*(j%3)),xx=x+s*d;
        const length=s*(2.2+.9*cos(j+time)+2*a);
        g.globalAlpha=a*(.049+.026*sin(j*7+time*2));
        g.fillStyle=tone;g.beginPath();
        g.moveTo(xx-rx,y);g.lineTo(xx+rx,y);
        g.lineTo(xx+s*.36+rx*.3,y-length);g.lineTo(xx+s*.36-rx*.25,y-length);
        g.closePath();g.fill();
      }
    }else{
      light(g,x,y+.88*s,s*4.7,'#0a082b',a*.91);
      for(let j=0;j<4;j++) {
        const dx=sin(j*2.24+time*.53)*1.32;
        light(g,x+dx*s,y+(.45+j*.53)*s,s*(1.7+j*.16),tone,a*haze*.0024);
      }
    }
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
    light(g,x,y-q*.25,3.2*q,hue(node.n),node.can?.34:.18);
  }
  function skies(g,view,nodes,t) {
    const w=view.width,h=view.height;
    g.clearRect(0,0,w,h);
    for (const node of nodes) {
      if (node.faceDown) continue;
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
  function ribbon(g,v,from,p,t,fan) {
    const a=from.pt, b=p.pt, r=v.pixel, tone=accent(p.n), glow=hue(p.n);
    const dx=b.x-a.x, sign=Math.sign(dx);
    const opacity=profile().trails*.01;
    if(!opacity || abs(dx)<r) return;
    const {spread,slope,crowded,hovering}=fan;
    // Separate the long arcs at their source. One shared slope limit avoids
    // flattening the farthest arcs into the same curve on long boards.
    const x0=a.x+sign*min(a.q*.95,abs(dx)*.36), y0=a.y-a.q*(.32+spread*.37);
    const w=b.x-x0, h=b.y-b.q*.18-y0;
    const arch=abs(w)*slope*(crowded?.69+.31*spread:1);
    const y=k=>y0+k*h-4*arch*k*(1-k);
    const weight=clamp(b.q*.04,1.7*r,3*r)*(p.hover?1.45:crowded?.9:1);
    g.save();g.globalAlpha*=min(1,opacity*(p.hover?1.85:hovering?.62:1));
    g.beginPath();g.moveTo(x0,y0);
    for(let i=1;i<=32;i++) g.lineTo(x0+w*i/32,y(i/32));
    stroke(g,glow+'26',weight*5);
    stroke(g,glow+'64',weight*2.4);
    stroke(g,p.hover?'#fffef4':tone,weight);
    // In a fan, a single arrow on the descending part identifies the
    // landing without piling up arrowheads where the paths diverge.
    const count=crowded?1:clamp(Math.floor(abs(w)/(96*r)),1,4);
    // Keep arrows visible even when animation is disabled (t=0).
    for (let i=0;i<count;i++) {
      const k=crowded?.72+.025*sin(t*3+p.n):.23+.54*(i+.5+.14*sin(t*3-i))/count;
      const x=x0+w*k, yy=y(k), slope=h-4*arch*(1-2*k);
      const unit=clamp(abs(w)*.074,min(abs(w)*.22,4*r),(crowded?6:8)*r)/Math.hypot(w,slope);
      const u=w*unit, d=slope*unit;
      g.beginPath();g.moveTo(x-u-d,yy-d+u);g.lineTo(x+u*.48,yy+d*.48);
      g.lineTo(x-u+d,yy-d-u);
      stroke(g,'#13132be6',6*r);stroke(g,tone,3.5*r);
    }
    const progress=(.14+t*.64+(crowded?abs(p.n-from.n)*.38:0))%1;
    const x=x0+progress*w, yy=y(progress);
    light(g,x,yy,weight*6,glow,.86);
    star(g,x,yy,weight*2,'#fffbe7');
    g.restore();
  }
  function ringSize(v,p) {
    const rx=(p.found?1.58:1.23)*p.pt.q*window.CelestialScene.tileScale(p.n);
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
  function beacon(g,v,p,t,occupied) {
    const {x,y,q}=p.pt, r=v.pixel, tone=accent(p.n), glow=hue(p.n);
    const pulse=.5+.5*sin(t*3.3);
    const {rx,ry}=ringSize(v,p);
    const weight=clamp(q*.043,1.8*r,3.2*r)*(p.hover?1.38:1);
    light(g,x,y,rx*1.32,glow,(p.hover?.52:.24)+.09*pulse);
    oval(g,x,y,rx,ry,null,'#120f29cb',weight*2.35);
    oval(g,x,y,rx,ry,null,p.hover?'#fffef4':tone,weight);
    const halo=1.09+.08*pulse;
    oval(g,x,y,rx*halo,ry*halo,null,p.hover?tone:tone+'ae',weight*(p.hover?.75:.46));
    for (let i=0;i<4;i++) {
      const a=t*.62+i*PI*.5;
      star(g,x+cos(a)*rx,y+sin(a)*ry,weight*1.6,'#fffcea');
    }
    // Put the pointer on the near rim if someone is already standing here.
    // Stay and the Architect's selections use the ring, never a travel arrow.
    if (!moving(p)) return;
    const d=clamp(q*.25,5*r,18*r)*(p.hover?1.24:1);
    const top=y+(occupied?ry*.98:-q*.28)-d*(.84+.3*pulse);
    light(g,x,top,d*2.3,glow,.75);
    g.beginPath();
    g.moveTo(x-d,top-d*.48);g.lineTo(x,top-d*.05);g.lineTo(x+d,top-d*.48);
    g.lineTo(x+d,top+d*.04);g.lineTo(x,top+d);g.lineTo(x-d,top+d*.04);
    g.closePath();stroke(g,'#0c0e24',3*r);
    g.fillStyle=p.hover?'#fffef4':tone;g.fill();stroke(g,'#fffbeb',r);
    star(g,x,top-d*.74,d*.54,'#fffcec');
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
      const spread=(1-aerial)*ease(min(...party.map(p=>p.walk)));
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
  // The Shepherd calls once. Carry the existing light between the moving
  // crowns, with twin streams of stardust following the same arc.
  function guideFlight(g,v,source,destination,progress,profile,direction) {
    const pixel=v.pixel, gold=profile.guide, mint=direction==='guardian'?darkGuide:'#8affeb';
    const receiving=direction==='shepherdReceive', caller=receiving?destination:source;
    const dx=destination.x-source.x, dy=destination.y-source.y;
    const span=Math.hypot(dx,dy), high=min(source.y,destination.y);
    const rise=max(0,min(high-v.height*.095,clamp(.28*span,36*pixel,.19*v.height)));
    const u=clamp((progress-.21)/.59,0,1);
    function arc(f){
      const w=ease(f), height=sin(PI*f);
      return {x:source.x+w*dx,y:source.y+w*dy-rise*height,
        r:source.r+(destination.r-source.r)*w+height*3.8*pixel};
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
      for(let i=1;i<=32;i++){
        const f=u-i*.007;
        if(f<0)break;
        const p=arc(f), q=arc(f+.007), weight=(1-i/33)*min(1,(1-u)*8);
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
    const right=donor && receiver && donor.x<receiver.x;
    // Use the inner light of a pair so the handoff never crosses the other one.
    // The matching Guide ID was checked before this exchange was drawn.
    for (const p of list) {
      if(trade && p.i===trade.i){
        exchangeLights(g,v,p,t,trade,profile);
        continue;
      }
      // Keep the light over the sender while a close camera finds the recipient.
      const waiting=p===donor && !receiver && progress<.21;
      const sending=p===donor && !!receiver, taking=p===receiver;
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
    if (!donor || !receiver) return;
    const source=wisp(donor,right?donor.person.h.length:0,donor.person.h.length+1,t,v);
    const destination=wisp(receiver,right?0:receiver.person.h.length-1,receiver.person.h.length,t,v);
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
    const rim=worldPoint(scene.here), scale=window.CelestialScene.tileScale(scene.here);
    const step=ease(range(.08,.49)), flight=range(.14,.86), drop=range(.38,.89);
    const rise=flight*flight*(2-flight);
    const pos=start.slice();
    const returning=v.epilogue?.home;
    if(returning){
      const lift=ease(range(.14,.69));
      const goal=v.epilogue.point;
      for(let i=0;i<3;i++)pos[i]=lerp(start[i],goal[i],lift);
      pos[1]+=.32*lift;
    }else if(dawn) {
      pos[1]+=2.35*rise;
      pos[0]+=.15*sin(PI*rise);
    } else {
      // Jump clear of the near edge, then accelerate downward under gravity.
      const side=-1.98*scale, near=.69*scale;
      const x=rim[0]+side*cos(v.yaw)-near*sin(v.yaw);
      const z=rim[2]+side*sin(v.yaw)+near*cos(v.yaw);
      pos[0]+=(x-start[0])*step;
      pos[2]+=(z-start[2])*step;
      pos[1]+=.55*sin(PI*step)-4.9*drop*drop;
    }
    const pt=project(v,pos);
    const fade=ease(range(dawn?.49:.55,dawn?.79:.82));
    const x=pt.x+(p.x-origin.x)*(1-(returning?ease(range(.14,.69)):dawn?rise:step)),y=pt.y;
    const h=p.size*pt.q/origin.q*(1-fade*(dawn?.54:.44));
    const u=p.size,mid=y-h*.52, q=p.q;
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
      const descent=p.y+q*.42;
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
      const yy=(dawn?mid:p.y+q*1.37)+d*(sin(tau*a)+(dawn?-.55:.7));
      g.globalAlpha=sin(PI*burst);
      star(g,xx,yy,clamp(q*.032,1.7*r,4*r)*(.4+b),i%2?pale:tone);
    }
    g.restore();
  }
  function sunlight(g,v,p,k,t) {
    const {x,y,size}=p;
    const strength=ease(clamp(k*1.7,0,1)), glow=strength*(.64+.25*sin(PI*k));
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
    if(f.time<1560 || f.form===1)return;
    const gold=profile().guide;
    // Reproject the preceding half second with this frame's camera. The
    // ribbon stays attached through every pan and the final tilt to Origin.
    const sample=u=>project(v,f.position(f.time+(u-.5)*2500));
    const head=project(v,f.point);
    head.r=clamp(head.q*.151,5*v.pixel,16*v.pixel)*(1+.05*sin(t*4));
    const forming=ease(clamp((f.time-1560)/415,0,1));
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
  function avatars(g,v,scene,motions,t,styles,finale,trade) {
    const profile=window.CelestialProfile?.data||{size:100,hop:100,lights:90,guide:'#ffdf8a'};
    const sun=scene.final>0 && scene.journey==='5/5';
    const ending=v.epilogue;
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
    const list = scene.pawns.map((person,i)=>{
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
        const [x,y,z]=worldPoint(person.n);
        seat=mix3(seat,[x+dx*cos(v.yaw)-dz*sin(v.yaw),y+.025,z+dx*sin(v.yaw)+dz*cos(v.yaw)],spread);
      }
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
      return {...pt,size,ground,person,walk,facing,jump,i,seatX,seat,radius,
        inTransit:!!to,step,contact,pose};
    }).filter(p=>p.depth>.5 && p.x>-2*p.q && p.x<v.width+2*p.q).sort((a,b)=>b.depth-a.depth);
    spaceParty(list,aerial,v);
    // Keep the party's separation fixed as one of them leaves.
    const index=scene.final && !sun && !(home && ending.form>0)?list.findIndex(p=>p.i===scene.active):-1;
    const departing=index>=0?list.splice(index,1)[0]:null;
    if(trade){
      const actor=list.find(p=>p.i===trade.i);
      if(actor)actor.y+=sin(PI*trade.progress)*.041*actor.size;
    }
    const gift=scene.gift;
    const progress=t && gift?(t*1000-gift.start)/gift.duration:1;
    const donor=list.find(p=>p.i===gift?.from),receiver=list.find(p=>p.i===gift?.to);
    const exchanging=progress>=0 && progress<1 && scene.pawns[gift.to].h.includes(gift.id);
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
      if(p.contact>0 && p.contact<1){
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
      if (p.jump<.55) oval(g,x,y,shadow,shadow*(.32+.15*aerial),'#07112591',turn?p.person.color:null,v.pixel*1.6);
      if(turn && sun)sunlight(g,v,p,ending?ending.time/ending.duration:finale,t);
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
    let flight=drawGuides(g,v,list,t,exchanging?gift:null,progress,profile,trade);
    if(trade?.aid && trade.progress>0){
      const donor=list.find(p=>p.i===trade.i);
      const src=donor?wisp(donor,trade.leave,trade.oldCount,t,v):{
        x:scene.pawns[trade.i].n<trade.n?-10*v.pixel:v.width+10*v.pixel,
        y:v.height*.40,r:4*v.pixel
      };
      const {x,y,z,scale}=trade.guide;
      const dest=project(v,[x,y,z]);
      dest.r=.112*scale*dest.q;
      flight=()=>guideFlight(g,v,src,dest,trade.progress,profile,trade.aid);
    }
    if(departing)departure(g,v,scene,departing,finale,t,styles[departing.i],profile);
    if(ending?.home)returnLight(g,v,t);
    return {people:list.reverse(),flight};
  }
  // The front edge is not the bottom. Project the entire stone, including
  // its floating shards, with the same transform and reveal pose as terrain.
  // Reuse this footprint while the terrain layer stays still.
  const footprints=new WeakMap();
  function footprint(v,stone) {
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
    return {left,right,top,bottom,px:(left+right)*.5,py:(top+bottom)*.5,w:right-left,h:bottom-top};
  }
  // At map scale the bevel can be thinner than a pixel. Trace the same
  // projected rim with an antialiased stroke so small steps stay countable.
  function markerEdge(v,stone){
    const radius=1.04*stone.scale;
    return Array.from({length:40},(_,i)=>{
      const a=tau*i/40;
      return project(v,[stone.x+cos(a)*radius,stone.y,stone.z+sin(a)*radius]);
    });
  }
  // Low, spread-out light from the island itself. This layer is behind
  // the rock. The lamp above the deck has an independent intensity.
  function islandGlow(g,v,stone,p) {
    const strength=profile().ambience*.01*stone.alpha;
    if(!stone.ambient || !strength)return;
    const thin=p.kind==='unknown';
    const unit=stone.scale*(thin?.54:1);
    const point=project(v,[stone.x,stone.y-(thin?.12:1.05)*stone.scale,stone.z]);
    const width=unit*point.q;
    if(point.depth<.5 || width<2)return;
    for(const side of [-1,0,1]){
      light(g,point.x+side*width*.78,point.y,width*1.24,stone.ambient,strength*.68);
    }
  }
  // Two small, reusable banks of vapor. Fractal noise breaks up the wisps
  // without sampling a full screen of pixels or rerolling them every frame.
  const banks=new Map();
  function mistBank(dark){
    if(banks.has(dark))return banks.get(dark);
    const canvas=document.createElement('canvas'),w=canvas.width=192,h=canvas.height=72;
    const brush=canvas.getContext('2d'),image=brush.createImageData(w,h);
    const color=dark?[207,200,255]:[255,237,203];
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
    banks.set(dark,canvas);
    return canvas;
  }
  function pathMist(g,v,p,t){
    const scale=window.CelestialScene.tileScale(p.n);
    const center=worldPoint(p.n);
    center[1]+=.24*scale;
    const {x,y,q}=project(v,center),unit=q*scale;
    if(unit<2*v.pixel || y<-unit || y>v.height+unit*2)return;
    const texture=mistBank(p.n<0),open=1-(1-p.mist)**2;
    const time=t*.37+p.n*2.4;
    // Stay just over the ring, behind the jewel, travelers, and landing marks.
    // On contact the center opens first, then the last wisps lift off the rim.
    g.save();
    g.globalAlpha=(.16+.002*profile().haze)*(1-ease(p.mist));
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
  // Follow the lantern and armillary cores modeled in islands.js. A Guide
  // alone or a traveler still crossing intermediate islands cannot light them.
  function watchLight(surface,v,stone,hill,t){
    const k=stone.scale;
    const {x,y,q,depth}=project(v,[stone.x+(hill?1:.833)*k,
      stone.y+(hill?.96:.893)*k,stone.z-(hill?1.26:1.27)*k]);
    if(depth<=.5 || surface.terrain?.occluded?.(x,y,depth-.23*k))return;
    const g=surface.front, pulse=.5+.5*sin(t*2.5);
    const size=clamp(q*k*.115,1.6*v.pixel,14*v.pixel);
    g.save();
    g.globalAlpha=stone.alpha;
    light(g,x,y,size*(5.4+.6*pulse),hill?'#ffd074':'#83eaff',.48+.10*pulse);
    star(g,x,y,size*(1+.24*pulse),hill?'#fff5cb':'#e3ffff');
    g.restore();
  }
  function pathGuide(surface,v,p,guide,t) {
    if(!guide || !guide.alpha)return;
    const {x,y,q,depth}=project(v,[guide.x,guide.y,guide.z]);
    const scale=q*guide.scale, radius=.20*scale;
    if(depth<=.5 || x<0 || x>v.width || y<0 || y>v.height)return;
    if(surface.terrain?.occluded?.(x,y,depth-.205*guide.scale))return;
    const dark=p.n<0, color=dark?darkGuide:profile().guide;
    const pulse=sin(t*2.1+p.n*1.6), strength=profile().lights*.01;
    const hit=max(5*v.pixel,radius);
    p.lamp={x,y,px:x,py:y,r:hit,w:hit*2,h:hit*2,top:y-hit,bottom:y+hit};
    const g=surface.front;
    g.save();
    g.globalAlpha=guide.alpha;
    light(g,x,y,scale*(.68+.045*pulse),color,min(1,strength*(.60+.08*pulse)));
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
  const guideName=p=>p.watcher==='?'?'Hidden Guide':'The '+p.watcher;
  // Keep the name over the jewel even when looking steeply down onto
  // the deck. A small gap in pixels keeps it readable at every zoom.
  function guideCaption(g,v,p,reserved) {
    if(!p.lamp || v.cinema || p.faceDown)return;
    const l=p.lamp,r=v.pixel,label=guideName(p);
    const tight=v.wide || l.r<9*r, small=tight || l.r<15*r || v.width<540*r;
    const font='600 '+(tight?11:small?12:14)*r+'px -apple-system, sans-serif';
    g.font=font;
    const w=g.measureText(label).width+(tight?18:26)*r,h=(tight?20:small?23:27)*r;
    const px=l.x;
    let top=l.top-clamp(l.r*.36,4*r,12*r);
    if(px<w/2 || px+w/2>v.width)return;
    // Long names and groups of travelers can share the center of the
    // screen from above. Clear their headroom without drifting sideways.
    if(v.pitch>.97)for(const a of reserved){
      if(a.traveler===p.n && abs(a.px-px)<(w+a.w)*.5+2*r)
        top=min(top,a.py-a.h*.5-4*r);
    }
    for(let dy=0;dy<=(v.wide?5:0);dy++){
      const py=top-h*.5-dy*(h+6*r);
      if(py<h/2+3*r)return;
      if(reserved.some(a=>a!==p.bounds && abs(a.px-px)<(w+a.w)*.5+2*r && abs(a.py-py)<(h+a.h)*.5+2*r))continue;
      p.watchRect={px,py,w,h};
      reserved.push(p.watchRect);
      guidePill(g,p,v,p.watchRect,font,label);
      return;
    }
  }
  function guidePill(g,p,v,rect,font,label){
    const {px,py,w,h}=rect, r=v.pixel;
    const dark=p.n<0, tone=dark?accent(p.n):'#ffe59b';
    const left=px-w*.5;
    g.beginPath();
    if(g.roundRect)g.roundRect(left,py-h*.5,w,h,h*.5);
    else g.rect(left,py-h*.5,w,h);
    stroke(g,'#05121cc4',3*r);
    g.fillStyle=p.guideHover?tone:dark?'#191c38f2':'#231c2af2';g.fill();stroke(g,tone+'b0',r);
    g.font=font;g.textBaseline='middle';g.textAlign='center';g.fillStyle=p.guideHover?'#15152b':tone;
    g.fillText(label,px,py+.6*r);
  }
  const threshold=p=>p.kind==='summit'||p.kind==='precipice';
  function plaque(g,p,v,reserved) {
    if(v.cinema || p.inactive || p.faceDown)return;
    const {x,y,q}=p.pt,r=v.pixel,stone=p.bounds;
    const right=v.width-(v.party?0:(v.safeRight||0))-5*r;
    if(x<0 || x>right+8*r || y<0 || y>v.height)return;
    const endpoint=threshold(p), active=p.can, hot=p.labelHover, tone=accent(p.n);
    const main=p.primary && !p.cue && !v.wide && !v.editing && !v.finale;
    // Keep the hit area stable when a pointer moves onto a label.
    const closeToTools=active && !p.found && v.tray?.some(box=>
      abs(box.px-x)<box.w*.5+52*r && box.py-box.h*.5>=stone.bottom && box.py-box.h*.5-stone.bottom<62*r);
    const compact=!main && (closeToTools || (v.wide && q<30*r) || (active && q<36*r && !!p.place));
    const small=v.width/r<540 || v.height/r<480;
    // Real Path names remain public at every scale. Only undiscovered
    // islands have a numbered title. Costs and distance live in the preview.
    const title=compact && endpoint && small?p.title.replace(/^The /,''):p.title;
    const instruction=['Select','Deselect','Swap','Stay','Keep watch','Catch','Landing'].includes(p.cue);
    const detail=instruction?p.cue:'';
    const tight=compact && small;
    const regular=compact?(tight?11.5:12):(small?12:15)+(active?1:0);
    const fitTitle=(hero)=>{
      const font=hero?clamp(v.height*.034,17*r,40*r):regular*r;
      const titleFont=(hero?'':'bold ')+font+'px Georgia, serif';
      const subFont='600 '+(small?10:12)*r+'px -apple-system, sans-serif';
      const subtitle=detail;
      g.font=subFont;
      const subWidth=g.measureText(subtitle).width;
      g.font=titleFont;
      let textWidth=g.measureText(title).width,lines=[title];
      if((compact || (small && main && !hero)) && !subtitle && textWidth>max(56*r,3.6*q)){
        // Break long names at a word boundary before trying a lower row.
        const words=title.split(' ');
        for(let i=1;i<words.length;i++){
          const pair=[words.slice(0,i).join(' '),words.slice(i).join(' ')];
          const span=max(...pair.map(line=>g.measureText(line).width));
          if(span<textWidth){textWidth=span;lines=pair}
        }
      }
      const w=max(42*r,max(textWidth,subWidth)+(compact?(tight?9:12):active?24:22)*r);
      const h=hero?font*1.24:(subtitle?(active?45:40):lines.length>1?34:compact?23:active?31:26)*r;
      const left=w*.5+5*r;
      if(left>right-w*.5)return false;
      const padding=hero?clamp(q*.14,9*r,22*r):clamp(q*.11,6*r,14*r);
      // Clamp to the viewport horizontally only. Never flip a Path name
      // above the deck where it could be mistaken for a Guide.
      // Reserve the maximum pulse so the name never bobs into the ring.
      const bottom=active?max(stone.bottom,y+ringSize(v,p).ry*1.17+3*r):stone.bottom;
      const below=bottom+padding+h*.5;
      const stagger=tight || (small && p.primary);
      const rowGap=stagger?4*r:h+6*r;
      const step=min(q*(stagger?.82:.51),w*.38);
      const shifts=hero || v.wide?[0]:[0,-step,step];
      if(tight && endpoint && !v.wide)shifts.unshift(Math.sign(p.n)*min(w*.36,q*2));
      if(stagger && main && !hero)shifts.push(-2*step,2*step);
      const rows=hero?0:stagger?Math.floor(126*r/rowGap):v.wide?7:3;
      for(let row=0;row<=rows;row++){
        const py=below+row*rowGap;
        if(py+h*.5>v.height-5*r)break;
        for(const dx of shifts){
          const px=clamp(x+dx,left,right-w*.5);
          if(abs(px-x)>max(w*.6,stone.w*.51))continue;
          if(!v.tray && abs(px-v.width*.5)<v.width*.23+w*.5 && py+h*.5>v.height-(v.safeBottom||0)-4*r)continue;
          if(reserved.some(a=>abs(a.px-px)<(w+a.w)*.5+3*r && abs(a.py-py)<(h+a.h)*.5+3*r))continue;
          p.rect={px,py,w,h};
          reserved.push(p.rect);
          g.save();
          g.textAlign='center';g.textBaseline='middle';
          if(hero){
            g.shadowColor='#050b20';g.shadowBlur=7*r;g.shadowOffsetY=2*r;
            g.font=titleFont;g.fillStyle=hot?tone:'#fff1cf';g.fillText(title,px,py);
          }else{
            g.beginPath();
            if (g.roundRect) g.roundRect(px-w/2,py-h/2,w,h,7*r);
            else g.rect(px-w/2,py-h/2,w,h);
            if (hot) stroke(g,tone,10*r);
            if (active) stroke(g,'#080c23e0',5*r);
            g.fillStyle=hot?'#fffef4':active?tone:'#05142ad9';g.fill();
            stroke(g,active?'#fffbeb':tone+'56',r);
            g.font=titleFont;g.fillStyle=active || hot?'#151327':tone;
            if(lines.length>1){
              g.fillText(lines[0],px,py-6.5*r);
              g.fillText(lines[1],px,py+6.5*r);
            }else g.fillText(title,px,py-(subtitle?8:0)*r);
            if(subtitle){
              g.font=subFont;g.fillStyle=active?'#2d2036':'#e5e8f3';g.fillText(subtitle,px,py+9*r);
            }
          }
          g.restore();
          return true;
        }
      }
      return false;
    };
    if(!main || !fitTitle(true))fitTitle(false);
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
  function draw(surface,v,scene,anim,t,styles,redraw) {
    const nodes=[];
    for (const node of scene.nodes) {
      const pt=project(v,worldPoint(node.n));
      if (pt.depth<1 || pt.x<-pt.q*3 || pt.x>v.width+pt.q*3) continue;
      const mist=node.found?(anim.clearing?.get(node.n)??1):0;
      nodes.push({...node,pt,mist});
    }
    skies(surface.sky,v,nodes,t);
    window.CelestialAir?.paint(surface.sky,v,scene,nodes,t);
    if(redraw || !footprints.has(surface)){
      const stones=nodes.map(p=>item(p,anim.reveals.get(p.n)??1));
      const guides=nodes.map((p,i)=>p.n===scene.exchange?.n?null:window.CelestialScene.guideItem(p,stones[i]));
      footprints.set(surface,new Map(nodes.map((p,i)=>[p.n,{
        bounds:footprint(v,stones[i]),stone:stones[i],guide:guides[i],
        rim:p.faceDown && p.pt.q*stones[i].scale<46*v.pixel ? markerEdge(v,stones[i]) : null
      }])));
      if(redraw)surface.terrain(v,stones.concat(guides.filter(Boolean)));
    }
    const cached=footprints.get(surface);
    const g=surface.front, r=v.pixel;
    g.clearRect(0,0,v.width,v.height);
    for(const p of nodes){
      const {bounds,stone,guide,rim}=cached.get(p.n);
      p.bounds=bounds;
      if(rim){
        const opacity=clamp((46-p.pt.q*stone.scale/r)/22,0,1);
        const sky=surface.sky;
        sky.save();sky.globalAlpha=opacity*.48;
        sky.beginPath();sky.moveTo(rim[0].x,rim[0].y);
        for(let i=1;i<rim.length;i++)sky.lineTo(rim[i].x,rim[i].y);
        sky.closePath();stroke(sky,accent(p.n),1.25*r);sky.restore();
      }
      if(!p.faceDown)islandGlow(surface.sky,v,stone,p);
      if(p.mist<1 && g.drawImage)pathMist(g,v,p,t);
      if(p.picked && !v.cinema)architectMark(surface,v,p,stone,t);
      if(p.kind===Path.BeaconHill || p.kind===Path.Observatory){
        const watching=scene.pawns.some((person,i)=>{
          const m=anim.motions[i];
          return person.canWatch && person.n===p.n && (!m.moved || (!m.to && m.walk===1));
        });
        if(watching)watchLight(surface,v,stone,p.kind===Path.BeaconHill,t);
      }
      pathGuide(surface,v,p,guide,t);
      if(v.epilogue?.home && p.n>0 && p.lamp){
        const pass=v.epilogue.depart+(scene.light-p.n)*v.epilogue.stride;
        const u=(v.epilogue.time-pass+460)/1290;
        if(u>0 && u<1)guideShine(g,v,p.lamp,u,profile().guide);
      }
    }
    if (!v.cinema) {
      const from=nodes.find(p=>p.primary);
      const landings=nodes.filter(moving);
      // Every legal landing gets its own trail, including full bonus
      // movement and Retrace. Paint the selected path last for contrast.
      if (from) for (const sign of [-1,1]) {
        const side=landings.filter(p=>Math.sign(p.n-from.n)===sign).sort((a,b)=>sign*(b.n-a.n));
        if(!side.length)continue;
        const crowded=side.length>=3;
        const span=max(1,...side.map(p=>abs(p.pt.x-from.pt.x)-from.pt.q*.95));
        const slope=min(crowded?.415:.31,v.height*(crowded?.202:.145)/span);
        const hot=side.find(p=>p.hover);
        const paint=(p,i)=>ribbon(g,v,from,p,t,{
          spread:crowded?1-i/(side.length-1):0,slope,crowded,hovering:!!hot
        });
        side.forEach((p,i)=>{if(p!==hot)paint(p,i)});
        if(hot)paint(hot,side.indexOf(hot));
      }
    }
    for (const p of nodes) {
      const {x,y,q}=p.pt;
      if (p.can && !p.picked && !v.cinema){
        g.save();g.globalAlpha*=p.hover?1:.51+profile().trails*.0049;
        beacon(g,v,p,t,scene.pawns.some(person=>person.n===p.n));g.restore();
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
      const stone=cached.get(e.n)?.stone || item(scene.nodes.find(p=>p.n===e.n),anim.reveals.get(e.n)??1);
      if(stone){
        const guide=window.CelestialScene.guideItem({n:e.n,watcher:e.hidden?'?':true},stone);
        trade={...e,guide,progress:clamp((t*1000-e.start)/e.duration,0,1)};
      }
    }
    const {people,flight}=avatars(g,v,scene,anim.motions,t,styles,anim.finale??1,trade);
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
    const sorted=nodes.sort((a,b)=>priority(b)-priority(a));
    const reserved=people.map(p=>({traveler:p.person.n,px:p.x,py:p.y-p.size*.52,w:p.size*.69,h:p.size*1.14}));
    if(v.party)reserved.push(v.party);
    if(v.tray)reserved.push(...v.tray);
    for(const {bounds,lamp} of nodes){
      reserved.push(bounds);
      if(lamp)reserved.push(lamp);
    }
    if(!v.descent && !v.epilogue){
      for (const p of sorted) if ((anim.reveals.get(p.n)??1)>.4) guideCaption(g,v,p,reserved);
      for (const p of sorted) if ((anim.reveals.get(p.n)??1)>.4) plaque(g,p,v,reserved);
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
  function pick(nodes,x,y) {
    const inside=box=>box && abs(x-box.px)<=box.w*.5 && abs(y-box.py)<=box.h*.5;
    const label=nodes.find(p=>inside(p.watchRect)||inside(p.rect));
    if (label) return label;
    const light=nodes.find(p=>p.lamp && Math.hypot(x-p.lamp.x,y-p.lamp.y)<=p.lamp.r);
    if(light)return light;
    const middle=nodes.find(p=>Math.abs(p.pt.x-x)<p.pt.q*.52 && Math.abs(p.pt.y-y)<p.pt.q*.4);
    if(middle)return middle;
    let hit=null,best=1;
    for(const node of nodes) {
      const r=node.pt.q*window.CelestialScene.tileScale(node.n);
      const u=(x-node.pt.x)/(r*1.67),v=(y-node.pt.y)/(r*1.23);
      if (u*u+v*v<best) {best=u*u+v*v; hit=node;}
    }
    return hit;
  }
  window.CelestialArt = {draw,pick,islandGlow,islandLight};
})();
