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
const names=['cards','engine','actions','cues','moments','controls','table','storage','tutorial','scene-profile','islands','software','scene','travelers','world-art'];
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
  addEventListener:noop,journeyAudio:{play:noop},mayPlay:()=>true,controls:()=>true,online:null,localPlayEnabled:true};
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
      if(isThreshold(t.n)){
        eq(t.title,'???');
        eq(t.place,'???');
      }else{
        eq(t.kind,'unknown');
        eq(t.title,loc(t.n));
      }
      const terrain=item(t);
      eq(terrain.alpha,0,'a veiled Path must not draw terrain, even when selectable');
      eq(t.watcher,slot(t.n)?'?':null);
      const jewel=window.CelestialScene.guideItem(t,terrain);
      if(t.watcher)assert(jewel.alpha>0 && jewel.alpha<1,'the waiting Guide must remain dimly visible');
      else eq(jewel,null);
      if(t.faceDown){
        eq(t.can,false);
        eq(t.cue,'');
        assert(!scene.focus.includes(t.n),'inactive Path changed camera focus');
      }else assert(t.can || t.cue==='Catch' || t.cue===(s.phase==='offer'?'Offer a guide':'Landing'));
    }
    same(scene.pawns.map(p=>p.n),s.p.map(p=>p.x));
    for(const [n,kind] of [[-darkLimit(),'precipice'],[lightLimit(),'summit']]){
      const node=inspectNode(scene,n);
      eq(node?.kind,kind,'the threshold remains a navigation target even in mist');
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
    test(journey+' opens with only Origin visible while the rules still know both thresholds',()=>{
      start(journey);
      eq(s.seen[-darkLimit()],true);
      eq(s.seen[lightLimit()],true);
      const opening=read();
      same(revealed(opening),[0]);
      same(previewNums(opening),[]);
      same(opening.nodes.filter(t=>t.faceDown).map(t=>t.n),boardNums().filter(n=>n!==0));
      const wide=paintScene(opening,1280,720,.3,.48,1,true);
      same(wide.map(p=>p.n).sort((a,b)=>a-b),boardNums());
      for(const p of wide.filter(p=>isThreshold(p.n))){
        eq(p.mist,0);
        assert(!p.rect,'an unreached threshold has no idle nameplate');
      }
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
      test(journey+' '+(side===1?'Summit':'Precipice')+' reveals only on landing and remains through retreat, ending and reload',()=>{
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
        const unseen=inspectNode(read(),boundary);
        assert(!unseen.can && !unseen.found && unseen.faceDown);
        same(read().focus,[prior]);
        roll([5,2]);
        const choice=inspectNode(read(),boundary);
        eq(choice.kind,kind);
        eq(choice.can,true);
        assert(!choice.found && !choice.faceDown);
        const painted=paintScene(read(),1024,540,.3,.48);
        const target=painted.find(p=>p.n===boundary);
        eq(pick(painted,target.pt.x,target.pt.y)?.n,boundary);
        eq(target.mist,0,'a legal move must not clear the mist');
        assert(read().focus.includes(boundary));
        selectPath(boundary);
        if(side===1){
          eq(s.phase,'offer');
          eq(read().pawns[0].n,prior);
          const pending=inspectNode(read(),boundary);
          eq(pending.cue,'Offer a guide');
          assert(!pending.can && !pending.found);
          play('cancelMove');
          same(inspectNode(read(),boundary),choice);
          selectPath(boundary);
          commands.offer(0,hand()[0]);
        } else {
          eq(s.phase,'discover');
          commands.discover(-1);
        }
        eq(here(),boundary);
        eq(s.phase,'done');
        eq(s.test,false);
        const landing=read();
        const arrived=inspectNode(landing,boundary);
        eq(arrived.kind,kind);
        assert(arrived.found && !arrived.faceDown);
        eq(item(arrived).alpha,1);
        assert.notEqual(item(arrived).mesh,item(choice).mesh);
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
        if(side===1)assert(inspectNode(read(),prior).trail,'Descend draws its required route');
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
  test('The Guardian can avert a first Precipice visit without hiding the Retrace route',()=>{
    controlled();
    s.map[-3]=Path.BeaconHill;
    hand().push(s.slot[-4]);delete s.slot[-4];
    for(const x of [-1,-2,-3])arrive(me(),x);
    begin();roll([1,5]);selectPath(-5);
    eq(s.phase,'catch');
    const pending=inspectNode(read(),-5);
    assert(!pending.found && pending.cue==='Landing');
    commands.catchFall();
    eq(here(),-4);
    assert(!inspectNode(read(),-5).found);
    commands.endDiscovery();roll([5,2]);
    eq(pathChoices().find(r=>r.x===-5)?.travel,'Retrace');
    const choice=inspectNode(read(),-5);
    assert(choice.can && !choice.found);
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
    for(const wide of [false,true]){
      const painted=paintScene(pending,1024,540,.3,.48,1,wide);
      const rescue=painted.find(spot=>spot.n===-1);
      assert(rescue && !rescue.caption?.subtitle,'the catch target has no redundant label');
    }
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
    same(revealed(read()),[-1,0]);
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
                const center=inView(v,worldPoint(n,n<0?scene.dark:scene.light));
                assert(center.x>last,'journey flipped sideways');
                last=center.x;
              }
              const zoom=frame(scene,wide,yaw,pitch,1.25,w,h);
              assert(zoom.distance<camera.distance);
              count++;
            }
    t.diagnostic(count+' camera configurations');
  });
  test('Only the actual threshold rims gain clearance, from hidden mist to occupied deck',()=>{
    const {cm}=window.CelestialScene, profile=window.CelestialProfile.data;
    const {rise,tiles}=profile;
    const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' differs from '+b);
    try{
      profile.tiles={};
      for(const journey of ['5/5','5/9','9/9']){
        start(journey);
        const hidden=read(),board=complete(journey);
        for(const step of [0,40,65]){
          profile.rise=step;
          for(const dir of [-1,1]){
            const end=dir<0?-board.dark:board.light;
            const y=n=>worldPoint(n)[1]/cm;
            for(let n=dir;n!==end;n+=dir)near(y(n)-y(n-dir),dir*step);
            near(y(end)-y(end-dir),step*(dir>0?1.30:-1.15));
            near(item(inspectNode(hidden,end)).y,y(end)*cm);
            const deck=item(inspectNode(board,end));
            near(deck.y,y(end)*cm);
            board.pawns[0].n=end;
            near(seatAt(board,0)[1],deck.y+.025);
            profile.tiles[end]={up:7};
            near(y(end),deck.y/cm+7);
            delete profile.tiles[end];
          }
        }
      }
    }finally{profile.rise=rise;profile.tiles=tiles}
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
      if(isThreshold(node.n)){
        // The threshold fades into view beneath a traveler already at rest.
        eq(from.y,finish.y);eq(half.y,finish.y);
        eq(from.scale,finish.scale);eq(half.scale,finish.scale);
      }else assert(from.y<half.y&&half.y<finish.y);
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
  function landmarkProfile(kind,n){
    const {mesh}=item({kind,n,found:true});
    // Sample the footprint from several directions, including the diagonals.
    // A square with a circular compass on top must not pass as a round island.
    const rim=Array.from({length:16},(_,i)=>{
      const angle=i*Math.PI/8;
      return {x:Math.cos(angle),z:Math.sin(angle),radius:0};
    });
    let rear=0,tip=0;
    for(let i=0;i<mesh.length;i+=10){
      const x=mesh[i],y=mesh[i+1],z=mesh[i+2];
      const normal=Math.hypot(mesh[i+3],mesh[i+4],mesh[i+5]);
      assert(Math.abs(normal-1)<1e-5,kind+' needs unit face normals');
      if(z<0)rear=Math.max(rear,y);
      tip=Math.min(tip,y);
      if(y<=0)for(const axis of rim)axis.radius=Math.max(axis.radius,x*axis.x+z*axis.z);
    }
    const radii=rim.map(axis=>axis.radius),radius=Math.min(...radii);
    if(kind==='origin'){
      for(const i of [2,6,10,14])assert(radii[i]>1.25*radius && radii[i]<1.4*radius,'Origin needs four clipped corners');
    }else assert(Math.max(...radii)<1.16*radius,kind+' should have a round silhouette');
    // Look down the center of the deck. Allow the fine relief of the inlay
    // but keep the walking surface at the height used by the traveler.
    const draw=terrainRenderer();
    const v=view({center:0,yaw:0,pitch:Math.PI/2,distance:8,focal:150},101,101);
    draw(v,[{mesh,x:0,y:0,z:0}]);
    assert(draw.occluded(v.cx,v.cy,v.distance+.05) && !draw.occluded(v.cx,v.cy,v.distance-.05),
      kind+' needs a level landing at the center');
    return {radius,rear,tip};
  }
  test('Origin retains the original square landing and its two gate lamps',()=>{
    const {radius,rear}=landmarkProfile('origin',0);
    eq(window.CelestialIsland.originRadius,1.5);
    assert(Math.abs(radius-1.5)<.02,'Original stonework should be three units wide');
    assert(Math.abs(rear-1.253)<.001,'Original taller gate lamp should be on the rear rim');
  });
  test('The round thresholds are broad, with the Summit rising and the Precipice plunging',()=>{
    const summit=landmarkProfile('summit',5),precipice=landmarkProfile('precipice',-5);
    assert(summit.radius>1.9 && precipice.radius>1.9);
    assert(summit.rear>1.4 && summit.rear>precipice.rear);
    assert(precipice.tip < -2 && precipice.tip<summit.tip);
  });
  const scenicPaths=Object.values(Path);
  test('Scenic Paths leave the central compass clear on either side of Origin',()=>{
    const render=terrainRenderer();
    const v=view({center:0,yaw:0,pitch:Math.PI/2,distance:8,focal:400},101,101);
    v.cy=v.cx;
    for(const kind of scenicPaths)for(const n of [-1,1]){
      const name=paths[kind][0],{mesh}=item({kind,n,found:true});
      assert(mesh.length>0 && mesh.length%30===0 && mesh.every(Number.isFinite),name);
      assert(mesh.length/30<4000,name+' exceeds the per-island triangle budget');
      // A branch may cross the walking area even when its ends are outside.
      // Sample the rendered depth of the entire central disk at 50 px per unit.
      render(v,[{mesh,x:0,y:0,z:0}]);
      const radius=.72*v.focal/v.distance;
      for(let x=-radius;x<=radius;x++)for(let y=-radius;y<=radius;y++){
        if(x*x+y*y>radius*radius)continue;
        assert(render.occluded(v.cx+x,v.cy+y,v.distance+.05) &&
          !render.occluded(v.cx+x,v.cy+y,v.distance-.05),name+' needs a clear, level compass');
      }
    }
  });
  test('Only discovered platforms contribute terrain pixels and occlude what lies behind them',()=>{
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
        eq(alpha,node.found?255:0);
        eq(draw.occluded(p.x,p.y,p.depth+3),node.found);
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
      const hidden={...item({n:1,kind:'unknown',extent:5,found:false}),x:0,y:0,z:0};
      assert(!render(hidden,100).some(Boolean),'ambient light revealed a hidden platform');
      for(const [kind,n] of [['precipice',-5],['origin',0],['summit',5],[Object.values(Path)[0],-1],[Path.Observatory,1]]){
        const stone={...item({n,kind,extent:5,found:true}),x:0,y:0,z:0};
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
  test('The Beacon offers Keep watch, with no travel or duplicate sound',()=>{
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
  test('The Beacon sounds once on contact and when the Fool changes the watch',()=>{
    const saved=journeyAudio.play;
    try{
      for(const reduced of [false,true]){
        controlled();s.map[-1]=Path.BeaconHill;resetSpread(-1);
        s.seen[-1]=s.known[-1]=true;
        roll([5,2]);
        const heard=[],a=worldHarness(reduced),world=window.CelestialWorld;
        journeyAudio.play=keys=>heard.push(...keys);
        a.sync();
        const apply=fn=>{
          const old=structuredClone(s);
          fn();world.sync(pathChoices());
          presentAction(old,journeyCues(old,s));
          world.watchfireSound(); // Already consumed.
        };
        apply(()=>commands.move(-1));eq(s.phase,'discover');
        if(!reduced){
          const m=window.CelestialScene.hopMotion([0,0,0],0,-1,0);
          a.flush(m.end-m.pause-1);same(heard,[]);
          a.flush(1);eq(a.motion().walk,1);
        }
        a.flush(300);a.sync();same(heard,['ignite']);
        apply(()=>commands.discover(s.a));assert(!canWatch(s.a));
        same(heard,['ignite','take','extinguish']);
        apply(()=>commands.leaveGuide(Fool));assert(canWatch(s.a));
        same(heard,['ignite','take','extinguish','leave','ignite']);
      }
    }finally{journeyAudio.play=saved}
  });
  test('A passing hop and a change of keepers never restart the Beacon',()=>{
    controlled();s.map[-1]=Path.BeaconHill;s.map[-2]=Path.EchoCave;resetSpread(-1);
    s.seen[-1]=s.known[-1]=true;
    const a=worldHarness(false),world=window.CelestialWorld;
    const heard=[],saved=journeyAudio.play;
    try{
      journeyAudio.play=keys=>heard.push(...keys);
      const move=(i,x)=>{
        arrive(s.p[i],x);s.phase='done';
        world.sync(pathChoices());world.watchfireSound();
      };
      a.sync();move(0,-2);a.flush(485);a.flush(620);same(heard,[]);
      move(0,-1);a.flush(560);same(heard,['ignite']);
      a.flush(100);move(1,-1);a.flush(650);
      move(0,0);a.flush(650);same(heard,['ignite']);
      move(1,0);same(heard,['ignite','extinguish']);
      a.flush(650);
      arrive(s.p[1],-1);a.sync(); // Undo or restoration, with no live action.
      a.flush(650);same(heard,['ignite','extinguish']);
    }finally{journeyAudio.play=saved}
  });
  test('Stargazer’s Point offers a stay and movement on a Light win',()=>{
    controlled();guarded(1);
    s.map[1]=Path.Observatory;arrive(me(),1);begin();roll([5,2]);
    const scene=read();
    assert(observing());
    const node=inspectNode(scene,1);
    eq(node.can,true);eq(node.cue,'Stay');
    assert(inspectNode(scene,2).can);
  });
  test('An occupied beacon gives a successful Abyss roll a distant landing without revealing skipped Paths',()=>{
    controlled();
    s.map[-1]=Path.BeaconHill;arrive(me(),-5);begin();roll([5,2]);
    assert(!inspectNode(read(),-1).can,'a Guide alone cannot light the Beacon');
    arrive(s.p[1],-1);
    const a=worldHarness(false);a.sync();
    const hill=inspectNode(a.scene(),-1);
    eq(hill.cue,'The Beacon');assert(hill.can);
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
    assert(!hidden.guideHover && !hidden.hover && !hidden.labelHover);
    a.tap(-1,'touch','lamp');
    same(inspected,[]);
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
      createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
      putImageData:(image,left=0,top=0)=>painted.push({image,left,top}),
    },context2d()].map(ctx=>({getContext:()=>ctx,style:{}}));
    const area={
      ...make(),clientWidth:520,clientHeight:240,
      boardNames:new Set(),append(el){this.boardNames.add(el);el.remove=()=>this.boardNames.delete(el)},
      get labels(){return new Set([...this.boardNames].filter(el=>el.className==='pathName'))},
      get guideNames(){return [...this.boardNames].filter(el=>el.className==='guideName').map(el=>el.textContent)},
      getBoundingClientRect:()=>({left:23,top:80}),
      querySelectorAll:()=>layers,
      addEventListener:(name,fn)=>{pointerEvents[name]=fn;},
      setPointerCapture:noop,
    };
    const hintParts={strong:{textContent:''},span:{textContent:''},'.secondName':{textContent:''},'.secondEffect':{textContent:''}};
    const pathHint={...make(),offsetWidth:238,offsetHeight:76,visible:false,
      querySelector:selector=>hintParts[selector],
      classList:{toggle:(name,on)=>{if(name==='visible')pathHint.visible=on}}};
    const root={...make(),querySelector:key=>key==='.space'?area:key==='.pathHint'?pathHint:make()};
    const documentMock={
      createElement:tag=>tag==='span'?make():root,documentElement:make(),addEventListener:(name,fn)=>{documentEvents[name]=fn},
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
      area,pathHint,layers,down,up,blur:()=>windowEvents.blur(),visible:()=>documentEvents.visibilitychange(),
      finale:()=>finale,people:()=>shown.people.map(person=>person.i)};
  }
  test('Idle motion keeps the board still at fractional and whole display scales',()=>{
    controlled();begin();
    for(const ratio of [1,1.25,2,3]){
      const a=worldHarness(false);
      globalThis.devicePixelRatio=ratio;
      a.sync();
      const initial=a.shown().map(p=>[p.n,p.pt.x,p.pt.y]);
      for(let i=0;i<12;i++){
        a.advance(345);a.flush(50);
        assert.ok(a.layers.every(layer=>!layer.style.transform));
        same(a.shown().map(p=>[p.n,p.pt.x,p.pt.y]),initial);
      }
    }
  });
  test('After reveal, sunlight climbs the Summit and slow radial mist spills over the Precipice',t=>{
    const savedSeed=seed;
    controlled();
    const original=document.createElement;
    t.after(()=>{document.createElement=original;seed=savedSeed});
    document.createElement=()=>({getContext:()=>({
      createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:()=>{},
    })});
    const sample=(n,time,mist=1,pitch=.46)=>{
      const node={n,extent:5,kind:n>0?'summit':'precipice',found:mist>0};
      const v={...view({center:n,yaw:.31,pitch,distance:9,focal:650},800,600),pixel:1,cinema:true};
      const sky=context2d(),front=context2d(),facets=[],wisps=[];
      let x,y;
      front.transform=()=>{};
      for(const layer of [front,sky]){
        let angle;
        layer.translate=(u,w)=>{x=u;y=w;angle=null};
        layer.rotate=a=>{angle=a};
        layer.drawImage=()=>{
          if(Number.isFinite(angle))wisps.push({x,y,angle,alpha:layer.globalAlpha,front:layer===front});
        };
      }
      front.moveTo=(u,w)=>{x=u;y=w};
      front.stroke=()=>facets.push({x,y,alpha:front.globalAlpha});
      front.fill=()=>{
        if(front.fillStyle==='#fffff2')facets.push({x,y,alpha:front.globalAlpha,glint:true});
      };
      draw({sky,front,terrain:terrainRenderer()},v,{nodes:[node],pawns:[]},
        {motions:[],reveals:new Map(),clearing:new Map([[n,mist]])},time,[],true);
      return n>0?facets:wisps;
    };
    for(const n of [-5,5]){
      same(sample(n,0),[]); // Reduced motion.
      same(sample(n,2.6,0),[]);
      same(sample(n,2.6,.7),[]);
    }
    const light=sample(5,2.6);
    assert(light.some(p=>p.glint && p.alpha>.85));
    assert(light.every(p=>p.y<290));
    same(sample(5,8),[]);
    const fog=sample(-5,2.6);
    assert(fog.some(p=>p.front && p.alpha>.2) && fog.some(p=>!p.front));
    assert(fog.every(p=>p.alpha<=.285));
    // Check actual screen positions overhead. A moving texture alone
    // cannot show whether the vapor is drifting out or circling the rim.
    const overhead=t=>sample(-5,t,1,Math.PI/2);
    const [center,mid,lip,below,tip]=[4,18,44,68,82].map(t=>overhead(t)[0]);
    const radius=p=>Math.hypot(p.x-400,p.y-297);
    const heading=p=>Math.atan2(p.y-297,p.x-400);
    assert(center.front && radius(center)<30 && radius(mid)>radius(center));
    assert(radius(lip)>145 && radius(mid)<radius(lip)*.55);
    assert(Math.abs(heading(center)-heading(lip))<.01);
    assert(radius(below)<radius(lip)*.7 && radius(tip)<30);
    // Keep full density across the top, then fade from the moment the
    // wisp rolls over the rim, including the area in front of the glow.
    const [edge,spilling,upper]=[34,38,60].map(t=>overhead(t)[0]);
    assert.equal(edge.alpha,mid.alpha);
    assert(edge.alpha>spilling.alpha && spilling.alpha>lip.alpha && lip.alpha>upper.alpha);
    assert(upper.alpha>below.alpha && below.alpha<edge.alpha*.2);
    assert(below.alpha>tip.alpha && tip.alpha>0);
    const rim=overhead(18).filter(p=>radius(p)>135 && p.alpha>.13);
    assert.equal(new Set(rim.map(p=>Math.floor(heading(p)*4/Math.PI))).size,8);
    const profileAt=t=>sample(-5,t,1,0)[0].y;
    assert(profileAt(82)>profileAt(68)+30 && profileAt(68)>profileAt(44)+85);
  });
  test('Loose crystals move independently behind revealed islands without modifying the mesh',()=>{
    controlled();begin();
    for(const [n,kind] of [[0,'origin'],[-1,Path.Ledge],[1,Path.SunlessCourt],[-5,'precipice'],[5,'summit']]){
      const v={...view({center:n,yaw:.25,pitch:.46,distance:8,focal:560},840,620),pixel:1};
      const p={n,kind,found:true,pt:project(v,worldPoint(n))};
      const stone=item(p),original=stone.mesh.slice();
      const sample=(t,shape=stone)=>{
        const g=context2d(),points=[];
        g.moveTo=(x,y)=>points.push([x,y]);
        window.CelestialArt.islandCrystals(g,v,shape,p,t);
        return points;
      };
      const start=sample(0),later=sample(1.6);
      assert.ok(start.length>=7 && start.length===later.length);
      const shifts=later.map((pt,i)=>pt[1]-start[i][1]);
      assert.ok(Math.min(...shifts)<-1 && Math.max(...shifts)>1,kind+' independent hover');
      same(start,sample(0));
      same(sample(1,item({...p,found:false})),[]);
      same(sample(1,item(p,0)),[]);
      assert.deepEqual(stone.mesh,original);
    }
  });
  test('Each hanging jewel breathes independently, even on the title screen',()=>{
    const series=(n,kind,framed=false)=>{
      const v={...view({center:n,yaw:.25,pitch:.46,distance:8,focal:420},840,620),pixel:1};
      if(framed)v.cy=465; // Keep every crystal inside the title's lower margin.
      const p={n,kind,found:true,pt:project(v,worldPoint(n))},stone=item(p);
      const sample=(t,shape=stone)=>{
        const g=context2d(),alphas=[],stack=[];
        g.save=()=>stack.push(g.globalAlpha);
        g.restore=()=>{g.globalAlpha=stack.pop()};
        g.fillRect=()=>alphas.push(g.globalAlpha);
        window.CelestialArt.islandCrystals(g,v,shape,p,t,framed);
        return alphas;
      };
      same(sample(1,item({...p,found:false})),[]);
      const frames=Array.from({length:25},(_,i)=>sample(i/4));
      same(sample(0),frames[0]);
      const count=window.CelestialIsland.crystals(stone.mesh).length;
      assert(count>1 && frames.every(f=>f.length===count),'one halo per jewel');
      for(let i=0;i<count;i++){
        const levels=frames.map(f=>f[i]),min=Math.min(...levels),max=Math.max(...levels);
        assert(min>0 && max<=.1 && max-min>.03,'faint glow that never goes out');
        const changes=levels.slice(1).map((a,j)=>a-levels[j]);
        assert(Math.max(...changes.map(Math.abs))<(max-min)*.25,'no sudden flashes');
      }
      assert(frames.some(f=>f.some((a,i)=>a>frames[0][i]) && f.some((a,i)=>a<frames[0][i])),
        'some jewels brighten while others dim');
      return frames.map(f=>f[0]);
    };
    series(0,'origin',true);
    assert.notDeepEqual(series(-1,Path.Ledge),series(-2,Path.Ledge));
  });
  function checkHint(a,n,jewel=false){
    const node=a.shown().find(p=>p.n===n);
    assert(a.pathHint.visible && node.found);
    const parts=[],map=a.views.at(-1).wide;
    if(jewel || (map && node.watcher && node.watcher!=='?')){
      const [name,timing,effect]=guides[s.slot[n]];
      parts.push(['The '+name,timing+' · '+effect]);
    }
    if(!jewel){
      const effect=isThreshold(n)?'':n===0?'No Guide can watch over this Path.':paths[at(n)][1];
      parts.push([node.title,effect]);
    }
    if(parts.length===1)parts.push(['','']);
    same(['strong','span','.secondName','.secondEffect'].map(key=>a.pathHint.querySelector(key).textContent),parts.flat());
  }
  const checkPathHint=(a,n)=>checkHint(a,n);
  test('The occupied platform and idle Paths show their reading across the gap to the name',t=>{
    controlled();guarded(1);begin();
    const a=worldHarness(false),previews=inspectionLog(t);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.ui.routeLens={getBoundingClientRect:()=>({left:490,top:620,width:300,height:85})};
    a.sync();
    const origin=()=>a.shown().find(p=>p.n===0);
    assert(a.shown().every(p=>!p.rect));
    a.hover(0);
    assert(origin().rect);
    eq(a.area.labels.size,0,'no standalone name before the card appears');
    const watcher='The '+gname(s.slot[1]);
    same(a.area.guideNames,[watcher]);
    const {pt,rect}=origin(),pixel=a.views.at(-1).pixel;
    const gap=(rect.py-rect.h/2-pt.y)/pixel-2;
    for(let i=0;i<4;i++)a.flush(60);
    checkPathHint(a,0);
    eq(a.area.labels.size,0);
    a.event('pointermove',0,0,gap,{pointerType:'mouse'});a.flush();
    assert(origin().rect && !origin().labelHover);
    checkPathHint(a,0);
    a.hover(0,'rect');
    checkPathHint(a,0);
    a.event('pointerdown',0,0,0,{pointerType:'mouse'},'rect');a.flush(90);
    assert(origin().rect);
    a.event('pointerup',0,0,0,{pointerType:'mouse'},'rect');a.advance(500);
    same(previews.splice(0),[['path',0]]);
    a.event('pointerleave',0);a.flush();
    assert(!origin().rect && !a.pathHint.visible);
    eq(a.area.labels.size,0);
    a.hover(1);
    assert(a.shown().find(p=>p.n===1).rect);
    for(let i=0;i<4;i++)a.flush(60);
    checkPathHint(a,1);
    a.hover(1,'rect');
    checkPathHint(a,1);
    a.hover(1);
    checkPathHint(a,1);
    a.hover(1,'lamp');
    checkHint(a,1,true);
    assert(a.shown().every(p=>!p.rect));
    a.key('m');
    assert(a.shown().filter(p=>p.found).every(p=>p.rect));
    const originName=[...a.area.labels].find(name=>name.textContent==='Origin');
    assert(originName && originName.className==='pathName');
    same(a.area.guideNames,[]);
    a.key('m');
    eq(a.area.labels.size,0);
    same(a.area.guideNames,[watcher]);
    assert(a.shown().every(p=>!p.rect));
    same(a.taps,[]);
  });
  test('Architect labels inspect without selecting, deselecting or swapping the platforms',t=>{
    const previews=inspectionLog(t);
    for(const [type,w,h] of [['mouse',1280,720],['touch',390,844]]){
      controlled();s.a=2;begin();
      arrive(s.p[0],-1);arrive(s.p[1],-2);
      const a=worldHarness(),state=before(),paths=[at(-1),at(-2)];
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.ui.routeLens={getBoundingClientRect:()=>({left:w/2-106,top:h-64,width:212,height:64})};
      chooseArchitectPaths();a.sync();
      eq(a.area.labels.size,2);
      assert(a.views.at(-1).wide);
      same(visible(a.scene()),[-2,-1]);
      const label=n=>{
        const first=architectPick.first;
        a.tap(n,type,'rect');a.advance(500);
        same(previews.splice(0),[['path',n]]);
        eq(architectPick.first,first);
        eq(before(),state);
      };
      const platform=n=>{a.tap(n,type);a.advance(500);a.sync()};
      a.hover(-1);
      checkPathHint(a,-1);
      a.hover(-1,'rect');
      const node=inspectNode(a.scene(),-1);
      assert(node.labelHover && !node.hover);
      checkPathHint(a,-1);
      eq(architectPick.first,null);
      same(a.taps,[]);
      a.key('m');
      label(-1);
      platform(-1);eq(architectPick.first,-1);
      label(-1);label(-2);
      same(a.taps,[-1]);
      platform(-1);eq(architectPick.first,null);
      platform(-1);platform(-2);
      same([at(-2),at(-1)],paths);
      assert(usedGuide(Architect));
      eq(historyStack.length,1);
    }
  });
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
      a.key('m');
      const unknown=a.shown().find(p=>p.n===-1);
      assert(unknown.moveArrow && !unknown.rect && !unknown.caption);
      a.tap(0,'touch','rect');
      same(previews.splice(0),[['path',0]]);
      a.key('m');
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
  test('Movement arrows point into mist until the Path is seen, then clear the Guide slot even when empty',()=>{
    const savedSeed=seed;
    for(const [w,h] of [[1280,720],[390,844],[320,568],[844,390]])for(const known of [false,true]){
      controlled();
      if(known){
        s.seen[-1]=s.known[-1]=true;
        guarded(1);
        s.p[1].h.push(s.slot[-1]);delete s.slot[-1];
      }
      roll([5,2]);
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.sync();
      for(const wide of [false,true]){
        if(wide)a.key('m');
        const v=a.views.at(-1);
        for(const n of [-1,1]){
          const p=a.shown().find(p=>p.n===n),arrow=p.moveArrow;
          const mark=window.CelestialScene.guideItem({...p,watcher:true},item(p));
          const slot=project(v,[mark.x,mark.y,mark.z]);
          assert(arrow && arrow.py<p.pt.y);
          eq(!!p.lamp,known?n>0:n<0);
          if(known){
            eq(arrow.px,slot.x);
            assert(arrow.py+arrow.h/2<slot.y);
          }else{
            eq(arrow.px,p.pt.x);
            assert(arrow.py>slot.y);
            if(p.lamp)assert(arrow.py-arrow.h/2>p.lamp.bottom);
            if(wide)assert(arrow.py+arrow.h/2<p.pt.y,'the map arrow clears the mist at '+w);
          }
          eq(pick(a.shown(),arrow.px,arrow.py,16*v.pixel)?.n,n);
        }
      }
    }
    seed=savedSeed;
  });
  test('An unrevealed Light island has an arrow and no map name, including during an offer',t=>{
    controlled();roll([5,2]);
    const a=worldHarness(),previews=inspectionLog(t);
    a.sync();
    const state=before(),node=inspectNode(a.scene(),1);
    assert(node.can && !node.found && !node.watcher);
    a.hover(1);
    assert(!a.pathHint.visible && !a.area.labels.size);
    a.key('m');
    const landing=()=>a.shown().find(p=>p.n===1);
    assert(landing().moveArrow && !landing().rect && !landing().caption);
    a.hover(1);
    assert(node.hover && !node.labelHover && !a.pathHint.visible);
    eq(a.area.title,'');
    same(a.taps,[]);
    eq(before(),state);
    a.tap(1,'touch');
    same(a.taps,[1]);
    eq(s.phase,'offer');
    eq(s.to,1);
    eq(here(),0);
    const pending=before();
    a.sync();
    eq(landing().caption.text,'');
    eq(landing().caption.subtitle,'Offer a guide');
    undo();a.sync();a.tap(1);
    eq(before(),pending);
    same(previews,[]);
  });
  test('An unrevealed Dark Path keeps the waiting jewel silent and the map arrow selectable',t=>{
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
    assert(!node.guideHover && !node.hover && !node.labelHover);
    a.hover(-1);
    assert(!a.pathHint.visible);
    a.key('m');
    const landing=a.shown().find(p=>p.n===-1);
    assert(landing.moveArrow && !landing.rect && !landing.caption);
    a.hover(-1,'moveArrow');
    assert(!node.labelHover && !node.guideHover && node.hover);
    assert(!a.pathHint.visible);
    eq(a.area.title,'');
    a.tap(-1,'mouse','lamp');a.advance(500);
    same(previews,[]);
    same(a.taps,[]);
    eq(before(),state);
    a.tap(-1,'mouse','moveArrow');a.advance(500);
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
    a.hover(1);
    eq(a.area.labels.size,0);
    checkPathHint(a,1);
    a.hover(1,'rect');
    assert(node.labelHover && !node.hover);
    eq(node.labelFade,1); // Reduced motion skips the transition.
    checkPathHint(a,1);
    a.hover(1,'lamp');
    checkHint(a,1,true);
    assert(node.guideHover && !node.labelHover && !node.hover);
    same(a.area.guideNames,['The '+node.watcher]);
    a.hover(1,'watchRect');
    assert(!node.guideHover && !node.labelHover && !node.hover);
    a.tap(1,'mouse','watchRect');a.advance(500);
    a.tap(1,'touch','watchRect');
    same(previews,[]);same(a.taps,[]);
    a.hover(1);
    assert(node.hover && !node.labelHover && !node.guideHover);
    checkPathHint(a,1);
    a.hover(1,'rect');
    assert(node.labelHover && !node.hover && !node.guideHover);
    checkPathHint(a,1);
    for(const [part,page] of [['rect','path'],['lamp','guide']]){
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
  test('Hovering a map platform or name fades a reading over its stable label without committing a move',()=>{
    controlled();guarded(1);begin();
    const a=worldHarness(false);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();a.key('m');
    for(let i=0;i<25;i++)a.flush(60);
    const state=before(),p=inspectNode(a.scene(),1);
    const label=()=>a.shown().find(p=>p.n===1).rect;
    const rect=label();
    a.event('pointermove',1,0,0,{pointerType:'mouse'});a.flush(60);
    assert(p.labelFade>0 && p.labelFade<1);
    for(let i=0;i<4;i++)a.flush(60);
    eq(p.labelFade,1);
    checkPathHint(a,1);
    a.hover(1,'rect');
    checkPathHint(a,1);
    // The map camera may still be settling by a fraction of a pixel.
    eq(label().w,rect.w);eq(label().h,rect.h);
    assert(Math.hypot(label().px-rect.px,label().py-rect.py)<.5);
    const pixel=a.views.at(-1).pixel,tip=a.pathHint;
    const cx=parseFloat(tip.style.left),top=parseFloat(tip.style.top);
    assert(cx>=tip.offsetWidth/2 && cx+tip.offsetWidth/2<=a.area.clientWidth);
    assert(top>=0 && top+tip.offsetHeight<=a.area.clientHeight);
    assert(Math.abs(cx-label().px/pixel)<=tip.offsetWidth/2);
    assert(top<=label().py/pixel && top+tip.offsetHeight>=label().py/pixel);
    a.event('pointerleave',1);a.flush(60);
    assert(p.labelFade>0 && p.labelFade<1);
    for(let i=0;i<4;i++)a.flush(60);
    eq(p.labelFade,0);assert(!tip.visible);
    same(a.taps,[]);eq(before(),state);
  });
  test('Map jewels stay independent of the Path and only known Guides respond',t=>{
    controlled();
    // Use a carried Guide so the Precipice stays undiscovered and Dark I is the frontier.
    s.slot[1]=s.p[2].h.pop();s.seen[1]=true;
    roll([5,2]);
    const a=worldHarness(),previews=inspectionLog(t),state=before();
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();a.key('m');
    for(const n of [1,-1]){
      const p=a.shown().find(p=>p.n===n);
      assert(p.lamp && !p.watchRect);
      eq(p.watcher,n<0?'?':gname(s.slot[n]));
      a.hover(n,'lamp');
      const node=inspectNode(a.scene(),n);
      assert(node.guideHover===(n>0) && !node.hover && !node.labelHover);
      if(n>0)checkHint(a,n,true);
      else assert(!a.pathHint.visible);
      a.tap(n,'mouse','lamp');a.advance(500);
      same(previews.splice(0),n<0?[]:[['guide',n]]);
      same(a.taps,[]);
      eq(before(),state);
    }
    a.key('m');
    assert(a.shown().some(p=>p.n===1 && p.watchRect));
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
  test('Scenic Paths stay anonymous until reached and leave the Guide selectable after landing',()=>{
    for(const kind of scenicPaths)for(const reduce of [true,false]){
      controlled();
      const n=kind<8?-1:1;
      s.map[n]=kind;
      roll([5,2]);
      const a=worldHarness(reduce);
      a.sync();
      const atPath=()=>a.shown().find(p=>p.n===n);
      eq(atPath().kind,'unknown');
      eq(atPath().title,loc(n));
      eq(atPath().mist,0);
      a.tap(n);
      if(n>0)play('offer',0,Seer);
      eq(here(),n);
      a.sync();
      if(!reduce)a.flush(1600);
      const p=atPath();
      eq(p.kind,kind);eq(p.mist,1);
      assert(p.lamp,paths[kind][0]+' scenery obscures its Guide');
      eq(pick(a.shown(),p.lamp.x,p.lamp.y)?.n,n);
      a.hover(n,'lamp');
      assert(inspectNode(a.scene(),n).guideHover);
    }
  });
  test('A new destination speaks only once, on the last footfall or immediately without motion',t=>{
    const savedSeed=seed,seen=[];
    globalThis.Skyward={sync(){},firstLanding:n=>seen.push(n)};
    t.after(()=>{delete globalThis.Skyward;seed=savedSeed});
    for(const reduce of [true,false])for(const known of [false,true]){
      controlled();
      if(known)s.seen[-2]=s.known[-2]=true;
      roll([2,6]);
      const a=worldHarness(reduce),world=window.CelestialWorld;
      a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
      a.sync();selectPath(-2);
      world.sync(pathChoices());
      same(seen,[]);
      world.beginTravel(s.a);
      if(!reduce){
        const trip=window.CelestialScene.hopMotion([0,0,0],0,-2,0,'Hard Fall');
        a.flush(trip.end-trip.recovery-trip.pause-1);
        same(seen,[]);
        a.flush(2);
      }
      same(seen.splice(0),known?[]:[-2]);
      if(!reduce && !known){
        eq(a.scene().meeting.caught,false);
        const opacity=()=>a.shown().find(p=>p.n===-2).nameOpacity;
        eq(opacity(),0);
        a.flush(1300);
        assert(opacity()>0 && opacity()<1);
        a.flush(320);
        eq(opacity(),1);
      }else assert(!a.scene().meeting);
      a.sync();a.flush(950);
      same(seen,[]);
    }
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
        const destination=()=>a.shown().find(p=>p.n===-2);
        assert(window.CelestialWorld.arrivingAt(-2));
        eq(destination().title,loc(-2));
        eq(destination().watcher,'?');
        assert(!destination().rect && !destination().watchRect);
        a.flush(221);
        assert(!window.CelestialWorld.arrivingAt(-2));
        eq(destination().title,pathName(at(-2)));
        eq(destination().watcher,gname(s.slot[-2]));
        assert(veil(-2)>0 && veil(-2)<1);
        eq(veil(-1),0);
      }
      a.flush(900);
      eq(veil(-2),1);eq(veil(-1),0);
      undo();a.sync();
      eq(veil(-2),0);
    }
  });
  test('A first threshold landing clears the mist on contact and undo restores the veil',()=>{
    for(const reduce of [false,true])for(const n of [-5,5]){
      controlled();
      const from=n<0?-4:4;
      if(n>0)for(let i=1;i<=from;i++)guarded(i);
      s.map[from]=n<0?Path.BeaconHill:Path.Observatory;
      arrive(me(),from);begin();
      roll(n<0?[2,5]:[5,2]);
      const a=worldHarness(reduce),world=window.CelestialWorld;
      const mark=()=>a.shown().find(p=>p.n===n);
      const veil=()=>mark().mist;
      // Sample the terrain layer only. The foreground traveler, jewel and
      // wisps may all cover the landing point before it becomes a platform.
      const terrainAlpha=()=>{
        // Animated details can repaint only a small region of the canvas.
        const {x,y}=mark().pt;
        const {image,left,top}=a.painted.findLast(({image,left,top})=>
          x>=left && x<left+image.width && y>=top && y<top+image.height);
        return image.data[4*((Math.floor(y)-top)*image.width+Math.floor(x)-left)+3];
      };
      a.sync();
      eq(veil(),0);eq(terrainAlpha(),0);
      eq(mark().title,'???');
      a.tap(n);
      if(n>0){
        eq(s.phase,'offer');
        a.sync();eq(veil(),0);eq(terrainAlpha(),0);
        play('offer',0,Seer);
      }
      eq(here(),n);
      world.sync(pathChoices());
      if(!reduce){
        const trip=window.CelestialScene.hopMotion([0,0,0],from,n,0,s.landingFall);
        a.flush(trip.end-trip.recovery-trip.pause-1);
        eq(veil(),0);assert(world.arrivingAt(n));
        eq(terrainAlpha(),0,'the threshold appeared before contact');
        assert(!mark().rect && !mark().watchRect,'a label appeared before contact');
        a.flush(221);
        assert(veil()>0 && veil()<1);
      }
      a.flush(900);
      eq(veil(),1);assert(!world.arrivingAt(n));
      eq(terrainAlpha(),255);
      eq(mark().title,n>0?'The Summit':'The Precipice');
      undo();a.sync();
      eq(here(),from);eq(veil(),0);eq(terrainAlpha(),0);
      eq(mark().title,'???');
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
  test('Revealed thresholds always show the name, with a known Guide first on the map',t=>{
    const savedSeed=seed,previews=inspectionLog(t);
    complete('9/9');
    const a=worldHarness();
    a.area.clientWidth=1280;a.area.clientHeight=744;
    a.sync();
    window.CelestialWorld.showAllPaths();
    a.flush();
    for(const n of [-darkLimit(),lightLimit()]){
      a.hover(1,'rect');
      checkPathHint(a,1);
      a.hover(n);checkPathHint(a,n);
      a.hover(n,'rect');checkPathHint(a,n);
      a.tap(n,'mouse','rect');a.advance(500);
      same(previews.splice(0),[['path',n]]);
    }
    const cliff=-darkLimit();
    s.slot[cliff]=s.slot[1];delete s.slot[1];
    a.sync();window.CelestialWorld.showAllPaths();a.flush();
    a.hover(cliff);checkPathHint(a,cliff);
    a.hover(cliff,'rect');checkPathHint(a,cliff);
    for(const n of [cliff,lightLimit()]){
      window.CelestialWorld.lookAt(n);a.flush();
      assert(!a.views.at(-1).wide);
      a.hover(n,'lamp');checkHint(a,n,true);
      a.hover(n);checkPathHint(a,n);
      a.tap(n,'mouse');a.advance(500);
      same(a.taps.splice(0),[n]);
    }
    seed=savedSeed;
  });
  // The draw call gets the full board. Only projected positions determine
  // whether an island is on screen, including during an orbit or a leap.
  function checkMapView(a,lo,hi){
    const v=a.views.at(-1);
    same(visible(a.scene()),boardNums().filter(n=>!lesson || !isThreshold(n)));
    const inside=n=>{const {x}=project(v,worldPoint(n));return x>=0 && x<=v.width};
    for(let n=lo;n<=hi;n++){
      assert(inside(n),'missing path '+n+' at '+v.width+'×'+v.height);
    }
    for(const side of [-1,1]){
      const end=side<0?lo:hi;
      if(!inspectNode(a.scene(),end+side))continue;
      assert(inside(end+side*.4),'second path clipped at '+end);
      assert(!inside(end+side*.75),'too much of the third path visible past '+end);
    }
  }
  test('Map starts with Origin and two misty paths on each side, and a pan cannot seek farther',()=>{
    const savedSeed=seed;
    for(const journey of ['5/5','5/9','9/9']){
      start(journey);
      const a=worldHarness(),state=before();
      a.area.clientWidth=journey==='5/9'?390:1280;
      a.area.clientHeight=journey==='5/9'?844:744;
      a.sync();a.key('m');
      checkMapView(a,-2,2);
      same(a.shown().filter(p=>p.found).map(p=>p.n),[0]);
      assert(a.shown().every(p=>!p.n || !p.mist));
      for(const p of a.shown().filter(p=>p.n && Math.abs(p.n)<=2)){
        assert(!p.caption && !p.rect && !p.watchCaption);
      }
      for(const dx of [-50000,50000]){
        a.event('pointerdown',0,0,0,{button:2});
        a.event('pointermove',0,dx,0,{button:2});
        a.event('pointerup',0,dx,0,{button:2});a.flush();
        const v=a.views.at(-1);
        assert(v.wide && v.x>=worldPoint(-1)[0] && v.x<=worldPoint(1)[0]);
        checkMapView(a,-2,2);
      }
      eq(before(),state);
    }
    seed=savedSeed;
  });
  test('The map uses the full board and keeps both margins through changes of angle',()=>{
    controlled();arrive(s.p[1],-1);begin();
    for(const [w,h] of [[1280,740],[844,390],[390,844]]){
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;
      if(w>=760)a.ui.company={getBoundingClientRect:()=>({left:w-220,width:200})};
      a.sync();a.key('m');
      for(const key of ['ArrowUp','ArrowRight','ArrowLeft','ArrowDown']){
        a.key(key);
        checkMapView(a,-3,2);
        assert(!a.area.style.maskImage);
      }
    }
  });
  test('Dark I and Light II discoveries frame Dark III to Light IV and extend regular panning after regrouping',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    controlled();
    arrive(s.p[1],-1);
    s.slot[2]=s.p[2].h.pop();arrive(s.p[2],2);
    // The camera must remember both discoveries after the party regroups.
    arrive(s.p[1],0);arrive(s.p[2],0);begin();
    const state=before();
    for(const [width,height] of [[1280,740],[390,844]]){
      const a=worldHarness();
      a.area.clientWidth=width;a.area.clientHeight=height;
      a.sync();a.key('m');
      checkMapView(a,-3,4);
      same(revealed(a.scene()),[-1,0,2]);
      assert(!inspectNode(a.scene(),1).found,'Light I remains in the mist');
      a.key('m');
      const {view,drag,zoom}=cameraInput(a);
      zoom(2000);
      for(const side of [-1,1]){
        drag(-side*50000,0);
        checkPanBounds(view(),-1,2);
        const end=side<0?-1:2;
        checkOuterNeighbor(view(),end,side);
        a.hover(end);checkPathHint(a,end);
      }
      eq(before(),state);
    }
  });
  test('Map keeps a committed Light landing and its offered Guide hidden until touchdown',()=>{
    controlled();roll([5,2]);
    const a=worldHarness(false);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();a.key('m');
    selectPath(1);a.sync();play('offer',0,Seer);a.sync();
    const frontier=()=>a.shown().find(p=>p.n===1);
    assert(!frontier().found && !frontier().watcher && !frontier().lamp);
    eq(frontier().title,loc(1));
    assert(inspectNode(a.scene(),3) && !inspectNode(a.scene(),3).found);
    const beforeLanding=a.views.at(-1);
    a.flush(1500);a.flush(64);
    assert(frontier().found && frontier().watcher===gname(Seer));
    assert(!inspectNode(a.scene(),3).found);
    for(let i=0;i<20;i++)a.flush(64);
    assert(a.views.at(-1).x>beforeLanding.x);
    checkMapView(a,-2,3);
  });
  test('Map shares distant discoveries, keeps skipped islands misty and grows at both edges',()=>{
    const savedSeed=seed;
    controlled();
    arrive(s.p[1],-2);
    s.slot[3]=s.p[2].h.pop();
    arrive(s.p[2],3);
    const a=worldHarness();
    a.area.clientWidth=1280;a.area.clientHeight=744;
    a.sync();a.key('m');
    checkMapView(a,-4,5);
    const gap=project(a.views.at(-1),worldPoint(-1));
    const mist=pick(a.shown(),gap.x,gap.y);
    assert(mist && mist.n===-1 && !mist.found && mist.watcher==='?');
    eq(mist.title,loc(-1));
    assert(!mist.caption?.guide && !mist.can);
    for(const n of [1,2]){
      const p=a.shown().find(p=>p.n===n);
      assert(!p.found && !p.watcher && p.kind==='unknown');
    }
    arrive(s.p[1],-4);
    a.sync();
    checkMapView(a,-5,5);
    const edge=a.shown().find(p=>p.n===-5);
    assert(!edge.found && !edge.mist && edge.title==='???');
    arrive(s.p[1],-5);
    a.sync();
    checkMapView(a,-5,5);
    assert(a.shown().find(p=>p.n===-5).found);
    seed=savedSeed;
  });
  function checkCinema(a,n,close){
    const v=a.views.at(-1);
    assert(v.cinema && !v.wide,'cinema should follow one traveler, even from map view');
    const center=project(v,worldPoint(n));
    assert(Math.abs(center.x-v.width/2)<v.width*.10,'center the shot on path '+n);
    assert(Math.abs(center.y-v.height/2)<v.height*.2);
    assert(a.shown().every(p=>!p.rect),'cinematic view has no map labels');
    for(const side of [-1,1]){
      const x=project(v,worldPoint(n+side)).x;
      const offset=side*(x-center.x)/v.width;
      if(close)assert(offset>.5,'close shot should frame one platform: '+offset);
      else assert(offset>.25 && offset<.5,'neighboring islands should flank the traveler: '+offset);
    }
  }
  test('Cinematic follows a chosen traveler on a fully discovered board and can return to the active turn',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    for(const [w,h] of [[1280,720],[390,844]]){
      complete('9/9');arrive(s.p[1],-5);arrive(s.p[2],5);begin();
      const a=worldHarness(),world=window.CelestialWorld;
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.sync();world.cinema(true);a.flags.add('cleanSky');a.flush();
      eq(revealed(a.scene()).length,19);
      checkCinema(a,0,false);
      world.cinemaShot(false,1);a.flush();checkCinema(a,-5,false);
      world.cinemaShot(true,1);a.flush();checkCinema(a,-5,true);
      s.a=2;s.turn++;begin();a.sync();checkCinema(a,-5,true);
      arrive(s.p[1],-4);a.sync();checkCinema(a,-4,true);
      world.cinemaShot(false,null);a.flush();checkCinema(a,5,false);
      s.a=0;s.turn++;begin();a.sync();checkCinema(a,0,false);
      world.cinema(false);a.flags.delete('cleanSky');a.flush();
    }
  });
  test('Cinematic ignores manual camera input and restores the previous view on exit',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    controlled();arrive(s.p[1],-2);begin();
    const a=worldHarness(),world=window.CelestialWorld,state=before();
    const {view,drag,zoom}=cameraInput(a);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    a.sync();a.key('+');a.key('ArrowLeft');drag(120,-24);
    for(const enterFromMap of [false,true]){
      if(enterFromMap)a.key('m');
      const first=view(),lens=world.camera();
      world.cinema(true);a.flags.add('cleanSky');world.cinemaShot(true,1);a.flush();
      const still=view();
      for(const key of ['+','-','ArrowUp','ArrowLeft','Home','0']){
        a.key(key);same(view(),still);same(world.camera(),lens);
      }
      for(const key of ['d','f']){
        a.down(key);a.flush();a.up(key);same(view(),still);
      }
      drag(140,65);drag(-150,75,{button:0});zoom(-350);
      a.touch('pointerdown',7,40);a.touch('pointerdown',8,120);
      a.touch('pointermove',7,80);a.touch('pointermove',8,250);a.flush();
      a.touch('pointerup',7);a.touch('pointerup',8);a.flush();
      same(view(),still);same(a.taps,[]);
      world.cinema(false);a.flags.delete('cleanSky');a.flush();
      same(world.camera(),lens);
      same(view(),first);
      if(enterFromMap)checkMapView(a,-4,2);
    }
    eq(before(),state);
  });
  test('A close cinematic tracks a long walk without pulling another viewer off their traveler',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    for(const seat of [0,1]){
      controlled();arrive(s.p[1],-2);guarded(2);
      resetSpread(Sky.Radiance);roll([6,2]);
      const a=worldHarness(false),world=window.CelestialWorld;
      a.area.clientWidth=480;a.area.clientHeight=270;
      const advance=count=>{for(let i=0;i<count;i++)a.flush(60);return a.views.at(-1)};
      a.sync();world.cinema(true);a.flags.add('cleanSky');world.cinemaShot(true,seat);
      advance(22);
      commands.move(3);commands.offer(0,Seer);eq(here(),3);
      world.sync(pathChoices());
      // The snapshot already says Light III. The visible traveler is still en route.
      const midway=advance(12);
      if(!seat)assert(midway.x>worldPoint(.5)[0] && midway.x<worldPoint(2.5)[0]);
      else assert(Math.abs(midway.x-worldPoint(-2)[0])<.1);
      advance(36);checkCinema(a,seat?-2:3,true);
      world.cinema(false);a.flags.delete('cleanSky');a.flush();
    }
  });
  test('Close-up keeps neighboring paths outside the shot throughout a landscape sweep',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    controlled();begin();
    const a=worldHarness(false),world=window.CelestialWorld;
    a.area.clientWidth=844;a.area.clientHeight=390;
    a.sync();world.cinema(true);a.flags.add('cleanSky');world.cinemaShot(true,null);
    // Sample both extremes of the automatic yaw after entering the shot.
    for(let i=0;i<90;i++){
      a.flush(320);
      if(i<15)continue;
      const v=a.views.at(-1),center=project(v,worldPoint(0));
      const [sky,mesh,front]=a.area.querySelectorAll('canvas');
      assert(v.aperture<v.width && mesh.style.maskImage && front.style.maskImage);
      assert(!sky.style.maskImage && !a.area.style.maskImage,'the glow is outside the cinematic crop');
      eq(a.shown().find(p=>p.n===0).skyLight,1);
      assert(v.aperture>center.q*3.6,'the camera fits a whole island');
      for(const side of [-1,1]){
        const p=worldPoint(side);
        p[0]-=side*1.55;p[2]=-side*Math.sign(v.yaw)*1.55;
        assert(Math.abs(project(v,p).x-center.x)>v.aperture*.51,'neighbor stays in the sky fade');
      }
    }
    world.cinema(false);a.flags.delete('cleanSky');a.flush();
    assert(a.area.querySelectorAll('canvas').every(layer=>!layer.style.maskImage),'leaving the cinema removes its masks');
  });
  test('Cinematic keeps tilting after a wheel gesture and a change of shot or traveler',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    controlled();arrive(s.p[1],-2);begin();
    const a=worldHarness(false),world=window.CelestialWorld,{view,zoom}=cameraInput(a);
    a.sync();world.cinema(true);a.flags.add('cleanSky');
    const settle=()=>{for(let i=0;i<24;i++)a.flush(64);return view()};
    settle();zoom(-300);world.cinemaShot(true,1);
    const first=settle(),second=settle();
    assert(Math.abs(second.pitch-first.pitch)>.002 && Math.abs(second.yaw-first.yaw)>.002);
    world.cinema(false);a.flags.delete('cleanSky');a.flush();
  });
  test('Tutorial limits pan and zoom at Dark III, including map and cinematic transitions',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed;lesson=null});
    for(const [w,h] of [[1280,800],[390,844]]){
      controlled();arrive(me(),-3);begin();lesson={};
      const a=worldHarness(),world=window.CelestialWorld;
      const {view,drag,zoom}=cameraInput(a),state=before();
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.sync();
      const noEnds=()=>assert(a.scene().nodes.every(p=>!isThreshold(p.n)));
      noEnds();
      for(const direction of [-1,1]){
        zoom(-2000);drag(direction*5000,0);noEnds();
        checkPanBounds(view(),-3,0);
        zoom(2000);noEnds();checkPanBounds(view(),-3,0);
        drag(direction*5000,0);noEnds();
        if(direction<0)checkOuterNeighbor(view(),0,1);
        else assert(view().x<worldPoint(-2)[0],'Dark III should still be reachable');
        world.focus();a.flush();
      }
      a.key('m');noEnds();
      checkMapView(a,-4,2);
      assert(a.shown().every(p=>p.found || !p.rect));
      world.cinema(true);a.flags.add('cleanSky');a.flush();noEnds();
      checkCinema(a,-3,false);
      a.key('ArrowUp');noEnds();
      a.key('+');noEnds();
      world.cinema(false);a.flags.delete('cleanSky');a.flush();noEnds();
      assert(view().wide);
      a.key('m');noEnds();eq(before(),state);
    }
  });
  test('A full Retrace map keeps the arrows selectable separately from names and jewels',t=>{
    const previews=inspectionLog(t);
    const savedSeed=seed;
    for(const [w,h] of [[1280,720],[390,844],[320,568],[844,390]]){
      complete('9/9');
      const stone=boardNums().find(n=>s.map[n]===Path.TempleOfReturn);
      [s.map[8],s.map[stone]]=[s.map[stone],s.map[8]];
      begin();roll([5,2]);
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;
      a.ui.routeLens={getBoundingClientRect:()=>w<=390 ? {left:9,top:h*.35-38,width:31,height:75} :
        {left:w/2-96,top:h-84,width:192,height:84}};
      a.sync();a.key('m');
      const nodes=a.shown(),r=a.views.at(-1).pixel;
      const targets=pathChoices().map(route=>route.x);
      assert(targets.includes(-9) && targets.includes(8));
      for(const p of nodes){
        eq(!!p.moveArrow,targets.includes(p.n),'wrong destination marker at '+p.n+' on '+w);
        if(!p.moveArrow)continue;
        const {px,py}=p.moveArrow;
        assert(py>0 && py<p.pt.y && px>0 && px<w*r);
        eq(pick(nodes,px,py,16*r)?.n,p.n);
        if(p.rect)eq(pick(nodes,p.rect.px,p.rect.py)?.n,p.n);
      }
      if(w<=390){
        a.hover(-9,'moveArrow');
        const card=a.pathHint,x=parseFloat(card.style.left),y=parseFloat(card.style.top);
        assert(card.visible);
        for(const {moveArrow:m} of nodes)if(m){
          assert(Math.abs(m.px/r-x)>=card.offsetWidth/2 || m.py/r<y || m.py/r>y+card.offsetHeight,
            'map description hides a movement arrow at '+w);
        }
      }
      a.hover(8,'moveArrow');
      assert(inspectNode(a.scene(),8).hover);
      a.tap(8,'touch','lamp');
      same(previews.splice(0),[['guide',8]]);
      same(a.taps,[]);
      a.tap(8,'touch','moveArrow');
      same(a.taps,[8]);
      eq(here(),8);
    }
    seed=savedSeed;
  });
  test('Transcendence panorama labels all nineteen locations and restores normal play',t=>{
    const previews=inspectionLog(t);
    const savedSeed=seed;
    complete('9/9');
    const game=before();
    for(const [w,h] of [[1280,744],[844,390],[667,375],[390,844]]){
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;
      // Include the turn tray so caption placement accounts for the real
      // controls instead of treating the entire lower third as occupied.
      a.ui.routeLens={getBoundingClientRect:()=>({left:w/2-96,top:h-84,width:192,height:84})};
      a.ui.upperEast={getBoundingClientRect:()=>({left:w-116,top:5,width:111,height:68})};
      a.ui.upperWest={getBoundingClientRect:()=>({left:8,top:5,width:120,height:109})};
      a.sync();
      window.CelestialWorld.showAllPaths();
      a.flush();
      assert(a.flags.has('mapped') && a.flags.has('pathSurvey'));
      eq(a.shown().length,19);
      eq(a.shown().filter(p=>p.watcher).length,9);
      for(const node of a.shown()){
        assert(node.rect,node.title+' missing at '+w);
        const {px,py}=node.rect;
        eq(pick(a.shown(),px,py)?.n,node.n);
        if(node.watcher){
          assert(node.lamp && !node.watchRect && node.caption.guide.endsWith(node.watcher),
            'missing paired Guide for '+node.title+' at '+w);
          const labels=[...a.area.boardNames];
          const nameY=text=>parseFloat(labels.find(el=>el.textContent===text).style.transform.split(',')[1]);
          assert(nameY(node.caption.guide)<nameY(node.caption.text),'Guide above '+node.title+' at '+w);
          if(w===1280){
            a.hover(node.n);checkPathHint(a,node.n);
            a.hover(node.n,'rect');checkPathHint(a,node.n);
            a.hover(node.n,'lamp');checkHint(a,node.n,true);
          }
          a.tap(node.n,'touch','lamp');
          same(previews.splice(0),[['guide',node.n]]);
          same(a.taps,[]);
        }
      }
      a.key('m');
      assert(!a.flags.has('mapped') && !a.views.at(-1).survey);
      a.sync();
      assert(!a.flags.has('pathSurvey'));
      eq(before(),game);
    }
    seed=savedSeed;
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
      const close=a.views.at(-1).distance;
      assert(close<start);
      assert(camera.camera().locked);
      touch('pointermove',7,180);a.flush();
      const far=a.views.at(-1).distance;
      assert(far>close && far>=start-1e-6); // May already have started at the local limit.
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
  test('Manual pan and map reach the furthest legal landings without discovering them',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    for(const [width,height] of [[1280,720],[390,844]]){
      controlled();
      me().h=[Wanderer];s.slot[-2]=Seer;
      s.map[-2]=Path.SunrisePass;arrive(me(),-2);resetSpread(Sky.Radiance);begin();
      roll([6,2]);
      const a=worldHarness(),{view,drag,zoom}=cameraInput(a);
      a.area.clientWidth=width;a.area.clientHeight=height;a.sync();
      const state=before();
      for(const delta of [-2000,2000]){
        zoom(delta);
        for(const end of [-5,3]){
          drag(-Math.sign(end)*50000,0);
          const v=view(),p=project(v,worldPoint(end));
          assert(Math.abs(p.x-v.cx)<v.width*.1 && p.y>0 && p.y<v.height,'pan to '+end+' at '+width+'×'+height);
          a.hover(end);
          assert(inspectNode(a.scene(),end).hover,'the edge must accept pointer input');
        }
      }
      a.key('m');
      checkMapView(a,-5,3);
      same(revealed(a.scene()),[-2,0]);
      eq(inspectNode(a.scene(),-5).title,'???');
      eq(before(),state);
      // A shorter reroll withdraws the extra reach, even with the map open.
      s.dice=[3,2];a.sync();
      checkMapView(a,-4,2);
      a.key('m');zoom(-2000);drag(50000,0);
      assert(project(view(),worldPoint(-5)).x<0);
    }
  });
  test('A room observer can pan to a distant move and pending offer without receiving controls',t=>{
    const savedSeed=seed,mayAct=mayPlay;
    t.after(()=>{seed=savedSeed;online=null;globalThis.mayPlay=mayAct});
    controlled();
    me().h=[Wanderer];s.slot[-2]=Seer;
    resetSpread(Sky.Radiance);begin();roll([6,2]);
    const a=worldHarness(),{view,drag,zoom}=cameraInput(a);
    a.area.clientWidth=1280;a.area.clientHeight=720;
    online={};globalThis.mayPlay=()=>false;
    const check=()=>{
      a.sync();zoom(-2000);drag(-50000,0);
      inView(view(),worldPoint(4));
      assert(!a.scene().nodes.some(p=>p.can));
      same(revealed(a.scene()),[0]);
      // Leap + Wanderer can also go three steps into Darkness until
      // the active traveler chooses the Light landing.
      const aimed=view().x;
      a.key('m');checkMapView(a,s.phase==='offer'?-2:-3,4);
      assert(a.shown().every(p=>p.found || !p.caption?.text));
      a.key('m');eq(view().x,aimed);
      assert(!view().wide && !a.area.style.maskImage);
    };
    check();
    const landing=routes().find(r=>r.x===4);
    move(landing.x,landing.w,landing.steps);
    eq(s.phase,'offer');check();
  });
  test('Five steps toward Light keeps the mist past III and closes the map to the prior camera',t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    for(const [width,height] of [[1280,740],[390,844]]){
      controlled();guarded(1);
      me().h=[Wanderer];s.slot[-2]=Seer;
      s.map[-2]=Path.SunrisePass;arrive(me(),-2);resetSpread(Sky.Radiance);begin();
      roll([6,2]);
      const a=worldHarness(),{view,drag,zoom}=cameraInput(a);
      a.area.clientWidth=width;a.area.clientHeight=height;a.sync();
      const state=before(),map=()=>{
        assert(view().wide);
        checkMapView(a,-5,3);
        for(const p of a.shown())if(!p.found){
          assert(!p.rect && !p.caption && !p.watchCaption);
          if(p.can)assert(p.moveArrow);
        }
      };
      a.key('m');map();a.key('m');
      assert(!view().wide);
      checkPanBounds(view(),-2,1);
      eq(view().x,worldPoint(-2)[0]);
      zoom(2000);drag(-50000,0);
      const right=view();
      eq(right.x,worldPoint(3)[0]);
      assert(!a.area.style.maskImage);
      for(const n of [4,5]){
        const p=a.shown().find(node=>node.n===n);
        assert(p && !p.found && !p.can && !p.moveArrow);
        inView(right,worldPoint(n));
        eq(pick(a.shown(),p.pt.x,p.pt.y)?.n,n);
      }
      for(const delta of [0,-2000]){
        if(delta)zoom(delta);
        const prior=view();
        a.ui.entirePath.onclick();a.flush();map();
        a.ui.entirePath.onclick();a.flush();
        assert(!view().wide && !a.area.style.maskImage);
        for(const key of ['x','y','z','yaw','pitch','distance','focal'])eq(view()[key],prior[key]);
      }
      eq(before(),state);
    }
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
    // Selecting the fifth step asks before spending Radiance. Capture
    // the confirmation in this DOM-free scene harness and accept it.
    const previous=render;
    let target;
    try {
      render=(_cast,selection)=>{
        eq(selection?.quietChoice?.star,Sky.Radiance);
        target=selection.quietChoice.x;
      };
      a.tap(3);
    } finally {render=previous}
    eq(s.phase,'after');
    eq(target,3);
    assert(active(Sky.Radiance));
    play('move',target);
    eq(s.phase,'offer');
    play('offer',0,Wanderer);a.sync();
    eq(here(),3);
    assert(!active(Sky.Radiance));
    same(window.CelestialWorld.camera(),lens);
    eq(a.views.at(-1).distance,close.distance);
  });
  test('WASD pans in screen directions, stops on blur and ignores text fields, popups and shortcuts',()=>{
    controlled();const a=worldHarness();
    a.area.clientWidth=800;a.area.clientHeight=600;
    a.sync();a.key('+');a.key('+'); // Leave room to pan in every direction.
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
  // Even at maximum discovery the third center should stay out of view.
  // Allow some tolerance for perspective and the small pan allowance.
  function checkPanBounds(v,lo,hi){
    for(const side of [-1,1]){
      const n=side<0?lo:hi;
      const inner=project(v,worldPoint(n+side)),outer=project(v,worldPoint(n+2*side));
      const inset=side<0?outer.x:v.width-outer.x;
      assert(inset<=Math.abs(outer.x-inner.x)*.88,
        'second neighbor '+(n+2*side)+' too far inside the view from '+n+' at '+v.width+'×'+v.height);
    }
  }
  // At the widest pan stop the first unknown fits, the second is at least mostly
  // visible, and the third is outside. Measure relative to the last discovery.
  function checkOuterNeighbor(v,n,side){
    const inner=project(v,worldPoint(n+side)),outer=project(v,worldPoint(n+2*side));
    const inset=side<0?outer.x:v.width-outer.x;
    const fraction=inset/Math.abs(outer.x-inner.x);
    assert(fraction>.25 && fraction<.88,
      'expected most of path '+(n+2*side)+' at the edge, got inset '+fraction+' at '+v.width+'×'+v.height);
    assert(inner.x>0 && inner.x<v.width && inner.y>0 && inner.y<v.height);
    assert(outer.y>0 && outer.y<v.height);
    const third=project(v,worldPoint(n+3*side));
    assert(side<0?third.x<0:third.x>v.width);
  }
  // A tight pan may leave the original platform off screen. Dispatch
  // the next gesture on a platform present in the current frame.
  function cameraInput(a){
    const view=()=>a.views.at(-1);
    const anchor=()=>a.shown().reduce((p,q)=>
      Math.abs(p.pt.x-view().cx)<Math.abs(q.pt.x-view().cx)?p:q).n;
    const drag=(dx,dy,gesture={button:2})=>{
      const n=anchor();
      a.event('pointerdown',n,0,0,gesture);
      a.event('pointermove',n,dx,dy,gesture);
      a.event('pointerup',n,dx,dy,gesture);a.flush();
    };
    const zoom=deltaY=>{a.event('wheel',anchor(),0,0,{deltaY});a.flush()};
    return {view,drag,zoom};
  }
  test('Dragging and zooming out share a local limit on landscape and portrait screens',()=>{
    for(const [width,height] of [[1280,800],[390,844]]){
      controlled();
      const a=worldHarness(),camera=window.CelestialWorld,{view,drag,zoom}=cameraInput(a);
      a.area.clientWidth=width;a.area.clientHeight=height;a.sync();
      const state=before();
      const close=(actual,want)=>assert(Math.abs(actual-want)<1e-6,actual+' should equal '+want);
      for(const dir of [-1,1]){
        zoom(-2000);
        eq(camera.camera().zoom,180);
        const near=view();
        drag(-dir*50000,0);
        const stop=view().x;
        assert(dir*(stop-near.x)>.1,'there is room to pan at close zoom');
        checkPanBounds(view(),0,0);
        const key=dir<0?'a':'d';
        a.down(key);a.flush();a.up(key);close(view().x,stop);
        drag(dir*24,0);
        assert(dir*(stop-view().x)>0,'reversing the drag moves back immediately');
        drag(-dir*50000,0);
        zoom(2000);
        assert(view().distance>near.distance);
        checkPanBounds(view(),0,0);
        camera.focus();a.flush();
        checkPanBounds(view(),0,0);
        const neighbor=project(view(),worldPoint(dir));
        assert(neighbor.x>0 && neighbor.x<view().width,'first neighbor visible at widest zoom');
        drag(0,dir*50000);
        const far=view();
        close(far.y,dir*.306*far.height*far.distance/far.focal/Math.cos(far.pitch));
        camera.focus();a.flush();
        a.key('+');
        assert(view().distance<far.distance,'zooming in responds immediately after reaching the widest view');
      }
      eq(before(),state);
    }
  });
  test('Widest follow zoom grows with two actual discoveries on either side and then stops',()=>{
    for(const [width,height] of [[1280,740],[390,844]])for(const order of [[-2,1,2],[1,2,-1]]){
      controlled();
      const a=worldHarness(),{view,zoom}=cameraInput(a);
      a.area.clientWidth=width;a.area.clientHeight=height;
      if(width>700)a.ui.company={getBoundingClientRect:()=>({left:1025,width:224})};
      a.sync();zoom(2000);
      for(const [i,reach] of [2.36,2.53,2.70,2.70].entries()){
        if(i){s.seen[order[i-1]]=true;a.sync()}
        for(const side of [-1,1]){
          const v=view(),p=project(v,worldPoint(side*reach));
          const edge=side<0?0:v.width;
          assert(Math.abs(p.x-edge)<1,'regular edge at '+p.x+' instead of '+edge+' for '+reach);
        }
      }
    }
  });
  test('Reaching Dark II extends the regular pan to Dark IV and keeps Light II reachable',t=>{
    const savedSeed=seed,previews=inspectionLog(t);
    t.after(()=>{seed=savedSeed});
    for(const [width,height] of [[1280,740],[390,844]]){
      controlled();
      const a=worldHarness(),{view,drag,zoom}=cameraInput(a);
      a.area.clientWidth=width;a.area.clientHeight=height;
      if(width>700)a.ui.company={getBoundingClientRect:()=>({left:1025,width:224})};
      a.sync();zoom(2000);
      checkOuterNeighbor(view(),0,-1);
      checkOuterNeighbor(view(),0,1);
      arrive(me(),-2);begin();a.sync();
      const state=before();
      checkOuterNeighbor(view(),-2,-1);
      for(const side of [1,-1,1]){
        drag(-side*50000,0);
        checkPanBounds(view(),-2,0);
        checkOuterNeighbor(view(),side<0?-2:0,side);
        // A stale fade mask must not make the edge of the board unselectable.
        const n=side<0?-4:2;
        a.hover(n);
        assert(!a.area.title && !a.pathHint.visible);
        a.tap(n);
        same(previews.splice(0),[['path',n]]);
      }
      eq(before(),state);
      arrive(me(),0);begin();a.sync();
      drag(50000,0);
      checkOuterNeighbor(view(),-2,-1);
    }
  });
  test('A pin picks the follow target but both ends of the shared route remain pannable',t=>{
    const hud=window.Skyward,savedSeed=seed;
    t.after(()=>{window.Skyward=hud;seed=savedSeed});
    controlled();arrive(s.p[1],-2);
    let pin=null;
    window.Skyward={sync(){},cameraPin:()=>pin};
    const a=worldHarness(),camera=window.CelestialWorld,{view,drag,zoom}=cameraInput(a);
    a.area.clientWidth=800;a.area.clientHeight=500;a.sync();
    const state=before();
    for(const seat of [1,null]){
      pin=seat;camera.focus();a.flush();
      const n=s.p[seat??s.a].x,dir=seat===1?-1:1;
      eq(view().x,seat===null?worldPoint(n)[0]:seatAt(a.scene(),seat)[0]);
      zoom(-2000);
      drag(-dir*50000,0);
      assert(dir*(view().x-worldPoint(n)[0])>0);
      checkPanBounds(view(),-2,0);
      zoom(2000);
      checkPanBounds(view(),-2,0);
      drag(dir*50000,0);
      checkOuterNeighbor(view(),dir===1?-2:0,-dir);
      camera.focus();a.flush();
      eq(view().x,seat===null?worldPoint(n)[0]:seatAt(a.scene(),seat)[0]);
    }
    eq(before(),state);
  });
  test('A local pan releases for a landing, new turn or map focus',()=>{
    controlled();roll([5,2]);const a=worldHarness();a.sync();
    const camera=window.CelestialWorld,{view,drag,zoom}=cameraInput(a);
    zoom(-2000);
    for(const dir of [-1,1]){
      drag(-dir*50000,0,{shiftKey:true});
      assert(a.flags.has('freeCamera'));
      checkPanBounds(view(),0,0);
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
  test('A jump or fall briefly lights only a skipped, undiscovered foothold',()=>{
    const {hopMotion,hopFrame}=window.CelestialScene;
    for(const side of [-1,1]){
      controlled();
      // Travel three steps: an unseen Path, a revealed Path, then the destination.
      if(side<0)arrive(s.p[2],-2);else guarded(2);
      resetSpread(side<0?Sky.Undertow:Sky.Radiance);
      roll(side<0?[2,6]:[6,2]);
      const from=seatAt(read(),0);
      commands.move(side*3);
      if(side>0)commands.offer(0,Seer);
      eq(here(),side*3);
      const scene=read(),state=before();
      const trip=hopMotion(from,0,here(),100,s.landingFall);
      const at=elapsed=>hopFrame(trip,trip.start+elapsed,scene).foothold;
      const air=trip.stride-trip.pause;
      eq(at(0),0);eq(at(air/2),0);
      assert(at(air)>0 && at(air)<=1,'touchdown should briefly support the traveler');
      eq(at(trip.stride+air/2),0);
      eq(at(trip.stride+air),0,'no extra light on a revealed platform');
      eq(at(2*trip.stride+air),0,'the final landing uses the normal reveal');
      const skipped=inspectNode(scene,side);
      assert(!skipped.found && !s.seen[side]);
      eq(item(skipped).alpha,0);
      eq(before(),state);
    }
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
  test('Camera glide follows elapsed time and never overshoots a quick change of subject',()=>{
    const {glideCamera}=window.CelestialScene;
    function follow(step){
      const camera={center:-3},velocity={};
      for(let t=0;t<160;t+=step)glideCamera(camera,{center:4},velocity,step,90);
      const mid=camera.center;
      assert(mid>-3 && mid<4);
      for(let t=0;t<1500;t+=step){
        const previous=camera.center;
        glideCamera(camera,{center:-2},velocity,step,90);
        assert(camera.center<=previous && camera.center>=-2);
      }
      eq(camera.center,-2);
      return mid;
    }
    assert(Math.abs(follow(8)-follow(32))<1e-9);
  });
  // Sample both ends and the live arc. A static wide shot would keep the
  // Guide visible but fail the direction and distance checks.
  function followGuide(a,flight,from,to) {
    const direction=Math.sign(to-from);
    let first,previous;
    for(const fraction of [.21,.36,.5,.64,.80]){
      const at=flight.start+fraction*flight.duration;
      const contact=fraction===.80 && flight.aid==='martyr';
      const target=contact?at-1:at;
      for(let t=performance.now()+64;t<target;t+=64)a.flush(64);
      a.flush(target-performance.now());
      if(contact){
        assert(a.motion().walk<1,'the traveler does not arrive before the Martyr');
        a.flush(1);
      }
      const v=a.views.at(-1);
      const u=window.CelestialScene.guideFlightProgress(fraction);
      assert.ok(v.guideRoute,'a live Guide flight has a route');
      const point=window.CelestialScene.guidePoint(v.guideRoute,u);
      const visible=xyz=>{
        const p=project(v,xyz);
        return p.depth>.5 && p.x>0 && p.x<v.width && p.y>0 && p.y<v.height;
      };
      assert.ok(visible(point),'the Guide stays in frame through the arc at '+fraction);
      if(previous==null){
        first=v.x;
        assert.ok(visible(worldPoint(from)),'sender framed at launch');
      }else assert.ok(direction*(v.x-previous)>0,'camera travels with the Guide at '+fraction);
      previous=v.x;
      if(fraction===.80)assert.ok(visible(worldPoint(to)),'destination framed at arrival');
    }
    assert.ok(Math.abs(previous-first)>.5*Math.abs(worldPoint(to)[0]-worldPoint(from)[0]));
  }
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
    a.flush(16);
    const e=a.scene().exchange;
    eq(e.aid,'martyr');
    assert.ok(e.start+.8*e.duration>=600+1040,'the lead-in never rushes a distant rescue');
    followGuide(a,e,-4,2);
    eq(a.motion().walk,1);
    assert(!a.shown().find(p=>p.n===2)?.lamp);
    a.flush(1500);assert(!a.scene().exchange);
    assert.ok(!a.views.at(-1).guideRoute);
  });
  test('A waiting jewel stays aloft while its Dark Path is hidden or rising',()=>{
    controlled();
    const {guideItem}=window.CelestialScene;
    for(const n of [-2,-darkLimit()]){
      const node=inspectNode(snapshot(pathChoices()),n);
      const waiting=guideItem(node,item(node));
      assert(waiting.alpha>0 && waiting.alpha<1);
      const landing={...node,found:true,kind:n===-2?Path.SunrisePass:'precipice'};
      for(const progress of [0,.25,.75,1]){
        const stone=item(landing,progress);
        const jewel=guideItem(landing,stone);
        same([jewel.y,jewel.scale,jewel.alpha],[waiting.y,waiting.scale,waiting.alpha]);
        const known=guideItem({...landing,watcher:gname(s.slot[n])},stone);
        same([known.y,known.scale,known.alpha],[waiting.y,waiting.scale,1]);
      }
    }
  });
  test('A watching jewel reaches only on the last hop and cushions the traveler on contact',t=>{
    const savedSeed=seed, seats=globalThis.controls, playSound=journeyAudio.play;
    t.after(()=>{seed=savedSeed;globalThis.controls=seats;journeyAudio.play=playSound});
    globalThis.controls=()=>false; // The animation also plays for a witness.
    for(const reduce of [false,true]){
      controlled();roll([2,6]);
      const a=worldHarness(reduce),world=window.CelestialWorld;
      a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
      a.sync();
      const pulses=[];
      journeyAudio.play=(keys,at)=>{if(keys.includes('guideCatch'))pulses.push(at)};
      const previous=structuredClone(s),from=seatAt(a.scene(),s.a);
      commands.move(-2);
      world.sync(pathChoices());world.narrate(previous);world.beginTravel(s.a);
      const base=window.CelestialScene.hopMotion(from,0,-2,0,'Hard Fall');
      const capture=()=>a.motion().pose?.cradle;
      a.flush(base.stride-base.pause);
      assert(!capture());
      if(!reduce){
        const waiting=a.shown().find(p=>p.n===-2);
        eq(waiting.watcher,'?');
        assert(waiting.lamp,'the waiting jewel vanished during the first hop');
        const gem=window.CelestialScene.guideItem(waiting,item(waiting));
        const rest=project(a.views.at(-1),[gem.x,gem.y,gem.z]);
        assert(Math.abs(waiting.lamp.y-rest.y)<.01);
      }
      if(reduce){assert(!travelPending());eq(pulses.length,1);continue}
      const front=a.layers[2].getContext('2d');
      let ripples=0;
      front.stroke=()=>{if(front.strokeStyle==='#c4a2ff9c')ripples++};
      const rise=(base.stride-base.pause)*.48;
      a.flush(base.stride-rise-1);
      eq(pulses.length,0);
      assert(capture().dip>0 && capture().wave<0);
      a.flush(2);
      eq(pulses.length,1);
      assert(capture().wave>0 && capture().wave<.01);
      const lamp=()=>a.shown().find(p=>p.n===-2).lamp;
      a.flush(rise-76);
      eq(capture().dip,1);
      assert(capture().wave>0 && capture().wave<1);
      eq(a.shown().find(p=>p.n===-2).watcher,'?');
      a.flush(75);
      eq(capture().wave,1);eq(capture().recover,0);
      eq(a.scene().meeting.caught,true,'the catch replaces the extra discovery glow');
      eq(a.shown().find(p=>p.n===-2).nameOpacity,0);
      assert(!a.motion().assist);
      assert(Math.abs(a.motion().pose.angle)<.6);
      world.sync(pathChoices());
      a.flush(180);
      assert(capture().recover>0 && capture().recover<1);
      assert(ripples>=2);
      const normal=inspectNode(a.scene(),-2);
      const gem=window.CelestialScene.guideItem(normal,item(normal));
      const atRest=project(a.views.at(-1),[gem.x,gem.y,gem.z]);
      assert(lamp().y>atRest.y+2,'the jewel itself descends with its halo');
      eq(a.shown().find(p=>p.n===-2).watcher,gname(s.slot[-2]));
      a.flush(1500);
      assert(!capture() && !travelPending());
      eq(a.shown().find(p=>p.n===-2).nameOpacity,1,'the Guide name still fades in');
      eq(pulses.length,1);
      assert(Math.abs(lamp().y-project(a.views.at(-1),[gem.x,gem.y,gem.z]).y)<.01);
    }
  });
  test('The bird flutters on impact alongside one traveler or jewel, including a guide discovery',t=>{
    const savedSeed=seed,playSound=journeyAudio.play;
    t.after(()=>{seed=savedSeed;journeyAudio.play=playSound});
    for(const mode of ['traveler','guide','empty','extra','extraWithHelp','ordinary']){
      controlled();
      const extra=mode==='extra' || mode==='extraWithHelp';
      const n=extra?-2:-1;
      s.map[n]=mode==='ordinary'?Path.EchoCave:Path.Ledge;
      if(extra){
        s.map[-1]=Path.EchoCave;
        s.p[2].h.push(s.slot[-1]);delete s.slot[-1];s.seen[-1]=true;
      }
      if(mode==='empty' || extra){
        s.p[3].h.push(s.slot[n]);delete s.slot[n];s.seen[n]=true;
      }
      const helper=mode==='traveler' || mode==='ordinary' || mode==='extraWithHelp';
      if(helper)arrive(s.p[2],n);
      begin();roll([2,5]);
      const a=worldHarness(false),world=window.CelestialWorld;
      a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
      a.sync();
      const prior=structuredClone(s),pulses=[];
      journeyAudio.play=keys=>{if(keys.includes('guideCatch'))pulses.push(keys)};
      commands.move(n);
      if(extra){eq(s.phase,'catch');commands.fall()}
      eq(here(),n);eq(s.caughtBy,null);
      world.sync(pathChoices());world.narrate(prior);world.beginTravel(s.a);
      const base=window.CelestialScene.hopMotion([0,0,0],0,n,0,'Fall');
      const contact=base.end-base.pause-base.recovery;
      const expected=mode==='guide'?'path'+Path.Ledge:helper?'catchGet':mode==='empty'?'sparrow':'empty';
      const lead=(base.stride-base.pause)*.48;
      a.flush(contact-lead+1);
      a.flush(lead-2);
      if(mode==='ordinary')assert(!a.scene().sparrow);
      else eq(a.scene().sparrow.start,600+contact);
      if(mode!=='extra')eq(a.scene().words.id,expected);
      const start=a.scene().sparrow?.start;
      a.flush(1);
      eq(a.motion().walk,1);
      eq(a.motion().assist?.i,helper?2:undefined);
      eq(!!a.motion().pose?.cradle,mode==='guide');
      world.sync(pathChoices());a.flush(130);
      eq(a.scene().sparrow?.start,start);
      eq(s.phase,extra||mode==='empty'?'done':'discover');
      a.flush(1450);
      assert(!a.scene().sparrow && !a.motion().assist && !a.motion().pose?.cradle);
      eq(pulses.length,mode==='guide'?1:0,'only the guide that catches makes a ripple sound');
    }
  });
  test('Final tutorial Fall crosses empty Dark II before the Alchemist cushions Dark III',t=>{
    const savedSeed=seed,playSound=journeyAudio.play;
    t.after(()=>{seed=savedSeed;lesson=null;journeyAudio.play=playSound});
    controlled();
    s.a=2;
    [Seer,Architect,Shepherd,Fool].forEach((g,i)=>s.p[i].h=[g]);
    s.p[0].h.push(Guide.Weaver);
    s.p[3].h.push(Wanderer);
    s.slot={'-3':Guide.Alchemist,'-4':Guide.Martyr,'-5':Guardian};
    s.map[-1]=Path.HallowedGrove;s.map[-2]=Path.SunrisePass;s.map[-3]=Path.EchoCave;
    arrive(me(),-1);
    begin();roll([4,5]);
    const previous=structuredClone(s);
    lesson={};
    const a=worldHarness(false),world=window.CelestialWorld;
    a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
    world.sync([]);a.flush();
    const from=seatAt(a.scene(),s.a);
    const pulses=[];
    journeyAudio.play=keys=>{if(keys.includes('guideCatch'))pulses.push(keys)};
    commands.move(-3);
    eq(here(),-3);eq(s.stats.falls,1);eq(s.caughtBy,null);
    world.sync([]);world.narrate(previous);world.beginTravel(s.a);
    const trip=window.CelestialScene.hopMotion(from,-1,-3,0,'Fall');
    const air=trip.stride-trip.pause;
    a.flush(trip.stride);
    assert(!a.motion().pose?.cradle);eq(pulses.length,0);
    a.flush(air-70);
    assert(a.motion().pose?.cradle?.dip>0);
    eq(pulses.length,1);
    a.flush(70);
    eq(a.motion().pose.cradle.wave,1);
    assert(!a.scene().words);
    a.flush(1500);
    assert(!travelPending());eq(pulses.length,1);
  });
  function travelerCatchScene(hard,reduce=false){
    controlled();
    const dest=hard?-2:-1;
    s.a=hard?0:2;
    s.map[dest]=Path.EchoCave;
    s.p[3].h.push(s.slot[dest]);delete s.slot[dest];
    // Seat zero helps on the short fall. Two travelers await the Hard Fall.
    for(const i of hard?[1,2]:[0])arrive(s.p[i],dest);
    begin();roll([2,hard?6:5]);
    const a=worldHarness(reduce),world=window.CelestialWorld;
    a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
    a.sync();
    const from=seatAt(a.scene(),s.a);
    commands.move(dest);
    eq(here(),dest);eq(s.caughtBy,hard?1:0);
    world.sync(pathChoices());world.beginTravel(s.a);
    const trip=window.CelestialScene.hopMotion(from,0,dest,0,s.landingFall,1,s.caughtBy);
    const person=i=>a.shown().people.find(p=>p.i===i);
    return {a,world,person,trip};
  }
  test('A traveler catches a Fall at impact, finishes once and releases the turn after recovery',t=>{
    const savedSeed=seed;t.after(()=>{seed=savedSeed});
    const {a,world,person,trip}=travelerCatchScene(false);
    const plain=window.CelestialScene.hopMotion(trip.from,0,-1,0,'Fall');
    const contact=plain.end-plain.pause-plain.recovery;
    eq(trip.end-trip.pause-trip.recovery,contact);
    assert(trip.end>plain.end);
    a.flush(contact-1);
    eq(a.motion().assist.i,0);
    eq(person(0).pose.assistance.kind,'steady');
    assert(!person(2).pose.assistance);
    a.flush(1);
    eq(a.motion().walk,1);
    eq(person(2).pose.assistance.kind,'rise');
    eq(person(0).facing,1);eq(person(2).facing,-1);
    // A repeated room snapshot during contact must not restart the clock.
    world.sync(pathChoices());a.flush(plain.end-contact);
    assert(travelPending() && world.scriptedAnimation());
    assert(a.motion().assist.u>.2);
    a.flush(trip.end-plain.end-1);assert(travelPending());
    a.flush(1);
    assert(!travelPending() && !world.scriptedAnimation());
    assert(!a.motion().assist && !a.shown().people.some(p=>p.pose?.assistance));
    a.sync();
    assert(!a.motion().assist && !a.shown().people.some(p=>p.pose?.assistance));
    const still=travelerCatchScene(false,true);
    still.a.flush();
    assert(!travelPending() && !still.world.scriptedAnimation());
    assert(!still.a.shown().people.some(p=>p.pose?.assistance));
  });
  test('A Hard Fall reaches for just one waiting traveler on the final hop',t=>{
    const savedSeed=seed;t.after(()=>{seed=savedSeed});
    const {a,person,trip}=travelerCatchScene(true);
    a.flush(trip.stride-trip.pause);
    eq(a.motion().step,-1);eq(a.motion().walk,1);
    assert(!a.motion().assist && !a.shown().people.some(p=>p.pose?.assistance));
    a.flush(trip.stride);
    eq(a.motion().step,-2);eq(a.motion().walk,1);
    eq(person(0).pose.assistance.kind,'rise');
    eq(person(1).pose.assistance.kind,'steady');
    assert(!person(2).pose?.assistance);
    eq(a.shown().people.filter(p=>p.pose?.assistance).length,2);
    a.flush(trip.pause+trip.recovery);
    assert(!travelPending() && !a.shown().people.some(p=>p.pose?.assistance));
  });
  test('The Hard Fall from Cloud’s Edge leaves space for a helping hand on a full Origin',t=>{
    const savedSeed=seed;t.after(()=>{seed=savedSeed});
    controlled();
    for(let n=1;n<=4;n++)guarded(n);
    s.map[4]=Path.GlassRidge;arrive(me(),4);resetSpread(Sky.Undertow);begin();
    roll([2,6]);
    const a=worldHarness(false),world=window.CelestialWorld;
    a.ui.table={querySelector:()=>({before(){},style:{},setAttribute(){}}),querySelectorAll:()=>[]};
    a.sync();
    const prior=structuredClone(s);
    commands.move(0);eq(here(),0);eq(s.landingFall,'Hard Fall');
    world.sync(pathChoices());world.narrate(prior);world.beginTravel(s.a);
    const trip=window.CelestialScene.hopMotion(worldPoint(4),4,0,0,'Hard Fall',1,1);
    const ms=window.CelestialScene.landingTime(trip)+300;
    for(let n=0;n<ms;n+=60)a.flush(Math.min(60,ms-n));
    const [arrival,helper,...others]=[...a.shown().people].sort((a,b)=>a.i-b.i);
    eq(arrival.pose.assistance.kind,'rise');eq(helper.pose.assistance.kind,'steady');
    assert(helper.x>arrival.x && helper.x-arrival.x<arrival.size*.8);
    for(const p of others){
      assert(p.depth>Math.max(helper.depth,arrival.depth),'onlookers stand behind the clasp');
      assert(p.x<arrival.x || p.x>helper.x,'the reaching hands remain visible');
    }
    a.flush(trip.end-ms+5);
    assert(!travelPending() && a.shown().people.every(p=>!p.opening && !p.pose?.assistance));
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
    s.seen[1]=s.seen[2]=true;
    chooseArchitectPaths();a.sync();
    assert(a.views.at(-1).wide);
    same(visible(a.scene()),[-2,-1]);
    chooseArchitectPaths(1,1);a.sync();
    same(visible(a.scene()),[1,2]);eq(architectPick.first,1);
    chooseArchitectPaths(null,-1);a.sync();
    eq(architectPick.first,null);
    assert(!usedGuide(Architect));
    selectPath(-1);a.sync();
    const pick=a.views.at(-1);
    assert(pick.x<origin-1);
    eq(pick.x,(worldPoint(-2)[0]+worldPoint(-1)[0])/2);
    same(visible(a.scene()),[-2,-1]);
    const prior=structuredClone(s);
    commands.swap(-2,-1);architectPick=null;
    world.sync(pathChoices());world.pathExchange(prior);
    for(const dt of [40,440,540]){
      a.flush(dt);
      const current=a.views.at(-1);
      for(const key of ['x','y','z','distance','yaw','pitch','cy'])eq(current[key],pick[key]);
    }
    for(let i=0;i<32;i++)a.flush(64);
    assert(Math.abs(a.views.at(-1).x-origin)<.005);
    eq(a.views.at(-1).distance,initialDistance);
    same(world.camera(),lens);
  });
  test('The Architect frames each entire discovered side and leaves gaps in mist',()=>{
    for(const [w,h] of [[1920,1080],[390,844],[844,390]]){
      start('9/9');me().h=[Architect];begin();
      for(const n of boardNums())if(n!==-3 && n!==4)s.seen[n]=true;
      const a=worldHarness();
      a.area.clientWidth=w;a.area.clientHeight=h;a.sync();
      for(const side of [-1,1]){
        chooseArchitectPaths(null,side);a.sync();
        const v=a.views.at(-1);
        eq(a.shown().length,8);
        for(const p of a.shown()){
          eq(Math.sign(p.n),side);
          assert(!isThreshold(p.n));
          assert(p.pt.x>0 && p.pt.x<v.width && p.pt.y>0 && p.pt.y<v.height);
          eq(p.can,p.found);
          if(p.found)assert(p.rect,'Missing label on '+p.n+' at '+w+'x'+h);
          else assert(!p.rect);
        }
      }
      cancelArchitect();a.sync();
      assert(!a.views.at(-1).wide && !usedGuide(Architect));
    }
  });
  test('The Architect preserves a player zoom, including a roll already widened for movement',()=>{
    for(const after of [false,true]){
      controlled();s.a=2;begin();arrive(s.p[0],-1);arrive(s.p[1],-2);
      const a=worldHarness(),world=window.CelestialWorld;
      a.sync();a.key('+');a.key('+');a.key('+');
      if(after){roll([6,2]);a.sync()}
      const distance=a.views.at(-1).distance,lens=world.camera();
      chooseArchitectPaths(-1);a.sync();
      assert(a.views.at(-1).wide);
      same(visible(a.scene()),[-2,-1]);
      same(world.camera(),lens);
      commands.swap(-2,-1);architectPick=null;a.sync();
      eq(a.views.at(-1).distance,distance);
      same(world.camera(),lens);
      a.key('-');assert(a.views.at(-1).distance>distance);
    }
  });
  test('A camera pin tracks a seat across turns, route previews, map view and recenters',t=>{
    const hud=window.Skyward,savedSeed=seed;
    t.after(()=>{window.Skyward=hud;seed=savedSeed});
    controlled();arrive(s.p[1],-3);begin();
    const a=worldHarness(false),world=window.CelestialWorld;
    let pin=null;
    window.Skyward={sync(){},cameraPin:()=>pin};
    const settle=()=>{for(let i=0;i<35;i++)a.flush(64);return a.views.at(-1)};
    const check=()=>{
      const v=settle(),[x,y,z]=seatAt(a.scene(),pin);
      assert(Math.hypot(v.x-x,v.y-y,v.z-z)<.01,'Camera should follow the pinned traveler');
    };
    a.sync();a.key('+');settle();
    const lens=world.camera();
    pin=1;world.focus();check();
    s.a=2;s.turn++;begin();a.sync();check();
    roll([5,2]);a.sync();assert(a.scene().focus.length>1);check();
    a.key('m');assert(settle().wide);
    a.key('m');check();
    world.lookAt(1);assert(settle().x>0);world.focus();check();
    s.a=1;s.turn++;arrive(s.p[1],-1);begin();a.sync();check();
    s.a=3;s.turn++;begin();a.sync();check();
    pin=null;world.focus();
    assert(Math.abs(settle().x-worldPoint(here())[0])<.01);
    same(world.camera(),lens);
  });
  test('Shepherd flights restore active-turn framing even on the receiving screen and in Moments',t=>{
    const seats=globalThis.controls,savedSeed=seed;
    t.after(()=>{globalThis.controls=seats;practice=null;seed=savedSeed});
    for(const [send,viewer] of [[false,'solo'],[true,'solo'],[true,'guest'],[true,'moments']]){
      controlled();
      globalThis.controls=i=>viewer!=='guest' || i===1;
      if(viewer==='moments')practice={moments:true,momentViewer:1};
      me().h=send?[Shepherd,Seer]:[Shepherd];
      s.p[3].h=send?[]:[Seer];
      s.map[-3]=Path.Rampart;
      s.map[3]=Path.FaultLine; // Veiled Valley would prevent the outgoing transfer.
      s.slot[3]=s.slot[-3];delete s.slot[-3];
      arrive(me(),-3);arrive(s.p[1],3);
      resetSpread(Sky.Duality);begin();
      const a=worldHarness(false),world=window.CelestialWorld;
      if(viewer==='guest'){a.area.clientWidth=390;a.area.clientHeight=844}
      a.sync();a.key('+');a.key('+');
      const advanceFrames=n=>{for(let i=0;i<n;i++)a.flush(64)};
      advanceFrames(30);
      const close=a.views.at(-1),lens=world.camera(),prior=structuredClone(s);
      if(send)commands.give(1,Seer,true);
      else commands.requestGuide(1,Guardian);
      eq(s.used,Shepherd);
      const state=before();
      a.sync();world.transfer(prior.p,shepherdDirection(prior,s));
      const gift=a.scene().gift;
      eq(gift.shepherd,send?'shepherdSend':'shepherdReceive');
      same([gift.from,gift.to,gift.id],send?[0,1,Seer]:[1,0,Guardian]);
      followGuide(a,gift,s.p[gift.from].x,s.p[gift.to].x);
      same(world.camera(),lens);
      advanceFrames(50);
      assert(!a.scene().gift);
      const restored=a.views.at(-1);
      assert(!restored.guideRoute);
      assert(Math.abs(restored.x-close.x)<.01 && Math.abs(restored.distance-close.distance)<.01);
      same(world.camera(),lens);
      eq(before(),state);
    }
  });
  test('A Shepherd can be followed across Transcendence in portrait', t=>{
    const savedSeed=seed;
    t.after(()=>{seed=savedSeed});
    complete('9/9');
    const watchers=Object.values(s.slot).filter(g=>g!==Shepherd && g!==Seer);
    s.slot=Object.fromEntries(watchers.map((g,i)=>[i+1,g]));
    me().h=[Shepherd,Seer];
    s.map[7]=Path.FaultLine;
    arrive(me(),7);arrive(s.p[1],-9);
    resetSpread(Sky.Duality);begin();
    const a=worldHarness(false),world=window.CelestialWorld;
    a.area.clientWidth=390;a.area.clientHeight=844;
    a.sync();
    const prior=structuredClone(s);
    commands.give(1,Seer,true);
    eq(s.used,Shepherd);
    a.sync();world.transfer(prior.p,shepherdDirection(prior,s));
    followGuide(a,a.scene().gift,7,-9);
  });
  test('Reduced motion skips the Shepherd flight and camera change',()=>{
    controlled();
    me().h=[Shepherd];s.p[3].h=[Seer];arrive(s.p[1],-4);
    const a=worldHarness();a.sync();
    const prior=structuredClone(s),lens=window.CelestialWorld.camera();
    commands.requestGuide(1,Guardian);
    eq(s.used,Shepherd);
    a.sync();window.CelestialWorld.transfer(prior.p,shepherdDirection(prior,s));a.flush();
    assert(!a.scene().gift && !a.views.at(-1).guideRoute);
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
  test('Abyss follows the fall at every difficulty and replays without changing the journey or zoom',()=>{
    for(const journey of ['5/5','5/9','9/9']){
      start(journey);
      const n=-darkLimit(),rim=worldPoint(n);
      arrive(me(),n);begin();
      const a=worldHarness(false),cam=window.CelestialWorld;
      const viewNow=()=>a.views.at(-1);
      if(journey==='9/9'){a.area.clientWidth=390;a.area.clientHeight=844}
      a.sync();a.key('-');a.flush();
      const lens=cam.camera();
      roll([1,6]);a.sync();const startView=viewNow();
      commands.resolveTest();
      const saved=before();a.sync();
      const pause=viewNow();
      assert(pause.epilogue.abyss && pause.epilogue.step===0);
      same(pause.epilogue.point,seatAt(a.scene(),s.a));
      assert(Math.abs(pause.yaw-startView.yaw)>.18,'the camera arcs before the traveler leaps');
      assert(pause.focal/pause.distance>startView.focal/startView.distance);
      a.flush(905);const ledge=viewNow();
      assert(ledge.x<rim[0]-1 && ledge.epilogue.point[0]<rim[0]-1.7);
      a.flush(400);const falling=viewNow();
      assert(falling.y<ledge.y && falling.pitch>ledge.pitch);
      const traveler=project(falling,falling.epilogue.point);
      assert(traveler.x>0 && traveler.x<falling.width && traveler.y>0 && traveler.y<falling.height);
      assert(cam.watchingEnding() && !falling.epilogue.landed);
      a.flush(800);
      assert(viewNow().epilogue.done && !cam.watchingEnding());
      assert(viewNow().y<rim[1]-4);
      const played=[],play=journeyAudio.play;
      try{
        journeyAudio.play=keys=>played.push(...keys);
        cam.replayEnding();a.flush();
        cam.replayEnding();a.flush();
        same(played,['abyss']);assert(cam.watchingEnding());
        a.flush(2000);assert(viewNow().epilogue.done);
      }finally{journeyAudio.play=play}
      same(cam.camera(),lens);eq(before(),saved);
    }
  });
  test('Reduced motion settles directly on the Abyss and Focus preserves the chosen zoom',()=>{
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
    const last=a.views.at(-1);
    assert(last.epilogue.abyss && last.epilogue.done);
    assert(last.y<worldPoint(-5)[1]-4);
    window.CelestialWorld.focus();a.flush();
    same(a.views.at(-1).epilogue,last.epilogue);
    eq(window.CelestialWorld.camera().zoom,lens.zoom);
    eq(a.finale(),1);
    eq(here(),-5);
    eq(s.phase,'end');
  });
  for(const journey of ['5/5','5/9'])test(journey+' keeps the winner in the sunlight at the Summit, including after a reload',()=>{
    complete(journey);
    arrive(me(),lightLimit());begin();
    const a=worldHarness(false);
    a.sync();roll([6,1]);commands.resolveTest();a.sync();
    const saved=before();
    eq(s.end,'Enlightenment');
    const shot=()=>a.views.at(-1).epilogue;
    assert(!shot().done && !shot().home);eq(shot().duration,3600);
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
    eq(duration,21960);eq(depart,5960);
    eq(at(1800).lift,0);
    assert(a.people().includes(s.a));
    eq(at(3800).lift,.5);
    assert(!a.people().includes(s.a));
    eq(shot().progress,0);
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
    test('A crowded '+(n<0?'Precipice hides only the falling traveler':'Summit keeps the sunlit pair in place'),()=>{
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
        eq(a.people().includes(0),n>0);assert(a.people().includes(1));
        same(a.scene().focus,[n]);
        const v=a.views.at(-1);
        if(n>0)eq(v.x,worldPoint(n)[0]);
        else assert(v.epilogue.abyss && v.x<worldPoint(n)[0]);
        eq(a.scene().pawns[0].n,n);
        eq(before(),saved);
        a.flush();
      }
      eq(a.finale(),1);
      const restored=worldHarness(false);
      restored.sync();
      eq(restored.finale(),1);
      eq(restored.people().includes(0),n>0);assert(restored.people().includes(1));
      eq(before(),saved);
    });
  }
}
