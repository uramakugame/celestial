'use strict';
// Real island and Guide geometry, depth buffer and labels. No browser or storage.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const vm=require('node:vm');
const files=['cards','engine','scene-profile','islands','scene','software','world-art'];
const source=files.map(k=>readFileSync(join(__dirname,'../public',k+'.js'),'utf8')).join('\n');
const world=vm.createContext({architectPick:null,lesson:null,practice:null,online:null,drawTraveler(){}});
world.window=world;
vm.runInContext(source,world);
const {snapshot,seatAt,view,project,item,guideItem,cm}=world.CelestialScene;
const {pick,draw}=world.CelestialArt;
function sceneAt(n=0,slots={1:0,'-1':8},known=false) {
  const sample={
    journey:'5/5',p:[{x:n,h:[],name:'Jade'}],a:0,turn:6,phase:'before',origin:n,revealed:[],
    map:{1:8,'-1':1},seen:{0:true,1:true,'-1':known},known:{'-1':known},slot:slots
  };
  world.sample=sample;
  vm.runInContext('s=sample',world);
  return snapshot(known?[]:[{x:-1}]);
}
function render(scene,{
  cinema=false,ratio=1,zoom=1,width=1280,height=720,wide=false,party=null,tray=null,
  yaw=.39,pitch=.23,focusY=0,reveals=new Map()
}={}) {
  const words=[];
  const ctx={globalAlpha:1,measureText:s=>({width:s.length*7*ratio}),
    fillText:(s,x,y)=>words.push({s,x,y,color:ctx.fillStyle}),createRadialGradient:()=>({addColorStop(){}}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  for(const k of ['clearRect','fillRect','ellipse','fill','stroke','save','restore','beginPath','closePath','lineTo','moveTo','roundRect'])ctx[k]=()=>{};
  const focal=1.7*height*ratio;
  const camera=wide?world.CelestialScene.frame(scene,true,yaw,pitch,zoom,width*ratio,height*ratio):
    {center:scene.here,yaw,pitch,focal,focusY,distance:1.7/(.126*zoom)};
  const v=view(camera,width*ratio,height*ratio);
  Object.assign(v,{cinema,wide,party,tray,pixel:ratio,safeRight:party?240*ratio:0,safeBottom:tray?height*ratio*.27:0});
  const motions=scene.pawns.map((p,i)=>({from:seatAt(scene,i),walk:1,moved:false,facing:1}));
  const terrain=world.CelestialSoftware({getContext:()=>ctx});
  const surface={front:ctx,sky:ctx,terrain};
  const paint=(time,redraw=false)=>draw(surface,v,scene,{motions,reveals},time,[0],redraw);
  const nodes=paint(0,true);
  return {nodes,words,v,terrain,paint,ctx,motions,get:n=>nodes.find(p=>p.n===n)};
}
test('Celestial impact rings follow Origin or the original traveler on a shared island',()=>{
  const scene=sceneAt();
  scene.pawns.push({...scene.pawns[0],i:1,name:'Pearl'});
  const {ctx,paint,get}=render(scene,{zoom:.86,pitch:.52});
  const ink='#e5c7fc',rings=[];
  let center;
  ctx.beginPath=()=>{center=null};
  ctx.ellipse=(x,y)=>{center=[x,y]};
  ctx.stroke=()=>{if(center && ctx.strokeStyle===ink)rings.push(center)};
  for(const player of [null,1,0]){
    scene.active=player===0?1:0;
    scene.arrival={start:0,duration:2200,x:.3,y:.1,ink,player};
    const {people}=paint(1.32);
    const target=player===null?get(0).pt:people.find(p=>p.i===player);
    assert.deepEqual(rings.splice(0),[[target.x,target.y]]);
    paint(2.3);
    assert.equal(rings.length,0);
  }
});

// Capture the endpoints of the long strokes on the real drawing surface.
// The glow and the core use the same path, so count it only once.
function checkTrails(scene,expected,wide=false) {
  const {ctx,paint,get}=render(scene,{wide,zoom:wide?1:.28,width:1826,height:900,pitch:.48});
  const start=get(scene.here).pt, ends=[];
  let from,to;
  ctx.beginPath=()=>{from=to=null};
  ctx.moveTo=(x,y)=>{from={x,y}};
  ctx.lineTo=(x,y)=>{to={x,y}};
  ctx.stroke=()=>{
    if(!from || !to || Math.abs(to.x-from.x)<40)return;
    assert.ok(Math.hypot(from.x-start.x,from.y-start.y)<1.6*start.q,'trail starts at traveler');
    const n=expected.find(n=>{
      const p=get(n).pt;
      return Math.hypot(to.x-p.x,to.y-p.y)<p.q;
    });
    assert.notEqual(n,undefined,'trail ends at a legal destination');
    ends.push(n);
    from=null;
  };
  for(const hover of [null,...expected]){
    for(const p of scene.nodes)p.hover=p.n===hover;
    ends.length=0;
    paint(hover===null?0:1.2);
    assert.deepEqual(ends.sort((a,b)=>a-b),expected,'one trail per landing, hover='+hover);
  }
}
test('Dawn’s Passage, Radiance and the Wanderer show every trail on a modified six and a natural six',()=>{
  sceneAt(-2,{1:8,'-2':5},true);
  vm.runInContext(`
    s.log=[]; s.map[-2]=Path.SunrisePass; s.seen={0:true,1:true,'-2':true};
    me().h=[Guide.Wanderer,Guide.Shepherd]; resetSpread(Sky.Radiance); begin();
  `,world);
  world.roll([5,2]); // Attuned gives a total of six, without the natural-six step.
  checkTrails(snapshot(world.routes().filter(r=>!r.block)),[-4,-3,-1,0,1,2]);
  world.roll([6,2]);
  checkTrails(snapshot(world.routes().filter(r=>!r.block)),[-5,-4,-3,-1,0,1,2,3]);
});
// Count just the glint at the modeled flame or lens, independent of all
// other Guide, island and sky lights on the drawing surface.
const watchPoints=[[-1,0,[1,.96,-1.26]],[1,9,[.833,.893,-1.27]]];
function meterWatch({ctx,get,v,paint},n,local){
  const stone=item(get(n));
  const center=project(v,local.map((u,i)=>[stone.x,stone.y,stone.z][i]+u*stone.scale));
  let lights=0;
  ctx.createRadialGradient=(x,y)=>{
    if(Math.hypot(x-center.x,y-center.y)<.01)lights++;
    return {addColorStop(){}};
  };
  return (time,redraw=false)=>{lights=0;paint(time,redraw);return lights};
}
test('Both landmarks light with a traveler but only the Watchfire offers Keep watch',()=>{
  for(const [n,kind,local] of watchPoints){
    sceneAt(n,{[n]:0},true);
    world.sample.map[n]=kind;
    Object.assign(world.sample,{phase:'after',dice:[5,2],rolled:true});
    const scene=snapshot(world.canKeepWatch()?[{x:n,stay:'Keep watch'}]:[]);
    const view=render(scene,{zoom:.8,pitch:.48});
    const lights=meterWatch(view,n,local);
    assert.equal(view.words.some(w=>w.s==='Keep watch'),kind===0);
    assert.equal(view.get(n).watcher,'Seer');
    const m=view.motions[0];
    assert.equal(lights(.5),1);
    m.moved=true;m.walk=.5;
    assert.equal(lights(.9),0,'a traveler mid-hop does not light the watch');
    m.walk=1;m.to=[0,0,0];
    assert.equal(lights(1.2),0,'intermediate contact does not light the destination');
    m.to=null;
    assert.equal(lights(1.4),1,'landing lights the watch');
    scene.pawns[0].n=0;
    assert.equal(lights(1.8),0,'a Guide alone cannot maintain the watch');
  }
});
test('The lantern and armillary follow eligible keepers between turns and as Transcendence changes',()=>{
  const {Fool,Transcendence}=vm.runInContext('({Fool:Guide.Fool,Transcendence:Sky.Transcendence})',world);
  for(const [n,kind,local] of watchPoints){
    sceneAt(0,{[n]:0},true);
    const s=world.sample;
    s.map[n]=kind;
    s.p.push({x:n,h:[Fool],name:'Pearl'},{x:0,h:[],name:'Iris'});
    const scene=snapshot([]);
    const view=render(scene,{zoom:.8,pitch:.48});
    const lights=meterWatch(view,n,local);
    const check=(expected,reason)=>{
      Object.assign(scene,snapshot([]));
      assert.equal(lights(.6,true),expected,reason);
    };
    check(0,'only the Fool carrier stands there');
    s.p[2].x=n;
    Object.assign(view.motions[2],{moved:true,walk:.75});
    check(0,'the eligible companion has not landed yet');
    view.motions[2].walk=1;
    check(1,'an eligible companion joins the carrier');
    s.p[1].h=[];s.slot[n]=Fool;
    check(1,'the placed Fool has no effect alone');
    s.revealed=[Transcendence];
    check(0,'the placed Fool affects both keepers even on another turn');
    s.revealed=[];
    check(1,'quieting Transcendence restores the watch immediately');
  }
});
test('Current and reachable islands show just their names, including at a distance',()=>{
  sceneAt(0,{1:0,'-1':8},true);
  const scene=snapshot([{x:-1},{x:1}]);
  for(const zoom of [1,.32]){
    const {words,get}=render(scene,{zoom});
    const text=words.map(w=>w.s);
    for(const n of [-1,0,1]){
      assert.ok(get(n).rect);
      const {px,py,h}=get(n).rect;
      const label=words.filter(w=>w.x===px && Math.abs(w.y-py)<h/2);
      assert.equal(label.map(w=>w.s).join(' '),get(n).title);
    }
    assert.ok(!text.some(s=>/Dark I|Light I|EQUILIBRIUM|steps?|Move|Offer Guide/i.test(s)));
  }
});
test('Numbered and discovered names clear the full movement ring during its pulse',()=>{
  sceneAt(0,{'-1':8});
  const scene=snapshot([{x:-1},{x:1}]);
  for(const pitch of [.23,.48,.96]){
    const {get,paint}=render(scene,{pitch,zoom:.72});
    const peak=paint(Math.PI/6.6);
    for(const n of [-1,1]){
      const p=get(n);
      assert.ok(p.rect);
      const radius=p.pt.q*(p.found?1.58:1.23)*Math.max(.31,Math.min(.75,Math.sin(pitch)));
      assert.ok(p.rect.py-p.rect.h/2>p.pt.y+radius*1.17,p.title+' at '+pitch);
      assert.deepEqual(peak.find(node=>node.n===n).rect,p.rect);
    }
  }
});
test('Retrace draws a separate trail to each reachable stop through the Precipice',()=>{
  sceneAt(1,{1:8},true);
  vm.runInContext(`
    s.log=[]; me().h=[Guide.Shepherd]; resetSpread();
    for(let n=-1;n>=-5;n--){s.seen[n]=true;s.map[n]=-n}
    begin(); roll([5,2]);
  `,world);
  const choices=world.routes().filter(r=>!r.block);
  assert.equal(choices.filter(r=>r.travel==='Retrace').length,5);
  checkTrails(snapshot(choices),[-5,-4,-3,-2,-1,0,2],true);
});
function guidePoint(v,p,amount=1) {
  const g=guideItem(p,item(p,amount));
  return project(v,[g.x,g.y,g.z]);
}
function inFrame(v,box) {
  assert.ok(box.px-box.w/2>=0 && box.px+box.w/2<=v.width,'horizontal clipping');
  assert.ok(box.py-box.h/2>=0 && box.py+box.h/2<=v.height,'vertical clipping');
}
function checkName(v,p) {
  const {lamp,watchRect:label}=p;
  assert.ok(lamp && label,'missing Guide or name on '+p.title);
  inFrame(v,label);
  inFrame(v,lamp);
  assert.ok(Math.abs(label.px-lamp.x)<=v.pixel,'name is centered over the Guide on '+p.title);
  assert.ok(label.py+label.h/2<lamp.top,'name overlaps the Guide on '+p.title);
}
function checkPath(v,p) {
  assert.ok(p.rect,'missing Path name on '+p.title);
  inFrame(v,p.rect);
  assert.ok(p.rect.py-p.rect.h/2>p.bounds.bottom,'title belongs below '+p.title);
}
function separate(a,b) {
  return Math.abs(a.px-b.px)>=(a.w+b.w)*.5 || Math.abs(a.py-b.py)>=(a.h+b.h)*.5;
}
test('A waiting Guide does not leak its name or hidden Path through the 3D scene',()=>{
  const before=sceneAt();
  const hidden=before.nodes.find(p=>p.n===-1);
  assert.equal(hidden.watcher,'?');
  assert.equal(hidden.kind,'unknown');
  assert.deepEqual(before,sceneAt(0,{1:0,'-1':4}));
  const {get,words}=render(before,{zoom:.9});
  assert.ok(get(-1).lamp);
  assert.ok(words.some(({s})=>s==='Hidden Guide'));
  assert.ok(!words.some(({s})=>s.includes('Architect')||s.includes('Echoing Depths')));
  const known=sceneAt(0,{1:0,'-1':8},true);
  assert.equal(known.nodes.find(p=>p.n===-1).watcher,'Architect');
  // Zoom out enough to include the full-size revealed island and its name.
  assert.ok(render(known,{zoom:.9}).words.some(({s})=>s==='The Architect'));
});
test('Each waiting Dark Guide uses the same single purple jewel from the map through discovery',()=>{
  const active=sceneAt(0,{'-1':8,'-2':6,'-3':0,'-4':1,'-5':2});
  const dormant=snapshot([]);
  const jewel=p=>guideItem(p,item(p));
  const first=dormant.nodes.find(p=>p.n===-1);
  const prior=jewel(first);
  assert.ok(first.faceDown);
  assert.equal(prior.alpha,.55);
  assert.deepEqual(prior,jewel(active.nodes.find(p=>p.n===-1)));
  for(const [width,height] of [[390,844],[844,390],[1826,1315]]){
    const {get,nodes}=render(dormant,{wide:true,width,height,pitch:.48});
    assert.equal(nodes.filter(p=>p.lamp).length,5);
    for(const p of nodes){
      assert.equal(!!p.lamp,p.n<0);
      if(p.faceDown)assert.ok(!p.watchRect && !p.rect);
    }
    assert.equal(pick(nodes,get(-1).lamp.x,get(-1).lamp.y),get(-1));
  }
  const {get,words}=render(sceneAt(0,{'-1':8,1:0},true),{zoom:.8});
  assert.equal(jewel(get(-1)).mesh,prior.mesh);
  assert.equal(jewel(get(-1)).alpha,1);
  assert.notEqual(jewel(get(1)).mesh,prior.mesh);
  assert.equal(words.find(w=>w.s==='The Architect').color,'#d7b4ff');
  assert.equal(words.find(w=>w.s==='The Seer').color,'#ffe59b');
  delete world.sample.slot[-1];
  assert.ok(!render(snapshot([]),{zoom:.8}).get(-1).lamp);
});
test('The Guide and separate name both select the Path at either pixel density',()=>{
  for(const ratio of [1,2]){
    const {nodes,words,v,get}=render(sceneAt(),{ratio,zoom:.8});
    const p=get(1), projected=guidePoint(v,p);
    assert.equal(p.lamp.x,projected.x);
    assert.equal(p.lamp.y,projected.y);
    checkName(v,p);
    checkPath(v,p);
    assert.ok(separate(p.rect,p.watchRect));
    assert.equal(words.filter(a=>a.s==='The Seer').length,1);
    assert.equal(words.find(a=>a.s==='The Waystone').y,p.rect.py);
    for(const rect of [p.rect,p.watchRect])assert.equal(pick(nodes,rect.px,rect.py),p);
    assert.equal(pick(nodes,p.lamp.x,p.lamp.y),p);
    assert.ok(!get(0).lamp && !get(0).watchRect);
  }
});
test('Every island keeps its ambient color independently of a waiting Guide',()=>{
  // Cover all 16 Paths, both thresholds, Origin and a still-hidden Dark Path.
  const hidden=sceneAt().nodes.find(p=>!p.found);
  const sample=world.sample;
  sample.journey='9/9';
  for(let n=-8;n<=8;n++)if(n){
    sample.seen[n]=true;
    sample.map[n]=n<0?n+8:n+7;
  }
  const {nodes}=snapshot([]);
  assert.equal(nodes.length,19);
  for(const p of [...nodes,hidden]){
    const empty={...p,watcher:null};
    const occupied={...p,watcher:p.watcher||'Seer'};
    const stone=item(empty);
    assert.match(stone.ambient,/^#[0-9a-f]{6}$/i,p.title);
    assert.deepEqual(stone,item(occupied));
    assert.equal(guideItem(empty,stone),null);
  }
});
test('A waiting Guide rises by the chosen distance, including the 50 cm default',()=>{
  const defaults=world.CelestialProfile.data;
  assert.equal(defaults.floatGap,50);
  const scene=sceneAt(1,{1:0},true);
  const node=scene.nodes.find(p=>p.n===1),stone=item(node);
  const g=guideItem(node,stone);
  assert.ok(g.mesh.length && g.mesh.length%30===0);
  assert.ok(g.mesh.some((value,i)=>i%10===9 && value>0));
  try {
    defaults.floatGap=0;
    const nearest=guideItem(node,stone);
    assert.ok(nearest.y>stone.y && nearest.alpha>0);
    assert.ok(Math.abs(g.y-nearest.y-50*cm)<1e-6);
    defaults.floatGap=80;
    assert.ok(Math.abs(guideItem(node,stone).y-nearest.y-80*cm)<1e-6);
  } finally {defaults.floatGap=50}
});
test('The Guide stays above the center during reveal and never bobs with its glow',()=>{
  const {tiles}=world.CelestialProfile.data;
  const scene=sceneAt(1,{1:0},true);
  scene.nodes.find(p=>p.n===1).kind=10; // Cloud’s Edge
  try {
    for(const [yaw,pitch,zoom,scale,amount] of [
      [.39,.23,.95,100,1],[-.75,.23,.75,125,1],[.75,.35,1.2,70,1],[.12,.28,.8,125,.7]
    ]){
      tiles[1]={across:23,up:8,depth:-18,scale};
      const {v,get,paint}=render(scene,{yaw,pitch,zoom,reveals:new Map([[1,amount]])});
      const p=get(1),stone=item(p,amount),guide=guideItem(p,stone),point=guidePoint(v,p,amount);
      assert.equal(guide.x,stone.x);
      assert.equal(guide.z,stone.z);
      assert.ok(guide.y>stone.y);
      assert.equal(p.lamp.x,point.x);
      assert.equal(p.lamp.y,point.y);
      checkName(v,p);
      checkPath(v,p);
      const next=paint(1.5).find(n=>n.n===1);
      assert.equal(next.lamp.x,p.lamp.x);
      assert.equal(next.lamp.y,p.lamp.y);
      assert.deepEqual(next.watchRect,p.watchRect);
    }
  } finally {delete tiles[1]}
});
test('At low and steep angles the current Guide, its name and the Path remain visible and selectable',()=>{
  const scene=sceneAt(1,{1:0},true);
  for(const pitch of [.23,.96]){
    const {get,v,terrain,words,nodes}=render(scene,{pitch});
    const p=get(1),pt=guidePoint(v,p),guide=guideItem(p,item(p));
    assert.ok(p.primary);
    checkName(v,p);
    checkPath(v,p);
    const traveler=nodes.people[0];
    assert.ok(p.lamp.bottom<traveler.y-traveler.size,'Guide covers the traveler');
    assert.ok(pt.y<p.pt.y);
    assert.equal(p.lamp.x,pt.x);
    assert.equal(p.lamp.y,pt.y);
    assert.equal(words.filter(({s})=>s==='The Seer').length,1);
    assert.equal(words.filter(({s})=>s==='The Waystone').length,1);
    for(const box of [p.lamp,p.watchRect,p.rect])assert.equal(pick(nodes,box.px,box.py),p);
    // The jewel has a near face of its own. Its stone stays behind it.
    assert.ok(terrain.occluded(pt.x,pt.y,pt.depth));
    assert.ok(!terrain.occluded(pt.x,pt.y,pt.depth-.205*guide.scale));
    terrain(v,[item(p)]);
    assert.ok(!terrain.occluded(pt.x,pt.y,pt.depth));
  }
});
test('Overlays and short screens never push a hidden name to a different location',()=>{
  const scene=sceneAt(1,{1:0},true);
  for(const [width,height] of [[390,844],[680,360],[320,240]]){
    const opts={width,height,zoom:.8};
    const {get,v}=render(scene,opts),p=get(1);
    checkName(v,p);
    checkPath(v,p);
    const overlay={px:p.watchRect.px,py:p.watchRect.py,w:180,h:100};
    for(const hud of [{party:overlay},{tray:[overlay]}]){
      const covered=render(scene,{...opts,...hud}).get(1);
      assert.ok(!covered.watchRect);
    }
    // Pan the Guide above the viewport. Neither badge nor hit target sticks to it.
    const close=render(scene,{width,height,zoom:1.8,focusY:-2});
    const out=close.get(1),pt=guidePoint(close.v,out);
    assert.ok(pt.y<0);
    assert.ok(!out.watchRect && !out.lamp);
  }
});
test('Cinema keeps the visible Guide and drops every label',()=>{
  const {get,words}=render(sceneAt(),{cinema:true,zoom:.8});
  assert.ok(get(1).lamp && !get(1).watchRect);
  assert.equal(words.length,0);
});
test('Crowded map labels clear each stone, Guide, neighboring label and movable party',()=>{
  sceneAt();
  const sample=world.sample;
  sample.journey='5/9';
  for(let n=-4;n<9;n++)if(n){
    sample.seen[n]=sample.known[n]=true;
    sample.map[n]=n<0?n+4:n+7;
    sample.slot[n]=2;
  }
  const party={px:1700,py:210,w:230,h:300};
  const {nodes,get,v}=render(snapshot([]),{wide:true,width:1826,height:1315,party,pitch:.48});
  assert.equal(get(-4).watcher,'Weaver');
  assert.ok(get(-5).rect && get(9).rect);
  const placed=[party,...nodes.flatMap(p=>[p.bounds,p.lamp]).filter(Boolean)];
  for(const p of nodes){
    if(p.watcher)checkName(v,p);
    checkPath(v,p);
    for(const box of [p.watchRect,p.rect].filter(Boolean)){
      assert.ok(placed.every(b=>separate(b,box)),p.title);
      assert.equal(pick(nodes,box.px,box.py),p);
      placed.push(box);
    }
  }
});

test('A lone traveler on an empty deck stays on the same mark when tilting the camera',()=>{
  const scene=sceneAt(1,{},true);
  for(const pitch of [.23,.48,.90,Math.PI/3]){
    const {nodes,v}=render(scene,{pitch,width:520,height:360});
    const a=nodes.people[0], mark=project(v,seatAt(scene,0));
    assert.ok(Math.hypot(a.x-mark.x,a.y-mark.y)<1e-6);
    assert.ok(Math.abs(a.size/mark.q-1.47)<1e-6);
  }
});

test('Tilting either way keeps every traveler and shadow inside the deck and clear of the Guide',()=>{
  const scene=sceneAt(1,{1:8},true);
  for(let i=0;i<4;i++){
    if(i)scene.pawns.push({...scene.pawns[0],i});
    for(const yaw of [-.76,.39,.76])for(const pitch of [.23,.48,.80,Math.PI/3]){
      const {nodes,v,get}=render(scene,{yaw,pitch,width:520,height:360});
      const tile=get(1);
      assert.equal(nodes.people.length,i+1);
      for(const a of nodes.people){
        // Invert the projected foot position at the surface of the compass.
        const right=(a.x-v.cx)/a.q;
        const front=((a.y-v.cy)/a.q+.025*Math.cos(pitch))/Math.sin(pitch);
        const x=right*Math.cos(yaw)-front*Math.sin(yaw);
        const z=right*Math.sin(yaw)+front*Math.cos(yaw);
        assert.ok(Math.max(Math.abs(x),Math.abs(z))<=1.061,'foot outside the safe margin');
        assert.ok(Math.hypot(a.ground.x-a.x,a.ground.y-a.y)<1e-6);
        assert.ok(separate({px:a.x,py:a.y-.5*a.size,w:.69*a.size,h:1.1*a.size},tile.lamp));
      }
    }
  }
});

test('At maximum tilt even a full island keeps its long Guide name and clickable jewel',()=>{
  const scene=sceneAt(1,{1:8},true);
  for(let i=0;i<4;i++){
    if(i)scene.pawns.push({...scene.pawns[0],i});
    for(const [width,height] of [[390,844],[1280,720]]){
      const {v,get,nodes}=render(scene,{width,height,pitch:Math.PI/3,zoom:.78});
      const p=get(1);
      assert.equal(p.watcher,'Architect');
      checkName(v,p);checkPath(v,p);
      assert.ok(p.lamp.bottom<p.pt.y && Math.abs(p.lamp.x-p.pt.x)<1e-5);
      for(const a of nodes.people){
        const actor={px:a.x,py:a.y-.5*a.size,w:.69*a.size,h:1.1*a.size};
        assert.ok(separate(actor,p.watchRect) && separate(actor,p.lamp));
      }
      assert.equal(pick(nodes,p.watchRect.px,p.watchRect.py),p);
      assert.equal(pick(nodes,p.lamp.x,p.lamp.y),p);
    }
  }
});
