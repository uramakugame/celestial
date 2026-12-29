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
  focus(){}scrollIntoView(){}showModal(){this.open=true}close(){this.open=false;this.onclose?.()}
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
function boot(local=storage(),reduceMotion=false){
  const html=read('index.html').replace('<body>','<body data-local-play>');
  const search='',session=storage();
  const document=new Element('html');
  document.innerHTML=html.slice(html.indexOf('<body'),html.indexOf('<script'));
  const $=id=>document.querySelector('#'+id);
  document.getElementById=$;document.createElement=t=>new Element(t);document.body=document.querySelector('body');document.documentElement=document;
  const resizeEvents=[],keyCapture=[];
  let queue=[],now=1000;
  const context={structuredClone,document,console,performance:{now:()=>now},ResizeObserver:class{observe(){}},matchMedia:q=>({matches:reduceMotion && q.includes('prefers-reduced-motion')}),
    localStorage:local,sessionStorage:session,location:{search,protocol:'https:',href:'https://example.test/'},URL,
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
  for(const m of html.matchAll(/<script src="([\w.-]+)"><\/script>/g))run(read(m[1]));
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
function choose(client,which) {
  const pick=client.document.querySelector('.viewPicker [data-view="'+which+'"]');
  assert.ok(pick);
  client.run(pick.onclick);
  client.flush();
  assert.equal(pick['aria-pressed'],'true');
  assert.equal(client.run('CelestialWorld.isSkyward()'),which==='skyward');
}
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
    assert.match(note,/Light 6 win/);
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
      assert.match(prompt,id===1?/Fall · 1 step/:/Hard Fall · 2 steps/);
      assert.match(prompt,/5 platforms to the Precipice/);
    }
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
  let state=await rooms.request('start',auth(host));
  await update(a,host);await update(b,guest);
  assert.ok(b.document.body.classList.contains('is-world'));
  assert.ok(!a.document.body.classList.contains('is-world'));
  assert.equal(b.run('mayPlay()'),false);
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
  await act('give',1,state.match.game.p[0].h[0],false);
  assert.equal(state.match.prompt.to,1);
  const saved=b.run('JSON.stringify(online)');
  for(const view of ['table','skyward']){
    b.run('roomDetails()');choose(b,view);
    assert.equal(b.run('JSON.stringify(online)'),saved);
    assert.equal(b.run('m.open'),true);
    assert.match(b.run('stage(null,pathChoices())'),/Accept Guide/);
    b.run('closeDialog()');
  }
  await rooms.request('act',{...auth(guest),revision:state.revision,action:{name:'respond',args:[true]}});
  await update(a,host);await update(b,guest);
  assert.equal(a.run('JSON.stringify(s)'),b.run('JSON.stringify(s)'));
  assert.equal(b.run('s.p[1].h.length'),2);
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
    if(next)assert.ok(toggle.title.endsWith('Switch to '+next));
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


test('Journey menu keeps the introduction short and shows camera shortcuts without commands',()=>{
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
  assert.ok(choices.includes('How to play'));
  assert.ok(!choices.includes('Resume')&&!choices.includes('Journey log'));
  const camera=choices.indexOf('Camera controls');
  document.querySelector('[data-way="'+camera+'"]').click();
  const sheet=run('page.html');
  assert.match(sheet,/<kbd>M<\/kbd>/);assert.match(sheet,/<kbd>V<\/kbd>/);
  assert.doesNotMatch(sheet,/<button/);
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
  assert.ok(press('g'));assert.equal(traveler(),1);
  assert.ok(press('g'));assert.ok(!modal.open);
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
  run('play("move",-5)');
  reactionGate(client,true);
  const deadline=run('CelestialScene.hopMotion([0,0,0],0,-5,0,s.landingFall).end');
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
      [46,'play("requestGuide",1,Guide.Weaver)',run('CelestialProfile.data.giftTime')+900],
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

test('Skyward holds Guide choices through five hops and recovery without queuing early actions',()=>{
  const {run,flush,document,$}=boot();
  run('playLocal();CelestialWorld.setView(true)');
  const stage=document.querySelector('.stage');
  for(const preset of [1,47]){
    run('preset('+preset+')');flush();
    run('play("move",-5)');
    const landing=run('JSON.stringify(s)');
    assert.equal(run('s.phase'),'discover');
    assert.equal(stage.style.visibility,'hidden');
    assert.ok($('companions').inert);
    const deadline=run('CelestialScene.hopMotion([0,0,0],0,-5,0,s.landingFall).end');
    flush(480);
    assert.equal(stage.querySelectorAll('.turnDock .die.mdReady').length,2);
    document.querySelector('#quickActions [data-option="take"]').click();
    document.querySelector('.turnDock .primary').click();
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

test('Skyward keeps offers available before travel and cancels its wait on Undo or a view change',()=>{
  const client=boot(),{run,flush,document}=client;
  run('playLocal();CelestialWorld.setView(true);preset(43)');flush();
  run('play("move",3)');
  assert.ok(run('s.phase==="offer" && !travelPending()'));
  run('play("offer",s.a,hand()[0])');
  assert.ok(run('s.phase==="done" && travelPending()'));
  const turn=run('s.turn');
  run('play("nextTurn")');
  assert.equal(run('s.turn'),turn);
  run('undo()');
  assert.ok(run('s.phase==="offer" && !travelPending()'));
  flush(700);flush(16);reactionGate(client,false);
  const trip=run('CelestialScene.hopMotion([0,0,0],here(),3,0)');
  run('play("offer",s.a,hand()[0])');flush(trip.end);
  assert.equal(run('travelPending()'),false);
  // The traveler can act again while their offered Guide is still in flight.
  flush(run('CelestialProfile.data.giftTime')-trip.pause-1);
  reactionGate(client,true);
  flush(1);flush(16);reactionGate(client,false);
  run('preset(1);play("move",-5)');
  assert.ok(run('travelPending()'));
  run('CelestialWorld.setView(false)');
  assert.equal(run('travelPending()'),false);
  assert.equal(document.querySelector('.stage').style.visibility,'');
});
test('Beacon arrivals delay only this decision and reduced motion permits immediate input',()=>{
  for(const reduced of [false,true]){
    const {run,flush}=boot(storage(),reduced);
    run('playLocal();CelestialWorld.setView(true);preset(45)');flush();
    run('play("beacon",2)');
    assert.ok(run('s.beaconUsed && s.p[2].x===here()'));
    assert.equal(run('travelPending()'),!reduced);
    if(!reduced){
      flush(300);run('play("move",0)');
      assert.equal(run('here()'),-1);
      flush(350);
    }
    run('play("move",0)');
    assert.equal(run('here()'),0);
    assert.equal(run('travelPending()'),!reduced);
    flush(650);
    assert.equal(run('travelPending()'),false);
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
    run('play("move",-5)');
    const first=trip;
    assert.ok(run('travelPending()'));
    reactionGate(client,true);
    run('undo()');reactionGate(client,false);
    run('play("move",-5)');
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
    context.matchMedia=()=>({matches:true});
    run('preset(1);play("move",-5)');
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
  run('playLocal();CelestialWorld.setView(true);preset(1);play("move",-5)');
  const landing=run('JSON.stringify(s)');
  assert.equal(roll(),2);
  assert.ok(action('take') && action('swap'));
  document.querySelector('.turnDock .primary').click();
  assert.ok(run('s.a===1 && s.phase==="before" && s.slot[-5]===Guide.Alchemist && !s.dice'));
  assert.equal(roll(),2);
  run('undo()');
  assert.equal(run('JSON.stringify(s)'),landing);
  action('swap').click();
  assert.ok($('modal').open);
  $('modal').querySelector('.choice').click();
  assert.ok(run('s.phase==="done" && hand().includes(Guide.Alchemist) && s.slot[-5]===Guide.Shepherd'));
  assert.equal(roll(),2);
  run('preset(1);hand().push(s.p[2].h.pop());render();play("move",-5)');
  assert.ok(!action('take') && action('swap'));
  action('swap').click();
  assert.equal($('modal').querySelectorAll('.choice').length,2);
});
test('Skyward offers sit in the action grid and Back preserves the roll and hand',()=>{
  const {run,document}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(43)');
  const roll=run('JSON.stringify([s.dice,hand(),here()])');
  run('play("move",3)');
  for(const k of [4,7])assert.ok(document.querySelector('#quickActions [data-option="offer-'+k+'"]'));
  assert.equal(document.querySelectorAll('.turnDock .die.mdReady').length,2);
  document.querySelector('.turnDock .controls button').click();
  assert.equal(run('s.phase'),'after');
  assert.equal(run('JSON.stringify([s.dice,hand(),here()])'),roll);
  run('play("move",3)');
  document.querySelector('#quickActions [data-option="offer-4"]').click();
  assert.ok(run('s.slot[3]===Guide.Shepherd && here()===3 && s.phase==="done"'));
});
test('The Skyward log is unavailable even after the ending and remains available at the Table',()=>{
  const {run,press,$}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(50)');
  press('j');run('historyView()');
  assert.ok(!$('modal').open);
  run('play("resolveTest")');
  assert.equal(run('s.phase'),'end');
  const output=()=>run('band()+stage(null,pathChoices())');
  assert.doesNotMatch(output(),/Journey log/);
  run('CelestialWorld.setView(false)');
  assert.match(output(),/Journey log/);
});


test('Skyward uses short primary labels both on discovery and after taking a Guide',()=>{
  const {run}=boot(undefined,true);
  run('playLocal();CelestialWorld.setView(true);preset(1);play("move",-5)');
  const stage=()=>run('stage(null,pathChoices())');
  assert.match(stage(),/>End turn<\/button>/);
  run('play("discover",s.a)');
  assert.match(stage(),/>End turn<\/button>/);
  run('play("nextTurn")');
  assert.match(stage(),/>Roll<\/button>/);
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
  check('preset(1);keep([4,5]);play("move",-5)','');
  check('play("discover",s.a)','');
  // Receiving the second Guide changes the total, but the fall already happened.
  assert.equal(run('result()'),'Balance');
  check('s=decodeSave(JSON.stringify(s))','');
  check('play("nextTurn")','');
  check('preset(43);play("move",-3)','');
  check('preset(6);play("settleTie")','Dark,Light');
});
