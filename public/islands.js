// Celestial floating paths. Local X follows the journey. +Y is up, +Z faces the player.
// Each face is unindexed, with XYZ, a flat normal, sRGB and an emissive weight.
(() => {
  'use strict';
  const tau = Math.PI * 2, sin = Math.sin, cos = Math.cos;
  const seq = (n, fn) => Array.from({length:n}, (_, i) => fn(i));
  const lerp = (a, b, k) => a.map((v,i) => v + (b[i] - v) * k);
  const rgb = hex => [hex >> 16, (hex >> 8) & 255, hex & 255].map(x => x/255);
  const shade = (color, factor) => color.map(v => Math.min(1,v*factor));
  const palettes = [
    [0x201d39,0x39345d,0x5f578c,0x978cc0,0xcac1ef,0xb7acff,0x9a84e8,0xe8ddff,0x313460,0x5765a1,0x899ed1],
    [0x102137,0x1e4051,0x39626a,0x679798,0xc7e6ce,0xefc77a,0x70e3ce,0xffedb9,0x155250,0x31856b,0x8ec38c],
    [0x332431,0x5f4142,0x986a4d,0xc6a06f,0xf6d5a0,0xffde91,0xffb755,0xffefc6,0x485444,0x8a853f,0xd3bb54],
  ].map(p=>p.map(rgb));

  window.CelestialIsland = function(kind, side) {
    const id = Number.isInteger(kind) ? kind : 16 + ['origin','summit','precipice','unknown','marker'].indexOf(kind);
    const direction = kind === 'origin' ? 0 : typeof side === 'number' ? Math.sign(side) :
      (id < 8 || kind === 'precipice' ? -1 : 1);
    const [night,deep,stone,slab,edge,gold,glow,pearl,root,leaf,bud] = palettes[direction+1];
    let seed = 31793 + id*911 + direction*61;
    const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
    const out=[];
    function tri(a,b,c,tone,lit=0) {
      const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2];
      const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
      const x=uy*vz-uz*vy, y=uz*vx-ux*vz, z=ux*vy-uy*vx, d=Math.hypot(x,y,z);
      if (d<1e-9) return;
      for (const p of [a,b,c]) out.push(p[0],p[1],p[2], x/d,y/d,z/d, tone[0],tone[1],tone[2],lit);
    }
    function quad(a,b,c,d,col,lit) { tri(a,b,c,col,lit); tri(a,c,d,col,lit); }
    function sides(lower, upper, col, lit=0, texture=0) {
      for (let i=0; i<lower.length; i++) {
        const j=(i+1)%lower.length;
        const surface=texture?shade(col,1+(random()-.5)*texture):col;
        quad(lower[i],upper[i],upper[j],lower[j],surface,lit);
      }
    }
    function lid(rim,col,lit=0,reverse=false) {
      for(let i=2;i<rim.length;i++) {
        if(reverse) tri(rim[0],rim[i-1],rim[i],col,lit);
        else tri(rim[0],rim[i],rim[i-1],col,lit);
      }
    }
    function circle(x,z,y,r,n=12,angle=0,rz=r) {
      return seq(n,i=>[x+r*cos(angle+i*tau/n),y,z+rz*sin(angle+i*tau/n)]);
    }
    function square(r,y,b=.115) {
      const a=r-b;
      return [[r,y,-a],[r,y,a],[a,y,r],[-a,y,r],[-r,y,a],[-r,y,-a],[-a,y,-r],[a,y,-r]];
    }
    function box(x,z,y,w,d,h,col,lit=0,cap=col,taper=1) {
      const rect=(v,k)=>[[x+w*k,v,z-d*k],[x+w*k,v,z+d*k],[x-w*k,v,z+d*k],[x-w*k,v,z-d*k]];
      const lower=rect(y,.5),upper=rect(y+h,taper*.5);
      sides(lower,upper,col,lit); lid(upper,cap,lit); lid(lower,col,lit,true);
    }
    function drum(x,z,y,r,R,h,col,n=8,lit=0,cap=col) {
      const a=circle(x,z,y,r,n), b=circle(x,z,y+h,R,n);
      sides(a,b,col,lit); lid(b,cap,lit); lid(a,col,lit,true);
    }
    function diamond(x,z,y,r,h,col,lit=.35) {
      const ring=circle(x,z,y,r,4);
      for(let i=0;i<4;i++) {
        const j=(i+1)%4;
        tri(ring[i],[x,y+h,z],ring[j],col,lit);
        tri(ring[i],ring[j],[x,y-h,z],shade(col,.7),lit*.7);
      }
    }
    function trim(bottom,top,y,col,light,n=32) {
      sides(circle(0,0,y,bottom,n),circle(0,0,y,top,n),col,light);
    }
    if(kind==='guide'){
      // An upright, faceted drop. Its orientation is fixed in the same
      // coordinates as the stone and its faces share the terrain depth test.
      const ring=circle(0,0,.028,.124,8,Math.PI/8);
      const tint=rgb(side<0?0xb5a3ff:0xffc343);
      const white=rgb(side<0?0xedeaff:0xfff9dc);
      for(let i=0;i<8;i++){
        const a=ring[i],b=ring[(i+1)%8];
        tri(a,[0,.20,0],b,lerp(tint,white,i%2?.97:.58),.86);
        tri(a,b,[0,-.20,0],shade(tint,i%2?1:.83),.68);
      }
      return new Float32Array(out);
    }
    if(kind==='marker'){
      // A plain face-down step. Only the separate Guide can occupy its center.
      drum(0,0,-.09,.95,1.04,.09,stone,40,0,night);
      trim(1.04,.96,.004,edge,.6,40);
      trim(.85,.82,.005,slab,.25,40);
      return new Float32Array(out);
    }
    if(kind==='unknown'){
      const a=square(.67,-.18), b=square(.84,-.06), d=square(.84,0);
      sides(a,b,night); sides(b,d,stone); lid(d,deep); lid(a,night,0,true);
      sides(square(.78,.004),square(.75,.004),slab,.2);
      trim(.48,.455,.005,slab,.2,20);
      diamond(0,0,.14,.095,.135,edge,.48);
      return new Float32Array(out);
    }

    // A course of carved stone above an irregular, tapered basalt formation.
    function stonework() {
      const rim=square(1.39,-.286,.125), base=[];
      for (let i=0;i<8;i++) {
        const count=i%2?1:8;
        for(let k=0;k<count;k++)base.push(lerp(rim[i],rim[(i+1)%8],k/count));
      }
      const lower=base.map(([x,,z])=>{
        const f=.87+random()*.17;
        return [x*f,-.56-random()*.38,z*f];
      });
      for(let i=0;i<base.length;i++){
        const j=(i+1)%base.length;
        const p=base[i],q=base[j],a=lower[i],b=lower[j];
        const mid=lerp(a,b,.52), over=1.01+random()*.08;
        const facet=[mid[0]*over,-.41-random()*.12,mid[2]*over];
        const tone=lerp(night,stone,random()*.52+.16);
        tri(a,p,facet,tone);tri(facet,p,q,shade(tone,1.34));
        tri(b,facet,q,shade(tone,.79));tri(a,facet,b,shade(tone,.88));
        tri(a,b,[.03,-1.16,-.08],shade(tone,.62));
      }
      const profile=[
        [1.425,-.375,deep],[1.49,-.292,stone],[1.495,-.271,gold,.29],
        [1.45,-.236,slab],[1.45,-.119,deep],[1.50,-.093,gold,.34],
        [1.50,-.031,stone],[1.47,0,edge,.08]
      ];
      let previous;
      for(const [r,y,col,emission]of profile){
        const ring=square(r,y);
        if(previous)sides(previous,ring,col,emission);
        else lid(ring,night,0,true);
        previous=ring;
      }
      lid(previous,slab);
      // Jewel motifs set into the recessed band on each side.
      for(let j=0;j<4;j++){
        const t=j*tau/4;
        const face=(x,y)=>[1.455*cos(t)-x*sin(t),y,1.455*sin(t)+x*cos(t)];
        for(let k=-4;k<=4;k++){
          const x=k*.3;
          quad(face(x-.048,-.178),face(x,-.131),face(x+.048,-.178),face(x,-.223),k%2?glow:gold,.46);
          if(k!==4)quad(face(x+.079,-.197),face(x+.079,-.182),face(x+.221,-.182),face(x+.221,-.197),stone);
        }
      }
      // A few tethered fragments beneath the island.
      for(let j=0;j<7;j++){
        const t=tau*(j+random()*.25)/7;
        diamond(cos(t)*1.27,sin(t)*1.27,-.92-random()*.26,.036+random()*.042,.065+random()*.09,j%3?stone:glow,.28);
      }
    }
    function compass() {
      // Keep each inlay just above its substrate, with clockwise loops in XZ.
      sides(square(1.428,.002),square(1.39,.002),deep);
      sides(square(1.332,.003,.15),square(1.31,.003,.15),gold,.31);
      lid(circle(0,0,.003,1.165,40),deep);
      trim(1.15,1.114,.006,gold,.45,40);
      trim(.948,.91,.006,glow,.44);
      trim(.894,.67,.006,stone,.06);
      trim(.652,.629,.007,gold,.42);
      trim(.267,.215,.008,gold,.52,20);
      const polar=(a,r,h)=>[r*cos(a),h,r*sin(a)];
      for(let i=0;i<48;i++){
        const a=i*tau/48;
        const d=i%3?.019:.031;
        const r=i%3?1.026:.97;
        quad(polar(a-d,1.09,.008),polar(a-d,r,.008),polar(a+d,r,.008),polar(a+d,1.09,.008),i%3?slab:gold,.35);
        if(i%3)continue;
        const large=i%6===0,rim=large?.91:.61,w=large?.206:.147;
        const north=polar(a,rim,.012),west=polar(a-w,.34,.012),east=polar(a+w,.34,.012),south=polar(a,.132,.012);
        tri(north,west,south,large?gold:edge,.37);
        tri(north,south,east,large?pearl:slab,.5);
      }
      lid(circle(0,0,.016,.14,8),glow,.72);
      for(let j=0;j<4;j++){
        const a=j*tau/4,p=(x,z,h=.006)=>[x*cos(a)-z*sin(a),h,x*sin(a)+z*cos(a)];
        tri(p(.535,1.26),p(1.26,1.26),p(1.26,.535),deep);
        tri(p(.74,1.18,.009),p(1.18,1.18,.009),p(1.18,.74,.009),gold,.32);
        tri(p(.887,1.12,.012),p(1.12,1.12,.012),p(1.12,.887,.012),stone);
        quad(p(-.21,1.27),p(0,1.378),p(.21,1.27),p(0,1.173),deep);
        quad(p(-.097,1.27,.012),p(0,1.33,.012),p(.097,1.27,.012),p(0,1.196,.012),gold,.6);
      }
    }
    // Faceted crystal, loose tuft and small pendant ivy. Height at the front is
    // restricted so the party stays readable even at a low viewing angle.
    function shard(x,z,h,r,col=glow,tilt=0,base=0) {
      const a=circle(x,z,base,r,5),b=circle(x+tilt*.67,z,base+h*.68,r*.79,5);
      sides(a,b,lerp(stone,col,.67),.29,.45);
      for(let j=0;j<5;j++)tri(b[j],[x+tilt,base+h,z],b[(j+1)%5],j%2?col:lerp(col,pearl,.43),.55);
    }
    function greenery(){
      for(const sign of [-1,1]){
        for (const bx of [-1.16,-.69,.74,1.18]){
          for(let i=0;i<5;i++){
            const x=bx+random()*.24-.12,z=sign*(1.3+random()*.125),h=.056+random()*(sign===1?.107:.181);
            const angle=i*2.4,point=[x+.09*cos(angle),h,z+.085*sin(angle)];
            const b=circle(x,z,.003,.058,3);
            for (let j=0;j<3;j++)tri(b[j],point,b[(j+1)%3],(i+j)%4===0?bud:j?leaf:root);
            if(i===3)diamond(point[0],point[2],point[1],.039,.042,pearl,.56);
          }
        }
      }
      for(let i=0;i<9;i++){
        const length=2+Math.floor(random()*5);
        const x=(i%3-1)*.94+(random()-.5)*.44;
        const point=(u,v,r)=>i<3?[x+u,v,r]:i<6?[-r,v,u+x]:[r,v,-x-u];
        for(let j=0;j<length;j++){
          const s=(j%2?1:-1)*.045;
          const y=.027-j*.115;
          const l=point(-.05+s,y,1.516),r=point(.05+s,y,1.516),tip=point(0,y-.197,1.529);
          const middle=point(s,y-.059,1.585);
          tri(l,middle,r,j?leaf:bud);tri(l,tip,middle,root);tri(middle,tip,r,j%3?leaf:bud);
        }
      }
    }
    function column(x,z,h,w=.19,lit=false) {
      box(x,z,.01,w*1.38,w*1.38,.08,deep,0,edge,.86);
      box(x,z,.09,w,w,h-.09,slab,0,edge,.86);
      box(x,z,h-.104,w*.945,w*.945,.042,gold,.38);
      box(x,z,h,w*1.16,w*1.16,.057,stone,.05,edge);
      if(!lit)return;
      box(x,z,h+.057,w*.76,w*.76,w,pearl,.92);
      for (const dir of [-1,1])
        box(x+dir*w*.36,z+w*.375,h+.057,.024,.025,w,deep);
      box(x,z,h+.057+w,w*1.36,w*1.36,.094,deep,.03,gold,.38);
      diamond(x,z,h+.17+w,.045,.068,gold,.35);
    }
    function tree(x,z,h,willow=false,pink=false){
      const plum=rgb(0xc2748d),petal=rgb(0xf6bb9f),bark=rgb(0x694143);
      const pine=willow?rgb(0x456a77):rgb(0x285852);
      drum(x,z,0,.09,.047,h*.77,bark,6);
      for(let i=0;i<4;i++){
        const u=x+[.27,-.27,.08,-.04][i],y=h*(.48+i*.144),r=i===3?.258:.237;
        const lo=circle(u,z,y-.09,r*.78,7,0,.105),mid=circle(u,z,y,r*1.21,7,0,.157);
        const hi=circle(u,z,y+.116,r*.69,7,0,.111);
        sides(circle(x,z,y-.27,.047,4),circle(u,z,y,.025,4),bark);
        sides(lo,mid,pink?shade(plum,.75):pine,.06,.37);lid(lo,pink?plum:pine,.03,true);
        sides(mid,hi,pink?plum:lerp(pine,bud,.55),.1,.43);lid(hi,pink?petal:bud,.13);
        if(willow){
          for(let m=0;m<4;m++) {
            const X=u+(m-1.5)*.121;
            const low=y-.3-random()*.37;
            const ends=circle(X,z+.108,low,.012,3);
            sides(ends,circle(X,z+.086,y,.04,3),m%2?leaf:bud,.125);
          }
        }
      }
    }
    // An upright roundel faces the normal viewing direction. The rim is solid
    // and both sides have geometry, so it still reads while the camera turns.
    function roundel(x,z,y,r,mode){
      const dark=mode==='eclipse',armillary=mode==='armillary',count=24;
      const at=(a,k,d=0)=>[x+cos(a)*r*k,y+sin(a)*r*k,z+d];
      const solid=(lo,hi,d,col,lit,n=count)=>{
        for(let i=0;i<n;i++){
          const a=tau*i/n,b=tau*(i+1)/n;
          quad(at(a,lo,d),at(a,hi,d),at(b,hi,d),at(b,lo,d),col,lit);
        }
      };
      const wall=(k,depth,col)=>{
        for(let i=0;i<count;i++){
          const a=tau*i/count,b=tau*(i+1)/count;
          quad(at(a,k,-depth),at(b,k,-depth),at(b,k,depth),at(a,k,depth),col,.26);
        }
      };
      const emphasis=dark?rgb(0xc2b4fb):gold,high=dark?rgb(0xefdbff):pearl;
      wall(1,.04,stone);wall(.822,-.04,deep);
      solid(.822,1,.04,deep,.11);
      solid(1,.822,-.04,emphasis,.4);
      solid(.955,1.002,.044,emphasis,.72);
      solid(.82,.883,.044,high,.91);
      if(armillary){
        // Two crossing brass meridians and the celestial core.
        for (const tilt of [1,-1]){
          const pt=(a,k)=>{
            const u=sin(a)*.22, v=cos(a);
            return [x+(u*.72+v*.69*tilt)*k*r,y+(u*-.69*tilt+v*.72)*k*r,z+.15*sin(a)*tilt];
          };
          for(let i=0;i<count;i++){
            const a=i*tau/count,b=(i+1)*tau/count;
            const l=pt(a,.92),m=pt(a,1.14),n=pt(b,1.14),o=pt(b,.92);
            quad(l,m,n,o,gold,.4);quad(o,n,m,l,edge,.2);
          }
        }
        diamond(x,z,y,.106,.169,rgb(0x6ee9f5),.9);
      }else{
        const inner=dark?rgb(0x09061c):rgb(0xfffbe2);
        solid(0,.824,.009,inner,.88);
        solid(.824,0,-.009,inner,.54,20);
      }
      for(let i=0;i<count;i++){
        const t=tau*i/count;
        if(i%3===0){
          const q=1.19;
          tri(at(t-.062,.992,.044),at(t,q,.044),at(t,.927,.044),high,.95);
          tri(at(t,.927,.044),at(t,q,.044),at(t+.062,.992,.044),emphasis,.73);
        }else{
          quad(at(t-.018,.984,.043),at(t-.018,1.063,.043),at(t+.018,1.063,.043),at(t+.018,.984,.043),emphasis,.68);
        }
      }
    }
    function arch(x,z,r,h,col){
      const a=(t,k,f)=>[x+cos(t)*k,h+sin(t)*k,z+f];
      for(let j=0;j<10;j++){
        const u=j*Math.PI/10,v=u+Math.PI/10;
        const front=j%2?stone:col;
        quad(a(u,r,.09),a(u,r+.134,.09),a(v,r+.134,.09),a(v,r,.09),front,.07);
        quad(a(u,r,-.09),a(v,r,-.09),a(v,r+.134,-.09),a(u,r+.134,-.09),stone);
        quad(a(u,r+.134,-.09),a(v,r+.134,-.09),a(v,r+.134,.09),a(u,r+.134,.09),slab);
        quad(a(u,r,.09),a(v,r,.09),a(v,r,-.09),a(u,r,-.09),deep);
      }
      for(const sign of [-1,1])box(x+sign*(r+.067),z,0,.135,.18,h,col);
    }
    function scene(){
      switch(kind){
        case 'origin':
          column(-1.175,-1.17,.49,.205,true);
          column(1.175,-1.17,.79,.225,true);
          for (const f of [-1,1]){
            box(.833*f,-1.26,.01,.252,.25,.11,stone,0,slab,.82);
            shard(.91*f,-1.24,.24,.082,glow,.016,.12);
            shard(.774*f,-1.27,.15,.06,gold,-.026,.12);
          }
          break;
        case 0: // The Watchfire
          drum(1,-1.26,.01,.247,.172,.71,slab,8);
          drum(1,-1.26,.69,.2,.26,.11,gold,8,.35);
          drum(1,-1.26,.8,.159,.158,.317,pearl,8,.85);
          drum(1,-1.26,1.117,.25,.016,.226,deep);
          diamond(1,-1.26,1.365,.04,.086,gold,.47);
          for(const f of [-1,1])box(1+f*.117,-1.139,.8,.033,.041,.32,deep);
          shard(-1.18,-1.28,.366,.127);
          break;
        case 1: // Echoing Depths
          arch(.51,-1.295,.37,.432,slab);
          for(let i=0;i<4;i++)shard(-1.22+.18*i,-1.28,.193+.36*random(),.117,glow,.06);
          for(let i=-1;i<2;i++)diamond(.51+.19*i,-1.29,.454-.09*Math.abs(i),.055,.145,pearl,.76);
          break;
        case 2: // Dawn’s Passage
          roundel(.42,-1.33,.534,.38,'sun');
          for (const f of [-1,1]){
            shard(.4+f*.662,-1.271,.74,.19,stone,f*.09);
            shard(.4+f*.782,-1.271,.43,.126,glow,f*.112);
          }
          break;
        case 3: // Mercy's Well
          for(let i=0;i<4;i++)drum(.71,-1.279,.01+i*.097,.249+(i%2)*.024,.249+(i%2)*.024,.097,i%2?slab:stone);
          drum(.71,-1.279,.399,.219,.219,.012,glow,10,.87);
          for (const f of [-1,1])box(.71+f*.265,-1.256,.398,.062,.065,.47,deep);
          box(.71,-1.256,.865,.78,.147,.075,gold,.21,slab);
          diamond(.71,-1.256,.623,.066,.126,pearl,.84);
          column(-1.19,-1.237,.314);
          break;
        case 4: // Hallowed Grove
          for(const [x,h] of [[-1.1,.87],[.63,.9],[1.12,1.33]]){
            drum(x,-1.255,.01,.069,.037,h*.72,stone,5);
            for(let k=0;k<3;k++)drum(x,-1.255,h*(.18+.21*k),.247-k*.043,0,h*.431,[root,leaf,bud][k],6);
          }
          break;
        case 5: // The Old Fortress
          box(.345,-1.26,.01,1.92,.24,.449,stone,0,edge);
          box(.345,-1.26,.459,1.946,.267,.077,slab);
          for(let k=0;k<6;k++)box(-.475+k*.324,-1.26,.536,.17,.244,.156,slab);
          column(.94,-1.18,.862,.267,true);
          column(-1.2,-1.29,.427);
          break;
        case 6: // Sparrow’s Rest
          for(let i=0;i<6;i++){
            const x=-1.17+.45*i, h=.2+.06*i+.28*random();
            drum(x,-1.26,0,.22,.173,h,stone,5,0,edge);
            if(i%2)diamond(x,-1.26,h+.18,.089,.099,glow,.64);
          }
          break;
        case 7: // The Weeping Willow
          tree(.91,-1.26,1.32,true);
          column(-1.145,-1.21,.37,.145,true);
          break;
        case 8: // The Waystone
          arch(.562,-1.21,.364,.594,edge);
          for(const f of [-1,1])column(.562+f*.544,-1.22,.75,.173);
          diamond(.562,-1.213,.505,.115,.248,pearl,.73);
          break;
        case 9: // Stargazer’s Point
          drum(.833,-1.27,.01,.263,.16,.36,stone);
          drum(.833,-1.27,.37,.198,.24,.052,gold,8,.31);
          roundel(.833,-1.27,.893,.478,'armillary');
          column(-1.11,-1.29,.53);
          break;
        case 10: // Cloud’s Edge
          for(let i=0;i<9;i++) {
            const x=-1.209+.3*i;
            const color=i%2?rgb(0x72d4ee):rgb(0xb3f0f4);
            shard(x,-1.23+random()*.089,.18+random()*.78,.124,color,.137);
          }
          break;
        case 11: // Narrow Crossing
          for(let j=0;j<3;j++){
            const x=-1.02+j*1.01;
            const h=.35+random()*.52;
            box(x,-1.24,.01,.31,.293,h,stone);
            box(x,-1.24,h+.011,.265,.263,.064,glow,.91);
            box(x+.065,-1.24,h+.074,.306,.27,.226,deep,.09,gold,.81);
          }
          break;
        case 12: // Veiled Valley
          tree(.847,-1.206,1.067,false,true);
          for(let k=0;k<3;k++)shard(-1.19+.199*k,-1.216,.193+random()*.211,.109,bud,.037);
          break;
        case 13: // The Oathstone
          for(const x of [.11,1.11]){
            box(x,-1.25,0,.113,.127,1.112,rgb(0xa54a37));
            box(x,-1.25,.01,.178,.184,.189,deep);
          }
          box(.61,-1.25,.763,1.329,.163,.083,rgb(0xbe593b));
          box(.61,-1.25,.793,.153,.171,.248,gold,.27);
          box(.61,-1.25,1.019,1.61,.234,.116,deep,.09,gold,1.068);
          for(let i=0;i<3;i++)diamond(.34+.27*i,-1.25,.643,.042,.1,pearl,.38);
          break;
        case 14: // Twilight Terrace
          column(-.71,-1.26,.88,.165);
          column(1.209,-1.26,.88,.165);
          roundel(.254,-1.26,.743,.515,'eclipse');
          break;
        case 15: // Abandoned Monastery
          for (const x of [-.208,.27,.742,1.22])column(x,-1.266,.87,.174);
          box(.506,-1.266,.927,1.79,.302,.107,edge,.1);
          box(.506,-1.266,1.034,1.87,.346,.255,stone,.03,gold,.057);
          break;
        case 'summit':
          for(const x of [-1.136,1.136]){
            column(x,-1.226,.95,.225,true);
            column(x*.675,-1.226,.534,.186);
            diamond(x*.675,-1.226,.806,.123,.183,pearl,.65);
          }
          break;
        case 'precipice':
          for(const f of [-1,1]){
            shard(f*1.121,-1.268,1.246,.198,stone,f*.1);
            shard(f*.81,-1.178,.788,.163,glow,-.112*f);
            diamond(f*.66,-1.28,.8,.097,.177,pearl,.62);
          }
          break;
      }
    }
    stonework();
    compass();
    greenery();
    scene();
    return new Float32Array(out);
  };
})();
