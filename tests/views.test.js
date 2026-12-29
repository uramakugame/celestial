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
function boot(local=storage()){
  const html=read('index.html').replace('<body>','<body data-local-play>');
  const search='',session=storage();
  const document=new Element('html');
  document.innerHTML=html.slice(html.indexOf('<body'),html.indexOf('<script'));
  const $=id=>document.querySelector('#'+id);
  document.getElementById=$;document.createElement=t=>new Element(t);document.body=document.querySelector('body');document.documentElement=document;
  let queue=[],now=1000;
  const context={structuredClone,document,console,performance:{now:()=>now},ResizeObserver:class{observe(){}},matchMedia:()=>({matches:false}),
    localStorage:local,sessionStorage:session,location:{search,protocol:'https:',href:'https://example.test/'},URL,
    requestAnimationFrame:f=>queue.push(f),setTimeout(){},clearTimeout(){},addEventListener(){},innerWidth:1450,innerHeight:890,devicePixelRatio:1};
  context.Option=class extends Element{
    constructor(label,id){super('option');this.textContent=label;this.value=id}
  };
  context.window=context;vm.createContext(context);
  function flush(){const list=queue;queue=[];now+=650;for(const fn of list)fn(now)}
  const run=source=>vm.runInContext(source,context);Element.trigger=run;
  for(const m of html.matchAll(/<script src="([\w.-]+)"><\/script>/g))run(read(m[1]));
  return {context,document,$,run,flush};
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
