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
  pathHover=null,cinema=false,ratio=1,zoom=1,width=1280,height=720,wide=false,party=null,tray=null,
  yaw=.39,pitch=.23,focusY=0,reveals=new Map()
}={}) {
  const words=[];
  const ctx={globalAlpha:1,measureText:s=>({width:s.length*7*ratio}),
    fillText:(s,x,y)=>words.push({s,x,y,color:ctx.fillStyle}),createRadialGradient:()=>({addColorStop(){}}),
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData(){}};
  for(const k of ['clearRect','fillRect','ellipse','fill','stroke','save','restore','beginPath','closePath','lineTo','moveTo','roundRect','translate','scale'])ctx[k]=()=>{};
  const focal=1.7*height*ratio;
  const camera=wide?world.CelestialScene.frame(scene,true,yaw,pitch,zoom,width*ratio,height*ratio):
    {center:scene.here,yaw,pitch,focal,focusY,distance:1.7/(.126*zoom)};
  const v=view(camera,width*ratio,height*ratio);
  Object.assign(v,{pathHover,cinema,wide,party,tray,pixel:ratio,safeRight:party?240*ratio:0,safeBottom:tray?height*ratio*.27:0});
  const motions=scene.pawns.map((p,i)=>({from:seatAt(scene,i),walk:1,moved:false,facing:1}));
  const terrain=world.CelestialSoftware({getContext:()=>ctx});
  const surface={front:ctx,sky:ctx,terrain};
  const paint=(time,redraw=false)=>draw(surface,v,scene,{motions,reveals},time,[0],redraw);
  const nodes=paint(0,true);
  for(const p of nodes){
    assert.equal(!!p.caption,!!p.rect,'Path caption and hit area disagree at '+p.n);
    assert.equal(!!p.watchCaption,!!p.watchRect,'Guide caption and position disagree at '+p.n);
    if(p.watchCaption){
      assert.ok(!wide && !cinema && p.watcher!=='?' && p.found);
      assert.equal(p.watchCaption.text,'The '+p.watcher);
      assert.equal(p.watchCaption.opacity,p.nameOpacity??1);
      assert.ok(!words.some(w=>w.s===p.watchCaption.text),'duplicate Guide name on canvas');
    }
    if(!wide && p.caption)assert.equal(p.caption.text,'','standalone Path name outside the map at '+p.n);
  }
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
function checkTrails(scene,expected,persistent,wide=false) {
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
  for(const hover of [null,...expected,scene.here,null]){
    for(const p of scene.nodes)p.hover=p.n===hover;
    ends.length=0;
    const nodes=paint(hover===null?0:1.2);
    // Every route keeps its arrow. A hovered route draws last, without
    // duplicating or removing any of the always-visible strokes.
    const trails=persistent.filter(n=>n!==hover);
    if(expected.includes(hover))trails.push(hover);
    assert.deepEqual(ends,trails,'trail preview, hover='+hover);
    assert.deepEqual([...nodes].filter(p=>p.moveArrow).map(p=>p.n).sort((a,b)=>a-b),expected);
    for(const p of nodes)if(p.moveArrow){
      const {px,py,h}=p.moveArrow;
      assert.ok(py<p.bounds.top,p.title);
      if(p.lamp && !p.found){
        // An anonymous jewel floats above the arrow, which points at the mist.
        assert.equal(px,p.pt.x);
        assert.ok(py>p.lamp.bottom && py<p.pt.y,p.title);
      }else if(p.lamp)assert.ok(py+h/2<p.lamp.top,p.title);
      assert.equal(pick(nodes,px,py),p);
    }
  }
}
test('Dawn’s Passage, Radiance and the Wanderer light every forward route on a modified or natural six',()=>{
  sceneAt(-2,{1:8,'-2':5},true);
  vm.runInContext(`
    s.log=[]; s.map[-2]=Path.SunrisePass; s.seen={0:true,1:true,'-2':true};
    me().h=[Guide.Wanderer,Guide.Shepherd]; resetSpread(Sky.Radiance); begin();
  `,world);
  world.roll([5,2]); // Attuned gives a total of six, without the natural-six step.
  checkTrails(snapshot(world.routes().filter(r=>!r.block)),[-4,-3,-1,0,1,2],[-1,0,1,2]);
  world.roll([6,2]);
  checkTrails(snapshot(world.routes().filter(r=>!r.block)),[-5,-4,-3,-1,0,1,2,3],[-1,0,1,2,3]);
});
test('Fall and Hard Fall show the forced landing before hover in follow and map views',()=>{
  sceneAt(0,{'-1':8,'-2':5});
  vm.runInContext('s.log=[]; me().h=[Guide.Shepherd]; resetSpread(); begin()',world);
  for(const [dark,landing] of [[5,-1],[6,-2]]){
    world.roll([2,dark]);
    const scene=snapshot(world.routes().filter(r=>!r.block));
    for(const wide of [false,true])checkTrails(scene,[landing],[landing],wide);
  }
});
test('Eight-step Waystone trail crosses the viewport with either or both islands offscreen',()=>{
  sceneAt(0,{8:1},true);
  vm.runInContext(`
    s.journey='9/9';s.log=[];s.map={};s.seen={0:true};
    for(let n=1;n<=8;n++){
      s.map[n]=n===8?Path.TempleOfReturn:n+8;
      s.map[-n]=n-1;s.seen[n]=true;
    }
    begin();roll([5,2]);
  `,world);
  const waystone=world.routes().find(r=>r.x===8 && !r.block);
  assert.ok(waystone);
  const scene=snapshot([waystone]);
  scene.nodes.find(p=>p.n===8).hover=true;
  const {v,ctx,paint}=render(scene,{width:740,height:500,zoom:1.7,yaw:0,pitch:.39});
  const vertices=[];
  let line=[];
  ctx.beginPath=()=>{line=[]};
  ctx.moveTo=ctx.lineTo=(x,y)=>line.push([x,y]);
  ctx.stroke=()=>{if(ctx.strokeStyle==='#fffef4' && line.length>10)vertices.push(line)};
  const at=(n,yaw)=>{
    [v.x,v.y,v.z]=world.CelestialScene.worldPoint(n);
    v.yaw=yaw;
    vertices.length=0;
    const nodes=paint(1,true);
    assert.equal(vertices.length,1,'missing trail while centered on '+n);
    const points=vertices[0];
    assert.ok(points.flat().every(Number.isFinite));
    assert.ok(points.some(([x,y])=>x>=0 && x<=v.width && y>=0 && y<=v.height));
    return nodes.filter(p=>p.n===0 || p.n===8).map(p=>p.n).join(',');
  };
  assert.equal(at(0,0),'0');
  assert.equal(at(4,0),'');
  assert.equal(at(8,0),'8');
  assert.equal(at(0,-.71),'0');
  assert.equal(at(8,.71),'8');
  v.cinema=true;vertices.length=0;paint(1.2);
  assert.equal(vertices.length,0);
});
// Count just the glint at the modeled flame or lens, independent of all
// other Guide, island and sky lights on the drawing surface.
const watchPoints=[[-1,0,[-.84,1.57,-.96]],[1,9,[-.833,.893,-1.087]]];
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
test('Radiance keeps only the selected mist glowing through Quiet and the Guide offering',()=>{
  sceneAt(0,{});
  world.sample.seen={0:true};
  function lights(scene){
    const {ctx,paint,get}=render(scene,{cinema:true,zoom:.62});
    const selected=get(1),other=get(2);
    assert.equal(selected.found,false);
    assert.equal(selected.kind,'unknown');
    assert.ok(!selected.can && !selected.caption && !selected.moveArrow);
    const lit=[];
    ctx.createRadialGradient=(x,y)=>{
      for(const p of [selected,other]){
        if(x===p.pt.x && y===p.pt.y-p.pt.q*.25)lit.push(p.n);
      }
      return {addColorStop(){}};
    };
    paint(.5);
    return lit;
  }
  const confirmation=snapshot([]);
  confirmation.offerTarget=1;
  assert.deepEqual(lights(confirmation),[1]);
  assert.deepEqual(lights(snapshot([])),[],'unselected mist stays unlit without a legal route');
  Object.assign(world.sample,{phase:'offer',to:1});
  assert.deepEqual(lights(snapshot([])),[1]);
});
test('Ambient light stays fixed on either side of Origin as particles move',()=>{
  const scene=sceneAt(0,{},true);
  const {ctx,v,get}=render(scene);
  const lights=[],points=[];
  ctx.createRadialGradient=(...args)=>{lights.push(args);return {addColorStop(){}}};
  ctx.moveTo=(x,y)=>points.push([x,y]);
  const sample=t=>{
    for(const n of [-1,0,1]){
      const node=get(n);
      world.CelestialArt.islandLight(ctx,v,node,t);
      world.CelestialArt.islandGlow(ctx,v,item(node),node,t);
    }
    return {lights:lights.splice(0),points:points.splice(0)};
  };
  const a=sample(.4),b=sample(3.1);
  assert.ok(a.lights.length>12);
  assert.deepEqual(a.lights,b.lights);
  assert.notDeepEqual(a.points,b.points);
});
test('Hovering jewels clear the underside throughout their cycle as the camera turns',()=>{
  for(const n of [-5,-1,0,1,5]){
    const scene=sceneAt(n,{},true);
    scene.nodes=scene.nodes.filter(p=>p.n===n);
    for(const [yaw,pitch] of [[.39,.48],[-.66,.23],[.68,.92]]){
      const {ctx,terrain,paint}=render(scene,{yaw,pitch,width:760,height:520});
      const points=[];
      let visible=0;
      ctx.beginPath=()=>{points.length=0};
      ctx.moveTo=ctx.lineTo=(x,y)=>points.push([x,y]);
      ctx.fill=()=>{
        // Only the outer diamond has four corners in the base crystal color.
        if(points.length!==4 || ctx.globalAlpha<.05 ||
           !['#5f538f','#24606a','#965847'].includes(ctx.fillStyle))return;
        const cx=points[0][0],cy=points[1][1];
        // Sample just inside the tips to allow for subpixel antialiasing.
        const covered=points.filter(([x,y])=>terrain.occluded(
          x+(cx-x)*.1,y+(cy-y)*.1,1e6)).length;
        if(covered===4)return; // A gem behind the island is naturally hidden.
        assert.equal(covered,0,scene.nodes[0].title+' clips a jewel at pitch '+pitch);
        visible++;
      };
      for(let frame=0;frame<=36;frame++)paint(frame*.25);
      if(pitch===.48)assert.ok(visible>0,scene.nodes[0].title+' lost all its jewels');
    }
  }
});
test('The Beacon and Stargazer’s Point light with a traveler and offer a clickable Stay arrow',()=>{
  for(const [n,kind,local] of watchPoints){
    sceneAt(n,{[n]:0},true);
    world.sample.map[n]=kind;
    Object.assign(world.sample,{phase:'after',dice:[5,2],rolled:true});
    const stay=world.stayReason([]);
    assert.equal(stay,kind===0?'Keep watch':'Stargaze');
    const scene=snapshot([{x:n,stay}]);
    const view=render(scene,{zoom:.8,pitch:.48});
    const lights=meterWatch(view,n,local);
    for(const shot of [view,render(scene,{wide:true}),render(scene,{width:390,height:740,zoom:.5})]){
      const platform=shot.get(n),arrow=platform.moveArrow;
      assert.ok(arrow && arrow.py<platform.bounds.top);
      assert.equal(pick(shot.nodes,arrow.px,arrow.py),platform);
      assert.equal(platform.caption?.subtitle||'','');
    }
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
test('The brazier and carved star follow eligible keepers between turns and as Transcendence changes',()=>{
  const {Fool,Transcendence}=vm.runInContext('({Fool:Guide.Fool,Transcendence:Sky.Transcendence})',world);
  for(const [n,kind,local] of watchPoints){
    sceneAt(0,{[n]:0},true);
    const s=world.sample;
    s.map[n]=kind;
    s.p.push({x:n,h:[Fool],name:'Pearl'},{x:0,h:[],name:'Iris'});
    const scene=snapshot([]);
    const view=render(scene,{zoom:.8,pitch:.48});
    const lights=meterWatch(view,n,local);
    let skyLinks=0;
    view.ctx.stroke=()=>{if(view.ctx.strokeStyle==='#bff8ff')skyLinks++};
    const check=(expected,reason)=>{
      Object.assign(scene,snapshot([]));
      skyLinks=0;
      assert.equal(lights(.6,true),expected,reason);
      assert.equal(skyLinks,kind===9?expected:0,'constellation visibility: '+reason);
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
test('Only the map shows standalone Path names, while a hovered deck keeps its reading anchor',()=>{
  const scene=sceneAt(0,{1:0,'-1':8},true);
  for(const pathHover of [null,0,-1,1]){
    const {nodes,get,v}=render(scene,{zoom:.75,pathHover});
    for(const p of nodes){
      assert.equal(!!p.rect,p.n===pathHover);
      if(p.rect)checkCaption(v,p);
    }
    assert.ok(get(1).watchRect && get(-1).watchRect);
  }
  const map=render(scene,{wide:true});
  for(const n of [-1,0,1])checkCaption(map.v,map.get(n));
  for(const p of map.nodes)if(p.faceDown)assert.ok(!p.rect);
});
test('Stay, Guardian and Martyr decisions retain action cues without standalone names',()=>{
  sceneAt(0,{},true);
  const scene=snapshot([{x:0,stay:'Stay'}]);
  scene.pawns.push({...scene.pawns[0],i:1,name:'Pearl'});
  for(const options of [{zoom:.65},{wide:true},{width:390,height:740,zoom:.5},{width:844,height:390,zoom:.52}]){
    const {nodes,get}=render(scene,options);
    const platform=get(0),arrow=platform.moveArrow;
    assert.ok(arrow);
    assert.equal(arrow.px,platform.pt.x);
    assert.ok(arrow.py<platform.bounds.top);
    assert.ok(nodes.people.every(a=>arrow.py<a.y-a.size));
    assert.equal(pick(nodes,arrow.px,arrow.py),platform);
    assert.equal(platform.caption?.subtitle||'','');
    assert.equal(!!platform.rect,!!options.wide);
    assert.ok(nodes.every(p=>p===platform || !p.moveArrow));
  }
  assert.ok(!render(scene,{cinema:true}).get(0).moveArrow);
  for(const [phase,to,catchAt] of [['offer',1,null],['catch',-2,-1]]){
    Object.assign(world.sample,{phase,to,catchAt});
    const {get}=render(snapshot([]),{zoom:.65});
    assert.equal(get(to).caption.subtitle,phase==='offer'?'Offer a guide':'Landing');
    if(phase==='offer'){
      for(const options of [{wide:true},{width:390,height:740,zoom:.5},{width:844,height:390,zoom:.52}]){
        const {get,v}=render(snapshot([]),options);
        const destination=get(to);
        assert.equal(destination.caption?.subtitle,'Offer a guide');
        assert.ok(destination.rect.px+destination.rect.w/2<=v.width);
      }
    }
    if(catchAt){
      assert.equal(get(catchAt).cue,'Catch','the island still glows');
      assert.ok(!get(catchAt).caption?.subtitle,'the Guardian prompt replaces the Catch label');
    }
    assert.ok(!get(0).rect);
  }
});
test('Movement and Architect keep targets clear in follow view and named on the map',()=>{
  sceneAt(0,{1:0,'-1':8},true);
  const move=snapshot([{x:-1},{x:1}]);
  let architect;
  world.architectPick={first:null,targets:new Set([-1,1])};
  try{architect=snapshot([])}finally{world.architectPick=null}
  for(const scene of [move,architect]){
    for(const zoom of [1,.32]){
      const {nodes,get,words}=render(scene,{zoom});
      assert.ok(nodes.every(p=>!p.rect));
      for(const n of [-1,1]){
        assert.ok(get(n).can);
        assert.equal(!!get(n).moveArrow,scene===move);
        assert.equal(pick(nodes,get(n).pt.x,get(n).pt.y),get(n));
      }
      assert.ok(!visibleText(nodes,words).some(s=>/Dark I|Light I|EQUILIBRIUM|steps?|Move|Offer Guide|The Waystone|Echoing Depths/i.test(s)));
    }
    const hover=render(scene,{zoom:.75,pathHover:1});
    checkPath(hover.v,hover.get(1));
    assert.ok(!hover.get(-1).rect);
    const map=render(scene,{wide:true});
    for(const n of [-1,0,1]){
      checkCaption(map.v,map.get(n));
      assert.equal(map.get(n).caption.subtitle,'');
    }
  }
});
test('Only discovered map names appear and clear the movement ring during its pulse',()=>{
  sceneAt(0,{'-1':8});
  const scene=snapshot([{x:-1},{x:1}]);
  for(const pitch of [.23,.48,.96]){
    const {get,paint,v}=render(scene,{wide:true,pitch,zoom:.72});
    const peak=paint(Math.PI/6.6);
    for(const n of [-1,1]){
      const p=get(n);
      if(!p.found){
        assert.ok(!p.rect && !p.caption && p.moveArrow);
        assert.ok(!peak.find(node=>node.n===n).rect);
        continue;
      }
      checkCaption(v,p);
      const radius=p.pt.q*(p.found?1.58:1.23)*Math.max(.31,Math.min(.75,Math.sin(pitch)));
      assert.ok(p.rect.py-p.rect.h/2>p.pt.y+radius*1.17,p.title+' at '+pitch);
      assert.deepEqual(peak.find(node=>node.n===n).rect,p.rect);
    }
  }
});
test('Retrace adds only the hovered trail alongside the forward route on the map',()=>{
  sceneAt(1,{1:8},true);
  vm.runInContext(`
    s.log=[]; me().h=[Guide.Shepherd]; resetSpread();
    for(let n=-1;n>=-5;n--){s.seen[n]=true;s.map[n]=-n}
    begin(); roll([5,2]);
  `,world);
  const choices=world.routes().filter(r=>!r.block);
  assert.equal(choices.filter(r=>r.travel==='Retrace').length,5);
  checkTrails(snapshot(choices),[-5,-4,-3,-2,-1,0,2],[2],true);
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
// Both Guide and Path names are projected into HTML.
function visibleText(nodes,words) {
  const text=words.map(w=>w.s);
  for(const p of nodes){
    if(p.caption)text.push(p.caption.text.replaceAll('\n',' '),p.caption.subtitle);
    if(p.watchCaption)text.push(p.watchCaption.text);
    if(p.caption?.guide)text.push(p.caption.guide);
  }
  return text;
}
function checkCaption(v,p) {
  assert.ok(p.rect && p.caption,'missing Path anchor on '+p.title);
  assert.equal(p.caption.text.replaceAll('\n',' '),v.wide?p.title:'');
  assert.equal(p.caption.tone,p.n<0?'#d7b4ff':p.n>0?'#ffe3a1':'#95ffde');
  if(v.wide)assert.equal(p.caption.opacity,1);
  inFrame(v,p.rect);
}
function checkPath(v,p) {
  checkCaption(v,p);
  assert.ok(p.rect.py-p.rect.h/2>p.bounds.bottom,'reading anchor belongs below '+p.title);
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
  const {get,words,nodes}=render(before,{zoom:.9,pathHover:-1});
  const text=visibleText(nodes,words);
  assert.ok(get(-1).lamp);
  assert.ok(!get(-1).watchRect && !text.some(s=>/Guide|awaits|waits/i.test(s)));
  assert.ok(!text.some(s=>s.includes('Architect')||s.includes('Echoing Depths')||s.includes('Dark I')));
  const known=sceneAt(0,{1:0,'-1':8},true);
  assert.equal(known.nodes.find(p=>p.n===-1).watcher,'Architect');
  // Zoom out enough to include the full-size revealed island and its name.
  assert.equal(render(known,{zoom:.9}).get(-1).watchCaption.text,'The Architect');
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
  const {get}=render(sceneAt(0,{'-1':8,1:0},true),{zoom:.8});
  assert.equal(jewel(get(-1)).mesh,prior.mesh);
  assert.equal(jewel(get(-1)).alpha,1);
  assert.notEqual(jewel(get(1)).mesh,prior.mesh);
  assert.equal(get(-1).watchCaption.tone,'#d7b4ff');
  assert.equal(get(1).watchCaption.tone,'#ffe3a1');
  delete world.sample.slot[-1];
  assert.ok(!render(snapshot([]),{zoom:.8}).get(-1).lamp);
});
test('The jewel and Path are separate targets and the Guide name is plain text at either pixel density',()=>{
  for(const ratio of [1,2]){
    const {nodes,words,v,get}=render(sceneAt(),{pathHover:1,ratio,zoom:.8});
    const p=get(1), projected=guidePoint(v,p);
    assert.equal(p.lamp.x,projected.x);
    assert.equal(p.lamp.y,projected.y);
    checkName(v,p);
    checkPath(v,p);
    assert.ok(separate(p.rect,p.watchRect));
    assert.equal(visibleText(nodes,words).filter(s=>s==='The Seer').length,1);
    assert.ok(!words.some(a=>a.s==='The Waystone'),'canvas exposes a standalone Path name');
    assert.equal(pick(nodes,p.rect.px,p.rect.py),p);
    assert.equal(pick(nodes,p.watchRect.px,p.watchRect.py),null);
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
      const {v,get,paint}=render(scene,{pathHover:1,yaw,pitch,zoom,reveals:new Map([[1,amount]])});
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
test('At low and steep angles the Guide name stays visible while only the jewel and Path are selectable',()=>{
  const scene=sceneAt(1,{1:0},true);
  for(const pitch of [.23,.96]){
    const {get,v,terrain,words,nodes}=render(scene,{pathHover:1,pitch});
    const p=get(1),pt=guidePoint(v,p),guide=guideItem(p,item(p));
    assert.ok(p.primary);
    checkName(v,p);
    checkPath(v,p);
    const traveler=nodes.people[0];
    assert.ok(p.lamp.bottom<traveler.y-traveler.size,'Guide covers the traveler');
    assert.ok(pt.y<p.pt.y);
    assert.equal(p.lamp.x,pt.x);
    assert.equal(p.lamp.y,pt.y);
    assert.equal(visibleText(nodes,words).filter(s=>s==='The Seer').length,1);
    assert.ok(!visibleText(nodes,words).includes('The Waystone'));
    for(const box of [p.lamp,p.rect])assert.equal(pick(nodes,box.px,box.py),p);
    assert.equal(pick(nodes,p.watchRect.px,p.watchRect.py),null);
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
    const opts={pathHover:1,width,height,zoom:.8};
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
  const {get,words,nodes}=render(sceneAt(),{cinema:true,zoom:.8});
  assert.ok(get(1).lamp && !get(1).watchRect);
  assert.equal(visibleText(nodes,words).length,0);
});
test('Crowded map labels clear each stone, Guide, neighboring label and movable party',()=>{
  sceneAt();
  const sample=world.sample;
  sample.journey='5/9';
  // Both thresholds have been reached, so their labels need room too.
  sample.known[-5]=true;
  sample.slot[9]=1;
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
    if(p.watcher){
      assert.ok(p.lamp && !p.watchRect);
      assert.equal(p.caption.guide,'The '+p.watcher);
    }
    checkPath(v,p);
    for(const box of [p.watchRect,p.rect].filter(Boolean)){
      assert.ok(placed.every(b=>separate(b,box)),p.title);
      assert.equal(pick(nodes,box.px,box.py),p);
      placed.push(box);
    }
  }
});

test('Guide names stay the same when the pointer moves over either jewel',()=>{
  const scene=sceneAt(0,{'-1':8,1:0},true);
  const {get,words,paint}=render(scene,{zoom:.8});
  for(const [n,label] of [[-1,'The Architect'],[1,'The Seer']]){
    const node=scene.nodes.find(p=>p.n===n);
    const base=get(n);
    assert.equal(base.watchCaption.text,label);
    node.guideHover=true;
    const hovered=paint(.5).find(p=>p.n===n);
    assert.deepEqual(hovered.watchCaption,base.watchCaption);
    assert.deepEqual(hovered.watchRect,base.watchRect);
    assert.ok(!words.some(w=>w.s===label));
    node.guideHover=false;
  }
});
test('All four corners of square Origin follow its projected deck',()=>{
  const scene=sceneAt();
  for(const yaw of [-.63,.1,.61]){
    const {v,nodes}=render(scene,{yaw,pitch:.69,zoom:.72});
    for(const x of [-1.39,1.39])for(const z of [-1.39,1.39]){
      const pt=project(v,[x,0,z]);
      assert.equal(pick(nodes,pt.x,pt.y)?.n,0);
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
      const {v,get,nodes}=render(scene,{pathHover:1,width,height,pitch:Math.PI/3,zoom:.78});
      const p=get(1);
      assert.equal(p.watcher,'Architect');
      checkName(v,p);checkPath(v,p);
      assert.ok(p.lamp.bottom<p.pt.y && Math.abs(p.lamp.x-p.pt.x)<1e-5);
      for(const a of nodes.people){
        const actor={px:a.x,py:a.y-.5*a.size,w:.69*a.size,h:1.1*a.size};
        assert.ok(separate(actor,p.watchRect) && separate(actor,p.lamp));
      }
      assert.equal(pick(nodes,p.watchRect.px,p.watchRect.py),null);
      assert.equal(pick(nodes,p.lamp.x,p.lamp.y),p);
    }
  }
});

test('Benevolence opens on the occupied compass and dissolves into rising light',()=>{
  const scene=sceneAt(1,{},true);
  const path=scene.nodes.find(p=>p.n===1);
  path.kind=vm.runInContext('Path.GlassRidge',world);
  const {ctx,paint,v,terrain}=render(scene,{width:680,height:460,yaw:-.42,pitch:.56});
  const samples=[];
  ctx.createRadialGradient=(x,y)=>({addColorStop(at,color){
    if(!at)samples.push({x,y,color});
  }});
  const blooms=(t,color='#ffd369')=>{
    samples.length=0;
    paint(t);
    return samples.filter(p=>p.color===color);
  };
  assert.equal(blooms(1.62).length,0,'a snapshot cannot start an animation');
  scene.blessing={n:1,start:1000,duration:1150};
  assert.equal(blooms(.96).length,0);
  assert.ok(blooms(1.62).length>=5,'most of the compass remains visible behind the rocks');
  terrain.occluded=()=>false;
  const buds=blooms(1.62);
  assert.equal(buds.length,8,'only the eight large points of one compass light up');
  const stone=item(path);
  const east=project(v,[stone.x+1.2*stone.scale,stone.y+.14*stone.scale,stone.z]);
  assert.ok(Math.hypot(east.x-buds[0].x,east.y-buds[0].y)<.2,'buds follow the projected rim');
  assert.ok(blooms(1.78,'#ffc451').length>=12,'motes follow the bud pulse');
  assert.equal(blooms(2.16).length,0);
  assert.equal(blooms(2.16,'#ffc451').length,0);
  terrain.occluded=()=>true;
  assert.equal(blooms(1.62).length,0);
  assert.equal(blooms(1.78,'#ffc451').length,0);
});

test('Path accents follow the scenery and fade behind solid terrain',()=>{
  const Path=vm.runInContext('Path',world);
  function measure(kind,watcher=null){
    const n=kind<=Path.WeepingWillow?-1:1,scene=sceneAt(n,{},true);
    scene.nodes=scene.nodes.filter(p=>p.n===n);
    Object.assign(scene.nodes[0],{kind,watcher});
    const {ctx,paint,terrain}=render(scene,{width:680,height:460,pitch:.5});
    const samples=[];
    const gradient=ctx.createRadialGradient;
    ctx.createRadialGradient=(x,y,...args)=>{
      const brush=gradient(x,y,...args);
      brush.addColorStop=(stop,ink)=>{if(!stop)samples.push({x,y,ink})};
      return brush;
    };
    ctx.fill=()=>samples.push({ink:ctx.fillStyle});
    ctx.stroke=()=>samples.push({ink:ctx.strokeStyle});
    return (t,ink,blocked=false)=>{
      samples.length=0;
      if(blocked)terrain.occluded=()=>true;
      paint(t);
      return samples.filter(sample=>sample.ink===ink);
    };
  }
  const dawn=measure(Path.SunrisePass);
  const sun=dawn(3.64,'#ffb352'),last=dawn(5.53,'#ffb352');
  assert.equal(sun.length,1);
  assert.equal(last.length,1);
  assert.ok(sun[0].y<last[0].y,'light runs down the steps');
  assert.equal(measure(Path.TempleOfReturn)(.4,'#66ffdf').length,0);
  assert.equal(measure(Path.TempleOfReturn,'Seer')(.4,'#66ffdf').length,1);
  const pebble=measure(Path.GlassRidge);
  assert.equal(pebble(.25,'#b58054').length,0);
  assert.equal(pebble(2.8,'#b58054').length,1);
  for(const [kind,ink,t,count] of [
    [Path.ShrineOfVows,'#ff9b33',.3,2],
    [Path.EchoCave,'#a6f8ff',.4,1],
    [Path.HallowedGrove,'#ffcca0',.35,6],
  ]){
    const sample=measure(kind);
    assert.equal(sample(t,ink).length,count,ink+' visible');
    assert.equal(sample(t,ink,true).length,0,ink+' occluded');
  }
});

test('The perched sparrow tilts its head and chirps without redrawing the platform',()=>{
  const scene=sceneAt(-1,{},true);
  scene.nodes=scene.nodes.filter(p=>p.n===-1);
  scene.nodes[0].kind=6;
  const {terrain,paint,ctx,get}=render(scene,{width:680,height:460,pitch:.52});
  const mesh=item(get(-1)).mesh,original=mesh.slice(),rig=world.CelestialIsland.sparrow(mesh);
  const frames=[];
  ctx.putImageData=image=>frames.push(image.data.slice());
  paint(.1,true);
  const idle=frames.pop();
  frames.length=0;
  paint(3.4);
  assert.equal(frames.length,0);
  const detail=terrain.detail;
  let beakGap=0;
  terrain.detail=(v,bird,rect)=>{
    assert.equal(bird.mesh.length,rig.end-rig.head);
    const tips=[];
    for(let j=rig.beak;j<rig.end;j+=10)if(mesh[j]<.15)tips.push(bird.mesh[j+1-rig.head]);
    beakGap=Math.max(...tips)-Math.min(...tips);
    detail(v,bird,rect);
  };
  paint(4.08);
  assert.ok(beakGap>.065);
  assert.equal(frames.length,1);
  assert.notDeepEqual(frames[0],idle);
  paint(5.4);
  assert.deepEqual(frames[1],idle);
  assert.equal(beakGap,0);
  paint(5.6);
  assert.equal(frames.length,2);
  assert.deepEqual(mesh,original);
});

test('Wind moves only revealed flags, with still cloth in reduced motion',()=>{
  for(const kind of [5,10,11]){
    const n=kind===5?-1:1,scene=sceneAt(n,{},true);
    scene.nodes=scene.nodes.filter(p=>p.n===n);
    scene.nodes[0].kind=kind;
    const {terrain,paint,get}=render(scene,{width:680,height:460,pitch:.5});
    const original=item(get(n)).mesh,before=original.slice(),frames=[];
    terrain.detail=(v,cloth,rect)=>frames.push(cloth.mesh.slice());
    paint(0,true);
    assert.equal(frames.length,0);
    paint(.25,true);paint(1.1);
    assert.equal(frames.length,2);
    assert.notDeepEqual(frames[0],frames[1]);
    paint(0);
    scene.nodes[0].found=false;
    paint(2,true);
    assert.equal(frames.length,2);
    assert.deepEqual(original,before);
  }
});

test('The dipping jewel and startled bird share one depth-tested inset at contact',()=>{
  const scene=sceneAt(-1,{'-1':8},true);
  scene.nodes=scene.nodes.filter(p=>p.n===-1);
  scene.nodes[0].kind=6;
  const {paint,terrain,motions,ctx}=render(scene,{pitch:.48,width:680,height:460});
  const detail=terrain.detail,frames=[];
  terrain.detail=(view,items,rect,slot)=>{
    if(Array.isArray(items))frames.push([items[0].mesh[1],items[1].y,rect]);
    detail(view,items,rect,slot);
  };
  ctx.transform=()=>{};
  scene.sparrow={n:-1,start:1000};
  motions[0].pose={angle:0,brace:0,compression:0,cradle:{dip:1,wave:1,recover:0}};
  paint(1,true);
  motions[0].pose.cradle={dip:.2,wave:2,recover:.5};
  paint(1.52);
  assert.equal(frames.length,2);
  assert.ok(frames[1][0]>frames[0][0]+.5 && frames[1][1]>frames[0][1]);
  assert.deepEqual(frames[0][2],frames[1][2]);
});
test('A rescue at Sparrow’s Rest flutters at contact, then restores the exact perched bird',()=>{
  const scene=sceneAt(-1,{},true);
  scene.nodes=scene.nodes.filter(p=>p.n===-1);
  scene.nodes[0].kind=6;
  for(const [yaw,pitch] of [[.39,.48],[-.63,.92]]){
    const {ctx,terrain,paint,v,get}=render(scene,{yaw,pitch,width:680,height:460});
    const stone=item(get(-1)),original=stone.mesh.slice();
    const frames=[],patches=[],detail=terrain.detail;
    ctx.putImageData=(image,x,y)=>frames.push({x,y,data:image.data.slice()});
    terrain.detail=(view,bird,rect)=>{
      patches.push({...bird,mesh:bird.mesh.slice(),rect});
      detail(view,bird,rect);
    };
    paint(.1,true);
    const idle=frames.pop().data;
    const nest=frames.pop().data;
    patches.length=0;
    paint(.4);
    scene.sparrow={n:1,start:500};
    paint(.6);
    scene.sparrow={n:-1,start:1000};
    paint(.98);
    assert.equal(frames.length,0,'no movement at rest, on another path, or before landing');
    paint(1);
    assert.equal(frames.length,2);
    const bare=frames[0].data;
    assert.notDeepEqual(bare,nest,'the original bird must leave the nest');
    frames.length=0;
    paint(1.55);
    paint(1.64);
    assert.equal(frames.length,2,'only the nest area is redrawn while fluttering');
    assert.notDeepEqual(frames[0].data,frames[1].data);
    const {mesh,rect}=patches[1];
    assert.ok(mesh[1]>patches[0].mesh[1]+.5,'the bird lifts into the air');
    for(let i=0;i<mesh.length;i+=10){
      const pt=project(v,[stone.x+mesh[i]*stone.scale,stone.y+mesh[i+1]*stone.scale,stone.z+mesh[i+2]*stone.scale]);
      assert.ok(pt.x>=rect.left && pt.x<=rect.right && pt.y>=rect.top && pt.y<=rect.bottom);
    }
    paint(2.41);
    assert.deepEqual(frames.at(-2).data,nest);
    assert.deepEqual(frames.at(-1).data,idle);
    assert.deepEqual(stone.mesh,original);
    frames.length=0;
    paint(2.6);
    assert.equal(frames.length,0);
  }
});
