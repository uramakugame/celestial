'use strict';
// Node regression tests for the production scene adapter and game rules.
// Use node --test work/game-tests/*.test.cjs or run this under tests/ in a checkout.
const {readFileSync,existsSync}=require('node:fs');
const {join}=require('node:path');
const {Script}=require('node:vm');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const root=existsSync(join(__dirname,'../match.js'))?join(__dirname,'..'):join(__dirname,'../full');
const {createMatch}=require(join(root,'match.js'));
const names=['cards','engine','actions','cues','table','storage','tutorial','scene-profile','islands','software','scene','travelers','world-art'];
const worldScript=readFileSync(join(root,'public/world.js'),'utf8');
const scripts=names.map(name=>readFileSync(join(root,'public',name+'.js'),'utf8'));
// table.js initializes its starfield immediately. Its DOM paint, audio and
// automatic focus are the only UI effects we need to isolate.
const noop=()=>{};
const document={
  body:{classList:{contains:()=>false}},
  querySelector:()=>({getContext:()=>({fillRect:noop}),focus:noop}),
  getElementById:()=>({open:false}),
};
const ctx={test,assert,structuredClone,createMatch,document,innerWidth:768,innerHeight:400,
  addEventListener:noop,journeyAudio:{play:noop},mayPlay:()=>true,online:null,localPlayEnabled:true};
ctx.window=ctx;
new Script([...scripts,'function initWorld(){'+worldScript+'\n}','('+suite.toString()+')()'].join('\n'),{filename:'scene-tests.js'}).runInNewContext(ctx);

function suite(){
  const {snapshot,frame,view,project,worldPoint,seatAt,item}=window.CelestialScene;
  const eq=assert.equal;
  const same=(a,b)=>assert.deepEqual(structuredClone(a),structuredClone(b));
  const names=['Ari','Sol','Kai','Luz'];
  const {Seer,Guardian,Shepherd,Architect,Fool,Wanderer}=Guide;
  const inspectNode=(scene,n)=>scene.nodes.find(t=>t.n===n);
  const visible=scene=>scene.nodes.map(t=>t.n);
  const revealed=scene=>scene.nodes.filter(t=>t.found).map(t=>t.n);
  const previewNums=scene=>scene.nodes.filter(t=>!t.found&&!t.faceDown).map(t=>t.n);
  const before=()=>JSON.stringify(s);
  render=(_cast,selection=null)=>{architectPick=selection;};
  travel=focusDecision=()=>{};
  let seed=4131;
  Math.random=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
  function start(journey='5/5',n=4) {
    historyStack=[];
    architectPick=null;
    online=lesson=practice=null;
    fresh(names.slice(0,n),journey);
    commands.reveal(s.spread.indexOf(Sky.Harmony));
  }
  function controlled(){
    start();
    // Keep 9 unique Guides across all fixture moves.
    [Seer,Guardian,Architect,Shepherd].forEach((k,i)=>s.p[i].h=[k]);
    [Fool,Wanderer,Guide.Martyr,Guide.Alchemist,Guide.Weaver].forEach((k,i)=>s.slot[-1-i]=k);
  }
  function read(options=pathChoices()){
    const saved=before();
    const scene=snapshot(options);
    eq(before(),saved,'scene mutated game state');
    eq(scene.pawns.length,s.p.length);
    same(visible(scene),boardNums());
    for(const t of scene.nodes){
      assert(!t.gate);
      eq(typeof t.faceDown,'boolean');
      if(t.found){eq(t.faceDown,false);continue;}
      eq(t.kind,'unknown');
      eq(t.title,loc(t.n));
      eq(t.watcher,slot(t.n)?'?':null);
      eq(item(t).alpha,t.faceDown ? .30 : .55);
      if(t.faceDown){
        eq(t.can,false);
        eq(t.cue,'');
        assert(!scene.focus.includes(t.n),'inactive Path changed camera focus');
      }else assert(t.can || t.cue==='Catch' || t.cue==='Landing');
    }
    same(scene.pawns.map(p=>p.n),s.p.map(p=>p.x));
    for(const [n,kind] of [[-darkLimit(),'precipice'],[lightLimit(),'summit']]){
      const node=inspectNode(scene,n);
      eq(node?.found,true,kind+' must be present before the first move');
      eq(node.kind,kind);
    }
    assert(scene.focus.every(x=>inspectNode(scene,x)));
    return scene;
  }
  function committed(n) {
    const t=inspectNode(read(),n);
    assert(t&&t.found&&t.kind!=='unknown','tile '+n+' was not revealed');
    return t;
  }
  function guarded(n){
    assert(n>0&&!slot(n));
    const source=boardNums().find(x=>x<0&&slot(x));
    if(source!==undefined) {
      s.slot[n]=s.slot[source];
      delete s.slot[source];
      s.known[source]=true;
    } else s.slot[n]=s.p.find(p=>p.h.length).h.pop();
    s.seen[n]=true;
  }
  function complete(journey) {
    start(journey);
    for(const n of boardNums()){
      s.seen[n]=true;
      if(n<0) s.known[n]=true;
      else if(n>0) guarded(n);
    }
    return read();
  }
  for(const journey of ['5/5','5/9','9/9']){
    test(journey+' shows every Path face down at opening, with only Origin and the thresholds revealed',()=>{
      start(journey);
      eq(s.seen[-darkLimit()],true);
      eq(s.seen[lightLimit()],true);
      const opening=read();
      same(revealed(opening),[-darkLimit(),0,lightLimit()]);
      same(previewNums(opening),[]);
      same(opening.nodes.filter(t=>t.faceDown).map(t=>t.n),boardNums().filter(isPath));
      const wide=paintScene(opening,1280,720,.3,.48,1,true);
      same(wide.map(p=>p.n).sort((a,b)=>a-b),boardNums());
      same(opening.focus,[0]);
      eq(inspectNode(opening,-darkLimit()).watcher,'?');
      eq(inspectNode(opening,lightLimit()).watcher,null);
      assert(opening.nodes.every(t=>!t.can));
      roll([5,2]);
      const local=read();
      same(revealed(local),revealed(opening));
      same(previewNums(local),pathChoices().filter(r=>!r.stay).map(r=>r.x).sort((a,b)=>a-b));
      for(const node of local.nodes.filter(t=>!t.found)){
        eq(node.can,!node.faceDown);
        eq(node.status,node.n<0?'Waiting':'Unguarded');
      }
      // Compare the local snapshot against the projection made after all
      // private cards and path IDs have been stripped by the room server.
      s=createMatch(names,s).view().game;
      same(read(),local);
    });
    for(const side of [-1,1]){
      test(journey+' '+(side===1?'Summit':'Precipice')+' remains the last island through landing, retreat, ending and reload',()=>{
        start(journey);
        const boundary=side===1?lightLimit():-darkLimit();
        const prior=boundary-side;
        const kind=side===1?'summit':'precipice';
        if(side===1) {
          for(let x=1;x<boundary;x++) guarded(x);
          // In longer games move the last unoffered Guide to the leader.
          if (!hand().length){
            const source=boardNums().find(x=>x<0&&slot(x));
            if(source!==undefined){
              hand().push(s.slot[source]);
              delete s.slot[source];
              s.known[source]=true;
            }else hand().push(s.p.find(p=>p.h.length).h.pop());
          }
        }
        arrive(me(),prior);
        begin();
        eq(committed(boundary).can,false);
        same(read().focus,[prior]);
        roll([5,2]);
        const choice=inspectNode(read(),boundary);
        eq(choice.kind,kind);
        eq(choice.can,true);
        assert(read().focus.includes(boundary));
        selectPath(boundary);
        if(side===1){
          eq(s.phase,'offer');
          eq(read().pawns[0].n,prior);
          eq(inspectNode(read(),boundary).cue,'Landing');
          eq(inspectNode(read(),boundary).can,false);
          commands.offer(0,hand()[0]);
        } else {
          eq(s.phase,'discover');
          commands.discover(-1);
        }
        eq(here(),boundary);
        eq(s.phase,'done');
        eq(s.test,false);
        const landing=read();
        eq(inspectNode(landing,boundary).kind,kind);
        eq(landing.pawns[0].n,boundary);
        same(landing.focus,[boundary]);
        commands.nextTurn();
        while(s.a!==0) {
          eq(committed(boundary).primary,false);
          roll([1,1]);
          commands.settleTie();
          commands.nextTurn();
        }
        eq(s.test,true);
        const retry=before();
        roll(side===1?[2,5]:[5,2]);
        commands.resolveTest();
        eq(here(),prior);
        eq(read().final,0);
        eq(committed(boundary).kind,kind);
        eq(committed(boundary).primary,false);
        s=JSON.parse(retry);
        roll(side===1?[5,2]:[2,5]);
        commands.resolveTest();
        eq(s.phase,'end');
        eq(s.end,side===1?'Enlightenment':'the Abyss');
        const game=before(), end=read();
        eq(end.final,side);
        eq(end.pawns[0].n,boundary);
        eq(here(),boundary);
        eq(end.here,boundary);
        same(end.focus,[boundary]);
        same(revealed(end),revealed(landing));
        same(end.nodes.filter(t=>t.primary).map(t=>t.n),[boundary]);
        same(end.pawns.slice(1).map(p=>p.n),s.p.slice(1).map(p=>p.x));
        same(seatAt(end,0),seatAt(landing,0));
        same(read(),end);
        eq(before(),game);
        // Any vertical movement is a transient visual effect, not a board coordinate.
        s=decodeSave(JSON.stringify({...s,schema:saveSchema}));
        eq(here(),boundary);
        same(read(),end);
        const camera=frame(end,false,.25,.54,1,1024,360);
        const viewEnd=view(camera,1024,360);
        eq(camera.center,boundary);
        inView(viewEnd,worldPoint(boundary));
      });
    }
  }
  test('Origin ghosts can be selected, cancelled, committed and undone with native table logic',()=>{
    controlled();
    roll([5,2]);
    const open=read();
    same(previewNums(open),[-1,1]);
    same(open.focus,[0,-1,1]);
    eq(inspectNode(open,1).cue,'Offer Guide');
    eq(inspectNode(open,-1).cue,'Move');
    selectPath(1);
    eq(s.phase,'offer');
    const pending=read();
    same(previewNums(pending),[1]);
    same(pending.focus,[0,1]);
    eq(read().pawns[0].n,0);
    eq(inspectNode(pending,1).kind,'unknown');
    eq(inspectNode(pending,1).can,false);
    play('cancelMove');
    same(read(),open);
    selectPath(1);
    play('offer',0,Seer);
    eq(committed(1).status,'Seer');
    eq(committed(1).kind,s.map[1]);
    eq(read().pawns[0].n,1);
    undo();
    eq(s.phase,'offer');
    same(read(),pending);
    undo();
    same(read(),open);
    selectPath(-1);
    eq(s.phase,'discover');
    eq(committed(-1).status,'Fool');
    eq(read().pawns[0].n,-1);
    play('discover',0);
    eq(committed(-1).status,'Empty');
  });
  test('Ghost catch, final landing, and actual Guardian rescue stay distinct',()=>{
    controlled();
    hand().push(s.slot[-1]);
    delete s.slot[-1];
    roll([1,5]);
    same(previewNums(read()),[-2]);
    selectPath(-2);
    const pending=read();
    eq(s.phase,'catch');
    same(previewNums(pending),[-2,-1]);
    same(pending.focus,[0,-2,-1]);
    eq(inspectNode(pending,-1).cue,'Catch');
    eq(inspectNode(pending,-2).cue,'Landing');
    assert(pending.nodes.every(t=>!t.can));
    eq(pending.pawns[0].n,0);
    const draft=before();
    commands.catchFall();
    eq(read().pawns[0].n,-1);
    eq(committed(-1).status,'Guardian');
    eq(inspectNode(read(),-2).faceDown,true);
    s=JSON.parse(draft);
    commands.fall();
    eq(read().pawns[0].n,-2);
    eq(inspectNode(read(),-1).faceDown,true);
  });
  test('Hard Fall passes over a hidden Path and reveals only its true landing',()=>{
    controlled();
    roll([2,6]);
    const rollView=read();
    same(previewNums(rollView),[-2]);
    eq(inspectNode(rollView,-2).status,'Waiting');
    selectPath(-2);
    eq(committed(-2).kind,s.map[-2]);
    eq(committed(-2).status,'Wanderer');
    same(inspectNode(read(),-1),inspectNode(rollView,-1));
    undo();
    same(read(),rollView);
  });
  test('Chosen Architect targets update scenery without moving the party',()=>{
    controlled();
    s.a=2;
    arrive(s.p[1],-1);
    arrive(s.p[3],-2);
    begin();
    const old=read();
    chooseArchitectPaths();
    same(read().nodes.filter(t=>t.can).map(t=>t.n),[-2,-1]);
    eq(inspectNode(read(),-1).cue,'Select');
    selectPath(-1);
    eq(inspectNode(read(),-1).cue,'Deselect');
    eq(inspectNode(read(),-2).cue,'Swap');
    selectPath(-2);
    const shifted=read();
    same(shifted.pawns,old.pawns);
    eq(inspectNode(shifted,-1).kind,inspectNode(old,-2).kind);
    eq(inspectNode(shifted,-2).kind,inspectNode(old,-1).kind);
    eq(inspectNode(shifted,-2).status,inspectNode(old,-2).status);
    eq(shifted.nodes.some(t=>t.can),false);
  });
  test('Architect clicks and compass follow the local pick, while only the exchange spends a Guide',()=>{
    controlled();s.a=2;begin();
    arrive(s.p[0],-1);arrive(s.p[1],-2);
    const saved=before(),sound=journeyAudio.play,cues=[];
    const picked=()=>read().nodes.filter(node=>node.picked).map(node=>node.n);
    journeyAudio.play=keys=>cues.push(...keys);
    try {
      chooseArchitectPaths();
      selectPath(0);
      same(picked(),[]);same(cues,[]);
      selectPath(-1);
      same(picked(),[-1]);
      const scene=read();
      for(const angle of [-.42,.42]){
        const painted=paintScene(scene,844,390,angle,.48);
        const stone=painted.find(p=>p.picked);
        eq(pick(painted,stone.pt.x,stone.pt.y).n,-1);
      }
      selectPath(-1);
      same(picked(),[]);
      selectPath(-2);cancelArchitect();
      same(picked(),[]);
      same(cues,['architectSelect','architectDeselect','architectSelect','architectDeselect']);
      eq(before(),saved);
      eq(historyStack.length,0);
      chooseArchitectPaths();selectPath(-1);selectPath(-2);
      same(cues.slice(4),['architectSelect','architect']);
      same(picked(),[]);eq(historyStack.length,1);
      assert(usedGuide(Architect));
    } finally {journeyAudio.play=sound}
  });
  test('An older unversioned save gets five steps per side and restores explored Paths',()=>{
    controlled();
    roll([5,2]);
    selectPath(-1);
    commands.discover(-1);
    const saved=structuredClone(s);
    delete saved.journey;
    delete saved.hermit;
    delete saved.usedGuides;
    delete saved.keptWatch;
    delete saved.landingFall;
    delete saved.shieldedLegacy;
    start('9/9');
    s=decodeSave(JSON.stringify(saved));
    eq(read().journey,'5/5');
    same(revealed(read()),[-5,-1,0,5]);
    eq(read().pawns[0].n,-1);
    eq(committed(-1).kind,saved.map[-1]);
    eq(committed(-1).status,'Fool');
    same(previewNums(read()),[]);
  });
  test('Snapshots preserve distinct duplicate names, table modes and all party sizes',()=>{
    for(const count of [2,3,4]) {
      start('5/5',count);
      s.p[1].name=s.p[0].name;
      const out=read();
      eq(out.mode,'local');
      eq(new Set(out.pawns.map(p=>p.name)).size,count);
      eq(new Set(out.pawns.map((p,i)=>seatAt(out,i).join('/'))).size,count);
      for(const p of out.pawns) {
        const [x,y,z]=seatAt(out,p.i);
        assert(Math.abs(x)<1.3&&Math.abs(z)<1.3&&y>0);
      }
      online={};
      eq(read().mode,'room');
      online=null;
      practice={};
      eq(read().mode,'practice');
      lesson={};
      eq(read().mode,'lesson');
    }
    online=lesson=practice=null;
  });
  function inView(v,world) {
    const p=project(v,world);
    assert([p.x,p.y,p.depth,p.q].every(Number.isFinite));
    assert(p.depth>.5&&p.q>0);
    assert(p.x>0&&p.x<v.width&&p.y>0&&p.y<v.height,
      JSON.stringify({world,v,p}));
    return p;
  }
  test('Wide and following cameras keep every relevant island center in frame',t=>{
    const scenes=[];
    for (const journey of journeys) {
      start(journey);
      scenes.push(read());
      roll([5,2]);
      scenes.push(read());
      scenes.push(complete(journey));
      roll([5,2]);
      scenes.push(read());
    }
    let count=0;
    for(const scene of scenes)
      for(const [w,h] of [[300,360],[390,236],[744,410],[1024,360],[1680,480],[2200,380]])
        for(const yaw of [-.8,-.35,0,.35,.8])
          for(const pitch of [.25,.52,.92])
            for(const wide of [true,false]){
              const camera=frame(scene,wide,yaw,pitch,1,w,h);
              const v=view(camera,w,h);
              const positions=wide?visible(scene):scene.focus;
              let last=-Infinity;
              for(const n of [...new Set(positions)].sort((a,b)=>a-b)){
                const center=inView(v,worldPoint(n));
                assert(center.x>last,'journey flipped sideways');
                last=center.x;
              }
              const zoom=frame(scene,wide,yaw,pitch,1.25,w,h);
              assert(zoom.distance<camera.distance);
              count++;
            }
    t.diagnostic(count+' camera configurations');
  });
  test('Full Transcendence materializes exactly 16 Paths, Origin and two thresholds',()=>{
    const out=complete('9/9');
    same(visible(out),boardNums());
    eq(out.nodes.length,19);
    const pathNodes=out.nodes.filter(t=>Number.isInteger(t.kind));
    same(pathNodes.map(t=>t.kind).sort((a,b)=>a-b),Object.values(Path));
    for(const node of pathNodes){
      eq(node.title,paths[node.kind][0]);
      eq(node.found,true);
      eq(Math.sign(node.n),node.kind<8?-1:1);
    }
    const refs=new Set();
    for(const node of out.nodes){
      const from=item(node,0),half=item(node,.5),finish=item(node);
      eq(from.alpha,0);
      eq(half.alpha,.5);
      eq(finish.alpha,1);
      assert(from.y<half.y&&half.y<finish.y);
      same([finish.x,finish.y,finish.z],worldPoint(node.n));
      eq(from.mesh,finish.mesh);
      assert(finish.mesh instanceof Float32Array);
      assert(finish.mesh.length>0&&finish.mesh.length%30===0);
      assert(finish.mesh.every(Number.isFinite));
      refs.add(finish.mesh);
    }
    eq(refs.size,19);
  });
  function terrainRenderer(putImageData=()=>{}) {
    return window.CelestialSoftware({getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData,
    })});
  }
  test('Software renderer places solid islands and transparent ghost paths into real pixels',()=>{
    controlled();
    roll([5,2]);
    const scene=read();
    let pixels=null;
    const draw=terrainRenderer(data=>{pixels=data.data;});
    for(const [w,h] of [[440,290],[804,352]])for(const wide of [true,false]){
      const camera=frame(scene,wide,.3,.54,1,w,h);
      const v=view(camera,w,h);
      draw(v,scene.nodes.map(node=>item(node)));
      eq(pixels.length,w*h*4);
      for(const node of scene.nodes){
        if(!wide && !scene.focus.includes(node.n))continue;
        const p=inView(v,worldPoint(node.n));
        const px=Math.floor(p.x),py=Math.floor(p.y);
        const alpha=pixels[4*(px+w*py)+3];
        eq(alpha,node.found?255:Math.round((node.faceDown ? .30 : .55)*255));
        eq(draw.occluded(p.x,p.y,p.depth+3),true);
        eq(draw.occluded(p.x,p.y,p.depth-3),false);
      }
      draw(v,[]);
      eq(pixels.some(x=>x!==0),false);
    }
  });
  test('Terrain hides projected points only behind nearer pixels in the latest frame',()=>{
    const draw=terrainRenderer();
    eq(draw.occluded(50,50,11),false);
    // A face parallel to the screen gives a known, constant depth.
    const mesh=new Float32Array([[-1,-1],[1,-1],[0,1]].flatMap(([x,y])=>[x,y,0,0,0,1,.5,.5,.5,0]));
    const face={mesh,x:0,y:0,z:0};
    for(const [w,h] of [[100,100],[172,116]]){
      const v=view({center:0,yaw:0,pitch:0,distance:10,focal:120},w,h);
      draw(v,[face]);
      const {x,y,depth}=project(v,[0,0,0]);
      eq(draw.occluded(x,y,depth-.01),false);
      eq(draw.occluded(x,y,depth),false);
      eq(draw.occluded(x,y,depth+.01),true);
      eq(draw.occluded(2,2,depth+1),false);
      // Out-of-bounds x must not wrap to an adjacent scanline.
      eq(draw.occluded(x-w,y+1,depth+1),false);
      eq(draw.occluded(x+w,y-1,depth+1),false);
      eq(draw.occluded(x,y,Infinity),false);
      draw(v,[]);
      eq(draw.occluded(x,y,depth+1),false);
    }
  });
  test('Changing Guide brightness leaves the entire Path stone unchanged',()=>{
    const draw=terrainRenderer();
    const v=view({center:-1,yaw:.25,pitch:.2,distance:8,focal:340},220,175);
    const node={n:-1,kind:Object.values(Path)[0],found:true,extent:5};
    const settings=window.CelestialProfile.data, saved=settings.lights;
    const rock=draw(v,[item(node)]).data.slice();
    assert(rock.some(value=>value!==0));
    try{
      for(const lights of [15,140]) for(const watcher of ['?','Seer']){
        settings.lights=lights;
        const stone=item({...node,watcher});
        const pixels=draw(v,[{...stone,underlight:watcher==='?'?-1:1}]).data;
        assert(pixels.every((value,i)=>value===rock[i]),'Guide tinted the stone');
      }
    }finally{settings.lights=saved;}
  });
  test('Default ambience gently tints the base of each island without changing its walking surface',()=>{
    const draw=terrainRenderer(), settings=window.CelestialProfile.data, saved=settings.ambience;
    const v=view({center:0,yaw:.15,pitch:.44,distance:8,focal:300},180,160);
    eq(saved,30);
    eq(item({n:0,found:true,kind:'origin'}).ambient,null,'title scene must retain its original lighting');
    const render=(stone,level)=>{
      settings.ambience=level;
      return draw(v,[stone]).data.slice();
    };
    try{
      for(const [kind,n] of [['precipice',-5],['origin',0],['summit',5],[Object.values(Path)[0],-1],['unknown',1]]){
        const stone={...item({n,kind,extent:5,found:kind!=='unknown'}),x:0,y:0,z:0};
        const {ambient}=stone;
        eq(ambient,n<0?settings.moon:n>0?settings.sun:'#70e3ce');
        const off=render(stone,0), on=render(stone,saved);
        const plain=render({...stone,ambient:null},100);
        assert(plain.every((value,i)=>value===off[i]),'unmarked item changed');
        const peak=[0,0,0];
        for(let i=0;i<on.length;i+=4){
          eq(on[i+3],off[i+3]);
          for(let k=0;k<3;k++)peak[k]=Math.max(peak[k],on[i+k]-off[i+k]);
        }
        const brightest=Math.max(...peak);
        assert(brightest>0 && brightest<=31,kind+' base tint out of range: '+peak);
        const rgb=ambient.slice(1).match(/../g).map(pair=>parseInt(pair,16));
        for(let k=0;k<3;k++){
          assert(Math.abs(peak[k]-brightest*rgb[k]/Math.max(...rgb))<=2,kind+' lost its palette');
        }
        // Sample the walkable patch around the center of the stone.
        for(let y=-3;y<=3;y++)for(let x=-3;x<=3;x++){
          const i=4*(Math.round(v.cx)+x+(Math.round(v.cy)+y)*v.width);
          assert(on[i+3]>0);
          for(let k=0;k<3;k++)eq(on[i+k],off[i+k]);
        }
      }
      const guide=window.CelestialScene.guideItem({kind:'origin',watcher:'Seer'},item({n:0,kind:'origin',found:true}));
      guide.y=0;
      const off=render(guide,0), on=render(guide,100);
      assert(off.some(Boolean) && on.every((value,i)=>value===off[i]),'Guide changed with ambience');
    }finally{settings.ambience=saved;}
  });
  // Exercise the same art projection and hit tests as the live canvas. These
  // mock 2D contexts track geometry calls and approximate font widths only.
  const {draw,pick}=window.CelestialArt;
  function context2d() {
    const g={
      globalAlpha:1,
      createRadialGradient:()=>({addColorStop:()=>{}}),
      measureText:text=>({width:Number(g.font.match(/(\d+(?:\.\d+)?)px/)[1])*.53*text.length}),
    };
    for(const key of ['beginPath','moveTo','lineTo','closePath','fill','stroke','save','restore',
        'clearRect','fillRect','ellipse','translate','rotate','scale','rect','roundRect','fillText']){
      g[key]=(...args)=>{
        if(args.length) assert(args.every(a=>typeof a==='string'||Number.isFinite(a)));
      };
    }
    return g;
  }
  function paintScene(scene,w,h,yaw,pitch,pixel=1,wide=false,walk=1){
    w*=pixel;
    h*=pixel;
    const camera=frame(scene,wide,yaw,pitch,1,w,h);
    const v={...view(camera,w,h),pixel,wide};
    const surface={sky:context2d(),front:context2d(),terrain:()=>{}};
    const anim={
      reveals:new Map(),
      motions:scene.pawns.map((p,i)=>({from:seatAt(scene,i),walk,facing:i%2?1:-1})),
    };
    return draw(surface,v,scene,anim,1.2,[0,1,2,3],true);
  }
  test('Ghost bodies and labels identify their own island at desktop and phone sizes',t=>{
    let count=0;
    for (const [w,h] of [[320,255],[390,260],[720,310],[1180,440]]){
      for(const yaw of [-.62,0,.62]) for(const dpi of [1,2]) {
        controlled();
        roll([5,2]);
        const scene=read();
        const points=paintScene(scene,w,h,yaw,.57,dpi);
        for(const node of points) {
          const hit=pick(points,node.pt.x,node.pt.y);
          eq(hit?.n,node.n,'picked wrong island body');
          if(node.rect) {
            const label=pick(points,node.rect.px,node.rect.py);
            eq(label?.n,node.n,'picked wrong label');
          }
          if(node.can) {
            eq(node.found,false);
            const state=before();
            selectPath(hit.n);
            if(hit.n<0) eq(s.phase,'discover');
            else eq(s.phase,'offer');
            undo();
            eq(before(),state);
            count++;
          }
        }
        eq(pick(points,0,0),null);
      }
    }
    t.diagnostic(count+' ghost clicks checked');
  });
  test('Camera and pointer preserve the stay action at Origin in a 9/9 game',()=>{
    start('9/9');
    roll([5,2]);
    const scene=read();
    const painted=paintScene(scene,780,380,.34,.48);
    const open=painted.find(p=>p.n===0);
    eq(open.can,true);
    eq(open.cue,'Stay');
    const selected=pick(painted,open.pt.x,open.pt.y);
    selectPath(selected.n);
    eq(s.phase,'done');
    eq(here(),0);
  });
  test('The Watchfire offers Keep watch, with no travel or duplicate sound',()=>{
    controlled();
    s.map[-1]=Path.BeaconHill;arrive(me(),-1);begin();roll([5,2]);
    const a=worldHarness(false);a.sync();
    const node=inspectNode(a.scene(),-1);
    assert(node.can && node.primary);eq(node.cue,'Keep watch');
    const prior=structuredClone(s);
    a.tap(-1);
    eq(s.phase,'done');eq(here(),-1);assert(s.keptWatch);
    same(journeyCues(prior,s),['beacon']);
    a.sync();assert(!a.motion().moved);
    same(journeyCues(s,s),[]);
    eq(inspectNode(a.scene(),-1).can,false);
  });
  test('Stargazer’s Point reads the sky without offering a stay on a Light win',()=>{
    controlled();guarded(1);
    s.map[1]=Path.Observatory;arrive(me(),1);begin();roll([5,2]);
    const scene=read();
    assert(observing());
    const node=inspectNode(scene,1);
    eq(node.can,false);eq(node.cue,'');
    assert(inspectNode(scene,2).can);
  });
  test('An occupied beacon gives a successful Abyss roll a distant landing without revealing skipped Paths',()=>{
    controlled();
    s.map[-1]=Path.BeaconHill;arrive(me(),-5);begin();roll([5,2]);
    assert(!inspectNode(read(),-1).can,'a Guide alone cannot light the Watchfire');
    arrive(s.p[1],-1);
    const a=worldHarness(false);a.sync();
    const hill=inspectNode(a.scene(),-1);
    eq(hill.cue,'The Watchfire');assert(hill.can);
    const prior=structuredClone(s);
    a.tap(-1);eq(here(),-1);eq(s.test,false);
    same(s.seen,prior.seen);same(journeyCues(prior,s),['move','move','move','move']);
    window.CelestialWorld.sync(pathChoices());a.flush(215);
    eq(a.motion().step,-4);assert(a.motion().walk<1);
    a.flush(2400);eq(a.motion().walk,1);
  });
  test('All discovered Paths and both thresholds remain individually targetable in wide view',()=>{
    const scene=complete('9/9');
    for(const [w,h] of [[340,240],[680,360],[1240,360]]){
      const painted=paintScene(scene,w,h,.36,.52,1,true,.65);
      eq(painted.length,19);
      for(const p of painted){
        const hit=pick(painted,p.pt.x,p.pt.y);
        eq(hit?.n,p.n,'wrong hit for '+p.n+' at '+w+'px');
      }
    }
  });
  function inspectionLog(t){
    const entries=[];
    globalThis.inspect=n=>entries.push(['path',n]);
    globalThis.inspectWatcher=n=>entries.push(['guide',n]);
    t.after(()=>{
      delete globalThis.inspect;
      delete globalThis.inspectWatcher;
    });
    return entries;
  }
  test('A skipped Path remains inspectable without moving or revealing its identity',t=>{
    controlled();
    roll([1,6]);
    const a=worldHarness(),inspected=inspectionLog(t);
    a.sync();
    const state=before(),scene=read();
    eq(inspectNode(scene,-1).faceDown,true);
    same(scene.focus,[0,-2]);
    a.hover(-1,'lamp');
    const hidden=inspectNode(a.scene(),-1);
    assert(hidden.guideHover && !hidden.hover && !hidden.labelHover);
    eq(hidden.watcher,'?');
    a.event('pointerleave',-1);
    assert(!hidden.guideHover);
    a.tap(-1);
    same(inspected,[['path',-1]]);
    eq(before(),state);
    same(read(),scene);
  });
  // world.js registers event listeners against nodes created at mount. This
  // deliberately small DOM adapter exercises those listeners without a browser.
  function worldHarness(reduce=true){
    const noop=()=>{};
    let clock=0,frameHandler=null,painted=[],views=[],shown=[],worldScene=null,finale,motions;
    const timers=new Map();
    const advance=ms=>{
      clock+=ms;
      for(const [fn,deadline] of timers)if(clock>=deadline){
        timers.delete(fn);fn();
      }
    };
    const boardNodes=new Map();
    const local=new Map(),pointerEvents={},documentEvents={},windowEvents={},flags=new Set();
    const make=()=>({
      style:{setProperty:noop},dataset:{},classList:{toggle:noop},setAttribute(key,value){this[key]=value},
      isConnected:true,before:noop,querySelector:()=>({before:noop}),closest:()=>null,
    });
    const ui={};
    const layers=[context2d(),{
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
      putImageData:data=>painted.push(data),
    },context2d()].map(ctx=>({getContext:()=>ctx,style:{}}));
    const area={
      ...make(),clientWidth:520,clientHeight:240,
      getBoundingClientRect:()=>({left:23,top:80}),
      querySelectorAll:()=>layers,
      addEventListener:(name,fn)=>{pointerEvents[name]=fn;},
      setPointerCapture:noop,
    };
    const root={...make(),querySelector:key=>key==='.space'?area:make()};
    const documentMock={
      createElement:()=>root,documentElement:make(),addEventListener:(name,fn)=>{documentEvents[name]=fn},
      getElementById:name=>ui[name]??=make(),
      body:{classList:{contains:name=>flags.has(name),toggle:(name,on)=>on?flags.add(name):flags.delete(name)}},
      querySelector:key=>boardNodes.get(+key.match(/data-x="(-?\d+)"/)?.[1]),
      querySelectorAll:()=>[...boardNodes.values()],
    };
    Object.assign(globalThis,{
      devicePixelRatio:2,document:documentMock,mainTable:{hidden:false},
      addEventListener:(name,fn)=>{windowEvents[name]=fn},
      performance:{now:()=>clock},matchMedia:()=>({matches:reduce}),
      setTimeout(fn,ms){timers.set(fn,clock+ms);return fn},clearTimeout:fn=>timers.delete(fn),
      localStorage:{getItem:key=>local.get(key)??null,setItem:(k,v)=>local.set(k,v)},
      ResizeObserver:class{observe(){}},
      requestAnimationFrame:cb=>{frameHandler=cb;return 1;},
      console:{error:(_msg,error)=>{throw error;}},
    });
    centerPaths=noop;
    const original=window.CelestialArt.draw;
    window.CelestialArt.draw=(...args)=>{
      views.push(args[1]);
      worldScene=args[2];
      motions=args[3].motions;
      finale=args[3].finale;
      shown=original(...args);
      return shown;
    };
    initWorld();
    window.CelestialArt.draw=original;
    const flush=(ms=600)=>{
      if(frameHandler) {
        const now=frameHandler;
        frameHandler=null;
        clock+=ms;
        now(clock);
      }
    };
    const taps=[];
    const sync=()=>{
      boardNodes.clear();
      for(const n of boardNums()) boardNodes.set(n,{
        ...make(),dataset:{x:String(n)},
        click:()=>{taps.push(n);selectPath(n);},
      });
      window.CelestialWorld.sync(pathChoices());
      flush();
    };
    const event=(name,n,dx=0,dy=0,options={},part)=>{
      const node=shown.find(p=>p.n===n);
      assert(node,'island '+n+' has no draw target');
      const target=part?node[part]:node.pt,pixel=views.at(-1).pixel;
      assert(target,'missing '+part+' on island '+n);
      pointerEvents[name]({
        button:0,isPrimary:true,pointerId:7,
        clientX:23+(target.px??target.x)/pixel+dx,
        clientY:80+(target.py??target.y)/pixel+dy,
        preventDefault:noop,...options,
      });
    };
    // Captured fingers stay at screen coordinates even if a pan takes
    // the original island entirely out of the rendered view.
    const touch=(name,id,x=0,y=180)=>pointerEvents[name]({
      button:0,pointerId:id,isPrimary:id===7,pointerType:'touch',clientX:x,clientY:y,preventDefault:noop
    });
    const tap=(n,pointerType='touch',part)=>{
      event('pointerdown',n,0,0,{pointerType},part);
      event('pointerup',n,0,0,{pointerType},part);
    };
    const hover=(n,part)=>{
      event('pointermove',n,0,0,{pointerType:'mouse'},part);
      flush();
    };
    const key=key=>{pointerEvents.keydown({key,preventDefault:noop});flush();};
    const down=(key,fields={})=>{
      let prevented=false;
      documentEvents.keydown({key,preventDefault:()=>prevented=true,...fields});
      return prevented;
    };
    const up=key=>documentEvents.keyup({key});
    return {flush,advance,ui,taps,tap,touch,hover,key,root,flags,local,event,sync,boardNodes,painted,views,scene:()=>worldScene,
      motion:()=>motions[s.a],shown:()=>shown,
      area,down,up,blur:()=>windowEvents.blur(),visible:()=>documentEvents.visibilitychange(),
      finale:()=>finale,people:()=>shown.people.map(person=>person.i)};
  }
  test('Crowded phone boards inspect labels and commit a single island tap without guessing a swipe',t=>{
    const previews=inspectionLog(t);
    for(const [w,h] of [[390,844],[667,320]]){
      controlled();roll([6,2]);
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.ui.routeLens={getBoundingClientRect:()=>({left:w/2-106,top:h-64,width:212,height:64})};
      a.sync();
      const state=before();
      const target=inspectNode(a.scene(),-1);
      assert(target.can && !target.found);
      a.tap(-1,'touch','rect');
      same(previews.splice(0),[['path',-1]]);
      // No intervening pointermove on a fast swipe ending over a legal island.
      a.event('pointerdown',-1,9,0,{pointerType:'touch'});
      a.event('pointerup',-1,0,0,{pointerType:'touch'});
      same(a.taps,[]);
      eq(before(),state);
      a.tap(-1,'touch');
      same(a.taps,[-1]);
      eq(here(),-1);
      eq(s.phase,'discover');
    }
  });
  test('An unrevealed Light label previews without starting an offer until the island is tapped',t=>{
    controlled();roll([5,2]);
    const a=worldHarness(),previews=inspectionLog(t);
    a.sync();
    const state=before(),node=inspectNode(a.scene(),1);
    assert(node.can && !node.found && !node.watcher);
    a.hover(1,'rect');
    assert(node.labelHover && !node.hover);
    a.hover(1);
    assert(node.hover && !node.labelHover);
    eq(before(),state);
    a.tap(1,'touch','rect');
    same(previews.splice(0),[['path',1]]);
    same(a.taps,[]);
    eq(before(),state);
    a.tap(1,'touch');
    same(a.taps,[1]);
    eq(s.phase,'offer');
    eq(s.to,1);
    eq(here(),0);
    const pending=before();
    undo();a.sync();a.tap(1);
    eq(before(),pending);
    same(previews,[]);
  });
  test('An unrevealed Dark Path name and its Guide jewel inspect separately from the island',t=>{
    controlled();roll([5,2]);
    const a=worldHarness(),previews=inspectionLog(t);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    // Use a measured tray so the label can sit beside the controls.
    a.ui.routeLens={getBoundingClientRect:()=>({left:490,top:590,width:300,height:120})};
    a.sync();
    const state=before(),node=inspectNode(a.scene(),-1);
    assert(node.can && !node.found);
    eq(node.watcher,'?');
    a.hover(-1,'lamp');
    assert(node.guideHover && !node.hover && !node.labelHover);
    a.hover(-1,'rect');
    assert(node.labelHover && !node.guideHover && !node.hover);
    a.tap(-1,'mouse','lamp');a.advance(500);
    same(previews,[['guide',-1]]);
    same(a.taps,[]);
    eq(before(),state);
    a.tap(-1,'mouse','rect');a.advance(500);
    same(previews,[['guide',-1],['path',-1]]);
    same(a.taps,[]);
    eq(before(),state);
    a.tap(-1,'mouse');a.advance(500);
    same(a.taps,[-1]);
    eq(here(),-1);
    eq(s.phase,'discover');
  });
  test('A revealed Path label highlights and previews separately from the island that commits the move',t=>{
    controlled();guarded(1);roll([5,2]);
    const a=worldHarness(),previews=inspectionLog(t);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();
    const state=before(),node=inspectNode(a.scene(),1);
    assert(node.can && node.found);
    eq(node.watcher,gname(s.slot[1]));
    a.hover(1,'rect');
    assert(node.labelHover && !node.hover);
    for(const part of ['lamp','watchRect']){
      a.hover(1,part);
      assert(node.guideHover && !node.labelHover && !node.hover);
      a.hover(1);
      assert(node.hover && !node.labelHover && !node.guideHover);
      a.hover(1,'rect');
      assert(node.labelHover && !node.hover && !node.guideHover);
    }
    for(const [part,page] of [['rect','path'],['lamp','guide'],['watchRect','guide']]){
      a.tap(1,'mouse',part);a.advance(500);
      same(previews.splice(0),[[page,1]]);
      same(a.taps,[]);
      eq(before(),state);
    }
    a.tap(1,'mouse');a.advance(500);
    same(previews,[]);
    same(a.taps,[1]);
    eq(here(),1);
  });
  test('Real pointer listeners ignore drags, stale presses, disabled and inert controls',()=>{
    controlled();
    roll([5,2]);
    const a=worldHarness();
    a.sync();
    eq(a.painted.length,1);
    eq(a.ui.worldTitle.textContent,journeyNames['5/5']);
    assert(a.flags.has('is-world'));
    const old=before();
    const tile=a.boardNodes.get(1);
    tile.disabled=true;
    a.tap(1);
    tile.disabled=false;
    tile.closest=()=>({});
    a.tap(1);
    tile.closest=()=>null;
    a.event('pointerdown',1);
    a.event('pointermove',1,30,15);
    a.event('pointerup',1,30,15);
    a.flush();
    a.event('pointerdown',1);
    a.sync();
    a.event('pointerup',1);
    same(a.taps,[]);
    eq(before(),old);
    a.key('0');
    a.tap(1);
    same(a.taps,[1]);
    eq(s.phase,'offer');
    a.sync();
    eq(a.scene().pawns[0].n,0);
    play('offer',0,Seer);
    a.sync();
    eq(a.scene().pawns[0].n,1);
    eq(a.root.dataset.region,'light');
  });
  test('Mist waits for the last footfall and leaves the skipped Path alone',()=>{
    for(const reduce of [false,true]){
      controlled();roll([2,6]);
      const a=worldHarness(reduce);
      a.sync();
      const veil=n=>a.shown().find(node=>node.n===n)?.mist;
      eq(veil(-2),0);eq(veil(-1),0);eq(veil(0),1);
      selectPath(-2);
      window.CelestialWorld.sync(pathChoices());
      if(!reduce){
        const trip=window.CelestialScene.hopMotion([0,0,0],0,-2,0,'Hard Fall');
        a.flush(trip.end-trip.recovery-trip.pause-1);
        eq(veil(-2),0);
        a.flush(221);
        assert(veil(-2)>0 && veil(-2)<1);
        eq(veil(-1),0);
      }
      a.flush(900);
      eq(veil(-2),1);eq(veil(-1),0);
      undo();a.sync();
      eq(veil(-2),0);
    }
  });
  test('The first star anchors the camera until contact, with no queued pan',()=>{
    start();fresh(names);
    const a=worldHarness(false),world=window.CelestialWorld;
    const anchored=()=>{
      for(const key of ['w','a','s','d'])assert(!a.down(key));
      for(const options of [{button:1},{button:2},{button:0,shiftKey:true}]){
        a.event('pointerdown',0,0,0,options);
        a.event('pointermove',0,25,8,options);
        a.event('pointerup',0,25,8,options);
      }
      const touch=a.touch;
      touch('pointerdown',7,100);touch('pointerdown',8,200);
      touch('pointermove',7,130);touch('pointermove',8,230);
      touch('pointerup',7,130);touch('pointerup',8,230);
      world.lookAt(1);world.followTraveler(2);
      assert(!a.flags.has('freeCamera'));
    };
    a.sync();anchored();
    commands.reveal(s.spread.indexOf(Sky.Harmony));
    a.sync();
    a.scene().arrival={opening:true,player:0,start:performance.now(),duration:3120,celestial:s.sky,x:.52,y:.11,ink:'#ffdf87'};
    world.startDescent();
    anchored();
    a.flush(3200);assert(!a.flags.has('freeCamera'));
    assert(a.down('w'));a.up('w');a.flush();
    assert(a.flags.has('freeCamera'));
  });
  test('Origin opens in a close orbit, follows the first star and restores the player lens',()=>{
    for(const journey of journeys){
      start(journey);fresh(names,journey);
      const a=worldHarness(false);
      a.sync();
      const opening=a.views.at(-1),camera=window.CelestialWorld;
      assert(!opening.wide);
      inView(opening,worldPoint(0));
      a.flush(650);
      assert(a.views.at(-1).yaw>opening.yaw);
      const lens=camera.camera().zoom;
      commands.reveal(s.spread.indexOf(Sky.Harmony));
      a.sync();
      const scene=a.scene();
      scene.arrival={opening:true,player:0,start:performance.now(),duration:3120,celestial:s.sky,x:.84,y:.11,ink:'#ffdf87'};
      camera.startDescent();
      a.flush(760);
      const focus=a.views.at(-1);
      assert(focus.distance<opening.distance);
      eq(focus.descent.descent,0,'camera zooms before departure');
      const star=project(focus,focus.descent.point(0));
      assert(Math.abs(star.x/focus.width-.5)<.05);
      a.flush(800);
      const mid=a.views.at(-1);
      assert(mid.descent.descent>0 && mid.descent.descent<1);
      inView(mid,mid.descent.point(mid.descent.descent));
      a.flush(660);
      const close=a.views.at(-1);
      eq(close.descent.descent,1);assert(close.distance<focus.distance);
      inView(close,seatAt(scene,0));
      a.flush(1000);a.flush();
      assert(!a.views.at(-1).wide && !scene.arrival);
      eq(camera.camera().zoom,lens);
      assert(a.views.at(-1).distance>close.distance);
      eq(s.phase,'before');
    }
  });
  test('Reduced motion holds Origin still without starting on the map',()=>{
    start();fresh(names);
    const a=worldHarness();a.sync();
    const initial=a.views.at(-1);assert(!initial.wide);
    a.sync();eq(initial.yaw,a.views.at(-1).yaw);
  });
  test('Stargazer’s Point on turn one keeps the traveler in view throughout both inspections',()=>{
    controlled();
    s.map[2]=Path.Observatory;
    s.p[1].x=2;
    roll([3,3]);
    const a=worldHarness();
    a.sync();
    const initial=a.views.at(-1);
    const stars=[Sky.Radiance,Sky.Duality].map(k=>s.spread.indexOf(k));
    for(const i of [...stars,stars[1]]){
      commands.reveal(i);
      a.sync();
      assert(!a.views.at(-1).wide);
      eq(a.views.at(-1).distance,initial.distance);
    }
    eq(s.sky,Sky.Duality);
    eq(s.phase,'done');
  });
  test('World camera keyboard shortcuts change projection and leave state alone',()=>{
    controlled();
    roll([5,2]);
    const beforeCamera=before();
    const a=worldHarness();
    a.sync();
    const first=a.views.at(-1);
    a.key('ArrowLeft');
    assert(a.views.at(-1).yaw<first.yaw);
    a.key('ArrowUp');
    assert(a.views.at(-1).pitch>first.pitch);
    a.key('+');
    const zoomed=a.views.at(-1).distance;
    a.key('-');
    assert(a.views.at(-1).distance>zoomed);
    a.key('Home');
    same(a.views.at(-1),first);
    a.key('m');
    eq(a.ui.entirePath.textContent,'Follow');
    eq(before(),beforeCamera);
    a.ui.changeView.onclick();
    eq(a.flags.has('is-world'),false);
    eq(a.local.get('celestial-3d-view'),'false');
    a.ui.changeView.onclick();
    a.flush();
    eq(a.flags.has('is-world'),true);
    eq(a.local.get('celestial-3d-view'),'true');
    eq(before(),beforeCamera);
  });
  test('Two-finger drags preserve zoom and tilt, then let go without picking a Path',()=>{
    for(const [w,h,firstUp] of [[390,844,7],[844,390,8]]){
      controlled();roll([5,2]);
      const a=worldHarness(),camera=window.CelestialWorld,touch=a.touch;
      a.area.clientWidth=w;a.area.clientHeight=h;a.sync();
      const state=before(),lens=camera.camera(),center=()=>project(a.views.at(-1),worldPoint(0));
      const origin=center();
      touch('pointerdown',7,100);touch('pointerdown',8,200);
      // Simulate a little finger-spacing noise during a parallel swipe.
      touch('pointermove',7,130,195);touch('pointermove',8,231,195);a.flush();
      assert(a.flags.has('freeCamera'));
      assert(center().x>origin.x && center().y>origin.y);
      same(camera.camera(),lens);
      const moved=center();
      touch('pointerup',firstUp,160);touch('lostpointercapture',firstUp,160);
      touch('pointermove',15-firstUp,320);touch('pointerup',15-firstUp,320);a.flush();
      same(center(),moved);same(camera.camera(),lens);
      camera.focus();a.flush();
      assert(!a.flags.has('freeCamera'));
      same(a.taps,[]);eq(before(),state);
    }
  });
  test('Two fingers combine zoom and pan, suppress symmetric drift and discard canceled motion',()=>{
    controlled();roll([5,2]);
    const a=worldHarness(),camera=window.CelestialWorld,touch=a.touch;
    a.sync();
    const state=before(),lens=camera.camera(),distance=a.views.at(-1).distance;
    touch('pointerdown',7,100);touch('pointerdown',8,200);
    touch('pointermove',7,90);touch('pointermove',8,210);a.flush();
    assert(!a.flags.has('freeCamera'));
    assert(a.views.at(-1).distance<distance);
    const zoom=camera.camera().zoom;
    touch('pointermove',7,100,195);touch('pointermove',8,250,195);
    // Finishing before the next frame still applies the last complete pair.
    touch('pointerup',8,250,195);touch('pointerup',7,100,195);a.flush();
    assert(a.flags.has('freeCamera'));
    assert(Math.abs(camera.camera().zoom-zoom*1.25)<1e-6);
    eq(camera.camera().yaw,lens.yaw);eq(camera.camera().pitch,lens.pitch);
    camera.focus();a.flush();
    const held=camera.camera();
    touch('pointerdown',7,100);touch('pointerdown',8,200);
    touch('pointermove',7,160);touch('pointercancel',7,160);
    touch('pointermove',8,280);touch('pointerup',8,280);a.flush();
    assert(!a.flags.has('freeCamera'));same(camera.camera(),held);
    same(a.taps,[]);eq(before(),state);
  });
  test('Pinch uses both fingers to zoom the camera without moving a traveler or changing tilt',()=>{
    for(const [w,h,firstUp] of [[390,844,7],[844,390,8]]){
      controlled();roll([5,2]);
      const a=worldHarness(),camera=window.CelestialWorld;
      a.area.clientWidth=w;a.area.clientHeight=h;a.sync();
      const state=before(),lens=camera.camera(),start=a.views.at(-1).distance;
      const touch=a.touch;
      touch('pointerdown',7,120);touch('pointerdown',8,220);
      touch('pointermove',8,260);a.flush();
      assert(a.views.at(-1).distance<start);
      assert(camera.camera().locked);
      touch('pointermove',7,180);a.flush();
      assert(a.views.at(-1).distance>start);
      const zoom=camera.camera().zoom;
      touch('pointerup',firstUp,160);touch('lostpointercapture',firstUp,160);
      touch('pointermove',15-firstUp,320);touch('pointerup',15-firstUp,320);a.flush();
      eq(camera.camera().zoom,zoom);eq(camera.camera().yaw,lens.yaw);eq(camera.camera().pitch,lens.pitch);
      same(a.taps,[]);eq(before(),state);
    }
  });
  test('Canceled pinches, extra contacts and interrupted touches never select a Path or block a fresh tap',()=>{
    controlled();roll([5,2]);
    const a=worldHarness(),camera=window.CelestialWorld;
    a.sync();
    const touch=a.touch;
    const state=before();
    touch('pointerdown',7);touch('pointerdown',8,80);touch('pointerdown',9,35);
    const initial=camera.camera();
    touch('pointermove',8,120);
    same(camera.camera(),initial);
    touch('pointercancel',9);touch('pointermove',8,1200);a.flush();
    eq(camera.camera().zoom,180);
    touch('pointermove',8,16);a.flush();
    assert(Math.abs(camera.camera().zoom-28)<1e-8);
    touch('lostpointercapture',8);touch('pointerup',7);
    touch('pointerdown',7);touch('pointerdown',8,90);a.blur();touch('pointerup',7);
    touch('pointerdown',7);touch('pointercancel',7);touch('pointerup',7);
    touch('pointerdown',7);touch('pointermove',7,30);touch('pointerup',7,30);
    assert(camera.camera().yaw>initial.yaw);
    same(a.taps,[]);eq(before(),state);
    a.key('Home');a.tap(1);same(a.taps,[1]);
  });
  test('A zoomed-out lens survives dice, a landing, a new traveler, and a new turn',()=>{
    controlled();
    const a=worldHarness();
    a.sync();a.key('-');a.key('-');
    const lens=window.CelestialWorld.camera();
    assert(lens.locked && lens.zoom<100);
    const first=a.views.at(-1);
    const verify=()=>{
      a.sync();
      const v=a.views.at(-1);
      eq(window.CelestialWorld.camera().zoom,lens.zoom);
      eq(v.distance,first.distance);eq(v.focal,first.focal);
    };
    roll([5,2]);verify();
    selectPath(1);verify();play('offer',0,Seer);verify();
    play('nextTurn');eq(s.a,1);verify();
    a.key('m');a.key('m');verify();
    a.key('0');eq(window.CelestialWorld.camera().zoom,100);
  });
  test('A natural six frames every landing temporarily and restores the chosen close-up after moving',()=>{
    controlled();
    me().h=[Wanderer];s.slot[-2]=Seer;
    s.map[-2]=Path.SunrisePass;arrive(me(),-2);resetSpread(Sky.Radiance);begin();
    const a=worldHarness();
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();
    for(let i=0;i<5;i++)a.key('+');
    const lens=window.CelestialWorld.camera(),close=a.views.at(-1);
    assert(lens.locked && lens.zoom>100);
    roll([6,2]);a.sync();
    const fitted=a.views.at(-1),landings=a.scene().nodes.filter(p=>p.can).map(p=>p.n);
    same(landings,[-5,-4,-3,-1,0,1,2,3]);
    assert(fitted.distance>close.distance);
    same(window.CelestialWorld.camera(),lens);
    for(const n of [here(),...landings]){
      const p=project(fitted,worldPoint(n));
      assert(p.depth>0 && p.x>0 && p.x<fitted.width && p.y>0 && p.y<fitted.height,
        'island '+n+' outside the movement view');
    }
    a.tap(3);eq(s.phase,'offer');
    play('offer',0,Wanderer);a.sync();
    eq(here(),3);
    same(window.CelestialWorld.camera(),lens);
    eq(a.views.at(-1).distance,close.distance);
  });
  test('WASD pans in screen directions, stops on blur and ignores text fields, popups and shortcuts',()=>{
    controlled();const a=worldHarness();a.sync();
    const center=()=>project(a.views.at(-1),worldPoint(0)),first=center(),start=before();
    assert(a.down('d'));a.flush();
    const right=center();assert(right.x<first.x);assert(Math.abs(right.y-first.y)<.001);
    assert(a.down('W'));a.flush();const diagonal=center();
    assert(diagonal.x<right.x && diagonal.y>right.y);
    a.blur();a.flush();same(center(),diagonal);
    assert(a.down('f'));a.flush();same(center(),first);
    for(const fields of [{ctrlKey:true},{metaKey:true},{isComposing:true},{altKey:true},{defaultPrevented:true},
      {target:{isContentEditable:true}},{composedPath:()=>[{matches:()=>true}]}])assert(!a.down('s',fields));
    m.open=true;assert(!a.down('w'));m.open=false;
    a.ui.opening.open=true;assert(!a.down('w'));a.ui.opening.open=false;
    a.flush();same(center(),first);
    a.down('a');a.down('s');a.up('a');a.up('s');a.flush();
    assert(center().x>first.x && center().y<first.y);
    a.down('w');a.flush();const last=center();a.visible();a.flush();same(center(),last);
    eq(before(),start);
  });
  test('Keyboard and drag stop at 60 degrees and refocusing preserves the tilt',()=>{
    controlled();const a=worldHarness();a.sync();
    for(let k=0;k<21;k++)a.key('ArrowUp');
    const cam=window.CelestialWorld,top=a.views.at(-1),first=project(top,worldPoint(0));
    same(cam.camera().limits.pitch,[13,60]);
    assert(Math.abs(top.pitch-Math.PI/3)<1e-9);
    a.key('Home');
    a.event('pointerdown',0);
    a.event('pointermove',0,0,640);
    a.event('pointerup',0,0,640);a.flush();
    assert(Math.abs(cam.camera().pitch-60)<1e-9);
    a.down('w');a.up('w');a.flush();
    const second=project(a.views.at(-1),worldPoint(0));
    assert(Math.abs(second.x-first.x)<.001 && second.y>first.y);
    a.down('d');a.up('d');a.flush();
    const third=project(a.views.at(-1),worldPoint(0));
    assert(third.x<second.x && Math.abs(third.y-second.y)<1);
    cam.focus();a.flush();
    same(project(a.views.at(-1),worldPoint(0)),first);
    assert(Math.abs(cam.camera().pitch-60)<1e-9);
  });
  test('Older Studio designs keep their lens and orbit with any overhead tilt capped',()=>{
    const prior={zoom:133,yaw:-30,pitch:90,locked:true};
    same(CelestialProfile.serialize(prior).camera,{...prior,pitch:60});
    const low={...prior,pitch:13};
    same(CelestialProfile.serialize(low).camera,low);
  });
  test('Shift-drag, middle drag and right drag pan without rotating or activating an island',()=>{
    controlled();roll([5,2]);const a=worldHarness();a.sync();
    const camera=window.CelestialWorld;
    a.key('-');a.key('ArrowLeft');camera.focus();a.flush();
    const center=()=>project(a.views.at(-1),worldPoint(0)),first=center(),lens=camera.camera(),start=before();
    for (const shortcut of [{shiftKey:true},{button:1},{button:2}]){
      a.event('pointerdown',1,0,0,shortcut);
      a.event('pointermove',1,35,25,shortcut);
      a.event('pointerup',1,35,25,shortcut);a.flush();
      assert(center().x>first.x && center().y>first.y);
      same(camera.camera(),lens);
      camera.focus();a.flush();same(center(),first);same(camera.camera(),lens);
      a.event('pointerdown',1,0,0,shortcut);a.event('pointerup',1);
    }
    let prevented=false;
    a.event('contextmenu',1,0,0,{button:2,preventDefault:()=>prevented=true});
    assert(prevented);
    same(a.taps,[]);eq(before(),start);
    a.event('pointerdown',1);a.event('pointermove',1,20,0);a.event('pointerup',1,20,0);a.flush();
    assert(camera.camera().yaw>lens.yaw);
  });
  test('Double-clicking a legal destination returns to the active traveler at the same zoom without moving',()=>{
    controlled();roll([5,2]);const a=worldHarness();a.sync();
    const camera=window.CelestialWorld, state=before();
    a.key('-');a.key('ArrowLeft');a.down('d');a.up('d');a.flush();
    const lens=camera.camera(), panned=a.views.at(-1);
    assert(a.flags.has('freeCamera'));
    a.tap(1,'mouse');a.advance(190);
    same(a.taps,[]);
    // Hold the second press beyond the first click's deadline.
    a.event('pointerdown',1,2,1,{pointerType:'mouse'});a.advance(500);
    a.event('pointerup',1,2,1,{pointerType:'mouse'});
    a.event('dblclick',1,2,1);a.advance(500);a.flush();
    assert(!a.flags.has('freeCamera'));
    const focused=a.views.at(-1);
    eq(focused.x,worldPoint(s.p[s.a].x)[0]);eq(focused.distance,panned.distance);
    same(camera.camera(),lens);same(a.taps,[]);eq(before(),state);
    a.key('m');a.tap(0,'mouse');a.event('dblclick',0);a.advance(500);a.flush();
    eq(a.views.at(-1).wide,false);same(a.taps,[]);eq(before(),state);
  });
  test('Mouse picks wait for a second press and cancel on blur, scene changes, popups or disabled targets',()=>{
    controlled();roll([5,2]);const a=worldHarness();a.sync();
    const state=before();
    a.tap(1,'mouse');a.blur();a.advance(500);
    a.tap(1,'mouse');a.sync();a.advance(500);
    a.tap(1,'mouse');m.open=true;a.advance(500);m.open=false;
    const tile=a.boardNodes.get(1);
    a.tap(1,'mouse');tile.disabled=true;a.advance(500);tile.disabled=false;
    a.tap(1,'mouse');tile.closest=()=>({});a.advance(500);tile.closest=()=>null;
    a.tap(1,'mouse');a.advance(160);same(a.taps,[]);eq(before(),state);
    a.advance(200);same(a.taps,[1]);eq(s.phase,'offer');
    a.advance(500);same(a.taps,[1]);
  });
  test('Touch and pen taps still select a destination immediately',()=>{
    for(const type of ['touch','pen']){
      controlled();roll([5,2]);const a=worldHarness();a.sync();
      a.tap(1,type);same(a.taps,[1]);eq(s.phase,'offer');
      a.advance(500);same(a.taps,[1]);
    }
  });
  test('Zooming out cannot extend the closest horizontal pan stops, and vertical reach is symmetric',()=>{
    for(const [width,height] of [[800,500],[390,844]]){
      controlled();
      const a=worldHarness(),camera=window.CelestialWorld,view=()=>a.views.at(-1);
      a.area.clientWidth=width;a.area.clientHeight=height;a.sync();
      const drag=(dx,dy)=>{
        a.event('pointerdown',0,0,0,{button:2});
        a.event('pointermove',0,dx,dy,{button:2});
        a.event('pointerup',0,dx,dy,{button:2});a.flush();
      };
      const close=(actual,want)=>assert(Math.abs(actual-want)<1e-6,actual+' should equal '+want);
      for(const dir of [-1,1]){
        for(let i=0;i<20 && camera.camera().zoom<180;i++)a.key('+');
        eq(camera.camera().zoom,180);
        const near=view();
        const edge=worldPoint(dir<0?-darkLimit():lightLimit())[0];
        drag(-dir*50000,0);
        const stop=view().x;
        close(stop,edge+dir*.28*width*near.pixel*near.distance/near.focal);
        for(let i=0;i<20 && camera.camera().zoom>28.001;i++)a.key('-');
        close(camera.camera().zoom,28);close(view().x,stop);
        const key=dir<0?'a':'d';
        a.down(key);a.flush();a.up(key);close(view().x,stop);
        camera.focus();a.flush();
        drag(0,dir*50000);
        const far=view();
        close(far.y,dir*.306*height*far.pixel*far.distance/far.focal/Math.cos(far.pitch));
        camera.focus();a.flush();
      }
    }
  });
  test('A pan stops near either threshold and releases for a landing, new turn or map focus',()=>{
    controlled();roll([5,2]);const a=worldHarness();a.sync();
    const camera=window.CelestialWorld;
    for(const n of [-darkLimit(),lightLimit()]){
      const dx=-Math.sign(n)*50000;
      a.event('pointerdown',0,0,0,{shiftKey:true});a.event('pointermove',0,dx,50000);
      a.event('pointerup',0,dx,50000);a.flush();
      const v=a.views.at(-1);
      assert(Math.sign(v.x)===Math.sign(n));
      const [x,y]=worldPoint(n);
      const margin=v.width*v.distance/v.focal;
      assert(Math.abs(v.x-x)<margin*.5 && Math.abs(v.y-y)<margin*.5);
      camera.focus();a.flush();
    }
    selectPath(1);play('offer',0,Seer);a.sync();
    eq(a.views.at(-1).x,worldPoint(1)[0]);
    a.down('d');a.flush();assert(a.views.at(-1).x>worldPoint(1)[0]);
    play('nextTurn');a.sync();eq(a.views.at(-1).x,0);
    a.down('a');a.up('a');a.flush();
    a.key('m');assert(a.views.at(-1).wide);
    camera.focus();a.flush();eq(a.views.at(-1).x,0);eq(a.views.at(-1).wide,false);
  });
  test('Projection margins follow the party rail and clear in cinematic mode',()=>{
    controlled();const a=worldHarness();
    a.area.clientWidth=1000;a.area.clientHeight=640;
    a.ui.company={getBoundingClientRect:()=>({left:788,width:188})};a.sync();
    const v=a.views.at(-1);
    eq(v.cx,v.width/2-188*.4*v.pixel);eq(v.safeRight,220*v.pixel);eq(v.safeBottom,v.height*.27);
    a.flags.add('cleanSky');a.sync();
    const cinema=a.views.at(-1);
    eq(cinema.cx,cinema.width/2);eq(cinema.safeRight,0);eq(cinema.safeBottom,0);
    a.flags.delete('cleanSky');a.area.clientWidth=390;
    a.ui.company={getBoundingClientRect:()=>({left:12,width:366})};a.sync();
    const phone=a.views.at(-1);
    eq(phone.cx,phone.width/2);eq(phone.safeRight,0);eq(phone.safeBottom,phone.height*.36);
  });
  test('Shared-tile gift moves one light, with no phantom transfer on a declined request or undo',()=>{
    controlled(); const a=worldHarness(false);a.sync();
    const before=structuredClone(s.p);
    window.CelestialWorld.transfer(before);assert(!a.scene().gift);
    commands.give(1,Seer,false);a.sync();
    window.CelestialWorld.transfer(before);
    eq(a.scene().gift.id,Seer);eq(a.scene().gift.local,true);
    eq(a.scene().gift.from,0);eq(a.scene().gift.to,1);
    same(a.scene().pawns.map(p=>p.h.length),[0,2,1,1]);
    s.p=before;a.sync();
    assert(!a.scene().gift);
    same(a.scene().pawns.map(p=>p.h.length),[1,1,1,1]);
  });
  test('Every leg touches its island in either direction and only the final landing changes the game',()=>{
    const {hopMotion,hopFrame}=window.CelestialScene;
    controlled();
    me().h=[Wanderer];s.slot[-2]=Seer;
    s.map[-2]=Path.SunrisePass;arrive(me(),-2);resetSpread(Sky.Radiance);begin();
    roll([6,2]);
    const prev=read(),sight=JSON.stringify(s.seen),from=seatAt(prev,0);
    commands.move(3);eq(s.phase,'offer');
    eq(JSON.stringify(s.seen),sight);
    commands.offer(0,Wanderer);eq(here(),3);
    assert(!s.seen[-1] && !s.seen[1] && !s.seen[2]);
    const after=read(),state=before();
    for(const [start,end] of [[-2,3],[3,-2],[-5,5],[0,-1]]){
      const jump=hopMotion(from,start,end,300);
      const stops=[];
      for(let k=0;k<jump.count;k++){
        const startTime=jump.start+k*jump.stride;
        const middle=hopFrame(jump,startTime+(jump.stride-jump.pause)/2,after);
        const touch=hopFrame(jump,startTime+jump.stride-jump.pause/2,after);
        eq(middle.walk,.5);eq(touch.walk,1);eq(touch.contact,.5);
        stops.push(touch.step);
        if(k+1<jump.count){
          same(touch.to,hopFrame(jump,startTime+jump.stride,after).from);
          eq(touch.to[1],worldPoint(touch.step)[1]+.025);
        }else eq(touch.to,null);
      }
      same(stops,Array.from({length:Math.abs(end-start)},(_,i)=>start+(i+1)*Math.sign(end-start)));
    }
    eq(before(),state);
  });
  test('Forced descents preserve facing and recover after landing. Voluntary steps turn normally',()=>{
    const {hopMotion,hopFrame}=window.CelestialScene;
    for(const facing of [1,-1])for(const hard of [false,true]){
      controlled();
      const n=hard?2:1;
      if(facing<0)arrive(me(),-1);
      roll([1,hard?6:5]);
      const a=worldHarness(false);
      a.sync();
      const origin=here(), prior=read(), from=seatAt(prior,0);
      const dest=origin-n;
      commands.move(dest);
      eq(here(),dest);
      eq(s.landingFall,hard?'Hard Fall':'Fall');
      const trip=hopMotion(from,origin,dest,0,s.landingFall,facing);
      const landing=trip.end-trip.recovery-trip.pause;
      const after=read();
      const impact=hopFrame(trip,landing,after);
      eq(impact.step,dest);eq(impact.walk,1);eq(impact.facing,facing);
      eq(impact.pose.backward,facing===1);
      eq(Math.sign(impact.pose.angle),-facing);
      eq(Math.abs(impact.pose.angle)>1,hard);
      assert(hopFrame(trip,landing+100,after).pose.compression>.5);
      assert(Math.abs(hopFrame(trip,trip.end,after).pose.angle)<1e-6);
      window.CelestialWorld.sync(pathChoices());a.flush(340);
      eq(a.motion().facing,facing);eq(a.motion().pose.backward,facing===1);
      a.flush(landing-340+90);assert(a.motion().pose.compression>0);
      a.flush(700);eq(a.motion().facing,facing);assert(!a.motion().pose);
      const voluntary=hopFrame(hopMotion(from,origin,dest,0),340,after);
      eq(voluntary.pose,null);eq(voluntary.facing,-1);
    }
  });
  test('Each Light landing sounds once. The last step releases the Guide instead of a footstep',()=>{
    const saved=journeyAudio.play;
    try{
      for(const count of [1,2,5]){
        controlled();
        if(count===5){
          me().h=[Wanderer];s.slot[-2]=Seer;
          s.map[-2]=Path.SunrisePass;arrive(me(),-2);resetSpread(Sky.Radiance);begin();
        }
        roll([6,2]);
        const dest=here()+count;
        const a=worldHarness(false),world=window.CelestialWorld;
        commands.move(dest);eq(s.phase,'offer');a.sync();
        const prior=structuredClone(s),heard=[];
        journeyAudio.play=keys=>heard.push(...keys);
        commands.offer(0,hand()[0]);
        world.sync(pathChoices());
        const cues=journeyCues(prior,s);
        same(cues,Array(count-1).fill('move').concat('place'));
        world.pathExchange(prior);assert(world.stepSounds(cues));
        const trip=window.CelestialScene.hopMotion([0,0,0],prior.p[0].x,dest,0);
        a.flush(1);
        eq(a.scene().exchange.start,600+trip.end-trip.pause);
        for(let j=0;j<count;j++){
          a.flush(trip.stride-(j?2:trip.pause+2));
          eq(heard.length,j);
          assert(!a.shown().find(p=>p.n===dest)?.lamp);
          a.flush(2);
          same(heard,cues.slice(0,j+1));
        }
        a.flush(40);same(heard,cues);
        a.flush(1500);same(heard,cues);assert(!a.scene().exchange);
        assert(a.shown().find(p=>p.n===dest)?.lamp);
      }
    }finally{journeyAudio.play=saved}
  });
  test('An empty landing adds one footfall, then the final impact, at every speed',()=>{
    const saved=journeyAudio.play,original=window.CelestialProfile.data.speed;
    try{
      for(const speed of [45,100,180])for(const kind of ['fall','hardFall'])for(const modifiers of [false,true]){
        controlled();window.CelestialProfile.data.speed=speed;
        // Empty every Dark Path. The slide still ends on the next island.
        for(let n=1;n<=5;n++){s.slot[n]=s.slot[-n];delete s.slot[-n];s.seen[n]=true}
        if(modifiers){
          s.map[1]=Path.GlassRidge;arrive(me(),1);resetSpread(Sky.Undertow);begin();
        }
        roll([1,kind==='fall'?5:6]);
        const origin=here(),count=(kind==='fall'?2:3)+(modifiers?2:0);
        commands.move(origin-count);eq(s.phase,'catch');commands.fall();eq(here(),origin-count);
        const heard=[];
        journeyAudio.play=([key],at)=>heard.push([key,at]);
        const motion=window.CelestialScene.hopMotion(worldPoint(origin),origin,here(),100,s.landingFall);
        beginFootfalls(motion,[kind]);
        for(let n=100;n<motion.end;n+=16)soundFootfalls(motion,n);
        eq(heard.length,count+1);eq(heard[0][0],'fallAir');
        for(let i=1;i<=count;i++){
          const [key,at]=heard[i];
          eq(key,kind+(i===count?'Impact':'Step'));
          const touch=window.CelestialScene.hopFrame(motion,at+.001,read());
          eq(touch.step,origin-i);eq(touch.walk,1);
          assert(touch.contact<.001);
        }
      }
    } finally {journeyAudio.play=saved;window.CelestialProfile.data.speed=original}
  });
  test('A distant Martyr and the active traveler reach the destination together',()=>{
    controlled();s.p[1].h=[Guide.Martyr];s.slot[-3]=Guardian;arrive(s.p[1],-4);
    roll([6,2]);commands.move(2);
    const a=worldHarness(false);a.sync();
    const prior=structuredClone(s);
    commands.offer(1,Guide.Martyr);
    const flight=SceneProfile.pathExchange(prior,s);
    eq(flight.mover,0);eq(flight.i,1);eq(flight.n,2);eq(flight.leave,0);
    same(journeyCues(prior,s),['move','martyr']);
    eq(SceneProfile.pathExchange(s,s),null);
    const world=window.CelestialWorld;
    world.sync(pathChoices());world.pathExchange(prior);
    a.flush(950);
    const e=a.scene().exchange;
    eq(e.aid,'martyr');eq(e.start+.8*e.duration,600+1040);
    assert(a.motion().walk<1);
    a.flush(90);eq(a.motion().walk,1);
    assert(!a.shown().find(p=>p.n===2)?.lamp);
    a.flush(1500);assert(!a.scene().exchange);
  });
  test('The Guardian reaches the catch at impact and is not sent for a declined rescue',()=>{
    for(const accept of [true,false]){
      controlled();hand().push(s.slot[-1]);delete s.slot[-1];
      roll([1,5]);commands.move(-2);eq(s.phase,'catch');
      const a=worldHarness(false), world=window.CelestialWorld;a.sync();
      const prior=structuredClone(s);
      if(accept)commands.catchFall();else commands.fall();
      world.sync(pathChoices());world.pathExchange(prior);a.flush(310);
      const e=a.scene().exchange;
      if(!accept){assert(!e);continue}
      eq(e.i,1);eq(e.mover,0);eq(e.n,-1);eq(e.aid,'guardian');
      eq(e.start+.8*e.duration,600+540);
      assert(!a.shown().find(p=>p.n===-1)?.lamp);
      a.flush(230);eq(a.motion().walk,1);assert(a.motion().pose);
      a.flush(500);assert(!a.scene().exchange);
      assert(a.shown().find(p=>p.n===-1)?.lamp);
    }
  });
  test('Only a committed dice Guide or Architect shines, on its hand slot or borrowed jewel',()=>{
    for(const id of [Seer,Guide.Weaver,Guide.Alchemist,Architect])for(const borrowed of [false,true]){
      controlled();
      for(const p of s.p)p.h=p.h.filter(k=>k!==id);
      for(const n of boardNums())if(s.slot[n]===id)delete s.slot[n];
      me().h=[Shepherd];
      if(borrowed){
        s.slot[1]=id;s.map[1]=Path.SunrisePass;arrive(me(),1);
        resetSpread(Sky.Transcendence);begin();
      }else hand().push(id);
      s.seen[-1]=s.seen[-2]=true;
      roll([4,2]);
      const prior=structuredClone(s),a=worldHarness(false),world=window.CelestialWorld;
      a.sync();
      eq(SceneProfile.guideActivation(prior,s),null);
      if(id===Architect)commands.swap(-2,-1);
      else commands.change(id,diceActions().find(r=>r.source===id).index);
      same(SceneProfile.guideActivation(prior,s),borrowed?{n:1}:{i:0,slot:1});
      world.sync(pathChoices());world.pathExchange(prior);a.flush(215);
      eq(a.scene().shine.id,id);
      eq(SceneProfile.guideActivation(s,s),null);
      a.flush(1000);assert(!a.scene().shine);
    }
  });
  test('The Architect holds the chosen framing through the swap, then returns to the traveler',()=>{
    controlled();s.a=2;begin();arrive(s.p[0],-1);arrive(s.p[1],-2);
    const a=worldHarness(false),world=window.CelestialWorld;
    a.sync();
    const origin=a.views.at(-1).x, lens=world.camera();
    const initialDistance=a.views.at(-1).distance;
    architectPick={first:null,targets:new Set([-4,-2,-1,1,3])};
    a.sync();a.flush(64);
    eq(a.views.at(-1).distance,initialDistance);
    architectPick={first:-1,targets:new Set([-2])};
    a.sync();
    for(let i=0;i<15;i++)a.flush(64);
    const pick=a.views.at(-1);
    assert(pick.x<origin-1);
    eq(pick.distance,initialDistance);
    const prior=structuredClone(s);
    commands.swap(-2,-1);architectPick=null;
    world.sync(pathChoices());world.pathExchange(prior);
    for(const dt of [40,440,540]){
      a.flush(dt);
      const current=a.views.at(-1);
      for(const key of ['x','y','z','distance','yaw','pitch','cy'])eq(current[key],pick[key]);
    }
    for(let i=0;i<25;i++)a.flush(64);
    assert(Math.abs(a.views.at(-1).x-origin)<.005);
    eq(a.views.at(-1).distance,initialDistance);
    same(world.camera(),lens);
  });
  test('The Architect preserves a player zoom, including a roll already widened for movement',()=>{
    for(const after of [false,true]){
      controlled();s.a=2;begin();arrive(s.p[0],-1);arrive(s.p[1],-2);
      const a=worldHarness(),world=window.CelestialWorld;
      a.sync();a.key('+');a.key('+');a.key('+');
      if(after){roll([6,2]);a.sync()}
      const distance=a.views.at(-1).distance,lens=world.camera();
      architectPick={first:-1,targets:new Set([-2])};a.sync();
      eq(a.views.at(-1).distance,distance);
      commands.swap(-2,-1);architectPick=null;a.sync();
      eq(a.views.at(-1).distance,distance);
      same(world.camera(),lens);
      a.key('-');assert(a.views.at(-1).distance>distance);
    }
  });
  test('Both Shepherd flights frame the two travelers, then restore the player’s zoom and focus',()=>{
    for(const send of [false,true]){
      controlled();
      me().h=send?[Shepherd,Seer]:[Shepherd];
      s.p[3].h=send?[]:[Seer];
      s.map[-3]=Path.Rampart;
      s.map[3]=Path.FaultLine; // Veiled Valley would prevent the outgoing transfer.
      s.slot[3]=s.slot[-3];delete s.slot[-3];
      arrive(me(),-3);arrive(s.p[1],3);
      resetSpread(Sky.Duality);begin();
      const a=worldHarness(false),world=window.CelestialWorld;
      a.sync();a.key('+');a.key('+');
      const advanceFrames=n=>{for(let i=0;i<n;i++)a.flush(64)};
      advanceFrames(30);
      const close=a.views.at(-1),lens=world.camera(),prior=structuredClone(s);
      if(send)commands.give(1,Seer,true);
      else commands.requestGuide(1,Guardian);
      eq(s.used,Shepherd);
      const state=before();
      a.sync();world.transfer(prior.p,shepherdDirection(prior,s));
      advanceFrames(17);
      const gift=a.scene().gift,mid=a.views.at(-1);
      eq(gift.shepherd,send?'shepherdSend':'shepherdReceive');
      same([gift.from,gift.to,gift.id],send?[0,1,Seer]:[1,0,Guardian]);
      for(const i of [0,1]){
        assert(a.people().includes(i));
        const p=project(mid,worldPoint(s.p[i].x));
        assert(p.x>0 && p.x<mid.width && p.y>0 && p.y<mid.height);
      }
      same(world.camera(),lens);
      advanceFrames(50);
      assert(!a.scene().gift);
      const restored=a.views.at(-1);
      assert(Math.abs(restored.x-close.x)<.01 && Math.abs(restored.distance-close.distance)<.01);
      same(world.camera(),lens);
      eq(before(),state);
    }
  });
  test('Reduced motion skips the Shepherd flight and camera change',()=>{
    controlled();
    me().h=[Shepherd];s.p[3].h=[Seer];arrive(s.p[1],-4);
    const a=worldHarness();a.sync();
    const prior=structuredClone(s),lens=window.CelestialWorld.camera();
    commands.requestGuide(1,Guardian);
    eq(s.used,Shepherd);
    a.sync();window.CelestialWorld.transfer(prior.p,shepherdDirection(prior,s));a.flush();
    assert(!a.scene().gift);
    same(window.CelestialWorld.camera(),lens);
    same(a.scene().pawns[0].h,[Shepherd,Guardian]);
  });
  test('Tutorial keeps the 3D camera active and preserves view controls after exiting',()=>{
    controlled();
    const a=worldHarness();
    a.sync();
    lesson={};
    a.sync();
    eq(a.flags.has('is-world'),true);
    eq(a.ui.changeView.hidden,true);
    lesson=null;
    a.sync();
    eq(a.flags.has('is-world'),true);
    eq(a.ui.changeView.hidden,false);
  });
  test('The final Dark roll and Focus stay over the Precipice, including with manual zoom',()=>{
    controlled();
    arrive(me(),-5);
    begin();
    const a=worldHarness();
    a.sync();
    a.key('-');const lens=window.CelestialWorld.camera();
    assert(!inspectNode(a.scene(),-6));
    same(a.taps,[]);
    eq(s.phase,'before');
    roll([1,6]);
    commands.resolveTest();
    a.sync();
    eq(a.root.dataset.region,'night');
    eq(a.ui.worldTitle.textContent,'The Abyss');
    eq(a.scene().pawns[0].n,-5);
    same(a.scene().focus,[-5]);
    eq(a.views.at(-1).x,worldPoint(-5)[0]);
    window.CelestialWorld.focus();a.flush();
    eq(a.views.at(-1).x,worldPoint(-5)[0]);
    eq(window.CelestialWorld.camera().zoom,lens.zoom);
    eq(a.finale(),1);
    eq(here(),-5);
    eq(s.phase,'end');
  });
  test('Departure keeps the winner in the sunlight at the Summit, including after a reload',()=>{
    complete('5/5');
    arrive(me(),5);begin();
    const a=worldHarness(false);
    a.sync();roll([6,1]);commands.resolveTest();a.sync();
    const saved=before();
    eq(s.end,'Enlightenment');
    const shot=()=>a.views.at(-1).epilogue;
    assert(!shot().done && !shot().home);
    assert(a.people().includes(s.a));
    a.flush(3400);
    assert(shot().done && shot().landed && !shot().home);
    assert(a.people().includes(s.a));
    const restored=worldHarness(false);
    restored.sync();
    assert(restored.people().includes(s.a));
    eq(before(),saved);
  });
  test('Transcendence pauses, crosses each Guide and reforms beside the other travelers without moving the saved pawn',()=>{
    complete('9/9');
    s.a=2;arrive(me(),9);begin();
    const a=worldHarness(false);
    a.sync();roll([6,1]);commands.resolveTest();a.sync();
    const saved=before();
    eq(s.end,'Enlightenment');
    const shot=()=>a.views.at(-1).epilogue;
    const at=time=>{a.flush(time-shot().time);eq(shot().time,time);return shot()};
    const {depart,stride,arrival,duration}=shot();
    const held=at(depart-1000).point;
    same(at(depart).point,held);
    for(let n=9;n>0;n--){
      const f=n===9?shot():at(depart+(9-n)*stride);
      const node=inspectNode(a.scene(),n);
      const jewel=window.CelestialScene.guideItem(node,item(node));
      eq(f.point[0],jewel.x);eq(f.point[2],jewel.z);
      assert(f.point[1]>jewel.y);
      const v=a.views.at(-1),screen=project(v,f.point);
      assert(screen.y>.18*v.height && screen.y<.56*v.height);
      assert(screen.x>.25*v.width && screen.x<.75*v.width);
      assert(!a.people().includes(s.a) && !f.landed);
    }
    eq(at(arrival).form,0);
    const forming=at(arrival+1300);
    assert(forming.form>0 && forming.form<1 && !forming.landed);
    const finish=at(duration);
    assert(finish.done && finish.landed && finish.form===1);
    const verifyHome=h=>{
      const party=h.shown().people;
      eq(party.length,4);
      assert(party.every(p=>p.person.n===0));
      eq(new Set(party.map(p=>p.x)).size,4);
      eq(h.scene().pawns[s.a].n,9);
      eq(before(),saved);
    };
    verifyHome(a);
    window.CelestialWorld.replayEnding(true);a.flush();
    assert(!shot().landed && !shot().done);
    window.CelestialWorld.replayEnding(false);a.flush();
    assert(!shot().done,'A second click cannot fast-forward a replay');
    a.flush(duration);
    verifyHome(a);
    for(const reduced of [false,true]){
      const restored=worldHarness(reduced);
      restored.sync();
      assert(restored.views.at(-1).epilogue.done);
      verifyHome(restored);
    }
  });
  for(const n of [-5,9]){
    test('At '+(n<0?'the Precipice':'the Summit')+' only the departing traveler loses their hit target',()=>{
      if(n>0)complete('5/9');else controlled();
      arrive(me(),n);
      arrive(s.p[1],n);
      begin();
      const a=worldHarness(false);
      a.sync();
      assert(a.people().includes(0) && a.people().includes(1));
      roll(n<0?[1,6]:[6,1]);
      commands.resolveTest();
      eq(s.phase,'end');
      const saved=before();
      a.sync();
      assert(a.finale()>0 && a.finale()<1);
      for(let frame=0;frame<6;frame++){
        assert(!a.people().includes(0) && a.people().includes(1));
        same(a.scene().focus,[n]);
        eq(a.views.at(-1).x,worldPoint(n)[0]);
        eq(a.scene().pawns[0].n,n);
        eq(before(),saved);
        a.flush();
      }
      eq(a.finale(),1);
      const restored=worldHarness(false);
      restored.sync();
      eq(restored.finale(),1);
      assert(!restored.people().includes(0) && restored.people().includes(1));
      eq(before(),saved);
    });
  }
}
