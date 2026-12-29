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
    dice:svg('<g transform="rotate(-14 13 15)"><rect x="3" y="8" width="20" height="20" rx="4"/><circle cx="8" cy="13" r="1.3" fill="currentColor"/><circle cx="13" cy="18" r="1.3" fill="currentColor"/><circle cx="18" cy="23" r="1.3" fill="currentColor"/></g><path d="M17 3l9 2q4 1 3 5l-2 10"/>'),
    guides:svg('<path d="M4 7q7-2 12 3 6-5 12-3v18q-6-2-12 2-5-4-12-2ZM16 10v17M7 12l6 2M7 17l6 2m6-6 5-2"/>'),
    pin:svg('<path d="m18 3 11 11-4 1-7 5-1 6L6 15l6-1 5-7zM11.5 20.5 3 29"/>'),
    row:svg('<path d="M2 9h5v14H2zm8 0h5v14h-5zm8 0h5v14h-5zm8 0h5v14h-5z"/>'),
    grid:svg('<path d="M4 4h10v10H4zm14 0h10v10H18zM4 18h10v10H4zm14 0h10v10H18z"/>'),
    stack:svg('<path d="M6 3h20v6H6zm0 10h20v6H6zm0 10h20v6H6z"/>'),
    send:svg('<path d="M3 16h25m-9-9 9 9-9 9"/><path d="m9 10 4 6-4 6"/>'),
    swap:svg('<path d="M4 10h23l-6-6M28 22H5l6 6"/>'),
    pick:svg('<path d="M5 25q11 5 22 0M16 21V4l-8 8m8-8 8 8"/>'),
    leave:svg('<path d="M5 25q11 5 22 0M16 3v17l-8-8m8 8 8-8"/>'),
    view:svg('<path d="M2 16Q16-3 30 16 16 35 2 16Z"/><circle cx="16" cy="16" r="6"/><circle cx="16" cy="16" r="2" fill="currentColor"/>'),
    back:svg('<path d="M12 6L3 15l9 9M3 15h15q11 0 11 11"/>')
  };
  const byX=x=>document.querySelector('.board .tile[data-x="'+x+'"]');
  const sceneOn=()=>document.body.classList.contains('is-world') && !mainTable.hidden;
  let hud,current,styles,camera=false;
  const cbutton=(name,title)=>'<button id="hud-'+name+'" title="'+title+'" aria-label="'+title+'">'+icon[name]+'</button>';
  const sub=i=>travelerStates[s.p[i].h.length].label;
  function paintPortraits(root){
    for (const c of root.querySelectorAll('canvas[data-face]')) {
      const i=Number(c.dataset.face), pen=c.getContext('2d');
      pen.clearRect(0,0,96,96);
      drawTraveler(pen,46,120,114,1,1,1,styles[i]);
    }
  }
  function portrait(i,selected){
    const p=s.p[i], ready=p.h.some(g=>mayPlay() && !architectPick && canUse(g,i));
    const seat=document.querySelector('.seat.i'+i);
    const glowing=lesson ? !!seat?.querySelector('.lessonTarget') : ready;
    const cls='faceKey'+(glowing?' lit':'');
    const art='<canvas width="96" height="96" data-face="'+i+'" aria-hidden="true"></canvas>'+
      '<span class="pipsHeld">'+Array.from({length:p.h.length},()=>'<i></i>').join('')+'</span>';
    // The roster has one control per traveler. Only the book needs portrait buttons.
    if(selected==null)return '<span class="'+cls+'" aria-hidden="true">'+art+'</span>';
    return '<button class="'+cls+'" data-person="'+i+'" aria-pressed="'+
      (selected===i)+'" style="--tint:'+colors[i]+'" title="'+esc(who(i)+' · '+sub(i))+
      '" aria-label="'+esc(who(i))+' · '+sub(i)+' · Open Guides">'+art+'</button>';
  }
  function faces(root,selected){
    root.innerHTML=s.p.map((_,i)=>portrait(i,selected)).join('');
    paintPortraits(root);
    for(const b of root.querySelectorAll('[data-person]')) b.onclick=()=>guideBook(Number(b.dataset.person));
  }
  function party(){
    pocket();
  }
  // The hand shortcut can stay pinned without changing the active traveler.
  // Practice has its own pin. Tutorial steps always follow the lesson.
  const pins=new WeakMap();
  const pinScope=()=>practice||mainTable;
  function viewer(){
    const pinned=pins.get(pinScope());
    if (!lesson && pinned!=null && s.p[pinned] && controls(pinned)) return pinned;
    const actor=s.phase==='catch'?guardianOwner():s.a;
    if (!online) return actor>=0?actor:s.a;
    return [online.match?.decision,s.a,...s.p.keys()].find(i=>s.p[i] && controls(i));
  }
  function choosePin(){
    const set=i=>{pins.set(pinScope(),i);pocket()};
    overlay('Pin Guides','Choose whose hand opens when you press G. The turn order stays the same.',[
      ['Follow the turn',()=>set(null)],
      ...s.p.map((p,i)=>controls(i) && ['Pin '+who(i),()=>set(i)])
    ]);
  }
  const ink=k=>['var(--wisdom-ink)','var(--compassion-ink)','var(--will-ink)'][Math.floor(k/3)];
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
        '" data-held="'+k+'" data-holder="'+i+'" style="--ink:'+ink(k)+'">'+sigil(k)+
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
    const locked=focus!=null && pins.get(pinScope())===focus && !lesson;
    pin.hidden=!!lesson || focus==null;
    pin.setAttribute('aria-pressed',String(locked));
    pin.title=locked?'G opens '+who(focus)+'’s Guides · Change pin':'Pin a hand to the G shortcut';
    pin.setAttribute('aria-label',pin.title);
    pin.innerHTML=icon.pin;
    mainTable.style.setProperty('--travelers',s.p.length);
    root.innerHTML=s.p.map((p,i)=>{
      const turn=i===s.a && s.phase!=='end',viewed=i===focus;
      const full=who(i),name=rosterName(full);
      const hand=p.h.map((k,j)=>heldGuide(i,k,j,viewed));
      const caption=[full+'’s Guides',turn && 'Current turn',travelerStates[p.h.length].name,...hand.map(g=>g.label),
        viewed && locked && 'Pinned'].filter(Boolean).join(' · ');
      return '<button type="button" class="travelerLine'+(turn?' acting':'')+'" data-player="'+i+'"'+
        (viewed?' id="openGuides"':'')+(full!==name?' title="'+esc(full)+'"':'')+' style="--tint:'+colors[i]+'" aria-haspopup="dialog"'+
        ' aria-keyshortcuts="'+(i+1)+(viewed?' G':'')+'" aria-label="'+esc(caption)+'">'+portrait(i)+
        '<span class="companionText"><span class="reader">'+
        '<b>'+esc(name)+'</b>'+(viewed && locked?icon.pin:'')+travelerStatus(p,true)+'</span>'+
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
    // The table recreates the stage on each decision. Leave the original
    // buttons in place for the rules and mirror only currently legal actions.
    if(!stage.querySelector('#turnTools')){
      const tools=document.createElement('section');
      tools.id='turnTools';
      tools.innerHTML='<div id="quickActions"></div>';
      stage.querySelector('h2').before(tools);
    }
    const list=$('quickActions'),owner=current;
    list.innerHTML='';
    $('turnTools').hidden=true;
    if (debut || architectPick || !mayPlay() || s.phase==='end') return;
    function add(key,title,caption,symbol,fn,learn=false){
      const btn=document.createElement('button');
      btn.dataset.option=key;
      btn.className='turnOption'+(learn?' lessonTarget':'');
      btn.title=key==='take' || key==='swap'?title+' '+caption.replace(/^The /,'the '):
        [caption,title].filter(Boolean).join(' · ');
      btn.setAttribute('aria-label',btn.title);
      btn.innerHTML=symbol+'<span>'+esc(title)+(caption?'<small>'+esc(caption)+'</small>':'')+'</span>';
      btn.onclick=()=>{if(current===owner && !travelPending() && !architectPick && mayPlay())fn()};
      list.append(btn);
    }
    hand().forEach((k,j)=>{
      const b=cardAt(s.a,j);
      if(!enabled(b) || !b.classList.contains('use'))return;
      const label=actionName(k);
      if(label)add('guide-'+k,label,guideTitle(k),sigil(k),()=>b.click(),!!lesson);
    });
    const gifts=s.phase==='offer'?offers():[];
    for(const b of stage.querySelectorAll('.controls.extra button')){
      if(!enabled(b))continue;
      if(b.classList.contains('offering')){
        const [i,k]=gifts.shift();
        const label=i===s.a?'Offer':'Ask '+rosterName(who(i));
        add('offer-'+k,label,guideTitle(k),sigil(k),()=>b.click());
        continue;
      }
      const key=['borrow','give','take','swap','leave','beacon'].find(c=>b.classList.contains(c));
      if(key==='borrow'){
        const k=s.slot[here()],label=actionName(k);
        if(label)add(key,label,guideTitle(k),sigil(k),()=>b.click(),!!lesson);
      }else{
        const symbol={give:icon.send,take:icon.pick,leave:icon.leave,swap:icon.swap,beacon:icon.sun}[key];
        if(key==='take' || key==='swap'){
          add(key,key==='take'?'Take':'Swap with',guideTitle(s.slot[here()]),symbol,()=>b.click(),!!lesson);
        }else add(key||'extra',b.textContent,'',symbol||icon.guides,()=>b.click(),!!lesson);
      }
    }
    const count=list.children.length;
    $('turnTools').hidden=!count;
    $('turnTools').setAttribute('aria-label',who()+'’s actions · '+count);
  }
  function guideBook(i=s.a){
    if (travelPending() || !current || !s.p[i]) return;
    const p=s.p[i];
    const count=s.localPlayers?.length;
    const owner=count===2 || count===3 ? localSeats(count,s.localExtra)[i]+1 : null;
    window.CelestialWorld.followTraveler(i);
    const seat=document.querySelector('.seat.i'+i);
    const real=[...seat.querySelectorAll('.hand .gCard')];
    const content=p.h.map((g,j)=>{
      const disabled=architectPick || real[j]?.disabled;
      const usable=!disabled && mayPlay() && canUse(g,i);
      const name=esc(guideTitle(g)),style='style="--leaf:'+ink(g)+'"';
      const details=sigil(g)+'<strong>'+name+'</strong><small id="timing'+j+'">'+esc(guides[g][1])+'</small>'+
        '<span id="effect'+j+'">'+esc(guideEffect(g,i))+'</span>'+
        '<span id="note'+j+'" class="guideNote">'+esc(guideNotes[g])+'</span>';
      if(usable)return '<button type="button" class="guideLeaf usable" data-hand="'+j+'" '+style+
        ' aria-label="Use '+name+'" aria-describedby="timing'+j+' effect'+j+' note'+j+'">'+details+'</button>';
      return '<article class="guideLeaf" '+style+'>'+details+
        '<span class="guideReason">'+guideReason(g,i)+'</span>'+
        '<button type="button" class="guideAbout" data-hand="'+j+'" '+(disabled?'disabled ':'')+
        'aria-label="About this Guide · '+name+'">About this Guide</button></article>';
    }).join('');
    pop('<span style="color:'+colors[i]+'">'+esc(who(i))+'</span>’s Guides',
      '<div id="bookFaces" role="navigation" aria-label="Browse travelers" aria-keyshortcuts="1 2 3 4 G A D ArrowLeft ArrowRight"></div>'+
      '<div class="bookPlace">'+travelerStatus(p)+(owner?'<small>Player '+owner+'</small>':'')+
      '<button id="visitFoot">'+esc(loc(p.x))+' ›</button></div>'+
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
    const col=index%2, row=index-col;
    if(Math.abs(step)===1){
      buttons[row+1-col]?.focus();
    }else{
      const count=Math.ceil((buttons.length-col)/2);
      buttons[(index+step+count*2)%(count*2)].focus();
    }
  }
  function menu(restore){
    const home=()=>showHome();
    const allowed=localGame();
    const first=online ? ['Room',roomDetails] : lesson ? ['Exit tutorial',exitTutorial] :
      allowed && practice ? ['Return to journey',returnToJourney] :
      allowed && historyStack.length ? ['Undo last action',undo] : null;
    const paths=['Path atlas',atlas];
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
        ['Space','Roll the dice'],
        ['Esc','Open the menu or close a panel'],
        ['W A S D','Navigate the menu'],
        ['F','Select the focused button'],
        ['Tab','Move between controls'],
        ['Enter','Activate the focused control']
      ])+
      group('Camera',[
        ['W A S D','Pan after the first star lands'],
        ['F','Focus the active traveler'],
        ['M','Toggle the full map'],
        ['V','Toggle cinematic view'],
        ['← → ↑ ↓','Turn or tilt the camera'],
        ['+ −','Zoom in or out'],
        ['0','Reset the camera']
      ])+
      group('Paths & Guides',[
        ['← →','Browse available landings'],
        ['I','Preview the selected landing'],
        ['Enter','Move to the selected landing'],
        ['W A S D','Browse the atlas or Path cards'],
        ['G','Open or close the Guide book'],
        ['1–4','Open a traveler’s Guides'],
        ['A D','Switch travelers in the book']
      ])+
      group('Reactions',[
        ['R','Open or close reactions'],
        ['1–4','Choose a traveler you control'],
        ['W A S D','Choose a reaction'],
        ['F','Send the reaction']
      ])+'</div><p class="menuLine">Drag with one finger to turn and pinch with two to zoom. With a mouse, drag to turn, right-drag to pan, scroll to zoom and double-click to focus.</p>');
    const back=document.createElement('button');
    back.id='backToMenu';
    back.textContent='Back to menu';
    back.onclick=()=>menu(shortcuts);
    $('modalHeading').after(back);
    back.focus({preventScroll:true});
    modalStepKeys(step=>m.scrollBy(0,step*m.clientHeight*.6),'both');
  }
  function heavens(){
    const revealed=s.revealed;
    overlay('The heavens',revealed.length?'Choose a Celestial to read its effect.':'Choose a star in the sky when the heavens call.',[
      ...revealed.map(k=>[skyname(k)+(active(k)?'':' · quiet'),()=>skyDetails(k)]),
      ['Return',()=>{}]]);
  }
  function atlas(place,owner){
    const nums=boardNums(), selected=nums.includes(place)?place:here();
    pop('Path atlas','<p class="menuLine">Choose a place to inspect.</p>'+
      '<div class="atlasSteps" role="navigation" aria-label="Browse Paths" aria-keyshortcuts="W A S D ArrowUp ArrowLeft ArrowDown ArrowRight">'+nums.map(n=>{
      const known=!isPath(n)||s.seen[n];
      const label=known && isPath(n)?paths[at(n)][0]:loc(n);
      return '<button data-place="'+n+'" '+(n===here()?'aria-current="location" ':'')+'class="'+(n<0?'shade':n>0?'bright':'zero')+'">'+
        '<span>'+(n===0?'✧':n<0?'−'+Math.abs(n):'+'+n)+'</span><b>'+esc(label)+'</b><em>'+
        (!known?'Unseen':slot(n)?n<0&&!s.known[n]?'Waiting':guideTitle(s.slot[n]):'')+'</em></button>';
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
  function showCamera(value) {
    camera=!!value;window.CelestialWorld.cinema(camera);
    document.body.classList.toggle('cleanSky',camera);
    $('exitLens').hidden=!camera;
    // Keep the chosen lens on returning to play.
  }
  function extraStep(){
    const choices=current.nodes.filter(p=>p.can && byX(p.n)?.classList.contains('wanderer'));
    if(!choices.length)return;
    overlay('The Wanderer','Choose a longer route. The Wanderer is used when you move.',
      choices.map(p=>[loc(p.n)+' · '+p.cue,()=>byX(p.n)?.click()]));
  }
  function landingHint(compact){
    const tip=document.querySelector('.stage .landingTip');
    if(tip)tip.textContent=compact?'Tap a name to preview. Pick an island, then confirm your move.':tip.dataset.normal;
  }
  // A single confirmation replaces the help line on a crowded board.
  // Reuse the real Path button so that costs, consent and offers stay intact.
  function aimLanding(n){
    const panel=$('landingPreview');
    if(!panel || !current || architectPick || lesson || travelPending())return false;
    const clear=()=>{
      delete current.aim;
      panel.classList.remove('confirmRoute');
      panel.hidden=true;
      window.CelestialWorld.highlight(null);
    };
    if(n==null){clear();return true}
    const options=current.nodes.filter(p=>p.can && !byX(p.n)?.disabled);
    const i=options.findIndex(p=>p.n===n);
    if(i<0)return false;
    const path=options[i],target=byX(n),shot=current;
    const title=path.found && Number.isInteger(path.kind)?path.title+' · '+path.place:path.title;
    const action=path.cue==='Stay'?'Stay':path.cue==='Retrace'?'Retrace':'Move';
    current.aim=n;
    window.CelestialWorld.highlight(n);
    panel.hidden=false;
    panel.classList.add('confirmRoute');
    panel.innerHTML='<button type="button" aria-label="Previous destination">‹</button>'+
      '<button type="button" class="primary" aria-label="'+esc(target.title)+'">'+esc(action+' · '+title)+'</button>'+
      '<button type="button" aria-label="Next destination">›</button>'+
      '<button type="button" aria-label="Cancel destination">×</button>';
    const [prev,move,next,cancel]=panel.children;
    const browse=step=>aimLanding(options[(i+step+options.length)%options.length].n);
    prev.onclick=()=>browse(-1);next.onclick=()=>browse(1);cancel.onclick=clear;
    move.onclick=()=>{
      if(shot!==current || current.aim!==n || target!==byX(n) || target.disabled || target.closest('[inert]') || travelPending())return;
      clear();
      target.click();
    };
    return true;
  }
  function previewLanding(n,keyboard=false,label=false){
    const panel=$('landingPreview');
    if(!panel)return;
    if(current.aim!=null){
      if(!keyboard)return;
      aimLanding(null);
    }
    const p=current.nodes.find(node=>node.n===n && node.can && (keyboard || label || node.found));
    panel.hidden=!p;
    if(!p)return;
    // Use only what the island already discloses, even for a leap.
    const steps=Math.abs(n-current.here);
    const cost=p.cue==='Offer Guide'?'Offer a Guide':p.cue==='Martyr'?'Needs the Martyr':'';
    const guide=p.watcher==='?'?'Hidden Guide':p.watcher?'The '+p.watcher:'';
    const action=steps?steps+(steps===1?' step':' steps'):'Stay here';
    const info=Number.isInteger(p.kind)?paths[p.kind][1]:
      p.kind==='precipice'?'Face the Abyss Roll.':p.kind==='summit'?'Face the Enlightenment Roll on a later turn.':'';
    const parts=[p.title,p.found && Number.isInteger(p.kind) && p.place,action,guide,cost];
    if(byX(n)?.classList.contains('wanderer'))parts.push('The Wanderer');
    const help=keyboard?'I to preview · Enter to move':
      label?info || (p.found?'Select the name to preview':'Revealed when you land here'):p.cue==='Stay'?'Select to stay':'Select the island to move';
    panel.innerHTML='<b>'+esc(parts.filter(Boolean).join(' · '))+'</b><span>'+esc(help)+'</span>';
  }
  function offscreen(count){
    const map=$('hud-map');
    const value=count?String(count):'';
    if(!map || map.dataset.outside===value)return;
    map.dataset.outside=value;
    map.title='View all islands (M)'+(count?' · '+count+(count===1?' landing':' landings')+' outside view':'');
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
    lane.setAttribute('aria-label',architectPick?'Select a Path':lesson?'Available landings':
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
      if(e.key.toLowerCase()==='i' && choices[i] && !lesson && !architectPick){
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
  function frameCaption(){
    const n=current.here, end=current.final;
    const place=current.nodes.find(p=>p.n===n);
    $('placeName').textContent=end?end>0?'Enlightenment':'The Abyss':place?.title || loc(n);
    $('placeTag').textContent=end?'Journey’s end':'';
    // The board draws the current Path under its island. Keep the native
    // inspection button available to keyboard and assistive technology.
    $('placeLabel').classList.toggle('onBoard',!end);
    $('placeLabel').onclick=()=>inspect(n);
    $('placeLabel').title='Inspect '+(place?.title||loc(n));
    $('routeTag').innerHTML='<b>'+(journeyPreview?'Preview':esc(journeyNames[s.journey]))+'</b><span class="gemtrail">'+
      Array.from({length:lightLimit()},(_,j)=>'<i class="'+(slot(j+1)?'filled':'')+'"></i>').join('')+'</span>';
    $('pathScale').innerHTML=boardNums().map(x=>'<i class="'+(x===n?'here ': '')+
      (x===0?'origin':x<0?'night':'day')+'"></i>').join('');
    $('routeTag').title=boardNums().filter(n=>n>0 && slot(n)).length+' of '+lightLimit()+' Light locations guided · Open atlas';
    $('routeTag').setAttribute('aria-label',$('routeTag').title);
    $('returnGame').hidden=!(lesson || (localGame() && practice));
    $('returnGame').textContent=lesson?'Exit tutorial':'Return to journey';
    $('returnGame').setAttribute('aria-label',$('returnGame').textContent);
    $('returnGame').onclick=()=>lesson?exitTutorial():returnToJourney();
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
      '<div id="upperWest"><button id="routeTag"></button><button id="returnGame" hidden></button></div>'+
      '<div id="upperEast">'+
      (localPlayEnabled?'<button id="undoFlight" hidden title="Undo last action" aria-label="Undo last action">'+icon.back+'</button>':'')+
      cbutton('map','View all islands (M)')+cbutton('view','Cinematic view (V)')+
      '<button id="hud-react" type="button" hidden></button>'+cbutton('menu','Journey menu (Esc)')+'</div>'+
      '<button id="placeLabel"><span id="placeTag"></span><strong id="placeName"></strong></button>'+
      '<aside id="company" aria-label="All travelers and Guides">'+
      '<div class="partyHeading"><button id="moveParty" aria-label="Move Travelers"><i aria-hidden="true"></i>Travelers</button>'+
      '<button id="partyLayout" type="button" aria-controls="companions"></button><button id="pinGuide"></button></div>'+
      '<div id="companions" aria-live="polite"></div></aside>'+
      '<div id="routeLens" role="group" aria-label="View the ends of the board">'+
      '<button id="viewPrecipice" aria-label="View the Precipice" title="Look at the Precipice">'+icon.moon+'<span>Precipice</span></button>'+
      '<div id="pathScale" aria-hidden="true"></div>'+
      '<button id="viewSummit" aria-label="View the Summit" title="Look at the Summit"><span>Summit</span>'+icon.sun+'</button></div>'+
      '<button id="exitLens" hidden>Return to play</button><div id="awakening" aria-live="polite"></div>';
    enablePartyLayout();
    $('routeTag').onclick=()=>atlas();
    $('hud-menu').onclick=menu;
    $('hud-view').onclick=()=>showCamera(true);
    $('exitLens').onclick=()=>showCamera(false);
    $('hud-map').onclick=()=>$('entirePath').click();
    if(localPlayEnabled)$('undoFlight').onclick=undo;
    $('pinGuide').onclick=choosePin;
    $('viewPrecipice').onclick=()=>window.CelestialWorld.lookAt(-1);
    $('viewSummit').onclick=()=>window.CelestialWorld.lookAt(1);
    document.addEventListener('keydown',e=>{
      if(document.body.classList.contains('starFlight') || document.body.classList.contains("editing") || !sceneOn() || e.defaultPrevented || $('opening').open || (e.repeat && e.key!==' ') || e.isComposing ||
        e.altKey||e.metaKey||e.ctrlKey || e.target?.isContentEditable || e.target?.matches?.('input,select,textarea,[role=textbox]'))return;
      if (typeof $('soundPanel').showPopover==='function' && $('soundPanel').matches(':popover-open')) return;
      const key=e.key.toLowerCase();
      if(current?.epilogue && !m.open && ['v','m'].includes(key))return;
      // A traveler shortcut may replace the open book, never another dialog.
      if(!camera && (!m.open || m.classList.contains('guideBook'))) {
        if(key==='g') {
          e.preventDefault();
          if(m.open)closeDialog();else guideBook(viewer());
          return;
        }
        if(/^[1-4]$/.test(key) && +key<=s.p.length) {
          e.preventDefault();guideBook(+key-1);return;
        }
      }
      if(m.open)return menuKey(e,key);
      if(camera && !['escape','v','m'].includes(key)) return;
      // Space belongs to Roll on the board. Focus may still be on a HUD
      // button, or an online decision may have replaced the primary action.
      if(key===' ' && !e.shiftKey){
        e.preventDefault();
        if(e.repeat)return;
        const roll=$('rollDice');
        if(roll && !roll.disabled && !travelPending() && mayPlay() && s.phase==='before')roll.click();
        return;
      }
      const fn=key==='escape'?camera?()=>showCamera(false):architectPick?cancelArchitect:menu:
        key==='v'?()=>showCamera(!camera):
        key==='m'?()=>$('entirePath').click():null;
      if (fn) {e.preventDefault();fn()}
    });
  }
  let flashTimer=null;
  // Only a committed reveal launches a star. The Observatory's two glimpses,
  // undo, restoring a save and simply inspecting a card do not count.
  function awaken(previous) {
    if(!sceneOn() || !current || s.revealed.length!==previous.revealed.length+1 ||
       s.revealed.at(-1)!==s.sky)return;
    const k=s.sky;
    const light=alignment(k);
    const opening=!previous.rolled && previous.phase==='spread' && !lesson;
    const moving=!matchMedia('(prefers-reduced-motion: reduce)').matches;
    const duration=opening?3120:2200;
    const delay=opening && moving?Math.round(duration*.89):0;
    // Measure after CelestialStars.sync() arranges the new button on its arc.
    const button=document.querySelector('.spread')?.children[s.spread.indexOf(k)];
    // A tap can leave hover on the new face, right over the falling star.
    if(button) {
      button.classList.add('justAwakened');
      setTimeout(()=>button.classList.remove('justAwakened'),delay+(opening?5200:duration));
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
    // On later rolls the turn panel already explains the new Celestial.
    if(!opening || lesson)return;
    const a=$('awakening');
    a.innerHTML='<span class="'+light+'">'+esc(skyname(k))+'</span><p>'+esc(skies[k][1])+'</p>';
    a.classList.add('sing');
    flashTimer=setTimeout(()=>a.classList.remove('sing'),delay+5200);
    a.style.setProperty('--delay',delay+'ms');
    for(const effect of a.getAnimations?.()??[])window.CelestialReactions?.track(effect);
  }
  let ending=null;
  function endingPrompt(stage,next){
    if(camera)showCamera(false);
    const title=stage.querySelector('h2'),description=stage.querySelector('.sub');
    const actions=stage.querySelector('.controls');
    const recap=stage.querySelector('.hint');
    const roll=next.nodes.filter(node=>node.n>0 && node.watcher);
    const count=Math.max(s.stats.draws,s.revealed.length);
    const returning=next.journey==='9/9';
    const prompt=document.createElement('div');
    prompt.className='starPrompt';
    title.remove();
    if(returning)title.innerHTML='I’ve come a very long way <span>to walk beside you.</span>';
    else if(next.journey==='5/9')title.innerHTML='Somewhere, someone is waiting <span>for you to walk beside them.</span>';
    else title.textContent=s.log[0][1];
    prompt.append(title);
    stage.append(prompt);
    description.textContent=online && online.host!==online.you?'Waiting for the host to return to the room.':'';
    const skip=document.createElement('button'),replay=document.createElement('button');
    skip.id='skipEnding';skip.textContent='Skip';
    replay.id='replayEnding';replay.textContent='Replay';
    skip.onclick=()=>window.CelestialWorld.replayEnding(false);
    replay.onclick=()=>window.CelestialWorld.replayEnding(true);
    stage.append(skip);actions.append(replay);
    // Use the final, public arrangement of the watch. A Guide may have
    // changed places several times. Count each one once, including the Summit.
    recap.className='rollOfGuides';
    recap.innerHTML='<div class="counts">'+roll.length+' Guides <i>✦</i> '+count+
      (count===1?' Celestial':' Celestials')+' awakened</div><div class="names">'+
      roll.map(node=>'<span>The '+esc(node.watcher)+'</span>').join('')+'</div>';
    ending={stage,names:[...recap.querySelectorAll('span')],returning,step:-1,landed:null,done:null};
  }
  function endingFrame(f){
    if(!ending)return;
    const {stage,names,returning}=ending;
    const step=returning?f.time<1640?-1:Math.floor(f.progress+.18):Math.floor(f.progress);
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
  function sync(next,outfits) {
    mount(); current=next;styles=outfits;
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
    stage.classList.remove('home','settled');
    $('routeLens').hidden=next.opening;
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
    // The same dice stay with the traveler. The primary action occupies
    // the gap between them, leaving the same two rows free for Guide actions.
    const steady=!lesson && !architectPick && ['before','after','done','discover','offer'].includes(s.phase);
    const paired=steady && mayPlay() && s.phase!=='after';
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
      if(next.nodes.some(p=>p.can)){
        const tip=document.createElement('div');
        tip.className='landingTip';
        tip.textContent=([...stage.querySelectorAll('button.die:enabled')].some(d=>!d.classList.contains('blockedOnly'))?'Glowing dice show options · ':'')+
          'Select a name to preview · Select an island to move';
        tip.dataset.normal=tip.textContent;
        const panel=document.createElement('div');
        panel.id='landingPreview';panel.hidden=true;
        readout.append(tip,panel);
      }
      stage.append(readout);
    }
    clearTimeout(flashTimer);
    $('awakening').classList.remove('sing');
    if(next.epilogue)endingPrompt(stage,next);
    if (debut) {
      const title=stage.querySelector('h2'),subtitle=stage.querySelector('.sub');
      title.textContent='Choose a Celestial';
      subtitle.textContent='Touch a star in the sky to begin.';
      const prompt=document.createElement('div');
      prompt.className='starPrompt';
      title.remove();subtitle.remove();
      prompt.append(title,subtitle);
      stage.append(prompt);
      if(localGame()) {
        stage.querySelector('.openingWays')?.remove();
        const start=document.createElement('div');start.className='openingWays';
        start.innerHTML='<button id="nameParty">Set up players</button><i>✦</i><button id="summitPeek">Preview the Summit</button><i>✦</i><button id="learnWorld">Tutorial</button>';
        stage.append(start);
        $('nameParty').onclick=setup;$('summitPeek').onclick=()=>preset(42);$('learnWorld').onclick=launchTutorial;
      }
    }
    if (s.phase==='before' && !architectPick) {
      const roll=stage.querySelector('.controls .primary');
      if(roll && mayPlay()){
        roll.id='rollDice';
        roll.setAttribute('aria-keyshortcuts','Space');
        roll.title='Roll (Space)';
        if(!roll.querySelector('svg'))roll.insertAdjacentHTML('afterbegin',icon.dice);
        // Name the location even on Origin, during a test or under the Fool.
        const subline=stage.querySelector('.sub');
        if(subline && !subline.querySelector('b')){
          const title=next.nodes.find(node=>node.n===next.here)?.title;
          if(title)subline.innerHTML='<b>'+esc(title)+'</b> · '+subline.innerHTML;
        }
      }
    }
    if (next.nodes.some(p=>p.can)) steer(next.nodes);
    window.CelestialStars.sync();
    window.MoonDice.sync();
  }
  function release() {
    ending=null;
    document.body.classList.toggle('epilogue',false);
    if (hud) {
      camera=false;window.CelestialWorld?.cinema(false);document.body.classList.remove('cleanSky');
      $('exitLens').hidden=true;
      window.CelestialStars.close(); window.MoonDice.close();
    }
  }
  function focus() {
    if(!sceneOn() || m.open || $('opening').open)return;
    const next=lesson ? document.querySelector('#quickActions .lessonTarget') ||
      document.querySelector('.stage .lessonTarget,.spread .lessonTarget,.landingRow button,#lessonControls .primary,#companions .lit') :
      document.querySelector('.picking .back:enabled,.picking .preview:enabled') || document.querySelector('.stage .landingRow') || document.querySelector('.stage h2');
    (next?.closest('.travelerLine')||next)?.focus?.({preventScroll:true});
  }
  window.Skyward={sync,repaintLooks(){if(styles)paintPortraits(document)},release,awaken,party,guideBook,focus,menu,atlas,extraStep,previewLanding,aimLanding,landingHint,offscreen,endingFrame,unpin(){pins.delete(pinScope())}};
})();
