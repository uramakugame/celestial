'use strict';
// Run with node --test tests/rules.test.cjs.
// Loads the unmodified client rules and tutorial in their browser script order.
// No sockets, external dependencies, DOM, or user data.
const { readFileSync, existsSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const root = existsSync(join(__dirname, '../match.js')) ? join(__dirname, '..') : join(__dirname, '../full');
const { createMatch } = require(join(root,'match.js'));
const scripts = ['cards', 'engine', 'actions', 'cues', 'storage', 'practice', 'tutorial'].map(name =>
  readFileSync(join(root,'public',name + '.js'), 'utf8'));
new Script([...scripts, '(' + suite.toString() + ')()'].join('\n'), {filename:'rules-fixture.js'})
  .runInNewContext({ test, assert, structuredClone, createMatch });

function suite() {
  // All card deals are shuffled by fresh(). Seed for reproducible failures.
  let seed = 294611;
  Math.random = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const people = ['Ari','Sol','Kai','Luz'];
  const eq = assert.equal;
  const same = (a,b) => assert.deepEqual(structuredClone(a),structuredClone(b));
  const phase = p => eq(s.phase,p,'turn '+s.turn+' at '+here()+' '+s.phase+' should be '+p+' '+s.log[0]?.[1]);
  function check() {
    const all = s.p.flatMap(p => p.h).concat(Object.values(s.slot));
    same(all.sort(),[0,1,2,3,4,5,6,7,8]);
    assert(s.p.every(p=>p.h.length<=2 && boardNums().includes(p.x) && s.seen[p.x]));
    assert(s.p.every(p=>p.x<=0||slot(p.x)));
    assert(s.log.length<=200);
    eq(new Set(s.spread).size,12);
    eq(new Set(s.revealed).size,s.revealed.length);
  }
  function start(journey,n) {
    fresh(people.slice(0,n),journey);
    phase('spread');
    const [dark,light] = journey.split('/').map(Number);
    same(boardNums(),Array.from({length:dark+1+light},(_,i)=>i-dark));
    same(boardNums().filter(x=>s.seen[x]),[-dark,0,light]);
    eq(Object.keys(s.known).length,0);
    eq(Object.keys(s.slot).length,dark);
    eq(Object.keys(s.map).length,dark+light-2);
    eq(new Set(Object.values(s.map)).size,dark+light-2);
    for (const x of boardNums().filter(isPath)) {
      assert(at(x)>=0 && at(x)<16 && (at(x)<8)===(x<0));
    }
    check();
    commands.reveal(s.spread.indexOf(Sky.Harmony));
    phase('before');
  }
  function rotate() {
    phase('done');
    check();
    const turn = s.turn;
    commands.nextTurn();
    eq(s.turn,turn+1);
    phase('before');
    eq(s.test,isThreshold(here()));
  }
  function nextLeaderTurn() {
    rotate();
    while (s.a!==0) {
      // Pool a Guide at Origin whenever possible, then pass with double ones.
      if (s.p[0].x===0 && !s.p[0].h.length && hand().length) {
        commands.give(0,hand()[0]);
        eq(s.p[0].h.length,1);
      }
      roll([1,1]);
      eq(result(),'Quiet');
      const order = s.spread.slice();
      commands.settleTie();
      same(order,s.spread);
      eq(s.revealed.length,0);
      rotate();
    }
  }
  for (const journey of ['5/5','5/9','9/9']) {
    for (const n of [2,3,4]) {
      test(journey+' with '+n+' travelers, fresh deal to Enlightenment', t=>{
        start(journey,n);
        // No manual edits of any game, map, hand or turn. Only the dice
        // use practice inputs. Collect and offer one Guide at a time.
        let climbed = 0;
        while (here()!==lightLimit()) {
          assert(s.turn<1000,'leader never reached Summit');
          phase('before');
          roll([5,2]);
          eq(result(),'Light');
          if (s.test) {
            eq(here(),-darkLimit());
            commands.resolveTest();
            eq(here(),1-darkLimit());
            eq(s.test,false);
          } else {
            const dest = here()+(hand().length ? 1 : -1);
            commands.move(dest);
            if (s.phase==='offer') {
              eq(here(),dest-1);
              eq(s.to,dest);
              eq(slot(dest),false);
              eq(dest,++climbed);
              commands.offer(0,hand()[0]);
              eq(slot(dest),true);
            } else if (s.phase==='discover') {
              eq(hand().length,0);
              commands.discover(0);
              eq(hand().length,1);
            }
            eq(here(),dest);
          }
          nextLeaderTurn();
        }
        eq(climbed,lightLimit());
        eq(s.test,true);
        // Try a failed test, then step back onto the guarded Summit.
        roll([2,5]);
        eq(routes().length,0);
        commands.resolveTest();
        eq(here(),lightLimit()-1);
        nextLeaderTurn();
        roll([5,2]);
        commands.move(lightLimit());
        phase('done');
        nextLeaderTurn();
        eq(here(),lightLimit());
        eq(s.test,true);
        roll([5,2]);
        commands.resolveTest();
        phase('end');
        eq(s.end,'Enlightenment');
        eq(here(),lightLimit());
        check();
        t.diagnostic(s.turn+' turns, '+s.stats.tests+' threshold tests');
      });
      test(journey+' with '+n+' travelers, fresh deal to the Abyss', t=>{
        start(journey,n);
        for (let depth=1;depth<=darkLimit();depth++) {
          for (let traveler=0;traveler<n;traveler++) {
            eq(s.a,traveler);
            eq(here(),1-depth);
            eq(s.test,false);
            roll([1,5]);
            eq(result(),'Dark');
            commands.move(-depth);
            phase('discover');
            eq(s.known[-depth],true);
            eq(s.seen[-depth],true);
            commands.discover(-1);
            rotate();
          }
        }
        eq(s.test,true);
        // Matching dice leave the traveler at the threshold for another turn.
        roll([1,1]);
        commands.settleTie();
        eq(here(),-darkLimit());
        rotate();
        eq(s.test,true);
        roll([2,6]);
        eq(routes().length,0);
        eq(hardFall(),false);
        commands.resolveTest();
        phase('end');
        eq(s.end,'the Abyss');
        eq(here(),-darkLimit());
        check();
        t.diagnostic(s.turn+' turns, '+s.stats.tests+' threshold tests');
      });
    }
  }
  // Use the tutorial’s real dice, page transitions, backtracking, and retry
  // check. Only paint and focus are stubbed since this suite has no DOM.
  globalThis.render = function() {
    const page=lessonPlan[lesson.steps.length-1].page;
    lesson.current=typeof page==='function'?page():page;
  };
  tutorialFocus=()=>{};
  for (const opening of [-1,1]) test('Tutorial, first step '+opening+' through final page',()=>{
    lesson={};
    restartTutorial();
    function step(action,...args) {
      const count=lesson.steps.length, from=lesson.current.title;
      commands[action](...args);
      tutorialChanged();
      render();
      eq(lesson.steps.length,count+1,from);
      check();
    }
    lessonNext();
    step('reveal',5);
    step('roll');
    same(s.dice,[2,5]);
    previousLessonStep();
    phase('before');
    step('roll');
    step('change',Guide.Seer,BOTH_DICE);
    same(s.dice,[5,2]);
    for(const x of [opening,-opening]) {
      if (s.a===1) step('roll');
      step('move',x);
      if(x>0) step('offer',s.a,hand()[0]);
      else step('discover',s.a);
      phase('done');
      eq(here(),x);
      step('nextTurn');
    }
    step('give',3,Guide.Wanderer);
    step('roll');
    step('move',-2);
    phase('catch');
    eq(here(),0);
    eq(s.to,-2);
    step('catchFall');
    eq(here(),-1);
    eq(s.seen[-2],undefined);
    step('discover',-1);
    step('nextTurn');
    step('roll');
    eq(result(),'Balance');
    step('settleTie');
    const before=structuredClone(s);
    commands.give(2,Guide.Wanderer,true);
    tutorialChanged();
    eq(lesson.retry,true);
    same(s,before);
    render();
    step('give',s.p.findIndex(p=>p.x===1),Guide.Wanderer,true);
    step('nextTurn');
    step('roll');
    eq(result(),'Celestial');
    step('reveal',6);
    same(s.revealed,[Sky.Communion,Sky.Radiance]);
    lessonNext();
    eq(here(),3);
    step('roll');
    step('move',5);
    step('offer',0,Guide.Shepherd);
    step('nextTurn');
    eq(s.test,true);
    step('roll');
    step('resolveTest');
    phase('end');
    eq(s.end,'Enlightenment');
    eq(lesson.steps.length,lessonPlan.length);
    eq(lessonPlan.length,31);
    lesson=null;
  });
  // Targeted edge cases below use explicit starting arrangements. All fixture
  // states must survive the production save decoder with nine unique Guides.
  const {Seer,Alchemist,Weaver,Guardian,Shepherd,Martyr,Fool,Wanderer,Architect}=Guide;
  function fixture(hands=[[Seer],[Guardian],[Architect],[Shepherd]], sky=[]) {
    fresh(people,'5/5');
    const remaining=Object.values(Guide).filter(g=>!hands.flat().includes(g));
    eq(remaining.length,5);
    hands.forEach((h,i)=>s.p[i].h=h.slice());
    for(let i=1;i<=5;i++) s.slot[-i]=remaining.shift();
    s.revealed=sky.slice();
    s.sky=sky.at(-1)??-1;
    begin();
    check();
  }
  function position(index,x,pathId) {
    if (pathId!==undefined) {
      const other=boardNums().find(y=>s.map[y]===pathId);
      if (other!==undefined) s.map[other]=s.map[x];
      s.map[x]=pathId;
    }
    if (x>0 && !slot(x)) {
      const source=boardNums().find(y=>y<0 && slot(y));
      s.slot[x]=s.slot[source];
      delete s.slot[source];
    }
    arrive(s.p[index],x);
    begin();
  }
  function snapshot() {
    check();
    const text=JSON.stringify({...s,schema:saveSchema});
    const parsed=decodeSave(text);
    delete parsed.schema;
    same(parsed,s);
    return parsed;
  }
  function match() {
    const room=createMatch(people,snapshot());
    return {
      room, view:()=>room.view().game,
      act:(owner,name,...args)=>room.act([owner],{name,args}),
    };
  }
  test('Save decoder restores journey sizes and old save format',()=>{
    for (const journey of journeys) {
      start(journey,4);
      const old=structuredClone(s);
      fresh(people,journey==='9/9'?'5/5':'9/9');
      s=decodeSave(JSON.stringify(old));
      same(s,old);
      snapshot();
    }
    start('5/5',4);
    const old=structuredClone(s);
    delete old.journey;
    old.log=[[1,'The journey begins at Equilibrium.']];
    eq(decodeSave(JSON.stringify(old)).journey,'5/5');
    eq(decodeSave(JSON.stringify(old)).log[0][1],'The journey begins at Origin.');
    assert.throws(()=>decodeSave(JSON.stringify({...s,schema:50})),/Unknown save/);
    assert.throws(()=>decodeSave(JSON.stringify({...s,slot:{}})),/Invalid game position/);
  });
  test('Round-trip of provisional, cancelled and committed moves',()=>{
    fixture();
    roll([5,2]);
    s=snapshot();
    commands.move(1);
    s=snapshot();
    phase('offer');
    commands.cancelMove();
    phase('after');
    eq(s.to,null);
    eq(here(),0);
    eq(s.seen[1],undefined);
    commands.move(-1);
    s=snapshot();
    phase('discover');
    const card=s.slot[-1];
    commands.discover(0,Seer);
    eq(s.slot[-1],Seer);
    same(hand(),[card]);
    eq(slot(-1),true);
    commands.replaceWatcher(card);
    eq(s.slot[-1],card);
    same(hand(),[Seer]);
    commands.pickUp();
    eq(slot(-1),false);
    commands.leaveGuide(Seer);
    eq(s.slot[-1],Seer);
    snapshot();
  });
  test('Online public projection masks unknown cards on every board',()=>{
    for (const journey of journeys) {
      const room=createMatch(people,null,journey);
      const view=room.view().game;
      same(view.map,{});
      same(Object.values(view.slot),Array(darkLimit(view)).fill(-1));
      same(view.spread,Array(12).fill(-1));
      room.act([0],{name:'reveal',args:[3]});
      const after=room.view().game;
      same(after.spread.filter(v=>v!==-1),after.revealed);
      eq(after.spread[3],after.sky);
    }
  });
  test('Hard Fall passes over Dark I without revealing its identity',()=>{
    fixture();
    roll([2,6]);
    const {act,view}=match();
    act(0,'move',-2);
    const after=view();
    same(after.map,{'-2':s.map[-2]});
    eq(after.slot[-1],-1);
    eq(after.known[-1],undefined);
    eq(after.slot[-2],s.slot[-2]);
    eq(after.landingFall,'Hard Fall');
    eq(after.p[0].x,-2);
  });
  test('Stargazer’s Point hides first candidate, shows pair and then only chosen card',()=>{
    fixture();
    position(1,1,Path.Observatory);
    roll([4,4]);
    const {act,view}=match();
    act(0,'reveal',2);
    same(view().preview,[2]);
    same(view().spread,Array(12).fill(-1));
    act(0,'reveal',8);
    same(view().spread.filter(v=>v!==-1),[s.spread[2],s.spread[8]]);
    act(0,'reveal',8);
    same(view().spread.filter(v=>v!==-1),[s.spread[8]]);
    eq(view().phase,'done');
  });
  test('A provisional offer keeps a Path hidden until a Guide is placed',()=>{
    fixture();
    roll([5,2]);
    const {act,view}=match();
    act(0,'move',1);
    eq(view().phase,'offer');
    eq(view().p[0].x,0);
    same(view().map,{});
    act(0,'cancelMove');
    same(view().map,{});
    act(0,'moveOffer',1,0,Seer);
    eq(view().p[0].x,1);
    eq(view().slot[1],Seer);
    eq(view().map[1],s.map[1]);
    eq(view().phase,'done');
  });
  test('Guardian owner can catch a fall or let it continue',()=>{
    fixture();
    s.p[0].h.push(s.slot[-1]);
    delete s.slot[-1];
    roll([1,5]);
    commands.move(-2);
    phase('catch');
    eq(s.catchAt,-1);
    eq(s.to,-2);
    eq(here(),0);
    for(const [action,dest] of [['catchFall',-1],['fall',-2]]) {
      const {act,room,view}=match();
      eq(room.view().decision,1);
      act(1,action);
      eq(view().p[0].x,dest);
      eq(view().phase,'discover');
      eq(view().stats.falls,dest===-1?0:1);
      if (dest===-1) eq(view().slot[-1],Guardian);
      same(view().map,{[dest]:s.map[dest]});
      eq(room.view().decision,0);
    }
  });
  test('Recipient consent for gifts and Martyr offerings',()=>{
    fixture([[Seer],[Martyr],[Architect],[Shepherd]]);
    const gift=match();
    const before=gift.view();
    gift.act(0,'give',1,Seer,false);
    eq(gift.room.view().decision,1);
    eq(gift.room.view().prompt.kind,'gift');
    same(gift.view().p[1].h,[Martyr]);
    gift.act(1,'respond',true);
    same(gift.view().p[1].h,[Martyr,Seer]);
    same(journeyCues(before,gift.view()),['give']);
    commands.give(2,Seer);
    roll([5,2]);
    commands.move(1);
    for(const yes of [false,true]) {
      const {act,room,view}=match();
      act(0,'offer',1,Martyr);
      eq(room.view().decision,1);
      eq(room.view().prompt.kind,'martyr');
      eq(view().p[0].x,0);
      act(1,'respond',yes);
      eq(view().p[0].x,yes?1:0);
      eq(view().phase,yes?'done':'after');
      eq(view().martyrDeclined,!yes);
      eq(view().slot[1],yes?Martyr:undefined);
      eq(view().seen[1],yes?true:undefined);
    }
  });
  test('Keep watch leaves a companion at the Precipice to win their own escape',()=>{
    fixture();
    position(0,-2,Path.BeaconHill);
    position(1,-5);
    roll([5,2]);
    eq(stayReason(),'Keep watch');
    const {act,room,view}=match();
    act(0,'stay');
    eq(room.view().prompt,null);
    eq(view().p[1].x,-5);
    eq(view().p[0].x,-2);
    eq(view().phase,'done');
    eq(view().keptWatch,true);
    act(0,'nextTurn');
    eq(view().a,1);
    eq(view().test,true);
    eq(view().keptWatch,false);
    assert.throws(()=>act(0,'beacon',1));
    assert.throws(()=>act(1,'move',-2));
    commands.stay();
    rotate();
    roll([5,2]);
    const second=match();
    second.act(1,'move',-2);
    eq(second.view().test,false);
    eq(second.view().phase,'discover');
    eq(second.view().p[1].x,-2);
    eq(second.view().p[0].x,-2);
    commands.move(-2);
    phase('discover');
    snapshot();
  });
  test('The Shepherd signals direction only after a distant transfer is accepted',()=>{
    for(const send of [true,false]) {
      fixture(send ? [[Shepherd,Seer],[],[Weaver],[Guardian]] : [[Shepherd],[Seer],[Weaver],[Guardian]], [Sky.Duality]);
      position(0,-2,Path.Rampart);
      position(1,2,Path.GlassRidge);
      roll(send ? [5,2] : [2,6]);
      if (!send) {
        eq(canUse(Shepherd),false);
        commands.stay(); // Resolve the Old Fortress before requesting help.
        phase('done');
      }
      const {act,view}=match();
      const offer=()=>send ? act(0,'give',1,Seer,true) : act(0,'requestGuide',1);
      const before=structuredClone(view());
      offer();
      same(journeyCues(before,view()),[]);
      act(1,'respond',false);
      same(journeyCues(before,view()),[]);
      offer();
      const pending=view();
      if(send) act(1,'respond',true);
      else act(1,'respond',true,Seer);
      const after=view();
      same(journeyCues(pending,after),[send?'shepherdSend':'shepherdReceive']);
      same(after.dice,before.dice);
      same(journeyCues(after,after),[]);
      eq(shepherdDirection(after,pending),null);
    }
  });
  test('The Shepherd receives once and a subsequent ordinary gift has its own cue',()=>{
    fixture([[Shepherd],[Seer,Weaver],[],[Guardian]]);
    position(1,-3);
    roll([3,4]);
    eq(result(),'Dark');
    same(shepherdDonors(),[]);
    const locked=snapshot();
    commands.requestGuide(1,Seer);
    same(s,locked);
    roll([3,3]);
    same(shepherdDonors(),[1,3]);
    const before=snapshot();
    commands.requestGuide(1,Guardian);
    same(s,before);
    commands.requestGuide(1,Seer);
    same(hand(),[Shepherd,Seer]);
    same(s.p[1].h,[Weaver]);
    same(journeyCues(before,s),['shepherdReceive']);
    eq(result(),'Celestial');
    eq(canUse(Shepherd),false);
    same(shepherdDonors(),[]);
    const received=snapshot();
    commands.give(2,Seer);
    same(journeyCues(received,s),['give']);
    eq(shepherdDirection(received,s),null);
  });
  test('Architect swaps only revealed Paths on the same side, retaining occupants',()=>{
    fixture([[Architect],[Guardian],[Seer],[Shepherd]]);
    position(1,-1,Path.BeaconHill);
    position(2,-3,Path.Rampart);
    position(3,2,Path.Observatory);
    same(swaps(),[[-3,-1]]);
    const before=structuredClone(s);
    commands.swap(-3,2);
    commands.swap(-2,-1);
    same(s,before);
    commands.swap(-3,-1);
    eq(s.map[-1],Path.Rampart);
    eq(s.map[-3],Path.BeaconHill);
    eq(canUse(Architect),false);
    same(s.p,before.p);
    same(s.slot,before.slot);
    snapshot();
  });
  test('Wanderer jumps to Light II, leaves Light I hidden, and can return across the gap',()=>{
    fixture([[Wanderer],[Guardian],[Seer],[Shepherd]]);
    roll([5,2]);
    assert(routes().find(r=>r.x===2).w);
    commands.move(2);
    commands.offer(0,Wanderer);
    eq(s.seen[2],true);
    eq(s.seen[1],undefined);
    eq(slot(1),false);
    assert(usedGuide(Wanderer));
    nextLeaderTurn();
    roll([5,2]);
    eq(routes().find(r=>r.x===0).travel,'Return');
    commands.move(0);
    eq(here(),0);
    eq(s.seen[1],undefined);
  });
  test('Summit needs a complete chain even with unused movement range',()=>{
    fixture(undefined,[Sky.Radiance]);
    position(0,3,Path.Observatory);
    roll([5,2]);
    assert(routes().find(r=>r.x===5).block);
    commands.move(5);
    phase('after');
    eq(here(),3);
    eq(s.to,null);
  });
  test('Oppression plus Duality requires both dice to be rerolled before moving',()=>{
    fixture(undefined,[Sky.Oppression,Sky.Duality]);
    roll([6,6,1,4]);
    phase('oppression');
    eq(routes().length,0);
    s=snapshot();
    eq(oppressionAction().index,BOTH_DICE);
    commands.rerollOppression();
    phase('after');
    same(s.dice,[1,4]);
    eq(result(),'Dark');
    same(routes().map(r=>r.x),[-1]);
    snapshot();
  });
  test('Shrine blocks dice changes until Benevolence automatically suppresses it',()=>{
    fixture(undefined,[Sky.Oppression]);
    position(0,1,Path.ShrineOfVows);
    roll([6,5]);
    phase('after');
    same(diceActions(),[]);
    begin();
    s.revealed.push(Sky.Benevolence);
    eq(path(),-1);
    roll([6,5,3]);
    phase('oppression');
    commands.rerollOppression();
    eq(canUse(Seer),true);
  });
  test('Alchemist and Weaver under Duality can each handle a pair only once',()=>{
    fixture([[Alchemist,Weaver],[],[Seer],[Guardian]],[Sky.Duality]);
    roll([2,2]);
    commands.change(Alchemist,BOTH_DICE);
    same(s.dice,[5,5]);
    eq(canUse(Alchemist),false);
    eq(canUse(Weaver),true);
    commands.change(Weaver,BOTH_DICE);
    eq(canUse(Weaver),false);
    same(s.usedGuides,[Alchemist,Weaver]);
    snapshot();
  });
  test('Path rules take priority over Harmony and unequal faces never open the sky',()=>{
    fixture([[Alchemist,Weaver],[],[Seer],[Guardian]],[Sky.Harmony]);
    for (const [x,tile,outcome,rule] of [
      [0,undefined,'Light',skyname(Sky.Harmony)],
      [-1,Path.MercysWell,'Light',pathName(Path.MercysWell)],
      [1,Path.FaultLine,'Dark',pathName(Path.FaultLine)],
    ]) {
      position(0,x,tile);
      roll([2,3]);
      same(rollDecision(),{outcome,rule});
      eq(skyOpportunity(),false);
      commands.reveal(s.spread.indexOf(Sky.Reversal));
      phase('after');
      same(s.revealed,[Sky.Harmony]);
      eq(canUse(Weaver),true);
      snapshot();
    }
  });
  test('An interrupted Skyward v11 Harmony preview reloads at the original roll',()=>{
    fixture([[Alchemist,Weaver],[],[Seer],[Guardian]],[Sky.Harmony]);
    roll([2,3]);
    const interrupted={...s,schema:4,phase:'spread',ignored:false,balanceWin:'Light',
      preview:[s.spread.indexOf(Sky.Reversal)]};
    s=decodeSave(JSON.stringify(interrupted));
    delete s.schema;
    phase('after');
    same(s.preview,[]);
    eq('ignored' in s || 'balanceWin' in s,false);
    same(rollDecision(),{outcome:'Light',rule:skyname(Sky.Harmony)});
    snapshot();
  });
  test('All Skyward practice positions keep unique cards and can be reloaded',()=>{
    const previous=practiceAction;
    try {
      practiceAction=fn=>fn();
      for (let n=2;n<=4;n++) {
        for (let i=0;i<=55;i++) {
          fresh(people.slice(0,n));
          preset(i);
          check();
          eq(new Set(Object.values(s.map)).size,darkLimit()+lightLimit()-2);
          eq(decodeSave(JSON.stringify(s)).p.length,i===48?4:n);
          if (i===40) assert(shepherdDonors().length);
          if (i===41) eq(result(),'Dark');
          if (i===1 || i===47) {
            eq(here(),0);eq(hardFall(),i===47);
            const landing=i===47?-3:-2;
            same(routes().map(r=>r.x),[landing]);
            commands.move(landing);eq(here(),landing);
            eq(s.slot[landing],Alchemist);
            phase('discover');
            eq(s.landingFall,i===47?'Hard Fall':'Fall');
          }
          if (i===52) {
            eq(at(here()),Path.Observatory);
            eq(result(),'Light');assert(observing());
            eq(stayReason(),'');
            commands.stay();
            phase('after');
            assert(!s.keptWatch);
            commands.move(3);
            phase('offer');assert(observing());
            commands.offer(0,Seer);
            eq(here(),3);assert(!observing());
          }
          if (i===32 || i===45) {
            const where=here();
            eq(at(where),Path.BeaconHill);
            eq(stayReason(),'Keep watch');
            commands.stay();
            phase('done');
            eq(here(),where);
            eq(s.keptWatch,true);
            snapshot();
          }
          if (i===23) {
            assert(hardFall() && canLeave() && !canWatch(s.a));
            commands.leaveGuide(Fool);
            eq(result(),'Light');eq(stayReason(),'Keep watch');
            commands.pickUp();
            assert(hardFall() && !canWatch(s.a));
            snapshot();
          }
          if (i===54) {
            assert(hardFall() && active(Sky.Undertow));
            assert(slot(-1) && !slot(-2) && slot(-3));
            same(routes().map(r=>[r.steps,r.x,r.catchAt]),[[3,-3,null]]);
            commands.move(-3);
            phase('discover');
            eq(here(),-3);
            snapshot();
          }
          if (i===55) {
            assert(active(Sky.Reversal) && path()===Path.WeepingWillow);
            same(scores(),[6,6]);
            eq(result(),'Balance');
            assert(!hardFall() && !skyOpportunity());
            snapshot();
          }
          if (i===53) {
            assert(!canWatch(0) && !canWatch(1) && !canKeepWatch());
            commands.replaceWatcher(Seer);
            assert(!canWatch(0) && canWatch(1) && !canKeepWatch());
            snapshot();
          }
          if (i===51) {
            eq(s.test,true);
            eq(result(),'Light');
            same(routes().map(r=>[r.travel,r.x]),[['The Watchfire',-1]]);
            commands.move(-1);
            eq(here(),-1);
            eq(s.test,false);
            snapshot();
          }
          if (i===10 || i===43) {
            const range=routes().filter(r=>!r.block);
            same(s.dice,[i===43?6:5,2]);
            eq(range.filter(r=>r.d===1).length,i===43?5:4);
            eq(range.filter(r=>r.d===-1).length,i===43?3:2);
          }
          if (i===42) {
            eq(here(),lightLimit());
            eq(s.p[1].x,-darkLimit());
            eq(s.test,true);
          }
        }
      }
    } finally {
      practiceAction=previous;
    }
  });
  test('Eclipse and Fool suppress Rampart, Undertow stacks with Hard Fall',()=>{
    fixture(undefined,[Sky.Undertow]);
    position(0,-1,Path.Rampart);
    roll([1,6]);
    eq(routes()[0].steps,3);
    eq(canStayAtRampart(),true);
    s.revealed.push(Sky.Eclipse);
    eq(canStayAtRampart(),false);
    eq(routes()[0].steps,3);
    fixture([[Fool],[Seer],[Guardian],[Shepherd]],[Sky.Undertow]);
    position(0,-1,Path.Rampart);
    roll([1,6]);
    eq(canStayAtRampart(),false);
    eq(routes()[0].steps,2);
  });
  test('All 216 face combinations across hand sizes and Reversal at Origin',()=>{
    for(const reversed of [false,true]) {
      for(const count of [0,1,2]) {
        const deals=[
          [[],[Seer,Guardian],[Architect],[Shepherd]],
          [[Seer],[Guardian],[Architect],[Shepherd]],
          [[Seer,Guardian],[],[Architect],[Shepherd]],
        ];
        fixture(deals[count],reversed?[Sky.Reversal]:[]);
        for(let l=1;l<=6;l++) for(let d=1;d<=6;d++) {
          begin();
          roll([l,d]);
          const delta=l-d+count-1;
          const expected=l===d?(l===1?'Quiet':'Celestial'):delta===0?'Balance':
            (delta>0)!==reversed?'Light':'Dark';
          eq(result(),expected);
          eq(hardFall(),expected==='Dark' && d===6);
          const legal=routes().filter(r=>!r.block);
          if(expected==='Light') {
            assert(legal.some(r=>r.x===-1));
            eq(legal.some(r=>r.x===1),count>0);
          } else if(expected==='Dark') {
            same(legal.map(r=>r.x),[d===6?-2:-1]);
          } else same(legal,[]);
        }
      }
    }
  });
  test('Isolation prevents shared hands and a voluntary Martyr offer',()=>{
    fixture([[Seer],[Martyr],[Guardian],[Shepherd]],[Sky.Isolation]);
    same(transfers(),[]);
    eq(eligibleMartyr(),-1);
    roll([5,2]);
    commands.move(1);
    same(offers(),[[0,Seer]]);
  });
  test('Communion quiets one visible card and leaves the spread in place',()=>{
    fixture(undefined,[Sky.Radiance,Sky.Communion]);
    const order=s.spread.slice();
    roll([5,5]);
    commands.quiet(s.spread.indexOf(Sky.Communion));
    phase('done');
    same(s.revealed,[Sky.Radiance]);
    eq(s.sky,Sky.Radiance);
    same(s.spread,order);
    snapshot();
  });
  test('Providence and Echoing Depths reroll their respective dice once',()=>{
    fixture(undefined,[Sky.Providence]);
    position(0,-1,Path.EchoCave);
    roll([1,5]);
    commands.change(skyname(Sky.Providence),0);
    eq(s.dice[1],5);
    const light=s.dice[0];
    commands.change(pathName(Path.EchoCave),1);
    eq(s.dice[0],light);
    same(s.rerolled,['sky:3','path:1']);
    assert(diceActions().every(a=>a.source===Seer));
    snapshot();
  });
  test('Transcendence allows a watching Seer while the traveler stays Lost',()=>{
    fixture([[],[Guardian,Martyr],[Shepherd],[Architect]],[Sky.Transcendence]);
    const seerX=boardNums().find(x=>s.slot[x]===Seer);
    position(0,seerX,Path.EchoCave);
    roll([4,3]);
    eq(result(),'Balance');
    eq(canUse(Seer),true);
    eq(hand().length,0);
    commands.change(Seer,BOTH_DICE);
    eq(usedGuide(Seer),true);
    eq(s.slot[seerX],Seer);
  });
  test('Hallowed Grove and Twilight Terrace filter sky by alignment',()=>{
    fixture(undefined,[Sky.Undertow,Sky.Radiance]);
    position(0,-1,Path.HallowedGrove);
    eq(active(Sky.Undertow),false);
    eq(active(Sky.Radiance),true);
    position(0,1,Path.SunlessCourt);
    eq(active(Sky.Undertow),true);
    eq(active(Sky.Radiance),false);
  });
  test('Ledge permits a soft landing on an empty Dark space',()=>{
    fixture();
    position(0,-1,Path.Ledge);
    s.p[1].h.push(s.slot[-2]);
    delete s.slot[-2];
    roll([1,5]);
    const soft=routes().find(r=>r.soft);
    eq(soft.x,-2);
    eq(soft.catchAt,null);
    commands.move(soft.x);
    phase('done');
    eq(here(),-2);
    eq(s.stats.falls,0);
    snapshot();
  });
  test('A Lost traveler wins by one at the Willow and loses by Balance at Narrow Crossing',()=>{
    fixture([[],[Alchemist,Weaver],[Seer],[Guardian]]);
    position(0,-1,Path.WeepingWillow);
    roll([3,2]);
    same(scores(),[3,2]);
    eq(result(),'Light');
    position(0,1,Path.FaultLine);
    roll([3,2]);
    same(scores(),[3,3]);
    eq(result(),'Dark');
  });
  test('The Waystone is a shortcut only after being revealed and watched',()=>{
    fixture();
    position(1,3,Path.TempleOfReturn);
    roll([5,2]);
    const shortcut=routes().find(r=>r.x===3);
    eq(shortcut.travel,pathName(Path.TempleOfReturn));
    commands.move(3);
    phase('done');
    eq(here(),3);
    eq(s.seen[1],undefined);
    eq(s.seen[2],undefined);
    snapshot();
  });
  test('Cloud’s Edge and Undertow add one step each to a Hard Fall',()=>{
    fixture(undefined,[Sky.Undertow]);
    position(0,1,Path.GlassRidge);
    roll([2,6]);
    same(routes().map(r=>r.steps),[4]);
    commands.move(-3);
    eq(s.landingFall,'Hard Fall');
    eq(here(),-3);
    eq(s.seen[-1],undefined);
    eq(s.seen[-2],undefined);
  });
  test('Dawn’s Passage, Radiance, Light 6 and Wanderer stack toward Light',()=>{
    fixture([[Wanderer],[Seer],[Guardian],[Shepherd]],[Sky.Radiance]);
    position(0,-1,Path.SunrisePass);
    roll([6,1]);
    const climb=routes().filter(r=>r.d===1);
    same(climb.map(r=>r.x),[0,1,2,3,4]);
    same(climb.filter(r=>r.w).map(r=>r.x),[4]);
    commands.move(4);
    commands.offer(0,Wanderer);
    phase('done');
    eq(here(),4);
    eq(s.seen[3],undefined);
    snapshot();
  });
  test('Veiled Valley blocks gifts, but still allows replacing its watcher',()=>{
    fixture();
    position(0,1,Path.HiddenValley);
    position(1,1);
    eq(recipient(1),false);
    commands.give(1,Seer);
    same(hand(),[Seer]);
    commands.replaceWatcher(Seer);
    eq(s.slot[1],Seer);
    snapshot();
  });
  test('Abandoned Monastery prevents invoking a Guide even from Transcendence',()=>{
    fixture(undefined,[Sky.Transcendence]);
    position(0,1,Path.TempleOfSilence);
    roll([5,3]);
    eq(canUse(Seer),false);
    eq(permit(s.slot[1]),false);
  });
}
