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

  const brazier=Object.freeze({x:-.84,z:-.96,lip:1.40});
  const sighting={
    x:-.833,y:.893,z:-1.087,
    points:[[-.49,-.126],[-.34,.094],[0,0],[.203,.322],[.308,-.099],[.658,-.233]],
    lines:[[0,1],[1,2],[2,3],[2,4],[4,5]],
  };
  const originRadius=1.50; // Half-width of the original square stonework.
  function square(r,y,b=.115) {
    const a=r-b;
    return [[r,y,-a],[r,y,a],[a,y,r],[-a,y,r],[-r,y,a],[-r,y,-a],[-a,y,-r],[a,y,-r]];
  }
  // Local landmarks shared by the static mesh and the animated details.
  const willowCrown=[[-1.33,1.17,-1.18,.332],[-.39,1.29,-1.23,.405],
    [-1.11,1.55,-1.25,.435],[-.697,1.587,-1.18,.389],[-.903,1.76,-1.198,.353]];
  const spring={x:1.113,z:-.729,lip:.496};
  const twilight={x:0,z:-1.302,y:.911,r:.528};
  const oathCandles=[[-1.235,.352,-.136],[.317,.352,-.941]];
  const groveLights=[];
  // The small loose crystals share the stone's construction seed, but can
  // move behind the cached terrain without rasterizing the deck again.
  const looseCrystals=new WeakMap(),sparrows=new WeakMap(),flags=new WeakMap();
  const ridges=new WeakMap();
  window.CelestialIsland = function(kind, side) {
    const id = Number.isInteger(kind) ? kind : 16 + ['origin','summit','precipice','unknown','marker'].indexOf(kind);
    const direction = kind === 'origin' ? 0 : typeof side === 'number' ? Math.sign(side) :
      (id < 8 || kind === 'precipice' ? -1 : 1);
    const [night,deep,stone,slab,edge,gold,glow,pearl,root,leaf,bud] = palettes[direction+1];
    let seed = 31793 + id*911 + direction*61;
    const random = () => (seed = Math.imul(seed,1664525)+1013904223 >>> 0)/4294967296;
    const out=[],crystals=[];
    let sparrow,flagRig,crests;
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
      // Keep the original seven anchors and the seed for the scenery above.
      for(let j=0;j<7;j++){
        const t=tau*(j+random()*.25)/7;
        crystals.push({x:cos(t)*1.27,z:sin(t)*1.27,y:-1.02-random()*.26,
          r:.049+random()*.041,h:.091+random()*.077});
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

    function inlay(x,y,X,Y,z,w,col,lit){
      const a=Math.atan2(Y-y,X-x),u=-sin(a)*w,v=cos(a)*w;
      quad([x-u,y-v,z],[X-u,Y-v,z],[X+u,Y+v,z],[x+u,y+v,z],col,lit);
    }
    // Both thresholds share a level landing at local y=0.
    function courses(profile){
      let lower;
      for(const [r,y,tone,light=0] of profile){
        const upper=circle(0,0,y,r,40);
        if(lower)sides(lower,upper,tone,light);
        else lid(upper,night,0,true);
        lower=upper;
      }
      lid(lower,profile[profile.length-1][2]);
    }
    const polar=(a,r,y)=>[r*cos(a),y,r*sin(a)];
    function setting(r,y,count,bright){
      for(let i=0;i<count;i++){
        const a=tau*(i+.5)/count, reach=.074/r;
        const p=polar(a-reach,r,y),q=polar(a+reach,r,y);
        const tip=polar(a,r+.031,y),hi=polar(a,r,y+.061),lo=polar(a,r,y-.061);
        tri(p,hi,tip,bright,.67);tri(tip,hi,q,edge,.47);
        tri(p,tip,lo,glow,.54);tri(lo,tip,q,stone,.4);
      }
    }
    function crag(r,y,point,facets){
      // Fractured underside. No rim above the deck even on a low camera.
      const rim=circle(0,0,y,r,facets);
      const shelf=rim.map(([x,,z],i)=>{
        const k=.72+random()*.24;
        return [x*k,y-(.28+.35*random())*(i%3===0?1.29:1),z*k];
      });
      for(let i=0;i<facets;i++){
        const j=(i+1)%facets;
        const mid=lerp(rim[i],shelf[j],.54);
        mid[0]*=1.1;mid[2]*=1.1;
        const tone=lerp(night,stone,.14+.62*random());
        tri(shelf[i],rim[i],mid,tone);
        tri(mid,rim[i],rim[j],shade(tone,1.38));
        tri(shelf[j],mid,rim[j],shade(tone,.7));
        tri(shelf[i],mid,shelf[j],shade(tone,.86));
        tri(shelf[i],shelf[j],[.03,point,-.08],shade(tone,.63));
      }
    }
    // A sunburst on the heights, and a dark moon cradled by a crescent
    // at the brink. Both have the same twelve bearings as the sky above.
    function orrery(dawn){
      const ink=rgb(dawn?0x512a25:0x12112c), metal=rgb(dawn?0xeaaa52:0x9681db);
      const bright=rgb(dawn?0xffebae:0xd9caff);
      const radius=dawn?1.48:1.86;
      lid(circle(0,0,.002,radius,48),ink);
      trim(radius,radius-.043,.004,metal,.44,48);
      trim(radius-.099,radius-.119,.004,edge,.39,48);
      trim(1.176,1.102,.004,metal,.26,48);
      trim(1.126,1.103,.005,bright,.55,48);
      trim(1.074,.92,.005,stone,.08,48);
      for(let i=0;i<48;i++){
        const a=tau*i/48,k=i%4===0;
        const p=(d,r)=>polar(a+d,r,.009);
        quad(p(-.019,1.065),p(-.019,k?.92:.99),p(.019,k?.92:.99),p(.019,1.065),k?pearl:edge,.45);
        if(i%2)continue;
        const point=p(0,radius-.13), left=p(-.072,1.23),right=p(.072,1.23);
        tri(left,right,point,k?bright:slab,k?.55:.07);
        if(dawn){
          const high=p(0,k?1.03:.76);
          tri(high,p(-.125,.41),p(0,.31),k?metal:stone,.32);
          tri(high,p(0,.31),p(.125,.41),k?bright:gold,.46);
        }else{
          const top=p(0,k?1.02:.83),base=p(0,k?.74:.7);
          tri(top,p(-.064,.86),base,glow,.46);
          tri(top,base,p(.064,.86),bright,.57);
        }
      }
      if(dawn){
        lid(circle(0,0,.012,.348,32),bright,.9);
        trim(.397,.37,.013,glow,.7);
      }else{
        // A slim crescent with a hand-cut star hanging in its hollow.
        const outer=circle(0,0,.013,.684,40);
        const inner=circle(.165,-.132,.013,.464,40);
        sides(outer,inner,bright,.61);
        for(let i=0;i<8;i++){
          const a=tau*i/8;
          const ray=(d,r)=>[.165+cos(a+d)*r,.016,-.132+sin(a+d)*r];
          tri(ray(0,i%2?.195:.384),ray(-.55,.095),ray(.55,.095),pearl,.74);
        }
        lid(circle(.165,-.132,.017,.096,8),glow,.76);
      }
    }
    // Off-center ridges, broken shoulders and a second run of facets at
    // each tip. Reverse the winding for hanging rock so its faces stay lit.
    function peak(x,z,base,rise,width,depth,lean,cap,drift=.024){
      const down=rise<0;
      const point=[x+lean,base+rise,z+drift];
      const foot=circle(x,z,base,width,7,.24,depth);
      const shoulder=foot.map((p,i)=>{
        const k=.26+random()*.33;
        const a=lerp(p,point,k);
        a[0]+=width*.112*(i%2?1:-1);
        return a;
      });
      const snow=shoulder.map((p,i)=>lerp(p,point,.23+random()*.49-.17*(i%3===0)));
      // Keep the actual sunward facet of each high peak. The projected
      // glint can then follow the same ridge at any tilt and island scale.
      if(kind==='summit' && point[1]>.7)(crests??=[]).push([snow[2],point,snow[1]]);
      const face=(a,b,c,tone,lit=0)=>down?tri(a,c,b,tone,lit):tri(a,b,c,tone,lit);
      for(let i=0;i<7;i++){
        const j=(i+1)%7;
        const baseColor=lerp(night,stone,.24+random()*.75);
        const ridge=lerp(baseColor,slab,i%2?.56:.18);
        face(foot[i],shoulder[i],foot[j],baseColor);
        face(foot[j],shoulder[i],shoulder[j],i%2?ridge:shade(baseColor,.74));
        face(shoulder[i],snow[i],shoulder[j],i%2?ridge:baseColor);
        face(shoulder[j],snow[i],snow[j],lerp(ridge,cap,i%3?.21:.46),.09);
        face(snow[i],point,snow[j],lerp(ridge,cap,(i%2?.22:.6)+.34*random()),down?.4:.26);
      }
      lid(foot,night,0,!down);
    }
    function summit(){
      crag(1.99,-.67,-1.37,32);
      for(let i=0;i<8;i++){
        const a=tau*(i+.32)/8;
        crystals.push({x:1.72*cos(a),z:1.72*sin(a),y:-1.48-.11*cos(3*a),r:.069,h:.132});
      }
      courses([[1.93,-.78,deep],[2.09,-.65,stone],[2.1,-.609,gold,.36],
        [2.1,-.54,deep],[2.055,-.505,edge,.15],[1.896,-.505,slab],
        [1.896,-.396,stone],[1.92,-.362,gold,.43],[1.916,-.313,slab],
        [1.76,-.313,edge],[1.76,-.245,stone],[1.8,-.205,gold,.46],
        [1.74,-.178,slab],[1.61,-.178,edge],[1.61,-.057,deep],
        [1.633,-.042,gold,.42],[1.578,0,edge,.1]]);
      setting(1.616,-.116,24,gold);
      orrery(true);
      // A saddle between two sunlit ridges frames the party and its Guide.
      for(const [x,z,h,w,lean] of [
        [-1.64,-.67,.46,.35,.04],[-1.33,-1.08,.91,.53,-.19],
        [-.93,-1.46,1.88,.86,.08],[-.54,-1.55,1.39,.56,.16],
        [.06,-1.73,.51,.53,.07],[.48,-1.58,.79,.5,-.15],
        [.91,-1.41,1.41,.69,.21],[1.42,-1.05,.75,.48,.11],[1.62,-.63,.41,.38,.08]
      ])peak(x,z,-.46,h+.46,w,.459,lean,pearl);
      for(const f of [-1,1]){
        for(const [x,z,h,r] of [[1.69,-.34,.67,.118],[1.83,-.18,.41,.088],[1.555,-.45,.39,.09]])
          shard(f*x,z,h,r,gold,f*.06,-.278);
      }
    }
    function precipice(){
      // The ledges converge underneath instead of climbing up to the disk.
      courses([[1.59,-.76,deep],[1.75,-.66,stone],[1.78,-.56,slab],
        [1.87,-.54,deep],[1.9,-.48,glow,.46],[1.9,-.394,stone],
        [2.02,-.36,deep],[2.07,-.314,slab],[2.024,-.255,glow,.35],
        [2.024,-.108,night],[2.078,-.075,edge,.43],[2.082,-.035,stone],
        [2.035,0,slab,.03]]);
      setting(2.033,-.182,32,pearl);
      orrery(false);
      peak(0,0,-.42,-2.26,1.59,1.54,-.12,edge,.39);
      for(let i=0;i<14;i++){
        const a=tau*i/14,r=1.32;
        const drop=.59+.42*random()+.35*(i%2);
        peak(r*cos(a),r*sin(a),-.39,-drop,.57,.56,-cos(a)*.34,i%3?slab:glow,-sin(a)*.24);
        if(i%2)crystals.push({x:1.76*cos(a),z:1.76*sin(a),y:-.53-drop,r:.058,h:.124});
      }
      for(const f of [-1,1]){
        for(const [x,z,h,w] of [[1.68,-.44,.22,.17],[1.48,-.94,.54,.2],[1.21,-1.28,.31,.16],[.99,-1.49,.16,.12]])
          peak(f*x,z,-.04,h,w,.18,f*.048,slab);
      }
    }

    // The four vignettes live along the far rim. Keep the compass, Guide
    // and all four standing positions free, including after an Architect swap.
    function willow(){
      const bark=rgb(0x503e61),heart=rgb(0x96728e);
      const bough=rgb(0x264362),fern=rgb(0x487680),mint=rgb(0x95eccc),iris=rgb(0xc5adfc);
      const trunk=(knots)=>{
        let ring;
        for(const [x,y,z,r] of knots){
          const next=circle(x,z,y,r,7,.35,r*.81);
          if(ring)sides(ring,next,bark,.05,.48);
          ring=next;
        }
        lid(ring,heart);
      };
      // Bent roots grow back up into a split trunk.
      const heel=[-.92,.16,-1.14,.17];
      for(const [x,z] of [[-1.37,-.69],[-.35,-1.31],[-1.33,-1.39],[-.55,-.97]])
        trunk([[x,.012,z,.067],[(x-.92)*.5,.092,(z-1.14)*.5,.092],heel]);
      trunk([[-.94,.012,-1.15,.236],heel,[-.79,.59,-1.14,.124],[-.92,.92,-1.18,.102],
        [-.79,1.27,-1.19,.067],[-.89,1.55,-1.2,.019]]);
      for(const [index,[x,y,z,r]] of willowCrown.entries()){
        trunk([[-.841,.69+index*.07,-1.157,.088],[(x-.88)*.5,y-.188,z,.057],[x,y,z,.025]]);
        // Leaves are built in low, scalloped tiers, with a cool silver edge.
        for(let j=0;j<3;j++){
          const u=x+(j-1)*r*.37,v=z+(j===1?.065:-.06),h=y+(j===1?.03:-.049);
          const low=circle(u,v,h-.1,r*.49,7,.31,r*.34);
          const wide=circle(u,v,h,r*.67,7,.31,r*.51);
          const top=circle(u,v,h+.134,r*.32,7,.31,r*.27);
          lid(low,bough,.04,true);
          sides(low,wide,j%2?fern:bough,.1,.63);sides(wide,top,lerp(fern,mint,.32),.16,.46);
          lid(top,j===1?mint:fern,.19);
        }
        for(let j=0;j<10;j++){
          const a=j*tau/10,u=x+r*.86*cos(a),v=z+r*.42*sin(a);
          const len=.33+random()*.38, tilt=.066*cos(a), shade=j%3===1?iris:mint;
          const start=circle(u,v,y,.05,4),bend=circle(u+tilt,v,y-len*.44,.039,4);
          const tip=circle(u+tilt*.45,v+.026,y-len,.007,4);
          sides(bend,start,j%3?fern:bough,.14,.43);
          sides(tip,bend,lerp(fern,shade,.25+random()*.72),.21,.32);
          if(j%3===0)diamond(u+tilt*.45,v+.026,y-len,.021,.044,shade,.56);
        }
      }
      // A run of low stones and soft moss along the roots.
      for(let j=0;j<10;j++){
        const a=j*.49,r=.096+.073*random();
        drum(-.94+.43*cos(a),-1.15+.239*sin(a),.033,r,r*.62,r*.74,j%2?stone:bough,6,.01,fern);
      }
      for(const [x,z] of [[-1.28,.89],[-1.28,1.24],[1.25,-1.21],[1.004,-1.33]]){
        for(let j=-1;j<=1;j++)shard(x+j*.075,z+.049*j,.13+(1-Math.abs(j))*.119,.049,j?fern:mint,j*.077);
      }
    }
    function mercy(){
      const {x,z,lip}=spring;
      const blue=rgb(0x19395c), tile=rgb(0x406b91), water=rgb(0x4bd5e2),foam=rgb(0xcaffff);
      // Offset stone courses around a recessed mirror. Cantilever the base
      // a little so the spring is visible past the arriving traveler.
      drum(x,z,-.258,.358,.548,.269,stone,12,.03,slab);
      drum(x,z,.01,.54,.5,.103,deep,12,.05,slab);
      drum(x,z,.111,.456,.432,.324,stone,12,.01,blue);
      for(let j=0;j<3;j++)for(let i=0;i<10;i++){
        const a=(i+(j%2)*.5)*tau/10, y=.119+j*.107;
        const pt=(u,v,r)=>[x+r*cos(a+u),v,z+r*sin(a+u)];
        const front=pt(-.293,y,.456),back=pt(.293,y,.456);
        quad(front,pt(-.293,y+.095,.456),pt(.293,y+.095,.456),back,(i+j)%3?slab:stone,.08);
      }
      drum(x,z,lip-.081,.498,.506,.06,deep,16,.03,edge);
      drum(x,z,lip-.025,.388,.388,.03,tile,24,.18,water);
      const canopy=out.length;
      for(const f of [-1,1]){
        const u=x+f*.421;
        box(u,z,.482,.106,.116,.787,stone,.17,slab);
        for(const h of [.54,1.068])box(u,z,h,.16,.16,.067,gold,.38,pearl);
        diamond(u,z+.079,.888,.043,.083,foam,.65);
      }
      // Swept, double-pitched canopy with carved eaves and a central finial.
      for(const f of [-1,1]){
        const roof=(u,v,y)=>[x+u,y,z+v*f];
        for(let i=-4;i<=4;i++){
          const hi=.006*i*i,u=i*.139;
          const a=roof(u-.068,.005,1.417+hi),b=roof(u+.068,.005,1.417+hi);
          const c=roof(u+.068,.349,1.146+hi),d=roof(u-.068,.349,1.146+hi);
          const tint=i%2?blue:tile;
          quad(a,b,c,d,tint,.13);quad(d,c,b,a,tint,.13);
          box(x+u,z+.34*f,1.098+hi,.139,.054,.054,edge,.27,gold);
        }
      }
      box(x,z,1.397,1.29,.074,.068,slab,.16,edge);
      for(const f of [-1,1])diamond(x+f*.603,z,1.515,.066,.15,water,.56);
      diamond(x,z,1.502,.084,.161,foam,.56);
      // Turn the open side toward the deck, including the face normals.
      const c=cos(.67),s=sin(.67);
      for(let i=canopy;i<out.length;i+=10){
        const X=out[i]-x,Z=out[i+2]-z,nx=out[i+3],nz=out[i+5];
        out[i]=x+c*X-s*Z;out[i+2]=z+s*X+c*Z;
        out[i+3]=c*nx-s*nz;out[i+5]=s*nx+c*nz;
      }
      // The same spring seeps from the front seam, below the compass.
      for(let i=-2;i<=2;i++){
        const u=.78+i*.123, len=i===0?.57:.28+random()*.161;
        sides(circle(u,1.49,-.228-len,.009,4),circle(u,1.478,-.207,.067,4),i%2?tile:water,.41);
        diamond(u,1.49,-.256-len,.028,.064,foam,.64);
      }
      for(let i=0;i<5;i++)shard(-1.221+.143*i,-1.292+.069*cos(i*2),.194+random()*.262,.104,i%2?tile:water,(i-2)*.062);
    }
    function terrace(){
      const plum=rgb(0x482e58), mauve=rgb(0x935075), rose=rgb(0xe28487),peach=rgb(0xffc28d);
      const pine=rgb(0x35455b), jade=rgb(0x4c817a);
      const {x,z,y,r}=twilight;
      // A half-set sun framed in a rose-metal dial. The lower half is night.
      const arc=(a,R,d=0)=>[x+cos(a)*R,y+sin(a)*R,z+d];
      const n=36;
      for(let i=0;i<n;i++){
        const a=tau*i/n,b=tau*(i+1)/n;
        const ring=(inset,outer,d,col,lit)=>quad(arc(a,inset,d),arc(a,outer,d),arc(b,outer,d),arc(b,inset,d),col,lit);
        ring(r*.894,r,.012,plum,.05);
        ring(r*.96,r,.019,gold,.53);
        ring(r*.873,r*.913,.019,peach,.68);
        quad(arc(a,r,-.073),arc(b,r,-.073),arc(b,r,.012),arc(a,r,.012),mauve,.28);
        tri([x,y,z],arc(a,r*.89),arc(b,r*.89),i<n/2?peach:plum,i<n/2?.78:.14);
        if(i<n/2){
          ring(.245,.455,.006,lerp(mauve,plum,sin((a+b)*.5)),.21);
          ring(.221,.245,.008,rose,.59);
          if(i%3===0)tri(arc(a-.041,r),arc(a,r+.106),arc(a+.041,r),gold,.66);
        }
      }
      for(let i=0;i<5;i++){
        const offset=.076*i;
        box(x+(i%2?.065:-.074),z+.046,y-offset,.92-.116*i,.057,.034,i?i%2?mauve:rose:peach,.45);
      }
      // Carved balusters and a flower-laden parapet on two sides.
      for(const side of [false,true]){
        const stoneBar=(u,h,w,d,height,col,lit=0)=>{
          if(side)box(1.344,u,h,d,w,height,col,lit);
          else box(u,-1.34,h,w,d,height,col,lit);
        };
        const start=-1.34,end=side?-.07:1.34,count=side?4:8;
        stoneBar((start+end)/2,0,end-start,.223,.107,stone);
        for(let i=0;i<=count;i++){
          const u=start+(end-start)*i/count;
          stoneBar(u,.106,.094,.103,.242,i%2?slab:mauve);
          stoneBar(u,.192,.136,.138,.054,edge,.16);
        }
        stoneBar((start+end)/2,.344,end-start,.193,.067,slab);
        stoneBar((start+end)/2,.412,end-start,.211,.037,gold,.37);
      }
      for(const [u,v] of [[-1.316,-1.335],[1.316,-1.335],[1.328,-.076]]){
        column(u,v,.474,.153);
        diamond(u,v,.612,.093,.16,peach,.56);
      }
      // Little blossoms run over the edges like a hanging garden.
      for(let i=0;i<9;i++){
        const a=i*tau/9, f=i<5?1:-1;
        const u=f*(1.116+.17*cos(a*3)),v=(i%3===0?-1:1)*(1.21+.14*sin(a*2));
        for(let j=0;j<4;j++){
          const q=u+.105*cos(j*1.67),p=v+.085*sin(j*1.67),h=.086+random()*.116;
          drum(q,p,.014,.128,.083,h,j%2?pine:jade,5,.04,jade);
          diamond(q,p,h+.053,.075,.064,[rose,peach,mauve][(i+j)%3],.26);
        }
      }
      for(const [u,length] of [[-.92,4],[-1.156,6],[.81,3],[1.07,5]]){
        for(let j=0;j<length;j++){
          diamond(u+.037*sin(2.5*j),1.54,.067-j*.117,.075,.111,j%2?pine:jade,.12);
          if(j%2===0)diamond(u-.032,1.597,.053-j*.117,.059,.078,j?rose:peach,.35);
        }
      }
    }
    function monastery(){
      const old=rgb(0x976c57),sand=rgb(0xddb077),sun=rgb(0xffe1a6),shade=rgb(0x574254);
      const x=-.615,z=-1.239, h=1.025, r=.467;
      // Leave daylight between the surviving voussoirs. The broken eastern
      // bay hangs open to the sky, with just a stump of its matching pillar.
      function bay(origin,first,last){
        for(let i=first;i<last;i++){
          const t=i* Math.PI/13+.012,u=(i+1)*Math.PI/13-.012;
          const a=(angle,k,f)=>[origin+cos(angle)*k,h+sin(angle)*k,z+f];
          const outer=i===6?r+.259:r+.17;
          const face=i===6?sun:[slab,sand,old][i%3];
          quad(a(t,r,.108),a(t,outer,.108),a(u,outer,.108),a(u,r,.108),face,.08);
          quad(a(t,r,-.108),a(u,r,-.108),a(u,outer,-.108),a(t,outer,-.108),old);
          quad(a(t,outer,-.108),a(u,outer,-.108),a(u,outer,.108),a(t,outer,.108),edge,.14);
          quad(a(t,r,.108),a(u,r,.108),a(u,r,-.108),a(t,r,-.108),shade);
          for(const k of [t,u]){
            const p=a(k,r,.108),q=a(k,r,-.108),w=a(k,outer,-.108),b=a(k,outer,.108);
            if(k===t)quad(p,q,w,b,old);else quad(b,w,q,p,old);
          }
        }
      }
      bay(x,0,13);bay(x+1.104,9,13);
      for(const X of [x-.552,x+.552,x+1.656]){
        const ruined=X>0;
        box(X,z,0,.392,.378,.143,old,.03,sand);
        box(X,z,.14,.307,.302,.093,edge);
        for(let j=0;j<(ruined?1:4);j++)
          drum(X,z,.227+j*.173,.139,.134,.169,j%2?stone:slab,8,.03,sand);
        if(ruined)shard(X,z,.177,.128,slab,-.078,.391);
        else {
          box(X,z,.914,.329,.29,.072,old,.02,gold);
          box(X,z,.986,.387,.322,.065,sand,.07,sun);
        }
      }
      // A tarnished, silent bell under the arch and a loose clapper below.
      box(x,z,1.23,.81,.114,.084,shade);
      drum(x,z,1.024,.033,.035,.222,sand,6,.16);
      for(const [y,a,b,d,col] of [[.599,.258,.263,.055,gold],[.654,.247,.166,.116,old],
        [.77,.166,.128,.211,sand],[.981,.13,.047,.077,old],[.931,.149,.147,.031,gold]]){
        drum(x,z,y,a,b,d,col,10,.08,col===old?sand:gold);
      }
      diamond(x,z,.567,.056,.087,old,.14);
      for(const f of [-1,1])box(x+f*.357,z,.015,.106,.33,.064,old);
      for(let j=0;j<8;j++){
        const a=.591+j*.101;
        box(a,-1.15+.242*sin(j*4),.017,.207,.17,.094+.117*random(),j%2?old:slab,.04,sand,.76);
      }
      for(let j=0;j<4;j++)box(1.245,-.728+j*.185,.012,.349,.186,.228-j*.051,old,.04,sand);
      for(const [u,v] of [[-1.268,.964],[1.22,1.057],[-1.284,-.78]]){
        drum(u,v,.006,.164,.146,.211,slab,8,.01,sand);
        drum(u,v,.216,.153,.149,.033,old,8,.07,sun);
      }
    }
    // A split geode. The strata lean back so the mouth stays visible from
    // above, narrowing to a small dark throat behind the amethyst teeth.
    function echoDepths(){
      const basalt=rgb(0x292840),iris=rgb(0x7664ad),ice=rgb(0x8eddda),voidInk=rgb(0x0d0c24);
      const count=18;
      const rays=seq(count,i=>{
        const a=tau*i/count;
        return [cos(a),sin(a),.88+.18*random()];
      });
      const rim=(r,d)=>rays.map(([c,s,v])=>{
        const u=r*v;
        return [-.81+u*.625*c,.54+u*.485*s,-1.08-u*.122*s+d];
      });
      const rear=rim(.95,-.272),walls=rim(1.06,-.083),crest=rim(.875,.058);
      const lip=rim(.74,.021),ring=rim(.55,-.075),inside=rim(.47,-.095),throat=rim(.265,-.193);
      sides(walls,rear,basalt,.02,.46);lid(rear,basalt);
      sides(crest,walls,stone,.06,.58);sides(lip,crest,iris,.16,.43);
      sides(ring,lip,deep,.06,.33);sides(inside,ring,slab,.38,.24);
      sides(throat,inside,basalt);lid(throat,voidInk,0,true);
      for(let i=0;i<count;i++){
        const j=(i+1)%count;
        const a=lip[i],b=lip[j],c=lerp(crest[i],crest[j],.48);
        const tip=lerp(lerp(a,b,.5),[-.81,.54,-1.08],.095+random()*.283);
        const tone=i%4===1?ice:i%3===0?edge:iris;
        tip[2]+=.038;
        tri(a,c,tip,tone,.28);tri(tip,c,b,shade(tone,.74),.16);tri(a,b,c,deep);
      }
      // Broken organ pipes repeat the silhouette along the opposite bank.
      for(const [x,z,r,h] of [[-1.26,-.916,.2,.53],[-.414,-1.208,.176,.336],
        [.63,-1.303,.14,.231],[.869,-1.254,.178,.49],[1.136,-1.23,.211,.735],[1.285,-.959,.14,.4]]){
        const a=circle(x,z,.008,r,6,.2),b=circle(x,z,h-.05,.88*r,6,.2),c=circle(x,z,h,.75*r,6,.2);
        sides(a,b,basalt,.01,.41);sides(b,c,iris,.2,.38);lid(c,slab,.15);
        shard(x,z,r*1.55,r*.52,ice,.03,h);
      }
      for(let i=0;i<5;i++)shard(-.965+.118*i,-.88,.106+.107*random(),.062,i%2?iris:ice,-.018);
    }

    // The wall survives in two heights. Scarred merlons, lit arrow slits
    // and a ragged banner distinguish the old guard tower from a palace.
    function oldFortress(){
      const slate=rgb(0x444360),ash=rgb(0x87819f),lantern=rgb(0xffce8e),wine=rgb(0xa64c6a);
      const tower=(x,h,ruined)=>{
        const z=-1.156;
        drum(x,z,.006,.328,.254,.196,slate,8,.02,ash);
        drum(x,z,.202,.256,.248,h-.202,stone,8,.02,ash);
        drum(x,z,h-.039,.245,.313,.076,slate,8,.02,ash);
        drum(x,z,h+.037,.316,.316,.068,ash,8,.03,deep);
        for(let j=0;j<8;j++){
          const a=tau*(j+.5)/8;
          if(ruined && j%3===0)continue;
          const broken=ruined || j===3;
          box(x+.245*cos(a),z+.245*sin(a),h+.105,.116,.122,broken?.061:.154,slab,.035,edge,.92);
          if(j%2!==0)continue;
          const face=(d,u,v)=>[x+d*cos(a)-u*sin(a),h+v,z+d*sin(a)+u*cos(a)];
          for(const [width,y,d,col] of [[.047,-.354,.237,night],[.019,-.328,.239,lantern]]){
            quad(face(d,-width,y),face(d,-width,-.132),face(d,width,-.132),face(d,width,y),col,col===night?0:.72);
          }
        }
      };
      for(let i=0;i<4;i++){
        const x=-.547+i*.365,h=[.434,.388,.476,.567][i];
        box(x,-1.309,.01,.362,.271,h,slate,.01,slab);
        box(x,-1.309,h+.01,.364,.293,.065,slab,.025,ash);
        box(x-.075,-1.309,h+.075,.151,.255,i===1?.053:.147,slab,.02,edge);
        for(let j=1;j<=2;j++)box(x,-1.171,.13*j,.36,.014,.019,stone);
      }
      tower(-1.076,.568,true);tower(1.051,1.096,false);
      for(let j=0;j<5;j++){
        const x=-1.29+j*.139;
        box(x,-.856+.084*cos(j*2),.012,.138,.127,.047+random()*.111,j%2?slate:stone,.02,ash,.88);
      }
      // Folded cloth with a pale embroidered hem. Model both sides.
      drum(1.051,-1.156,1.184,.025,.02,.646,deep,6,.06);
      diamond(1.051,-1.156,1.833,.041,.072,lantern,.32);
      const hem=[[1.051,1.771,-1.156],[.916,1.722,-1.099],[.783,1.746,-1.146],[.622,1.689,-1.166],[.42,1.681,-1.127]];
      flagRig={start:out.length,type:'banner',pole:hem[0][0],span:hem.at(-1)[0]-hem[0][0]};
      for(let j=0;j<4;j++){
        const a=hem[j],b=hem[j+1],c=[b[0],b[1]-(j===3?.074:.222),b[2]],d=[a[0],a[1]-.222,a[2]];
        quad(a,b,c,d,wine,.09);quad(d,c,b,a,wine,.09);
        const e=lerp(a,d,.116),f=lerp(b,c,.116);
        quad(a.map((v,k)=>k===2?v+.005:v),b.map((v,k)=>k===2?v+.005:v),
          [f[0],f[1],f[2]+.005],[e[0],e[1],e[2]+.005],lantern,.27);
      }
    }

    // A return marker cut from two halves of sandstone. Its compass is
    // keyed to the teal stone at Origin and the little cairn by the steps.
    function waystone(){
      const sand=rgb(0xcc9563),umber=rgb(0x684338),ink=rgb(0x1e4952);
      const jade=rgb(0x4fb9ac),mint=rgb(0xbcfae5);
      const x=0,z=-1.208;
      for(let i=0;i<3;i++)box(x,z,.012+i*.088,1.24-i*.115,.563-i*.053,.088,
        i===1?umber:sand,.04,i===1?gold:edge,.96);
      for(const f of [-1,1]){
        const outline=[[.063,.276],[.465,.276],[.4,.573],[.431,1.236],[.227,1.592],[.066,1.666],
          [.073,1.204],[.297,.875],[.065,.576]];
        // Build the sides segment-by-segment, leaving a diamond aperture
        // rather than filling the split with a flat face.
        const point=([u,y],d)=>[x+u*f,y,z+d];
        for(let i=0;i<outline.length;i++){
          const a=outline[i],b=outline[(i+1)%outline.length];
          const A=point(a,.145),B=point(b,.145),C=point(b,-.15),D=point(a,-.15);
          const color=i>=5?ink:umber;
          if(f===1)quad(A,D,C,B,color,.06);
          else quad(B,C,D,A,color,.06);
        }
        for(const [a,b,c] of [[0,1,2],[0,2,8],[8,2,7],[7,2,3],[7,3,6],[6,3,4],[6,4,5]]){
          const parts=[outline[a],outline[b],outline[c]];
          if(f<0)parts.reverse();
          tri(...parts.map(p=>point(p,.145)),b%2===0?sand:edge,.11);
          tri(...parts.reverse().map(p=>point(p,-.15)),stone,.02);
        }
        for(const [a,b] of [[5,6],[6,7],[7,8],[8,0]]){
          const [u,y]=outline[a],[v,Y]=outline[b],w=.021;
          const P=(a,b)=>[x+(a+w)*f,b,z+.152];
          const A=P(u,y),B=P(v,Y),C=P(v+.031,Y),D=P(u+.031,y);
          if(f===1)quad(A,B,C,D,mint,.7);else quad(D,C,B,A,mint,.7);
        }
      }
      // The suspended compass is open around the needle.
      const face=(a,r)=>[x+r*cos(a),.88+r*sin(a),z+.167];
      for(let i=0;i<16;i++){
        const a=tau*i/16,b=tau*(i+1)/16;
        quad(face(a,.153),face(a,.184),face(b,.184),face(b,.153),gold,.52);
      }
      diamond(x,z+.187,.88,.094,.298,jade,.54);
      diamond(x,z+.263,.88,.061,.087,mint,.81);
      for(let j=0;j<4;j++){
        const r=.276-j*.046;
        const cx=-1.106+sin(j*3.9)*.06;
        drum(cx,-1.178,.014+j*.125,r,r*.83,.123,j%2?umber:stone,7,.02,sand);
      }
      shard(-1.084,-1.178,.314,.078,jade,.012,.515);
    }
    function hallowedGrove(){
      groveLights.length=0;
      const bark=rgb(0xb89ebe),silver=rgb(0xf1d2d6),shadeLeaf=rgb(0x583f79);
      const bloom=rgb(0xc179ae),blush=rgb(0xffc9da),moon=rgb(0xffefce);
      // Pale flowering trees bend around a clearing. The three stands grow
      // to different heights so their crowns stay distinct in side views.
      function treeAt(x,z,h,lean){
        const fork=[x+lean*.32,.41*h,z];
        const trunk=circle(x,z,.017,h*.117,6);
        const mid=circle(x-lean*.18,z+.026,h*.205,h*.069,6);
        const joint=circle(fork[0],z,fork[1],h*.05,6);
        sides(trunk,mid,lerp(stone,bark,.48),.1,.4);
        sides(mid,joint,bark,.11,.45);
        for(const [dx,dy,dz,size] of [[-.168,.69,-.01,.227],[.175,.735,-.02,.23],[0,.86,-.032,.226],[.047,.618,.115,.16]]){
          const X=x+dx*h+lean,Y=dy*h,Z=z+dz*h,r=h*size;
          const elbow=circle(fork[0]+.71*(X-fork[0]),Z,h*(dy-.125),h*.032,4);
          sides(circle(fork[0],z,fork[1]-.026,h*.043,4),elbow,bark,.16,.41);
          sides(elbow,circle(X,Z,Y,h*.013,4),silver,.15);
          const a=circle(X,Z,Y-r*.37,r*.68,7,.17,r*.456);
          const b=circle(X,Z,Y,r,7,.17,r*.753);
          const c=circle(X+.04*lean,Z-.023,Y+r*.56,r*.51,7,.17,r*.393);
          lid(a,shadeLeaf,0,true);
          sides(a,b,lerp(shadeLeaf,bloom,dy-.34),.1,.65);
          sides(b,c,lerp(bloom,blush,.24),.19,.64);
          lid(c,blush,.22);
          if(dz<0 && dx){
            // Little pendant votives in the shade of each side branch.
            const u=X+Math.sign(dx)*.057,v=Z+.027,y=Y-h*(dx<0?.304:.234);
            drum(u,v,y,.009,.009,Y-y,silver,4,.22);
            diamond(u,v,y,.043,.046,bloom,.32);
            diamond(u,v,y-.062,.058,.082,moon,.86);
            groveLights.push([u,y-.062,v]);
          }
        }
      }
      treeAt(-.986,-1.137,1.67,.066);
      treeAt(1.021,-1.203,1.377,-.061);
      treeAt(-1.24,-.582,.86,.041);
      // A carpet of fallen blossom reaches just to the compass inlay.
      for(const sign of [-1,1]){
        for(let i=0;i<4;i++){
          const x=sign*(.599+.209*i),z=-1.235+i*.094,r=.105+.078*random();
          drum(x,z,.01,r,r*.61,.75*r,root,5,.03,leaf);
          diamond(x-.07,z+.047,r*.914,.057,.053,i%2?blush:bloom,.33);
        }
        for(let i=0;i<8;i++){
          const a=1.94+.83*random(),r=1.211+.19*random(),x=r*cos(a)*sign,z=-r*sin(a);
          lid(circle(x,z,.022,.035+random()*.037,4,a,.026),i%2?bloom:blush,.25);
        }
      }
    }
    function sparrowsRest(){
      const dusk=rgb(0x48446c),lilac=rgb(0xbba8db),moss=rgb(0x7392a6);
      const cedar=rgb(0x774b52),straw=rgb(0xd6996f),wheat=rgb(0xffd28e);
      // A little refuge between folded wings. The stone feathers sweep up
      // from a single curved ledge, framing the real bird and its nest.
      const center=.069;
      for(let i=-4;i<=4;i++){
        const x=center+i*.289,z=-1.177+.016*i*i;
        const h=.389+.014*i*i,r=.223+.014*Math.abs(i);
        const base=circle(x,z,.004,r,7,.2,r*.838);
        const shoulder=circle(x,z,h*.74,r*.78,7,.2,r*.74);
        const rim=circle(x,z,h,r,7,.2,r*.844);
        sides(base,shoulder,dusk,.03,.63);sides(shoulder,rim,stone,.08,.44);
        const shelf=circle(x,z,h+.057,r,7,.2,r*.844);
        sides(rim,shelf,slab,.13,.34);lid(shelf,moss,.11);
      }
      for(const s of [-1,1]){
        for(let i=0;i<5;i++){
          const k=i/4,f=s<0?1:.82;
          const end=1.318-.248*k;
          const y=.855+f*(.873-.837*k);
          const a=[center+.094*s,.302,-1.395+.334*k];
          const b=[center+s*end,y,-1.412+.481*k];
          const section=(u,w,d)=>{
            const m=lerp(a,b,u);
            m[0]+=s*.169*sin(u*Math.PI);
            m[1]-=.19*f*sin(u*Math.PI);
            return [[m[0]+w,m[1]-s*.59*w,m[2]],[m[0],m[1],m[2]+d],
              [m[0]-w,m[1]+s*.59*w,m[2]],[m[0],m[1],m[2]-d]];
          };
          const low=section(.19,.091,.061),mid=section(.719,.174,.101),tip=section(.931,.059,.044);
          const tint=lerp(edge,slab,.24+.14*i);
          sides(low,mid,lerp(slab,stone,.19*i),.12,.19);
          sides(mid,tip,tint,.26,.24);
          for(let j=0;j<4;j++)tri(tip[j],b,tip[(j+1)%4],pearl,.48);
        }
        for(const [u,h] of [[1.063,.26],[1.273,.319],[1.397,.174]])
          shard(center+s*u,-.89,h,.074,lilac,-s*.06,.487);
      }
      // The nest sits on a narrow moss-covered lip in front of the wing.
      const X=.578,Z=-1.042;
      drum(X,Z,.109,.254,.226,.36,dusk,8,.08,stone);
      drum(X,Z,.469,.226,.348,.102,slab,8,.08,edge);
      drum(X,Z,.571,.348,.352,.039,moss,8,.17);
      for(let i=0;i<3;i++){
        const y=.59+i*.057,r=.244+i*.042;
        const a=circle(X,Z,y,r,10,i*.29,r*.816);
        const b=circle(X,Z,y+.063,r+.053,10,i*.29,(r+.053)*.816);
        sides(a,b,i===1?cedar:straw,.13,.7);
        if(i===2){
          sides(b,circle(X,Z,y+.057,.277,10,i*.29,.229),wheat,.19,.48);
          lid(circle(X,Z,y+.036,r,10),cedar);
        }
      }
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        const pos=(t,y,r)=>[X+r*cos(t),y,Z+.816*r*sin(t)];
        const A=pos(a-.28,.652,.313),B=pos(a+.31,.755,.39),C=pos(a+.05,.725,.384);
        tri(A,B,C,wheat,.18);tri(C,B,A,straw,.13);
      }
      function down(rings,col,lit=.1){
        const loops=rings.map(([x,y,z,rx,rz])=>circle(x,z,y,rx,8,0,rz));
        lid(loops[0],col,lit,true);
        for(let j=1;j<loops.length;j++)sides(loops[j-1],loops[j],col,lit,.137);
        lid(loops.at(-1),col,lit);
      }
      // Keep the resting mesh complete. A rescue moves just the bird,
      // leaving the eggs, nest and stone feathers on the terrain layer.
      sparrow={start:out.length};
      const bib=rgb(0xffe4c1),cap=rgb(0xc57751),ink=rgb(0x352c44),wing=rgb(0x875259);
      // The breast curves up into a high cheek. Its head turns toward
      // the center of the board, showing the eye and beak in silhouette.
      down([[.587,.73,-1.052,.135,.112],[.583,.862,-1.059,.283,.184],[.543,1.003,-1.052,.237,.159],
        [.466,1.09,-1.034,.11,.112]],bib,.26);
      sparrow.wings=out.length;
      for(const s of [-1,1]){
        const W=(x,y,z)=>[x,y,-1.058+s*z];
        const shoulder=W(.594,1.033,.149),chest=W(.505,.904,.182),base=W(.684,.828,.164);
        const tip=W(.892,.883,.093),back=W(.767,.997,.133),ridge=W(.677,.94,.213);
        const cover=[shoulder,chest,base,tip,back];
        if(s<0)cover.reverse();
        for(let i=0;i<5;i++)tri(cover[i],cover[(i+1)%5],ridge,[wing,cedar,ink,wing,cap][i],.16);
        const l=W(.641,.895,.207),m=W(.73,.981,.194),n=W(.698,.896,.232);
        tri(l,n,m,wheat,.19);tri(m,n,l,wheat,.19);
      }
      sparrow.tail=out.length;
      for(let i=0;i<2;i++){
        const z=-1.076-.098*i;
        const a=[.713,.949,z],b=[.739,.88,z+.092],c=[1.109-i*.062,1.047,z-.048],d=[1.121-i*.062,1.085,z-.136];
        quad(a,b,c,d,wing,.11);quad(d,c,b,a,ink,.1);
        quad(lerp(a,d,.81),lerp(b,c,.81),c,d,straw,.28);
      }
      sparrow.head=out.length;
      down([[.42,.955,-.999,.093,.08],[.396,1.075,-.997,.181,.164],[.396,1.16,-.993,.173,.158]],bib,.24);
      down([[.389,1.133,-.992,.189,.177],[.396,1.245,-.994,.143,.135],[.406,1.283,-1.003,.069,.067]],cap,.17);
      for(const s of [-1,1]){
        const z=-.994+s*.148;
        diamond(.338,z,1.126,.056,.055,ink,.04);
        diamond(.322,z+s*.039,1.137,.015,.017,pearl,.78);
      }
      sparrow.beak=out.length;
      const beak=[[.263,1.139,-1.002],[.263,1.069,-1.068],[.263,1.038,-.983],[.263,1.071,-.904]];
      for(let i=0;i<4;i++)tri(beak[i],beak[(i+1)%4],[.091,1.079,-.952],i===0||i===3?wheat:straw,.27);
      sparrow.end=out.length;
      for(const x of [.382,.51]){
        const z=x<.456?-.928:-.869;
        down([[x,.739,z,.043,.039],[x,.787,z,.061,.059],[x,.854,z,.029,.032]],rgb(0xb2e0e7),.31);
      }
    }
    function dawnPassage(){
      const x=.522,z=-1.336,y=.757,r=.373;
      const peach=rgb(0xffab71),sun=rgb(0xffedac),copper=rgb(0xb95f68),lilac=rgb(0x977eb8);
      // Climb the sunlit steps through a cleft in the dark basalt.
      for(let j=0;j<5;j++){
        const v=-.943-.111*j,w=1.07-.095*j,h=.094*(j+1);
        box(x,v,.01,w,.12,h,j%2?deep:stone,0,lerp(lilac,peach,j*.2));
        box(x,v+.063,h-.022,w-.025,.016,.028,peach,.67);
        box(x,v+.066,.024,.082,.017,h-.04,sun,.62);
      }
      for(const [u,v,h,w,lean] of [
        [-1.236,-1.01,.686,.193,.05],[-.974,-1.275,1.016,.278,-.062],
        [-.626,-1.205,.621,.219,-.071],[-.24,-1.235,1.544,.296,.136],
        [-.1,-.993,.83,.152,.09],[1.223,-1.22,1.32,.264,-.108],
        [1.317,-.868,.712,.146,-.027]
      ]){
        const f=Math.sign(x-u);
        const ring=(t,k)=>circle(u+lean*t,v,.012+t*h,w*k,6,0,.78*w*k);
        const a=ring(0,1),b=ring(.61,.813),c=ring(.654,.787),d=ring(.81,.675);
        sides(b,c,peach,.35);sides(c,d,lilac,.1,.32);
        for(let i=0;i<6;i++){
          const j=(i+1)%6;
          const facing=f*(d[i][0]+d[j][0]-2*(u+lean*.81))>0;
          tri(d[i],[u+lean,.012+h,v+.039],d[j],facing?peach:edge,facing?.51:.19);
          quad(a[i],b[i],b[j],a[j],facing?lerp(deep,copper,.62):shade(deep,.87+random()*.26),.05);
        }
      }
      // A rising half sun. Horizontal courses warm from red at the
      // horizon to molten orange at the crown, with a bright curved rim.
      const ember=rgb(0xff3520),orange=rgb(0xff931e),rim=rgb(0xffb843);
      const chord=a=>[-1,1].map(s=>[x+s*r*cos(a),y+r*sin(a),z+.038]);
      for(let i=0;i<10;i++){
        const [a,b]=chord(i*tau/40),[d,c]=chord((i+1)*tau/40);
        const hue=lerp(ember,orange,(a[1]-y)/r);
        quad(a,b,c,d,hue,.94);
        for(const [p,q] of [[b,c],[d,a]]){
          const edge=([u,v])=>[x+(u-x)*1.053,y+(v-y)*1.053,z-.024];
          quad(p,edge(p),edge(q),q,rim,.81);
          tri([x,y,z-.024],edge(q),edge(p),copper,.36);
        }
      }
      box(x,z,y-.032,.86,.096,.032,ember,.88,rim);
      // Only the exposed arc casts rays through the cleft.
      const point=(a,R,d)=>[x+R*cos(a),y+R*sin(a),z+d];
      for(let i=1;i<10;i++){
        const a=tau*i/20,left=point(a-.092,.425,0),right=point(a+.092,.425,0);
        const tip=point(a,i===5?.697:i%2?.593:.506,0),mid=point(a,.454,.043);
        tri(left,tip,mid,rim,.82);tri(mid,tip,right,orange,.84);tri(left,mid,right,ember,.72);
        tri(right,tip,left,copper,.54);
      }
      for(const f of [-1,1]){
        shard(f*1.31,-.546,.386,.098,peach,.024*f);
        shard(f*1.24,-.417,.234,.083,lilac,-.027*f);
      }
    }
    function cloudsEdge(){
      const clay=rgb(0xa4543b),flag=rgb(0xee7853),sky=rgb(0x7ba0bc);
      const ivory=rgb(0xfff7dc),ice=rgb(0xc3e5e5);
      // A fractured overhang projects beyond the last supporting column.
      for(const [x,h,w] of [[-.924,.81,.276],[-.58,.686,.255],[-.255,.452,.227],[.028,.298,.152]]){
        const a=circle(x,-1.218,0,w,6),b=circle(x+.073,-1.215,h*.53,w*.69,6);
        const c=circle(x-.024,-1.218,h,w*.97,6);
        sides(a,b,deep,0,.31);sides(b,c,stone,0,.43);lid(c,edge,.08);
      }
      for(let j=0;j<5;j++){
        const h=.328+j*.119,x=-j*.303;
        box(x,-1.218,h-.124,.302,.527,.126,stone,.01,slab,1.12);
        box(x,-1.218,h,.349,.539,.073,j===4?gold:slab,.1,edge);
      }
      // A pennant bends in two planes above the cliff in the prevailing wind.
      drum(-1.075,-1.321,.864,.047,.027,.894,deep,6);
      diamond(-1.075,-1.321,1.764,.068,.119,gold,.65);
      // Soft, scalloped clouds pass beneath the overhang and spill over
      // the outer rim. Cool underbellies give way to warm sunlit tops.
      for(const [x,z,y,w,h] of [
        [-1.263,-1.209,.259,.308,.216],[-1.327,-.858,.191,.193,.144],
        [-1.335,-.585,.124,.141,.118],[-.959,-1.048,.233,.196,.161],
        [.268,-1.258,.219,.283,.213],[.546,-1.288,.318,.303,.271],
        [.836,-1.251,.444,.337,.351],[1.194,-1.133,.32,.315,.252],
        [.817,-1.023,.245,.267,.143],[1.322,-.826,.257,.219,.181],
        [1.349,-.559,.111,.156,.128],[1.439,-.248,.023,.135,.095]
      ]){
        const layer=(k,q)=>circle(x,z,y+k*h,w*q,7,.09,w*q*.74);
        const a=layer(-.76,.63),b=layer(-.11,1),c=layer(.622,.79),d=layer(1,.321);
        lid(a,sky,.1,true);sides(a,b,sky,.14,.16);
        sides(b,c,ice,.25,.12);sides(c,d,ivory,.39);lid(d,ivory,.51);
      }
      flagRig={start:out.length,type:'pennant',pole:-1.075,span:.906};
      const fold=(i,k)=>{
        const u=i/6;
        return [flagRig.pole+u*flagRig.span,1.653+.065*sin(u*tau-.42)-k*.315*(1-.79*u),-1.306+.094*sin(1.4*u*tau)];
      };
      for(let i=0;i<6;i++)for(const [lo,hi,col] of [[0,.7,flag],[.7,.85,ivory],[.85,1,clay]]){
        const a=fold(i,lo),b=fold(i,hi),c=fold(i+1,hi),d=fold(i+1,lo);
        quad(a,b,c,d,col,.2);quad(d,c,b,a,shade(col,.83),.16);
      }
    }
    function veiledValley(){
      const fern=rgb(0x3a7571),jade=rgb(0x72a870),lichen=rgb(0xc2ce79);
      const rock=rgb(0x59575a),water=rgb(0x68cbd8),foam=rgb(0xc8fff5);
      // Afternoon light on the skyline. Keep the lower gorge in shadow
      // and the moss shelves green so the waterfall reads between them.
      for(const [x,z,w,h,lean] of [
        [-1.195,-1.201,.308,1.022,-.03],[-.855,-1.278,.354,1.508,-.042],
        [-.453,-1.249,.302,1.148,.028],[-.155,-1.224,.244,.817,-.039],
        [.211,-1.322,.296,.651,0],[.594,-1.279,.294,.936,.077],
        [1.037,-1.244,.402,1.344,-.066],[1.28,-.918,.243,.813,.011],
        [-1.159,-.863,.263,.601,.028]
      ]){
        const ring=(t,r)=>circle(x+lean*t,z,.008+h*t,w*r,6,.235,.625*w*r);
        const a=ring(0,1.21),b=ring(.37,.873),c=ring(.48,1.017);
        const d=ring(.52,.889),e=ring(.91,.689),f=ring(1,.557);
        const ridge=ring(.755,.756).map(([u,y,v],i)=>[u,y+h*.109*sin(3.86*i+8*x),v]);
        sides(a,b,lerp(rock,stone,.53),.01,.42);
        sides(b,c,lerp(fern,slab,.4),.03,.22);sides(c,d,lerp(lichen,gold,.34),.11,.18);
        // A jagged border between russet cliffs and pale sunlit caps.
        for(let i=0;i<6;i++){
          const j=(i+1)%6;
          const warm=lerp(stone,slab,.34+random()*.5);
          tri(d[i],ridge[i],d[j],warm,.03);
          tri(d[j],ridge[i],ridge[j],lerp(warm,gold,i%2?.14:.41),.1);
          tri(ridge[i],e[i],ridge[j],lerp(warm,gold,i%2?.69:.32),.13);
          tri(ridge[j],e[i],e[j],lerp(gold,pearl,random()*.36),.14);
        }
        sides(e,f,lerp(edge,gold,.58),.21,.19);lid(f,lerp(lichen,gold,.58),.13);
      }
      for(const [x,z,y,h] of [[-.862,-1.28,1.515,.372],[-.5,-1.244,1.15,.238],
        [1.025,-1.247,1.35,.264],[1.318,-.89,.824,.245],[-1.175,-.877,.601,.218]]){
        drum(x,z,y,.024,.019,h*.618,deep,5);
        drum(x,z,y+h*.18,h*.341,0,h*.566,fern,6,.08);
        drum(x,z,y+h*.417,h*.265,0,h*.628,jade,6,.13);
      }
      const cascade=[[.211,.671,-1.312,.118],[.211,.667,-1.167,.115],[.183,.39,-1.091,.083],
        [.236,.343,-1.034,.105],[.235,.068,-.974,.134]];
      for(let j=1;j<cascade.length;j++){
        const p=(i,f)=>{const [x,y,z,w]=cascade[i];return [x+w*f,y,z]};
        for(const [l,r,col] of [[-1,-.68,foam],[-.68,.11,water],[.11,.33,foam],[.33,1,water]])
          quad(p(j-1,l),p(j,l),p(j,r),p(j-1,r),col,.53);
      }
      const pool=circle(.259,-.993,.069,.342,12,0,.123);
      sides(circle(.259,-.993,.012,.331,12,0,.119),pool,fern);lid(pool,water,.44);
      for(let i=0;i<5;i++)diamond(.105+i*.063,-.941,.079,.049,.024+random()*.046,foam,.52);
    }
    function watchfire(){
      const {x,z,lip}=brazier;
      const basalt=rgb(0x423966),ash=rgb(0x817bb0),iris=rgb(0xb6a2fa);
      const silver=rgb(0xe1d7ff),coal=rgb(0x221c40);
      // Stepped basalt, with pale fractures just below the broken tops.
      // The two heights follow the slope up to the single beacon.
      const outcrop=(u,v,r,h,lean=0)=>{
        const rock=circle(u,v,.009,r,6,.22,r*.85);
        const crown=rock.map(([a,,b])=>[u+(a-u)*.72+lean,h+r*(random()-.5)*.33,v+(b-v)*.77]);
        const seam=crown.map((p,i)=>lerp(p,rock[i],.12));
        const cut=crown.map((p,i)=>lerp(p,rock[i],.044));
        sides(rock,seam,basalt,.05,.62);
        sides(seam,cut,stone,.12,.48);
        sides(cut,crown,ash,.12,.42);lid(crown,slab,.16);
      };
      for(const args of [
        [-1.236,-1.225,.261,.772,-.035],[-1.259,-.914,.214,.513,-.022],
        [-1.224,-.702,.133,.241],[-.91,-1.308,.193,.831,.03],
        [-.58,-1.284,.19,.623],[-.854,-.702,.158,.381],[-.584,-.838,.147,.227],
        [.634,-1.288,.171,.276],[.823,-1.273,.233,.536,.012],
        [1.114,-1.216,.275,.921,.075],[1.314,-1.045,.172,.634,.025],
        [.984,-.993,.167,.418],[1.217,-.826,.138,.29]
      ])outcrop(...args);
      // A thin stair of violet slate climbs the back edge.
      for(let j=0;j<8;j++){
        const u=.561-.14*j,v=-1.103+.041*cos(.58*j),h=.079*(j+1);
        box(u,v,.008,.144,.371,h,j%2?basalt:stone,.05,ash);
        box(u,v,h+.008,.144,.402,.022,ash,.14,j%2?slab:edge);
      }
      // Faceted pedestal, a silver waist and an open, fluted fire bowl.
      // The innermost bed of coals is the anchor used by the moving flame.
      drum(x,z,.009,.439,.36,.595,basalt,8,.04,stone);
      drum(x,z,.604,.36,.404,.068,ash,8,.09,edge);
      drum(x,z,.672,.338,.23,.11,stone,8,.04,slab);
      drum(x,z,.782,.243,.181,.256,coal,8,.04,ash);
      drum(x,z,1.038,.219,.243,.046,iris,8,.26,silver);
      drum(x,z,1.084,.211,.367,lip-1.155,basalt,12,.03,stone);
      drum(x,z,lip-.071,.39,.381,.071,ash,12,.13,silver);
      drum(x,z,lip-.008,.337,.326,.014,coal,12,.03,coal);
      for(let j=0;j<8;j++){
        const a=tau*j/8;
        diamond(x+.216*cos(a),z+.216*sin(a),.902,.036,.115,iris,.36);
      }
      for(let j=0;j<12;j++){
        const a=tau*j/12, c=cos(a), s=sin(a);
        const tip=lip+(j%6===0?.232:j%2?.084:.052);
        const at=(r,y,w)=>[x+r*c-w*s,y,z+r*s+w*c];
        const low=at(.233,1.109,0),top=at(.408,tip,0);
        const l=at(.38,lip-.047,-.057),r=at(.38,lip-.047,.057);
        const keel=at(.411,lip-.052,0);
        tri(low,l,keel,ash,.18);tri(low,keel,r,stone,.12);
        tri(keel,l,top,silver,.33);tri(keel,top,r,iris,.31);tri(l,r,top,slab,.11);
      }
      // Slivers of violet glass run down the opposite crag like frozen flames.
      for(const [u,v,h,r,lean] of [[1.04,-1.019,.66,.093,.025],
        [1.165,-1.011,.901,.106,.061],[1.285,-.988,.537,.063,.038]]){
        shard(u,v,h,r,iris,lean,.269);
      }
    }
    function stargazer(){
      // The same constellation is cut into the left slab and hangs over it
      // while a traveler is watching. A low saddle leaves the jewel clear.
      const navy=rgb(0x182947),blue=rgb(0x304974),aqua=rgb(0x85e6ff);
      const z=-1.119;
      const ridge=[[-1.39,.59],[-1.23,1.087],[-.937,1.388],[-.668,1.573],
        [-.485,1.176],[-.266,.96],[.03,.776],[.36,.93],[.62,1.17],
        [.964,1.359],[1.122,.948],[1.384,.67]];
      for(let i=1;i<ridge.length;i++){
        const [x,h]=ridge[i-1],[X,H]=ridge[i],back=z-.29;
        const face=(u,y,d)=>[u,y,d];
        const a=face(x,.041,z),b=face(X,.041,z),c=face(X,H,z),d=face(x,h,z);
        const A=face(x,.041,back),B=face(X,.041,back),C=face(X,H-.063,back),D=face(x,h-.063,back);
        quad(a,b,c,d,lerp(navy,blue,.33+.17*cos(i*2)),.065);
        quad(B,A,D,C,stone);quad(d,c,C,D,edge,.19);
        if(i===1)quad(A,a,d,D,deep);
        if(i===ridge.length-1)quad(b,B,C,c,deep);
        inlay(x,h-.038,X,H-.038,z+.008,.028,gold,.55);
        inlay(x,h-.115,X,H-.115,z+.008,.008,slab,.27);
      }
      // A broken brass meridian surrounds the chart. Its notches are real
      // pieces of trim, so the face can still be read from an oblique view.
      for(let i=0;i<32;i++){
        const arm=(j,r)=>[.102+r*cos(tau*j/64),.16+.36*r*sin(tau*j/64)];
        inlay(...arm(i,1.08),...arm(i+1,1.08),z+.019,.014,gold,.56);
        if(i%2===0)inlay(...arm(i,.98),...arm(i,1.07),z+.02,.013,edge,.36);
      }
      const map=sighting.points.map(([u,y])=>[sighting.x+u*.78,sighting.y+y*.85]);
      map.push([.13,.627],[.45,.702],[.68,.604],[.916,.997],[1.14,.601],[.883,.452]);
      for(const [i,j] of [...sighting.lines,[5,6],[6,7],[7,8],[8,9],[9,10],[10,11],[11,8]])
        inlay(...map[i],...map[j],z+.02,.009,aqua,.53);
      map.forEach(([x,y],i)=>{
        const r=i===2?.068:i===9?.05:.031;
        diamond(x,z+.032,y,r,r*1.51,i===2||i===9?aqua:pearl,.88);
      });
      for(const side of [-1,1]){
        // Tiers of sunlit stone follow the wall around the back corners.
        for(const [u,v,r,h] of [[1.258,-1.23,.207,.514],[1.223,-.997,.19,.294],
          [1.309,-.75,.123,.157],[.914,-1.016,.16,.193],[.665,-1.057,.109,.136]]){
          drum(side*u,v,.008,r,r*.83,h,stone,6,.04,slab);
          drum(side*u,v,h,r*.87,r*.85,.035,gold,6,.37,edge);
        }
        diamond(side*1.26,-1.23,.654,.077,.151,pearl,.64);
      }
      for(let i=0;i<3;i++)box(0,-.889-.082*i,.009+i*.063,.78-.103*i,.151,.065,
        i===1?stone:slab,.1,gold);
    }
    function crossing(){
      const wood=rgb(0x633528),flax=rgb(0xeabb75),copper=rgb(0xb06d40);
      const deck=x=>.431+.406*x*x;
      // Two high, broken banks. The walkway is suspended between the inner
      // shelves, with a clear slot of sky below even at a low angle.
      for(const s of [-1,1]){
        const x=s*1.026;
        for(const [u,z,r,h,tilt] of [
          [1.276,-1.28,.269,s<0?1.54:1.32,.073],[1.29,-.979,.205,.708,.068],
          [.963,-1.246,.318,.864,.065],[1.19,-.925,.127,.4,-.03],
          [.922,-1.008,.145,.334,.031]
        ]){
          const foot=circle(s*u,z,.004,r,6,.24,r*.85);
          const ring=(k,w)=>circle(s*(u+tilt*k),z-.022*k,h*k,r*w,6,.24,r*w*.85);
          const base=ring(.51,.85),top=ring(.924,.681);
          sides(foot,base,deep,.05,.58);sides(base,top,stone,.07,.57);
          const rim=ring(1,.654);
          sides(top,rim,slab,.13,.34);lid(rim,edge,.17);
          if(h>1) {
            // A split cap catches the sun on the outward face of each crag.
            peak(s*(u+tilt),z-.022,h-.064,.274,.188,.162,-.045*s,edge);
            peak(s*1.348,-1.036,.476,h*.412,.132,.111,s*.056,gold);
          }
        }
        box(x,-1.24,.773,.492,.535,.099,slab,.05,edge,1.1);
        box(x,-1.24,.822,.524,.558,.025,gold,.3);
        for(const z of [-1.441,-1.034]){
          drum(x,z,.862,.072,.053,.531,wood,6,.06,slab);
          for(const y of [.875,1.217,1.322])drum(x,z,y,.072,.072,.044,flax,6,.2);
          diamond(x,z,1.421,.061,.089,pearl,.62);
        }
        // One hanging lamp on the face of each bank.
        const a=x-s*.069;
        box(a,-.952,.507,.113,.113,.163,pearl,.93);
        for(const y of [.451,.668])box(a,-.952,y,.182,.184,.058,wood,.09,gold,.692);
        diamond(a,-.952,.425,.043,.061,glow,.57);
      }
      for(let i=-6;i<=6;i++){
        const x=i*.153;
        box(x,-1.24,deck(x),.14,.452,.062,wood,.07,i%3?copper:slab);
      }
      // The handlines bow more than the deck. A change of slope at the
      // knots and three little flags make the depth of the span legible.
      const rail=x=>deck(x)+.354+.068*x*x;
      for(const z of [-1.44,-1.04]){
        for(let j=-4;j<=4;j++){
          const x=j*.204;
          drum(x,z,deck(x)+.03,.014,.014,rail(x)-deck(x)-.03,flax,4,.15);
        }
        for(let i=-6;i<6;i++){
          const x=i*.171,X=x+.171;
          for(const top of [false,true]){
            const section=u=>seq(5,j=>[u,(top?rail(u):deck(u)+.012)+.025*cos(j*tau/5),z+.025*sin(j*tau/5)]);
            sides(section(X),section(x),top?flax:wood,.22);
          }
        }
      }
      flagRig={start:out.length,type:'bridge',spacing:.395,hems:[]};
      for(const i of [-1,0,1]){
        const x=i*flagRig.spacing,y=deck(x);
        const a=[x-.079,y+.026,-.999],b=[x+.079,y+.026,-.999];
        const c=[x+.041,y-(i?.133:.209),-.976];
        flagRig.hems.push(a[1]);
        const p=lerp(a,c,.69),q=lerp(b,c,.69);
        quad(b,a,p,q,i?copper:rgb(0xb94c3a),.21);
        tri(q,p,c,gold,.55);tri(a,b,c,wood,.11);
      }
    }
    function oathstone(){
      const x=-.485,z=-1.249;
      const slate=rgb(0x37405a), ink=rgb(0x1b2139);
      box(x,z,.004,1.08,.485,.155,deep,.04,slab,.84);
      box(x,z,.16,.917,.413,.094,slab,0,gold,.93);
      const rim=[[-.36,.218],[.36,.218],[.36,1.096],[.205,1.306],[-.082,1.406],[-.323,1.247]];
      const face=(k,offset)=>rim.map(([u,y])=>[x+u*k,.8+(y-.8)*k,z+offset]);
      const back=face(1,-.134),front=face(1,.104),bevel=face(.91,.162);
      sides(front,back,deep);lid(back,stone);sides(bevel,front,slab,.1,.23);lid(bevel,slate,0,true);
      sides(face(.78,.164),face(.824,.164),gold,.52);
      // A sealed vow, surrounded by two short lines of chiseled script.
      for(const f of [-1,1]){
        inlay(x,.669,x+f*.142,.907,z+.166,.018,gold,.63);
        inlay(x+f*.142,.907,x,1.145,z+.166,.018,pearl,.57);
        for(let j=0;j<3;j++)inlay(x+f*.044,.48+j*.054,x+f*(.12+.025*j),.48+j*.054,z+.166,.012,edge,.36);
      }
      diamond(x,z+.172,.907,.056,.109,glow,.77);
      for(const y of [.321,.358])box(x,z+.005,y,.779,.36,.033,ink,.08,gold);
      diamond(x-.293,z+.21,.34,.083,.092,rgb(0xb63532),.26);
      // Weathered sandstone like the old masonry at the monastery. Only two
      // stones carry a fine vein of the same gold as the carved inscription.
      const shadow=rgb(0x604856), sandstone=rgb(0x986d58), sand=rgb(0xd7ae83);
      function outcrop(cx,cz,r,h,lean,vein=false){
        const turn=cx*1.83+cz, face=lerp(stone,sandstone,.5+.5*sin(7*cx));
        const ring=(height,width)=>circle(cx+lean*height,cz,.01+h*height,
          r*width,6,turn,r*width*.86);
        const base=ring(0,1), ledge=ring(.46,.96).map(([u,y,v],i)=>[u,y+.09*h*sin(i*2+turn),v]);
        const upper=ring(.86,.82).map(([u,y,v])=>[u,y+.31*(u-cx)*sin(turn),v]);
        const cap=ring(.95,.66).map(([u,y,v])=>[u,y+.31*(u-cx)*sin(turn),v]);
        sides(base,ledge,lerp(shadow,face,.65),0,.28);
        if(vein){
          const seam=ledge.map(([u,y,v])=>[u,y+.028,v]);
          sides(ledge,seam,gold,.27);
          sides(seam,upper,face,0,.23);
        }else sides(ledge,upper,face,0,.23);
        sides(upper,cap,lerp(face,slab,.58),.02,.16);
        lid(cap,lerp(slab,sand,.48+.41*sin(cx*7)),.04);
      }
      for(const rock of [
        [-1.225,-1.161,.255,.889,-.048],[-1.17,-.855,.223,.553,.049,true],
        [-1.312,-.528,.163,.31,.025],[-.992,-.94,.14,.284,-.031],
        [.151,-1.292,.214,.475,.035],[.464,-1.283,.223,.712,-.029],
        [.736,-1.191,.222,.573,.044],[1.094,-1.195,.301,1.129,.079,true],
        [1.278,-.86,.201,.755,-.038],[1.079,-.797,.187,.499,-.036],
        [1.253,-.573,.169,.328,.063],[1.31,-.356,.098,.202,.043],
      ])outcrop(...rock);
      // Seat each wick exactly where its flame begins, with the right
      // votive tucked against the sandstone steps.
      for(const [u,wick,v] of oathCandles){
        drum(u,v,.01,.154,.128,.169,deep,6,.08,slab);
        drum(u,v,.179,.114,.155,.085,slab,6,.21,gold);
        drum(u,v,.264,.083,.079,wick-.282,edge,8,.25,pearl);
        drum(u,v,wick-.018,.011,.009,.035,ink,5);
      }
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
        case 0: // The Beacon
          watchfire();
          break;
        case 1: // Echoing Depths
          echoDepths();
          break;
        case 2: // Dawn’s Passage
          dawnPassage();
          break;
        case 3: // Mercy's Well
          mercy();
          break;
        case 4: // Hallowed Grove
          hallowedGrove();
          break;
        case 5: // The Old Fortress
          oldFortress();
          break;
        case 6: // Sparrow’s Rest
          sparrowsRest();
          break;
        case 7: // The Weeping Willow
          willow();
          break;
        case 8: // The Waystone
          waystone();
          break;
        case 9: // Stargazer’s Point
          stargazer();
          break;
        case 10: // Cloud’s Edge
          cloudsEdge();
          break;
        case 11: // Narrow Crossing
          crossing();
          break;
        case 12: // Veiled Valley
          veiledValley();
          break;
        case 13: // The Oathstone
          oathstone();
          break;
        case 14: // Twilight Terrace
          terrace();
          break;
        case 15: // Abandoned Monastery
          monastery();
          break;
      }
    }
    if(kind==='summit')summit();
    else if(kind==='precipice')precipice();
    else {
      stonework();
      compass();
      greenery();
      scene();
    }
    const mesh=new Float32Array(out);
    if(sparrow)sparrows.set(mesh,sparrow);
    // Cloth is the last piece of each mesh. Retain the complete model for
    // static views and redraw just the free fabric when the wind is visible.
    if(flagRig)flags.set(mesh,flagRig);
    if(crests)ridges.set(mesh,crests);
    looseCrystals.set(mesh,crystals);
    return mesh;
  };
  window.CelestialIsland.sparrow=mesh=>sparrows.get(mesh);
  window.CelestialIsland.flag=mesh=>flags.get(mesh);
  window.CelestialIsland.ridges=mesh=>ridges.get(mesh);
  window.CelestialIsland.crystals=mesh=>looseCrystals.get(mesh);
  window.CelestialIsland.originRadius=originRadius;
  window.CelestialIsland.brazier=brazier;
  window.CelestialIsland.originEdge=square(originRadius,0);
  window.CelestialIsland.scenery={willowCrown,spring,twilight,sighting,oathCandles,groveLights};
})();
