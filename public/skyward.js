// The in-world interface. All actions are routed to existing legal decisions.
// No copy of a hand or a hidden card lives outside the authoritative game.
(() => {
  'use strict';
  const run=(fn)=>{closeDialog();fn()};
  const svg=d=>'<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>';
  const icon={
    menu:svg('<path d="M5 9h22M5 16h12m7 0h3M5 23h22M20.5 13l2 3-2 3-2-3z"/>'),
    map:svg('<path d="M3 9l9-4 8 4 9-4v18l-9 4-8-4-9 4zM12 5v18m8-14v18"/><path d="M6 16l3-2m5-1 4 3m5 0 3-3" stroke-dasharray="1 2"/>'),
    sky:svg('<circle cx="16" cy="16" r="11.5" stroke-dasharray="1 3"/><path d="M16 1l3.1 11.9L31 16l-11.9 3.1L16 31l-3.1-11.9L1 16l11.9-3.1zM7 7l5 3m13-3-5 3M7 25l5-3m13 3-5-3"/><circle cx="16" cy="16" r="2.5" fill="currentColor"/>'),
    sun:svg('<circle cx="16" cy="16" r="7"/><path d="M16 1v5m0 20v5M1 16h5m20 0h5M6 6l3 3m14 14 3 3M6 26l3-3m14-14 3-3"/>'),
    moon:svg('<path d="M17 3A13 13 0 1 0 29 20 12 12 0 0 1 17 3Z"/><path d="M24 4v9m-4-4.5h8"/>'),
    guides:svg('<path d="M4 7q7-2 12 3 6-5 12-3v18q-6-2-12 2-5-4-12-2ZM16 10v17M7 12l6 2M7 17l6 2m6-6 5-2"/>'),
    pin:svg('<path d="m18 3 11 11-4 1-7 5-1 6L6 15l6-1 5-7zM11.5 20.5 3 29"/>'),
    row:svg('<path d="M2 9h5v14H2zm8 0h5v14h-5zm8 0h5v14h-5zm8 0h5v14h-5z"/>'),
    grid:svg('<path d="M4 4h10v10H4zm14 0h10v10H18zM4 18h10v10H4zm14 0h10v10H18z"/>'),
    stack:svg('<path d="M6 3h20v6H6zm0 10h20v6H6zm0 10h20v6H6z"/>'),
    send:svg('<path d="M3 16h25m-9-9 9 9-9 9"/><path d="m9 10 4 6-4 6"/>'),
    swap:svg('<path d="M4 10h23l-6-6M28 22H5l6 6"/>'),
    pick:svg('<path d="M5 25q11 5 22 0M16 21V4l-8 8m8-8 8 8"/>'),
    leave:svg('<path d="M5 25q11 5 22 0M16 3v17l-8-8m8 8 8-8"/>'),
    nearby:svg('<path d="m2 18 4-2 4 2-4 2zM10 16l6-3 6 3-6 3zM22 14l4-2 4 2-4 2zM10 19l6 3 6-3M5 23l1 .5 1-.5M25 19l1 .5 1-.5"/>'),
    closeUp:svg('<path d="m5 16 11-6 11 6-11 6zM5 20l11 6 11-6M5 10V5h5m12 0h5v5"/>'),
    view:svg('<path d="M2 16Q16-3 30 16 16 35 2 16Z"/><circle cx="16" cy="16" r="6"/><circle cx="16" cy="16" r="2" fill="currentColor"/>'),
    center:svg('<circle cx="16" cy="16" r="10"/><circle cx="16" cy="16" r="3"/><path d="M16 1v7M16 24v7M1 16h7M24 16h7"/>'),
    back:svg('<path d="M12 6L3 15l9 9M3 15h15q11 0 11 11"/>')
  };
  const byX=x=>document.querySelector('.board .tile[data-x="'+x+'"]');
  const sceneOn=()=>document.body.classList.contains('is-world') && !mainTable.hidden;
  let hud,current,styles,camera=false;
  const cbutton=(name,title)=>'<button id="hud-'+name+'" title="'+title+'" aria-label="'+title+'">'+icon[name]+'</button>';
  function paintPortraits(root){
    for (const c of root.querySelectorAll('canvas[data-face]')) {
      const i=Number(c.dataset.face), pen=c.getContext('2d');
      pen.clearRect(0,0,96,96);
      drawTraveler(pen,46,120,114,1,1,1,styles[i]);
    }
  }
  function portrait(i,selected,pinned=false){
    const p=s.p[i], ready=p.h.some(g=>mayPlay() && !architectPick && canUse(g,i));
    const seat=document.querySelector('.seat.i'+i);
    const glowing=lesson ? !!seat?.querySelector('.lessonTarget') : ready;
    const cls='faceKey'+(glowing?' lit':'');
    const art='<canvas width="96" height="96" data-face="'+i+'" aria-hidden="true"></canvas>'+
      '<span class="pipsHeld">'+Array.from({length:p.h.length},()=>'<i></i>').join('')+'</span>';
    // The roster has one control per traveler. Only the book needs portrait buttons.
    if(selected==null)return '<span class="'+cls+'" aria-hidden="true">'+art+(pinned?icon.pin:'')+'</span>';
    return '<button class="'+cls+'" data-person="'+i+'" aria-pressed="'+
      (selected===i)+'" style="--tint:'+colors[i]+'" title="'+esc(who(i)+' · '+travelerLabel(i))+
      '" aria-label="'+esc(who(i))+' · '+travelerLabel(i)+' · Open Guides">'+art+'</button>';
  }
  function faces(root,selected){
    root.innerHTML=s.p.map((_,i)=>portrait(i,selected)).join('');
    paintPortraits(root);
    for(const b of root.querySelectorAll('[data-person]')) b.onclick=()=>guideBook(Number(b.dataset.person));
  }
  function party(){
    pocket();
  }
  // Camera choices belong to this viewer, never to the shared match.
  const pins=new WeakMap();
  const pinScope=()=>practice||(online && session)||mainTable;
  function cameraPin(){
    const seat=pins.get(pinScope());
    return !lesson && seat!=null && s.p[seat]?seat:null;
  }
  function viewer(){
    const actor=s.phase==='catch'?guardianOwner():s.a;
    if (!online) return actor>=0?actor:s.a;
    return [online.match?.decision,s.a,...s.p.keys()].find(i=>s.p[i] && controls(i));
  }
  function choosePin(){
    const set=i=>{
      if(camera)return setShot(closeShot,i);
      pins.set(pinScope(),i);
      pocket();
      window.CelestialWorld.focus();
    };
    const items=[
      ['Follow current turn',()=>set(null)],
      ...s.p.map((p,i)=>['Follow '+who(i),()=>set(i)])
    ];
    const selected=((camera?shotSeat:cameraPin())??-1)+1;
    overlay('Follow with camera','',items,items[selected][1]);
    m.querySelector('[data-way="0"]').classList.add('wideChoice');
    for(const button of m.querySelectorAll('[data-way]'))
      button.setAttribute('aria-pressed',String(+button.dataset.way===selected));
  }
  const cardAt=(i,j)=>document.querySelectorAll('.seat.i'+i+' .hand .gCard')[j];
  const enabled=button=>button && !button.disabled && !architectPick && mayPlay() &&
    (!lesson || button.classList.contains('lessonTarget'));
  const guideTitle=k=>'The '+gname(k);
  function heldGuide(i,k,j,viewed){
    const card=cardAt(i,j),ready=enabled(card) && card.classList.contains('use');
    const state=ready?'Ready':k===Guide.Fool?'Passive':i===s.a && usedGuide(k)?'Used':
      k===Guide.Guardian?'On a fall':k===Guide.Martyr?'On offer':i!==s.a?'On turn':
      s.phase==='before' && k<3?'After roll':'Held';
    return {
      label:guideTitle(k)+' · '+state,
      html:'<span class="partyGuide'+(viewed?' carriedGuide':'')+(ready?' ready':'')+
        '" data-held="'+k+'" data-holder="'+i+'">'+sigil(k)+
        '<span>'+esc(guideTitle(k))+'</span></span>'
    };
  }
  // Limit only the roster label. Keep a shared player's traveler number
  // visible and leave the full name in the Guide book and accessible label.
  const letters=typeof Intl.Segmenter==='function'?new Intl.Segmenter():null;
  function rosterName(name){
    const chars=letters?Array.from(letters.segment(name),c=>c.segment):Array.from(name);
    if(chars.length<=8)return name;
    const suffix=name.match(/ (?:[1-4]|\(#[1-4]\))$/)?.[0]||'';
    return chars.slice(0,7-suffix.length).join('').trimEnd()+'…'+suffix;
  }
  function pocket(){
    const focus=viewer(),pin=$('pinGuide'),root=$('companions');
    const pinned=cameraPin();
    pin.hidden=!!lesson;
    pin.setAttribute('aria-pressed',String(pinned!=null));
    pin.title=(pinned!=null?'Camera follows '+who(pinned)+' · Change focus':'Follow with camera')+' (C)';
    pin.setAttribute('aria-label',pin.title);
    pin.innerHTML=icon.pin;
    mainTable.style.setProperty('--travelers',s.p.length);
    root.innerHTML=s.p.map((p,i)=>{
      const turn=i===s.a && s.phase!=='end',viewed=i===focus;
      const full=who(i),name=rosterName(full);
      const hand=p.h.map((k,j)=>heldGuide(i,k,j,viewed));
      const caption=[full+'’s Guides',turn && 'Current turn',travelerStates[p.h.length].name,...hand.map(g=>g.label),
        i===pinned && 'Camera follows'].filter(Boolean).join(' · ');
      return '<button type="button" class="travelerLine'+(turn?' acting':'')+'" data-player="'+i+'"'+
        (viewed?' id="openGuides"':'')+(full!==name?' title="'+esc(full)+'"':'')+' style="--tint:'+colors[i]+'" aria-haspopup="dialog"'+
        ' aria-keyshortcuts="'+(i+1)+(viewed?' G':'')+'" aria-label="'+esc(caption)+'">'+portrait(i,null,i===pinned)+
        '<span class="companionText"><span class="reader">'+
        '<b>'+esc(name)+'</b>'+travelerStatus(i,true)+'</span>'+
        '<span class="lineHand" data-owner="'+i+'"'+(viewed?' id="carried"':'')+'>'+
        hand.map(g=>g.html).join('')+
        '</span></span></button>';
    }).join('');
    paintPortraits(root);
    for(const row of root.querySelectorAll('[data-player]'))row.onclick=()=>guideBook(+row.dataset.player);
  }
  // Rerolls and flips live on the dice, and the Wanderer's extra distance
  // is already a landing. Only independent powers need space in the grid.
  function actionName(k){
    if(k===Guide.Architect)return 'Swap Paths';
    if(k!==Guide.Shepherd)return;
    const send=transfers(true).length, ask=shepherdDonors().length;
    if(ask)return send?'Send or ask':'Ask for a Guide';
    if(send)return 'Send a Guide';
  }
  // Reuse the real buttons and their permission checks, including tutorial locks.
  // Off-turn Guardian/Martyr decisions already have their own central controls.
  function turnTools(stage,debut){
    // Guide actions mirror the hand. Move the actual turn controls so Space,
    // lesson targeting and the rules all operate on the visible buttons.
    if(!stage.querySelector('#turnTools')){
      const tools=document.createElement('section');
      tools.id='turnTools';
      tools.innerHTML='<div id="quickActions"></div>';
      stage.querySelector('h2').before(tools);
    }
    const list=$('quickActions'),owner=current;
    // A camera refresh may sync the same stage twice.
    const turn=stage.querySelector('.controls .turnAction, .controls .clearSky') ||
      list.querySelector('.turnAction, .clearSky');
    const catchChoices=s.phase==='catch' && turn
      ? [...stage.querySelectorAll('.controls button, #quickActions .catchChoice')].filter(b=>b!==turn) : [];
    list.innerHTML='';
    $('turnTools').hidden=true;
    if (debut || architectPick || !mayPlay() || s.phase==='end') return;
    const transferRow=document.createElement('div');
    transferRow.className='transferRow';
    // Keep transfers first for both visual order and keyboard navigation.
    list.append(transferRow);
    function add(key,title,caption,symbol,fn,learn=false){
      const btn=document.createElement('button');
      btn.dataset.option=key;
      btn.className='turnOption'+(learn?' lessonTarget':'');
      btn.title=key==='take' || key==='swap'?title+' '+caption.replace(/^The /,'the '):
        [caption,title].filter(Boolean).join(' · ');
      btn.setAttribute('aria-label',btn.title);
      btn.innerHTML=symbol+'<span>'+esc(title)+(caption?'<small>'+esc(caption)+'</small>':'')+'</span>';
      btn.onclick=()=>{if(current===owner && !travelPending() && !architectPick && mayPlay())fn()};
      (['give','take','swap','leave'].includes(key)?transferRow:list).append(btn);
    }
    function guideAction(key,label,k,fn,learn=false){
      add(key,label,guideTitle(k),sigil(k),fn,learn);
    }
    hand().forEach((k,j)=>{
      const b=cardAt(s.a,j);
      if(!enabled(b) || !b.classList.contains('use'))return;
      const label=actionName(k);
      if(label)guideAction('guide-'+k,label,k,()=>b.click(),!!lesson);
    });
    const gifts=s.phase==='offer'?offers():[];
    for(const b of stage.querySelectorAll('.controls.extra button')){
      if(!enabled(b))continue;
      if(b.classList.contains('offering')){
        const [i,k]=gifts.shift();
        const label=i===s.a?'Offer':'Ask '+rosterName(who(i));
        guideAction('offer-'+k,label,k,()=>b.click());
        continue;
      }
      const key=['borrow','give','take','swap','leave','keepWatch','stargaze'].find(c=>b.classList.contains(c));
      if(key==='stargaze'){
        add(key,'Stargaze',pathName(Path.Observatory),icon.sky,()=>b.click());
      }else if(key==='keepWatch'){
        add(key,'Keep watch',pathName(Path.BeaconHill),icon.sun,()=>b.click());
      }else if(key==='borrow'){
        const k=s.slot[here()],label=actionName(k);
        if(label)guideAction(key,label,k,()=>b.click(),!!lesson);
      }else{
        const symbol={give:icon.send,take:icon.pick,leave:icon.leave,swap:icon.swap}[key];
        if(key==='take' || key==='swap'){
          add(key,key==='take'?'Take':'Swap with',guideTitle(s.slot[here()]),symbol,()=>b.click(),!!lesson);
        }else add(key||'extra',b.textContent,'',symbol||icon.guides,()=>b.click(),!!lesson);
      }
    }
    if(enabled(turn)){
      for(const choice of catchChoices){
        choice.remove();
        choice.classList.add('turnOption','catchChoice');
        list.append(choice);
      }
      turn.remove();
      turn.classList.add('turnOption');
      turn.dataset.option=turn.classList.contains('clearSky')?'clearSky':
        s.phase==='offer' || s.phase==='catch'?'back':'endTurn';
      list.append(turn);
    }
    if(!transferRow.children.length)transferRow.remove();
    const count=list.querySelectorAll('button').length;
    $('turnTools').hidden=!count;
    $('turnTools').setAttribute('aria-label',who()+'’s actions · '+count);
  }
  // Both decisions look across the board to the traveler asking for help.
  function shepherdReply(seat,question,options){
    pop('The Shepherd',
      '<div id="shepherdTarget"><strong style="color:'+colors[seat]+'">'+esc(who(seat))+
      '</strong></div>'+
      '<div id="shepherdChoice" data-seat="'+seat+'"><div class="shepherdPrompt">'+esc(question)+'</div>'+
      '<div id="shepherdActions" role="group" aria-label="'+esc(question)+'">'+
      options.map(([label,,g],i)=>'<button type="button" class="choice" data-way="'+i+'">'+
        (g==null?'':sigil(g))+'<span>'+esc(label)+'</span></button>').join('')+'</div></div>');
    const choices=$('shepherdActions');
    for(const b of choices.querySelectorAll('button'))b.onclick=()=>{
      if(m.open && choices===$('shepherdActions'))options[+b.dataset.way][1]();
    };
    window.CelestialWorld.layout();
    m.addEventListener('close',window.CelestialWorld.layout,{once:true});
  }
  // Only the donor borrows the lens. A presence update must never reset
  // their choice or reopen a dismissed request over the Room controls.
  function checkShepherdRequest(){
    const match=online?.match;
    if(match?.prompt?.kind!=='request' || match.decision!==match.prompt.to ||
       !controls(match.decision) || !session || !sceneOn())return;
    if(online.hostCheck?.action==='keepHost'){
      delete session.shepherdShown;
      return;
    }
    if(session.shepherdShown===online.revision || pausedTraveler() || travelPending() ||
       sending?.action?.name==='respond')return;
    const dialog=m.open?m:$('opening');
    if(dialog.open){
      dialog.addEventListener('close',checkShepherdRequest,{once:true});
      return;
    }
    const sound=$('soundPanel');
    if(sound?.hidePopover && sound.matches(':popover-open'))sound.hidePopover();
    window.CelestialReactions?.close();
    session.shepherdShown=online.revision;
    answerShepherd(match.decision,true);
  }
  // A room action closes its dialog before the server acknowledges it.
  // Hold the last subject through that gap without touching the follow pin.
  function waitingForShepherd(){
    if(!online?.match)return null;
    const prompt=online.match.prompt,action=sending?.action;
    if(controls(s.a)){
      if(prompt?.kind==='request')return prompt.to;
      if(action?.name==='requestGuide')return action.args.length===1?action.args[0]:s.a;
    }
    if(prompt?.kind==='request' && controls(prompt.to) && action?.name==='respond' && action.args[0])return s.a;
    return null;
  }
  // Both transfers use the same portraits and camera. The rules decide
  // who can receive a gift and whether the Shepherd can ask in return.
  function transferMenu(shepherd=false,preferred=null){
    const gifts=transfers(shepherd),donors=shepherd?shepherdDonors():[];
    const seats=s.p.map((_,i)=>i).filter(i=>donors.includes(i) || gifts.some(([to])=>to===i));
    if(!seats.length || !mayPlay() || travelPending() || pausedTraveler())return;
    const actor=s.a,turn=s.turn;
    const faces=seats.map(i=>
      '<button type="button" data-reach="'+i+'" style="--tint:'+colors[i]+'" aria-label="'+
      esc(who(i)+' · '+travelerLabel(i))+'">'+portrait(i,null)+
      '<span class="reachName">'+esc(rosterName(who(i)))+'</span></button>').join('');
    const prompt=lesson?.current?.prompt;
    pop(shepherd?'The Shepherd':'Give Guide',
      '<div id="shepherdTarget" aria-live="polite" aria-atomic="true"></div>'+
      '<div id="shepherdChoice">'+(prompt?'<p>'+esc(prompt)+'</p>':'')+
      '<div id="shepherdHand" class="shepherdPrompt" aria-live="polite"></div>'+
      '<div class="reachFaces" role="group" aria-label="Choose a traveler" aria-keyshortcuts="A D ArrowLeft ArrowRight">'+
      (seats.length>1?'<kbd aria-hidden="true">A</kbd>'+faces+'<kbd aria-hidden="true">D</kbd>':faces)+
      '</div><div id="shepherdActions"></div></div>');
    const picker=$('shepherdChoice'),target=$('shepherdTarget'),actions=$('shepherdActions');
    const buttons=[...picker.querySelectorAll('[data-reach]')];
    paintPortraits(picker);
    let index=0;
    const valid=()=>m.open && picker===$('shepherdChoice') && !picker.inert &&
      s.a===actor && s.turn===turn && !travelPending() && !pausedTraveler();
    if(online && !shepherd){
      picker.refreshGift=()=>{
        if(!m.open || picker!==$('shepherdChoice'))return;
        if(s.a!==actor || s.turn!==turn || pausedTraveler())return closeDialog();
        const offer=online?.match?.prompt;
        if(!offer)return transferMenu(false,seats[index]);
        if(offer.kind!=='gift' || offer.shepherd || !controls(actor))return closeDialog();
        waitForAnswer(offer.to,offer.guide,true);
      };
    }
    function waitForAnswer(i,g,remote){
      m.onkeydown=null;
      for(const b of buttons)b.disabled=true;
      const request=remote?'Waiting for '+who(i)+' to accept the '+gname(g)+'…':
        who(i)+', accept the '+gname(g)+' from '+who(actor)+'?';
      $('shepherdHand').textContent=request;
      actions.replaceChildren();
      const reply=(label,action)=>{
        const b=document.createElement('button');
        b.type='button';
        b.className='choice';
        b.textContent=label;
        b.onclick=()=>{if(valid() && b.parentNode===actions)action()};
        actions.append(b);
      };
      if(remote)reply('Withdraw offer',()=>play('withdraw'));
      else{
        reply('Accept',()=>play('give',i,g,shepherd));
        reply('Decline',()=>transferMenu(shepherd,i));
      }
      focusChoiceHeading();
    }
    function giveTo(i,g){
      const count=s.localPlayers?.length;
      if(!online && count>1){
        const owners=localSeats(count,s.localExtra);
        if(owners[actor]!==owners[i])return waitForAnswer(i,g,false);
      }
      play('give',i,g,shepherd);
    }
    function select(next,focusAction){
      index=next;
      const i=seats[index],name=esc(who(i)),held=s.p[i].h;
      picker.dataset.seat=String(i);
      buttons.forEach((b,j)=>{
        b.setAttribute('aria-pressed',String(j===index));
        b.tabIndex=j===index?0:-1;
      });
      target.innerHTML='<strong style="color:'+colors[i]+'">'+name+'</strong>';
      $('shepherdHand').innerHTML=held.length
        ? held.map(g=>'<span>'+sigil(g)+esc(guideTitle(g))+'</span>').join('') : 'Lost';
      actions.replaceChildren();
      function option(label,description,art,commit){
        const b=document.createElement('button');
        b.type='button';
        b.className='choice';
        b.setAttribute('aria-label',description);
        b.innerHTML=art+'<span>'+label+'</span>';
        b.onclick=()=>{
          if(valid() && b.parentNode===actions && seats[index]===i && mayPlay())commit();
        };
        actions.append(b);
      }
      for(const [to,g] of gifts)if(to===i){
        const label=(shepherd?'Send the ':'Give the ')+gname(g);
        option(label,label+' to '+who(i),sigil(g),()=>giveTo(i,g));
      }
      if(donors.includes(i))option('Ask for a Guide','Ask '+who(i)+' for a Guide',icon.pick,()=>askForGuide(i));
      window.CelestialWorld.layout();
      (focusAction?actions.firstChild:buttons[index]).focus({preventScroll:true});
    }
    buttons.forEach((b,j)=>b.onclick=()=>select(j,true));
    modalStepKeys(step=>{
      if(valid())select((index+step+seats.length)%seats.length,true);
    });
    m.addEventListener('close',window.CelestialWorld.layout,{once:true});
    select(Math.max(0,seats.indexOf(preferred)),false);
  }
  function guideBook(i=viewer(),peek=true){
    if (travelPending() || !current || !s.p[i]) return;
    const p=s.p[i];
    const count=s.localPlayers?.length;
    const owner=count===2 || count===3 ? localSeats(count,s.localExtra)[i]+1 : null;
    if(peek && cameraPin()==null)window.CelestialWorld.followTraveler(i);
    const seat=document.querySelector('.seat.i'+i);
    const real=[...seat.querySelectorAll('.hand .gCard')];
    const content=p.h.map((g,j)=>{
      const disabled=architectPick || real[j]?.disabled;
      const usable=!disabled && mayPlay() && canUse(g,i);
      const name=esc(guideTitle(g));
      const details=sigil(g)+'<strong>'+name+'</strong><small id="timing'+j+'">'+esc(guides[g][1])+'</small>'+
        '<span id="effect'+j+'">'+esc(guideEffect(g,i))+'</span>'+
        '<span id="note'+j+'" class="guideNote">'+esc(guideNotes[g])+'</span>';
      if(usable)return '<button type="button" class="guideLeaf usable" data-hand="'+j+'"'+
        ' aria-label="Use '+name+'" aria-describedby="timing'+j+' effect'+j+' note'+j+'">'+details+'</button>';
      return '<article class="guideLeaf">'+details+
        '<span class="guideReason">'+guideReason(g,i)+'</span>'+
        '<button type="button" class="guideAbout" data-hand="'+j+'" '+(disabled?'disabled ':'')+
        'aria-label="About this Guide · '+name+'">About this Guide</button></article>';
    }).join('');
    pop('<span style="color:'+colors[i]+'">'+esc(who(i))+'</span>’s Guides',
      '<div id="bookFaces" role="navigation" aria-label="Browse travelers" aria-keyshortcuts="1 2 3 4 G A D ArrowLeft ArrowRight"></div>'+
      '<div class="bookPlace">'+travelerStatus(i)+(owner?'<small>Player '+owner+'</small>':'')+
      '<button id="visitFoot">'+esc(boardLoc(p.x))+' ›</button></div>'+
      '<div class="bookHand">'+(content||'<p class="emptyHand">No Guide walks beside you. Find one on a Dark Path or receive one from another traveler.</p>')+'</div>');
    m.classList.add('guideBook');
    faces($('bookFaces'),i);
    const browse=step=>guideBook((i+step+s.p.length)%s.p.length);
    modalStepKeys(browse);
    m.querySelector('[data-person="'+i+'"]')?.focus({preventScroll:true});
    $('visitFoot').onclick=()=>inspect(p.x,i);
    for(const b of m.querySelectorAll('[data-hand]')) b.onclick=()=>run(()=>real[+b.dataset.hand]?.click());
  }
  function overlay(title,info,entries,restore){
    const items=entries.filter(Boolean);
    pop(title,(info?'<p class="menuLine">'+info+'</p>':'')+'<div class="wayChoices" role="group" aria-label="WASD or arrows to navigate, F to select">'+
      items.map(([name],i)=>'<button data-way="'+i+'">'+esc(name)+'</button>').join('')+'</div>');
    const buttons=[...m.querySelectorAll('[data-way]')];
    for(const b of buttons) b.onclick=()=>run(items[+b.dataset.way][1]);
    if(restore===null)return focusChoiceHeading();
    const index=items.findIndex(([,fn])=>fn===restore);
    buttons[Math.max(0,index)]?.focus();
  }
  // Follow the two visible columns, including menus with a short last row.
  // Native focus also tracks Tab and scrolls the choice into view on phones.
  function menuKey(e,key){
    if(e.shiftKey || e.target?.closest?.('#modal')!==m)return;
    if(key==='f' && e.target.matches('button:enabled')){
      e.preventDefault();
      e.target.click();
      return;
    }
    const step={w:-2,arrowup:-2,s:2,arrowdown:2,a:-1,arrowleft:-1,d:1,arrowright:1}[key];
    if(!step)return;
    const buttons=[...m.querySelectorAll('[data-way]')];
    if(!buttons.length)return;
    e.preventDefault();
    const index=buttons.indexOf(e.target);
    if(index<0)return buttons[0].focus();
    // The camera menu starts with one full-width choice, then pairs of seats.
    if(buttons[0].classList.contains('wideChoice')){
      if(index===0){
        if(Math.abs(step)===2)buttons[step>0?1:buttons.length-1]?.focus();
      }else if(Math.abs(step)===1){
        buttons[index%2?index+1:index-1]?.focus();
      }else{
        (buttons[index+step]||buttons[0]).focus();
      }
      return;
    }
    const col=index%2, row=index-col;
    if(Math.abs(step)===1){
      buttons[row+1-col]?.focus();
    }else{
      const count=Math.ceil((buttons.length-col)/2);
      buttons[(index+step+count*2)%(count*2)].focus();
    }
  }
  function menu(restore){
    if(!online && window.CelestialWorld.watchingEnding())return;
    const home=()=>showHome();
    const allowed=localGame();
    const first=online ? ['Room',roomDetails] : lesson ? ['Exit tutorial',exitTutorial] :
      allowed && practice ? ['Return to journey',returnToJourney] :
      allowed && historyStack.length ? ['Undo last action',undo] : null;
    const paths=['Atlas',atlas];
    overlay('Journey','v0.12.0 · '+esc(journeyNames[s.journey])+' · Round '+(1+Math.floor((s.turn-1)/s.p.length))+' · '+esc($('saved').textContent),[
      first || paths,['How to play',rules],
      first && paths,
      ['Celestials',heavens],['Card collection',reference],
      ['Keyboard shortcuts',shortcuts],
      allowed && ['Tutorial',launchTutorial],allowed && ['Practice',lab],
      allowed && ['New journey',setup],allowed && ['Title screen',home],
      allowed && ['Table view',()=>window.CelestialWorld.setView(false)],
      allowed && window.CelestialEdition.designer && ['Edit scene',()=>window.CelestialWorld.edit()]
    ],restore);
  }
  function shortcuts(){
    const group=(title,rows)=>'<section><h3>'+title+'</h3><dl>'+rows.map(([keys,text])=>
      '<dt>'+keys.split(' ').map(k=>'<kbd>'+k+'</kbd>').join('')+'</dt><dd>'+text+'</dd>').join('')+'</dl></section>';
    pop('Keyboard shortcuts','<div class="shortcutSheet">'+
      group('Play & menus',[
        ['Space','Roll, end your turn, or go back'],
        ['Esc','Open the menu or close a panel'],
        ['W A S D','Navigate the menu'],
        ['F','Select the focused button'],
        ['Tab','Focus the first choice, then the next'],
        ['Enter','Activate the focused control']
      ])+
      group('Camera',[
        ['W A S D','Pan after the first star lands'],
        ['C','Follow with camera'],
        ['F','Recenter on the traveler you’re following'],
        ['M','Toggle the journey map'],
        ['V','Toggle cinematic view'],
        ['← → ↑ ↓','Turn or tilt the camera'],
        ['+ −','Zoom with the board focused'],
        ['0','Reset with the board focused']
      ])+
      group('Paths & Guides',[
        ['J','Toggle the Atlas'],
        ['K','Toggle the Celestials panel'],
        ['L','Toggle the card collection'],
        ['← →','Browse available landings'],
        ['I','Preview the focused Path'],
        ['Enter','Move to the selected landing'],
        ['W A S D','Browse the Atlas or Path cards'],
        ['G','Open or close your Guide book'],
        ['1–4','Open a traveler’s Guides'],
        ['A D','Browse travelers in the Guide book, Give Guide or the Shepherd menu']
      ])+
      group('Reactions',[
        ['R','Open or close reactions'],
        ['1–4','Choose a traveler you control'],
        ['W A S D','Choose a reaction'],
        ['F','Send the reaction']
      ])+'</div><p class="menuLine">Drag with one finger to turn, drag with two to pan, or pinch to zoom. With a mouse, drag to turn, right-drag to pan, scroll to zoom and double-click to focus.</p>');
    const back=document.createElement('button');
    back.id='backToMenu';
    back.textContent='Back to menu';
    back.onclick=()=>menu(shortcuts);
    $('modalHeading').after(back);
    back.focus({preventScroll:true});
    modalStepKeys(step=>m.scrollBy(0,step*m.clientHeight*.6),'both');
  }
  // Show only the current sky. Previously encountered cards belong to the collection.
  function skyReadings(){
    if(!s.revealed.length)return '<p class="menuLine">No Celestials are revealed.</p>';
    return '<dl>'+s.revealed.map(k=>{
      const [name,effect]=skies[k];
      return '<div class="'+alignment(k)+'"><dt>'+window.CelestialStars.sigil(name)+
        esc(name)+(active(k)?'':' <small>Quiet</small>')+'</dt><dd>'+esc(effect)+'</dd></div>';
    }).join('')+'</dl>';
  }
  function heavens(){
    pop('Celestials','<div id="skyReadings">'+skyReadings()+'</div>');
    m.querySelector('.x').focus({preventScroll:true});
    modalStepKeys(step=>m.scrollBy(0,step*m.clientHeight*.6),'both');
  }
  function atlasEntry(n){
    if(!pathDiscovered(n))return '<b>???</b>';
    const watcher=slot(n)?n<0&&!s.known[n]?'Waiting':guideTitle(s.slot[n]):'';
    return '<b>'+esc(pathHeading(n))+'</b><em>'+esc(watcher)+'</em>';
  }
  function revealLanding(n){
    revealMidpointName(n);
    locationLabels();
    if(lesson)tutorialNarration();
    if(!m.open)return;
    // Preserve the reader's scroll and keyboard focus while updating a
    // single discovery, including when another traveler made the move.
    refreshCollection();
    const row=m.querySelector('.atlasSteps [data-place="'+n+'"]');
    if(row){
      row.innerHTML=atlasEntry(n);
      row.removeAttribute('aria-label');
      m.querySelector('.atlasSteps [aria-current="location"]')?.removeAttribute('aria-current');
      row.setAttribute('aria-current','location');
    }
    const heading=$('modalHeading');
    if(heading?.dataset.reading===String(n)){
      heading.textContent=pathHeading(n);
      heading.removeAttribute('aria-label');
      heading.style.color='';
      m.querySelector('.pathReading').innerHTML=pathReadingMarkup(n,'');
    }
  }
  function atlas(place,owner){
    const location=window.CelestialWorld?.arrivingAt?.(here())?s.origin:here();
    const nums=visibleBoardNums(), selected=nums.includes(place)?place:location;
    pop('Atlas','<p class="menuLine">Choose a place to inspect.</p>'+
      '<div class="atlasSteps" role="navigation" aria-label="Browse Paths" aria-keyshortcuts="W A S D ArrowUp ArrowLeft ArrowDown ArrowRight">'+nums.map(n=>{
      // Give identical mist entries distinct spoken positions without naming the cards.
      const label=pathDiscovered(n)?'':'aria-label="'+unseenEndLabel(n)+' '+Math.abs(n)+'" ';
      return '<button data-place="'+n+'" '+label+(n===location?'aria-current="location" ':'')+'class="'+(n<0?'shade':n>0?'bright':'zero')+'">'+
        atlasEntry(n)+'</button>';
    }).join('')+'</div>'+travelerBack(owner));
    const rows=[...m.querySelectorAll('[data-place]')];
    for(const b of rows) b.onclick=()=>inspect(+b.dataset.place,owner);
    const current=nums.indexOf(selected);
    rows[current].focus();
    modalStepKeys(step=>{
      const i=rows.indexOf(document.activeElement);
      rows[(i<0?current:i)+step]?.focus();
    },'both');
  }
  // A cinematic selection is temporary. Returning to play restores the
  // viewer's pin, even if another traveler took a turn during the shot.
  let shotSeat=null,closeShot=false;
  function setShot(close,seat){
    closeShot=close;
    shotSeat=s.p[seat]?seat:null;
    window.CelestialWorld.cinemaShot(closeShot,shotSeat);
    $('shotNearby').setAttribute('aria-pressed',String(!closeShot));
    $('shotClose').setAttribute('aria-pressed',String(closeShot));
    const faces=$('shotFaces');
    if(faces.querySelectorAll('[data-follow]').length!==s.p.length){
      faces.innerHTML=s.p.map((_,i)=>
        '<button type="button" class="faceKey" data-follow="'+i+'" style="--tint:'+colors[i]+'">'+
        '<canvas width="96" height="96" data-face="'+i+'" aria-hidden="true"></canvas></button>').join('');
      paintPortraits(faces);
    }
    for(const b of faces.querySelectorAll('[data-follow]')){
      const i=Number(b.dataset.follow),fixed=i===shotSeat;
      b.onclick=()=>setShot(closeShot,fixed?null:i);
      b.setAttribute('aria-pressed',String(fixed));
      b.setAttribute('aria-current',String(i===(shotSeat??s.a)));
      b.title=fixed?'Following '+who(i)+' · Select again to follow current turn':'Follow '+who(i);
      b.setAttribute('aria-label',b.title);
    }
  }
  function showCamera(value) {
    camera=!!value;
    window.CelestialWorld.cinema(camera);
    document.body.classList.toggle('cleanSky',camera);
    $('shotControls').hidden=$('exitLens').hidden=!camera;
    if(camera){
      setShot(false,cameraPin());
      $('shotNearby').focus({preventScroll:true});
    }else if(!current?.epilogue)$('hud-view').focus({preventScroll:true});
  }
  function extraStep(){
    const choices=current.nodes.filter(p=>p.can && byX(p.n)?.classList.contains('wanderer'));
    if(!choices.length)return;
    overlay('The Wanderer','Choose a longer route. The Wanderer is used when you move.',
      choices.map(p=>[p.place+' · '+p.cue,()=>byX(p.n)?.click()]),null);
  }
  function previewLanding(n,keyboard=false,label=false){
    const panel=$('landingPreview');
    if(!panel)return;
    const p=current.nodes.find(node=>node.n===n && node.can && (keyboard || label || node.found));
    panel.hidden=!p;
    if(!p)return;
    panel.classList.toggle('keyboard',keyboard);
    // Use only what the island already discloses, even for a leap.
    const steps=Math.abs(n-current.here);
    const cost=p.cue==='Offer Guide'?'Offer a Guide':p.cue==='Martyr'?'Needs the Martyr':'';
    const veiled=veiledThreshold(n);
    const guide=!veiled && isThreshold(n) && p.watcher && p.watcher!=='?'?'The '+p.watcher:'';
    const watch=p.cue==='Keep watch';
    const action=watch || p.cue==='Descend'?p.cue:s.test && steps && current.here<0?'Escape':
      steps?steps+(steps===1?' step':' steps'):'Stay here';
    const info=veiled?(n<0?unseenPrecipiceText:'Revealed when you land here'):window.CelestialScene.pathSummary(p);
    const parts=[p.title,p.found && Number.isInteger(p.kind) && p.place,action,guide,cost];
    if(byX(n)?.classList.contains('wanderer'))parts.push('The Wanderer');
    const help=keyboard?'I to preview · Enter to '+(watch?'keep watch':p.cue==='Stay'?'stay':'move'):
      watch?'Stay here instead of moving':
      label?info || (p.found?'Select the name to preview':unseenPathText(n)):p.cue==='Stay'?'Select to stay':'Select the island to move';
    const effect=label && !veiled && info && help===info;
    panel.innerHTML='<b>'+esc(parts.filter(Boolean).join(' · '))+'</b><span'+(effect?' class="pathEffect"':'')+'>'+esc(help)+'</span>';
  }
  function offscreen(count){
    const map=$('hud-map');
    const value=count?String(count):'';
    if(!map || map.dataset.outside===value)return;
    map.dataset.outside=value;
    map.title='Journey map (M)'+(count?' · '+count+(count===1?' landing':' landings')+' outside view':'');
    map.setAttribute('aria-label',map.title);
  }
  function steer(nodes){
    const choices=nodes.filter(p=>p.can && !byX(p.n)?.disabled).sort((a,b)=>a.n-b.n);
    const main=document.querySelector('.stage');
    main.querySelector('.landingRow')?.remove();
    if(!choices.length)return;
    // The canvas is the visible control. Keep native buttons for assistive
    // technology, and focus the group first so no route is preselected.
    const lane=document.createElement('div');
    lane.className='landingRow';lane.tabIndex=-1;
    lane.setAttribute('role','group');
    lane.setAttribute('aria-label',architectPick?'Select a Path. Left and right arrows to browse, I to preview, Enter to select.':lesson?'Available landings':
      'Available landings. Left and right arrows to browse, I to preview, Enter to move.');
    main.append(lane);
    for(const p of choices) {
      const btn=document.createElement('button'),tile=byX(p.n);
      btn.type='button';
      btn.dataset.landing=String(p.n);
      btn.textContent=tile.title || p.title;
      btn.setAttribute('aria-label',btn.textContent);
      if(architectPick)btn.setAttribute('aria-pressed',String(p.picked));
      btn.onfocus=()=>{
        window.CelestialWorld.highlight(p.n);
        previewLanding(p.n,true);
      };
      btn.onblur=()=>window.CelestialWorld.highlight(null);
      btn.onclick=()=>tile.click();
      lane.append(btn);
    }
    lane.onkeydown=e=>{
      if(e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey || m.open)return;
      const keys=[...lane.children],i=keys.indexOf(e.target);
      if(e.key.toLowerCase()==='i' && choices[i] && !lesson){
        e.preventDefault();inspect(choices[i].n);return;
      }
      const step=e.key==='ArrowLeft'?-1:e.key==='ArrowRight'?1:0;
      if(!step)return;
      e.preventDefault();
      const start=step<0?choices.filter(p=>p.n<current.here).length-1:
        choices.findIndex(p=>p.n>current.here);
      const j=i>=0?i+step:start>=0?start:step<0?0:keys.length-1;
      keys[j]?.focus({preventScroll:true});
    };
  }
  function locationLabels(){
    const n=current.here, end=current.final;
    const name=pathHeading(n);
    $('placeName').textContent=end?end>0?'Enlightenment':'The Abyss':name;
    $('placeLabel').title='Inspect '+name;
    for(const [x,label] of [[-current.dark,'Precipice'],[current.light,'Summit']]){
      const button=$('view'+label), hidden=veiledThreshold(x);
      const target=hidden?(x<0?'the Dark end':'the Light end'):'the '+label;
      $(label.toLowerCase()+'Name').textContent=hidden?'???':label;
      button.title='Look at '+target;
      button.setAttribute('aria-label','View '+target);
    }
  }
  function frameCaption(){
    const n=current.here, end=current.final;
    locationLabels();
    $('placeTag').textContent=end?'Journey’s end':'';
    // The board draws the current Path under its island. Keep the native
    // inspection button available to keyboard and assistive technology.
    $('placeLabel').classList.toggle('onBoard',!end);
    $('placeLabel').onclick=()=>inspect(n);
    $('routeTag').innerHTML='<b>'+(journeyPreview?'Preview':esc(journeyNames[s.journey]))+'</b><span class="gemtrail">'+
      Array.from({length:lightLimit()},(_,j)=>'<i class="'+(slot(j+1)?'filled':'')+'"></i>').join('')+'</span>';
    $('pathScale').innerHTML=boardNums().map(x=>'<i class="'+(x===n?'here ': '')+
      (x===0?'origin':x<0?'night':'day')+'"></i>').join('');
    $('routeTag').title=boardNums().filter(n=>n>0 && slot(n)).length+' of '+lightLimit()+' Light locations guided · Open Atlas (J)';
    $('routeTag').setAttribute('aria-label',$('routeTag').title);
    $('returnGame').hidden=!(lesson || (localGame() && practice));
    $('returnGame').textContent=lesson?'Exit tutorial':'Return to journey';
    $('returnGame').setAttribute('aria-label',$('returnGame').textContent);
    $('returnGame').onclick=()=>lesson?exitTutorial():returnToJourney();
    if (localPlayEnabled) $('sceneryTour').hidden=true;
  }
  function enablePartyLayout(){
    const panel=$('company'),button=$('partyLayout'),key='skyward-party-layout';
    const names={stack:'Stack',row:'Row',grid:'Grid'};
    const updateDrag=enablePartyDrag();
    let choice;
    try {choice=sessionStorage.getItem(key)} catch {}
    function apply(){
      // Budget for all six actions and both dice, even before the first roll.
      // A resize changes the visible layout only. Keep the player's choice.
      const w=innerWidth,h=innerHeight,short=h<=550;
      const strip=w<540 || (!short && w<760);
      let layouts=['stack','row','grid'];
      if(strip) {
        if(w<460 || short) layouts=['row'];
      } else if(w<(short?720:940)) layouts=['stack'];
      else if(short && w<830) layouts=['stack','grid'];
      const layout=layouts.includes(choice)?choice:strip?'row':'stack';
      const next=layouts[(layouts.indexOf(layout)+1)%layouts.length];
      panel.dataset.layout=layout;
      button.hidden=layouts.length===1;
      button.disabled=button.hidden;
      button.innerHTML=icon[next]+'<span>'+names[next]+'</span>';
      button.title='Travelers · '+names[layout]+' view · Switch to '+names[next].toLowerCase();
      button.setAttribute('aria-label',button.title);
      button.onclick=button.hidden?null:()=>{
        choice=next;
        try {sessionStorage.setItem(key,choice)} catch {}
        apply();
      };
      updateDrag(w>=1160 && h>=680);
      window.CelestialWorld?.layout?.();
    }
    window.addEventListener('resize',apply);
    apply();
  }
  function enablePartyDrag(){
    const grip=$('moveParty'), panel=$('company'), key='skyward-party-position';
    let drag=null, position=null;
    const unit=v=>Math.max(0,Math.min(1,v));
    // Fractions of the free space keep the handle reachable on resize,
    // and as hands grow and shrink. The phone strip uses its own layout.
    function place(value){
      position=value;
      panel.classList.toggle('floating',!!value && !grip.disabled);
      if(value) {
        panel.style.setProperty('--panel-x',String(value.x));
        panel.style.setProperty('--panel-y',String(value.y));
      }
      window.CelestialWorld?.layout?.();
    }
    function save(){
      try {
        if(position)sessionStorage.setItem(key,JSON.stringify(position));
        else sessionStorage.removeItem(key);
      }catch{}
    }
    try {
      const p=JSON.parse(sessionStorage.getItem(key));
      if(Number.isFinite(p?.x) && Number.isFinite(p?.y))place({x:unit(p.x),y:unit(p.y)});
    }catch{}
    function point(x,y) {
      const b=panel.getBoundingClientRect();
      return {x:unit((x-10)/Math.max(1,innerWidth-b.width-20)),
        y:unit((y-68)/Math.max(1,innerHeight-b.height-78))};
    }
    function reset(){if(!grip.disabled){place(null);save()}}
    grip.addEventListener('pointerdown',e=>{
      if(grip.disabled || !e.isPrimary || e.button!==0 || drag)return;
      const b=panel.getBoundingClientRect();
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,left:b.left,top:b.top,old:position};
      grip.setPointerCapture(e.pointerId);
    });
    grip.addEventListener('pointermove',e=>{
      if(e.pointerId!==drag?.id)return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<4)return;
      drag.moved=true;
      panel.classList.add('dragging');
      place(point(drag.left+dx,drag.top+dy));
    });
    function stop(e) {
      if(e.pointerId!==drag?.id)return;
      if(e.type==='pointercancel')place(drag.old);
      else if(drag.moved)save();
      panel.classList.remove('dragging');
      drag=null;
    }
    for (const type of ['pointerup','pointercancel','lostpointercapture'])grip.addEventListener(type,stop);
    grip.addEventListener('dblclick',reset);
    grip.addEventListener('keydown',e=>{
      if(grip.disabled)return;
      if(e.key==='Home' || e.key==='Enter' || e.key===' '){e.preventDefault();reset();return}
      const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
      if(!move)return;
      e.preventDefault();
      const rect=panel.getBoundingClientRect(), step=e.shiftKey?48:12;
      place(point(rect.left+move[0]*step,rect.top+move[1]*step));
      save();
    });
    let canDrag;
    return enabled=>{
      if(canDrag===enabled)return;
      canDrag=enabled;
      grip.disabled=!enabled;
      grip.title=enabled?'Drag Travelers or use the arrow keys · Double-click or press Home to reset':'';
      grip.setAttribute('aria-label',enabled?'Move Travelers':'Travelers');
      if(!enabled && drag)stop({type:'pointercancel',pointerId:drag.id});
      // Dock temporarily. The saved coordinates belong to the desktop.
      panel.classList.toggle('floating',enabled && !!position);
    };
  }
  function mount() {
    if (hud) return;
    hud=$('starHUD');
    hud.innerHTML=
      '<div id="upperWest"><button id="routeTag"></button><button id="returnGame" hidden></button>'+
      (localPlayEnabled?'<div id="sceneryTour" hidden><button id="prevScenery" aria-label="Previous design">‹</button>'+
        '<span id="tourCount"></span><button id="nextScenery" aria-label="Next design">›</button></div>':'')+
      cbutton('center','Center on the traveler you’re following')+'</div>'+
      '<div id="upperEast">'+
      (localPlayEnabled?'<button id="undoFlight" hidden title="Undo last action" aria-label="Undo last action">'+icon.back+'</button>':'')+
      cbutton('map','Journey map (M)')+cbutton('view','Cinematic view (V)')+
      '<button id="hud-react" type="button" hidden></button>'+cbutton('menu','Journey menu (Esc)')+'</div>'+
      '<button id="placeLabel"><span id="placeTag"></span><strong id="placeName"></strong></button>'+
      '<aside id="company" aria-label="All travelers and Guides">'+
      '<div class="partyHeading"><button id="moveParty" aria-label="Move Travelers"><i aria-hidden="true"></i>Travelers</button>'+
      '<button id="partyLayout" type="button" aria-controls="companions"></button><button id="pinGuide" type="button" aria-haspopup="dialog" aria-keyshortcuts="C"></button></div>'+
      '<div id="companions" aria-live="polite"></div></aside>'+
      '<div id="routeLens" role="group" aria-label="View the ends of the board">'+
      '<button id="viewPrecipice">'+icon.moon+'<span id="precipiceName">???</span></button>'+
      '<div id="pathScale" aria-hidden="true"></div>'+
      '<button id="viewSummit"><span id="summitName">???</span>'+icon.sun+'</button></div>'+
      '<div id="shotControls" hidden>'+
      '<div class="shotLenses" role="group" aria-label="Cinematic framing">'+
      '<button id="shotNearby" title="Show neighboring paths" aria-label="Show neighboring paths">'+icon.nearby+'<span>Nearby</span></button>'+
      '<button id="shotClose" title="Focus on one platform" aria-label="Focus on one platform">'+icon.closeUp+'<span>Close-up</span></button></div>'+
      '<div id="shotFaces" role="group" aria-label="Follow a traveler"></div></div>'+
      '<button id="exitLens" hidden>Return to play</button><div id="awakening" aria-live="polite"></div>';
    enablePartyLayout();
    $('routeTag').setAttribute('aria-keyshortcuts','J');
    $('routeTag').onclick=()=>atlas();
    $('hud-menu').onclick=menu;
    $('hud-view').onclick=()=>showCamera(true);
    $('shotNearby').onclick=()=>setShot(false,shotSeat);
    $('shotClose').onclick=()=>setShot(true,shotSeat);
    $('exitLens').onclick=()=>showCamera(false);
    $('hud-map').onclick=()=>$('entirePath').click();
    $('hud-center').onclick=()=>window.CelestialWorld.focus();
    if(localPlayEnabled)$('undoFlight').onclick=undo;
    $('pinGuide').onclick=choosePin;
    $('viewPrecipice').onclick=()=>window.CelestialWorld.lookAt(-1);
    $('viewSummit').onclick=()=>window.CelestialWorld.lookAt(1);
    const panels=new Map([
      ['j',{selector:'.atlasSteps',open:atlas}],
      ['k',{selector:'#skyReadings',open:heavens}],
      ['l',{selector:'#catalog',open:reference}]
    ]);
    document.addEventListener('keydown',e=>{
      if(document.body.classList.contains('starFlight') || document.body.classList.contains("editing") || !sceneOn() || e.defaultPrevented || $('opening').open || (e.repeat && e.key!==' ') || e.isComposing ||
        e.altKey||e.metaKey||e.ctrlKey || e.target?.isContentEditable || e.target?.matches?.('input,select,textarea,[role=textbox]'))return;
      if (typeof $('soundPanel').showPopover==='function' && $('soundPanel').matches(':popover-open')) return;
      const key=e.key.toLowerCase();
      if(window.JourneyPause?.active() && !m.open){
        if(key==='escape' && !$('wayRoom').hidden){e.preventDefault();$('wayRoom').click()}
        return;
      }
      if(current?.epilogue && !m.open && ['v','m','c','j','k','l'].includes(key))return;
      if(window.CelestialWorld.watchingEnding() && !m.open && key!=='escape')return;
      // A traveler shortcut may replace the open book, never another dialog.
      if(!camera && (!m.open || m.classList.contains('guideBook'))) {
        if(key==='g') {
          e.preventDefault();
          if(m.open)closeDialog();else guideBook(viewer(),false);
          return;
        }
        if(/^[1-4]$/.test(key) && +key<=s.p.length) {
          e.preventDefault();guideBook(+key-1);return;
        }
      }
      const panel=panels.get(key);
      if(panel && !camera && !e.shiftKey && !window.CelestialReactions?.isOpen()){
        if(m.open && !m.querySelector(panel.selector))return;
        e.preventDefault();
        if(m.open)closeDialog();else panel.open();
        return;
      }
      if(m.open)return menuKey(e,key);
      if(key==='c' && !e.shiftKey && (!lesson || camera) && !window.CelestialReactions?.isOpen()){
        e.preventDefault();choosePin();return;
      }
      if(camera && !['escape','v'].includes(key))return;
      // Only the active turn button gets the board shortcut. Never choose
      // a landing or a Guide, or start the next turn on a held key.
      if(key===' ' && !e.shiftKey){
        if(e.repeat){e.preventDefault();return}
        // Respect native Space activation on a focused menu or control.
        const target=e.target?.closest?.('button, a[href], [role=button]');
        if(target && !target.classList.contains('turnAction'))return;
        e.preventDefault();
        if(travelPending())return;
        const id=spaceAction(), control=id && $(id);
        if(target && target!==control)return;
        if(control && !control.disabled)control.click();
        return;
      }
      const fn=key==='escape'?camera?()=>showCamera(false):architectPick?cancelArchitect:menu:
        key==='v'?()=>showCamera(!camera):
        key==='m'?()=>$('entirePath').click():null;
      if (fn) {e.preventDefault();fn()}
    });
  }
  let flashTimer=null,landing=null,skyCaption=null;
  function clearCaption(){
    clearTimeout(flashTimer);
    if(landing || skyCaption)window.CelestialWorld?.layout?.();
    landing=null;
    if(skyCaption)document.querySelector('.spread .justAwakened')?.classList.remove('justAwakened');
    skyCaption=null;
    const a=$('awakening');
    a.classList.remove('sing');
    a.classList.remove('pathLine');
    a.classList.remove('pathTitle');
    a.classList.remove('phraseSequence');
    a.classList.remove('midpoint');
    a.textContent='';
  }
  function caption(title,line,tone,delay=0,sequence=null){
    const a=$('awakening');
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const reveal=landing?.discovery && !reduced;
    const lead=Math.max(reveal?900:0,landing?.nameAfter??0);
    let duration=lead+5100;
    if(landing?.nameAfter!=null){
      // Start with the music. The name waits for both the normal discovery
      // pause and touchdown, whichever comes later.
      landing.nameAt=performance.now()+delay+lead;
      a.classList.add('midpoint');
      a.innerHTML='<p>'+esc(line)+'</p>';
    }else if(sequence && !reduced){
      // All phrases share a single clock and a single announcement.
      // Clearing this caption also cancels every remaining phrase.
      const beat=3000;
      duration=lead+sequence.length*beat;
      a.classList.add('phraseSequence');
      a.innerHTML='<span class="'+tone+'">'+esc(title)+'</span><div class="sr-only">'+esc(line)+'</div>'+
        sequence.map((phrase,i)=>'<p aria-hidden="true" style="--beat:'+beat+'ms;--start:'+
          (delay+lead+i*beat)+'ms">'+esc(phrase)+'</p>').join('');
    }else{
      a.innerHTML=(skyCaption?starPrelude:'')+
        '<span class="'+tone+'">'+esc(title)+'</span><p>'+
        (sequence?.length===2 ? sequence.map(esc).join('<br>') : esc(line))+'</p>';
    }
    a.style.setProperty('--duration',duration+'ms');
    if(landing){
      a.classList.add('pathLine');
      if(landing.discovery){
        a.style.setProperty('--words',delay+lead+'ms');
        a.classList.add('pathTitle');
      }
    }
    a.style.setProperty('--delay',delay+'ms');
    // A second action may replace a line while its animation is still live.
    void a.offsetWidth;
    a.classList.add('sing');
    // Reserve the visible caption area when positioning Guide and Path names.
    window.CelestialWorld?.layout?.();
    flashTimer=setTimeout(clearCaption,delay+duration+100);
  }
  function revealMidpointName(n){
    if(landing?.nameAfter==null || landing.n!==n)return;
    const title=document.createElement('span');
    title.className=n<0?'Dark':'Light';
    title.textContent=pathHeading(n);
    title.style.setProperty('--words',Math.max(0,landing.nameAt-performance.now())+'ms');
    $('awakening').append(title);
    landing.nameAfter=null;
    window.CelestialWorld?.layout?.();
  }
  function showMoment(id,nameAfter=null){
    if(id==='sparrow' && $('awakening').classList.contains('sing'))return;
    const words=window.CelestialMoments?.lines[id];
    if(!words || !sceneOn() || !current || current.final || lesson)return;
    const n=current.here,node=current.nodes.find(p=>p.n===n);
    clearCaption();
    // Only discovery lines carry a visible name. Other moments can start
    // before touchdown, when the destination is still hidden.
    const discovery=/^path\d+$/.test(id) || id==='summit' || id==='precipice';
    landing={n,kind:node?.kind,turn:current.turn,discovery:discovery || nameAfter!=null,nameAfter};
    const tone=!discovery || n===0?'Neutral':n<0?'Dark':'Light';
    caption(words[0],words[1],tone,0,window.CelestialMoments.sequences[id]);
    if(nameAfter===0 && pathDiscovered(n))revealMidpointName(n);
  }
  function firstLanding(n){
    if(!sceneOn() || !current || current.final || lesson || !n || current.here!==n)return;
    const node=current.nodes.find(p=>p.n===n);
    if(!node?.found)return;
    const line=paths[node.kind]?.[3] ?? landmarkFlavor[node.kind];
    if(!line)return;
    clearCaption();
    landing={n,kind:node.kind,turn:current.turn,discovery:true};
    caption(pathHeading(n),line,n<0?'Dark':'Light',0,window.CelestialMoments?.sequences[node.kind]);
  }
  // Only a committed reveal launches a star. Stargazer’s Point's two glimpses,
  // undo, restoring a save and simply inspecting a card do not count.
  function awaken(previous) {
    if(!sceneOn() || !current || s.revealed.length!==previous.revealed.length+1 ||
       s.revealed.at(-1)!==s.sky)return;
    const k=s.sky;
    const light=alignment(k);
    const opening=!previous.rolled && previous.phase==='spread' && !lesson;
    const moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=opening?3120:2200;
    // Only the opening camera sequence delays the caption. All later
    // reveals, including Stargazer’s Point, start the fade at launch.
    const delay=opening && moving?Math.round(duration*.89):0;
    if(!lesson)clearCaption();
    // Measure after CelestialStars.sync() arranges the new button on its arc.
    const button=document.querySelector('.spread')?.children[s.spread.indexOf(k)];
    // A tap can leave hover on the new face, right over the falling star.
    if(button) {
      button.classList.add('justAwakened');
      if(lesson)setTimeout(()=>button.classList.remove('justAwakened'),duration);
    }
    if (button && moving) {
      const r=button.getBoundingClientRect();
      current.arrival={celestial:k,player:previous.a,opening,
        x:(r.left+r.width*.5)/innerWidth,y:(r.top+r.height*.5)/innerHeight,
        ink:light==='Dark'?'#d3a1ff':light==='Light'?'#ffda85':'#92ffe4',
        start:performance.now(),duration};
      if(opening) {
        setTravelPending(true);
        window.CelestialWorld.startDescent();
      }
    }
    if(lesson)return;
    skyCaption={k,turn:s.turn,phase:s.phase,mode:current.mode,draws:s.stats.draws};
    caption(skyname(k),skyFlavor[k],light,delay);
    for(const effect of $('awakening').getAnimations?.()??[])window.CelestialReactions?.track(effect);
  }
  // Phones have no persistent hover state. Compare only the two faces
  // already disclosed by Stargazer’s Point, and commit on an explicit choice.
  function compareStars(){
    if(!sceneOn() || !mayPlay() || lesson || s.preview?.length!==2 || !pickingSky() ||
       !(innerWidth<760 || innerHeight<=550 || matchMedia('(hover: none), (pointer: coarse)').matches))return false;
    const turn=s.turn,actor=s.a,indices=s.preview.slice(),faces=indices.map(i=>s.spread[i]);
    if(faces.some(k=>!skies[k]))return false;
    pop('Stargazer’s Point','<div id="compareStars">'+faces.map((k,j)=>
      '<article class="'+alignment(k)+'"><h3>'+esc(skyname(k))+'</h3><p>'+esc(skies[k][1])+'</p>'+
      '<button type="button" class="choice" data-star="'+j+'" aria-label="Awaken '+esc(skyname(k))+'">Awaken</button></article>'
    ).join('')+'</div>');
    for(const button of m.querySelectorAll('[data-star]'))button.onclick=()=>{
      if(!m.open || !mayPlay() || !pickingSky() || s.turn!==turn || s.a!==actor ||
          s.preview?.length!==2 || indices.some((i,j)=>s.preview[j]!==i || s.spread[i]!==faces[j]))return;
      closeDialog();
      play('reveal',indices[+button.dataset.star]);
    };
    return true;
  }
  let ending=null;
  function endingPrompt(stage,next){
    const title=stage.querySelector('h2'),description=stage.querySelector('.sub');
    const actions=stage.querySelector('.controls');
    const recap=stage.querySelector('.hint');
    const roll=next.nodes.filter(node=>node.n>0 && node.watcher);
    const count=Math.max(s.stats.draws,s.revealed.length);
    const abyss=next.final<0, returning=!abyss && next.journey==='9/9';
    const prompt=document.createElement('div');
    prompt.className='starPrompt';
    title.remove();
    if(abyss)title.textContent='The Abyss';
    else if(returning)title.innerHTML='I’ve come a very long way <span>to walk beside you.</span>';
    else if(next.journey==='5/9')title.innerHTML='Somewhere, someone is waiting <span>for you to walk beside them.</span>';
    else title.textContent=s.log[0][1];
    prompt.append(title);
    stage.append(prompt);
    if(!abyss)description.textContent=online ? endingHostHint() : '';
    const replay=document.createElement('button');
    replay.id='replayEnding';replay.textContent='Replay';
    replay.onclick=()=>window.CelestialWorld.replayEnding();
    actions.append(replay);
    if(abyss){
      stage.classList.add('abyss');
      ending={stage,names:[],returning,step:-1,landed:null,done:null};
      return;
    }
    // Use the final, public arrangement of the watch. A Guide may have
    // changed places several times. Count each one once, including the Summit.
    recap.className='rollOfGuides';
    recap.innerHTML='<div class="counts">'+roll.length+' Guides <i>✦</i> '+count+
      (count===1?' Celestial':' Celestials')+' awakened</div><div class="names">'+
      roll.map(node=>'<span>The '+esc(node.watcher)+'</span>').join('')+'</div>';
    ending={stage,names:[...recap.querySelectorAll('span')],returning,step:-1,landed:null,done:null};
  }
  function endingLock(locked){
    const stage=$('table').querySelector('.stage');
    if(!stage)return;
    stage.classList.toggle('playingFinale',locked);
    const controls=stage.querySelector('.controls');
    if(controls)controls.inert=locked;
    // Practice and Studio have shortcuts outside the normal turn controls.
    for(const id of ['returnGame','undoFlight','editSkyward']){
      const button=$(id);
      if(button)button.disabled=locked;
    }
  }
  function endingFrame(f){
    if(!ending)return;
    const {stage,names,returning}=ending;
    const step=returning?f.lift<.656?-1:Math.floor(f.progress+.18):Math.floor(f.progress);
    if(step!==ending.step){
      ending.step=step;
      names.forEach((label,i)=>{
        const order=returning?names.length-1-i:i;
        label.classList.toggle('seen',order<=step);
        label.classList.toggle('lit',order===step);
      });
    }
    if(f.landed!==ending.landed){
      stage.classList.toggle('home',f.landed);
      ending.landed=f.landed;
    }
    if(f.done!==ending.done){
      stage.classList.toggle('settled',f.done);
      ending.done=f.done;
    }
  }
  function spaceAction(){
    if(architectPick || !mayPlay())return null;
    if(s.phase==='before')return 'rollDice';
    if(s.phase==='done' || (s.phase==='discover' && !lesson))return 'endTurn';
    // Room Guardians can intervene or pass, but only a local catch has Back.
    if(!lesson && (s.phase==='offer' || (s.phase==='catch' && !online)))return 'backMove';
    return null;
  }
  function sync(next,outfits) {
    mount(); current=next;styles=outfits;
    // Other travelers can change the sky while this panel is open.
    const readings=m.open && $('skyReadings');
    if(readings)readings.innerHTML=skyReadings();
    if(next.final && camera)showCamera(false);
    else if(camera)setShot(closeShot,shotSeat);
    current.lights=Array(12).fill(null);
    for(const k of s.revealed) {
      const side=alignment(k),index=s.spread.indexOf(k);
      if(index!==-1) current.lights[index]=!active(k)?'#b0b2c2':side==='Light'?'#ffdd8c':side==='Dark'?'#cdabff':'#95f7ea';
    }
    const table=$('table'),stage=table.querySelector('.stage');
    const debut=next.opening && !lesson && mayPlay();
    table.classList.toggle('waitingForPlayer',!!online && !mayPlay());
    table.dataset.state=architectPick?'architect':next.phase;
    table.classList.toggle('debut',debut);
    document.body.classList.toggle('epilogue',!!next.epilogue);
    ending=null;
    stage.classList.remove('home','settled','abyss');
    $('routeLens').hidden=next.opening || !!lesson;
    table.classList.toggle('turnDie',!!s.dice);
    if (lesson) {
      for (const p of next.nodes) if (p.can && byX(p.n)?.disabled) {
        p.can=false;p.cue='';p.inactive=true;
      }
    }
    table.classList.toggle('hasRoute',next.nodes.some(p=>p.can));
    if(localPlayEnabled)$('undoFlight').hidden=!localGame() || !historyStack.length;
    $('companions').inert=!!architectPick;
    frameCaption();
    party();
    turnTools(stage,debut);
    // Keep the pair anchored while prompts and actions grow above it.
    const steady=!lesson && !next.opening && s.phase!=='end';
    const paired=steady && !architectPick && mayPlay() && ['before','done','discover','offer'].includes(s.phase);
    stage.classList.toggle('paired',paired);
    if(paired && !stage.querySelector('.turnDock')){
      const dice=stage.querySelector('.dice'),controls=stage.querySelector('.controls');
      const dock=document.createElement('div');
      dock.className='turnDock';
      dice.before(dock);
      dice.remove();controls.remove();
      dock.append(dice,controls);
    }
    if(steady && !stage.querySelector('.turnReadout')){
      const readout=document.createElement('div');
      readout.className='turnReadout';
      for(const el of stage.querySelectorAll('.sub,.hint')){
        el.remove();
        readout.append(el);
      }
      if(!architectPick && next.nodes.some(p=>p.can)){
        const tip=document.createElement('div');
        tip.className='landingTip';
        tip.textContent=next.nodes.every(p=>!p.can || p.primary)
          ? 'Select your island to stay'
          : 'Preview Paths on the map · Select an island to move';
        const panel=document.createElement('div');
        panel.id='landingPreview';panel.hidden=true;
        readout.append(tip,panel);
      }
      stage.append(readout);
    }
    // A room redraw or a quick End turn can happen before the star lands.
    // Keep the original fade running, including when the spread is rebuilt.
    const sameStar=skyCaption && skyCaption.mode===next.mode &&
      skyCaption.k===s.sky && skyCaption.draws===s.stats.draws &&
      ((next.turn===skyCaption.turn && next.phase===skyCaption.phase) ||
       (next.turn===skyCaption.turn+1 && next.phase==='before'));
    const sameLanding=landing && next.turn===landing.turn && next.here===landing.n &&
      next.nodes.some(p=>p.n===landing.n && p.kind===landing.kind && p.found);
    if(next.final || (!sameStar && !sameLanding))clearCaption();
    else if(sameStar)document.querySelector('.spread')?.children[s.spread.indexOf(s.sky)]?.classList.add('justAwakened');
    if(next.epilogue)endingPrompt(stage,next);
    if (debut && !stage.querySelector('.starPrompt')) {
      const title=stage.querySelector('h2');
      title.textContent=starInvitation;
      stage.querySelector('.sub')?.remove();
      const prompt=document.createElement('div');
      prompt.className='starPrompt';
      title.remove();
      prompt.append(title);
      stage.append(prompt);
      if(localGame()) {
        stage.querySelector('.openingWays')?.remove();
        const start=document.createElement('div');start.className='openingWays';
        start.innerHTML='<button id="nameParty">Set up players</button><i>✦</i><button id="summitPeek">Preview the Summit</button><i>✦</i><button id="learnWorld">Tutorial</button>';
        stage.append(start);
        $('nameParty').onclick=setup;$('summitPeek').onclick=()=>preset(42);$('learnWorld').onclick=launchTutorial;
      }
    }
    const shortcut=spaceAction(), control=shortcut && stage.querySelector('.turnAction');
    if(control){
      control.id=shortcut;
      control.setAttribute('aria-keyshortcuts','Space');
      control.title=(shortcut==='rollDice'?'Roll':control.textContent.trim())+' (Space)';
    }
    if (next.nodes.some(p=>p.can)) steer(next.nodes);
    window.CelestialStars.sync();
    window.MoonDice.sync();
    if(!m.open && s.preview?.length===2)compareStars();
  }
  function release() {
    ending=null;
    document.body.classList.toggle('epilogue',false);
    if (hud) {
      clearCaption();
      camera=false;window.CelestialWorld?.cinema(false);document.body.classList.remove('cleanSky');
      $('shotControls').hidden=$('exitLens').hidden=true;
      window.CelestialStars.close(); window.MoonDice.close();
    }
  }
  function focus() {
    if(camera || !sceneOn() || m.open || $('opening').open)return;
    const next=lesson ? document.querySelector('#quickActions .lessonTarget') ||
      document.querySelector('.stage .lessonTarget,.spread .lessonTarget,.landingRow button,#lessonControls .primary,#companions .lit') :
      document.querySelector('.stage .landingRow');
    if(!lesson && !next)return focusDecisionHeading();
    (next?.closest('.travelerLine')||next)?.focus?.({preventScroll:true});
  }
  window.Skyward={sync,cameraPin,locationLabels,revealLanding,firstLanding,showMoment,clearCaption,repaintLooks(){if(styles)paintPortraits(document)},release,awaken,party,guideBook,transferMenu,shepherdReply,checkShepherdRequest,waitingForShepherd,focus,menu,atlas,extraStep,previewLanding,offscreen,endingFrame,endingLock,compareStars,unpin(){pins.delete(pinScope())}};
})();
