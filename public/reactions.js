// A reaction is a short-lived visual event. Keep it separate from the game
// commands, prediction queue, undo history, and saved room state.
window.CelestialReactions=(()=>{
  'use strict';
  const menu=$('reactionMenu'),layer=$('reactionLayer');
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const face='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="1.6"><path d="M20.8 10A9 9 0 1 1 14 3.2M8.3 14a4.4 4.4 0 0 0 7.4 0M9 9v1m5.7-1v1"/><path fill="currentColor" stroke="none" d="m19 1 1.1 3 3 1.1-3 1.1-1.1 3-1.1-3-3-1.1 3-1.1z"/></svg>';
  // Original little pixel marks, shared by each reaction portrait and its callout.
  const choices=[
    ['thanks','Thank you!','#ff8599',
      '<path d="M2 4h2V3h3v1h2V3h3v1h2v2h1v3h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1H6v-1H5v-1H4v-1H3v-1H2V9H1V6h1z"/><path fill="#ffdee0" d="M3 6h1V5h2v1H5v1H4v1H3z"/><path fill="#db436f" d="M9 12h2v-2h2V8h2v1h-1v1h-1v1h-1v1h-1v1h-1v1H9v1H7v-1h2z"/>'],
    ['cheer','Well played!','#ffd06e',
      '<path d="M6 1h2v3h1v2h2v1h3v2h-3v1H9v2H8v3H6v-3H5v-2H3V9H0V7h3V6h2V4h1zM13 0h1v2h2v1h-2v2h-1V3h-2V2h2zM13 12h1v1h1v1h-1v1h-1v-1h-1v-1h1z"/><path fill="#fffadc" d="M6 5h2v2h2v2H8v2H6V9H4V7h2z"/>'],
    ['ohno','Oh no!','#ffac71',
      '<path d="M2 2h4v4H5v4H3V6H2zM3 12h3v3H3zM10 1h4v4h-1v3h-1v2H9V6h1zM9 12h3v3H9z"/><path fill="#fff4cf" d="M3 2h1v4H3zM11 1h1v4h-1z"/>'],
    ['phew','That was close!','#78dfff',
      '<path d="M8 1h1v2h1v2h1v2h1v1h1v2h1v3h-1v1h-1v1H5v-1H4v-1H3v-3h1V8h1V7h1V5h1V3h1z"/><path fill="#45a6ee" d="M12 9h1v1h1v3h-1v1h-1v1H6v-1h4v-1h2z"/><path fill="#e1ffff" d="M6 8h1v2H6v2H5v-2h1zM2 2h1v1h1v1H3v1H2V4H1V3h1z"/>'],
    ['help','A little help?','#d5abff',
      '<path d="M5 1h6v1h2v2h1v3h-1v1h-2v1H9v2H6V8h1V7h2V6h1V4H6v2H3V3h1V2h1zM6 12h3v3H6z"/><path fill="#fff1ff" d="M5 2h4v1H5zM4 3h1v2H4zM6 12h1v1H6z"/>'],
    ['withyou','I’m with you.','#7be6ca',
      '<path d="M6 0h4v1h1v3h1v1h2v2h-1v6h1v1h-3v1H5v-1H2v-1h1V7H2V5h2V4h1V1h1z"/><path fill="#1b766f" d="M7 1h2v2H7zM4 6h8v7H4z"/><path fill="#ffc056" d="M5 7h6v5H5z"/><path fill="#ffffd3" d="M7 6h2v2h1v3H9v1H7v-1H6V8h1zM0 8h2v1H0zM14 8h2v1h-2z"/>']
  ];
  const mark=([,,color,art])=>'<svg class="reactionMark" aria-hidden="true" viewBox="0 0 16 16" fill="'+color+'" shape-rendering="crispEdges">'+art+'</svg>';
  const active=new Map(),duration=2600;
  const peak={thanks:.40,cheer:.47,ohno:.13,phew:.40,help:.54,withyou:.50};
  let owner,trigger,highlighted,frameId=0,previewId=0;
  let locked=false,checkingScene=false;
  const effects=new Set();
  const sky=()=>document.body.classList.contains('is-world');
  const isOpen=()=>!menu.hidden;
  const isPlaying=()=>!locked && !window.JourneyPause?.active() && s && !mainTable.hidden && !lesson && s.phase!=='end' && (!online || online.match) &&
    !['editing','cleanSky','starFlight'].some(key=>document.body.classList.contains(key));
  const skin=i=>window.CelestialWorld.styleFor(i);
  function paint(canvas,i,kind,u,mini=false){
    const g=canvas.getContext('2d');
    g.clearRect(0,0,canvas.width,canvas.height);
    drawTraveler(g,canvas.width/2,mini?83:canvas.height-4,mini?80:canvas.height*.76,
      kind?u*2.6:1,1,1,skin(i),null,false,kind?{kind,u}:null);
  }
  function wire(button){
    if(!button || button.onclick)return;
    button.innerHTML=face;
    button.setAttribute('aria-label','Reactions');
    button.setAttribute('aria-keyshortcuts','R');
    button.setAttribute('aria-controls','reactionMenu');
    button.setAttribute('aria-haspopup','dialog');
    button.setAttribute('aria-expanded','false');
    button.onclick=()=>isOpen()?close():open(button);
  }
  function close(refocus=false){
    if(!isOpen())return;
    if(previewId)window.cancelAnimationFrame?.(previewId);
    previewId=0;
    menu.hidePopover?.();
    menu.hidden=true;
    highlighted=null;
    trigger.setAttribute('aria-expanded','false');
    if(refocus)window.CelestialControls.focusEntry(trigger,{preventScroll:true});
  }
  function select(i){
    owner=i;
    const name=$('reactionWho');
    const label=who(i),base=s.p[i].name;
    name.setAttribute('aria-label',label);name.style.color=colors[i];
    if(label===base)name.textContent=label;
    else name.innerHTML='<bdi>'+esc(base)+'</bdi><bdi>'+esc(label.slice(base.length))+'</bdi>';
    for(const el of menu.querySelectorAll('[data-speaker]'))el.setAttribute('aria-pressed',String(+el.dataset.speaker===i));
    for(const b of menu.querySelectorAll('[data-react]'))paint(b.querySelector('canvas'),i,b.dataset.react,peak[b.dataset.react]);
  }
  function highlight(card){
    if(card===highlighted)return;
    highlighted?.classList.remove('selectedReaction');
    highlighted=card;
    card.classList.add('selectedReaction');
  }
  function steer(key){
    const cards=[...menu.querySelectorAll('[data-react]')];
    const index=cards.indexOf(highlighted);
    const row=Math.floor(index/3),col=index%3;
    const dx=key==='a'||key==='arrowleft'?-1:key==='d'||key==='arrowright'?1:0;
    const next=dx?row*3+(col+dx+3)%3:(1-row)*3+col;
    highlight(cards[next]);
    highlighted.focus({preventScroll:true});
  }
  function position(){
    if(!isOpen())return;
    const rect=trigger.getBoundingClientRect();
    menu.style.left=Math.max(8,Math.min(innerWidth-menu.offsetWidth-8,rect.left+rect.width/2-menu.offsetWidth/2))+'px';
    menu.style.top=Math.max(6,Math.min(rect.bottom+9,innerHeight-menu.offsetHeight-8))+'px';
  }
  function open(button){
    if(!isPlaying() || m.open || $('opening').open || !button || button.hidden || button.disabled)return;
    const seats=s.p.map((_,i)=>i).filter(controls);
    if(!seats.length)return;
    const sound=$('soundPanel');
    if(sound.hidePopover && sound.matches(':popover-open'))sound.hidePopover();
    trigger=button;
    menu.innerHTML='<div class="reactionHeading"><div><span>React as</span><b id="reactionWho" aria-live="polite"></b></div>'+
      (seats.length>1?'<div class="reactionSpeakers" role="group" aria-label="Choose a traveler">'+seats.map(i=>
        '<button type="button" data-speaker="'+i+'" aria-label="React as '+esc(who(i))+'" aria-keyshortcuts="'+(i+1)+'" style="--tint:'+colors[i]+'">'+
        '<canvas width="74" height="67" aria-hidden="true"></canvas></button>').join('')+'</div>':'')+
      '<button type="button" id="reactionClose" aria-label="Close reactions">×</button></div>'+
      '<div class="reactionChoices" role="group" aria-label="Choose a reaction with W A S D and send with F">'+choices.map(c=>
        '<button type="button" data-react="'+c[0]+'" style="--tone:'+c[2]+'"><span><canvas width="160" height="148" aria-hidden="true"></canvas>'+mark(c)+'</span>'+c[1]+'</button>').join('')+'</div>'+
      '<div class="reactionNotice" role="status" hidden></div>';
    $('reactionClose').onclick=()=>close(true);
    for(const b of menu.querySelectorAll('[data-speaker]')){
      const i=+b.dataset.speaker;
      paint(b.querySelector('canvas'),i,null,0,true);
      b.onclick=()=>select(i);
    }
    const cards=[...menu.querySelectorAll('[data-react]')];
    for(const b of cards){
      b.onfocus=()=>highlight(b);
      b.onpointermove=e=>{if(e.pointerType==='mouse')highlight(b)};
      b.onclick=()=>{
        if(!isPlaying() || !controls(owner))return close();
        if(online && !window.sendRoomReaction?.(owner,b.dataset.react)){
          const note=menu.querySelector('.reactionNotice');
          note.textContent='Couldn’t send yet. Try again in a moment.';note.hidden=false;
          return;
        }
        receive(owner,b.dataset.react);
        close(true);
      };
    }
    select(seats.includes(s.a)?s.a:seats[0]);
    menu.hidden=false;
    menu.showPopover?.();
    button.setAttribute('aria-expanded','true');
    position();
    highlight(cards[0]);
    cards[0].focus({preventScroll:true});
    if(!reduced.matches){
      const start=performance.now();
      let tick=-1;
      function show(now){
        if(!isOpen() || !cards[0].isConnected)return;
        const step=Math.floor((now-start)/66);
        if(step!==tick){
          tick=step;
          cards.forEach(b=>paint(b.querySelector('canvas'),owner,b.dataset.react,
            ((now-start)/3000+peak[b.dataset.react])%1));
        }
        previewId=requestAnimationFrame(show);
      }
      previewId=requestAnimationFrame(show);
    }
  }
  // Use the actual animation lifetime, including cancellation on Undo or a
  // view change. Ambient loops, orbiting stars and manual pans don't count.
  function track(animation){
    if(!animation?.finished || effects.has(animation) || animation.playState==='finished' ||
       animation.playState==='idle' || animation.effect?.getTiming?.().iterations===Infinity)return;
    effects.add(animation);
    const done=()=>{effects.delete(animation);sync()};
    animation.finished.then(done,done);
    sync();
  }
  function sync(){
    const moving=!mainTable.hidden && window.CelestialWorld?.scriptedAnimation?.();
    if(moving && !checkingScene){
      checkingScene=true;
      const check=()=>{
        if(!mainTable.hidden && window.CelestialWorld?.scriptedAnimation?.())return requestAnimationFrame(check);
        checkingScene=false;
        sync();
      };
      requestAnimationFrame(check);
    }
    locked=!!(moving || travelPending() || effects.size || $('opening').open ||
      document.querySelector('.stage[data-casting]'));
    const enabled=!lesson && s.phase!=='end' && s.p.some((_,i)=>controls(i));
    for(const b of [$('tableReact'),$('hud-react')])if(b){
      wire(b);b.hidden=!enabled;b.disabled=locked;
      b.setAttribute('aria-label',locked?'Reactions available after the animation':'Reactions');
    }
    if(isOpen() && (!enabled || !controls(owner) || trigger!==(sky()?$('hud-react'):$('tableReact'))))close();
    if(!enabled || locked)clear();
  }
  function clear(){
    close();
    for(const e of active.values())e.bubble.remove();
    active.clear();
  }
  // Skyward paints the gesture into the traveler's normal sprite pass.
  function pose(i){
    const e=active.get(i);
    if(!e || reduced.matches)return null;
    const u=(performance.now()-e.start)/duration;
    return u<1?{kind:e.kind,u}:null;
  }
  function receive(i,kind){
    const c=choices.find(row=>row[0]===kind);
    if(!c || !Number.isInteger(i) || !isPlaying() || !s.p[i] || document.hidden)return;
    active.get(i)?.bubble.remove();
    const bubble=document.createElement('div');
    bubble.className='reactionBubble';
    bubble.style.setProperty('--tone',c[2]);
    bubble.style.setProperty('--tint',colors[i]);
    bubble.innerHTML='<canvas width="112" height="112" aria-hidden="true"></canvas>'+mark(c)+
      '<div><b>'+esc(who(i))+'</b><span>'+c[1]+'</span></div>';
    bubble.setAttribute('aria-label',who(i)+' says '+c[1]);
    layer.append(bubble);
    const start=performance.now();
    active.set(i,{kind,start,bubble});
    if(!frameId)frameId=requestAnimationFrame(place);
  }
  function tableTarget(i){
    const token=document.querySelector('.board .trail [data-traveler="'+i+'"]');
    const rect=token?.getBoundingClientRect(),board=document.querySelector('.board')?.getBoundingClientRect();
    if(!rect || !board || rect.left<board.left || rect.right>board.right)return null;
    return {x:rect.left+rect.width/2,y:rect.top,size:0};
  }
  // Stack simultaneous speech without moving the camera. If a speaker is
  // outside the view, a named animated portrait carries their reaction.
  function place(now){
    frameId=0;
    if(!isPlaying() || document.hidden){clear();return}
    const used=[];
    for(const [i,e] of active){
      const {kind,bubble:b}=e,u=Math.max(0,(now-e.start)/duration);
      if(u>=1 || !s.p[i]){b.remove();active.delete(i);continue}
      const target=sky()?window.CelestialWorld.reactionTarget(i):tableTarget(i);
      const off=!target || target.x<0 || target.x>innerWidth || target.y<50 || target.y>innerHeight+target.size*.3;
      const portrait=off || !sky() || reduced.matches;
      b.classList.toggle('showFace',portrait);
      if(portrait)paint(b.querySelector('canvas'),i,kind,reduced.matches?peak[kind]:u);
      const w=b.offsetWidth,h=b.offsetHeight;
      const x=off?innerWidth*.5:target.x;
      const left=Math.max(6,Math.min(innerWidth-w-6,x-w/2));
      let top=off?innerHeight*.32:target.y-target.size*(kind==='cheer'?1.32:1.17)-h-15;
      top=Math.max(8,Math.min(innerHeight-h-8,top));
      const collides=y=>used.some(q=>left<q.right+4 && left+w>q.left-4 && y+h>q.top-5 && y<q.bottom+5);
      if(collides(top)){
        const first=top;
        while(top>=8 && collides(top))top-=h+6;
        if(top<8){
          top=first;
          while(top+h<innerHeight-8 && collides(top))top+=h+6;
          top=Math.min(top,innerHeight-h-6);
        }
      }
      used.push({top,left,right:left+w,bottom:top+h});
      b.style.setProperty('--tail',Math.max(14,Math.min(w-14,x-left))+'px');
      b.classList.toggle('away',off);
      b.style.transform='translate('+Math.round(left)+'px,'+Math.round(top)+'px)';
      b.style.opacity=reduced.matches?'1':String(Math.min(1,u*14,(1-u)*7));
    }
    if(active.size)frameId=requestAnimationFrame(place);
  }
  window.addEventListener('keydown',e=>{
    if(e.isComposing || e.altKey || e.metaKey || e.ctrlKey || e.target?.isContentEditable ||
       e.target?.matches?.('input,textarea,select,[role=textbox]'))return;
    const key=e.key.toLowerCase();
    if(key==='r' && !e.repeat && isPlaying() && !m.open && !$('opening').open){
      e.preventDefault();e.stopPropagation();
      if(isOpen())close(true);else open(sky()?$('hud-react'):$('tableReact'));
    }else if(isOpen()){
      // Keep board numbering, even if a room assigns this player seats 1 and 3.
      if(/^[1-4]$/.test(key)){
        e.preventDefault();
        if(!e.repeat)menu.querySelector('[data-speaker="'+(+key-1)+'"]')?.click();
      }else if(['w','a','s','d','arrowleft','arrowright','arrowup','arrowdown'].includes(key)){
        e.preventDefault();
        if(!e.repeat)steer(key);
      }else if(key==='f'){
        e.preventDefault();
        if(!e.repeat)highlighted?.click();
      }else if(key==='escape'){e.preventDefault();close(true)}
      else if(key===' ' || (key==='enter' && !menu.contains(e.target)))e.preventDefault();
      e.stopPropagation();
    }
  },true);
  window.addEventListener('pointerdown',e=>{
    if(isOpen() && !menu.contains(e.target) && !trigger.contains(e.target))close();
  },true);
  window.addEventListener('resize',position);
  menu.addEventListener('toggle',e=>{
    if(e.newState==='closed' && !menu.matches(':popover-open'))close();
  });
  document.addEventListener('visibilitychange',()=>{if(document.hidden)clear()});
  if(typeof MutationObserver!=='undefined')new MutationObserver(()=>{if(mainTable.hidden)clear()})
    .observe(mainTable,{attributes:true,attributeFilter:['hidden']});
  return {sync,track,pose,receive,isOpen,close};
})();
