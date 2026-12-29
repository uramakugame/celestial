// Visual decisions live outside a journey, so experimenting never changes card state.
const SceneProfile = (() => {
  const limits = {
    rise: [34, 0, 65, 1], stride: [220, 170, 330, 5],
    trails: [38, 0, 100, 1], contrast: [68, 0, 100, 1],
    ambience: [30, 0, 100, 1], lights: [90, 15, 140, 1], floatGap: [50, 0, 80, 5], size: [100, 60, 135, 1],
    speed: [100, 45, 180, 5], hop: [100, 40, 175, 5], idle: [6, 0, 15, 1],
    haze: [40, 0, 100, 1], exposure: [100, 65, 135, 1],
    giftTime: [1300, 650, 2600, 50], tracking: [100, 40, 200, 5]
  };
  const colors = {sun: '#ffce80', moon: '#9895ff', guide: '#ffdf8a'};
  const cameraBounds = {zoom:[28,180],yaw:[-43,43],pitch:[13,60]};
  const tileLimits = {across:[0,-70,70],up:[0,-130,130],depth:[0,-140,140],scale:[100,70,125]};
  const number = (x,[def,min,max]) => typeof x === 'number' && Number.isFinite(x) ? Math.min(max, Math.max(min,x)) : def;
  const normalize = (input = {}) => {
    const out = {version:1};
    for (const [k,r] of Object.entries(limits)) out[k] = number(input?.[k],r);
    for (const [k,base] of Object.entries(colors)) out[k] = /^#[0-9a-f]{6}$/i.test(String(input?.[k])) ? String(input[k]) : base;
    out.tiles = {};
    for(let n=-10;n<=10;n++){
      const t=input?.tiles?.[n];
      if (!t || typeof t!=='object') continue;
      const normalized={};
      for(const [k,r] of Object.entries(tileLimits)) normalized[k]=number(t[k],r);
      if(Object.keys(normalized).some(k=>normalized[k]!==tileLimits[k][0])) out.tiles[n]=normalized;
    }
    return out;
  };
  const emptyTile = () => ({across:0, up:0, depth:0, scale:100});
  const history = (initial={}) => {
    let data=normalize(initial), past=[], future=[], before=null, saved=JSON.stringify(data);
    const copy = () => JSON.stringify(data);
    function swap(a,b){
      commit();
      if(!a.length) return;
      b.push(copy()); data=JSON.parse(a.pop());
    }
    function commit(){
      data=normalize(data);
      if(before!=null && before!==copy()){
        past.push(before);
        if(past.length>80) past.shift();
        future=[];
      }
      before=null;
    }
    return {
      get data(){return data}, get changes(){return saved!==copy()},
      get canUndo(){return !!past.length}, get canRedo(){return !!future.length},
      begin(){before??=copy()}, commit, undo(){swap(past,future)},redo(){swap(future,past)},
      update(fn){this.begin();fn(data);commit()},
      replace(value){this.begin();data=normalize(value);commit()},
      saved(){commit();saved=copy()}
    };
  };
  function gift(before,after){
    if(!before || !after || before.length!==after.length) return null;
    for(let from=0;from<before.length;from++){
      for(const id of before[from].h){
        if(after[from].h.includes(id)) continue;
        for(let to=0;to<after.length;to++) {
          if(from===to || before[to].h.includes(id) || !after[to].h.includes(id)) continue;
          return {from,to,id,local:after[from].x===after[to].x};
        }
      }
    }
    return null;
  }
  // Spending is the commitment point, even for rerolls showing identical faces.
  // A Guide borrowed through Transcendence stays on the current island.
  function guideActivation(before,after){
    if(!before || !after || before.a!==after.a || before.turn!==after.turn ||
        before.journey!==after.journey || after.phase==='end')return null;
    const k=after.used;
    if(![Guide.Seer,Guide.Weaver,Guide.Alchemist,Guide.Architect].includes(k) ||
        before.used===k || before.usedGuides?.includes(k))return null;
    const i=after.a, p=after.p[i], slot=p.h.indexOf(k);
    if(slot>=0)return {i,slot};
    const n=p.x;
    return after.slot?.[n]===k ? {n} : null;
  }
  // Scene data holds seat and hand positions, never secret card IDs.
  function pathExchange(before,after){
    if(!before || !after || before.a!==after.a || before.turn!==after.turn ||
        before.journey!==after.journey || after.phase==='end')return null;
    const i=after.a, previous=before.p[i], current=after.p[i], n=current.x;
    if(!n || !previous)return null;
    const from=before.slot?.[n], to=after.slot?.[n];
    if(from===to)return null;
    if(previous.x!==n){
      // A committed landing may include an offering or a Guardian rescue.
      if(from!=null || to==null || to<0)return null;
      if(n<0 && (before.catchAt!==n || to!==Guide.Guardian))return null;
      const donor=before.p.findIndex((p,j)=>p.h.includes(to) && !after.p[j]?.h.includes(to));
      if(donor<0)return null;
      const hand=before.p[donor].h;
      const aid=donor===i?null:n<0?'guardian':'martyr';
      return {i:donor,mover:i,n,aid,take:-1,leave:hand.indexOf(to),oldCount:hand.length,hidden:false};
    }
    const take=from!=null && from>=0 && !previous.h.includes(from)?current.h.indexOf(from):-1;
    const leave=to!=null && to>=0 && !current.h.includes(to)?previous.h.indexOf(to):-1;
    if(take<0 && leave<0)return null;
    return {i,n,take,leave,oldCount:previous.h.length,hidden:n<0 && !before.known?.[n]};
  }
  return {limits,colors,cameraBounds,tileLimits,emptyTile,normalize,history,gift,guideActivation,pathExchange};
})();

// A player copy reads only its embedded design. Studio drafts stay on this device.
window.CelestialEdition = /*edition*/{};
(() => {
  const edition=window.CelestialEdition;
  const validNumber=(n,lo,hi,def)=>Number.isFinite(n)?Math.min(hi,Math.max(lo,n)):def;
  const camera=raw=>({
    yaw:validNumber(raw?.yaw,...SceneProfile.cameraBounds.yaw,22.34535),
    pitch:validNumber(raw?.pitch,...SceneProfile.cameraBounds.pitch,27.50197),
    zoom:validNumber(raw?.zoom,...SceneProfile.cameraBounds.zoom,100),
    locked:raw?.locked===true || (Number.isFinite(raw?.zoom) && raw.zoom!==100)
  });
  let config=edition;
  const key='celestial-skyward-design-1';
  if(edition.designer) try {
    const saved=JSON.parse(localStorage.getItem(key));
    if(saved?.design?.version===1)config=saved;
  } catch {}
  const profile=window.CelestialProfile=SceneProfile.history(config.design);
  profile.home=camera(config.camera);
  profile.serialize=ref=>({design:SceneProfile.normalize(profile.data),camera:camera(ref)});
  profile.store=ref=>{
    try {
      const saved=profile.serialize(ref);
      localStorage.setItem(key,JSON.stringify(saved));
      profile.saved();profile.home=saved.camera;
      return true;
    }catch{return false}
  };
})();
