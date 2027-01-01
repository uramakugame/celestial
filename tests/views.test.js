'use strict';
// Exercise the served client scripts with real room snapshots, in memory.
const {test}=require('node:test'),assert=require('node:assert/strict');
const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const {createRooms}=require('../rooms');
const {createMatch}=require('../match');
const read=name=>fs.readFileSync(path.join(__dirname,'../public',name),'utf8');
class Element {
  constructor(tag) {
    this.tagName=tag.toUpperCase();this.className='';this.id='';this.textContent='';this.dataset={};this.children=[];
    this.style={setProperty(k,v){this[k]=v},getPropertyValue(k){return this[k]}};this.hidden=false;this.disabled=false;this.value='';this.open=false;
    this.clientWidth=this.scrollWidth=880;this.clientHeight=380;this.handlers={};this.capture={};
    this.classList={contains:n=>this.className.split(' ').includes(n),add:(...ns)=>this.className+=' '+ns.join(' '),
      remove:(...ns)=>this.className=this.className.split(' ').filter(n=>!ns.includes(n)).join(' '),
      toggle:(n,b)=>{if(b===undefined)b=!this.classList.contains(n);this.classList.remove(n);if(b)this.classList.add(n)}};
  }
  addEventListener(n,fn,opt){(opt===true||opt?.capture?this.capture:this.handlers)[n]=fn}
  removeEventListener(n,fn,opt){delete (opt===true||opt?.capture?this.capture:this.handlers)[n]}
  get valueAsNumber(){return this.value===''?NaN:Number(this.value)}
  get options(){return this.children}
  get selectedIndex(){return this.options.findIndex(o=>o.value===this.value)}
  set selectedIndex(i){this.value=this.options[i]?.value??''}
  replaceChildren(...arr){this.children=[];this.append(...arr)}
  attachShadow(){
    const root=this.shadowRoot=new Element('shadow');
    root.getElementById=k=>root.querySelector('#'+k);
    return root;
  }
  replaceChildren(...children){this.children=[];this.append(...children)}
  get labels(){return [{querySelector:()=>({})}]}
  setAttribute(k,v){if(k==='class')this.className=v;else if(k.startsWith('data-'))this.dataset[k.slice(5)]=v;
    else if(['hidden','disabled','inert'].includes(k)) this[k]=true;else this[k]=v}
  removeAttribute(k){delete this[k]}
  hasAttribute(k){return k.startsWith('data-')?k.slice(5) in this.dataset:k in this}
  get firstChild(){return this.children[0]}get firstElementChild(){return this.firstChild}
  get lastElementChild(){return this.children.at(-1)}
  get isConnected(){return !!this.parentNode}
  getContext(){
    if(!this.pen)this.pen=new Proxy({createImageData:(width,height)=>({width,height,data:new Uint8ClampedArray(width*height*4)}),
      putImageData:()=>this.painted=true,createRadialGradient:()=>({addColorStop(){}}),measureText:s=>({width:s.length*7}),globalAlpha:1},
      {get(o,k){return o[k]??(()=>{})}});
    return this.pen;
  }
  appendChild(c){this.append(c);return c}
  append(...children){for(const c of children){c.parentNode=this;this.children.push(c)}}
  remove(){const list=this.parentNode.children;list.splice(list.indexOf(this),1);this.parentNode=null}
  place(el,d){el.parentNode=this.parentNode;const list=this.parentNode.children;list.splice(list.indexOf(this)+d,0,el)}
  before(el){this.place(el,0)}after(el){this.place(el,1)}
  set innerHTML(html){this.children=[];this.insertAdjacentHTML('beforeend',html)}
  insertAdjacentHTML(mode,html){
    this.insertedMarkup=html;
    const tmp=new Element('fragment');let box=tmp;
    for(const a of html.matchAll(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g)){
      if(a[1]){box=box.parentNode||tmp;continue}
      const el=new Element(a[2]);box.append(el);
      for(const p of a[3].matchAll(/([\w-]+)(?:="([^"]*)")?/g))el.setAttribute(p[1],p[2]||'');
      if(!a[3].endsWith('/')&&!/^(BR|INPUT|IMG|HR|META|LINK)$/.test(el.tagName))box=el;
    }
    if(mode==='beforebegin')for(const child of tmp.children)this.before(child);else this.append(...tmp.children);
  }
  matches(s) {
    if(s.includes(','))return s.split(',').some(part=>this.matches(part.trim()));
    const role=s.match(/\[role=([\w-]+)\]/);
    if(role && this.role!==role[1])return false;
    if(s===':popover-open')return false;
    const nth=s.match(/:nth-child\((\d+)\)/);if(nth && this.parentNode?.children.indexOf(this)!==Number(nth[1])-1)return false;
    if(s.includes(':enabled')&&this.disabled)return false;
    for(const m of s.matchAll(/\[data-([\w-]+)(?:="([^"]+)")?\]/g)) {
      m[1]=m[1].replace(/-([a-z])/g,(_,c)=>c.toUpperCase());
      if(!(m[1] in this.dataset)||m[2]!=null&&this.dataset[m[1]]!==m[2])return false;
    }
    if(s.startsWith('#'))return this.id===s.slice(1);
    if(s==='[inert]')return this.inert;
    const [tag,...cls]=s.split(/[\[:]/)[0].split('.');
    return (!tag||tag.toUpperCase()===this.tagName)&&cls.every(k=>this.classList.contains(k));
  }
  closest(s){return this.matches(s)?this:this.parentNode?.closest(s)}
  contains(node){return this===node || this.all().includes(node)}
  all(){return this.children.flatMap(c=>[c,...c.all()])}
  querySelectorAll(list){
    const out=[];
    for(const s of list.split(',')){
      let from=[this];
      for(const k of s.trim().split(/\s+/))from=from.flatMap(n=>n.all().filter(el=>el.matches(k)));
      out.push(...from);
    }
    return [...new Set(out)];
  }
  querySelector(s){return this.querySelectorAll(s)[0]||null}
  getBoundingClientRect(){return {top:0,left:0,width:880,height:380,bottom:380,right:880}}
  focus(){let root=this;while(root.parentNode)root=root.parentNode;root.activeElement=this}
  scrollIntoView(){}showModal(){this.open=true}close(){this.open=false;this.onclose?.()}
  click(){if(this.disabled)return;if(this.handlers.click){this.handlers.click({});return;} if(typeof this.onclick==='function')this.onclick();else if(typeof this.onclick==='string')Element.trigger(this.onclick)}
}
function storage(){const memory=new Map();return {setItem:(k,v)=>memory.set(k,v),getItem:k=>memory.get(k)??null,removeItem:k=>memory.delete(k)}}
test('An offline lobby with a collapsed title never draws a skyline at zero scale',()=>{
  const skyline=new Element('div'),title=new Element('div');
  let draw;
  const ctx=vm.createContext({
    document:{querySelector:sel=>sel==='.skyline'?skyline:title,createElement:tag=>new Element(tag)},
    ResizeObserver:class{constructor(fn){draw=fn}observe(){}},
    devicePixelRatio:1,getComputedStyle:()=>({paddingBottom:'0px'})
  });
  vm.runInContext(read('horizon.js'),ctx);
  ctx.draw=draw;
  vm.runInContext('draw()',ctx,{timeout:500});
  assert.equal(skyline.firstChild.width,undefined);
  assert.doesNotMatch(read('world.css'),/^#foyer:has\(#offlineIntro|^#offlineIntro/m);
});
function boot(local=storage(),reduceMotion=false,fetch,{production=false,search='',hash='',observeView}={}){
  const html=production
    ? read('index.html').replace(/<!-- local only -->[\s\S]*?<!-- \/local only -->/g,'')
    : read('index.html').replace('<body>','<body data-local-play>');
  const session=storage();
  const document=new Element('html');
  document.innerHTML=html.slice(html.indexOf('<body'),html.indexOf('<script'));
  const $=id=>document.querySelector('#'+id);
  document.getElementById=$;document.createElement=t=>new Element(t);document.body=document.querySelector('body');document.documentElement=document;
  const visibleEvents=[],resizeEvents=[],keyCapture=[];
  const register=document.addEventListener.bind(document);
  document.addEventListener=(name,fn,opts)=>{
    if(name!=='visibilitychange')return register(name,fn,opts);
    visibleEvents.push(fn);
    document.handlers.visibilitychange=()=>visibleEvents.forEach(listener=>listener());
  };
  let queue=[],now=1000;
  const context={structuredClone,document,console,fetch,TextEncoder,AbortSignal,performance:{now:()=>now},ResizeObserver:class{constructor(callback){this.callback=callback}observe(el){if(el.id==='haven')el.onResize=this.callback}},matchMedia:q=>({matches:reduceMotion && q.includes('prefers-reduced-motion')}),
    localStorage:local,sessionStorage:session,location:{search,hash,protocol:'https:',href:'https://example.test/'},URL,
    requestAnimationFrame:f=>queue.push(f),setTimeout(){},clearTimeout(){},innerWidth:1450,innerHeight:890,devicePixelRatio:1,
    addEventListener(name,fn,opt){
      if(name==='resize')resizeEvents.push(fn);
      if(name==='keydown'&&(opt===true||opt?.capture))keyCapture.push(fn);
    }};
  context.Option=class extends Element{
    constructor(label,id){super('option');this.textContent=label;this.value=id}
  };
  context.window=context;vm.createContext(context);
  function flush(ms=650){const list=queue;queue=[];now+=ms;for(const fn of list)fn(now)}
  const run=source=>vm.runInContext(source,context);Element.trigger=run;
  for(const m of html.matchAll(/<script src="([\w.-]+)"><\/script>/g)){
    if(observeView && m[1]==='world.js'){
      const draw=context.CelestialArt.draw;
      context.CelestialArt.draw=(surface,view,...rest)=>{
        observeView(view);
        return draw(surface,view,...rest);
      };
    }
    run(read(m[1]));
  }
  function resize(w,h){
    context.innerWidth=w;context.innerHeight=h;
    for(const fn of resizeEvents)fn();
    flush();
  }
  function press(key,extra={}){
    const modal=$('modal');
    const e={key,target:modal.open?modal:document.body,preventDefault(){this.defaultPrevented=true},
      stopPropagation(){this.stopped=true},...extra};
    for(const fn of keyCapture)fn(e);
    if(!e.stopped)document.capture.keydown?.(e);
    if(!e.stopped&&modal.open)modal.onkeydown?.(e);
    if(!e.stopped)document.handlers.keydown?.(e);
    return !!e.defaultPrevented;
  }
  return {context,document,$,run,flush,resize,press};
}
test('Practice and Moments links open on development and restore the selected scene and perspective',()=>{
  const preview = hash => boot(storage(),true,undefined,{search:'?preview=1',hash});
  const menu = preview('#practice');
  assert.ok(menu.$('modal').open && menu.$('practiceSearch'));
  assert.equal(menu.$('practiceTopic').options.length,menu.run('practiceTopics().length')+1);
  assert.equal(menu.$('practiceList').querySelectorAll('button').length,
    menu.run('practiceTopics(true).flatMap(([,items])=>items).length'));

  const {$,run} = preview('#moments');
  const groups = $('momentGroup'), scenes = $('momentScene');
  const topic = value => {groups.value=value;groups.onchange()};
  assert.equal(groups.options.length,run('new Set(momentScenes().map(row=>row.group)).size'));
  topic('Sharing Guides');
  $('momentViews').children[1].click();
  const scene = scenes.value;
  assert.equal(run('practice.momentViewer'),1);
  topic('The Precipice');
  assert.equal(scenes.options.length,9);
  topic('Sharing Guides');
  assert.equal(scenes.value,scene);
  assert.equal(run('practice.momentViewer'),1);
  $('momentExit').click();
  assert.ok(!$('momentTour') && run('!practice'));
  for (const hash of ['#practice','#moments']) {
    const beta = boot(storage(),true,undefined,{production:true,search:'?preview=1',hash});
    assert.ok(!beta.$('practiceSearch') && !beta.$('momentTour') && beta.run('typeof practicePreview==="undefined"'));
  }
});

test('UI Showcase uses the hosted decision buttons without connecting and stays out of production',()=>{
  const {context,document,flush,run}=boot(storage(),true,undefined,{search:'?preview=1',hash:'#practice'});
  const preview=(kind,role)=>{
    context.CelestialShowcase.present('room-'+kind,role);
    flush();
    assert.ok(run('!session.socket && online.match.decision===1'));
  };
  for (const kind of ['gift','send']) {
    preview(kind,'actor');
    assert.ok(document.querySelector('.stage .actionButton.withdraw'));
    preview(kind,'owner');
    assert.equal(document.querySelectorAll('.stage .controls .actionButton').length,2);
    const guide=run('online.match.prompt.guide');
    document.querySelector('.stage .actionButton.primary').click();
    assert.ok(run('!online && !session && s.p[1].h.includes('+guide+')'));
  }
  preview('guardian','actor');
  assert.equal(document.querySelectorAll('.stage .controls button').length,0);
  preview('guardian','owner');
  assert.equal(document.querySelectorAll('#quickActions .catchChoice').length,2);
  assert.equal(document.querySelector('#quickActions [data-option="back"]'),null);
  assert.match(document.querySelector('.stage').insertedMarkup,/>Place Guardian<.*>Keep Guardian</s);
  const production=boot(storage(),true,undefined,{production:true,search:'?preview=1',hash:'#showcase'});
  assert.equal(production.context.CelestialShowcase,undefined);
  assert.equal(production.context.showcaseCases,undefined);
});

test('The Oathstone showcase exposes every legal Light step after Providence',()=>{
  const {context,document,flush,run}=boot(storage(),true,undefined,{search:'?preview=1',hash:'#practice'});
  const action=key=>document.querySelector('#quickActions [data-option="'+key+'"]');
  for(let face=1;face<=6;face++){
    context.CelestialShowcase.present('benevolence','oathstone-pair');
    action('bless').click();
    action('quiet').click();
    run('die=()=>'+face);
    run('play("change",skyname(Sky.Providence),0)');
    flush();
    assert.ok(run('s.revealed.length===1 && active(Sky.Radiance)'));
    const targets=document.querySelectorAll('.landingRow button').filter(b=>+b.dataset.landing>1);
    assert.deepEqual(targets.map(b=>+b.dataset.landing),face===1?[]:face===6?[2,3,4]:[2,3]);
    if(face===1)assert.ok(action('clearSky'));
    else{
      targets[0].click();
      assert.ok(run('s.phase==="offer" && s.to===2 && offers().some(([i,k])=>i===s.a && k===Guide.Guardian)'));
    }
  }
});

function choose(client,which) {
  const pick=client.document.querySelector('.viewPicker [data-view="'+which+'"]');
  assert.ok(pick);
  client.run(pick.onclick);
  client.flush();
  assert.equal(pick['aria-pressed'],'true');
  assert.equal(client.run('CelestialWorld.isSkyward()'),which==='skyward');
}
function titleSurfaces(box){
  assert.equal(box.querySelectorAll('canvas').length,1);
  const frame=box.querySelector('canvas');
  let base;
  frame.getContext('2d').drawImage=source=>{base=source};
  box.onResize();
  assert.ok(base.painted);
  assert.equal(base.isConnected,false,'The rock cache cannot cover the visible frame');
  return {frame,base};
}
test('Both phone orientations paint all four travelers over Origin in one frame',()=>{
  const {$,context}=boot(storage(),false,undefined,{production:true});
  const box=$('haven'),{frame,base}=titleSurfaces(box);
  const pen=frame.getContext('2d');
  context.devicePixelRatio=3;
  for(const [w,h] of [[378,294],[380,156],[378,310]]){
    box.clientWidth=w;box.clientHeight=h;
    const layers=[];
    pen.drawImage=source=>{
      assert.equal(source,base);
      layers.push('Origin');
    };
    pen.translate=(x,y)=>{
      assert.equal(pen.globalCompositeOperation,'source-over');
      assert.ok(x>0 && x<frame.width && y>0 && y<frame.height);
      layers.push('traveler');
    };
    box.onResize();
    assert.deepEqual(layers,['Origin','traveler','traveler','traveler','traveler']);
  }
});
test('The title draws the Origin glow behind the platform in both phone orientations',()=>{
  const {$,run}=boot(storage(),true,undefined,{production:true});
  const haven=$('haven'),{frame,base}=titleSurfaces(haven),pen=base.getContext('2d');
  for(const [w,h] of [[359,338],[380,156]]){
    haven.clientWidth=w;haven.clientHeight=h;
    const lights=[],points=[];
    frame.getContext('2d').moveTo=(x,y)=>points.push([x,y]);
    pen.createRadialGradient=(x,y)=>({addColorStop(stop,color){
      if(stop===0)lights.push({x,y,color,layer:pen.globalCompositeOperation});
    }});
    run('refreshHavenTravelers()');
    assert.ok(base.painted);
    assert.ok(points.some(([x,y])=>x>0 && x<w && y>h*.75 && y<h),'Particles extend below the game HUD cutoff');
    assert.ok(lights.some(({color})=>color==='#57ffca'),'Origin casts its ambient light');
    assert.ok(lights.some(({x,y,color,layer})=>x>0 && x<w && y>h/2 && y<h &&
      color==='#70e3ce' && layer==='destination-over'));
  }
});
test('Title particles orbit behind a cached Origin mesh and respect reduced motion',()=>{
  for(const reduced of [false,true]){
    const {context,$,flush}=boot(storage(),reduced,undefined,{production:true});
    const box=$('haven'),{frame,base}=titleSurfaces(box);
    let tick=null,paints=0,frames=0;
    const points=[];
    context.devicePixelRatio=2;
    context.setTimeout=callback=>{tick=callback};
    base.getContext('2d').putImageData=()=>paints++;
    frame.getContext('2d').moveTo=(x,y)=>points.push([x,y]);
    frame.getContext('2d').drawImage=(source,x,y)=>{
      assert.equal(source,base);
      assert.deepEqual([x,y],[0,0]);
      assert.equal(base.width,frame.width);
      assert.equal(base.height,frame.height);
      assert.ok(points.length,'Flecks are behind the stone');
      frames++;
    };
    box.onResize();
    assert.equal(frames,1);
    const initial=points.splice(0);
    assert.ok(initial.length>0);
    assert.equal(paints,1);
    if(reduced){
      assert.equal(tick,null);
      assert.ok(!box.style.transform);
      continue;
    }
    flush(800);
    tick();
    assert.ok(points.length>0);
    assert.notDeepEqual(points,initial);
    assert.equal(paints,1);
    for(let j=0;j<15;j++){
      points.length=0;
      flush(730);tick();
      assert.ok(!box.style.transform, 'The title stone stays still as its jewels hover');
      assert.ok(points.every(([x,y])=>Math.abs(x-frame.width*.5)>frame.height*.18 ||
        y>frame.height*.71),'No particles in front of the central compass');
    }
    assert.equal(frames,17);
    assert.equal(paints,1);
    box.clientWidth=390;box.clientHeight=320;
    box.onResize();
    assert.equal(frames,18);
    assert.equal(paints,2);
    base.handlers.contextrestored();
    assert.equal(frames,19);
    assert.equal(paints,3);
    context.document.hidden=true;
    points.length=0;
    tick();
    assert.equal(points.length,0);
  }
});
test('Skyward reuses the title trails on a separate one-to-three minute clock',()=>{
  for(const reduced of [false,true]){
    const {run,flush,$}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true)');
    const board=$('vista'),sky=board.querySelector('.shootingStars');
    assert.equal(sky['aria-hidden'],'true');
    assert.equal(sky.children.length,3);
    let previous;
    for(const [gap,pass] of [[60000,1],[135000,2],[90000,3],[180000,1],[105000,2],[60000,3]]){
      run('render()');flush(gap-1);
      assert.equal(board.dataset.streak,previous);
      run('render()');flush(1);
      previous=reduced?undefined:String(pass);
      assert.equal(board.dataset.streak,previous);
    }
  }
});
test('Production keeps hosts, guests, reconnects and the tutorial in Skyward despite saved Table preferences',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Nova'});
  const guest=await rooms.request('join',{name:'Luz',code:host.code});
  const auth=({code,token})=>({code,token});
  function visit(){
    const local=storage();
    local.setItem('celestial-3d-view','false');
    const client=boot(local,true,undefined,{production:true,search:'?preview=1'});
    assert.ok(client.run('!localPlayEnabled && !journeyPreview && typeof preset==="undefined"'));
    assert.ok(!client.$('changeView')&&!client.$('localPlay'));
    client.run('CelestialWorld.setView(false)');
    assert.ok(client.run('CelestialWorld.isSkyward()'));
    assert.equal(local.getItem('celestial-3d-view'),'false');
    return client;
  }
  const a=visit(),b=visit();
  a.$('learnHome').click();a.flush();
  assert.ok(a.document.body.classList.contains('is-world') && a.$('lessonStrip'));
  a.$('returnGame').click();a.flush();
  async function update(c,player){
    c.context.received=await rooms.request('state',auth(player));
    c.run('session??={outbox:[]};receiveRoom(received,true)');
    c.flush();
    assert.ok(!c.$('skywardFailure').open);
    assert.equal(c.document.querySelector('.viewPicker'),null);
    if(!c.context.received.match){
      assert.ok(c.$('lobbyLooks'));
      assert.equal(c.document.querySelectorAll('[data-dress]').length,2);
      return;
    }
    assert.ok(c.document.body.classList.contains('is-world') && c.$('vista'));
    assert.ok(!c.$('undoFlight'));
    c.$('hud-menu').click();
    assert.equal(c.document.querySelectorAll('.wayChoices [data-way]').length,6);
    c.document.querySelector('.wayChoices [data-way="0"]').click();
    assert.ok(c.$('leaveRoom'));
    assert.equal(c.document.querySelector('.viewPicker'),null);
    c.run('closeDialog()');
  }
  await update(a,host);await update(b,guest);
  await rooms.request('ready',{...auth(guest),ready:true});
  await rooms.request('start',auth(host));
  await update(a,host);await update(b,guest);
  await update(visit(),guest);
});
test('Online room selection fills the code, preserves the name and waits for Join room',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  let fail=false;
  const query=async(route,options)=>{
    assert.equal(route,'/api/browse');
    assert.equal(options.method,'POST');
    assert.equal(options.body,'{}');
    if(fail)return {ok:false};
    return {ok:true,json:()=>rooms.request('browse',{})};
  };
  const {$,document,run,resize}=boot(storage(),true,query);
  $('openLobby').click();
  assert.deepEqual($('createRoom').parentNode.children.map(el=>el.id),['createRoom','browseRooms']);
  const host=await rooms.request('create',{name:'Luz'});
  await $('browseRooms').onclick();
  assert.match($('roomListStatus').textContent,/No public rooms/);
  assert.equal($('roomList').children.length,0);
  fail=true;
  await $('refreshRooms').onclick();
  assert.match($('roomListStatus').textContent,/try again/);
  assert.equal($('refreshRooms').disabled,false);
  fail=false;
  await rooms.request('rename',{code:host.code,token:host.token,roomName:'Stars & Moon'});
  await rooms.request('listing',{code:host.code,token:host.token,listed:true});
  for(const [w,h,name] of [[390,844,''],[844,390,'Ari']]){
    resize(w,h);
    $('displayName').value=name;
    $('roomCode').value='';
    if(!$('modal').open)await $('browseRooms').onclick();
    else await $('refreshRooms').onclick();
    assert.equal($('roomList').children.length,1);
    assert.equal($('roomList').firstChild.querySelector('strong').textContent,'Stars & Moon');
    $('roomList').firstChild.click();
    assert.equal($('modal').open,false);
    assert.equal($('roomCode').value,host.code);
    assert.equal($('displayName').value,name);
    assert.equal(document.activeElement,$(name?'joinRoom':'displayName'));
    assert.ok($('joinRoom').classList.contains('primary'));
    assert.equal(run('session'),null);
  }
  const production=boot(storage(),true,query,{production:true,search:'?preview=1'});
  production.$('openLobby').click();
  await production.$('browseRooms').onclick();
  assert.equal(production.$('roomList').children.length,1);
  production.$('roomList').firstChild.click();
  assert.equal(production.$('roomCode').value,host.code);
  assert.equal(production.run('session'),null);
  assert.ok(!production.$('localPlay')&&!production.$('changeView'));
});
test('Only the host may edit the room name or make a room public. Readiness updates preserve a draft',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Luz'});
  const guest=await rooms.request('join',{name:'Ari',code:host.code});
  for(const {code,token} of [host,guest]){
    const {$,context,run,document}=boot(storage(),true,undefined,{production:true});
    context.received=await rooms.request('state',{code,token});
    context.socket={connected:true,timeout(){return this},
      emitWithAck(event,path,data){return rooms.request(path,{code,token,...data},undefined,true)}};
    run('session={ready:true,outbox:[],socket};receiveRoom(received,true)');
    assert.equal($('roomCount').textContent,'2 / 4 players');
    if(token===guest.token){
      assert.equal($('roomVisibility'),null);
      assert.equal($('editRoomName'),null);
      assert.equal($('roomPrivacy').textContent,'Public room');
      assert.equal($('roomHeading').textContent,'The Last Star');
      continue;
    }
    const sub=rooms.subscribe({code,token},next=>{
      context.received=next;
      run('receiveRoom(received)');
    },assert.fail);
    assert.equal($('roomHeading').textContent,'Luz’s Room');
    assert.equal(run('online.listed'),false);
    const [privateBtn,publicBtn]=$('roomVisibility').querySelectorAll('button');
    assert.equal(privateBtn['aria-pressed'],'true');
    $('editRoomName').click();
    const field=$('roomName');
    assert.equal(publicBtn.disabled,true);
    assert.equal(field.value,'Luz’s Room');
    field.value='Try this';
    $('cancelRoomName').click();
    assert.equal(publicBtn.disabled,false);
    assert.equal($('roomNameForm').hidden,true);
    $('editRoomName').click();
    assert.equal(field.value,'Luz’s Room');
    const submit=()=>$('roomNameForm').onsubmit({preventDefault(){}});
    for(const invalid of ['  ','x'.repeat(41),'<b>Title</b>']){
      field.value=invalid;
      await submit();
      assert.ok($('roomNameError').textContent);
      assert.equal($('roomHeading').textContent,'Luz’s Room');
    }
    field.value='  The  Last Star ';
    await rooms.request('ready',{code,token:guest.token,ready:true});
    assert.equal(document.activeElement,field);
    assert.equal($('roomName')===field,true);
    assert.equal(field.value,'  The  Last Star ');
    assert.equal(publicBtn.disabled,true);
    await publicBtn.onclick();
    assert.deepEqual((await rooms.request('browse',{})).rooms,[]);
    await submit();
    assert.equal(publicBtn.disabled,false);
    assert.equal($('roomHeading').textContent,'The Last Star');
    assert.equal($('roomNameForm').hidden,true);
    assert.equal($('startRoom').disabled,false);
    for(const listed of [true,false,true]){
      await (listed?publicBtn:privateBtn).onclick();
      assert.equal(publicBtn['aria-pressed'],String(listed));
      assert.equal(privateBtn['aria-pressed'],String(!listed));
      assert.equal(run('online.listed'),listed);
      const entries=(await rooms.request('browse',{})).rooms;
      assert.equal(entries.length,Number(listed));
      if(listed)assert.equal(entries[0].roomName,'The Last Star');
    }
    sub.detach();
  }
});
test('Ready and Begin journey share one room action and follow the server for both players',async t=>{
  for(const production of [true,false]){
    const rooms=createRooms(),connections=[];
    t.after(()=>{for(const sub of connections)sub.detach();rooms.shutdown()});
    const host=await rooms.request('create',{name:'Luz'});
    const guest=await rooms.request('join',{name:'Ari',code:host.code});
    async function visit({code,token}){
      const client=boot(storage(),true,undefined,{production});
      client.context.socket={connected:true,timeout(){return this},
        emitWithAck(event,path,data){return rooms.request(path,{code,token,...data},undefined,true)}};
      client.run('session={ready:true,outbox:[],socket}');
      const update=next=>{client.context.received=next;client.run('receiveRoom(received)')};
      update(await rooms.request('state',{code,token}));
      const sub=rooms.subscribe({code,token},update,assert.fail);
      connections.push(sub);
      return client;
    }
    const a=await visit(host),b=await visit(guest);
    assert.equal(a.$('readyRoom'),null);
    assert.equal(b.$('startRoom'),null);
    assert.equal(a.$('startRoom').disabled,true);
    assert.equal(a.$('startRoom').parentNode.className,b.$('readyRoom').parentNode.className);
    for(const ready of [true,false,true]){
      await b.$('readyRoom').onclick();
      for(const c of [a,b]){
        assert.equal(c.run('online.players[1].ready'),ready);
        assert.equal(c.document.querySelectorAll('.playerReady').length,ready?2:1);
      }
      assert.equal(a.$('startRoom').disabled,!ready);
      assert.equal(b.$('readyRoom').classList.contains('primary'),!ready);
    }
    await rooms.request('journey',{code:host.code,token:host.token,journey:'9/9'});
    assert.equal(a.$('startRoom').disabled,true);
    assert.equal(b.$('readyRoom').classList.contains('primary'),true);
    await b.$('readyRoom').onclick();
    await rooms.request('start',{code:host.code,token:host.token});
    assert.ok(a.run('online.match') && b.run('online.match'));
    b.run('roomDetails()');
    assert.equal(b.$('modal').querySelectorAll('.playerReady').length,0);
  }
});
test('A delayed Mark ready only confirms the setup the guest saw',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Luz'});
  const {code,token,version}=await rooms.request('join',{name:'Ari',code:host.code});
  const {$,context,run}=boot(storage(),true,undefined,{production:true});
  const sent=[];
  context.received=await rooms.request('state',{code,token});
  context.socket={connected:true,timeout(){return this},emitWithAck(event,path,data){
    if(path==='ready')sent.push(data.version);
    return rooms.request(path,{code,token,...data},undefined,true);
  }};
  run('session={ready:true,outbox:[],socket};receiveRoom(received,true)');
  // The host changes journey before the guest receives the new snapshot.
  const changed=await rooms.request('journey',{code,token:host.token,journey:'9/9'});
  await $('readyRoom').onclick();
  assert.deepEqual(sent,[version]);
  assert.match($('networkMessage').textContent,/setup changed/);
  assert.equal(run('online.journey'),'9/9');
  assert.equal(run('online.players[1].ready'),false);
  await assert.rejects(rooms.request('start',{code,token:host.token}),{status:409});
  await $('readyRoom').onclick();
  assert.deepEqual(sent,[version,changed.version]);
  assert.ok((await rooms.request('start',{code,token:host.token})).match);
});
test('The three journey lines follow the local selection and the room for hosts and guests',async t=>{
  const room=createRooms();
  t.after(room.shutdown);
  const host=await room.request('create',{name:'Luz'});
  const guest=await room.request('join',{name:'Ada',code:host.code});
  const local=boot(storage(),true),a=boot(),b=boot();
  local.run('playLocal();setup()');
  for(const [journey,line] of [
    ['5/5','A journey begins with a single step.'],
    ['5/9','The summit lies farther.'],
    ['9/9','Not all who wander are lost.'],
  ]){
    const select=local.$('localJourney');
    select.value=journey;
    select.onchange({target:select});
    assert.equal(local.$('localJourneyLine').textContent,line);
    await room.request('journey',{code:host.code,token:host.token,journey});
    for(const [client,player] of [[a,host],[b,guest]]){
      client.context.received=await room.request('state',{code:player.code,token:player.token});
      client.run('session??={outbox:[]};receiveRoom(received,true)');
      assert.ok(client.$('roomJourneyLine'));
      assert.ok(client.run('journeyField("roomJourney", online.journey, online.you===online.host)').includes(line));
    }
  }
});

function visitInvitation(rooms,tab,code,dropAck=false,local=storage()) {
  const c=boot(local,true,undefined,{production:true});
  const url='https://example.test/'+(code?'?room='+code:'');
  c.context.location=new URL(url);
  c.context.history={replaceState(state,unused,next){c.context.location=new URL(next)}};
  c.context.sessionStorage=tab;
  c.context.crypto=require('node:crypto').webcrypto;
  const handlers={};
  c.context.io=()=>({
    connected:true,on:(name,cb)=>{handlers[name]=cb},disconnect(){},timeout(){return this},
    async emitWithAck(event,path,data){
      try{
        const reply=await rooms.request(path,data);
        if(dropAck && path==='join') throw Error('Connection lost');
        return reply;
      }catch(e){
        if(e.status)return {status:e.status,error:e.message};
        throw e;
      }
    },
  });
  c.$('roomCode').maxLength=4;
  c.run('bootTable()');
  c.connect=()=>handlers.connect();
  c.failConnect=()=>handlers.connect_error();
  return c;
}
test('An invalid link or a rejected invite in another tab preserves an existing journey and its only credential',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Nova'});
  const other=await rooms.request('create',{name:'Luz'});
  for(const player of [host,other])await rooms.request('start',{code:player.code,token:player.token});
  const tab=storage(),saved=JSON.stringify({code:host.code,token:host.token});
  tab.setItem('celestial-tab',saved);
  for(const code of ['XYZ',other.code]){
    const c=visitInvitation(rooms,tab,code);
    assert.equal(c.$('entry').hidden,true);
    assert.equal(tab.getItem('celestial-tab'),saved);
    const link=c.$('inviteChoice').querySelector('a');
    if(code==='XYZ')assert.equal(link,null);
    else{
      assert.equal(link.target,'_blank');
      assert.match(link.rel,/noopener/);
      assert.equal(link.href,'https://example.test/?room='+other.code);
      const otherTab=visitInvitation(rooms,storage(),other.code);
      otherTab.$('displayName').value='Nova';
      await otherTab.$('joinRoom').onclick();
      assert.match(otherTab.$('entryError').textContent,/already started/);
    }
    c.$('resumeSeat').click();
    await c.connect();
    assert.equal(c.run('online.code'),host.code);
    assert.ok(c.run('online.match'));
    assert.equal(c.context.location.search,'');
    assert.equal(tab.getItem('celestial-tab'),saved);
  }
});
test('A tab retries an interrupted join after reload without claiming a second seat',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Nova'});
  const tab=storage(),first=visitInvitation(rooms,tab,host.code,true);
  first.$('displayName').value='Ari';
  await first.$('joinRoom').onclick();
  assert.match(first.$('entryError').textContent,/try again/);
  assert.ok(tab.getItem('celestial-tab-join'));
  assert.equal(tab.getItem('celestial-tab'),null);
  const before=await rooms.request('state',{code:host.code,token:host.token});
  assert.equal(before.players.length,2);
  const second=visitInvitation(rooms,tab);
  assert.equal(second.$('displayName').value,'Ari');
  assert.equal(second.$('roomCode').value,host.code);
  await second.$('joinRoom').onclick();
  assert.equal(second.run('online.you'),before.players[1].id);
  assert.equal(second.run('online.players.length'),2);
  assert.equal(tab.getItem('celestial-tab-join'),null);
  assert.ok(JSON.parse(tab.getItem('celestial-tab')).token);
});
test('Room code and invite link copy separately and both paste into the four-character field',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Nova'});
  const {$,context,run}=boot(storage(),true,undefined,{production:true});
  context.location=new URL('https://example.test/?preview=1#private');
  context.received=host;
  run('session={outbox:[]};receiveRoom(received,true)');
  let copied;
  context.navigator={clipboard:{writeText:async value=>{copied=value}}};
  assert.equal($('inviteCode').parentNode,$('copyCode'));
  assert.equal($('copyCode')['aria-label'],'Copy room code '+host.code);
  assert.equal($('copyCode').firstElementChild,$('inviteCode'));
  assert.equal($('copyCode').lastElementChild.tagName,'SVG');
  assert.equal($('copyCode').lastElementChild['aria-hidden'],'true');
  await run($('copyCode').onclick);
  assert.equal(copied,host.code);
  await run($('copyInvite').onclick);
  const invite='https://example.test/?room='+host.code;
  assert.equal(copied,invite);

  context.navigator={};
  const fallback=$('manualInvite');
  fallback.select=function(){copied=this.value};
  for(const [button,expected] of [['copyCode',host.code],['copyInvite',invite]]){
    await run($(button).onclick);
    assert.equal(fallback.hidden,false);
    assert.equal(copied,expected);
  }
  const guest=boot(storage(),true,undefined,{production:true});
  guest.context.location=new URL('https://example.test/');
  const field=guest.$('roomCode');
  field.maxLength=Number(field.maxlength);
  function paste(value){
    let prevented=false;
    field.onpaste({clipboardData:{getData:()=>value},preventDefault(){prevented=true}});
    if(!prevented)field.value=value.slice(0,field.maxLength);
  }
  for(const value of [host.code,invite+'#sky',invite.toLowerCase()]){
    paste(value);
    assert.equal(field.value,host.code);
    assert.ok(guest.$('joinRoom').classList.contains('primary'));
    assert.equal(guest.run('session'),null);
  }
  for(const value of [invite+'AB',invite.replace('example.test','other.test'),host.code+'AB']){
    paste(value);
    assert.equal(field.value,'');
    assert.ok(guest.$('entryError').textContent);
  }
});
test('Production offers a retry if the Skyward renderer cannot start',()=>{
  const {run,$,context,document}=boot(storage(),true,undefined,{production:true});
  let reloaded=false;
  context.location.reload=()=>{reloaded=true};
  run('window.Skyward=undefined;bootTable()');
  assert.ok($('skywardFailure').open && document.querySelector('main').hidden);
  $('retrySkyward').click();
  assert.ok(reloaded);
});

test('Tutorial returns to its launch button and preserves room inputs in both builds',()=>{
  for(const production of [false,true]){
    const local=storage(),{$,document,run,flush}=boot(local,false,undefined,{production});
    assert.equal($('titleActions').hidden,false);
    assert.equal($('entry').hidden,true);
    $('openLobby').click();
    assert.equal(document.activeElement,$('displayName'));
    assert.deepEqual($('entryLinks').children.map(el=>el.id),['backEntry','learnEntry','travelersEntry']);
    assert.equal(!!$('localPlay'),!production);
    $('displayName').value='Nova';
    $('roomCode').value='STAR';
    $('roomCode').oninput();
    $('learnEntry').click();flush();
    assert.ok($('lessonStrip'));
    $('returnGame').click();flush();
    assert.equal(document.activeElement,$('learnEntry'));
    assert.equal($('entry').hidden,false);
    assert.equal($('displayName').value,'Nova');
    assert.equal($('roomCode').value,'STAR');
    $('backEntry').click();
    assert.equal($('titleActions').hidden,false);
    assert.equal($('entry').hidden,true);
    assert.equal(document.activeElement,$('openLobby'));
    $('learnHome').click();flush();
    assert.ok($('lessonStrip'));
    assert.ok(document.body.classList.contains('is-world'));
    assert.ok(run('CelestialWorld.isSkyward()'));
    $('returnGame').click();flush();
    assert.equal(document.activeElement,$('learnHome'));
    assert.equal($('entry').hidden,true);
    assert.equal($('titleActions').hidden,false);
    assert.equal(run('CelestialWorld.isSkyward()'),production);
    assert.equal(local.getItem('celestial-3d-view'),null);
    $('openLobby').click();
    assert.equal($('displayName').value,'Nova');
    assert.equal($('roomCode').value,'STAR');
    assert.equal(run('online || session'),null);
  }
});

test('Hosted Table and Skyward keep the same turn, actions, die bonus, settings and names',()=>{
  const local=storage(),client=boot(local);
  const {run,$,document,flush}=client;
  assert.equal(run('CelestialWorld.isSkyward()'),false);
  assert.equal(run('saveKey'),'celestial-playtest-0.7');
  assert.equal(run('tabKey'),'celestial-tab');
  run('playLocal();setup()');
  $('name0').value='Sora';$('count').value='2';$('count').onchange();
  const current=run('JSON.stringify(s)');
  choose(client,'skyward');
  assert.equal($('name0').value,'Sora');assert.equal($('count').value,'2');
  assert.equal(run('JSON.stringify(s)'),current);
  assert.equal(boot(local).run('CelestialWorld.isSkyward()'),true);
  run('closeDialog();preset(43);setup()');flush();
  const turn=run('JSON.stringify([s,pathChoices(),historyStack])');
  for(const which of ['table','skyward','table']){
    choose(client,which);
    assert.equal(run('JSON.stringify([s,pathChoices(),historyStack])'),turn);
    assert.equal(document.body.classList.contains('is-world'),which==='skyward');
    assert.equal(!!$('turnTools'),which==='skyward');
    const note=run('stage(null,pathChoices())');
    assert.match(note,which==='skyward'?/Leap \+ Radiance \+ Wanderer \+ Dawn’s Passage · up to 5 steps/:/Light 6 win/);
    assert.ok(!note.includes('Light 6 +1'));
    assert.equal(run('pathChoices().some(p=>p.x===3)'),true);
  }
});
test('Both views distinguish the required steps from the distance across empty platforms',()=>{
  const client=boot();
  client.run('playLocal()');
  for(const which of ['skyward','table']){
    client.run('setup()');choose(client,which);
    client.run('closeDialog()');
    for(const id of [1,47]){
      client.run('preset('+id+')');
      const prompt=client.run('stage(null,pathChoices())');
      if(which==='skyward'){
        assert.match(prompt,id===1?/Fall \+ Empty landing · 2 steps/:/Hard Fall \+ Empty landing · 3 steps/);
        assert.doesNotMatch(prompt,/One extra step|is empty/);
      }else{
        assert.match(prompt,id===1?/Fall · 1 step/:/Hard Fall · 2 steps/);
        assert.match(prompt,id===1?/One extra step to Dark II\./:/One extra step to Dark III\./);
      }
    }
  }
});
test('Both views show flavor before effects while hidden Paths reveal no name or flavor',()=>{
  const client=boot(storage(),true),{run}=client;
  run('playLocal();const realPop=pop;let heading,reading;pop=(title,html)=>{heading=title;reading=html;realPop(title,html)}');
  for(const view of ['skyward','table']){
    run('setup()');choose(client,view);
    run('closeDialog();preset(42)');
    const inspectAt=x=>run('inspect('+x+');closeDialog();reading');
    assert.match(inspectAt(0),/You take a deep breath. It’s time./);
    assert.match(inspectAt(-5),/Those who stare into the abyss rarely find their way back\./);
    assert.match(inspectAt(5),/After an arduous climb, you find silence\. Only one more step…/);
    for(let i=0;i<16;i++){
      const x=i<8?-2:2;
      const [name,effect,,line]=run('paths['+i+']');
      assert.ok(line);
      run('s.map['+x+']='+i+';s.seen['+x+']=false');
      const hidden=inspectAt(x);
      assert.equal(run('heading'),x<0?'Dark II':'Light II');
      assert.ok(!hidden.includes(name) && !hidden.includes(line) && !hidden.includes(effect));
      run('s.seen['+x+']=true');
      const shown=inspectAt(x);
      assert.equal(run('heading'),name);
      assert.ok(shown.startsWith('<div class="pathReading"><em class="pathFlavor">'+line+'</em><p>'+effect+'</p>'),name);
    }
    assert.equal(run("paths[Path.MercysWell][3]"),'You lean over the edge. The water rises to meet you.');
    assert.equal(run("paths[Path.SunlessCourt][3]"),'You wait for morning… It never comes.');
  }
});
test('Both collections use neutral Guides, Path rules without flavor and Celestials by alignment',()=>{
  const client=boot(storage(),true),{run,$}=client;
  run('playLocal()');
  for(const view of ['skyward','table']){
    run('setup()');choose(client,view);
    run('closeDialog();fresh(defaults(4),"9/9");for(const x of boardNums()){s.seen[x]=true;if(x<0)s.known[x]=true} s.revealed=s.spread.slice();reference()');
    const catalog=$('catalog');
    let markup;
    catalog.insertAdjacentHTML=(where,html)=>{
      markup=html;
      Element.prototype.insertAdjacentHTML.call(catalog,where,html);
    };
    run('showCards(0,false)');
    assert.deepEqual(catalog.querySelectorAll('tbody tr').map(row=>row.dataset.family),Array(9).fill('Neutral'));
    assert.doesNotMatch(markup,/>Group<|data-label="Group"/);
    assert.deepEqual([...markup.matchAll(/<th scope="row">The ([^<]+)<\/th>/g)].map(m=>m[1]),
      ['Alchemist','Seer','Weaver','Architect','Fool','Wanderer','Guardian','Martyr','Shepherd']);
    for(const tab of [1,2]){
      run('showCards('+tab+',false)');
      assert.equal(catalog.querySelectorAll('tbody tr').length,8);
      assert.equal(catalog.querySelector('.pathFlavor'),null);
      const keys=[...markup.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map(m=>m[1].replace(/^The /,''));
      assert.deepEqual(keys,[...keys].sort());
      const start=(tab-1)*8;
      for(const [name,effect,timing,line,collection] of run('paths').slice(start,start+8)){
        assert.ok(markup.includes(name) && markup.includes(timing) && markup.includes(collection ?? effect),name);
        assert.ok(!markup.includes(line),name);
      }
    }
    run('showCards(3,false)');
    assert.deepEqual(catalog.querySelectorAll('tbody tr').map(row=>row.dataset.family),
      ['Dark','Neutral','Light'].flatMap(family=>Array(4).fill(family)));
    assert.deepEqual([...markup.matchAll(/<th scope="row">([^<]+)<\/th>/g)].map(m=>m[1]),[
      'Eclipse','Isolation','Oppression','Undertow',
      'Communion','Duality','Harmony','Reversal',
      'Benevolence','Providence','Radiance','Transcendence',
    ]);
    for(const [name,effect,collection] of run('skies'))assert.ok(markup.includes(name) && markup.includes(collection ?? effect),name);
    run('closeDialog()');
  }
});
test('The Willow shows the Lost traveler’s Light bonus and a guided third step stops Undertow',()=>{
  const client=boot(storage(),true),{run}=client;
  run('playLocal()');
  for(const which of ['skyward','table']){
    run('setup()');choose(client,which);
    run('closeDialog();preset(15)');
    assert.match(run('travelerStatus(s.a)'),/Lost · \+1 Light/);
    assert.match(run('pathStatus(here())'),/adds \+1 to Light instead of Dark/);
    run('begin();pickUp();roll([4,5])');
    assert.match(run('travelerStatus(s.a)'),/>Guided<\/span>/);
    assert.equal(run('pathStatus(here())'),'');
    run('preset(15);resetSpread(Sky.Eclipse)');
    assert.match(run('travelerStatus(s.a)'),/Lost · \+1 Dark/);
    run('preset(54)');
    const prompt=run('stage(null,pathChoices())');
    assert.match(prompt,which==='skyward'?/Hard Fall \+ Undertow · 3 steps/:/Hard Fall · 2 steps · Undertow \+1 required/);
    assert.equal(run('pathChoices()[0].x'),-3);
    if(which==='table')assert.match(prompt,/Dark III/);
    assert.doesNotMatch(prompt,/One extra step/);
  }
});
test('The Fool updates the watch light, Path reading and offered actions after a hand changes',()=>{
  const client=boot(storage(),true),{run,document,$,flush}=client;
  run('playLocal();CelestialWorld.setView(true);preset(23)');flush();
  const tools=()=>document.querySelectorAll('#quickActions button').map(b=>b.dataset.option);
  const chooseGuide=key=>{
    document.querySelector('#quickActions [data-option="'+key+'"]').click();
    if($('modal').open)$('modal').querySelector('.choice').click();
    flush();
  };
  const lights=()=>Array.from(run('CelestialScene.snapshot([]).pawns.map(p=>p.canWatch)'));
  run('const originalPop=pop;let pathReading;pop=(title,html)=>{pathReading=html;originalPop(title,html)}');
  const reading=()=>{
    run('inspect(here())');
    const note=run('pathReading');
    run('closeDialog()');
    return note;
  };
  assert.deepEqual(tools(),['leave']);
  assert.match(reading(),/No one here can keep watch/);
  chooseGuide('leave');
  assert.deepEqual(tools(),['take','keepWatch']);
  assert.ok(run('result()==="Light"') && lights()[0]);
  assert.doesNotMatch(reading(),/No one here can keep watch/);
  chooseGuide('take');
  assert.ok(run('hardFall()') && !lights()[0]);
  assert.deepEqual(tools(),['leave']);
  run('preset(53)');flush();
  const unwatched=reading();
  assert.match(unwatched,/No one here is watching the stars/);
  assert.doesNotMatch(unwatched,/The Fool prevents everyone|Transcendence/);
  assert.deepEqual(lights().slice(0,2),[false,false]);
  chooseGuide('swap');
  assert.deepEqual(lights().slice(0,2),[false,true]);
  assert.doesNotMatch(reading(),/No one here is watching the stars/);
  assert.ok(!tools().includes('keepWatch'));
});
test('Both views keep transfers and die changes during a Fall and restore the Architect on a Light win',()=>{
  const client=boot(storage(),true),{run,document}=client;
  run('playLocal()');
  for(const which of ['skyward','table']){
    run('setup()');choose(client,which);
    run('closeDialog();preset(44)');
    const extra=()=>document.querySelectorAll('.stage .extra button').map(b=>b.className.replace('actionButton ',''));
    for(const dice of [[1,5],[1,6]]){
      run('keep(['+dice+']);render()');
      assert.deepEqual(extra(),['give','take','swap']);
      assert.ok(run('canUse(Guide.Weaver) && diceActions().length===4'));
      assert.match(run('guideReason(Guide.Architect,s.a)'),/Resolve the Fall/);
      run('keep([5,2]);render()');
      assert.deepEqual(extra(),['borrow','give','take','swap']);
      assert.ok(run('turnChoices().some(c=>c.key==="borrow" && c.guide===Guide.Architect && c.title==="Swap Paths")'));
    }
  }
});
test('Both views distinguish Harmony and Light wins at the Beacon and Precipice',()=>{
  const client=boot(storage(),true),{run,document}=client;
  run('playLocal()');
  for(const which of ['skyward','table']){
    run('setup()');choose(client,which);run('closeDialog()');
    run('preset(32)');
    assert.equal(run('landingPreview(pathChoices().find(r=>r.stay)).label'),'Keep watch');
    assert.ok(document.querySelector('.stage button.keepWatch'));
    run('overrideSky(Sky.Harmony);keep([4,5]);render()');
    assert.equal(run('result()'),'Harmony');
    assert.ok(document.querySelector('.stage button.keepWatch'));
    assert.match(run('stage(null,pathChoices())'),which==='skyward'?/Balance \+ Harmony · 1 step/:/Move one step or stay/);
    run('keep([2,5]);render()');
    assert.equal(document.querySelector('.stage button.keepWatch'),null);
    assert.ok(!run('pathChoices().some(r=>r.stay)'));
    run('preset(52)');
    assert.ok(run('observing() && result()==="Light" && pathChoices().some(r=>r.x===3)'));
    assert.equal(document.querySelector('.stage button.keepWatch'),null);
    assert.ok(run('pathChoices().some(r=>r.stay==="Stargaze")'));
    assert.ok(document.querySelector('.stage button.stargaze'));
    run('preset(51)');
    assert.equal(run('pathChoices().map(r=>landingPreview(r).label).join()'),'Step to Dark IV,Follow the Beacon');
    assert.doesNotMatch(run('stage(null,pathChoices())'),/Confirm Light/);
    run('overrideSky(Sky.Harmony);keep([4,5]);render()');
    const prompt=run('stage(null,pathChoices())');
    assert.match(prompt,/Balance \+ Harmony · Escape/);
    assert.doesNotMatch(prompt,/Confirm Light|The Abyss awaits|Follow the Beacon/);
    assert.equal(run('pathChoices().length'),0);
    run('s.p[0].x=0;keep([5,2]);render()');
    assert.match(run('stage(null,pathChoices())'),/Confirm Light/);
    assert.equal(run('pathChoices().length'),0);
  }
});
test('The open collection follows other players and reconnects with the same discoveries',async t=>{
  const rooms=createRooms({createMatch(names){
    const g=createMatch(names).checkpoint().game;
    g.spread=Array.from({length:12},(_,i)=>i);
    Object.assign(g,{phase:'after',rolled:true,dice:[1,4],origin:0,revealed:[0],sky:0});
    g.p.forEach((p,i)=>{p.h=[i]});
    g.slot={'-1':4,'-2':5,'-3':6,'-4':7,'-5':8};
    return createMatch(names,g);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  const auth=({code,token})=>({code,token});
  await rooms.request('ready',{...auth(guest),ready:true});
  const state=await rooms.request('start',auth(host));
  const a=boot(storage(),true),b=boot(storage(),true);
  const sync=async(client,player)=>{
    client.context.received=await rooms.request('state',auth(player));
    client.run('session??={outbox:[]};receiveRoom(received,true)');
    client.flush();
  };
  const open=(client,i)=>client.run('reference();showCards('+i+',false)');
  const count=client=>client.$('catalog').querySelectorAll('tbody tr').length;
  await sync(a,host);await sync(b,guest);
  open(a,0);open(b,1);
  assert.equal(count(a),4);
  assert.equal(count(b),0);
  const tab=b.$('tab1');
  const observer=boot();
  await sync(observer,guest);
  observer.run('CelestialWorld.setView(true)');observer.flush();
  open(observer,1);
  await rooms.request('act',{...auth(host),revision:state.revision,action:{name:'move',args:[-1]}});
  observer.context.received=await rooms.request('state',auth(guest));
  observer.run('receiveRoom(received)');
  assert.equal(observer.run('pathHeading(-1)'),'Dark I');
  assert.equal(count(observer),0);
  observer.flush(1500);
  assert.equal(observer.run('pathHeading(-1)'),observer.run('pathName(at(-1))'));
  assert.equal(count(observer),1);
  await sync(a,host);await sync(b,guest);
  assert.equal(a.run('here()'),-1);
  assert.equal(count(a),5);
  assert.equal(count(b),1);
  assert.equal(b.$('tab1'),tab,'Leave the current tab in place');
  const resumed=boot(storage(),true);
  await sync(resumed,guest);
  for(const i of [0,1,2,3]){
    for(const who of [a,b,resumed])open(who,i);
    assert.equal(count(resumed),[5,1,0,1][i]);
    for(const other of [b,resumed])assert.equal(other.run('collectionTable('+i+')'),a.run('collectionTable('+i+')'));
  }
});

test('A guest can choose Skyward, a host can stay on Table, and switching keeps a pending offer intact',async t=>{
  // Keep Isolation out of the opening. A blocked gift cannot test the prompt.
  const rooms=createRooms({createMatch(names){
    const game=createMatch(names).view().game;
    game.spread=Array.from({length:12},(_,i)=>i);
    game.map={1:8,2:9,3:10,4:11,'-1':0,'-2':1,'-3':2,'-4':3};
    game.p.forEach((p,i)=>{p.h=[i]});
    game.slot={'-1':4,'-2':5,'-3':6,'-4':7,'-5':8};
    return createMatch(names,game);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  const auth=({code,token})=>({code,token});
  const a=boot(),b=boot();
  async function update(client,player) {
    client.context.received=await rooms.request('state',auth(player));
    client.run('session??={outbox:[]};receiveRoom(received,true)');
    client.flush();
  }
  await update(a,host);await update(b,guest);
  choose(b,'skyward');
  assert.equal(a.run('CelestialWorld.isSkyward()'),false);
  assert.ok(!b.$('startRoom'));
  await rooms.request('ready',{...auth(guest),ready:true});
  let state=await rooms.request('start',auth(host));
  await update(a,host);await update(b,guest);
  assert.ok(b.document.body.classList.contains('is-world'));
  assert.ok(!a.document.body.classList.contains('is-world'));
  assert.equal(b.run('mayPlay()'),false);
  b.$('hud-menu').click();
  assert.equal(b.document.querySelectorAll('.wayChoices [data-way]').length,6,'Online Journey menu has six choices');
  b.run('const menuPop=pop;let selectedTitle;pop=(title,html)=>{selectedTitle=title;menuPop(title,html)}');
  b.document.querySelector('.wayChoices [data-way="1"]').click();
  assert.equal(b.run('selectedTitle'),'How to play');
  b.run('closeDialog()');
  b.$('hud-menu').click();
  b.document.querySelector('.wayChoices [data-way="0"]').click();
  assert.ok(b.$('leaveRoom'),'Room opens from the first menu slot');
  b.run('closeDialog()');
  assert.equal(b.run('Object.keys(s.map).length'),0);
  assert.equal(b.run('CelestialScene.snapshot([]).nodes.filter(p=>p.watcher==="?").length'),5);
  async function act(name,...args){
    state=await rooms.request('act',{...auth(host),revision:state.revision,action:{name,args}});
    await update(a,host);await update(b,guest);
  }
  await act('reveal',1);
  assert.equal(b.document.querySelectorAll('.stage .dice .die').length,2);
  assert.equal(b.document.querySelector('.stage button.rollPair'),null,'A spectator sees the unrolled dice without a Roll control.');
  await act('give',1,state.match.game.p[0].h[0],false);
  assert.equal(state.match.prompt.to,1);
  const saved=b.run('JSON.stringify(online)');
  for(const view of ['table','skyward']){
    b.run('roomDetails()');choose(b,view);
    assert.equal(b.run('JSON.stringify(online)'),saved);
    assert.equal(b.run('m.open'),true);
    assert.match(b.run('stage(null,pathChoices())'),/Accept Guide/);
    b.run('closeDialog()');
    if(view==='skyward'){
      const accept=b.document.querySelector('.stage .controls .primary');
      accept.onclick=()=>assert.fail('Space must never accept a Guide');
      assert.equal(b.$('rollDice'),null);
      b.press(' ',{target:accept});
      assert.equal(b.run('JSON.stringify(online)'),saved);
    }
  }
  await rooms.request('act',{...auth(guest),revision:state.revision,action:{name:'respond',args:[true]}});
  await update(a,host);await update(b,guest);
  assert.equal(a.run('JSON.stringify(s)'),b.run('JSON.stringify(s)'));
  assert.equal(b.run('s.p[1].h.length'),2);
});

for(const lost of [false,true])test(lost
  ? 'The Martyr helps a Lost traveler and only their controller advances after landing'
  : 'The Martyr keeps both screens on the offering until consent, then cuts to the donor and follows the Guide',async t=>{
  const rooms=createRooms({createMatch(names){
    const game=createMatch(names).checkpoint().game;
    Object.assign(game,{phase:'after',dice:[5,2],rolled:true,slot:{'-1':3,'-3':4,'-4':8,'-5':0}});
    const hands=lost?[[],[5],[1,2],[6,7]]:[[2,7],[5],[1],[6]];
    game.p.forEach((p,i)=>{p.h=hands[i]});
    game.p[1].x=-3;
    game.seen[-3]=game.known[-3]=true;
    return createMatch(names,game);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  await rooms.request('ready',{...guest,ready:true});
  await rooms.request('start',host);
  const connect=async player=>{
    let view;
    const c=boot(storage(),false,undefined,{production:true,observeView:v=>view=v});
    c.context.sent=[];
    c.context.setTimeout=(fn,ms)=>{
      if(ms===720 || ms===140)c.context.advanceTurn=fn;
      return fn;
    };
    c.context.clearTimeout=fn=>{if(c.context.advanceTurn===fn)c.context.advanceTurn=null};
    c.context.received=await rooms.request('state',player);
    c.run('session={ready:true,offering:null,outbox:[]};requestRoom=(path,data)=>{sent.push(data);return new Promise(()=>{})};receiveRoom(received,true)');
    c.flush();
    return {...c,player,view:()=>view,action:id=>c.document.querySelector('[data-option="'+id+'"]')};
  };
  const caller=await connect(host),donor=await connect(guest);
  const choose=async (client,btn,name,args)=>{
    Element.trigger=client.run;
    btn.click();
    const sent=client.context.sent.shift();
    assert.deepEqual(structuredClone(sent.action),{name,args});
    await rooms.request('act',{...client.player,...sent});
    for(const c of [caller,donor]){
      c.context.received=await rooms.request('state',c.player);
      c.run('receiveRoom(received)');
      c.flush(16);
    }
  };
  const target=caller.run('CelestialScene.worldPoint(1)[0]');
  const request=async()=>{
    await choose(caller,caller.document.querySelector('[data-landing="1"]'),'move',[1]);
    for(const id of ['offer-2','offer-7'])assert.equal(!!caller.action(id),!lost);
    assert.ok(!donor.action('accept'));
    await choose(caller,caller.action('offer-5'),'offer',[1,5]);
    assert.ok(caller.action('withdraw') && !caller.action('accept'));
    assert.ok(donor.action('accept') && donor.action('decline') && !donor.action('withdraw'));
    for(const id of ['accept','decline'])assert.ok(donor.action(id).classList.contains('actionButton'));
    for(const c of [caller,donor]){
      for(let i=0;i<22;i++)c.flush(64);
      assert.ok(Math.abs(c.view().x-target)<.01,'camera stays on the destination');
      assert.ok(c.run('s.p[1].h[0]===5 && !s.seen[1] && s.phase==="offer"'));
    }
  };
  await request();
  await choose(caller,caller.action('withdraw'),'withdraw',[]);
  assert.ok(!donor.action('accept') && caller.run('s.phase==="after" && !s.martyrDeclined'));
  await request();
  const origin=donor.run('CelestialScene.seatAt(CelestialScene.snapshot([]),1)[0]');
  await choose(donor,donor.action('accept'),'respond',[true]);
  for(const c of [caller,donor]){
    assert.ok(c.run('s.p[1].h.length===0 && s.slot[1]===5 && here()===1'));
    assert.ok(Math.abs(c.view().x-origin)<.01,'camera cuts to donor before the pulse');
    const duration=c.run('CelestialScene.giftDuration(true,4)');
    c.flush(duration*.5-16);
    assert.ok(c.view().guideRoute && c.view().x>origin+.1 && c.view().x<target-.1,'travels with the Guide');
    c.flush(duration*.31);
    assert.ok(Math.abs(c.view().x-target)<.01,'arrives with the Guide');
  }
  assert.ok(!donor.context.advanceTurn);
  assert.deepEqual(Array.from(caller.run('turnChoices().map(c=>c.key)')),lost?[]:['swap']);
  assert.equal(caller.run('onlyEndTurnLeft()'),lost);
  assert.equal(donor.run('onlyEndTurnLeft()'),false);
  if(!lost){
    assert.ok(!caller.context.advanceTurn);
    assert.ok(caller.action('swap') && !caller.action('endTurn').hidden);
    return;
  }
  caller.context.advanceTurn();
  assert.equal(caller.context.sent.length,0,'the traveler is still moving');
  for(let i=0;i<55 && !caller.context.sent.length;i++){
    caller.flush(120);donor.flush(120);caller.context.advanceTurn();
  }
  assert.equal(caller.context.sent.length,1);
  const action=caller.context.sent[0];
  assert.deepEqual(structuredClone(action.action),{name:'nextTurn',args:[]});
  await rooms.request('act',{...host,...action});
  for(const c of [caller,donor]){
    c.context.received=await rooms.request('state',c.player);
    c.run('receiveRoom(received)');
    c.flush();
    assert.equal(c.run('s.a'),1);
    assert.equal(!!c.$('rollDice'),c===donor);
  }
});

test('A room Shepherd request holds the donor in view and commits only the chosen Guide',async t=>{
  const rooms=createRooms({createMatch(names){
    const game=createMatch(names).checkpoint().game;
    game.phase='before';
    game.p.forEach((p,i)=>{p.h=[[4],[0,2],[1],[]][i]});
    game.p[1].x=-4;
    game.slot={'-1':3,'-2':5,'-3':6,'-4':7,'-5':8};
    game.seen[-4]=game.known[-4]=true;
    return createMatch(names,game);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  await rooms.request('ready',{...guest,ready:true});
  await rooms.request('start',host);
  const connect=async player=>{
    let view;
    const c=boot(storage(),false,undefined,{production:true,observeView:v=>view=v});
    c.context.sent=[];
    c.context.received=await rooms.request('state',player);
    c.run('session={ready:true,offering:null,outbox:[]};requestRoom=(path,data)=>{sent.push(data);return new Promise(()=>{})};receiveRoom(received,true)');
    c.flush();
    return {...c,player,view:()=>view,settle:()=>{for(let i=0;i<26;i++)c.flush(64)}};
  };
  const caller=await connect(host),donor=await connect(guest);
  const update=async (sender,name,args)=>{
    const sent=sender.context.sent.shift();
    assert.deepEqual(structuredClone(sent.action),{name,args});
    await rooms.request('act',{...sender.player,...sent});
    for(const c of [caller,donor]){
      c.context.received=await rooms.request('state',c.player);
      c.run('receiveRoom(received)');
      c.flush(16);
    }
  };
  const position=(c,i)=>c.run('CelestialScene.seatAt(CelestialScene.snapshot([]),'+i+')[0]');
  const onSeat=(c,i)=>assert.ok(Math.abs(c.view().x-position(c,i))<.01);
  const open=()=>{
    Element.trigger=caller.run;
    caller.document.querySelector('[data-option="guide-4"]').click();
    caller.$('modal').querySelector('[data-reach="1"]').click();
    caller.settle();onSeat(caller,1);
    caller.$('shepherdActions').firstChild.click();
    caller.flush(64);onSeat(caller,1);
  };
  Element.trigger=donor.run;
  donor.$('pinGuide').click();donor.$('modal').querySelector('[data-way="2"]').click();
  donor.settle();
  const pinned=donor.view().x;
  assert.equal(donor.run('Skyward.cameraPin()'),1);
  const prompt=c=>{
    c.settle();onSeat(c,0);
    assert.ok(c.$('modal').open);
    assert.equal(c.$('shepherdChoice').dataset.seat,'0');
    assert.ok(c.$('modal').insertedMarkup.includes(c.run('who(0)')+' is asking you for a guide.'));
    const choices=c.$('shepherdActions').children;
    assert.deepEqual(choices.map(b=>b['aria-label']),['Accept','Decline']);
    assert.ok(choices.every(b=>b.classList.contains('actionButton')));
    assert.equal(c.context.sent.length,0);
  };
  donor.press('r');
  assert.ok(!donor.$('reactionMenu').hidden);
  open();
  await update(caller,'requestGuide',[1]);
  assert.ok(donor.$('reactionMenu').hidden);
  assert.ok(Math.abs(donor.view().x-pinned)>0 && Math.abs(donor.view().x-position(donor,0))>.1);
  caller.settle();onSeat(caller,1);
  assert.ok(!caller.$('modal').open);
  const resumed=await connect(guest);
  prompt(resumed);
  // Closing the prompt for the Room controls is not a refusal. Presence
  // packets must neither reopen it nor clear the underlying action buttons.
  resumed.run('closeDialog();receiveRoom(received)');
  assert.ok(!resumed.$('modal').open);
  resumed.document.querySelector('.stage .acceptRequest').click();
  assert.match(resumed.$('modal').insertedMarkup,/Which guide will you send/);
  assert.equal(resumed.context.sent.length,0);
  const accept=()=>{
    prompt(donor);
    assert.match(donor.run('stage(null,pathChoices())'),/>Accept<.*>Decline</s);
    assert.equal(donor.document.querySelectorAll('.stage .controls button').length,2);
    Element.trigger=donor.run;
    assert.ok(donor.press('Tab',{target:donor.$('modalHeading')}));
    assert.equal(donor.document.activeElement,donor.$('shepherdActions').firstChild);
    assert.ok(donor.press('f',{target:donor.document.activeElement}));
    assert.ok(donor.$('modal').open);
    assert.match(donor.$('modal').insertedMarkup,/Which guide will you send/);
    assert.deepEqual(donor.$('shepherdActions').children.map(b=>b['aria-label']),['Send the Seer','Send the Weaver']);
    assert.equal(donor.context.sent.length,0);
    donor.settle();onSeat(donor,0);
    assert.equal(donor.run('usedGuide(Guide.Shepherd)'),false);
    return donor.$('shepherdActions').firstChild;
  };
  const stale=accept();
  Element.trigger=caller.run;
  caller.document.querySelector('.stage button.withdraw').click();
  await update(caller,'withdraw',[]);
  assert.ok(!donor.$('modal').open);
  stale.click();
  assert.equal(donor.context.sent.length,0);
  donor.run('reference()');
  open();await update(caller,'requestGuide',[1]);
  assert.ok(donor.$('modal').classList.contains('reference'));
  donor.run('closeDialog()');donor.$('modal').handlers.close();
  prompt(donor);
  Element.trigger=donor.run;
  donor.$('shepherdActions').children[1].click();
  await update(donor,'respond',[false]);
  assert.ok(!donor.$('modal').open);
  donor.settle();
  assert.ok(Math.abs(donor.view().x-pinned)<.01);
  assert.equal(donor.run('usedGuide(Guide.Shepherd)'),false);
  donor.press('v');donor.settle();
  assert.ok(donor.view().cinema);
  open();await update(caller,'requestGuide',[1]);
  accept().click();
  donor.flush(64);onSeat(donor,0);
  await update(donor,'respond',[true,0]);
  // No interpolation from the distant requester on the donor's first frame.
  const first=donor.view().x;
  assert.ok(donor.view().guideRoute && Math.abs(first-position(donor,1))<.01);
  assert.ok(caller.view().guideRoute && Math.abs(caller.view().x-position(caller,1))<.01);
  donor.flush(64);
  assert.equal(donor.view().x,first);
  for(const c of [caller,donor]){
    assert.ok(c.run('usedGuide(Guide.Shepherd) && s.p[0].h.includes(0) && !s.p[1].h.includes(0)'));
    c.settle();c.settle();
    if(c===donor){
      assert.ok(c.view().cinema);
      assert.equal(c.run('Skyward.cameraPin()'),1);
      c.press('v');c.settle();
    }
    assert.ok(Math.abs(c.view().x-(c===donor?pinned:0))<.01);
  }
});

test('An online sender can withdraw from Skyward while the recipient retains both choices', async t=>{
  const rooms=createRooms({createMatch(names){
    const game=createMatch(names).view().game;
    game.phase='before';
    game.p.forEach((p,i)=>{p.h=[i]});
    game.slot={'-1':4,'-2':5,'-3':6,'-4':7,'-5':8};
    return createMatch(names,game);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  await rooms.request('ready',{...guest,ready:true});
  const start=await rooms.request('start',host);
  const pending=await rooms.request('act',{...host,revision:start.revision,action:{name:'give',args:[1,0,false]}});
  const {context,run,document,press}=boot(storage(),false,undefined,{production:true});
  context.received=pending;
  context.sent=[];
  run('session={ready:true,offering:null,outbox:[]};requestRoom=(path,data)=>{sent.push({path,data});return new Promise(()=>{})};receiveRoom(received,true)');
  assert.ok(run('CelestialWorld.isSkyward()'));
  const action=document.querySelector('.stage button.withdraw');
  assert.ok(action);
  assert.ok(press('Tab',{target:document.querySelector('.stage h2')}));
  assert.equal(document.activeElement,action);
  action.click();
  assert.deepEqual(structuredClone(context.sent),[{path:'act',data:{revision:pending.revision,action:{name:'withdraw',args:[]}}}]);
  const view=boot(storage(),false,undefined,{production:true});
  view.context.received=await rooms.request('state',guest);
  view.run('session={outbox:[]};receiveRoom(received,true)');
  assert.equal(view.document.querySelector('.stage button.withdraw'),null);
  assert.match(view.run('stage(null,pathChoices())'),/Accept Guide.*Decline/s);
});

test('An idle warning leaves the decision playable, extends from a dialog and requires confirmation before reassigning',async t=>{
  let time=0;
  const rooms=createRooms({now:()=>time});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  await rooms.request('ready',{...guest,ready:true});
  await rooms.request('start',host);
  const owner=boot(storage(),false,undefined,{production:true});
  const observer=boot(storage(),false,undefined,{production:true});
  async function update(c,player){
    c.context.received=await rooms.request('state',player);
    c.run('session??={outbox:[],ready:true};receiveRoom(received,true)');
  }
  for (const [c,player] of [[owner,host],[observer,guest]]) {
    c.context.send=(cmd,data)=>rooms.request(cmd,{...player,...data});
    c.run('requestRoom=send');
    await update(c,player);
  }
  const hostSocket=rooms.subscribe(host,()=>{},()=>{});
  const guestSocket=rooms.subscribe(guest,()=>{},()=>{});
  const advance=ms=>{for(let i=0;i<ms;i+=12000){time+=12000;hostSocket.heartbeat();guestSocket.heartbeat()}};
  advance(120000);
  await update(owner,host);await update(observer,guest);
  assert.ok(owner.document.querySelector('.picking button:enabled'));
  assert.equal(observer.document.querySelector('.decisionNotice button'),null);
  owner.run('roomDetails()');
  const extend=owner.$('modal').querySelector('.decisionNotice button');
  assert.equal(extend.textContent,'I’m here');
  await extend.onclick();
  await update(owner,host);
  assert.equal(owner.document.querySelector('.decisionNotice'),null);
  assert.ok(owner.$('modal').open);
  advance(180000);
  await update(observer,guest);
  const reassign=observer.document.querySelector('.decisionNotice button');
  assert.equal(reassign.textContent,'Reassign');
  reassign.click();
  assert.equal((await rooms.request('state',guest)).players.length,2);
  await observer.$('confirmRecovery').onclick();
  await update(observer,guest);
  assert.equal(observer.document.querySelector('.decisionNotice'),null);
  assert.ok(observer.run('mayPlay() && s.phase==="spread"'));
});

const travelerDesign={
  version:1,name:'Vega',hairStyle:'bun',accessory:null,
  cloak:Array(5).fill('#334477'),scarf:Array(4).fill('#DD6677'),
  hair:Array(5).fill('#552233'),skin:Array(4).fill('#FFCC99')
};
test('Skyward and the tutorial share the single invitation and Celestial reveal heading',()=>{
  const {run,$,document,flush}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true)');
  const prompt=document.querySelector('.starPrompt');
  assert.equal(prompt.children.length,1);
  assert.equal(prompt.querySelector('h2').textContent,'Touch a star in the sky to begin.');
  const stars=document.querySelectorAll('.spread .back');
  assert.equal(stars.length,12);
  for(const [i,star] of stars.entries()){
    assert.match(star.insertedMarkup,/<strong>Reveal star<\/strong>/);
    assert.equal(star['aria-label'],'Reveal Celestial '+(i+1));
  }
  run('play("reveal",s.spread.indexOf(Sky.Communion))');
  const announced=/^<div class="starPrelude">A star lights the sky\.<\/div><(?:h3|span) class="Neutral">Communion</;
  assert.match($('awakening').insertedMarkup,announced);
  assert.ok($('awakening').insertedMarkup.includes(run('esc(skyFlavor[s.sky])')));
  assert.ok(!$('awakening').insertedMarkup.includes(run('esc(skies[s.sky][1])')));
  run('startTutorial();lessonNext()');flush();
  assert.equal($('lessonCopy').insertedMarkup,'<h3 class="starInvitation">Touch a star in the sky to begin.</h3>');
  assert.doesNotMatch($('lessonCopy').insertedMarkup,/Choose a Celestial/);
  run('play("reveal",5)');flush();
  assert.match($('lessonCopy').insertedMarkup,announced);
  assert.ok($('lessonCopy').insertedMarkup.includes(run('who(0)')+' goes first.'));
  run('previousLessonStep()');flush();
  assert.doesNotMatch($('lessonCopy').insertedMarkup,/A star lights the sky/);
});

test('The tutorial from the title matches equipped designs and falls back to the original four',()=>{
  for(const [styles,expected] of [
    [[],['Jade','Pearl','Iris','Ember']],
    [[travelerDesign,0,2,3],['Vega','Ember','Iris','Pearl']],
  ]){
    const local=storage();
    local.setItem('celestial-3d-travelers',JSON.stringify(styles));
    const {run,flush}=boot(local,true,undefined,{production:true});
    run('launchTutorial();lessonNext();play("reveal",5)');flush();
    assert.deepEqual(Array.from(run('s.p'),p=>p.name),expected);
    assert.equal(run('lesson.current.title'),expected[0]+' goes first');
    run('previousLessonStep();restartTutorial()');
    assert.deepEqual(Array.from(run('s.p'),p=>p.name),expected);
    run('exitTutorial()');
    assert.equal(local.getItem(run('saveKey')),null);
  }
});
function openTravelers({run,$,flush}){
  run('playLocal();CelestialWorld.setView(true)');flush();
  run('CelestialWorld.chooseStyle()');
  assert.ok($('outfitGallery'));
}
const savedDesigns=local=>JSON.parse(local.getItem('celestial-my-travelers')||'[]');
const ownedSeats=$=>$('outfitSeats').querySelectorAll('[data-seat]').map(b=>+b.dataset.seat);
const pickSeat=($,i)=>$('outfitSeats').querySelector('[data-seat="'+i+'"]').click();
function pasteTraveler($,design){
  if(!$('outfitText'))$('outfitImportJSON').click();
  $('outfitText').value=JSON.stringify(design);
  $('outfitPreviewText').click();
}
function nameTraveler($,name){
  $('outfitName').value=name;
  $('outfitName').oninput();
}
test('My travelers changes the selected title sprite, persists through tutorials and can restore an original',async()=>{
  const local=storage();
  const title=()=>boot(local,true,undefined,{production:true});
  const original=['Jade','Pearl','Iris','Ember'];
  const names=c=>Array.from(c.run('[0,1,2,3].map(CelestialWorld.styleName)'));
  const c=title(),{$,run}=c;
  assert.deepEqual(names(c),original);
  $('openLobby').click();
  $('travelersEntry').click();
  assert.deepEqual(ownedSeats($),[0,1,2,3]);
  pickSeat($,2);
  pasteTraveler($,travelerDesign);
  await $('outfitSave').onclick();
  const expected=['Jade','Pearl','Vega','Ember'];
  assert.deepEqual(names(c),expected);
  assert.deepEqual(savedDesigns(local),[travelerDesign]);
  run('closeDialog()');
  $('backEntry').click();
  const pen=$('haven').querySelector('canvas').getContext('2d'),paint=new Set();
  pen.fillRect=()=>paint.add(pen.fillStyle);
  $('haven').onResize();
  assert.ok(paint.has(travelerDesign.cloak[0]),'The title actually draws the newly equipped cloak');
  for(const game of [c,title()]){
    game.$('learnHome').click();game.flush();
    assert.deepEqual(Array.from(game.run('s.p'),p=>p.name),expected);
    game.$('returnGame').click();game.flush();
    assert.deepEqual(names(game),expected);
  }
  const again=title();
  again.$('openLobby').click();
  again.$('travelersEntry').click();
  pickSeat(again.$,2);
  again.$('outfitGallery').querySelector('[data-look="2"]').click();
  await again.$('outfitUse').onclick();
  assert.deepEqual(names(title()),original);
  assert.deepEqual(savedDesigns(local),[travelerDesign]);
  again.$('outfitList').querySelector('[data-outfit="0"]').click();
  await again.$('outfitUse').onclick();
  assert.deepEqual(names(title()),expected);
});
test('Play on this device uses edits made since page load without renaming a journey in progress',async()=>{
  const local=storage(),{$,run,flush}=boot(local,true);
  local.setItem('celestial-my-travelers',JSON.stringify([travelerDesign]));
  $('openLobby').click();
  $('travelersEntry').click();
  $('outfitList').querySelector('[data-outfit="0"]').click();
  await $('outfitUse').onclick();
  pickSeat($,1);
  $('outfitGallery').querySelector('[data-look="1"]').click();
  await $('outfitUse').onclick();
  run('closeDialog()');
  $('localPlay').click();flush();
  const expected=['Vega','Jade','Iris','Ember'];
  assert.deepEqual(Array.from(run('s.p'),p=>p.name),expected);
  run('play("reveal",0)');flush();
  assert.equal(run('s.revealed.length'),1);
  const position=run('JSON.stringify(s)');
  run('showHome()');
  $('openLobby').click();
  $('travelersEntry').click();
  $('outfitGallery').querySelector('[data-look="3"]').click();
  await $('outfitUse').onclick();
  run('closeDialog()');
  $('localPlay').click();flush();
  assert.equal(run('JSON.stringify(s)'),position);
});
test('Creating shares only the four equipped sprites, joining shares none, and room names belong to the players',async t=>{
  const rooms=createRooms(),sent=[];
  t.after(rooms.shutdown);
  const transport={request(path,data){
    sent.push([path,structuredClone(data)]);
    return rooms.request(path,data);
  }};
  const personal=storage(),guestStorage=storage();
  const legacy={...travelerDesign,name:'Old Moonbeam'};
  const original=[1,travelerDesign,0,legacy];
  const lineup=[1,travelerDesign,0,{...legacy,name:'Old Moon'}];
  const privateLook={...travelerDesign,name:'Private'};
  personal.setItem('celestial-3d-travelers',JSON.stringify(original));
  personal.setItem('celestial-my-travelers',JSON.stringify([privateLook,travelerDesign]));
  guestStorage.setItem('celestial-3d-travelers',JSON.stringify([privateLook]));
  const host=visitInvitation(transport,storage(),null,false,personal);
  host.$('openLobby').click();
  host.$('displayName').value='Ada';
  await host.$('createRoom').onclick();
  assert.deepEqual(sent,[['create',{name:'Ada',code:'',looks:lineup}]]);
  assert.deepEqual(structuredClone(host.run('online.looks')),lineup);
  assert.equal(host.$('seatName1').textContent,'Ada');
  const code=host.run('online.code');
  const guest=visitInvitation(transport,storage(),code,false,guestStorage);
  guest.$('displayName').value='Kai';
  await guest.$('joinRoom').onclick();
  assert.equal(sent[1][0],'join');
  assert.deepEqual(Object.keys(sent[1][1]).sort(),['code','joinRetry','name']);
  assert.deepEqual(structuredClone(guest.run('online.looks')),lineup);
  assert.equal(guest.document.querySelector('[data-lobbyface="1"]')['aria-label'],'Vega');
  assert.equal(guest.$('seatName1').textContent,'Kai');
  await rooms.request('ready',{...guest.run('session.auth'),ready:true});
  const started=await rooms.request('start',host.run('session.auth'));
  assert.deepEqual(Array.from(started.match.game.p,p=>p.name),['Ada 1','Kai 1','Ada 2','Kai 2']);
  assert.deepEqual(structuredClone(started.looks),lineup);
  guest.run('clearRoom()');
  assert.equal(guest.run('CelestialWorld.styleName(0)'),'Private');
  assert.deepEqual(JSON.parse(personal.getItem('celestial-3d-travelers')),original);
});
test('The gallery and creator cycle through all ten spoiler-free animations',()=>{
  const client=boot(),{$}=client;
  openTravelers(client);
  assert.deepEqual(ownedSeats($),[0,1,2,3]);
  assert.equal($('outfitFile'),null);
  const labels=['At rest','Jump','Fall','Hard fall','Thank you!','Well played!',
    'Oh no!','That was close!','A little help?','I’m with you.'];
  function cycle(){
    // The fixture parses elements but not initial text. Move once before reading the label.
    for(const expected of [...labels.slice(1),labels[0]]){
      $('outfitNext').click();
      assert.equal($('outfitPose').textContent,expected);
    }
    for(const expected of [...labels].reverse()){
      $('outfitPrev').click();
      assert.equal($('outfitPose').textContent,expected);
    }
  }
  cycle();
  $('outfitCreate').click();
  cycle();
  $('outfitBack').click();
  assert.ok($('outfitGallery'));
  pasteTraveler($,travelerDesign);
  cycle();
});
test('A traveler can be designed visually, saved privately and reused after reloading',async()=>{
  const local=storage(),client=boot(local,true),{$,run}=client;
  openTravelers(client);
  $('outfitCreate').click();
  nameTraveler($,'Moonbeam');
  const styles=['windswept','bun','long','tousled','curls','ponytail','bob','braids'];
  const hair=()=>$('outfitHair').querySelectorAll('[data-hair]');
  assert.deepEqual(hair().map(b=>b.dataset.hair),styles);
  for(const style of styles){
    $('outfitHair').querySelector('[data-hair="'+style+'"]').click();
    assert.deepEqual(hair().filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.hair),[style]);
  }
  const tab=k=>$('modal').querySelector('[data-tab="'+k+'"]').click();
  const swatch=(key,index)=>{
    const options=$('outfitPanel').querySelectorAll('[data-palette="'+key+'"] [data-swatch]');
    assert.equal(options.length,8,key);
    options[index].click();
  };
  swatch('hair',2);
  swatch('skin',5);
  tab('outfit');
  swatch('cloak',4);
  swatch('scarf',1);
  tab('accessory');
  $('outfitPanel').querySelector('[data-ornament="2"]').click();
  swatch('accent',1);
  $('outfitPanel').querySelector('[data-anchor="temple"]').click();
  tab('hair');
  assert.equal($('outfitHairName').textContent,'Braids');
  $('outfitSave').click();
  assert.ok($('outfitGallery'));
  const [created]=savedDesigns(local);
  assert.equal(created.name,'Moonbeam');
  assert.equal(created.hairStyle,'braids');
  const {palettes,ornaments}=client.context.TravelerOptions;
  for (const [key,i] of Object.entries({hair:2,skin:5,cloak:4,scarf:1}))
    assert.deepEqual(created[key],Array.from(palettes[key][i].colors));
  assert.equal(created.accessory.anchor,'temple');
  assert.deepEqual(created.accessory.rows,Array.from(ornaments[2].rows));
  assert.deepEqual(created.accessory.colors,Array.from(palettes.accent[1].colors));
  assert.equal(typeof run('CelestialWorld.styleFor(0)'),'number','Save does not equip a traveler');
  pasteTraveler($,travelerDesign);
  $('outfitSave').click();
  await $('outfitUse').onclick();
  assert.equal(run('CelestialWorld.styleFor(0).name'),'Vega');
  const again=boot(local);
  openTravelers(again);
  pickSeat(again.$,2);
  const index=savedDesigns(local).findIndex(d=>d.name==='Moonbeam');
  again.$('outfitList').querySelector('[data-outfit="'+index+'"]').click();
  await again.$('outfitUse').onclick();
  assert.equal(again.run('CelestialWorld.styleFor(0).name'),'Vega');
  assert.deepEqual(JSON.parse(again.run('JSON.stringify(CelestialWorld.styleFor(2))')),created);
});
test('Original portraits keep the names and order from journey setup, independent of stored seats',()=>{
  const local=storage();
  const equipped=[0,2,3,1];
  local.setItem('celestial-3d-travelers',JSON.stringify(equipped));
  const client=boot(local),{$,run}=client;
  openTravelers(client);
  const tiles=$('outfitGallery').querySelectorAll('[data-look]');
  assert.deepEqual(tiles.map(b=>+b.dataset.look),[1,3,2,0]);
  assert.deepEqual(tiles.map(b=>{b.click();return $('outfitTitle').textContent}),['Jade','Pearl','Iris','Ember']);
  assert.deepEqual(equipped.map((_,i)=>run('CelestialWorld.styleFor('+i+')')),equipped);
  assert.deepEqual(JSON.parse(local.getItem('celestial-3d-travelers')),equipped);
});
test('Customizing an original allows shuffle, custom colors and hand-drawn accessories without changing the original',()=>{
  const local=storage(),client=boot(local),{$,run}=client;
  openTravelers(client);
  $('outfitGallery').querySelector('[data-look="2"]').click();
  $('outfitEdit').click();
  assert.equal($('outfitName').value,'Iris');
  assert.equal($('outfitHairName').textContent,'Long');
  nameTraveler($,'Luna');
  // Deterministically select the last hairstyle, palette entries and no ornament.
  run('Math.random=()=>.999');
  $('outfitRandom').click();
  assert.equal($('outfitHairName').textContent,'Braids');
  assert.equal($('outfitName').value,'Luna');
  const color=$('outfitPanel').querySelector('[data-palette="hair"] input');
  color.value='#3890cc';
  color.oninput();
  $('outfitTabs').querySelector('[data-tab="accessory"]').click();
  const panel=$('outfitPanel');
  panel.querySelector('[data-ornament="0"]').click();
  $('outfitDraw').click();
  assert.equal(panel.querySelectorAll('[data-pixel]').length,81);
  $('outfitClear').click();
  panel.querySelector('[data-ink="3"]').click();
  const cells=Array.from(panel.querySelectorAll('[data-pixel]'));
  assert.deepEqual(cells.filter(c=>c.tabIndex===0),[cells[0]]);
  const move={key:'ArrowRight',preventDefault(){this.blocked=true},stopPropagation(){this.stopped=true}};
  cells[0].onkeydown(move);
  assert.ok(move.blocked && move.stopped);
  assert.deepEqual(cells.filter(c=>c.tabIndex===0),[cells[1]]);
  assert.match(cells[40]['aria-label'],/Row 5, column 5, empty/);
  const grid=$('outfitPixels');
  grid.setPointerCapture=()=>{};
  grid.getBoundingClientRect=()=>({top:0,left:0,width:90,height:90});
  cells[0].onpointerdown({button:0,pointerId:7,preventDefault(){}});
  grid.onpointermove({pointerId:7,clientX:85,clientY:5});
  grid.onpointerup({pointerId:7});
  assert.ok(cells.slice(0,9).every(cell=>cell['aria-label'].endsWith('shade 3')));
  $('outfitClear').click();
  cells[40].click();
  assert.match(cells[40]['aria-label'],/Row 5, column 5, shade 3/);
  $('outfitFinish').click();
  assert.equal($('outfitOrnamentName').textContent,'Custom');
  $('outfitSave').click();
  const [design]=savedDesigns(local);
  assert.equal(design.name,'Luna');
  assert.equal(design.hairStyle,'braids');
  assert.deepEqual(design.hair,Array.from(client.context.TravelerOptions.tint('hair',color.value)));
  assert.equal(design.accessory.rows.join(''),'.'.repeat(40)+'3'+'.'.repeat(40));
  assert.equal(run('CelestialWorld.styleFor(0)'),1);
  $('outfitGallery').querySelector('[data-look="2"]').click();
  $('outfitEdit').click();
  assert.equal($('outfitName').value,'Iris');
  assert.equal($('outfitHairName').textContent,'Long');
});
test('A draft remembers drawings and unfinished names after Back or dismissal without saving or equipping',()=>{
  const local=storage(),client=boot(local,true),{$,run}=client;
  openTravelers(client);
  $('outfitCreate').click();
  $('outfitBack').click();
  assert.ok(!$('outfitResume'),'Browsing the default traveler does not create a draft');
  $('outfitCreate').click();
  nameTraveler($,'');
  $('outfitTabs').querySelector('[data-tab="accessory"]').click();
  $('outfitDraw').click();
  $('outfitClear').click();
  $('outfitPanel').querySelector('[data-ink="2"]').click();
  $('outfitPanel').querySelector('[data-pixel="36"]').click();
  $('outfitBack').click();
  assert.ok($('outfitResume'));
  $('outfitCreate').click();
  $('outfitCancelDiscard').click();
  $('outfitResume').click();
  assert.equal($('outfitName').value,'');
  nameTraveler($,'Moss');
  $('modal').querySelector('.x').click();
  run('CelestialWorld.chooseStyle()');
  assert.equal(run('CelestialWorld.styleFor(0)'),1);
  assert.deepEqual(savedDesigns(local),[]);
  const other=boot(local,true);
  openTravelers(other);
  assert.ok(!other.$('outfitResume'),'A draft stays in its own tab');
  $('outfitResume').click();
  assert.equal($('outfitName').value,'Moss');
  $('outfitSave').click();
  assert.equal(savedDesigns(local)[0].accessory.rows.join(''),'.'.repeat(36)+'2'+'.'.repeat(44));
  assert.ok(!$('outfitResume'));
  $('outfitEdit').click();
  nameTraveler($,'Mist');
  run('closeDialog()');
  run('CelestialWorld.chooseStyle()');
  $('outfitResume').click();
  $('outfitSave').click();
  assert.deepEqual(savedDesigns(local).map(d=>d.name),['Mist'],'Resuming an edit updates only the original slot');
  pasteTraveler($,travelerDesign);
  $('outfitBack').click();
  $('outfitDiscard').click();
  $('outfitConfirmDiscard').click();
  assert.ok(!$('outfitResume'));
  assert.equal(savedDesigns(local).length,1);
});
test('Replacement keeps the draft on cancellation, dismissal and a failed storage write',()=>{
  const local=storage(),client=boot(local,true),{$,run}=client;
  const saved=['Bee','Pear','Fern','Fox'].map(name=>({...travelerDesign,name}));
  local.setItem('celestial-my-travelers',JSON.stringify(saved));
  openTravelers(client);
  assert.match($('outfitCount').textContent,/4.*4.*replace/);
  $('outfitCreate').click();
  assert.match($('outfitStatus').textContent,/full/);
  nameTraveler($,'Ivy');
  $('outfitSave').click();
  const choose=()=>$('modal').querySelector('[data-replace="2"]').click();
  choose();
  $('outfitCancelReplace').click();
  $('outfitCancelReplace').click();
  assert.equal($('outfitName').value,'Ivy');
  $('outfitSave').click();
  choose();
  $('modal').querySelector('.x').click();
  assert.deepEqual(savedDesigns(local),saved);
  run('CelestialWorld.chooseStyle()');
  $('outfitResume').click();
  $('outfitSave').click();
  choose();
  const write=local.setItem;
  local.setItem=()=>{throw Error('Full')};
  $('outfitConfirmReplace').click();
  assert.equal($('outfitName').value,'Ivy');
  assert.match($('outfitStatus').textContent,/storage/);
  assert.deepEqual(savedDesigns(local),saved);
  local.setItem=write;
  $('outfitSave').click();
  choose();
  $('outfitConfirmReplace').click();
  assert.deepEqual(savedDesigns(local).map(d=>d.name),['Bee','Pear','Ivy','Fox']);
  assert.ok(!$('outfitResume'));
});
test('A stale edit cannot overwrite a different traveler saved in the same slot by another tab',()=>{
  const local=storage(),first=boot(local);
  openTravelers(first);
  pasteTraveler(first.$,travelerDesign);
  first.$('outfitSave').click();
  first.$('outfitEdit').click();
  nameTraveler(first.$,'Luna');
  const other=boot(local);
  openTravelers(other);
  other.$('outfitList').querySelector('[data-outfit="0"]').click();
  other.$('outfitEdit').click();
  nameTraveler(other.$,'Nova');
  other.$('outfitSave').click();
  first.$('outfitSave').click();
  assert.match(first.$('outfitStatus').textContent,/changed|another tab/i);
  assert.equal(first.$('outfitName').value,'Luna');
  assert.deepEqual(savedDesigns(local),[{...travelerDesign,name:'Nova'}]);
});
test('Editing updates one saved design. Replacement and deletion both require confirmation',()=>{
  const local=storage(),client=boot(local),{$}=client;
  openTravelers(client);
  const names=()=>savedDesigns(local).map(d=>d.name).sort();
  for(const name of ['Ash','Bay','Cy','Dee']){
    $('outfitCreate').click();
    nameTraveler($,name);
    $('outfitSave').click();
    assert.ok($('outfitGallery'));
  }
  const first=names();
  assert.deepEqual(first,['Ash','Bay','Cy','Dee']);
  $('outfitEdit').click();
  assert.equal($('outfitName').value,'Dee');
  nameTraveler($,'Dawn');
  $('outfitSave').click();
  assert.deepEqual(names(),['Ash','Bay','Cy','Dawn']);
  const before=savedDesigns(local);
  $('outfitCreate').click();
  nameTraveler($,'Ash');
  $('outfitSave').click();
  assert.ok($('outfitGallery'),'Saving an existing look selects it without creating a duplicate');
  assert.deepEqual(savedDesigns(local),before);
  $('outfitCreate').click();
  nameTraveler($,'Eve');
  $('outfitSave').click();
  assert.equal($('modal').querySelectorAll('[data-replace]').length,4);
  $('outfitCancelReplace').click();
  assert.deepEqual(savedDesigns(local),before);
  assert.equal($('outfitName').value,'Eve','Cancel preserves the draft');
  $('outfitSave').click();
  const index=before.findIndex(d=>d.name==='Bay');
  $('modal').querySelector('[data-replace="'+index+'"]').click();
  assert.deepEqual(savedDesigns(local),before);
  $('outfitConfirmReplace').click();
  assert.deepEqual(names(),['Ash','Cy','Dawn','Eve']);
  $('outfitDelete').click();
  assert.deepEqual(names(),['Ash','Cy','Dawn','Eve']);
  $('outfitCancelDelete').click();
  assert.deepEqual(names(),['Ash','Cy','Dawn','Eve']);
  $('outfitDelete').click();
  $('outfitConfirmDelete').click();
  assert.deepEqual(names(),['Ash','Cy','Dawn']);
  assert.equal($('outfitList').querySelectorAll('[data-outfit]').length,3);
  $('outfitCreate').click();
  nameTraveler($,'Fay');
  $('outfitSave').click();
  assert.deepEqual(names(),['Ash','Cy','Dawn','Fay']);
});
test('The eight-character limit applies to new and renamed travelers and preserves old saves',()=>{
  const local=storage(),legacy={...travelerDesign,name:'Old Moonbeam'};
  local.setItem('celestial-3d-travelers',JSON.stringify([legacy]));
  const client=boot(local),{$,run}=client;
  openTravelers(client);
  assert.equal(run('CelestialWorld.styleFor(0).name'),legacy.name);
  pasteTraveler($,{...travelerDesign,name:'NineChars'});
  assert.match($('outfitStatus').textContent,/1 to 8/);
  assert.ok($('outfitText'));
  assert.equal(run('CelestialWorld.styleFor(0).name'),legacy.name);
  pasteTraveler($,{...travelerDesign,name:'Moonbeam'});
  assert.equal($('outfitName').value,'Moonbeam');
  nameTraveler($,'Moonbeams');
  $('outfitSave').click();
  assert.match($('outfitStatus').textContent,/1 to 8/);
  nameTraveler($,' Luna ');
  $('outfitSave').click();
  assert.ok($('outfitGallery'));
  assert.equal(savedDesigns(local)[0].name,'Luna');
  assert.equal(run('CelestialWorld.styleFor(0).name'),legacy.name);
});
test('A storage failure leaves the design open for another save attempt',()=>{
  const local=storage(),client=boot(local),{$}=client;
  openTravelers(client);
  pasteTraveler($,travelerDesign);
  const write=local.setItem;
  local.setItem=()=>{throw Error('Storage full')};
  $('outfitSave').click();
  assert.match($('outfitStatus').textContent,/storage|space/i);
  assert.ok(!$('outfitSave').disabled && $('modal').open);
  assert.equal(savedDesigns(local).length,0);
  local.setItem=write;
  $('outfitSave').click();
  assert.deepEqual(savedDesigns(local),[travelerDesign]);
  assert.ok($('outfitList').querySelector('[data-outfit]'));
});
test('Local travelers and seat choices stay in one browser without a shared catalog',async()=>{
  const local=storage(),requests=[];
  const client=boot(local,false,async url=>{requests.push(url)}),{$,run}=client;
  openTravelers(client);
  const before=run('JSON.stringify(s)');
  assert.ok(!$('outfitShare') && !$('outfitNotice'));
  pickSeat($,1);
  pasteTraveler($,{...travelerDesign,name:'Vega '});
  $('outfitNext').click();
  assert.equal($('outfitPose').textContent,'Jump');
  $('outfitSave').click();
  assert.equal(typeof run('CelestialWorld.styleFor(1)'),'number');
  await $('outfitUse').onclick();
  assert.equal(run('CelestialWorld.styleFor(1).name'),'Vega');
  assert.equal(run('JSON.stringify(s)'),before);
  assert.equal(boot(local).run('CelestialWorld.styleFor(1).name'),'Vega');
  $('outfitGallery').querySelector('[data-look="1"]').click();
  assert.equal($('outfitUse').textContent,'Use for Vega');
  run('closeDialog(); setup()');
  assert.equal($('name1').value,'Vega');
  $('name0').value='Fern';
  $('localJourney').value='5/5';
  run('newJourney()');
  assert.equal(run('who(1)'),'Vega');
  $('opening').close();
  run('setup()');
  $('name1').value='Star';
  $('localJourney').value='5/5';
  run('newJourney()');
  const again=boot(local);
  again.run('playLocal(); setup()');
  assert.equal(again.$('name1').value,'Star','A manual override survives the next setup');
  assert.equal(again.$('name0').value,'Fern');
  const other=boot();
  openTravelers(other);
  assert.equal(typeof other.run('CelestialWorld.styleFor(1)'),'number');
  assert.ok(!other.$('outfitList').querySelector('[data-outfit]'));
  assert.deepEqual(requests,[]);
});
test('The optional import supports copying the prompt and pasting JSON without a file picker',async()=>{
  let copied='',selected='';
  const client=boot();
  const {$,context,run}=client;
  openTravelers(client);
  $('outfitImportJSON').click();
  assert.ok(!$('modal').querySelectorAll('input').some(input=>input.type==='file'));
  context.navigator={clipboard:{writeText:async text=>{copied=text}}};
  await $('outfitCopy').onclick();
  assert.match(copied,/only[^\n]{0,60}JSON|JSON[^\n]{0,60}only/i);
  assert.match(copied,/"name"\s*:\s*"Aster"/);
  assert.match(copied,/1–8 characters/);
  for(const style of ['curls','ponytail','bob','braids'])assert.ok(copied.includes('"'+style+'"'));
  context.navigator={};
  $('outfitText').select=function(){selected=this.value};
  await $('outfitCopy').onclick();
  assert.equal($('outfitText').readOnly,true);
  assert.equal(selected,copied);
  $('outfitCancel').click();
  assert.equal($('outfitText').readOnly,false);
  $('outfitText').value='invalid JSON';
  $('outfitPreviewText').click();
  assert.match($('outfitStatus').textContent,/JSON/i);
  const fence=String.fromCharCode(96).repeat(3);
  $('outfitText').value=fence+'json\n'+JSON.stringify(travelerDesign)+'\n'+fence;
  $('outfitPreviewText').click();
  $('outfitSave').click();
  await $('outfitUse').onclick();
  assert.equal(run('CelestialWorld.styleFor(0).name'),'Vega');
});
test('Invalid imported travelers are rejected before applying them',async()=>{
  const client=boot(),{$,run}=client;
  openTravelers(client);
  pasteTraveler($,{...travelerDesign,version:2});
  assert.match($('outfitStatus').textContent,/version/);
  assert.equal(typeof run('CelestialWorld.styleFor(0)'),'number');
  pasteTraveler($,travelerDesign);
  assert.equal($('outfitName').value,'Vega');
  $('outfitSave').click();
  await $('outfitUse').onclick();
  assert.equal(run('CelestialWorld.styleFor(0).name'),'Vega');
});
test('Guests equip only their seats and share a look through the lobby and in-game deltas',async t=>{
  const {roomUpdate}=require('../realtime');
  const rooms=createRooms(),sent=[],connections=[];
  t.after(()=>{for(const sub of connections)sub.detach();rooms.shutdown()});
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  // Use the real room subscription and delta encoder in place of the socket transport.
  async function connect({code,token},local=storage()){
    const client=boot(local),{context,run}=client;
    let latest=await rooms.request('state',{code,token});
    context.received=structuredClone(latest);
    context.socket={
      connected:true,timeout(){return this},disconnect(){sub.detach()},
      async emitWithAck(event,path,data){
        sent.push([event,path,structuredClone(data)]);
        return rooms.request(path,{...data,code,token},undefined,true);
      }
    };
    run('localTable=s;session={outbox:[],ready:true,socket};receiveRoom(received,true)');
    const sub=rooms.subscribe({code,token},next=>{
      context.received=structuredClone(roomUpdate(latest,next));
      latest=next;
      run('acceptUpdate(session,received)');
    },err=>assert.fail(err));
    connections.push(sub);
    return client;
  }
  const saved=storage(),privateLook={...travelerDesign,name:'Private'};
  saved.setItem('celestial-3d-travelers',JSON.stringify([privateLook]));
  const a=await connect(host),b=await connect(guest,saved);
  assert.equal(typeof b.run('CelestialWorld.styleFor(0)'),'number');
  choose(b,'skyward');
  b.$('lobbyLooks').click();
  assert.deepEqual(ownedSeats(b.$),[1,3]);
  pickSeat(b.$,3);
  pasteTraveler(b.$,travelerDesign);
  b.$('outfitSave').click();
  assert.deepEqual(savedDesigns(saved),[travelerDesign]);
  assert.deepEqual(sent,[],'Saving to this browser does not transmit a design');
  await b.$('outfitUse').onclick();
  assert.deepEqual(sent,[['room','appearance',{seat:3,look:travelerDesign}]]);
  for(const client of [a,b]){
    assert.equal(client.document.querySelector('[data-lobbyface="3"]')['aria-label'],'Vega');
    assert.equal(client.$('seatName3').textContent,'Kai');
    assert.equal(client.run('CelestialWorld.styleFor(3).name'),'Vega');
    assert.equal(client.run('online.revision'),0);
  }
  await rooms.request('ready',{code:guest.code,token:guest.token,ready:true});
  const state=await rooms.request('start',{code:host.code,token:host.token});
  for(const client of [a,b])assert.equal(client.run('who(3)'),'Kai 2');
  const before=a.run('JSON.stringify(s)');
  assert.equal(b.run('mayPlay()'),false);
  b.run('CelestialWorld.chooseStyle()');
  assert.deepEqual(ownedSeats(b.$),[1,3]);
  pickSeat(b.$,3);
  b.$('outfitList').querySelector('[data-outfit="0"]').click();
  b.$('outfitEdit').click();
  b.$('outfitHair').querySelector('[data-hair="curls"]').click();
  b.$('outfitSave').click();
  assert.equal(sent.length,1,'Editing a saved design stays private until equipped');
  assert.equal(a.run('CelestialWorld.styleFor(3).hairStyle'),'bun');
  await b.$('outfitUse').onclick();
  for(const client of [a,b]){
    assert.equal(client.run('CelestialWorld.styleFor(3).hairStyle'),'curls');
    assert.equal(client.run('online.revision'),state.revision);
    assert.equal(client.run('JSON.stringify(s)'),before);
  }
  await rooms.request('act',{code:host.code,token:host.token,revision:state.revision,
    action:{name:'reveal',args:[0]}});
  for(const client of [a,b]){
    assert.equal(client.run('online.looks[3].hairStyle'),'curls','A game delta retains unchanged looks');
    assert.equal(client.run('CelestialWorld.styleFor(3).hairStyle'),'curls');
  }
  b.run('clearRoom()');
  assert.equal(b.run('CelestialWorld.styleFor(0).name'),'Private');
  assert.equal(typeof b.run('CelestialWorld.styleFor(3)'),'number');
  const resumed=await connect(guest,saved);
  assert.equal(resumed.run('CelestialWorld.styleFor(3).hairStyle'),'curls');
  resumed.run('CelestialWorld.chooseStyle()');
  pickSeat(resumed.$,3);
  resumed.$('outfitGallery').querySelector('[data-look="2"]').click();
  assert.equal(a.run('CelestialWorld.styleFor(3).hairStyle'),'curls','Preview remains private');
  await resumed.$('outfitUse').onclick();
  assert.equal(a.run('CelestialWorld.styleFor(3)'),2,'Returning to a default outfit also updates the other player');
});
test('In a full lobby a guest edits only the traveler assigned to them',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const join=name=>rooms.request('join',{code:host.code,name});
  await join('Noa');
  await join('Rio');
  const {code,token}=await join('Kai');
  const {run,$,context}=boot();
  const sent=[];
  context.received=await rooms.request('state',{code,token});
  context.socket={
    connected:true,timeout(){return this},
    async emitWithAck(event,path,data){
      sent.push([event,path,structuredClone(data)]);
      context.received=await rooms.request(path,{...data,code,token});
      run('acceptUpdate(session,received)');
      return {version:context.received.version};
    }
  };
  run('session={outbox:[],ready:true,socket};receiveRoom(received,true)');
  $('lobbyLooks').click();
  assert.ok(!$('modal').querySelector('button[data-seat]'),'No seat picker is needed for one traveler');
  $('outfitGallery').querySelector('[data-look="1"]').click();
  assert.deepEqual(sent,[]);
  await $('outfitUse').onclick();
  assert.deepEqual(sent,[['room','appearance',{seat:3,look:1}]]);
  const state=await rooms.request('state',{code,token:host.token});
  assert.deepEqual(state.looks,[null,null,null,1]);
});
test('An open traveler preview stays private when a new player takes over its selected seat',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const {code,token}=await rooms.request('create',{name:'Ada'});
  const {run,$,context}=boot();
  context.received=await rooms.request('state',{code,token});
  run('session={outbox:[],ready:true,socket:{connected:false}};receiveRoom(received,true)');
  $('lobbyLooks').click();
  pickSeat($,3);
  pasteTraveler($,{...travelerDesign,hairStyle:'ponytail'});
  await rooms.request('join',{name:'Kai',code});
  context.received=await rooms.request('state',{code,token});
  run('acceptUpdate(session,received)');
  assert.equal($('outfitHairName').textContent,'Ponytail');
  $('outfitSave').click();
  assert.deepEqual(ownedSeats($),[0,2]);
  assert.ok($('outfitUse').disabled,'Reassignment must never silently target a different traveler');
  pickSeat($,2);
  $('outfitList').querySelector('[data-outfit="0"]').click();
  assert.ok(!$('outfitUse').disabled);
  await $('outfitUse').onclick();
  assert.match($('outfitStatus').textContent,/connect|offline/i);
  assert.ok($('modal').open);
  assert.equal(run('online.looks.every(look=>look===null)'),true);
  assert.equal(typeof run('CelestialWorld.styleFor(3)'),'number');
});

test('Travelers dock without losing desktop layout or position when a screen gets smaller',()=>{
  const client=boot();
  const {context,$,run,resize,flush}=client;
  run('playLocal();setup()');
  choose(client,'skyward');
  run('closeDialog()');
  run('preset(45)');flush();
  const before=run('JSON.stringify(s)'),panel=$('company'),toggle=$('partyLayout'),grip=$('moveParty');
  const pref=()=>context.sessionStorage.getItem('skyward-party-layout');
  const position=()=>context.sessionStorage.getItem('skyward-party-position');
  toggle.click();
  grip.handlers.keydown({key:'ArrowLeft',preventDefault(){}});
  const saved=position();
  assert.ok(saved);
  function check(w,h,layout,next,drag){
    resize(w,h);
    assert.equal(panel.dataset.layout,layout);
    assert.equal(toggle.hidden,!next);
    if(next)assert.ok(toggle['aria-label'].endsWith('Switch to '+next));
    assert.equal(grip.disabled,!drag);
    assert.equal(panel.classList.contains('floating'),drag);
    assert.equal(pref(),'row');
    assert.equal(position(),saved);
    assert.equal(run('JSON.stringify(s)'),before);
  }
  const pointer={isPrimary:true,button:0,pointerId:1,clientX:400,clientY:310};
  grip.setPointerCapture=()=>{};
  grip.handlers.pointerdown(pointer);
  grip.handlers.pointermove({...pointer,clientX:485});
  assert.ok(panel.classList.contains('dragging'));
  check(667,375,'stack',null,false);
  assert.ok(!panel.classList.contains('dragging'));
  grip.handlers.pointerdown(pointer);
  grip.handlers.pointermove({...pointer,clientX:460});
  grip.handlers.pointerup(pointer);
  assert.ok(!panel.classList.contains('dragging'));
  grip.handlers.keydown({key:'Home',preventDefault(){}});
  grip.handlers.dblclick();
  check(740,360,'stack','grid',false);
  check(844,390,'row','grid',false);
  check(568,320,'stack',null,false);
  check(390,844,'row',null,false);
  check(480,320,'row',null,false);
  check(768,600,'stack',null,false);
  check(940,600,'row','grid',false);
  check(1024,768,'row','grid',false);
  check(1159,900,'row','grid',false);
  check(1440,679,'row','grid',false);
  check(1160,680,'row','grid',true);
  check(1440,900,'row','grid',true);
  toggle.click();
  resize(390,844);assert.equal(panel.dataset.layout,'row');
  resize(1440,900);assert.equal(panel.dataset.layout,'grid');
});


test('Journey menu keeps the introduction short and groups keyboard shortcuts by context',()=>{
  const client=boot(),{run,$,document}=client;
  run('playLocal();const show=pop;let page;pop=(title,html)=>{page={title,html};show(title,html)}');
  for(const view of ['table','skyward']){
    run('setup()');choose(client,view);
    run('closeDialog();rules()');
    const content=run('page.html');
    assert.match(content,view==='skyward'?/highlighted island/:/highlighted Path/);
    assert.match(content,/For any other pair, reveal a Celestial[.]<\/p>/);
    assert.doesNotMatch(content,/Communion|Reversal|Harmony|Duality|<details/);
    run('closeDialog()');
  }
  $('hud-menu').click();
  const choices=Array.from(run('page.html').matchAll(/data-way="(\d+)">([^<]+)/g),m=>m[2]);
  assert.equal(choices[1],'How to play');
  assert.ok(choices.includes('Atlas'));
  assert.ok(!choices.includes('Travelers'));
  assert.ok(!choices.includes('Resume')&&!choices.includes('Journey log'));
  assert.ok(!choices.includes('Camera controls'));
  const shortcuts=choices.indexOf('Keyboard shortcuts');
  assert.ok(shortcuts>=0);
  document.querySelector('[data-way="'+shortcuts+'"]').click();
  const sheet=run('page.html');
  assert.match(sheet,/Roll both dice/);
  assert.match(sheet,/Toggle the Atlas/);
  for(const key of ['Space','Esc','F','C','M','V','G','R','I','J','K','L','1–4','Enter'])assert.ok(sheet.includes('<kbd>'+key+'</kbd>'),key);
  assert.equal(document.activeElement,$('backToMenu'));
  assert.doesNotMatch(sheet,/<button/);
});

test('J, K and L toggle only their own atlas, sky or collection panel',()=>{
  const {run,$,press,flush}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true);preset(30)');flush();
  const before=run('JSON.stringify(s)'),modal=$('modal');
  for(const [key,panel] of [['j','.atlasSteps'],['k','#skyReadings'],['l','#catalog']]){
    const ignored=[{repeat:true},{shiftKey:true},{ctrlKey:true},{metaKey:true},{target:new Element('input')}];
    for(const extra of ignored)assert.ok(!press(key,extra) && !modal.open);
    assert.ok(press(key) && modal.open && modal.querySelector(panel));
    for(const other of ['j','k','l'])if(other!==key)assert.ok(!press(other) && modal.open && modal.querySelector(panel));
    for(const extra of ignored)assert.ok(!press(key,extra) && modal.open);
    assert.ok(press(key) && !modal.open);
  }
  $('routeTag').click();
  assert.ok(modal.querySelector('.atlasSteps') && press('j') && !modal.open);
  run('inspect(0)');
  for(const key of ['j','k','l'])assert.ok(!press(key) && modal.open);
  run('closeDialog()');
  assert.ok(press('v'));flush();
  for(const key of ['j','k','l'])assert.ok(!press(key) && !modal.open);
  assert.equal(run('JSON.stringify(s)'),before);
});

test('C opens Follow with camera and cinematic shots leave the regular camera pin alone',()=>{
  const {run,$,press,document,flush}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true);preset(45)');flush();
  const before=run('JSON.stringify([s,CelestialWorld.camera()])'),modal=$('modal');
  const face=i=>$('shotFaces').querySelector('button[data-follow="'+i+'"]');
  const followMenu=(selected,choice)=>{
    assert.ok(press('c') && modal.open);
    assert.equal(document.activeElement.dataset.way,String(selected));
    modal.querySelector('[data-way="'+choice+'"]').click();
    assert.ok(!modal.open);
  };
  for(const extra of [{repeat:true},{ctrlKey:true},{metaKey:true},{target:new Element('input')}]){
    assert.ok(!press('c',extra) && !modal.open);
  }
  $('routeTag').click();
  assert.ok(!press('c') && modal.querySelector('.atlasSteps'));
  run('closeDialog()');
  followMenu(0,2);
  assert.equal(run('Skyward.cameraPin()'),1);
  assert.ok(press('v'));flush();
  assert.ok(document.body.classList.contains('cleanSky'));
  for(const id of ['zoomIn3D','zoomOut3D','center3D'])assert.equal($(id),null);
  assert.equal($('shotFaces').querySelectorAll('button').length,run('s.p.length'));
  assert.equal(face(1)['aria-pressed'],'true');
  assert.equal($('shotNearby')['aria-pressed'],'true');
  $('shotClose').click();flush();
  assert.equal($('shotClose')['aria-pressed'],'true');
  assert.equal($('shotNearby')['aria-pressed'],'false');
  face(3).click();flush();
  assert.equal(face(3)['aria-pressed'],'true');
  assert.equal(face(1)['aria-pressed'],'false');
  assert.equal($('shotClose')['aria-pressed'],'true');
  face(3).click();
  followMenu(0,3);
  assert.equal(face(2)['aria-pressed'],'true');
  $('shotNearby').click();
  assert.equal($('shotNearby')['aria-pressed'],'true');
  $('exitLens').click();flush();
  assert.ok(!document.body.classList.contains('cleanSky'));
  assert.equal(run('Skyward.cameraPin()'),1);
  assert.equal(run('JSON.stringify([s,CelestialWorld.camera()])'),before);
});

test('Selecting a revealed star shows only that Celestial and retains its Quiet action',()=>{
  const {document,run,$}=boot();
  run('playLocal();CelestialWorld.setView(true);preset(39)');
  document.querySelectorAll('.spread button')[run('s.spread.indexOf(Sky.Harmony)')].click();
  const dialog=$('modal');
  assert.ok(dialog.open && dialog.insertedMarkup.includes(run('skies[Sky.Harmony][1]')));
  assert.doesNotMatch(dialog.insertedMarkup,/Revealed ·|Isolation|Communion/);
  assert.match(dialog.insertedMarkup,/Quiet Harmony/);
  dialog.querySelector('button.choice').click();
  assert.ok(run('!s.revealed.includes(Sky.Harmony) && s.revealed.length===2'));
});

test('Celestials is a live read-only list, supports keyboard scrolling and hides quieted cards',()=>{
  const {run,$,press,document,flush}=boot();
  run('playLocal();CelestialWorld.setView(true);preset(42);s.revealed=[...s.spread];render()');flush();
  run('const show=pop;let page;pop=(title,html)=>{page={title,html};show(title,html)}');
  $('hud-menu').click();
  const choice=run('page.html').match(/data-way="(\d+)">Celestials/);
  const button=$('modal').querySelector('[data-way="'+choice[1]+'"]');
  assert.ok(press('f',{target:button}));
  const panel=$('skyReadings'),close=$('modal').querySelector('.x');
  assert.equal(run('page.title'),'Celestials');
  assert.equal(document.activeElement,close);
  assert.equal(panel.querySelectorAll('button').length,0);
  assert.equal(panel.querySelectorAll('dt').length,12);
  assert.equal(panel.querySelectorAll('dd').length,12);
  for(const [name,effect] of run('skies')){
    assert.ok(run('page.html').includes(name) && run('page.html').includes(effect));
  }
  let scroll=0;
  $('modal').clientHeight=500;
  $('modal').scrollBy=(_,y)=>{scroll+=y};
  assert.ok(press('s',{target:close}));assert.ok(scroll>0);
  assert.ok(press('ArrowUp',{target:close}));assert.equal(scroll,0);
  run('resetSpread(Sky.Harmony);render()');flush();
  assert.equal(panel.querySelectorAll('dd').length,1);
  assert.equal(document.activeElement,close);
  assert.ok(press('F',{target:close}));assert.ok(!$('modal').open);
  $('hud-view').click();
  assert.ok(document.body.classList.contains('cleanSky'));
  assert.equal($('looks3D'),null);
});

test('WASD follows the Journey grid, F selects once and returning restores the focused choice',()=>{
  const client=boot(),{run,$,press,document,flush}=client;
  run('playLocal();setup()');choose(client,'skyward');
  run('closeDialog()');flush();
  const snapshot=()=>run('JSON.stringify([s,CelestialWorld.camera()])'),before=snapshot();
  const key=(key,extra)=>press(key,{target:document.activeElement,...extra});
  const position=()=>+document.activeElement.dataset.way;
  assert.ok(press('Escape'));
  assert.equal(position(),0);
  for(const [k,i] of [['s',2],['d',3],['w',1],['a',0],['ArrowRight',1],['S',3],['s',5],['a',4]]){
    assert.ok(key(k));assert.equal(position(),i);
  }
  assert.ok(!key('f',{repeat:true}));
  assert.ok(!key('f',{ctrlKey:true}));
  assert.ok(!key('w',{shiftKey:true}));
  assert.ok(!key('s',{target:new Element('input')}));
  assert.equal(position(),4);
  assert.ok(key('f'));assert.ok($('modal').querySelector('.shortcutSheet'));
  assert.equal(document.activeElement,$('backToMenu'));
  assert.ok(key('F'));assert.equal(position(),4);
  assert.ok(key('w'));assert.ok(key('w'));assert.equal(position(),0);
  assert.ok(key('f'));assert.ok($('modal').querySelector('.atlasSteps'));
  const place=+document.activeElement.dataset.place;
  assert.ok(key('s'));assert.equal(+document.activeElement.dataset.place,place+1);
  assert.ok(key('f'));assert.ok($('allPaths'));
  assert.equal(snapshot(),before);
  run('closeDialog()');$('pinGuide').click();
  assert.equal(position(),0);
  for(const [k,i] of [['w',4],['a',3],['s',0],['s',1],['d',2],['s',4],['w',2],['w',0]]){
    assert.ok(key(k));assert.equal(position(),i);
  }
});

test('Gameplay prompts wait for forward Tab before selecting a legal option in either view',()=>{
  for(const skyward of [true,false]){
    const {run,document,press,$,flush}=boot(storage(),true);
    run('playLocal();CelestialWorld.setView('+skyward+');fresh(defaults(4));render();focusDecision()');flush();
    const tab=(extra={})=>press('Tab',{target:document.activeElement,...extra});
    const check=(selector)=>{
      const first=document.querySelector(selector);
      assert.ok(first,selector);
      assert.notEqual(document.activeElement,first);
      assert.ok(!tab({shiftKey:true}));
      assert.ok(!tab({target:new Element('input')}));
      const state=run('JSON.stringify(s)');
      assert.ok(tab(),selector);
      assert.equal(document.activeElement,first);
      assert.ok(!tab(),'subsequent Tab belongs to the browser');
      assert.equal(run('JSON.stringify(s)'),state);
    };
    check('.picking .back:enabled');
    run('s.rolled=true;s.revealed=[s.spread[0]];s.sky=s.revealed[0];render();focusDecision()');
    check('.picking .back:enabled');
    assert.equal(document.activeElement,document.querySelector('.spread').children[1]);
    run('s.preview=[3,6];render();focusDecision()');
    check('.picking .preview:enabled');
    run('preset(42);focusDecision()');
    check(skyward?'#rollDice':'.stage .controls .primary');
    run('preset(43);focusDecision()');
    check(skyward?'.landingRow button':'.tile.reachable');
    run('preset(3)');
    if (skyward) assert.equal(run('pathReadingMarkup(1,"")'),'<p>A guide must be offered to step here.</p>');
    run('play("move",1);focusDecision()');
    check(skyward?'#quickActions button':'.stage .controls button');
    run('preset(1);play("move",routes()[0].x);focusDecision()');
    check(skyward?'#quickActions button':'.stage .controls button');
    run('setTravelPending(true)');
    assert.ok(!tab({target:document.body}));
    run('setTravelPending(false);preset(44);dieMenu(0)');
    assert.equal(document.activeElement,$('modalHeading'));
    $('modal').querySelector('button.choice').disabled=true;
    check('#modal button.choice:enabled');
    run('closeDialog();setup()');
    assert.ok(!tab({target:$('modalHeading')}),'Setup keeps its form navigation');
  }
});

test('Skyward tutorial rolls with either die and restores independent reroll targets',()=>{
  const {run,$,document,flush}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true);startTutorial();lessonNext()');flush();
  assert.equal($('rollDice'),null);
  run('play("reveal",5)');flush();
  const pair=$('rollDice');
  assert.ok(pair.matches('button.dice.rollPair.lessonTarget:enabled'));
  assert.ok($('lessonCopy').insertedMarkup.includes('Tap either die to roll both.'));
  pair.click();flush();
  assert.equal(run('s.dice.join()'),'2,5');
  assert.equal($('rollDice'),null);
  assert.equal(document.querySelectorAll('.stage button.die.lessonTarget:enabled').length,2);
});

test('Space respects a focused HUD control, rolls from the board and cannot interrupt a panel',()=>{
  const client=boot(),{run,$,document,press,flush}=client;
  run('playLocal();setup()');choose(client,'skyward');
  run('closeDialog();preset(42)');flush();
  const roll=$('rollDice'),hud=$('hud-menu');
  assert.ok(roll.matches('button.dice.rollPair'));
  assert.equal(roll['aria-label'],'Roll both dice');
  assert.equal(roll.querySelectorAll('.die').length,2);
  assert.equal(roll.querySelector('button'),null);
  assert.equal(roll['aria-keyshortcuts'],'Space');
  const before=run('JSON.stringify(s)');
  assert.ok(press(' ',{repeat:true,target:hud}),'holding Space suppresses native HUD activation');
  for(const extra of [{metaKey:true},{target:new Element('input')},{isComposing:true}]){
    assert.ok(!press(' ',extra));
  }
  hud.click();press(' ');run('closeDialog()');
  run('setTravelPending(true)');press(' ');run('setTravelPending(false)');
  roll.disabled=true;press(' ');roll.disabled=false;
  assert.equal(run('JSON.stringify(s)'),before);
  assert.ok(press(' ',{target:hud}),'Space does not open the focused menu');
  assert.equal(run('JSON.stringify(s)'),before);
  assert.ok(press(' ',{target:document.body}));flush();
  assert.ok(run('s.dice && s.phase!=="before"'));
  assert.ok(!$('modal').open);
  assert.equal($('rollDice'),null);
  const after=run('JSON.stringify(s)');
  press(' ',{target:document.querySelector('.stage .controls .primary')||hud});
  assert.equal(run('JSON.stringify(s)'),after);
});

test('First contact reveals a Path and its Guide in open Skyward readings without moving focus',()=>{
  for(const panel of ['atlas','reading','paths','guides','reduced','revisit']){
    const {run,$,flush,document}=boot(storage(),panel==='reduced');
    run('playLocal();CelestialWorld.setView(true);preset(1);delete s.seen[-2];delete s.known[-2];s.seen[-1]=true;render()');
    if(panel==='revisit')run('s.seen[-2]=s.known[-2]=true;render()');
    flush();
    const name=run('pathName(at(-2))'),guide='The Alchemist';
    run('play("move",-2)');
    assert.ok(run('here()===-2 && s.seen[-2] && s.known[-2]'));
    if(panel==='reduced'||panel==='revisit'){
      assert.equal(run('pathHeading(-2)'),name);
      assert.ok(run('pathReadingMarkup(-2,"")').includes(guide));
      continue;
    }
    assert.equal(run('pathHeading(-2)'),'Dark II');
    assert.equal(run('pathHeading(-1)'),run('pathName(at(-1))'));
    assert.equal($('placeName').textContent,'Dark II');
    assert.ok(!run('collectionTable(0)').includes(guide));
    assert.ok(!run('collectionTable(1)').includes(name));
    assert.equal(run('pathReadingMarkup(-2,"")'),'<p>This Path is revealed when a traveler lands here.</p>');
    run('inspectWatcher(-2)');
    assert.ok(!$('modal').open);
    let text,watch;
    if(panel==='atlas'){
      run('const original=pop;let first;pop=(title,html)=>{first=html;original(title,html)};Skyward.atlas()');
      assert.ok(run('first').includes('data-place="-2" aria-label="Unseen Dark destination 2" class="shade"><b>???</b></button>'));
      assert.ok(!run('first').includes(guide));
      watch=$('modal').querySelector('[data-place="-2"]');
    }else if(panel==='reading'){
      run('inspect(-2)');
      watch=$('modal').querySelector('.pathReading');
    }else{
      run('reference();showCards('+(panel==='guides'?0:1)+')');
      watch=$('catalog').querySelector('table');
    }
    const previous=document.activeElement;
    watch.insertAdjacentHTML=(_,html)=>{text=html};
    flush(50);
    assert.ok(!text);
    flush(1400);
    assert.equal(document.activeElement,previous);
    assert.equal($('placeName').textContent,name);
    assert.equal(run('pathHeading(-2)'),name);
    if(panel==='reading')assert.equal($('modalHeading').textContent,name);
    if(panel==='atlas'||panel==='paths')assert.ok(text.includes(name));
    if(panel!=='paths')assert.ok(text.includes(guide));
  }
});

test('Moments use the standard caption on either side of Origin',()=>{
  const {run,$,flush}=boot();
  run('playLocal();CelestialWorld.setView(true);preset(42)');
  for(const n of [-1,0,1]){
    run('arrive(me(),'+n+');render()');flush();
    assert.equal(run('here()'),n);
    for(const id of ['harmony','fall','guardianGet','midLight','precipice2','summit2']){
      run('Skyward.showMoment("'+id+'")');
      assert.ok($('awakening').querySelector('span.Neutral'),id);
      assert.ok(!$('awakening').classList.contains('pathTitle'),id);
    }
  }
});

test('A new midpoint keeps the score cue above the path name and waits for the discovery pause and touchdown',()=>{
  for(const reduced of [false,true])for(const side of [-1,1]){
    const {run,$,flush}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true)');
    run(`const moveToMiddle=stageMoment({from:${side*2},to:${side*3},other:0,dice:[5,2],
      guided:${side>0?'[1,2]':'[]'},discovery:true},defaults(4));render()`);
    flush();
    run('changeState(moveToMiddle,null,true)');
    const text=$('awakening');
    const cue=side<0?'The darkness thickens.':'The light gets warmer.';
    assert.equal(text.insertedMarkup,'<p>'+cue+'</p>');
    assert.ok(text.classList.contains('sing') && text.classList.contains('midpoint'));
    assert.equal(text.style.getPropertyValue('--words'),reduced?'0ms':'900ms');
    assert.equal(text.style.getPropertyValue('--duration'),reduced?'5100ms':'6000ms');
    if(!reduced){
      flush(150);
      assert.equal(text.querySelector('span'),null);
      assert.ok(run('CelestialWorld.arrivingAt(here())'));
      flush(560);
    }
    assert.deepEqual(text.children.map(el=>el.tagName),['P','SPAN']);
    assert.equal(text.children[1].style.getPropertyValue('--words'),reduced?'0ms':'190ms');
    assert.equal(text.children[1].className,side<0?'Dark':'Light');
    assert.equal(text.children[1].textContent,run('pathName(at(here()))'));
    run('render()');flush();
    assert.equal(text.querySelectorAll('span').length,1);
    run('undo()');flush();
    assert.ok(!text.classList.contains('sing') && !text.classList.contains('midpoint'));
  }
});

test('A long journey to a new midpoint uses the time in flight as the discovery pause',()=>{
  const {run,$,flush}=boot(storage());
  run('playLocal();CelestialWorld.setView(true)');
  run('const far=stageMoment({from:0,to:-3,other:1,dice:[2,6],empty:-2,discovery:true},defaults(4));render()');
  flush();
  run('changeState(far,null,true)');
  const text=$('awakening');
  assert.ok(text.classList.contains('midpoint'));
  const lead=parseFloat(text.style.getPropertyValue('--words'));
  assert.ok(lead>900);
  flush(900);
  assert.equal(text.querySelector('span'),null);
  flush(lead-900+1);
  assert.equal(text.querySelector('span').style.getPropertyValue('--words'),'0ms');
  assert.equal(parseFloat(text.style.getPropertyValue('--duration')),lead+5100);
});

test('First landing keeps one Summit heading across all three lines and respects reduced motion',()=>{
  for(const reduced of [false,true]){
    const {run,$,flush}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true);preset(42)');flush();
    const text=$('awakening');
    let markup;
    const insert=text.insertAdjacentHTML.bind(text);
    text.insertAdjacentHTML=(where,html)=>{markup=html;insert(where,html)};
    run('Skyward.firstLanding(here())');
    assert.ok(text.classList.contains('pathTitle'));
    assert.equal(text.classList.contains('phraseSequence'),!reduced);
    assert.equal(text.querySelectorAll('span.Light').length,1);
    assert.equal(text.querySelectorAll('p').length,reduced?1:3);
    assert.ok(markup.startsWith('<span class="Light">The Summit</span>'));
    assert.ok(markup.includes(run('landmarkFlavor.summit')));
    run('Skyward.showMoment("summit2")');
    assert.ok(text.classList.contains('sing'));
    assert.ok(!text.classList.contains('pathTitle') && !text.classList.contains('phraseSequence'));
  }
});

test('The Precipice keeps its heading and Beacon travel uses two untitled phrases with a still alternative',()=>{
  for (const reduced of [false,true]) {
    const {run,$,flush}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true);preset(24)');flush();
    const text=$('awakening');
    for(const id of ['precipice','beaconEscape']){
      run('Skyward.showMoment("'+id+'")');
      assert.equal(text.classList.contains('phraseSequence'),!reduced);
      assert.equal(text.classList.contains('pathTitle'),id==='precipice');
      assert.equal(text.querySelectorAll('p').length,reduced?1:2);
      if(reduced)assert.ok(text.insertedMarkup.includes('<br>'));
    }
    run('Skyward.showMoment("escape2")');
    assert.ok(!text.classList.contains('phraseSequence'));
    assert.ok(text.insertedMarkup.includes('Fortune favors you, but for how long...'));
  }
});

test('Tutorial omits both thresholds from the board, atlas, camera shortcuts and keyboard paging',()=>{
  const {run,$,flush,press}=boot(storage(),true,undefined,{production:true});
  $('learnHome').click();
  run('lessonNext();play("reveal",5)');flush();
  assert.ok($('routeLens').hidden);
  assert.ok(!press('c') && !$('modal').open);
  const places=[-4,-3,-2,-1,0,1,2,3,4],modal=$('modal');
  assert.deepEqual($('table').querySelectorAll('.board .tile').map(b=>+b.dataset.x),places);
  for(const step of [-1,1]){
    $('routeTag').click();
    assert.deepEqual(modal.querySelectorAll('[data-place]').map(b=>+b.dataset.place),places);
    modal.querySelector('[data-place="'+4*step+'"]').click();
    assert.ok(modal.querySelector('[data-step="'+step+'"]').disabled);
    modal.onkeydown({key:step<0?'ArrowLeft':'ArrowRight',preventDefault(){}});
    assert.equal($('modalHeading').dataset.reading,String(4*step));
    run('closeDialog();inspect('+5*step+')');
    assert.ok(!modal.open);
  }
  assert.equal(run('boardNums().length'),11);
});

test('Thresholds distinguish board retreats, Balance, escapes and final confirmations',()=>{
  const {run,document,flush}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  const stage=()=>run('stage(null,pathChoices())');
  const choose=n=>document.querySelector('[data-landing="'+n+'"]');
  const set=code=>{run(code+';render()');flush()};
  set('preset(56)');
  assert.match(stage(),/class="actionButton primary thresholdConfirm Dark"[^>]*>Confirm Dark</);
  set('preset(51)');
  assert.match(stage(),/data-outcome="Light">Escape</);
  assert.doesNotMatch(stage(),/Confirm Light|Escape ·|step/i);
  assert.ok(choose(-4) && choose(-1));
  assert.equal(run('pathChoices().map(r=>landingPreview(r).detail).join()'),'Escape,Escape');
  set('overrideSky(Sky.Harmony);keep([4,5])');
  assert.match(stage(),/data-outcome="Harmony">Balance \+ Harmony · Escape</);
  assert.match(stage(),/class="actionButton primary thresholdConfirm Harmony"[^>]*>Confirm Harmony</);
  assert.equal(run('pathChoices().length'),0);
  document.querySelector('.stage .controls .primary').click();flush();
  assert.ok(run('here()===-4 && s.phase==="done"'));
  set('preset(51);s.p[0].x=0');
  assert.match(stage(),/data-outcome="Light">Escape</);
  assert.match(stage(),/class="actionButton primary thresholdConfirm Light"[^>]*>Confirm Light</);
  set('preset(50)');
  assert.match(stage(),/class="actionButton primary thresholdConfirm Light"[^>]*>Confirm Light</);
  set('overrideSky(Sky.Harmony);keep([5,4])');
  assert.match(stage(),/data-outcome="Harmony">Balance \+ Harmony · Take the final step\.</);
  assert.match(stage(),/class="actionButton primary thresholdConfirm Harmony"[^>]*>Confirm Harmony</);
  set('overrideSky(-1);keep([5,4])');
  assert.match(stage(),/data-outcome="Balance">Balance · No steps</);
  assert.ok(choose(5));
  assert.equal(document.querySelector('.landingTip').textContent,'Select your island to stay');
  choose(5).click();flush();
  assert.ok(run('s.phase==="done" && here()===5 && !s.end'));
  for(const id of [50,49,48]){
    set('preset('+id+');keep([2,6])');
    const to=run('lightLimit()-1');
    assert.match(stage(),/data-outcome="Dark">Descend</);
    assert.doesNotMatch(stage(),/Confirm Dark|Fall|Undertow|Abyss/);
    assert.equal(run('pathChoices().map(r=>r.x).join()'),String(to));
    assert.equal(run('landingPreview(pathChoices()[0]).detail'),'Descend');
    assert.match(choose(to).textContent,/^Descend to Light/);
    run('Skyward.previewLanding('+to+',true)');
    assert.match(document.querySelector('#landingPreview').insertedMarkup,/ · Descend<\/b>/);
    choose(to).click();flush();
    assert.equal(run('here()'),to);
    assert.ok(run('!s.test && s.phase==="done" && !s.end'));
    assert.ok(document.querySelector('#endTurn'));
  }
  set('preset(50);keep([2,6])');
  run('online={you:"guest",seats:s.p.map(()=>"host"),players:[{id:"host",name:"Host"}],match:{game:s,decision:s.a}}');
  assert.equal(run('pathChoices().length'),0);
  assert.match(stage(),/data-outcome="Dark">Descend</);
  assert.doesNotMatch(stage(),/Confirm Dark/);
  run('online=null');
});

test('Skyward colors roll results and keeps Retrace available without a duplicate reminder',()=>{
  const {run}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  const stage=()=>run('stage(null,pathChoices())');
  run('preset(0)');
  assert.ok(run('pathChoices().some(r=>r.travel==="Retrace")'));
  assert.match(stage(),/data-outcome="Light">Stride · 1 step</);
  assert.doesNotMatch(stage(),/Retrace|↶/);
  run('preset(1)');
  assert.match(stage(),/data-outcome="Dark">Fall \+ Empty landing · 2 steps</);
  run('preset(30)');
  assert.match(stage(),/class="sub" data-outcome="Harmony">Balance \+ Harmony \+ Wanderer · up to 2 steps</);
  run('overrideSky(-1);keep([4,5])');
  assert.match(stage(),/class="sub" data-outcome="Balance">Balance · No steps</);
  assert.doesNotMatch(stage(),/>Stay here<|<h2[^>]*>Balance/);
  assert.equal(run('pathChoices().map(r=>r.x).join()'),'0');
  run('online={you:"guest",seats:s.p.map(()=>"host"),players:[{id:"host",name:"Host"}],match:{game:s,decision:s.a}}');
  assert.match(stage(),/class="sub" data-outcome="Balance">Balance · No steps</);
  assert.equal(run('pathChoices().length'),0);
  assert.match(stage(),/Waiting for Host/);
  run('online=null');
  run('preset(33)');
  assert.ok(run('pathChoices().some(r=>r.travel===pathName(Path.TempleOfReturn))'));
  assert.match(stage(),/Stride · 1 step</);
  assert.doesNotMatch(stage(),/↶|The Waystone/);
  run('preset(43)');
  assert.match(stage(),/Leap \+ Radiance \+ Wanderer \+ Dawn’s Passage · up to 5 steps</);
  run('online={you:"guest",seats:s.p.map(()=>"host"),players:[{id:"host",name:"Host"}],match:{game:s,decision:s.a}}');
  assert.equal(run('pathChoices().length'),0);
  assert.match(stage(),/Leap \+ Radiance \+ Wanderer \+ Dawn’s Passage · up to 5 steps</);
  run('online=null');
  run('preset(11);keep([2,6])');
  assert.match(stage(),/Hard Fall \+ Undertow \+ Cloud’s Edge · 4 steps</);
  assert.doesNotMatch(stage(),/required|Optional|class="hint"/);
  run('preset(31)');
  assert.match(stage(),/Hard Fall \+ Empty landing · 3 steps</);
  run('s.p[2].x=-2');
  assert.match(stage(),/Hard Fall · 2 steps</);
  run('preset(52)');
  assert.match(stage(),/Stride · 1 step</);
  assert.doesNotMatch(stage(),/Move or stay|Stargazer’s Point/);
  run('begin()');
  assert.match(stage(),/<div class="sub"><\/div>/);
  run('preset(33);begin()');
  assert.doesNotMatch(stage(),/Light lets you choose|Dark pulls you left/);
});

test('Skyward keeps Path names and effects in inspection and clears the space below Roll',()=>{
  const {run}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  const stage=()=>run('stage(null,pathChoices())');
  for(const i of [45,52,37]){
    run('preset('+i+');begin()');
    const name=run('pathName(path())'),effect=run('paths[path()][1]');
    assert.ok(stage().includes('<div class="sub"></div>'),name);
    assert.doesNotMatch(stage(),/class="hint"/);
    assert.ok(run('pathReadingMarkup(here(), "")').includes(effect),name);
  }
  run('CelestialWorld.setView(false)');
  assert.ok(stage().includes(run('paths[path()][1]')));
});

test('Skyward saves threshold text for landing while Table keeps both cards face up',()=>{
  const {run,$,flush}=boot();
  run('playLocal();CelestialWorld.setView(true)');
  run('const show=pop;let reading,headingText;pop=(title,html)=>{reading=html;headingText=title;show(title,html)}');
  const hidden=n=>{
    assert.match(run('reading'),n<0?/There’s something ominous about this place…/:/The mist clears when a traveler arrives/);
    assert.equal(run('headingText'),'???');
    assert.doesNotMatch(run('reading'),/Summit|Precipice|pathFlavor|Abyss Roll|Enlightenment Roll|catch you|<h3>|This space is empty/);
  };
  for(const [n,preset,name,flavor] of [[5,0,'The Summit','summit'],[-5,24,'The Precipice','precipice']]){
    run('preset('+preset+')');flush();
    const phrase=run('landmarkFlavor.'+flavor);
    run('CelestialWorld.setView(false);inspect('+n+')');
    assert.ok(run('reading').includes(phrase));
    run('closeDialog();CelestialWorld.setView(true)');
    const before=run('JSON.stringify(s)');
    const lens=$(n>0?'viewSummit':'viewPrecipice'),caption=$(flavor+'Name');
    assert.equal(caption.textContent,'???');
    assert.match(lens['aria-label'],n>0?/Light/i:/Dark/i);
    const landing=$('table').querySelector('[data-landing="'+n+'"]');
    assert.doesNotMatch([lens['aria-label'],lens.title,landing['aria-label'],landing.textContent,
      run('stage(null,pathChoices())')].join(' '),/Summit|Precipice/i);
    let hover='';
    $('landingPreview').insertAdjacentHTML=(_,text)=>{hover=text};
    run('CelestialWorld.highlight('+n+',true)');
    assert.match(hover,n<0?/There’s something ominous about this place…/:/Revealed when you land here/);
    assert.ok(hover.includes('???'));
    assert.doesNotMatch(hover,/Summit|Precipice|Abyss Roll|Enlightenment Roll|Hidden Guide/);
    $('routeTag').click();
    assert.ok(run('reading').includes('<b>???</b></button>'));
    assert.ok(!run('reading').includes(name));
    assert.ok(run('reading').includes('Unseen '+(n>0?'Light':'Dark')+' destination'));
    $('modal').querySelector('[data-place="'+n+'"]').click();
    hidden(n);
    assert.equal(run('JSON.stringify(s)'),before);
    assert.ok($('commitPath'),'the move is available through the mist');
    $('commitPath').click();
    if(n>0){
      assert.equal(run('s.phase'),'offer');
      assert.doesNotMatch(run('stage(null,pathChoices())'),/Summit/i);
      run('inspect(5)');hidden(n);
      run('closeDialog();play("offer",s.a,hand()[0])');
    }
    assert.equal(run('here()'),n);
    assert.equal(caption.textContent,'???','the traveler is still in flight');
    run('inspect('+n+')');hidden(n);
    run('closeDialog()');flush();flush();flush();
    assert.equal(caption.textContent,name.slice(4));
    assert.ok(lens['aria-label'].includes(name.slice(4)));
    run('inspect('+n+')');
    assert.equal(run('headingText'),name);
    assert.ok(run('reading').includes(phrase));
    assert.doesNotMatch(run('reading'),/Enlightenment Roll|Abyss Roll|Every Light Path needs/);
    if(run('slot('+n+')')){
      const watcher='The '+run('gname(s.slot['+n+'])');
      assert.ok(run('reading').includes('<p>'+watcher+' watches over this Path.</p><h3>'+watcher+'</h3>'));
      assert.ok(run('reading').includes(run('guides[s.slot['+n+']][2]')));
    }
    else assert.doesNotMatch(run('reading'),/Guide|watches here|empty/);
    $('allPaths').click();
    assert.ok(run('reading').includes('<b>'+name+'</b>'));
    run('closeDialog()');
  }
});

test('Path windows use a separate Guide heading, keep the empty status brief and hide unknown Guides',()=>{
  const {run}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(5)');
  const read=x=>run('pathReadingMarkup('+x+',"")');
  assert.equal(run('paths[Path.WeepingWillow][1]'),'While Lost, ignore the +1 to Dark and add +1 to Light.');
  run('s.map[-1]=Path.WeepingWillow;s.origin=-1;me().x=-1;me().h=[Guide.Seer,Guide.Weaver];s.revealed=[];s.phase="after";s.dice=[4,5]');
  assert.equal(run('pathStatus(-1)'),'');
  run('s.origin=0;me().x=0');
  run('s.map[-1]=Path.BeaconHill;s.known[-1]=true;s.seen[-1]=true;s.slot[-1]=Guide.Fool');
  const title=run('paths[at(-1)][1]');
  assert.ok(read(-1).includes(title+'</p><p>The Fool watches over this Path.</p><h3>The Fool</h3><p>Passive · '));
  run('s.known[-1]=false');
  assert.doesNotMatch(read(-1),/Fool|<h3>|hidden Guide/);
  run('delete s.slot[-1];s.known[-1]=true');
  assert.ok(read(-1).includes('<p>No Guide watches over this Path.</p>'));
  run('s.map[-1]=Path.Ledge');
  assert.ok(read(-1).includes('<p>No Guide watches over this Path.</p>'));
  run('s.seen[1]=true;delete s.slot[1]');
  assert.ok(read(1).includes('<p>No Guide watches over this Path.</p>'));
});

test('Architect keyboard preview shows the Path effect and preserves the pending swap',()=>{
  const {run,document,$}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(5);chooseArchitectPaths()');
  const landing=n=>document.querySelector('[data-landing="'+n+'"]');
  landing(-1).click();
  const lane=document.querySelector('.landingRow'),state=run('JSON.stringify(s)');
  assert.match(lane['aria-label'],/I to preview/);
  run('const openPath=pop;let reading;pop=(title,html)=>{reading=html;openPath(title,html)}');
  for(const n of [-1,-2]){
    lane.onkeydown({key:'i',target:landing(n),preventDefault(){}});
    assert.ok($('modal').open && run('reading').includes(run('paths[at('+n+')][1]')));
    assert.equal($('commitPath'),null);
    assert.equal($('modal').querySelector('.choice'),null);
    $('modal').querySelector('.x').click();
    assert.equal(run('architectPick.first'),-1);
    assert.equal(run('JSON.stringify(s)'),state);
  }
  landing(-2).click();
  assert.ok(run('usedGuide(Guide.Architect)'));
});

test('Space leaves offers and local catches untouched, even on a focused decision button',()=>{
  const {run,$,press,flush,document}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  for(const [id,x,phase] of [[3,1,'offer'],[4,-2,'catch']]){
    run('preset('+id+')');flush();
    const roll=run('JSON.stringify(s)');
    run('play("move",'+x+')');flush();
    assert.equal(run('s.phase'),phase);
    const back=$('backMove') || run(`document.querySelector('#quickActions [data-option="back"]')`);
    assert.ok(back);
    assert.equal(back['aria-keyshortcuts'],undefined);
    press(' ',{repeat:true});
    $('hud-menu').click();press(' ');run('closeDialog()');
    assert.ok(press(' ',{target:$('hud-menu')}));
    assert.equal(run('s.phase'),phase);
    assert.ok(press(' ',{target:back}));flush();
    assert.equal(run('s.phase'),phase);
    if(phase==='catch'){
      const choices=$('quickActions').querySelectorAll('.catchChoice');
      assert.equal(choices.length,2);
      assert.match(document.querySelector('.stage').insertedMarkup,/>Place Guardian<.*>Fall to Dark II<.*>Back</s);
      assert.equal($('quickActions').querySelectorAll('button').at(-1),back);
    }
    back.click();flush();
    assert.equal(run('JSON.stringify(s)'),roll);
    assert.equal($('backMove'),null);
  }
});

test('Space never ends a turn before or after a Guide pickup',()=>{
  const {run,$,press,flush}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  for(const take of [false,true]){
    run('preset(1);play("move",routes()[0].x)');
    flush();flush();flush();
    assert.equal(run('s.phase'),'discover');
    if(take)run('play("discover",s.a)');
    assert.equal(run('s.phase'),take?'done':'discover');
    assert.equal($('endTurn')['aria-keyshortcuts'],undefined);
    const before=run('JSON.stringify(s)');
    run('setTravelPending(true)');press(' ');run('setTravelPending(false)');
    press(' ',{repeat:true});
    press(' ',{target:new Element('input')});
    $('hud-menu').click();press(' ');run('closeDialog()');
    assert.equal(run('JSON.stringify(s)'),before);
    assert.ok(press(' '));flush();
    assert.equal(run('s.a'),0);
    $('endTurn').click();flush();
    assert.equal(run('s.a'),1);
    assert.equal(run('s.phase'),'before');
    assert.equal(run('slot(s.p[0].x)'),!take);
    assert.ok(press(' ',{repeat:true}));
    assert.equal(run('s.phase'),'before');
    assert.ok(press(' '));
    assert.notEqual(run('s.phase'),'before');
  }
});

test('Number keys switch travelers inside the Guide book, and G toggles only that book',()=>{
  const client=boot(),{run,document,$,flush,press}=client;
  run('playLocal();setup()');choose(client,'skyward');
  run('closeDialog();preset(45)');flush();
  const modal=$('modal'),before=run('JSON.stringify(s)');
  const traveler=() => +[...modal.querySelectorAll('[data-person]')].find(b=>b['aria-pressed']==='true').dataset.person;
  assert.ok(press('g'));assert.equal(traveler(),run('s.a'));
  for(const n of [2,4,1,3]){assert.ok(press(String(n)));assert.equal(traveler(),n-1)}
  assert.ok(!press('g',{repeat:true}));assert.ok(!press('2',{metaKey:true}));
  assert.equal(traveler(),2);assert.ok(modal.open);
  assert.ok(press('G'));assert.ok(!modal.open);
  assert.ok(press('4'));assert.equal(traveler(),3);
  assert.ok(press('g'));assert.ok(!modal.open);
  $('pinGuide').click();modal.querySelector('[data-way="2"]').click();
  assert.equal(run('Skyward.cameraPin()'),1);
  assert.ok(press('g'));assert.equal(traveler(),run('s.a'));
  assert.ok(press('3'));assert.equal(traveler(),2);
  assert.ok(press('g'));assert.ok(!modal.open);
  assert.equal(run('Skyward.cameraPin()'),1);
  $('routeTag').click();
  assert.ok(!press('1'));assert.ok(!press('g'));assert.ok(modal.open&&modal.querySelector('.atlasSteps'));
  assert.equal(run('JSON.stringify(s)'),before);
});

test('Reactions pair six gestures with speech and borrow traveler keys only while open in both views',()=>{
  const {run,$,flush,press}=boot();
  run('playLocal();preset(45)');flush();
  const menu=$('reactionMenu'),layer=$('reactionLayer');
  const snapshot=()=>run('JSON.stringify([s,historyStack])');
  const before=snapshot();
  const choices={thanks:'Thank you!',cheer:'Well played!',ohno:'Oh no!',phew:'That was close!',help:'A little help?',withyou:'I’m with you.'};
  for(const sky of [false,true]){
    if(sky){run('CelestialWorld.setView(true)');flush()}
    const button=$(sky?'hud-react':'tableReact');
    button.click();
    assert.equal(menu.hidden,false);
    assert.deepEqual(menu.querySelectorAll('[data-react]').map(b=>b.dataset.react),Object.keys(choices));
    for(const n of [4,2,3,1]){
      const b=menu.querySelector('[data-speaker="'+(n-1)+'"]');
      assert.equal(b['aria-keyshortcuts'],String(n));
      assert.equal(b.querySelector('kbd'),null);
      assert.ok(press(String(n)));
      assert.equal(b['aria-pressed'],'true');
      assert.equal($('reactionWho').textContent,run('who('+(n-1)+')'));
      assert.ok(!menu.hidden&&!$('modal').open);
    }
    const highlighted=()=>menu.querySelector('.selectedReaction')?.dataset.react;
    assert.equal(highlighted(),'thanks');
    for(const [key,kind] of [['s','phew'],['d','help'],['w','cheer'],['a','thanks'],['ArrowLeft','ohno'],['ArrowDown','withyou']]){
      assert.ok(press(key));
      assert.equal(highlighted(),kind);
      assert.equal(menu.querySelectorAll('.selectedReaction').length,1);
    }
    press('4');
    assert.ok(press('f',{repeat:true}));assert.ok(!menu.hidden);
    assert.ok(press('f'));flush(200);assert.ok(menu.hidden);
    assert.equal(layer.firstChild['aria-label'],run('who(3)')+' says '+choices.withyou);
    flush(2700);assert.equal(layer.children.length,0);
    assert.ok(press('r'));assert.ok(press('Escape'));assert.ok(menu.hidden);
    for(const [kind,text] of Object.entries(choices)){
      assert.ok(press('r'));assert.ok(!menu.hidden);
      assert.ok(press('3'));
      menu.querySelector('[data-react="'+kind+'"]').click();
      flush(300);
      assert.ok(menu.hidden);
      assert.equal(layer.children.length,1);
      assert.equal(layer.firstChild['aria-label'],run('who(2)')+' says '+text);
      assert.equal(run('CelestialReactions.pose(2).kind'),kind);
      flush(2700);
      assert.equal(layer.children.length,0);
      assert.equal(run('CelestialReactions.pose(2)'),null);
      assert.equal(snapshot(),before);
    }
  }
  press('3');assert.ok($('modal').classList.contains('guideBook'));
});

test('A guest can react off-turn only as their own travelers, using the full board numbers',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  const auth=({code,token})=>({code,token});
  await rooms.request('ready',{...auth(guest),ready:true});
  await rooms.request('start',auth(host));
  const {run,$,flush,context,press}=boot();
  context.received=await rooms.request('state',auth(guest));
  const sent=[];
  context.socket={connected:true,emit:(...args)=>sent.push(args)};
  run('session={outbox:[],ready:true,socket};receiveRoom(received,true)');flush();
  assert.equal(run('mayPlay()'),false);
  const before=run('JSON.stringify(online)');
  press('r');
  const menu=$('reactionMenu');
  assert.deepEqual(menu.querySelectorAll('[data-speaker]').map(b=>b['aria-keyshortcuts']),['2','4']);
  press('4');press('1');press('3');
  assert.equal($('reactionWho').textContent,run('who(3)'));
  menu.querySelector('[data-react="withyou"]').click();
  assert.deepEqual(sent,[['reaction',3,'withyou']]);
  assert.equal(run('JSON.stringify(online)'),before);
});

function reactionGate({run,$,press},blocked){
  const button=$(run('CelestialWorld.isSkyward()')?'hud-react':'tableReact');
  const menu=$('reactionMenu');
  assert.equal(button.disabled,blocked);
  assert.ok(menu.hidden);
  if(blocked)run('CelestialReactions.receive(1,"help")');
  assert.equal($('reactionLayer').children.length,0);
  assert.equal(run('CelestialReactions.pose(1)'),null);
  button.click();assert.equal(menu.hidden,blocked);
  if(!blocked)press('Escape');
  press('r');assert.equal(menu.hidden,blocked);
  if(!blocked)press('Escape');
}
test('A Skyward trip dismisses reactions and drops incoming gestures through the landing and recovery',()=>{
  const client=boot(),{run,$,press,flush}=client;
  run('playLocal();preset(47);CelestialWorld.setView(true)');flush();
  run('CelestialReactions.receive(1,"cheer")');
  assert.ok(run('CelestialReactions.pose(1)'));
  press('r');assert.ok(!$('reactionMenu').hidden);
  run('play("move",routes()[0].x)');
  reactionGate(client,true);
  const deadline=run('CelestialScene.hopMotion([0,0,0],0,here(),0,s.landingFall).end');
  flush(deadline-1);reactionGate(client,true);
  flush(700);flush(16);reactionGate(client,false);
});
test('Skyward suppresses reactions for both star flights, Shepherd and Architect, skipping reduced motion',()=>{
  for(const reduced of [false,true]){
    const client=boot(storage(),reduced),{run,flush}=client;
    run('playLocal();CelestialWorld.setView(true)');flush();
    const reveal='play("reveal",s.spread.findIndex(k=>!s.revealed.includes(k)))';
    for(const [preset,action,duration] of [
      [null,reveal,3120],[6,reveal,2200],
      [46,'play("stay");play("requestGuide",1,Guide.Weaver)',run('CelestialScene.giftDuration(true,6)')],
      [5,'play("swap",-2,-1)',1050]
    ]){
      if(preset!=null){run('preset('+preset+')');flush(3000);flush(16)}
      assert.equal(run('CelestialWorld.scriptedAnimation()'),false);
      run(action);
      reactionGate(client,!reduced);
      flush(duration-1);reactionGate(client,!reduced);
      flush(1);flush(16);reactionGate(client,false);
    }
  }
});

test('Skyward holds Guide choices through two and three hops and recovery without queuing early actions',()=>{
  const {run,flush,document,$}=boot();
  run('playLocal();CelestialWorld.setView(true)');
  const stage=document.querySelector('.stage');
  for(const preset of [1,47]){
    run('preset('+preset+')');flush();
    run('play("move",routes()[0].x)');
    const landing=run('JSON.stringify(s)');
    assert.equal(run('here()'),preset===1?-2:-3);
    assert.equal(run('s.phase'),'discover');
    assert.equal(stage.style.visibility,'hidden');
    assert.ok($('companions').inert);
    const deadline=run('CelestialScene.hopMotion([0,0,0],0,here(),0,s.landingFall).end');
    flush(480);
    assert.equal(stage.querySelectorAll('.turnDock .die.mdReady').length,2);
    document.querySelector('#quickActions [data-option="take"]').click();
    document.querySelector('#quickActions #endTurn').click();
    $('openGuides').click();
    assert.equal($('modal').open,false);
    assert.equal(run('JSON.stringify(s)'),landing);
    flush(deadline-481);
    run('play("discover",s.a)');
    assert.equal(run('JSON.stringify(s)'),landing);
    assert.equal(run('travelPending()'),true);
    flush(1);
    assert.equal(run('travelPending()'),false);
    assert.equal(stage.style.visibility,'');
    assert.equal($('companions').inert,false);
    assert.equal(run('JSON.stringify(s)'),landing);
    document.querySelector('#quickActions [data-option="take"]').click();
    assert.ok(run('s.phase==="done" && hand().includes(Guide.Alchemist)'));
    assert.equal(stage.querySelectorAll('.turnDock .die.mdReady').length,2);
  }
});

function radianceVisible({document,run},index=run('s.spread.indexOf(Sky.Radiance)')){
  return document.querySelectorAll('.spread button')[index].classList.contains('face');
}
test('Reduced motion settles Radiance immediately when the traveler lands',()=>{
  const client=boot(storage(),true),{run}=client;
  run('playLocal();CelestialWorld.setView(true);preset(43);play("move",3);play("offer",s.a,hand()[0])');
  assert.ok(run('here()===3 && !active(Sky.Radiance) && !travelPending()'));
  assert.ok(!radianceVisible(client));
  assert.equal(client.document.querySelector('.spentSky'),null);
});
test('Skyward keeps offers available before travel and cancels its wait on Undo or a view change',()=>{
  const client=boot(),{run,flush,document}=client;
  run('playLocal();CelestialWorld.setView(true);preset(43)');flush();
  run('play("move",3)');
  assert.ok(run('s.phase==="offer" && !travelPending()'));
  run('play("offer",s.a,hand()[0])');
  assert.ok(run('s.phase==="done" && travelPending()'));
  assert.ok(!run('active(Sky.Radiance)') && radianceVisible(client));
  const turn=run('s.turn');
  run('play("nextTurn")');
  assert.equal(run('s.turn'),turn);
  run('undo()');
  assert.ok(run('active(Sky.Radiance)') && radianceVisible(client));
  assert.ok(run('s.phase==="offer" && !travelPending()'));
  flush(700);flush(16);reactionGate(client,false);
  const trip=run('CelestialScene.hopMotion([0,0,0],here(),3,0)');
  // The cinematic arc uses the board's light field instead of DOM controls.
  run('const syncView=Skyward.sync; let arcBoard; Skyward.sync=(board,looks)=>syncView(arcBoard=board,looks)');
  const arcLit=()=>run('!!arcBoard.lights[s.spread.indexOf(Sky.Radiance)]');
  run('play("offer",s.a,hand()[0])');
  flush(trip.end-trip.pause-1);
  assert.ok(radianceVisible(client) && arcLit());
  assert.equal(document.querySelector('.spentSky'),null);
  flush(1);
  assert.ok(!radianceVisible(client) && !arcLit());
  assert.equal(document.querySelectorAll('.spentSky .lastLight').length,1);
  assert.ok(document.querySelectorAll('.spread button')[run('s.spread.indexOf(Sky.Radiance)')].classList.contains('spentStar'));
  flush(trip.pause);
  assert.equal(run('travelPending()'),false);
  // The traveler can act again while their offered Guide is still in flight.
  flush(run('CelestialProfile.data.giftTime')-trip.pause-1);
  reactionGate(client,true);
  flush(1);flush(16);reactionGate(client,false);
  run('preset(1);play("move",routes()[0].x)');
  assert.ok(run('travelPending()'));
  run('CelestialWorld.setView(false)');
  assert.equal(run('travelPending()'),false);
  assert.equal(document.querySelector('.stage').style.visibility,'');
});
test('Skyward keeps transfers above the neutral sky action and the turn controls',()=>{
  const {run,flush,document,press,$}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true);preset(45);keep([1,1]);render();focusDecision()');flush();
  const tray=()=>document.querySelectorAll('#quickActions button').map(b=>b.dataset.option);
  const transfers=()=>document.querySelectorAll('#quickActions .transferRow button').map(b=>b.dataset.option);
  assert.deepEqual(tray(),['give','take','swap','guide-4','borrow','clearSky']);
  assert.deepEqual(transfers(),['give','take','swap']);
  const clear=document.querySelector('#quickActions .clearSky.turnOption');
  assert.ok(clear && !clear.classList.contains('turnAction'));
  assert.equal(document.querySelector('.stage .controls .clearSky'),null);
  assert.ok(press('Tab',{target:document.activeElement}));
  assert.equal(document.activeElement,clear);
  clear.click();flush();
  assert.ok(run('s.phase==="done" && !s.revealed.length'));
  assert.deepEqual(tray(),['give','take','swap','guide-4','endTurn']);
  assert.deepEqual(transfers(),['give','take','swap']);
  assert.equal($('endTurn')['aria-keyshortcuts'],undefined);
  run('preset(1);play("move",routes()[0].x)');flush();
  assert.deepEqual(transfers(),['take','swap']);
  assert.equal(tray().at(-1),'endTurn');
  assert.equal($('endTurn').parentNode,$('quickActions'));
});
test('Keep watch spends movement at the Beacon without costing the Shepherd a gift',()=>{
  for(const sendFirst of [false,true]){
    const {run,flush,document}=boot(storage(),true);
    run('playLocal();CelestialWorld.setView(true);preset(32)');flush();
    const send=()=>run('play("give",1,Guide.Seer,true)');
    const watch=()=>document.querySelector('#quickActions [data-option="keepWatch"]');
    if(sendFirst)send();
    watch().click();flush();
    assert.ok(run('s.phase==="done" && s.keptWatch && here()===-1 && !routes().length'));
    assert.equal(watch(),null);
    if(!sendFirst)send();
    assert.ok(run('s.p[1].h.includes(Guide.Seer) && hand().includes(Guide.Shepherd)'));
    run('play("nextTurn");roll([5,2]);render()');flush();
    assert.ok(run('s.test && here()===-5'));
    assert.equal(run('pathChoices().map(r=>r.x).join()'),'-4,-1');
    run('preset(52)');flush();
    assert.equal(watch(),null);
    assert.ok(run('s.phase==="after" && !s.keptWatch && here()===2 && observing()'));
  }
});
test('A successful Abyss Roll offers an ordinary step or the lit hill and waits for landing',()=>{
  for(const reduced of [false,true]){
    const {run,flush,document}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true);preset(51)');flush();
    const landing=x=>document.querySelector('.landingRow [data-landing="'+x+'"]');
    assert.ok(landing(-4) && landing(-1));
    landing(-1).click();
    assert.ok(run('!s.test && here()===-1 && s.phase==="done"'));
    assert.equal(run('travelPending()'),!reduced);
    if(!reduced){
      flush(300);run('play("nextTurn")');
      assert.equal(run('s.a'),1);
      flush(4000);
    }
    assert.equal(run('travelPending()'),false);
    run('preset(51)');flush();
    landing(-4).click();
    assert.ok(run('here()===-4 && hand().length===2'));
  }
});
test('Table waits for the actual token flight, ignores stale completion and skips reduced motion',()=>{
  const client=boot(),{run,document,context}=client;
  run('playLocal()');
  let trip;
  const token=Element.prototype;
  token.cloneNode=()=>new Element('span');
  token.animate=function(){
    if(this.classList.contains('flight'))return trip={currentTime:0};
    return {};
  };
  try{
    run('preset(1);CelestialReactions.receive(1,"cheer")');
    client.press('r');
    run('play("move",routes()[0].x)');
    const first=trip;
    assert.ok(run('travelPending()'));
    reactionGate(client,true);
    run('undo()');reactionGate(client,false);
    run('play("move",routes()[0].x)');
    assert.notEqual(first,trip);
    first.onfinish();
    reactionGate(client,true);
    run('play("discover",s.a)');
    assert.ok(run('travelPending() && s.phase==="discover"'));
    trip.onfinish();
    assert.ok(run('!travelPending()'));
    reactionGate(client,false);
    document.querySelector('.stage .controls button').click();
    assert.ok(run('s.phase==="done"'));
    run('preset(43);play("move",3);play("offer",s.a,hand()[0])');
    assert.ok(!run('active(Sky.Radiance)') && radianceVisible(client));
    trip.currentTime=5*340-65;
    client.flush();
    assert.ok(!radianceVisible(client));
    trip.onfinish();
    context.matchMedia=()=>({matches:true});
    run('preset(1);play("move",routes()[0].x)');
    assert.ok(run('s.phase==="discover" && !travelPending()'));
    reactionGate(client,false);
  }finally{
    delete token.cloneNode;
    delete token.animate;
  }
});
test('Skyward keeps the roll on first discovery and can pass, undo, or swap from the usual actions',()=>{
  const {run,document,$}=boot(undefined,true);
  const action=key=>document.querySelector('#quickActions [data-option="'+key+'"]');
  const roll=()=>document.querySelectorAll('.turnDock .die.mdReady').length;
  run('playLocal();CelestialWorld.setView(true);preset(1);play("move",routes()[0].x)');
  const landing=run('JSON.stringify(s)');
  assert.equal(roll(),2);
  assert.ok(action('take') && action('swap'));
  document.querySelector('#quickActions #endTurn').click();
  assert.ok(run('s.a===1 && s.phase==="before" && s.slot[-2]===Guide.Alchemist && !s.dice'));
  assert.equal(roll(),2);
  run('undo()');
  assert.equal(run('JSON.stringify(s)'),landing);
  action('swap').click();
  assert.ok(!$('modal').open);
  assert.ok(run('s.phase==="done" && hand().includes(Guide.Alchemist) && s.slot[-2]===Guide.Shepherd'));
  assert.equal(roll(),2);
  run('preset(1);hand().push(s.p[2].h.pop());render();play("move",routes()[0].x)');
  assert.ok(!action('take') && action('swap'));
  action('swap').click();
  assert.equal($('modal').querySelectorAll('.choice').length,2);
  const leave=run('hand()[1]');
  $('watcherChoice').querySelectorAll('button')[1].click();
  assert.equal(run('s.slot[-2]'),leave);
  assert.ok(run('s.phase==="done" && hand()[0]===Guide.Shepherd && hand()[1]===Guide.Alchemist'));
});
test('Swap focuses the acting traveler only while choosing between two Guides',()=>{
  let view;
  const {run,document,$,flush,press}=boot(storage(),true,undefined,{observeView:v=>view=v});
  run('playLocal();CelestialWorld.setView(true);preset(0)');flush();
  const swap=()=>{document.querySelector('[data-option="swap"]').click();flush()};
  const snapshot=()=>run('JSON.stringify([s,CelestialWorld.camera()])');
  const before=snapshot(),scale=view.focal/view.distance;
  swap();
  assert.ok($('modal').open && $('watcherChoice'));
  assert.match($('modal').insertedMarkup,/Which guide will you leave\?/);
  assert.ok(view.focal/view.distance>scale);
  assert.equal(view.x,run('CelestialScene.seatAt(CelestialScene.snapshot([]),s.a)[0]'));
  run('closeDialog()');$('modal').handlers.close();flush();
  assert.equal(view.focal/view.distance,scale);
  assert.equal(snapshot(),before);
  swap();
  assert.ok(press('Tab',{target:$('modalHeading')}));
  assert.equal(document.activeElement.dataset.way,'0');
  assert.ok(press('d',{target:document.activeElement}));
  assert.equal(document.activeElement.dataset.way,'1');
  assert.ok(press('f',{target:document.activeElement}));
  assert.ok(!$('modal').open);
  assert.ok(run('hand()[0]===Guide.Alchemist && hand()[1]===Guide.Seer && s.slot[4]===Guide.Fool'));
});
test('A watching Shepherd previews only eligible travelers and can send either Guide without changing the pin',()=>{
  let view;
  const {run,document,$,flush,press}=boot(storage(),true,undefined,{observeView:v=>view=v});
  run('playLocal();CelestialWorld.setView(true);preset(61)');flush();
  $('pinGuide').click();$('modal').querySelector('[data-way="4"]').click();flush();
  const snapshot=()=>run('JSON.stringify([s,CelestialWorld.camera(),Skyward.cameraPin()])');
  const state=snapshot(),home=view.x;
  const open=()=>{document.querySelector('[data-option="borrow"]').click();flush()};
  const check=i=>{
    flush();
    assert.equal($('shepherdChoice').dataset.seat,String(i));
    assert.equal(view.x,run('CelestialScene.seatAt(CelestialScene.snapshot([]),'+i+')[0]'));
    assert.equal($('modal').querySelectorAll('[data-reach]').filter(b=>b['aria-pressed']==='true').length,1);
    assert.equal($('modal').querySelector('[data-reach="'+i+'"]')['aria-pressed'],'true');
    assert.equal(snapshot(),state);
    const name=run('who('+i+')');
    const held=Array.from(run('s.p['+i+'].h.map(gname)'));
    assert.ok($('shepherdTarget').insertedMarkup.includes(name));
    assert.equal($('shepherdHand').querySelectorAll('svg').length,held.length);
    if(!held.length)assert.equal($('shepherdHand').insertedMarkup,'Lost');
    for(const guide of held)assert.ok($('shepherdHand').insertedMarkup.includes('The '+guide));
    assert.deepEqual($('shepherdActions').children.map(b=>b['aria-label']),['Send the Seer to '+name,'Send the Weaver to '+name]);
    assert.ok($('shepherdActions').children.every(b=>b.classList.contains('actionButton')));
  };
  open();
  assert.equal($('modal').querySelectorAll('canvas[data-face]').length,3);
  check(1);
  for (const [key,to] of [['d',2],['ArrowRight',3],['D',1],['a',3],['ArrowLeft',2]]){
    assert.ok(press(key,{target:document.activeElement}));
    check(to);
  }
  $('modal').querySelector('[data-reach="1"]').click();
  check(1);
  run('closeDialog()');$('modal').handlers.close();flush();
  assert.equal(snapshot(),state);
  assert.equal(view.x,home);
  for(const g of [0,2]){
    if(g)run('preset(61)');
    open();
    assert.ok(press('d',{target:document.activeElement}));
    const confirm=$('shepherdActions').children[g?1:0];
    confirm.click();
    assert.ok(!$('modal').open);
    assert.ok(run('usedGuide(Guide.Shepherd) && s.slot[here()]===Guide.Shepherd && hand().length===1'));
    assert.ok(run('s.p[2].h.includes('+g+') && !hand().includes('+g+')'));
  }
});
test('Shepherd previews leave consent to the selected remote donor and skip ineligible seats',()=>{
  const {run,document,$,flush,press,context}=boot(storage(),true);
  run('playLocal();CelestialWorld.setView(true);preset(40);s.p[2].h.push(s.p[1].h.pop());render()');flush();
  const sent=[];
  context.play=(...args)=>sent.push(args);
  context.controls=i=>i===0;
  document.querySelector('[data-option="borrow"]').click();
  assert.deepEqual($('modal').querySelectorAll('[data-reach]').map(b=>b.dataset.reach),['1','2']);
  assert.ok(press('d'));
  assert.deepEqual(sent,[]);
  assert.equal($('shepherdActions').children.length,1);
  $('shepherdActions').firstChild.click();
  assert.deepEqual(sent,[['requestGuide',2]]);
  assert.ok(run('!usedGuide(Guide.Shepherd) && !hand().length'));
});
test('Leave Guide uses the same two-Guide camera and keyboard picker as Swap',()=>{
  let view;
  const {run,document,$,flush,press}=boot(storage(),true,undefined,{observeView:v=>view=v});
  run('playLocal();CelestialWorld.setView(true);preset(8)');flush();
  const open=()=>{document.querySelector('[data-option="leave"]').click();flush()};
  const state=()=>run('JSON.stringify([s,CelestialWorld.camera()])');
  const before=state(),scale=view.focal/view.distance;
  open();
  assert.match($('modal').insertedMarkup,/Which guide will you leave\?/);
  assert.equal($('watcherChoice').querySelectorAll('button').length,2);
  assert.ok(view.focal/view.distance>scale);
  assert.equal(view.x,run('CelestialScene.seatAt(CelestialScene.snapshot([]),s.a)[0]'));
  run('closeDialog()');$('modal').handlers.close();flush();
  assert.equal(view.focal/view.distance,scale);
  assert.equal(state(),before);
  open();
  assert.ok(press('Tab',{target:$('modalHeading')}));
  assert.ok(press('d',{target:document.activeElement}));
  assert.equal(document.activeElement.dataset.way,'1');
  assert.ok(press('f',{target:document.activeElement}));
  assert.ok(!$('modal').open);
  assert.ok(run('hand().length===1 && hand()[0]===Guide.Architect && s.slot[-1]===Guide.Fool'));
  run('preset(8);s.p[1].h.push(hand().pop());render()');flush();
  open();
  assert.match($('modal').insertedMarkup,/Leaving your last Guide makes you Lost/);
  assert.equal($('modal').querySelectorAll('button.choice').length,1);
  assert.ok(run('!slot(-1) && hand().length===1'));
});
test('A local Martyr uses the same confirmation and declining preserves both hands',()=>{
  const {run,document}=boot(undefined,true);
  const choose=key=>document.querySelector('#quickActions [data-option="'+key+'"]').click();
  run('playLocal();CelestialWorld.setView(true);preset(3)');
  const before=run('JSON.stringify([s.p.map(p=>p.h),s.dice,here()])');
  run('play("move",1)');
  choose('offer-5');
  assert.match(run('offeringPicker()'),/asks you to offer the Martyr/);
  choose('decline');
  assert.equal(run('s.phase'),'after');
  assert.equal(run('JSON.stringify([s.p.map(p=>p.h),s.dice,here()])'),before);
  run('preset(3);play("move",1)');
  choose('offer-5');
  choose('accept');
  assert.ok(run('s.slot[1]===Guide.Martyr && here()===1 && s.phase==="done"'));
});
test('Skyward focuses the offering picker and Back preserves the roll and hand',()=>{
  const {run,document}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(43)');
  const roll=run('JSON.stringify([s.dice,hand(),here()])');
  run('play("move",3)');
  for(const k of [4,7])assert.ok(document.querySelector('#quickActions [data-option="offer-'+k+'"]'));
  assert.ok(document.querySelector('.guideOffering'));
  assert.equal(document.querySelector('.stage .dice'),null);
  document.querySelector('#quickActions [data-option="back"]').click();
  assert.equal(run('s.phase'),'after');
  assert.equal(run('JSON.stringify([s.dice,hand(),here()])'),roll);
  run('play("move",3)');
  document.querySelector('#quickActions [data-option="offer-4"]').click();
  assert.ok(run('s.slot[3]===Guide.Shepherd && here()===3 && s.phase==="done"'));
});
test('The Skyward log is unavailable even after the ending and remains available at the Table',()=>{
  const {run,press,$}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(50)');
  assert.ok(press('j') && $('modal').querySelector('.atlasSteps'));
  run('closeDialog();historyView()');
  assert.ok(!$('modal').open);
  run('play("resolveTest")');
  assert.equal(run('s.phase'),'end');
  run('historyView()');
  assert.ok(!$('modal').open);
  const output=()=>run('band()+stage(null,pathChoices())');
  assert.doesNotMatch(output(),/Journey log/);
  run('CelestialWorld.setView(false)');
  assert.match(output(),/Journey log/);
});


test('Skyward uses short primary labels both on discovery and after taking a Guide',()=>{
  const {run}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(1);play("move",routes()[0].x)');
  const stage=()=>run('stage(null,pathChoices())');
  assert.match(stage(),/>End turn<\/button>/);
  run('play("discover",s.a)');
  assert.match(stage(),/>End turn<\/button>/);
  run('play("nextTurn")');
  assert.match(stage(),/aria-label="Roll both dice"/);
  assert.doesNotMatch(stage(),/>Roll<\/button>/);
  run('CelestialWorld.setView(false)');
  assert.match(stage(),/>Roll dice<\/button>/);
});

test('Skyward floats only matching faces, keeping winners and Balance still',()=>{
  const {run,document}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true)');
  const floating=()=>document.querySelectorAll('.stage .dice .die.mdFloat')
    .map(d=>d.classList.contains('dark')?'Dark':'Light').sort().join();
  const check=(moves,expected)=>{
    run(moves+';render()');
    assert.equal(floating(),expected,moves);
    assert.ok(!document.querySelector('.stage .dice span.gold'));
  };
  check('preset(1)','');
  check('overrideSky(Sky.Reversal)','');
  check('overrideSky(-1);keep([1,1])','Dark,Light');
  check('keep([4,4])','Dark,Light');
  check('keep([4,2])','');
  check('overrideSky(Sky.Oppression);roll([6,6,2])','');
  check('rerollOppression()','');
  check('preset(30)','');
  check('overrideSky(-1)','');
  check('settleTie();hand().pop()','');
  check('nextTurn()','');
  check('preset(3);move(1)','');
  check('cancelMove();keep([3,2])','');
  check('preset(1);keep([4,5]);play("move",routes()[0].x)','');
  check('play("discover",s.a)','');
  // Receiving the second Guide changes the total, but the fall already happened.
  assert.equal(run('result()'),'Balance');
  check('s=decodeSave(JSON.stringify(s))','');
  check('play("nextTurn")','');
  check('preset(43);play("move",-3)','');
  check('preset(6);play("settleTie")','Dark,Light');
});

test('Export copies only the selected traveler and preserves accessories on import in another browser',async()=>{
  const local=storage(),client=boot(local),{$,context}=client;
  openTravelers(client);
  $('outfitExportJSON').click();
  assert.equal(JSON.parse($('outfitText').value).name,'Jade');
  assert.deepEqual(savedDesigns(local),[]);
  $('outfitBack').click();
  const design={...travelerDesign,accessory:{anchor:'crown',colors:['#174C52','#348597','#83BCB1','#F2F3D6'],
    rows:['.........','....1....','...132...','..13421..','.1234321.','..12341..','...121...','....1....','.........']}};
  pasteTraveler($,design);
  $('outfitSave').click();
  $('outfitExportJSON').click();
  let copied='';
  context.navigator={clipboard:{writeText:async text=>{copied=text}}};
  await $('outfitCopy').onclick();
  assert.deepEqual(JSON.parse(copied),design);
  context.navigator={};
  let selected='';
  $('outfitText').select=function(){selected=this.value};
  await $('outfitCopy').onclick();
  assert.equal(selected,copied);
  assert.deepEqual(savedDesigns(local),[design]);
  const otherStorage=storage(),other=boot(otherStorage);
  openTravelers(other);
  other.$('outfitImportJSON').click();
  other.$('outfitText').value=copied;
  other.$('outfitPreviewText').click();
  other.$('outfitSave').click();
  assert.deepEqual(savedDesigns(otherStorage),[design]);
});

// Start at a resolved threshold roll, but commit it through normal room actions.
// Keep separate clocks for two browsers and the server.
for (const [journey,won,shot] of [['5/5',true,3600],['5/9',true,3600],['9/9',true,21960],['9/9',false,2500]]) {
  test(journey+' '+(won?'return':'Abyss')+' survives a host leaving during playback',async t=>{
    const f=await endingFixture(t,journey,won), {send,host,guest,advance,watch,finish}=f;
    const a=boot(storage(),false,undefined,{production:true});
    const b=boot(storage(),false,undefined,{production:true});
    await send(host,'appearance',{seat:0,look:3});
    await watch(a,host);await watch(b,guest);
    if(won)b.run('reference()');else b.$('hud-view').click();
    const end=await finish();
    assert.equal(end.endingWait,shot+2500);
    await watch(a,host);await watch(b,guest);
    assert(!b.$('modal').open);
    assert(!b.document.body.classList.contains('cleanSky'));
    assert.equal(a.$('skipEnding'),null);
    assert(a.run('CelestialWorld.watchingEnding()'));
    assert(b.run('firstDecisionOption($("table").querySelector(".stage"),true)===null'));
    await assert.rejects(send(host,'reset'),/ending is still playing/);
    advance(500);b.flush(500);
    await send(host,'leave');
    await watch(b,guest);
    assert(b.run('CelestialWorld.watchingEnding()'));
    assert.equal(b.run('online.host'),host.you,'Do not replace the scene mid-shot');
    await assert.rejects(send(guest,'reset'),/ending is still playing/);
    advance(shot+2000);
    b.flush(shot+2000);
    assert.equal(b.run('CelestialWorld.watchingEnding()'),false);
    assert.equal(b.run('online.host'),guest.you);
    assert.equal(b.run('s.end'),won?'Enlightenment':'the Abyss');
    assert.equal(b.run('CelestialWorld.styleFor(0)'),3,'The cast remains the same through the ending');
    assert.equal((await send(guest,'reset')).match,null);
  });
}
async function endingFixture(t,journey,won=true) {
  let now=0;
  const rooms=createRooms({now:()=>now,createMatch(names){
    const g=createMatch(names,null,journey).checkpoint().game;
    const light=Number(journey[2]), dark=Number(journey[0]);
    Object.assign(g,{rolled:true,phase:'after',test:true,dice:won?[6,1]:[1,6],slot:{},log:[[1,'The last roll']]});
    g.p.forEach(p=>p.h=[]);
    for(let i=1;i<=9;i++){
      const n=i<=light?i:light-i;
      g.slot[n]=i-1;g.seen[n]=true;
    }
    g.p[0].x=won?light:-dark;
    return createMatch(names,g);
  }});
  t.after(rooms.shutdown);
  const send=({code,token},command,details={})=>rooms.request(command,{code,token,...details});
  const host=await rooms.request('create',{name:'June'});
  const guest=await rooms.request('join',{code:host.code,name:'Fern'});
  await send(host,'journey',{journey});
  await send(guest,'ready',{ready:true});
  const start=await send(host,'start');
  const finish=()=>send(host,'act',{revision:start.revision,action:{name:'resolveTest',args:[]}});
  async function watch(c,p){
    c.context.received=await send(p,'state');
    c.run('session??={outbox:[],ready:true};if(online)acceptUpdate(session,received);else receiveRoom(received,true)');
    c.flush(0);
  }
  return {host,guest,send,watch,finish,advance:ms=>now+=ms};
}
test('A suspended phone completes its own return after the host resets, without blocking anyone',async t=>{
  const {host,guest,send,watch,finish,advance}=await endingFixture(t,'9/9');
  const c=boot(storage(),false,undefined,{production:true});
  await watch(c,guest);await finish();await watch(c,guest);
  c.flush(1000);
  c.document.hidden=true;c.document.handlers.visibilitychange();
  advance(30000);c.flush(30000);
  await send(host,'reset');await watch(c,guest);
  assert(c.run('CelestialWorld.watchingEnding()'));
  assert.equal(c.run('s.phase'),'end');
  c.document.hidden=false;c.document.handlers.visibilitychange();
  c.flush(5000);
  assert(c.run('CelestialWorld.watchingEnding()'));
  c.flush(19000);
  assert.equal(c.run('online.match'),null);
  assert.equal(c.$('lobby').hidden,false);
});
test('A closed host tab does not stop another traveler finishing the scene',async t=>{
  const {host,guest,send,watch,finish,advance}=await endingFixture(t,'9/9');
  const c=boot(storage(),false,undefined,{production:true});
  await watch(c,guest);await finish();await watch(c,guest);
  advance(32000);c.flush(25000);await watch(c,guest);
  assert.equal(c.run('CelestialWorld.watchingEnding()'),false);
  assert(c.document.querySelector('.stage').classList.contains('settled'));
  assert.equal(c.run('online.players[0].online'),false);
  advance(31000);await watch(c,guest);
  assert.match(c.document.querySelector('.stage .sub').textContent,/Open Room to take over/);
  await send(guest,'remove',{id:host.you});await watch(c,guest);
  assert.equal(c.run('online.host'),guest.you);
  assert(!c.run('CelestialWorld.watchingEnding()'));
});
test('A phone compares both Stargazer’s Point effects before a separate intentional reveal',()=>{
  const c=boot();
  c.resize(390,766);
  c.run(`playLocal();CelestialWorld.setView(true);
    fresh(['Sol','Jade','Ash','Mae']);s.rolled=true;s.phase='spread';s.preview=[];
    s.spread=arr(12,i=>i);s.map[1]=Path.Observatory;s.p[1].x=1;s.seen[1]=true;
    s.p[0].h=[Guide.Seer];s.p[1].h=[Guide.Architect];render();drawSky(0);`);
  c.flush();
  assert(!c.$('compareStars'));
  c.document.querySelector('.spread .marked:enabled').click();c.flush();
  assert.equal(c.run('s.preview.length'),0);
  assert(!c.$('compareStars') && !c.$('awakening').classList.contains('sing'));
  assert.equal(c.run('s.revealed.length'),0);
  c.run('drawSky(0);drawSky(1)');c.flush();
  assert.equal(c.$('compareStars').querySelectorAll('article').length,2);
  assert.ok(!c.$('awakening').classList.contains('sing'));
  assert.equal(c.run('s.revealed.length'),0);
  c.run('closeDialog();drawSky(0)');
  assert.equal(c.run('s.revealed.length'),0,'Tapping the star again reopens comparison');
  c.$('compareStars').querySelector('[data-star="1"]').click();
  assert.equal(c.run('s.revealed[0]'),1);
  assert.equal(c.run('s.revealed.length'),1);
  assert.ok(c.$('awakening').classList.contains('sing'));
  assert.equal(c.$('awakening').style.getPropertyValue('--delay'),'0ms');
  assert.ok(c.$('awakening').querySelector('span.Neutral'));
});
test('A touch recenter returns from a distant island and preserves the chosen zoom',()=>{
  const c=boot();
  c.run('playLocal();CelestialWorld.setView(true);preset(45)');c.flush();
  const zoom=c.run('CelestialWorld.camera().zoom');
  c.run('CelestialWorld.lookAt(-1)');c.flush();
  assert(c.document.body.classList.contains('freeCamera'));
  c.$('hud-center').click();c.flush();
  assert(!c.document.body.classList.contains('freeCamera'));
  assert.equal(c.run('CelestialWorld.camera().zoom'),zoom);
});
test('The accessible dice include bonuses and totals only while they apply',()=>{
  const c=boot();
  c.run('playLocal();fresh(["Sol","Jade","Ash","Mae"]);s.dice=[3,2];s.phase="after";me().h=[Guide.Seer,Guide.Weaver]');
  assert.match(c.run('cube(0)'),/Light die, showing 3, plus 1, total 4/);
  c.run('me().h=[]');
  assert.match(c.run('cube(1)'),/Dark die, showing 2, plus 1, total 3/);
  c.run('s.dice=[2,2]');
  assert.doesNotMatch(c.run('cube(1)'),/plus 1/);
});

test('A transient reconnect failure preserves the seat through a tutorial and failed join',async t=>{
  const rooms=createRooms();
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Nova'});
  await rooms.request('start',{code:host.code,token:host.token});
  const tab=storage(),saved=JSON.stringify({code:host.code,token:host.token});
  tab.setItem('celestial-tab',saved);
  const c=visitInvitation(rooms,tab);
  c.failConnect();
  assert.equal(tab.getItem('celestial-tab'),saved);
  assert.ok(c.$('retryRoom'));
  c.run('launchTutorial();exitTutorial()');
  assert.equal(tab.getItem('celestial-tab'),saved);
  c.$('displayName').value='Nova';
  c.$('roomCode').value=host.code;
  await c.$('joinRoom').onclick();
  assert.match(c.$('entryError').textContent,/already started/);
  assert.equal(tab.getItem('celestial-tab'),saved);
  c.$('retryRoom').click();
  await c.connect();
  assert.equal(c.run('online.code'),host.code);
  assert.ok(c.run('online.match'));
  await c.run("roomUpdate('leave')");
  assert.equal(tab.getItem('celestial-tab'),null);
});

test('A paused room offers host checks and confirmed removal while keeping the board still',async t=>{
  let time=0;
  const rooms=createRooms({now:()=>time});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const absent=await rooms.request('join',{name:'Kai',code:host.code});
  const friend=await rooms.request('join',{name:'Ren',code:host.code});
  for(const p of [absent,friend])await rooms.request('ready',{code:p.code,token:p.token,ready:true});
  const initial=await rooms.request('start',host);
  const owner=boot(storage(),false,undefined,{production:true});
  const observer=boot(storage(),false,undefined,{production:true});
  async function update(c,player){
    c.context.receive=await rooms.request('state',player);
    c.run('session??={outbox:[],ready:true};receiveRoom(receive,true)');
  }
  for(const [c,player] of [[owner,host],[observer,friend]]){
    c.context.send=(cmd,data)=>rooms.request(cmd,{...player,...data});
    c.run('requestRoom=send');
    await update(c,player);
  }
  rooms.subscribe(absent,()=>{},()=>{}).detach(true);
  for(let i=0;i<6;i++){
    time+=10000;
    await update(owner,host);
    await update(observer,friend);
  }
  owner.run('roomAction("reveal",[0]);roomDetails()');
  assert.equal(owner.run('pausedTraveler().name'),'Kai');
  assert.ok(owner.run('mainTable.inert && JourneyPause.active()'));
  assert.equal(owner.$('wayRoom').textContent,'Room');
  assert.ok(!owner.$('wayRoom').hidden);
  assert.ok(owner.$('wayMessage').textContent.includes('finding their way back'));
  assert.ok(observer.run('mainTable.inert && JourneyPause.active()'));
  observer.run('session.linkLost=true; JourneyPause.sync()');
  assert.equal(observer.$('wayMessage').textContent,'You’re finding your way back…');
  assert.ok(observer.$('wayRoom').hidden);
  observer.run('session.linkLost=false; JourneyPause.sync()');
  assert.ok(!observer.$('wayRoom').hidden);
  assert.equal((await rooms.request('state',host)).revision,initial.revision);
  assert.ok(owner.document.querySelector('.member .remove'));
  observer.run('roomDetails()');
  assert.equal(observer.document.querySelector('.member .remove'),null);
  await observer.$('hostResponse').onclick();
  await update(owner,host);
  assert.equal(owner.$('hostSeconds').textContent,'60s');
  await owner.$('hostResponse').onclick();
  await update(owner,host);
  await update(observer,friend);
  assert.equal(observer.$('hostResponse'),null);
  owner.run('roomDetails();confirmRemoval(online.players[1].id)');
  assert.equal((await rooms.request('state',host)).players.length,3);
  assert.ok(owner.$('confirmRemoval'));
  await owner.$('confirmRemoval').onclick();
  await update(owner,host);
  assert.equal(owner.run('pausedTraveler()'),null);
  assert.ok(owner.run('!mainTable.inert && !JourneyPause.active()'));
  assert.ok(owner.$('wayHome').hidden);
  await assert.rejects(rooms.request('state',absent),{status:401});
  assert.equal((await rooms.request('state',host)).players.length,2);
});

async function startGiftRoom(t,giver,receiver,setup={},arrange){
  const rooms=createRooms({createMatch(names){
    const g=createMatch(names).checkpoint().game;
    Object.assign(g,{phase:'before',rolled:false,origin:0,revealed:[0],sky:0},setup);
    g.p[0].h=[4,0];g.p[1].h=[];g.p[2].h=[1];g.p[3].h=[3];
    g.slot={'-1':2,'-2':5,'-3':6,'-4':7,'-5':8};
    arrange?.(g);
    return createMatch(names,g);
  }});
  t.after(rooms.shutdown);
  const host=await rooms.request('create',{name:'Ada'});
  const guest=await rooms.request('join',{name:'Kai',code:host.code});
  const auth=({code,token})=>({code,token});
  await rooms.request('ready',{...auth(guest),ready:true});
  let {revision}=await rooms.request('start',auth(host));
  const sync=async(client,player,resume=false)=>{
    client.context.received=await rooms.request('state',auth(player));
    client.run('session??={outbox:[]};receiveRoom(received,'+resume+')');
    client.flush();
  };
  const both=async resume=>{
    await sync(giver,host,resume);
    await sync(receiver,guest,resume);
  };
  await both(true);
  const act=async(p,name,...args)=>{
    ({revision}=await rooms.request('act',{...auth(p),revision,action:{name,args}}));
    await both(false);
  };
  return {host,guest,act,sync};
}

test('A guest can follow another player without changing either player’s Guide shortcut or controls',async t=>{
  const host=boot(storage(),true,undefined,{production:true});
  const guest=boot(storage(),true,undefined,{production:true});
  await startGiftRoom(t,host,guest);
  const {run,$,press}=guest;
  const initial=run('JSON.stringify(s)');
  assert.equal(run('controls(0)'),false);
  assert.equal(run('controls(1)'),true);
  $('pinGuide').click();
  assert.equal($('modal').querySelectorAll('[data-way]').length,5);
  $('modal').querySelector('[data-way="1"]').click();
  assert.equal(run('Skyward.cameraPin()'),0);
  assert.equal(host.run('Skyward.cameraPin()'),null);
  assert.equal(host.$('openGuides').dataset.player,'0');
  assert.equal($('openGuides').dataset.player,'1');
  assert.ok(press('g'));
  assert.equal($('bookFaces').querySelector('[data-person="1"]')['aria-pressed'],'true');
  assert.ok(press('g'));
  assert.equal(run('Skyward.cameraPin()'),0);
  assert.equal(run('mayPlay()'),false);
  assert.equal(run('JSON.stringify(s)'),initial);
  $('pinGuide').click();
  $('modal').querySelector('[data-way="0"]').click();
  assert.equal(run('Skyward.cameraPin()'),null);
  assert.equal($('openGuides').dataset.player,'1');
  assert.ok(press('g'));
  assert.equal($('bookFaces').querySelector('[data-person="1"]')['aria-pressed'],'true');
  assert.ok(press('g'));
  assert.ok(!guest.document.body.classList.contains('freeCamera'));
});

test('Lost Woods offers Benevolence only to the acting traveler and the room shares the restored score',async t=>{
  const peer=()=>boot(storage(),true,undefined,{production:true});
  const mover=peer(),observer=peer();
  const star=mover.run('Sky.Benevolence'), woods=mover.run('Path.HiddenValley');
  const {host,act}=await startGiftRoom(t,mover,observer,{
    phase:'after',rolled:true,origin:1,dice:[3,4],revealed:[star],sky:star
  },g=>{
    const other=Object.keys(g.map).find(x=>g.map[x]===woods);
    if(other)g.map[other]=g.map[1];
    g.map[1]=woods;
    g.p[0].x=1;
    g.seen[1]=true;
    g.slot[1]=g.p[2].h.pop();
  });
  const action=(client,key)=>client.document.querySelector('#quickActions [data-option="'+key+'"]');
  assert.ok(mover.run('result()==="Dark" && mayPlay()'));
  assert.equal(action(observer,'bless'),null);
  Element.trigger=mover.run;
  mover.context.sent=[];
  mover.run('session.ready=true;requestRoom=(path,data)=>{sent.push(data.action);return new Promise(()=>{})}');
  action(mover,'bless').click();
  assert.ok(action(mover,'quiet') && action(mover,'keep'));
  assert.equal(action(observer,'quiet'),null);
  action(mover,'keep').click();
  assert.ok(mover.run('active(Sky.Benevolence) && result()==="Dark"'));
  assert.equal(mover.context.sent.length,0);
  action(mover,'bless').click();
  action(mover,'quiet').click();
  assert.deepEqual(structuredClone(mover.context.sent),[{name:'bless',args:[]}]);
  await act(host,'bless');
  for (const client of [mover,observer]) {
    assert.ok(client.run('!active(Sky.Benevolence) && result()==="Balance"'));
    assert.ok(!client.run('travelPending()'),'Reduced motion skips the bloom and the input delay');
    assert.equal(action(client,'bless'),null);
  }
});

test('Only the actor sees a disabled Shepherd at the Monastery and both travelers see the blessing',async t=>{
  const peer=()=>boot(storage(),false,undefined,{production:true});
  const mover=peer(),observer=peer();
  const [star,tile]=mover.run('[Sky.Benevolence,Path.TempleOfSilence]');
  const {host,act}=await startGiftRoom(t,mover,observer,{origin:1,revealed:[star],sky:star},g=>{
    const other=Object.keys(g.map).find(x=>g.map[x]===tile);
    if(other)g.map[other]=g.map[1];
    g.map[1]=tile;
    g.seen[1]=true;
    g.p[0].x=1;
    g.slot[1]=g.p[2].h.pop();
  });
  const shepherd=client=>client.document.querySelector('#quickActions [data-option="guide-4"]');
  assert.ok(shepherd(mover)?.disabled && mover.document.querySelector('.pathRestriction'));
  assert.ok(!shepherd(observer) && !observer.document.querySelector('.pathRestriction'));
  for(const client of [mover,observer]){
    client.context.setTimeout=(fn,ms)=>{if(ms===1150)client.finish=fn;return fn};
  }
  await act(host,'bless');
  for(const client of [mover,observer]){
    assert.ok(client.document.querySelector('.stage.blessing'));
    assert.ok(client.document.querySelector('.spentSky .lastLight'));
    assert.ok(client.run('travelPending()'));
    client.finish();
    assert.ok(!client.run('travelPending()'));
    assert.equal(client.document.querySelector('.pathRestriction'),null);
  }
  assert.ok(shepherd(mover) && !shepherd(mover).disabled);
  assert.ok(!shepherd(observer));
});

test('At the Oathstone, Benevolence and Providence fade independently for both room clients',async t=>{
  const peer=()=>boot(storage(),false,undefined,{production:true});
  const mover=peer(),observer=peer();
  const [benevolence,providence,harmony,oath]=mover.run('[Sky.Benevolence,Sky.Providence,Sky.Harmony,Path.ShrineOfVows]');
  const {host,act}=await startGiftRoom(t,mover,observer,{
    phase:'after',rolled:true,origin:1,dice:[1,1],revealed:[benevolence,providence,harmony],sky:harmony
  },g=>{
    const other=Object.keys(g.map).find(x=>g.map[x]===oath);
    if(other)g.map[other]=g.map[1];
    g.map[1]=oath;
    g.p[0].x=1;
    g.seen[1]=true;
    g.slot[1]=g.p[2].h.pop();
  });
  const slot=id=>mover.run('s.spread.indexOf('+id+')');
  const [first,second,untouched]=[benevolence,providence,harmony].map(slot);
  for(const client of [mover,observer]){
    client.timers=[];
    client.context.setTimeout=(fn,ms)=>client.timers.push({fn,ms});
  }
  observer.$('hud-view').click();
  await act(host,'bless');
  assert.ok(observer.document.body.classList.contains('cleanSky'));
  assert.ok(observer.document.querySelector('.spentSky').style.getPropertyValue('--cinemaX'));
  for(const client of [mover,observer]){
    const {document,run}=client;
    assert.equal(run('s.spread['+first+']'),-1);
    assert.ok(document.querySelectorAll('.spread button')[first].classList.contains('spentStar'));
    assert.equal(document.querySelectorAll('.spentSky .lastLight').length,1);
    assert.equal(document.querySelector('.skyRow.quieting'),null);
    for(const timer of [...client.timers])if(timer.ms<=1500)timer.fn();
  }
  await act(host,'change','Providence',0);
  for(const client of [mover,observer]){
    const {document,run}=client, buttons=document.querySelectorAll('.spread button');
    assert.equal(run('s.spread['+second+']'),-1);
    assert.ok(buttons[second].classList.contains('spentStar'));
    assert.ok(buttons[untouched].classList.contains('face') && !buttons[untouched].classList.contains('spentStar'));
    assert.equal(document.querySelectorAll('.spentSky .lastLight').length,2);
    assert.equal(document.querySelector('.skyRow.quieting'),null);
    for(const timer of client.timers)if(timer.ms===2180)timer.fn();
    assert.equal(document.querySelector('.spentSky'),null);
    assert.equal(document.querySelector('.spentStar'),null);
  }
});

test('Both room clients hold Radiance through travel while reconnect sees the committed sky',async t=>{
  const peer=()=>boot(storage(),false,undefined,{production:true});
  const mover=peer(),observer=peer();
  const id=mover.run('Sky.Radiance');
  const {host,guest,act,sync}=await startGiftRoom(t,mover,observer,{
    phase:'after',rolled:true,dice:[6,3],revealed:[id],sky:id
  });
  const slot=mover.run('s.spread.indexOf(Sky.Radiance)');
  await act(host,'move',3);
  await act(host,'offer',0,4);
  for(const client of [mover,observer]){
    assert.ok(client.run('here()===3 && !active(Sky.Radiance) && travelPending()'));
    assert.ok(radianceVisible(client,slot));
    assert.equal(client.document.querySelector('.spentSky'),null);
    client.flush(3000);
    assert.ok(!radianceVisible(client,slot));
    assert.ok(client.document.querySelectorAll('.spread button')[slot].classList.contains('spentStar'));
    assert.equal(client.document.querySelectorAll('.spentSky .lastLight').length,1);
  }
  const resumed=peer();
  await sync(resumed,guest,true);
  assert.ok(!radianceVisible(resumed,slot));
  assert.equal(resumed.document.querySelector('.spentSky'),null);
});

test('Both room clients see a later Celestial above the board and a reconnect does not replay it',async t=>{
  const client=reduced=>boot(storage(),reduced,undefined,{production:true});
  const a=client(false),b=client(true);
  const {host,guest,act,sync}=await startGiftRoom(t,a,b,{
    phase:'spread',rolled:true,dice:[3,3],spread:Array.from({length:12},(_,i)=>i)
  });
  const showing=c=>c.$('awakening').classList.contains('sing');
  assert.ok(!showing(a) && !showing(b));
  await act(host,'reveal',1);
  for(const c of [a,b]){
    assert.ok(showing(c));
    assert.equal(c.$('awakening').style.getPropertyValue('--delay'),'0ms');
    assert.ok(c.$('awakening').querySelector('span.Neutral'));
    assert.ok(!c.run('stage(null,pathChoices()).includes(esc(s.done))'));
    assert.ok(!c.run('travelPending()'));
  }
  await act(host,'nextTurn');
  assert.ok(showing(a) && showing(b));
  const restored=client(true);
  await sync(restored,guest,true);
  assert.ok(!showing(restored));
});
async function openGiftPicker(t){
  const client=()=>boot(storage(),true,undefined,{production:true});
  const giver=client(),receiver=client();
  const {host,guest,act,sync}=await startGiftRoom(t,giver,receiver);
  for(const c of [giver,receiver]){
    c.context.sent=[];
    c.run('session.ready=true;session.offering=null;requestRoom=(path,data)=>{sent.push(data.action);return new Promise(()=>{})}');
  }
  const submit=async(c,button,name,...args)=>{
    Element.trigger=c.run;
    button.click();
    assert.deepEqual(structuredClone(c.context.sent.splice(0)),[{name,args}]);
    await act(c===giver?host:guest,name,...args);
    for(const peer of [giver,receiver])assert.equal(peer.context.sent.length,0);
  };
  const hands=(from,to)=>{
    for(const c of [giver,receiver])assert.deepEqual(structuredClone(c.run('s.p.slice(0,2).map(p=>p.h)')),[from,to]);
  };
  const menu=()=>giver.$('shepherdActions').children;
  const options=(...guides)=>{
    assert.ok(giver.$('modal').open);
    assert.equal(giver.$('shepherdChoice').dataset.seat,'1');
    assert.deepEqual(menu().map(b=>b['aria-label']),guides.map(g=>'Give the '+g+' to '+giver.run('who(1)')));
  };
  const offer=async guide=>{
    await submit(giver,menu().at(-1),'give',1,guide,false);
    assert.ok(giver.$('modal').open);
    assert.deepEqual(menu().map(b=>b['aria-label']),['Withdraw offer']);
    assert.ok(menu()[0].classList.contains('actionButton'));
    assert.ok(giver.$('modal').querySelectorAll('[data-reach]').every(b=>b.disabled));
    assert.equal(receiver.run('online.match.prompt.guide'),guide);
    assert.match(receiver.run('stage(null,pathChoices())'),/>Accept Guide<.*>Decline</s);
  };
  const answer=yes=>submit(receiver,receiver.document.querySelectorAll('.stage .controls button')[yes?0:1],'respond',yes);
  const open=()=>{
    Element.trigger=giver.run;
    giver.document.querySelector('[data-option="give"]').click();
    giver.$('modal').querySelector('[data-reach="1"]').click();
  };
  open();
  const resume=async()=>{
    const fresh=client();
    await sync(fresh,host,true);
    return fresh;
  };
  return {giver,receiver,open,offer,answer,hands,options,submit,menu,resume};
}
test('Give Guide closes after each accepted gift and asks the other player before every transfer',async t=>{
  const {giver,open,offer,answer,hands,options}=await openGiftPicker(t);
  options('Shepherd','Seer');
  await offer(0);
  hands([4,0],[]);
  await answer(false);
  hands([4,0],[]);
  options('Shepherd','Seer');
  await offer(0);
  await answer(true);
  hands([4],[0]);
  assert.ok(!giver.$('modal').open);
  open();
  options('Shepherd');
  assert.match(giver.$('shepherdHand').insertedMarkup,/The Seer/);
  await offer(4);
  hands([4],[0]);
  await answer(true);
  hands([],[0,4]);
  assert.ok(!giver.$('modal').open);
  assert.ok(!giver.run('usedGuide(Guide.Shepherd)'));
});
test('Withdrawing a gift leaves both hands untouched and closing the picker prevents it reopening',async t=>{
  const {giver,receiver,offer,answer,hands,options,submit,menu,resume}=await openGiftPicker(t);
  await offer(0);
  await submit(giver,menu()[0],'withdraw');
  hands([4,0],[]);
  assert.equal(receiver.run('online.match.prompt'),null);
  options('Shepherd','Seer');
  await offer(0);
  giver.run('closeDialog()');
  await answer(true);
  hands([4],[0]);
  assert.ok(!giver.$('modal').open);
  assert.ok(!(await resume()).$('modal').open);
});

test('Room clients receive their own captions only after consent, without replay on reconnect',async t=>{
  const giver=boot(storage(),true,undefined,{production:true}),receiver=boot(storage(),true,undefined,{production:true});
  for(const client of [giver,receiver]) client.run(`
    const announced=[],speak=Skyward.showMoment;
    Skyward.showMoment=id=>{announced.push(id);speak(id)};
  `);
  const {host,guest,act,sync}=await startGiftRoom(t,giver,receiver);
  const showing=client=>client.$('awakening').classList.contains('sing');
  await act(host,'give',1,0,false);
  assert.ok(!showing(giver) && !showing(receiver));
  await act(guest,'respond',false);
  assert.ok(!showing(giver) && !showing(receiver));
  await act(host,'give',1,0,false);
  await act(guest,'respond',true);
  assert.ok(showing(giver) && showing(receiver));
  assert.equal(giver.run('announced.join()'),'attunedLostGive');
  assert.equal(receiver.run('announced.join()'),'attunedLostGet');
  const resumed=boot(storage(),true,undefined,{production:true});
  await sync(resumed,guest,true);
  assert.ok(!showing(resumed));
});

test('Both room cameras retain the active traveler’s framing after accepting a Guide',async t=>{
  function peer(){
    let aim;
    const client=boot(storage(),false,undefined,{production:true,observeView:({x,y,z})=>{aim=[x,y,z]}});
    client.aim=()=>aim;
    return client;
  }
  const giver=peer(),receiver=peer();
  const {host,guest,act,sync}=await startGiftRoom(t,giver,receiver);
  const initial=receiver.aim();
  // All four share Origin. An accepted gift must not pan to the recipient’s seat.
  const seat=Array.from(receiver.run('CelestialScene.seatAt(CelestialScene.snapshot([]),1)'));
  assert.notDeepEqual(initial,seat);
  await act(host,'give',1,0,false);
  assert.deepEqual(receiver.aim(),initial);
  await act(guest,'respond',false);
  assert.deepEqual(receiver.aim(),initial);
  await act(host,'give',1,0,false);
  await act(guest,'respond',true);
  for(const client of [giver,receiver]){
    client.flush(client.run('CelestialProfile.data.giftTime'));
    for(let i=0;i<24;i++)client.flush(64);
  }
  assert.deepEqual(giver.aim(),initial);
  assert.deepEqual(receiver.aim(),initial);
  const resumed=peer();
  await sync(resumed,guest,true);
  assert.deepEqual(resumed.aim(),initial);
});
