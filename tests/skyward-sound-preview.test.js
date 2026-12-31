'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const {join}=require('node:path');
const {Script}=require('node:vm');
const read=name=>readFileSync(join(__dirname,'../public',name),'utf8');
const script=new Script(read('cues.js')+'\n'+read('sound.js')+'\njourneyAudio',{filename:'sound-preview.js'});
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const noop=()=>{};

// Reference the audible slices of effects.mp3 in milliseconds after trimming,
// followed by playback rate and level for modified sounds.
const slices={
  roll:[80,638],reroll:[895,895],flip:[1990,621],tap:[2790,225,1.45,.26],
  move:[57660,365],fall:[3455,936],hardFall:[4555,1375],guardian:[6055,2817],guideCatch:[6058,1700,1.34,.53],
  give:[38348,1800],martyr:[40348,2700],place:[43248,1900],swap:[45348,1750],
  take:[47298,1600],leave:[49098,1720],
  shepherdSend:[50948,2480],shepherdReceive:[53648,2660],
  architectSelect:[56553,310],architectDeselect:[57113,250],
  architect:[17855,1009],beacon:[18955,2358],
  ignite:[26405,960,1.14,.77],extinguish:[5335,540,.71,.60],
  awaken:[21455,2225],quiet:[23855,2115],clear:[26055,2788],
  enlightenment:[28955,4575],abyss:[33655,4535],
  turnEnd:[2755,564,.74,.74],turnPass:[16955,744,1.27,.5],turnStart:[9305,1020,.94,.64],
};
const catalog=[...Object.keys(slices),'fall+guardian','hardFall+guardian','move+place','move+martyr','turnEnd+turnStart'];
function expected(key,foot=0){
  return key.split('+').map((cue,i)=>{
    const [start,length,rate=1,volume=1]=slices[cue];
    const delay=i===0?0:cue==='guardian'||cue==='turnStart'?380:545;
    return [delay, cue==='move'?start+(foot++%4)*550:start, length,rate,volume];
  });
}

// Load the real controls and handlers. Only the browser and Web Audio are
// simulated. A stopped source can still deliver its ended event later.
function soundPanel(saved=new Map(),fetch=async file=>({ok:true,arrayBuffer:async()=>file}),resume=null){
  const elements={},voices=[],themes=[];
  for(const [,id] of read('index.html').matchAll(/\bid="([^"]+)"/g)){
    elements[id]={
      style:{},labels:[{querySelector:()=>({})}],setAttribute:noop,matches:()=>true,
      classList:{toggle(name,on){this[name]=on}},
      addEventListener(name,fn){this[name]=fn},
      get valueAsNumber(){return Number(this.value)},
    };
  }
  class Option{constructor(text,value){this.text=text;this.value=value}}
  const picker=elements.effectPicker;
  picker.options=[];picker.selectedIndex=0;
  picker.append=option=>picker.options.push(option);
  Object.defineProperty(picker,'value',{get:()=>picker.options[picker.selectedIndex]?.value});
  const document={
    body:{classList:{toggle:noop}},getElementById:id=>elements[id]||null,
    querySelectorAll:()=>[],addEventListener(name,fn){this[name]=fn},
  };
  function connect(target){this.output=target;return target}
  class AudioContext{
    state=resume?'suspended':'running';currentTime=0;destination={};
    resume(){return resume.call(this)}
    decodeAudioData(file){return {file,duration:120}}
    createGain(){
      const schedule=function(value,at){this.events.push([value,Math.round(at*1000)])};
      return {connect,disconnect:noop,gain:{value:1,events:[],setTargetAtTime(value){this.value=value},
        setValueAtTime:schedule,linearRampToValueAtTime:schedule}};
    }
    createBufferSource(){
      return {
        connect,playbackRate:{value:1},stop(){this.stopped=true},
        start(when,start,duration){
          if(this.buffer.file!=='effects.mp3'){this.offset=start;themes.push(this);return}
          const ms=t=>Math.round(t*1000);
          this.slice=[ms(when),ms(start),ms(duration),this.playbackRate.value,this.output.gain.value];
          voices.push(this);
        },
      };
    }
  }
  const api=script.runInNewContext({
    document,window:{AudioContext,addEventListener:noop},Option,performance:{now:()=>0},
    fetch,
    localStorage:{getItem:key=>saved.get(key),setItem:(key,value)=>saved.set(key,value)},
  });
  const close=()=>elements.soundPanel.beforetoggle({newState:'closed'});
  return {api,ui:elements,picker,voices,themes,saved,close,document};
}

test('Transcendence times the opening note to the lift on a late decode and on replay',async()=>{
  const {api,themes}=soundPanel();
  let elapsed=0;
  api.setJourney('enlightenment');
  api.cueAscent(1800,()=>elapsed);
  elapsed=370;
  await settle();
  const track=themes.at(-1);
  assert.equal(track.buffer.file,'enlightenment.mp3');
  assert.equal(Math.round(track.offset*1000),990);
  api.setJourney('enlightenment');await settle();
  assert.equal(themes.at(-1),track);
  api.cueAscent(1800,()=>0);await settle();
  assert.ok(track.stopped);
  assert.equal(Math.round(themes.at(-1).offset*1000),620);
  api.setJourney('abyss');await settle();
  assert.equal(themes.at(-1).offset,0);
});

test('Master preserves the previous mix and restores the scaled levels on reload',async()=>{
  const saved=new Map([['celestial-sound',JSON.stringify({music:40,effects:80,muted:false})]]);
  const {api,ui,themes,voices}=soundPanel(saved);
  assert.equal(ui.masterVolume.valueAsNumber,100);
  api.setJourney('light');await settle();
  await api.play(['move']);
  const music=themes.at(-1).output.output.gain,effects=voices.at(-1).output.output.gain;
  assert.deepEqual([music.value,effects.value],[.4,.8]);
  ui.masterVolume.value=50;ui.masterVolume.oninput();
  assert.deepEqual([music.value,effects.value],[.2,.4]);
  assert.deepEqual(JSON.parse(saved.get('celestial-sound')),{master:50,music:40,effects:80,muted:false});

  const reload=soundPanel(saved);
  assert.equal(reload.ui.masterVolume.valueAsNumber,50);
  reload.api.setJourney('light');await settle();
  await reload.api.play(['give']);
  assert.equal(reload.themes.at(-1).output.output.gain.value,.2);
  assert.equal(reload.voices.at(-1).output.output.gain.value,.4);
});

test('Master adjusts a playing preview and zero silences both channels independently of Mute all',async()=>{
  const {api,ui,themes,voices}=soundPanel();
  api.setJourney('dark');await settle();
  const music=themes.at(-1).output.output.gain;
  ui.effectPlay.onclick();await settle();
  const sample=voices.at(-1),effects=sample.output.output.gain;
  ui.masterVolume.value=50;ui.masterVolume.oninput();
  assert.equal(music.value,0);
  assert.equal(effects.value,.325);
  assert.ok(!sample.stopped);
  ui.masterVolume.value=0;ui.masterVolume.oninput();
  assert.ok(sample.stopped);
  assert.deepEqual([music.value,effects.value],[0,0]);
  assert.equal(ui.effectPlay.disabled,true);
  assert.equal(ui.effectDetail.textContent,'Raise Master to listen.');
  await api.play(['roll']);
  assert.equal(voices.length,1);
  ui.muteSound.onclick();
  ui.masterVolume.value=25;ui.masterVolume.oninput();
  assert.deepEqual([music.value,effects.value],[0,0]);
  ui.muteSound.onclick();
  assert.equal(ui.effectPlay.disabled,false);
  assert.deepEqual([music.value,effects.value],[.08,.1625]);
  assert.deepEqual([ui.musicVolume.valueAsNumber,ui.effectsVolume.valueAsNumber],[32,65]);
});

test('All animation previews match the live game clips, rates, levels and timing',async()=>{
  const {api,ui,picker,voices,saved}=soundPanel();
  assert.deepEqual(picker.options.map(o=>o.value),catalog);
  let foot=0;
  for(const [index,key] of catalog.entries()){
    const want=expected(key,foot);
    if(key.startsWith('move'))foot++;
    await api.play(key.split('+'));
    assert.deepEqual(voices.map(v=>v.slice),want,'game '+key);
    for(const voice of voices.splice(0))voice.onended();
    picker.selectedIndex=index;
    picker.onchange();await settle();
    assert.equal(ui.effectCount.textContent,(index+1)+' / '+catalog.length);
    assert.deepEqual(voices.map(v=>v.slice),want,'preview '+key);
    assert.ok(ui.effectPlay.classList.playing);
    for(const voice of voices.splice(0))voice.onended();
    assert.equal(ui.effectPlay.classList.playing,false);
    assert.equal(picker.selectedIndex,index);
    ui.effectStop.onclick();
  }
  assert.equal(saved.size,0,'listening changed sound preferences');
});

test('Footsteps cycle on contact independently of sound previews and End turn',async()=>{
  const {api,voices,picker,ui}=soundPanel();
  picker.selectedIndex=catalog.indexOf('move');
  picker.onchange();await settle();
  for(const voice of voices.splice(0))voice.onended();
  ui.effectStop.onclick();
  for(let step=0;step<5;step++)await api.play(['move']);
  await api.play(['turnEnd']);
  assert.deepEqual(voices.map(v=>v.slice[1]),[57660,58210,58760,59310,57660,2755]);
});

test('The audible strike of every fall cut meets the visual impact deadline',async()=>{
  const {api,voices}=soundPanel();
  for(const [key,offset,attack] of [['fallStep',4099,28],['fallImpact',3767,83],
      ['hardFallStep',4795,40],['hardFallImpact',5045,88]]){
    await api.play([key],120);
    const v=voices.at(-1);
    assert.equal(v.slice[0]+attack,120);
    assert.equal(v.slice[1],offset);
    assert.equal(v.output.gain.events.at(-1)[0],0);
  }
});

test('Architect stone clicks have separate cuts, with the original swap and turn bell intact',async()=>{
  const {api,voices,ui}=soundPanel();
  for(const [key,volume,end] of [['architectSelect',1,306],['architectDeselect',1,246]]){
    await api.play([key]);
    const voice=voices.at(-1);
    assert.deepEqual(voice.output.gain.events,[[0,0],[volume,8],[volume,40],[0,end]]);
    assert.equal(voice.output.output.gain.value,.65);
  }
  ui.muteSound.onclick();
  await api.play(['architectSelect']);
  await api.play(['architectDeselect']);
  assert.equal(voices.length,2);
});

test('Back and Next wrap, interrupt old sounds and restore the game mix on stop or close',async()=>{
  const {api,ui,picker,voices,themes,close}=soundPanel();
  api.setJourney('light');await settle();
  const theme=themes.at(-1),music=theme.output.output.gain,level=music.value;
  assert.ok(level>0);
  await api.play(['give']);
  const game=voices.shift();
  ui.effectPrevious.onclick();await settle();
  assert.ok(game.stopped);
  assert.equal(music.value,0);
  await api.play(['tap']);
  const pair=voices.splice(0);
  assert.deepEqual(pair.map(v=>v.slice),expected('turnEnd+turnStart'));
  ui.effectNext.onclick();await settle();
  assert.equal(picker.selectedIndex,0);
  assert.deepEqual(voices.map(v=>v.slice),expected('roll'));
  for(const voice of pair){assert.ok(voice.stopped);voice.onended?.()}
  assert.ok(ui.effectPlay.classList.playing);
  assert.equal(ui.effectStop.hidden,false);
  ui.effectStop.onclick();
  assert.ok(voices[0].stopped);
  assert.equal(music.value,level);
  ui.effectNext.onclick();await settle();
  assert.equal(picker.selectedIndex,1);
  close();
  assert.ok(voices.at(-1).stopped);
  assert.equal(picker.selectedIndex,1);
  assert.equal(ui.effectStop.hidden,true);
  assert.ok(!theme.stopped);
  assert.equal(music.value,level);
  await api.play(['give']);
  assert.deepEqual(voices.at(-1).slice,game.slice);
});

test('Closing before decode, muting and setting Effects to zero silence previews',async()=>{
  const {ui,voices,close}=soundPanel();
  ui.effectPlay.onclick();close();await settle();
  assert.equal(voices.length,0);
  ui.effectPlay.onclick();await settle();
  assert.equal(voices.length,1);
  ui.muteSound.onclick();
  assert.ok(voices[0].stopped);
  assert.equal(ui.effectPlay.disabled,true);
  ui.effectPlay.onclick();await settle();
  assert.equal(voices.length,1);
  ui.muteSound.onclick();
  assert.equal(ui.effectPlay.disabled,false);
  ui.effectsVolume.value=0;ui.effectsVolume.oninput();
  assert.equal(ui.effectPlay.disabled,true);
  ui.effectNext.onclick();await settle();
  assert.equal(voices.length,1);
});


test('A failed effects download retries on the next action without replaying missed cues',async()=>{
  let attempts=0;
  const {api,ui,voices}=soundPanel(undefined,async file=>{
    if(file==='effects.mp3' && ++attempts===1)return {ok:false};
    return {ok:true,arrayBuffer:async()=>file};
  });
  api.setJourney('light');
  await Promise.all([api.play(['roll']),api.play(['move'])]);
  assert.equal(attempts,1);
  assert.equal(voices.length,0);
  assert.equal(ui.soundNotice.hidden,false);
  await api.play(['give']);
  assert.deepEqual(voices.map(v=>v.slice),expected('give'));
  assert.equal(ui.soundNotice.hidden,true);
  assert.equal(ui.soundNotice.textContent,'');
  await api.play(['roll']);
  assert.equal(attempts,2);
});

test('Failed previews restore music and wait for a fresh choice before retrying',async()=>{
  let attempts=0;
  const {api,ui,voices,themes}=soundPanel(undefined,async file=>{
    if(file==='effects.mp3' && ++attempts<=2)throw Error('offline');
    return {ok:true,arrayBuffer:async()=>file};
  });
  api.setJourney('light');await settle();
  assert.equal(attempts,1);
  await ui.effectPlay.onclick();await settle();
  assert.equal(attempts,2);
  assert.equal(ui.soundNotice.hidden,false);
  assert.equal(voices.length,0);
  assert.ok(themes.at(-1).output.output.gain.value>0);
  assert.equal(ui.effectPlay.textContent,'Play');
  await ui.effectNext.onclick();
  assert.equal(attempts,3);
  assert.equal(ui.soundNotice.hidden,true);
  assert.deepEqual(voices.map(v=>v.slice),expected('reroll'));
});

test('Recovering effects leaves an unrelated music error visible',async()=>{
  let attempts=0;
  const {api,ui,voices}=soundPanel(undefined,async file=>{
    if(file!=='effects.mp3'||++attempts===1)throw Error('offline');
    return {ok:true,arrayBuffer:async()=>file};
  });
  await api.play(['roll']);
  await api.play(['take']);
  assert.deepEqual(voices.map(v=>v.slice),expected('take'));
  assert.equal(ui.soundNotice.hidden,false);
  assert.match(ui.soundNotice.textContent,/unavailable/);
});

test('Returning to the game retries a failed theme without replaying missed effects',async()=>{
  let attempts=0;
  const {document,themes,voices}=soundPanel(new Map(),async file=>{
    if(file==='journey.mp3' && ++attempts===1)return {ok:false};
    return {ok:true,arrayBuffer:async()=>file};
  });
  await settle();
  assert.equal(attempts,1);
  assert.equal(themes.length,0);
  document.visibilitychange();await settle();
  assert.equal(attempts,2);
  assert.equal(themes.length,1);
  assert.equal(voices.length,0);
  document.visibilitychange();await settle();
  assert.equal(attempts,2);
});


test('A successful audio retry clears only the recovered context warning',async()=>{
  for(const missingEffect of [false,true]){
    let retry=false;
    const {document,ui,api}=soundPanel(new Map(),async file=>({
      ok:!missingEffect || file!=='effects.mp3',arrayBuffer:async()=>file,
    }),async function(){
      if(!retry)throw Error('temporary audio interruption');
      this.state='running';
    });
    document.pointerdown();
    await api.play(['take']);
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ui.soundNotice.hidden,false);
    retry=true;
    document.click();
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(ui.soundNotice.hidden,!missingEffect);
  }
});
