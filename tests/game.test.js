const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Run the actual classic browser scripts without DOM or a network.
const game = new vm.Script(
  ['cards.js', 'engine.js', 'storage.js', 'practice.js']
    .map((file) => readFileSync(join(__dirname, '../public', file), 'utf8'))
    .join('\n') +
    `
function stage({h=[2],tile=-1,celestial=-1,faces=[],x=tile<0?0:tile<8?-1:1}={}){
 fresh(['A','B','C','D'])
 me().h=h;me().x=x
 s.p[1].h=[5];s.p[2].h=[];s.p[3].h=[]
 if(tile>=0)s.map[x]=tile
 resetSpread(celestial);s.slot={};begin(Math.abs(x)===5)
 die=()=>{if(!faces.length)throw Error('Unexpected die roll');return faces.shift()}
}
function has(source,index){
 return diceActions().some(a=>a.source===source&&a.index===index)
}
`,
);
function check(fn) {
  const context = vm.createContext({ assert });
  game.runInContext(context);
  vm.runInContext('(' + fn.toString() + ')()', context);
}
test('All 36 rolls across every Path and sky expose exactly the eligible optional dice actions', () =>
  check(() => {
    for (let tile = -1; tile < 16; tile++)
      for (let celestial = -1; celestial < 12; celestial++) {
        stage({ tile, celestial });
        for (let light = 1; light <= 6; light++)
          for (let dark = 1; dark <= 6; dark++) {
            begin();
            if (needsVow()) declare(-1);
            keep([light, dark]);
            assert.equal(
              has('Providence', 0),
              celestial === 3 && tile >= 0 && tile !== 14 && light === 1,
            );
            assert.equal(has('Echo Cave', 1), tile === 1 && celestial !== 5);
            for (const i of [0, 1]) assert.equal(has(2, i), ![13, 15].includes(tile));
            me().h = [];
            assert.equal(has('The Crossroads', 2), tile === 7 && celestial !== 5);
            me().h = [2];
          }
      }
  }));
test('Light 1, Echo Cave, and Weaver have independent limits, including identical outcomes', () =>
  check(() => {
    stage({ tile: 1, celestial: 3, faces: [1, 5, 3] });
    roll([1, 5]);
    change('Providence', 0);
    assert.match(s.rollNotes[0], /same face/);
    assert.equal(has('Providence', 0), false);
    change('Providence', 0);
    change('Echo Cave', 1);
    assert.equal(s.used, null);
    assert.equal(has('Echo Cave', 1), false);
    assert.equal(has(2, 0), true);
    change(2, 0);
    assert.equal(s.dice.join(), '3,5');
    assert.equal(diceActions().length, 0);
    begin();
    roll([1, 2]);
    assert.ok(has('Providence', 0) && has('Echo Cave', 1));
  }));
test('A Weaver reroll can unlock Providence on a tie, including with a +1 Path', () =>
  check(() => {
    stage({ tile: 0, celestial: 3, faces: [1, 4] });
    roll([5, 2]);
    assert.ok(!has('Providence', 0));
    change(2, 0);
    assert.equal(result(), 'Celestial');
    assert.ok(has('Providence', 0));
    change('Providence', 0);
    assert.equal(result(), 'Light');
    assert.equal(s.used, 2);
  }));
test('Oppression or The Narrow Gate alone rerolls Light once, even on Playtest replacement', () =>
  check(() => {
    for (let [tile, celestial] of [
      [1, 7],
      [9, -1],
    ]) {
      stage({ tile, celestial, faces: [6, 2] });
      roll([6, 5]);
      assert.match(s.rollNotes[0], /same face/);
      if (celestial === 7) assert.match(s.rollNotes[0], /Oppression/);
      if (tile === 9) assert.match(s.rollNotes[0], /The Narrow Gate/);
      roll([6, 5]);
      assert.equal(s.dice.join(), '2,5');
    }
    stage({ tile: 4, celestial: 7 });
    roll([6, 5]);
    assert.equal(s.dice[0], 6);
  }));
test('The Narrow Gate and Oppression check consecutive Light sixes and keep the third face', () =>
  check(() => {
    for (const last of [2, 4, 6]) {
      stage({ tile: 9, celestial: 7, faces: [6, 4, 6, last] });
      roll();
      assert.equal(s.dice.join(), last + ',4');
      assert.equal(s.rollNotes.length, 2);
      assert.match(s.rollNotes[0], /^The Narrow Gate · Light 6 → 6/);
      assert.match(s.rollNotes[1], /^Oppression · Light 6 → /);
      assert.equal(result(), last === 2 ? 'Dark' : last === 4 ? 'Celestial' : 'Light');
    }
    stage({ tile: 9, celestial: 7, faces: [3] });
    roll([6, 6]);
    assert.equal(s.dice.join(), '3,6');
    assert.equal(s.rollNotes.length, 1);
    assert.match(s.rollNotes[0], /^The Narrow Gate/);
    roll([5, 6]);
    assert.equal(s.rollNotes.length, 0);
  }));
test('Ignoring the Gate leaves Oppression active, and the Fool suppresses both', () =>
  check(() => {
    stage({ tile: 9, celestial: 7, faces: [6] });
    s.ignored = true;
    roll([6, 2]);
    assert.equal(s.rollNotes.length, 1);
    assert.match(s.rollNotes[0], /^Oppression/);
    s.ignored = false;
    me().h = [6];
    roll([6, 2]);
    assert.equal(s.rollNotes.length, 0);
  }));
test('The Rampart checks either final face for a 6 only on a Dark win, including Reversal', () =>
  check(() => {
    for (const celestial of [-1, 9])
      for (const h of [[], [1]]) {
        stage({ tile: 5, celestial, h });
        for (let light = 1; light <= 6; light++)
          for (let dark = 1; dark <= 6; dark++) {
            roll([light, dark]);
            const darkWins =
              light === dark ? !h.length : celestial === 9 ? dark < light : dark > light;
            assert.equal(canStayAtRampart(), darkWins && (light === 6 || dark === 6));
          }
      }
    stage({ tile: 5, celestial: 9, h: [1] });
    roll([6, 2]);
    assert.ok(canStayAtRampart());
    change(1, 0);
    assert.ok(!canStayAtRampart());
    stage({ tile: 5, celestial: 5 });
    roll([2, 6]);
    assert.ok(!canStayAtRampart());
  }));
test('Seer may reroll both after Echo Cave without refreshing it', () =>
  check(() => {
    stage({ tile: 1, h: [0], faces: [3, 4, 1] });
    roll([1, 6]);
    change('Echo Cave', 1);
    change(0, 2);
    assert.equal(s.dice.join(), '4,1');
    assert.equal(diceActions().length, 0);
  }));
test('The Alchemist can flip only the higher face and never spends a use on an invalid flip', () =>
  check(() => {
    stage({ h: [1] });
    for (let light = 1; light <= 6; light++)
      for (let dark = 1; dark <= 6; dark++) {
        begin();
        roll([light, dark]);
        assert.equal(canUse(1), light !== dark);
        assert.equal(has(1, 0), light > dark);
        assert.equal(has(1, 1), dark > light);
        const before = JSON.stringify(s);
        if (light <= dark) change(1, 0);
        if (dark <= light) change(1, 1);
        assert.equal(JSON.stringify(s), before);
        if (light === dark) continue;
        change(1, light > dark ? 0 : 1);
        assert.deepEqual(s.dice, light > dark ? [7 - light, dark] : [light, 7 - dark]);
        assert.ok(usedGuide(1) && !canUse(1));
      }
  }));
test('The Alchemist checks current faces after rerolls, before modifiers and even when borrowed', () =>
  check(() => {
    stage({ h: [1, 2], tile: 0, celestial: 9, faces: [3] });
    roll([2, 2]);
    assert.equal(result(), 'Dark'); // Beacon Hill adds 1, then Reversal favors Dark.
    assert.ok(!canUse(1) && canUse(2));
    change(2, 1);
    assert.equal(result(), 'Celestial');
    assert.ok(has(1, 1) && !has(1, 0));
    stage({ h: [], tile: 1, celestial: 10, faces: [2] });
    s.slot[-1] = 1;
    roll([4, 5]);
    assert.ok(has(1, 1));
    change('Echo Cave', 1);
    assert.ok(has(1, 0) && !has(1, 1));
    change(1, 0);
    assert.equal(s.slot[-1], 1);
    assert.equal(hand().length, 0);
  }));
test('Optimal Alchemist play wins 30 of 36 rolls at either threshold', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [1] });
      let wins = 0;
      for (let light = 1; light <= 6; light++)
        for (let dark = 1; dark <= 6; dark++) {
          begin();
          roll([light, dark]);
          if (result() === 'Dark') change(1, 1);
          if (result() === 'Light') wins++;
        }
      assert.equal(wins, 30);
    }
  }));
test('A Light 6 created by the Weaver is not an initial 6', () =>
  check(() => {
    stage({ h: [2], tile: 1, celestial: 7, faces: [6] });
    roll([1, 6]);
    change(2, 0);
    assert.equal(result(), 'Celestial');
    assert.equal(s.rollNotes.length, 1);
  }));
test('The Crossroads rerolls both for a Lost player and can activate Providence', () =>
  check(() => {
    stage({ h: [], tile: 7, celestial: 3, faces: [1, 1, 4] });
    roll([2, 6]);
    change('The Crossroads', 2);
    assert.equal(result(), 'Dark');
    assert.ok(has('Providence', 0));
    assert.ok(!has('The Crossroads', 2));
    change('Providence', 0);
    assert.equal(result(), 'Light');
  }));
test('Shrine of Vows allows the declared Guide and Temple of Silence blocks all own Guides', () =>
  check(() => {
    stage({ tile: 13, h: [1, 2] });
    s.declared = 2;
    roll([2, 3]);
    assert.ok(canUse(2) && !canUse(1));
    stage({ tile: 15, h: [1, 2] });
    roll([2, 3]);
    assert.ok(!canUse(2) && !canUse(1));
  }));
test('Guardian catches an empty Dark fall and Martyr protects Light', () =>
  check(() => {
    stage({ h: [1], tile: 1 });
    s.p[2].h = [3];
    s.slot[-4] = 7;
    roll([1, 4]);
    move(-4);
    assert.ok(canUse(3, 2));
    catchFall();
    assert.equal(here(), -2);
    assert.equal(s.slot[-2], 3);
    assert.equal(s.p[2].h.length, 0);
    stage({ h: [], tile: 8 });
    s.p[1].x = 3;
    s.map[3] = 15;
    roll([4, 1]);
    move(2);
    assert.ok(canUse(5, 1));
    resetSpread(6);
    assert.ok(!canUse(5, 1));
    resetSpread();
    offer(1, 5);
    assert.equal(s.slot[2], 5);
    assert.equal(s.phase, 'done');
  }));
test('Each threshold grants fresh Guide actions, ignores Providence and favors Guided ties', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, celestial: 3, h: [1, 2] });
      roll([1, 6]);
      assert.ok(!has('Providence', 0));
      change(1, 1);
      assert.deepEqual(s.dice, [1, 1]);
      assert.equal(result(), 'Light');
      resolveTest();
      if (x > 0) assert.equal(s.end, 'Enlightenment');
      else assert.equal(here(), -4);
      stage({ x, celestial: 3, h: [1, 2] });
      roll([1, 5]);
      assert.ok(canUse(2));
      resolveTest();
      if (x === 5) assert.equal(here(), 4);
      else assert.equal(s.end, 'the Abyss');
    }
  }));
test('Wanderer, Sunrise Pass and Duality stack while preserving the shortest equivalent action', () =>
  check(() => {
    stage({ x: -2, tile: 2, celestial: 8, h: [7] });
    roll([6, 1]);
    let up = routes().filter((r) => r.d === 1);
    assert.equal(up.map((r) => r.x).join(), '-1,0,1,2');
    assert.equal(up.map((r) => r.w).join(), 'false,false,false,true');
  }));
test('Wanderer can descend by choice on Light wins but never adds a step on Dark wins', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Wanderer] });
    s.slot[-2] = Guide.Seer;
    s.slot[-3] = Guide.Weaver;
    roll([1, 5]);
    assert.deepEqual(routes().map((r) => r.x), [-2]);
    assert.ok(!canUse(Guide.Wanderer));
    move(-3, true, 2);
    assert.equal(here(), -1);
    assert.equal(s.phase, 'after');
    delete s.slot[-2];
    assert.deepEqual(routes().map((r) => [r.x, r.fall, r.w]), [[-3, true, false]]);
    resetSpread(Sky.Reversal);
    assert.equal(result(), 'Light');
    assert.ok(canUse(Guide.Wanderer));
    move(-3, true, 2);
    assert.equal(here(), -3);
    assert.ok(usedGuide(Guide.Wanderer));
    assert.equal(s.stats.falls, 0);
  }));
test('A watching Wanderer does not change a forced descent or a Lost tie', () =>
  check(() => {
    stage({ tile: Path.GlassRidge, x: 4, h: [], celestial: Sky.Transcendence });
    s.slot[4] = Guide.Wanderer;
    s.slot[2] = Guide.Seer;
    s.slot[1] = Guide.Weaver;
    roll([3, 3]);
    assert.equal(result(), 'Dark');
    assert.deepEqual(routes().map((r) => r.x), [2]);
    s.revealed.push(Sky.Undertow);
    assert.deepEqual(routes().map((r) => r.x), [1]);
    assert.ok(!canUse(Guide.Wanderer));
  }));
test('Nine unique Guides stay in play after a full-hand swap and catch', () =>
  check(() => {
    fresh(['One', 'Two']);
    resetSpread();
    begin();
    const [leaving] = hand(),
      incoming = s.slot[-1];
    roll([1, 5]);
    move(-1);
    discover(s.a, leaving);
    assert.equal(s.slot[-1], leaving);
    assert.ok(hand().includes(incoming));
    s.a = 1;
    begin();
    roll([2, 5]);
    assert.equal(target(-1, 1), -1);
    assert.equal(new Set([...s.p.flatMap((p) => p.h), ...Object.values(s.slot)]).size, 9);
  }));
test('Equilibrium suspends every sky without clearing it or preventing Guided ties', () =>
  check(() => {
    for (let celestial = 0; celestial < 12; celestial++) {
      stage({ celestial });
      assert.ok(!active(celestial));
      roll([6, 4]);
      assert.equal(result(), 'Light');
      assert.equal(routes().length, 2);
      roll([2, 2]);
      assert.equal(result(), 'Celestial');
      assert.equal(s.sky, celestial);
      me().x = -1;
      s.map[-1] = 1;
      begin();
      assert.ok(active(celestial));
    }
  }));
test('A Light swap requires a replacement and preserves both counts', () =>
  check(() => {
    stage({ tile: 8, h: [1, 2] });
    s.slot[1] = 4;
    replaceWatcher(7);
    assert.equal(s.slot[1], 4);
    replaceWatcher(2);
    assert.equal(s.slot[1], 2);
    assert.equal(hand().join(), '1,4');
    assert.equal(s.used, null);
    roll([4, 3]);
    replaceWatcher(1);
    assert.equal(s.slot[1], 2);
    done('end');
    replaceWatcher(1);
    assert.equal(s.slot[1], 1);
    me().h = [];
    assert.ok(!canReplaceWatcher());
  }));
test('Threshold arrivals wait, Lost ties are Dark and Guided ones are Light', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ h: [], x: x > 0 ? 4 : -4 });
      s.slot = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
      roll(x > 0 ? [5, 2] : [2, 5]);
      move(x);
      assert.equal(s.phase, 'done');
      assert.ok(!s.test);
      begin();
      assert.ok(s.test);
      roll([4, 4]);
      assert.equal(result(), 'Dark');
      resolveTest();
      if (x < 0) assert.equal(s.end, 'the Abyss');
      else assert.equal(here(), 4);
      stage({ x, celestial: 2 });
      roll([1, 1]);
      resolveTest();
      assert.equal(s.sky, 2);
      if (x > 0) assert.equal(s.end, 'Enlightenment');
      else assert.equal(here(), -4);
    }
  }));
test('Dark falls through Light gaps even when carrying a Guide. Light can step back and fill one', () =>
  check(() => {
    for (const h of [[], [0]]) {
      stage({ tile: 8, h, x: 3 });
      s.slot = { 1: 2, 3: 4 };
      roll([2, 5]);
      assert.equal(
        routes()
          .map((r) => r.x)
          .join(),
        '1',
      );
      delete s.slot[1];
      assert.equal(routes()[0].x, 0);
    }
    stage({ tile: 8, h: [0], x: 3 });
    s.slot = { 1: 2, 3: 4 };
    roll([5, 2]);
    assert.ok(routes().some((r) => r.x === 2 && !r.block));
    move(2);
    offer(0, 0);
    assert.equal(s.slot[2], 0);
    assert.equal(s.phase, 'done');
  }));
test('Repeated Dark swaps preserve the roll and each Guide has its own timing', () =>
  check(() => {
    stage({ tile: 1, h: [0, 1], faces: [2, 4, 3, 5] });
    s.slot[-1] = 2;
    replaceWatcher(0);
    assert.equal(s.slot[-1], 0);
    replaceWatcher(2);
    assert.equal(s.slot[-1], 2);
    assert.ok(!canUse(1));
    roll();
    change(0, 2);
    assert.ok(canUse(1));
    change(1, 1);
    assert.deepEqual(s.dice, [3, 2]);
    assert.ok(!canUse(1));
    assert.ok(!canReplaceWatcher());
  }));

test('Reveal in place, exhaust, then Quiet Skies restores all twelve', () =>
  check(() => {
    fresh(['A', 'B']);
    const positions = s.spread.join();
    reveal(5);
    assert.equal(s.phase, 'before');
    for (const i of [1, 3, 4, 0, 2, 6, 7, 8, 9, 10, 11]) {
      begin();
      roll([3, 3]);
      settleTie();
      reveal(5);
      assert.equal(s.phase, 'spread');
      reveal(i);
      assert.equal(s.phase, 'done');
    }
    assert.equal(positions, s.spread.join());
    assert.equal(new Set(s.revealed).size, 12);
    begin();
    roll([4, 4]);
    settleTie();
    assert.equal(s.phase, 'done');
    assert.equal(s.revealed.length, 12);
    begin();
    roll([1, 1]);
    settleTie();
    assert.equal(s.revealed.length, 0);
    assert.equal(new Set(s.spread).size, 12);
  }));
test('Stacked skies respect prohibitions, alignment shields and additive movement', () =>
  check(() => {
    stage({ tile: 1, h: [7], faces: [1] });
    s.revealed = [11, 6, 0, 8, 7, 9];
    roll([6, 4]);
    assert.equal(result(), 'Light');
    assert.equal(transfers().length, 0);
    assert.equal(routes().filter((r) => r.d === 1).length, 4);
    s.map[-1] = 4;
    begin();
    assert.ok(active(11) && !active(6) && transfers().length);
    s.map[-1] = 1;
    s.revealed.push(5);
    assert.equal(path(), -1);
  }));
test('Transcendence grants the watching Fool while Lost without spending an ability', () =>
  check(() => {
    stage({ tile: 1, h: [] });
    s.slot[-1] = 6;
    s.revealed = [9, 10];
    assert.ok(!canUse(6));
    assert.ok(protectedByFool());
    assert.ok(!active(10));
    assert.equal(path(), -1);
    roll([2, 2]);
    assert.equal(result(), 'Dark');
    assert.equal(s.slot[-1], 6);
  }));
test('Only the active player can offer a Guide before rolling on the same space', () =>
  check(() => {
    for (const tile of [-1, 1, 8]) {
      stage({ tile });
      s.p[1].x = here();
      s.p[2].x = here() + 1;
      s.p[3].x = here() + 2;
      assert.deepEqual(transfers(), [[1, 2]]);
      give(1, null, 5);
      give(1, 2, 5);
      give(2, 2);
      assert.equal(hand().join(), '2');
      assert.equal(s.p[1].h.join(), '5');
      give(1, 2);
      assert.equal(hand().length, 0);
      assert.equal(s.p[1].h.join(), '5,2');
      assert.equal(transfers().length, 0);
      give(1, null, 5);
      assert.equal(hand().length, 0);
      s.a = 1;
      begin();
      give(0, 5);
      assert.equal(s.p[0].h.join(), '5');
      assert.equal(hand().join(), '2');
      assert.equal(s.used, null);
      roll([3, 4]);
      assert.equal(transfers().length, 0);
      give(0, 2);
      assert.equal(hand().join(), '2');
    }
  }));
test('End-of-turn sharing follows the destination and keeps the active turn open', () =>
  check(() => {
    stage({ tile: 8, h: [4, 2], celestial: 11 });
    s.map[2] = 9;
    s.p[1].x = 2;
    s.p[2].x = 1;
    assert.ok(transfers().some(([i]) => i === 1));
    roll([5, 2]);
    assert.equal(transfers().length, 0);
    move(2);
    assert.equal(s.phase, 'offer');
    assert.equal(transfers().length, 0);
    offer(s.a, 2);
    assert.deepEqual(transfers(), [[1, 4]]);
    assert.equal(transfers(true).length, 0);
    give(2, 4);
    give(1, null, 5);
    give(1, 4, 5);
    assert.equal(hand().join(), '4');
    assert.equal(s.p[1].h.join(), '5');
    give(1, 4);
    assert.equal(hand().length, 0);
    assert.equal(s.p[1].h.join(), '5,4');
    assert.equal(s.slot[2], 2);
    assert.equal(s.a, 0);
    assert.equal(s.phase, 'done');
    assert.equal(s.done, s.log[0][1]);
  }));
test('A newly met Dark Guide can be shared once discovery is complete', () =>
  check(() => {
    stage({ h: [] });
    s.slot[-1] = 4;
    s.p[1].x = -1;
    roll([2, 4]);
    move(-1);
    assert.equal(s.phase, 'discover');
    assert.equal(transfers().length, 0);
    discover(s.a);
    give(1, 4);
    assert.equal(s.p[1].h.join(), '5,4');
    assert.equal(hand().length, 0);
    assert.ok(!slot(-1));
  }));
test('End-of-turn gifts respect Isolation and the Hermitage, and Equilibrium remains free', () =>
  check(() => {
    for (const [destination, tile, celestial, allowed] of [
      [2, 9, 6, false],
      [2, 12, -1, false],
      [0, -1, 6, true],
    ]) {
      stage({ tile: 8, celestial });
      if (destination) {
        s.map[destination] = tile;
        s.slot[destination] = 1;
      }
      s.p[1].x = destination;
      roll([5, 2]);
      move(destination);
      assert.equal(s.phase, 'done');
      assert.equal(transfers().length > 0, allowed);
    }
  }));
test('Communion allows distant sharing, Isolation blocks it and Equilibrium ignores both', () =>
  check(() => {
    stage({ tile: 8 });
    assert.equal(transfers().length, 0);
    s.revealed = [11];
    assert.ok(transfers().length);
    s.p[1].x = here();
    s.revealed.push(6);
    assert.equal(transfers().length, 0);
    me().x = 0;
    begin();
    assert.ok(transfers().length);
    assert.ok(transfers().every(([i]) => i !== 1));
    for (const x of [-5, 5]) {
      me().x = s.p[1].x = x;
      begin();
      assert.equal(transfers().length, 0);
    }
  }));
test('A full recipient cannot receive, trade or have a Guide taken in either sharing window', () =>
  check(() => {
    stage({ tile: 8, h: [4, 1] });
    s.p[1].h = [0, 7];
    s.p[1].x = here();
    for (const phase of ['before', 'done']) {
      s.phase = phase;
      assert.equal(transfers().length, 0);
      assert.ok(!transfers(true).some(([i]) => i === 1));
      give(1, 1);
      give(1, 1, true);
      give(1, null, 7);
      give(1, 1, 0);
      assert.deepEqual(hand(), [4, 1]);
      assert.deepEqual(s.p[1].h, [0, 7]);
      assert.ok(!usedGuide(4));
    }
  }));
test('Normal sharing and Communion can give the Shepherd but cannot exchange it', () =>
  check(() => {
    for (const celestial of [-1, 11]) {
      stage({ tile: 1, h: [4], celestial });
      if (celestial < 0) s.p[1].x = here();
      assert.ok(!canUse(4));
      s.p[1].h = [0];
      give(1, 4, 0);
      assert.deepEqual(hand(), [4]);
      assert.deepEqual(s.p[1].h, [0]);
      give(1, 4);
      assert.equal(hand().length, 0);
      assert.deepEqual(s.p[1].h, [0, 4]);
      assert.ok(!usedGuide(4));
      assert.equal(transfers().length, 0);
      give(1, null, 4);
      assert.equal(hand().length, 0);
    }
  }));
test('The Shepherd ability only sends another carried Guide, before or after rolling', () =>
  check(() => {
    for (const after of [false, true]) {
      stage({ tile: 1, h: [4, 0] });
      if (after) roll([1, 5]);
      assert.ok(canUse(4));
      assert.equal(transfers(true).length, 3);
      assert.deepEqual(transfers(true), [
        [1, 0],
        [2, 0],
        [3, 0],
      ]);
      give(1, 4, true);
      give(1, 0, 5, true);
      assert.equal(hand().join(), '4,0');
      assert.ok(!usedGuide(4));
      give(1, 0, true);
      assert.equal(hand().join(), '4');
      assert.equal(s.p[1].h.join(), '5,0');
      assert.ok(usedGuide(4));
    }
  }));
test('Transcendence lets a watching Shepherd send a carried Guide and leaves the watcher in place', () =>
  check(() => {
    stage({ tile: 1, h: [2], celestial: 10 });
    s.slot[-1] = 4;
    give(1, 2, true);
    assert.equal(hand().length, 0);
    assert.equal(s.slot[-1], 4);
    assert.equal(s.p[1].h.join(), '5,2');
  }));
test('The Hermitage prevents receiving, and the Shepherd can give once across locations', () =>
  check(() => {
    stage({ tile: 12, h: [4, 0] });
    s.p[1].x = here();
    assert.equal(transfers().length, 0);
    assert.ok(transfers(true).every(([i]) => i !== 1));
    roll([5, 3]);
    give(2, 0, true);
    assert.equal(s.p[2].h.join(), '0');
    assert.equal(transfers(true).length, 0);
  }));
test('The passive Fool silences the Temple, harmful skies and helpful skies', () =>
  check(() => {
    stage({ tile: 15, h: [6, 0], celestial: 2 });
    s.revealed.push(7, 9);
    assert.equal(path(), -1);
    assert.equal(canIgnorePath(), false);
    assert.equal(canUse(6), false);
    roll([6, 3]);
    assert.equal(result(), 'Light');
    assert.equal(canUse(0), true);
    assert.equal(s.rollNotes.length, 0);
  }));
test('The Fool protects its holder on arrival at the Hermitage until they leave it behind', () =>
  check(() => {
    stage({ h: [6] });
    s.map[1] = 12;
    s.slot[1] = 8;
    s.p[1].x = 1;
    roll([5, 4]);
    move(1);
    assert.equal(s.phase, 'done');
    assert.ok(canReplaceWatcher());
    assert.equal(transfers().length, 0);
    replaceWatcher(6);
    assert.equal(hand()[0], 8);
    assert.equal(s.slot[1], 6);
    assert.ok(!canReplaceWatcher());
    s.p[1].h = [6];
    assert.ok(recipient(1));
  }));
test('The Shrine holds its original vow after gifts and watcher swaps', () =>
  check(() => {
    stage({ tile: 13, h: [4, 1], celestial: 2 });
    s.slot[1] = 2;
    roll([5, 1]);
    assert.equal(s.phase, 'before');
    declare(4);
    give(2, 1, true);
    replaceWatcher(4);
    assert.equal(needsVow(), false);
    declare(2);
    assert.equal(s.declared, 4);
    roll([1, 4]);
    assert.equal(canUse(2), false);
    begin();
    assert.ok(needsVow());
    declare(-1);
    ignorePath();
    roll([1, 4]);
    assert.ok(canUse(2));
    begin();
    s.p[1].x = 1;
    declare(2);
    give(1, 2);
    assert.equal(s.declared, 2);
  }));
test('Declining the Martyr leaves a Lost player able to stay or descend with the same dice', () =>
  check(() => {
    stage({ h: [] });
    roll([5, 2]);
    move(1);
    assert.equal(s.phase, 'offer');
    cancelMove(true);
    assert.equal(s.phase, 'after');
    assert.equal(s.dice.join(), '5,2');
    assert.deepEqual(s.p[1].h, [5]);
    assert.equal(stayReason(), 'Blocked');
    assert.ok(routes().some((r) => !r.block && r.x === -1));
    stay();
    assert.equal(here(), 0);
    assert.equal(s.phase, 'done');
  }));
test('Canceling or declining a proposed Wanderer move does not spend it', () =>
  check(() => {
    stage({ h: [7] });
    roll([4, 1]);
    move(2, true, 2);
    cancelMove();
    assert.ok(canUse(7));
    move(2, true, 2);
    cancelMove(true);
    assert.ok(!usedGuide(7));
    move(2, true, 2);
    assert.deepEqual(offers(), [[0, 7]]);
    offer(0, 7);
    assert.ok(usedGuide(7));
    assert.equal(s.slot[2], 7);
  }));
test('A fall has one destination and one catch, even with Duality', () =>
  check(() => {
    for (const accept of [true, false])
      for (const hasGuardian of [true, false]) {
        stage({ tile: Path.EchoCave, h: [Guide.Wanderer], celestial: Sky.Duality });
        s.slot[-4] = 2;
        if (hasGuardian) s.p[1].h = [Guide.Guardian];
        roll([2, 4]);
        assert.deepEqual(
          routes().map((r) => [r.x, r.steps, r.catchAt]),
          [[-4, 1, hasGuardian ? -2 : null]],
        );
        move(-4, false, 2);
        assert.equal(s.phase, 'after');
        move(-4);
        if (hasGuardian) {
          assert.equal(s.stats.falls, 0);
          if (accept) catchFall();
          else land();
        }
        assert.equal(here(), hasGuardian && accept ? -2 : -4);
        assert.equal(s.stats.falls, hasGuardian && accept ? 0 : 1);
        assert.ok(!usedGuide(Guide.Wanderer));
      }
  }));
test('Undertow sets a mandatory distance while Duality and Radiance offer extra moves', () =>
  check(() => {
    stage({ tile: Path.EchoCave, celestial: Sky.Undertow });
    s.slot = { '-2': Guide.Fool, '-3': Guide.Guardian, '-4': Guide.Architect };
    roll([2, 5]);
    const destinations = () => routes().map((r) => r.x);
    assert.deepEqual(destinations(), [-3]);
    move(-2);
    assert.equal(s.phase, 'after');
    s.revealed.push(Sky.Duality, Sky.Radiance);
    assert.deepEqual(destinations(), [-3, -4]);
    roll([5, 2]);
    assert.deepEqual(destinations(), [0, 1, 2, -2, -3]);
    resetSpread(Sky.Radiance);
    assert.deepEqual(destinations(), [0, 1, -2]);
    roll([2, 5]);
    assert.deepEqual(destinations(), [-2]);
  }));
test('The Ledge can arrest a fall, but never shortens the forced movement', () =>
  check(() => {
    stage({ tile: Path.Ledge, celestial: Sky.Undertow });
    s.revealed.push(Sky.Duality);
    s.p[1].h = [Guide.Guardian];
    roll([1, 4]);
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.soft]), [[-5, 2, false], [-3, 2, true]]);
    move(-3, false, 2);
    assert.equal(here(), -3);
    assert.equal(s.phase, 'done');
    assert.equal(s.stats.falls, 0);
  }));
test('Architect can swap once before or after the roll, including through Transcendence', () =>
  check(() => {
    for (const borrowed of [true, false])
      for (const after of [true, false]) {
        stage({ x: 1, tile: Path.SunlessCourt, h: borrowed ? [] : [Guide.Architect], celestial: Sky.Transcendence });
        if (borrowed) s.slot[1] = Guide.Architect;
        assert.ok(!canUse(Guide.Architect));
        s.seen[-3] = s.seen[-2] = true;
        const cards = [at(-3), at(-2)];
        assert.ok(canUse(Guide.Architect));
        if (after) roll([5, 2]);
        swap(-3, -2);
        assert.deepEqual([at(-2), at(-3)], cards);
        if (!after) roll([5, 2]);
        assert.deepEqual(s.dice, [5, 2]);
        assert.ok(!canUse(Guide.Architect));
        swap(-3, -2);
        assert.deepEqual([at(-2), at(-3)], cards);
        assert.equal(here(), 1);
        if (borrowed) assert.equal(s.slot[1], Guide.Architect);
      }
    stage({ tile: Path.TempleOfSilence, h: [Guide.Architect] });
    s.seen[-3] = s.seen[-2] = true;
    roll([3, 3]);
    assert.ok(!canUse(Guide.Architect));
    s.map[1] = Path.ShrineOfVows;
    begin();
    declare(-1);
    roll([1, 4]);
    assert.ok(!canUse(Guide.Architect));
    begin();
    declare(Guide.Architect);
    roll([2, 2]);
    assert.ok(canUse(Guide.Architect));
    settleTie();
    assert.ok(!canUse(Guide.Architect));
  }));
test('The Architect can change a pending move but cannot undo a declared vow or replay dice', () =>
  check(() => {
    stage({ x: 3, tile: Path.GlassRidge, h: [Guide.Architect, Guide.Weaver] });
    s.seen[2] = s.seen[3] = true;
    s.map[2] = Path.NarrowGate;
    s.slot = { 1: Guide.Seer, 2: Guide.Alchemist, 3: Guide.Guardian };
    roll([2, 5]);
    assert.equal(routes()[0].x, 1);
    swap(2, 3);
    assert.equal(routes()[0].x, 2);
    begin();
    s.map[3] = Path.ShrineOfVows;
    s.map[2] = Path.NarrowGate;
    declare(Guide.Architect);
    roll([6, 4]);
    swap(2, 3);
    assert.deepEqual(s.dice, [6, 4]);
    assert.deepEqual(s.rollNotes, []);
    assert.ok(!canUse(Guide.Weaver));
    begin();
    roll([5, 4]);
    swap(2, 3);
    assert.equal(path(), Path.ShrineOfVows);
    assert.ok(!needsVow() && canUse(Guide.Weaver));
  }));
test('Both thresholds allow the Architect and dice Guides independently, including a watcher', () =>
  check(() => {
    for (const x of [5, -5])
      for (const watcher of [Guide.Alchemist, Guide.Architect])
        for (const after of [true, false]) {
          const companion = watcher === Guide.Architect ? Guide.Alchemist : Guide.Architect;
          stage({ x, h: [companion] });
          s.slot[x] = watcher;
          s.seen[1] = s.seen[2] = true;
          assert.ok(!companions().includes(watcher));
          s.revealed = arr(12, (i) => i);
          assert.deepEqual(s.revealed.filter(active), [Sky.Transcendence]);
          assert.ok(canUse(Guide.Architect));
          assert.equal(transfers().length, 0);
          const before = [at(1), at(2)];
          if (!after) swap(1, 2);
          roll([1, 6]);
          assert.equal(result(), 'Dark');
          if (after) swap(1, 2);
          assert.deepEqual([at(2), at(1)], before);
          assert.ok(!canUse(Guide.Architect) && canUse(Guide.Alchemist));
          change(Guide.Alchemist, 1);
          assert.equal(result(), 'Light');
          assert.deepEqual(routes(), []);
          assert.deepEqual(hand(), [companion]);
          assert.equal(s.slot[x], watcher);
          resolveTest();
          if (x > 0) assert.equal(s.end, 'Enlightenment');
          else assert.equal(here(), -4);
        }
  }));
test('Threshold borrowing preserves Lost ties, respects the Fool and never grants movement', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [], celestial: Sky.Transcendence, faces: [3, 3] });
      s.slot[x] = Guide.Seer;
      roll([2, 4]);
      change(Guide.Seer, BOTH_DICE);
      assert.deepEqual(s.dice, [3, 3]);
      assert.equal(result(), 'Dark');
      assert.ok(!canUse(Guide.Seer));
      assert.equal(hand().length, 0);
      begin();
      s.slot[x] = Guide.Architect;
      s.seen[1] = s.seen[2] = true;
      me().h = [Guide.Fool];
      assert.ok(!active(Sky.Transcendence) && !canUse(Guide.Architect));
      me().h = [Guide.Shepherd];
      s.slot[x] = Guide.Wanderer;
      roll([6, 5]);
      assert.ok(!canUse(Guide.Shepherd) && !canUse(Guide.Wanderer));
    }
  }));
test('Returns to either IV resume normal gifts, show waiting Guides, and respect Isolation', () =>
  check(() => {
    for (const x of [-5, 5])
      for (const sky of [-1, 6])
        for (const known of [true, false])
          for (const h of [[], [0]]) {
            stage({ x, celestial: sky, h });
            const home = Math.sign(x) * 4;
            s.map[home] = x > 0 ? 9 : 1;
            s.slot[home] = 2;
            s.known[home] = known;
            s.p[1].x = home;
            roll(x < 0 ? [6, 3] : [1, 3]);
            assert.equal(transfers().length, 0);
            resolveTest();
            assert.equal(s.phase, 'done');
            assert.equal(here(), home);
            assert.equal(s.test, false);
            assert.ok(s.seen[home]);
            if (home < 0) assert.ok(s.known[home]);
            assert.equal(transfers().length, sky === 6 ? 0 : h.length);
          }
  }));
test('The Shepherd can send a companion and reclaim a waiting Guide without taking a Light watcher', () =>
  check(() => {
    stage({ tile: 1, h: [4, 1] });
    s.slot[-1] = 2;
    replaceWatcher(1);
    give(1, 2, true);
    assert.ok(canPickUp());
    pickUp();
    assert.deepEqual(hand(), [4, 1]);
    assert.equal(slot(-1), false);
    assert.ok(!canUse(4));
    stage({ tile: 9, h: [4] });
    s.slot[1] = 2;
    pickUp();
    assert.deepEqual(hand(), [4]);
    assert.equal(s.slot[1], 2);
  }));
test('Out-of-phase moves, claims, offerings and threshold rolls leave all state untouched', () =>
  check(() => {
    stage({ h: [7] });
    let old = JSON.stringify(s);
    move(1);
    stay();
    nextTurn();
    resolveTest();
    offer(0, 7);
    declare(7);
    ignorePath();
    pickUp();
    assert.equal(JSON.stringify(s), old);
    roll([4, 3]);
    old = JSON.stringify(s);
    move(-5);
    move(2);
    move(1, true, 2);
    resolveTest();
    swap(1, 2);
    assert.equal(JSON.stringify(s), old);
    move(1);
    old = JSON.stringify(s);
    offer(0, 1);
    offer(1, 7);
    offer(-1, 7);
    discover(0);
    land();
    assert.equal(JSON.stringify(s), old);
  }));
test('Stored journeys preserve nine Guides and migrate previous roll and protection fields', () =>
  check(() => {
    fresh(['Alex', 'Alex', 'Uma']);
    assert.equal(who(1), 'Alex (#2)');
    assert.equal(who(2), 'Uma');
    const save = JSON.stringify(s);
    assert.equal(JSON.stringify(decodeSave(save)), save);
    for (const data of [
      'bad',
      '{}',
      'null',
      JSON.stringify({ ...s, rerolled: null }),
      JSON.stringify({ ...s, slot: {} }),
      JSON.stringify({ ...s, phase: 'after' }),
      JSON.stringify({ ...s, schema: 500 }),
    ])
      assert.throws(() => decodeSave(data));
    const old = decodeSave(
      JSON.stringify({
        ...s,
        hermit: true,
        shieldedLegacy: undefined,
        rerolled: ['Refuge', 'Solace', 'Providence'],
        rollNotes: ['Trial · Light 6 → 2'],
      }),
    );
    assert.deepEqual(old.rerolled, ['path:1', 'path:7', 'sky:3']);
    assert.ok(old.shieldedLegacy);
    assert.match(old.rollNotes[0], /^The Narrow Gate/);
  }));

test('An interrupted Dark Wanderer rescue resumes at the original dice, other rescues stay open', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(4);
    s.slot[3] = Guide.Alchemist;
    me().h = [Guide.Wanderer];
    me().x = -1;
    s.slot[-4] = s.slot[-3];
    delete s.slot[-3];
    begin();
    roll([2, 5]);
    move(-4);
    assert.equal(decodeSave(JSON.stringify(s)).phase, 'catch');
    s.catchAt = -3;
    s.pending = { ...s.pending, catchAt: -3, steps: 2, w: true, effects: ['Wanderer'] };
    s = decodeSave(JSON.stringify(s));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 5]);
    assert.deepEqual([s.to, s.catchAt, s.pending], [null, null, null]);
    assert.deepEqual(routes().map((r) => r.catchAt), [-2]);
  }));
test('Undertow counts two steps before a single catch and old longer catches resume at the dice', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(20);
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-5, 2, -3]]);
    move(-5, false, 3);
    assert.equal(s.phase, 'after');
    move(-5, false, 2);
    assert.equal(s.catchAt, -3);
    assert.equal(decodeSave(JSON.stringify(s)).phase, 'catch');
    s.catchAt = -4;
    s.pending = { ...s.pending, catchAt: -4, steps: 3, effects: ['Undertow', 'Duality'] };
    s = decodeSave(JSON.stringify(s));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 5]);
    assert.deepEqual(routes().map((r) => r.catchAt), [-3]);
    // If the mandatory landing is watched, choosing Duality can start a new fall.
    s.slot[-3] = s.slot[4];
    delete s.slot[4];
    assert.deepEqual(routes().map((r) => [r.x, r.catchAt]), [[-3, null], [-5, -4]]);
    move(-5, false, 3);
    assert.equal(decodeSave(JSON.stringify(s)).phase, 'catch');
    assert.equal(s.catchAt, -4);
  }));
test('Every practice deal has nine unique Guides and eight unique Paths for all player counts', () =>
  check(() => {
    practiceAction = (fn) => fn();
    for (let seats = 2; seats <= 4; seats++) {
      fresh(arr(seats, (i) => 'Player ' + i));
      for (let i = 0; i < 22; i++) {
        preset(i);
        const decoded = decodeSave(JSON.stringify(s));
        assert.equal(decoded.p.length, seats);
        assert.equal(new Set(Object.values(decoded.map)).size, 8);
      }
    }
  }));
test('A forced step with no gap is not a long fall, and only actual landings count', () =>
  check(() => {
    stage({ tile: 10, x: 3 });
    s.slot[1] = 4;
    roll([2, 4]);
    move(1, false, 2);
    assert.equal(here(), 1);
    assert.equal(s.stats.falls, 0);
  }));
