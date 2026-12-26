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
function assertNoGifts(){
 const before=JSON.stringify(s)
 assert.ok(!canUse(Guide.Shepherd))
 for(const shepherd of [false,true]){
  assert.deepEqual(transfers(shepherd),[])
  for(const g of [...hand()])give(1,g,shepherd)
 }
 assert.equal(JSON.stringify(s),before)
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
        const paired = celestial === Sky.Harmony;
        const weaver = ![Path.ShrineOfVows, Path.TempleOfSilence].includes(tile);
        for (let light = 1; light <= 6; light++)
          for (let dark = 1; dark <= 6; dark++) {
            begin();
            keep([light, dark]);
            assert.equal(
              has('Providence', 0),
              celestial === Sky.Providence && ![Path.SunlessCourt, Path.ShrineOfVows].includes(tile) && light === 1,
            );
            assert.equal(has('Echo Cave', paired ? BOTH_DICE : 1), tile === 1 && celestial !== 5);
            assert.equal(has(Guide.Weaver, BOTH_DICE), weaver && paired);
            for (const i of [0, 1]) assert.equal(has(Guide.Weaver, i), weaver && !paired);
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
test('Harmony pairs optional rerolls and flips both faces once without consuming a reroll', () =>
  check(() => {
    stage({
      tile: Path.EchoCave,
      h: [Guide.Weaver, Guide.Alchemist],
      celestial: Sky.Harmony,
      faces: [1, 5, 1, 3, 6, 2],
    });
    s.revealed.push(Sky.Providence, Sky.Oppression);
    roll([1, 5]);
    const targets = (k) => diceActions().filter((a) => a.source === k).map((a) => a.index);
    for (const source of [Guide.Weaver, Guide.Alchemist, 'Echo Cave', 'Providence'])
      assert.deepEqual(targets(source), [BOTH_DICE]);
    change(Guide.Weaver, BOTH_DICE);
    assert.deepEqual(s.dice, [1, 5]);
    assert.match(s.rollNotes[0], /same pair/);
    assert.ok(!canUse(Guide.Weaver));
    change('Echo Cave', BOTH_DICE);
    assert.deepEqual(s.dice, [1, 3]);
    change('Providence', BOTH_DICE);
    assert.deepEqual(s.dice, [6, 2]); // An optional 6 does not restart Oppression.
    assert.deepEqual(targets(Guide.Alchemist), [BOTH_DICE]);
    change(Guide.Alchemist, BOTH_DICE);
    assert.deepEqual(s.dice, [1, 5]);
    assert.deepEqual(diceActions(), []);
    assert.deepEqual(s.rerolled, ['path:1', 'sky:3']);
    assert.deepEqual(s.usedGuides, [Guide.Weaver, Guide.Alchemist]);
  }));
test('The Alchemist under Harmony can turn a reveal into Quiet Skies or vice versa', () =>
  check(() => {
    for (const face of [6, 1]) {
      stage({ tile: Path.SunrisePass, h: [Guide.Alchemist], celestial: Sky.Harmony });
      roll([face, face]);
      assert.equal(result(), face === 6 ? 'Celestial' : 'Quiet');
      assert.ok(canUse(Guide.Alchemist));
      change(Guide.Alchemist, BOTH_DICE);
      const flipped = 7 - face;
      assert.deepEqual(s.dice, [flipped, flipped]);
      if (face === 6) assert.deepEqual(s.rollNotes, ['Alchemist + Harmony · Both 6 / 6 → 1 / 1']);
      assert.ok(!canUse(Guide.Alchemist));
      assert.deepEqual(s.revealed, [Sky.Harmony]); // No sky change before the result is accepted.
      assert.equal(result(), face === 6 ? 'Quiet' : 'Celestial');
      settleTie();
      assert.equal(s.phase, face === 6 ? 'done' : 'spread');
      assert.deepEqual(s.revealed, face === 6 ? [] : [Sky.Harmony]);
    }
  }));
test('The Fool keeps the Alchemist limited to the higher die at Origin and on Paths', () =>
  check(() => {
    for (const tile of [-1, Path.EchoCave]) {
      stage({ tile, h: [Guide.Alchemist, Guide.Fool], celestial: Sky.Harmony });
      roll([6, 6]);
      assert.ok(!canUse(Guide.Alchemist));
      roll([2, 5]);
      change(Guide.Alchemist, BOTH_DICE);
      assert.deepEqual(s.dice, [2, 5]);
      change(Guide.Alchemist, 1);
      assert.deepEqual(s.dice, [2, 2]);
    }
  }));
test('The Crossroads and Seer each roll exactly one pair under Harmony', () =>
  check(() => {
    stage({ tile: Path.Crossroads, h: [], celestial: Sky.Harmony, faces: [2, 2, 5, 4] });
    s.revealed.push(Sky.Transcendence);
    s.slot[-1] = Guide.Seer;
    roll([1, 5]);
    assert.equal(diceActions().length, 2);
    change('The Crossroads', BOTH_DICE);
    assert.deepEqual(s.dice, [2, 2]);
    assert.equal(result(), 'Celestial');
    change(Guide.Seer, BOTH_DICE);
    assert.deepEqual(s.dice, [5, 4]);
    assert.equal(result(), 'Balance');
    assert.deepEqual(diceActions(), []);
    assert.equal(s.rollNotes.length, 2);
  }));
test('The Fool suppresses automatic and optional Harmony effects at Origin and on Paths', () =>
  check(() => {
    for (const tile of [-1, Path.NarrowGate]) {
      stage({ tile, h: [Guide.Fool, Guide.Weaver], celestial: Sky.Harmony, faces: [3] });
      s.revealed.push(Sky.Oppression);
      roll([6, 5]);
      assert.deepEqual(s.dice, [6, 5]);
      assert.ok(!has(Guide.Weaver, BOTH_DICE));
      change(Guide.Weaver, 1);
      assert.deepEqual(s.dice, [6, 3]);
    }
  }));
test('Swapping the Fool updates the Weaver target without refreshing a spent reroll', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Fool, Guide.Weaver], celestial: Sky.Harmony, faces: [4] });
    s.slot[-1] = Guide.Seer;
    roll([1, 5]);
    replaceWatcher(Guide.Fool);
    assert.ok(has(Guide.Weaver, BOTH_DICE));
    change(Guide.Weaver, 0); // A prior single-die choice is now stale.
    replaceWatcher(Guide.Seer);
    change(Guide.Weaver, BOTH_DICE);
    assert.deepEqual(s.dice, [1, 5]);
    change(Guide.Weaver, 0);
    assert.deepEqual(s.dice, [4, 5]);
    replaceWatcher(Guide.Fool);
    assert.ok(!canUse(Guide.Weaver));
    assert.ok(has('Echo Cave', BOTH_DICE));
  }));
test('A Weaver reroll can unlock Providence on Balance from the Attuned bonus', () =>
  check(() => {
    stage({ tile: 0, h: [Guide.Weaver, Guide.Seer], celestial: 3, faces: [1, 4] });
    roll([5, 2]);
    assert.ok(!has('Providence', 0));
    change(2, 0);
    assert.equal(result(), 'Balance');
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
test('Harmony rerolls both dice for the Gate, then checks only the new Light face for Oppression', () =>
  check(() => {
    stage({ tile: Path.NarrowGate, celestial: Sky.Harmony });
    s.revealed.push(Sky.Oppression);
    roll([6, 4, 6, 2, 3, 5]);
    assert.deepEqual(s.dice, [3, 5]);
    assert.deepEqual(s.rollNotes, [
      'The Narrow Gate + Harmony · Both 6 / 4 → 6 / 2',
      'Oppression + Harmony · Both 6 / 2 → 3 / 5',
    ]);
    roll([6, 2, 3, 6]);
    assert.deepEqual(s.dice, [3, 6]);
    assert.equal(s.rollNotes.length, 1);
    roll([6, 4, 6, 2, 6, 1]);
    assert.deepEqual(s.dice, [6, 1]);
    assert.equal(s.rollNotes.length, 2);
    roll([4, 6]);
    assert.deepEqual(s.rollNotes, []);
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
            const total = dark + Number(!h.length);
            const darkWins = light !== dark && (celestial === 9 ? total < light : total > light);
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
    assert.equal(result(), 'Celestial'); // A pair takes precedence over Attuned and Reversal.
    assert.ok(!canUse(1) && canUse(2));
    change(2, 1);
    assert.equal(result(), 'Balance');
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
test('Without Harmony, optimal Alchemist play wins 21 of 36 rolls at either threshold', () =>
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
      assert.equal(wins, 21);
    }
  }));
test('Harmony lets a Guided Alchemist secure Light on all 30 non-pairs at either threshold', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [Guide.Alchemist], celestial: Sky.Harmony });
      for (let light = 1; light <= 6; light++)
        for (let dark = 1; dark <= 6; dark++) {
          begin();
          roll([light, dark]);
          assert.ok(has(Guide.Alchemist, BOTH_DICE));
          change(Guide.Alchemist, light > dark ? 0 : 1);
          assert.ok(!usedGuide(Guide.Alchemist));
          if (light <= dark) {
            change(Guide.Alchemist, BOTH_DICE);
            assert.deepEqual(s.dice, [7 - light, 7 - dark]);
          }
          assert.equal(result(), light !== dark ? 'Light' : light === 6 ? 'Quiet' : 'Celestial');
        }
    }
  }));
test('Borrowing the Alchemist through Transcendence flips both dice to Quiet Skies even when Lost', () =>
  check(() => {
    stage({ x: 5, h: [], celestial: Sky.Transcendence });
    s.revealed.push(Sky.Harmony);
    s.slot[5] = Guide.Alchemist;
    roll([6, 6]);
    change(Guide.Alchemist, BOTH_DICE);
    assert.deepEqual(s.dice, [1, 1]);
    assert.equal(result(), 'Quiet');
    assert.equal(hand().length, 0);
    assert.equal(s.slot[5], Guide.Alchemist);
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
    assert.equal(result(), 'Quiet');
    assert.ok(has('Providence', 0));
    assert.ok(!has('The Crossroads', 2));
    change('Providence', 0);
    assert.equal(result(), 'Light');
  }));
test('Shrine of Vows blocks dice changes and Temple of Silence blocks all own Guides', () =>
  check(() => {
    stage({ tile: 13, h: [1, 2] });
    roll([2, 3]);
    assert.deepEqual(diceActions(), []);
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
test('Each threshold grants fresh Guide actions, allows Providence and lets a pair clear the sky', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, celestial: 3, h: [1, 2] });
      roll([1, 6]);
      assert.ok(has('Providence', 0));
      change(1, 1);
      assert.deepEqual(s.dice, [1, 1]);
      assert.equal(result(), 'Quiet');
      resolveTest();
      assert.equal(s.phase, 'after');
      settleTie();
      assert.equal(here(), x);
      assert.equal(s.sky, -1);
      assert.equal(s.phase, 'done');
      stage({ x, celestial: 3, h: [1, 2] });
      roll([1, 5]);
      assert.ok(canUse(2));
      resolveTest();
      if (x === 5) assert.equal(here(), 4);
      else assert.equal(s.end, 'the Abyss');
    }
  }));
test('Both thresholds use the full sky and resolve one test without a movement bonus', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [Guide.Wanderer], faces: [1, 2, 5, 4] });
      s.revealed = arr(12, (k) => k);
      // Isolation suppresses Communion everywhere it applies.
      assert.deepEqual(s.revealed.filter(active), s.revealed.filter((k) => k !== Sky.Communion));
      roll([6, 3]);
      assert.deepEqual(s.dice, [1, 2]); // Oppression + Harmony
      assert.equal(result(), 'Light'); // Reversal
      assert.ok(!canUse(Guide.Wanderer));
      change('Providence', BOTH_DICE);
      assert.deepEqual(s.dice, [5, 4]);
      assert.equal(result(), 'Dark');
      assert.deepEqual(routes(), []);
      resolveTest();
      if (x === 5) assert.equal(here(), 4);
      else assert.equal(s.end, 'the Abyss');
    }
  }));
test('Pairs at either threshold clear or open the sky and defer the test regardless of status', () =>
  check(() => {
    for (const x of [-5, 5])
      for (const face of [1, 4])
        for (const h of [[], [Guide.Seer], [Guide.Seer, Guide.Weaver]]) {
          stage({ x, h, celestial: Sky.Harmony });
          roll([face, face]);
          assert.equal(result(), face === 1 ? 'Quiet' : 'Celestial');
          resolveTest();
          assert.equal(s.phase, 'after');
          settleTie();
          if (face === 1) assert.deepEqual(s.revealed, []);
          else {
            assert.equal(s.phase, 'spread');
            reveal(s.spread.indexOf(Sky.Radiance));
            assert.deepEqual(s.revealed, [Sky.Harmony, Sky.Radiance]);
          }
          assert.equal(here(), x);
          assert.equal(s.phase, 'done');
          nextTurn();
          assert.equal(s.a, 1);
          assert.equal(s.test, false);
        }
  }));
test('Leaving and reclaiming the last Guide under Harmony leaves real pairs unchanged', () =>
  check(() => {
    for (const face of [1, 4]) {
      stage({ tile: Path.EchoCave, h: [Guide.Seer], celestial: Sky.Harmony });
      roll([face, face]);
      const original = face === 1 ? 'Quiet' : 'Celestial';
      assert.equal(result(), original);
      leaveGuide(Guide.Seer);
      assert.equal(result(), original);
      assert.deepEqual(routes(), []);
      pickUp();
      assert.equal(result(), original);
      assert.deepEqual(routes(), []);
      assert.deepEqual(s.dice, [face, face]);
      assert.deepEqual(s.revealed, [Sky.Harmony]);
    }
  }));
test('Same-space giving and the Shepherd cannot change a pending threshold tie', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [Guide.Shepherd, Guide.Seer] });
      s.p[1].x = x;
      assert.deepEqual(transfers(), [[1, Guide.Shepherd], [1, Guide.Seer]]);
      assert.ok(canUse(Guide.Shepherd));
      roll([3, 3]);
      assert.equal(result(), 'Celestial');
      assert.deepEqual(transfers(), []);
      assert.ok(!canUse(Guide.Shepherd));
      give(2, Guide.Seer, true);
      give(1, Guide.Shepherd);
      assert.deepEqual(hand(), [Guide.Shepherd, Guide.Seer]);
      assert.equal(result(), 'Celestial');
      assert.deepEqual(s.dice, [3, 3]);
      resolveTest();
      assert.equal(s.phase, 'after');
      assertNoGifts();
      settleTie();
      assert.equal(s.phase, 'spread');
    }
  }));
test('Wanderer, Sunrise Pass, Light 6 and Duality stack while preserving the shortest equivalent action', () =>
  check(() => {
    stage({ x: -2, tile: 2, celestial: 8, h: [7] });
    roll([6, 1]);
    let up = routes().filter((r) => r.d === 1);
    assert.equal(up.map((r) => r.x).join(), '-1,0,1,2,3');
    assert.equal(up.map((r) => r.w).join(), 'false,false,false,false,true');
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
test('At Mercy’s Well a Lost player can borrow the Wanderer on Balance and leave a safety net', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two']);
    preset(29);
    assert.equal(result(), 'Light');
    assert.ok(canUse(Guide.Wanderer));
    pickUp();
    assert.equal(result(), 'Dark'); // Reversal now sees unequal totals.
    assert.ok(routes().every((r) => r.d === -1));
    leaveGuide(Guide.Wanderer);
    assert.equal(result(), 'Light');
    resetSpread();
    assert.ok(!routes().some((r) => r.x === 1));
    resetSpread(Sky.Transcendence);
    move(1, true, 2);
    assert.equal(here(), 1);
    assert.deepEqual(hand(), []);
    assert.equal(s.slot[-1], Guide.Wanderer);
    nextTurn();
    roll([1, 4]);
    move(-1);
    assert.equal(s.phase, 'discover');
    assert.equal(here(), -1);
  }));
test('A watching Wanderer does not change a forced descent or an ordinary Lost tie', () =>
  check(() => {
    stage({ tile: Path.GlassRidge, x: 4, h: [], celestial: Sky.Transcendence });
    s.slot[4] = Guide.Wanderer;
    s.slot[2] = Guide.Seer;
    s.slot[1] = Guide.Weaver;
    roll([3, 3]);
    assert.equal(result(), 'Celestial');
    assert.deepEqual(routes(), []);
    roll([3, 4]);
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
test('Origin is the same center in new games and old saves, even with a traveler named Equilibrium', () =>
  check(() => {
    fresh(['Equilibrium', 'B', 'C', 'D']);
    assert.equal(loc(0), 'Origin');
    assert.equal(s.log[0][1], 'The journey begins at Origin.');
    const messages = [
      'Equilibrium reached Equilibrium.',
      'Equilibrium moves from Light I to Equilibrium.',
      'B moves from Equilibrium to Dark I.',
      'B gives the Weaver to Equilibrium.',
      'The journey begins at Equilibrium.',
    ];
    s.log = messages.map(line => [1, line]);
    s.done = messages[0];
    const saved = decodeSave(JSON.stringify(s));
    assert.deepEqual(saved.p, s.p);
    assert.equal(saved.done, 'Equilibrium reached Origin.');
    assert.deepEqual(saved.log.map(entry => entry[1]), [
      saved.done, 'Equilibrium moves from Light I to Origin.', 'B moves from Origin to Dark I.',
      messages[3], 'The journey begins at Origin.',
    ]);
  }));
test('Every opening Celestial is active at Origin while Path-only abilities need a Path', () =>
  check(() => {
    for (let celestial = 0; celestial < 12; celestial++) {
      fresh(['A', 'B', 'C', 'D']);
      if (hand().includes(Guide.Fool)) s.a = 1;
      reveal(s.spread.indexOf(celestial));
      assert.equal(here(), 0);
      assert.ok(active(celestial));
      assert.equal(path(), -1);
      assert.ok(!canIgnorePath());
      assert.deepEqual(companions(), hand());
      roll([2, 2]);
      assert.equal(result(), 'Celestial');
      assert.equal(s.sky, celestial);
    }
  }));
test('At Origin Harmony pairs Oppression, Providence and the Alchemist flip to Quiet Skies', () =>
  check(() => {
    stage({ h: [Guide.Alchemist], celestial: Sky.Harmony, faces: [1, 5, 6, 6] });
    s.revealed.push(Sky.Oppression, Sky.Providence);
    roll([6, 3]);
    assert.deepEqual(s.dice, [1, 5]);
    change('Providence', BOTH_DICE);
    assert.deepEqual(s.dice, [6, 6]);
    change(Guide.Alchemist, BOTH_DICE);
    assert.deepEqual(s.dice, [1, 1]);
    assert.equal(result(), 'Quiet');
    settleTie();
    assert.deepEqual(s.revealed, []);
  }));
test('At Origin Reversal changes the winner and movement stacks before a fall', () =>
  check(() => {
    stage({ celestial: Sky.Reversal });
    s.revealed.push(Sky.Radiance, Sky.Duality, Sky.Undertow);
    s.p[2].h = [Guide.Guardian];
    s.slot[-1] = Guide.Architect;
    s.slot[-3] = Guide.Seer;
    roll([1, 4]);
    assert.equal(result(), 'Light');
    assert.deepEqual(routes().map((r) => r.x), [1, 2, 3, -1, -2]);
    roll([4, 1]);
    assert.equal(result(), 'Dark');
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-3, 2, -2]]);
    move(-3, false, 2);
    catchFall();
    assert.equal(here(), -2);
    assert.equal(s.slot[-2], Guide.Guardian);
  }));
test('Isolation prevents an opening Martyr offer from Origin but still allows your own Guide', () =>
  check(() => {
    stage({ h: [Guide.Weaver], celestial: Sky.Isolation });
    roll([6, 2]);
    move(1);
    assert.deepEqual(offers(), [[s.a, Guide.Weaver]]);
    offer(1, Guide.Martyr);
    assert.equal(s.phase, 'offer');
    assert.deepEqual(s.p[1].h, [Guide.Martyr]);
    offer(s.a, Guide.Weaver);
    assert.equal(s.slot[1], Guide.Weaver);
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
    assert.equal(s.slot[1], 1);
    assert.deepEqual(hand(), [2, 4]);
    assert.deepEqual(s.dice, [4, 3]);
    done('end');
    replaceWatcher(4);
    assert.equal(s.slot[1], 4);
    assert.deepEqual(hand(), [2, 1]);
    me().h = [];
    assert.ok(!canReplaceWatcher());
  }));
test('Threshold arrivals wait, and only a decisive roll resolves the test', () =>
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
      roll([3, 4]);
      assert.equal(result(), 'Dark');
      resolveTest();
      if (x < 0) assert.equal(s.end, 'the Abyss');
      else assert.equal(here(), 4);
      stage({ x, celestial: 2 });
      roll([3, 1]);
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
    replaceWatcher(1);
    assert.ok(canUse(2));
    replaceWatcher(2);
    assert.deepEqual(hand(), [0, 1]);
    assert.ok(!canUse(1) && !canUse(0));
    assert.deepEqual(s.dice, [3, 2]);
  }));
test('A Dark pickup can rescue a roll, then guard a different Path for the next traveler', () =>
  check(() => {
    stage({ x: -4, tile: Path.EchoCave, h: [], faces: [5, 1] });
    s.slot[-4] = Guide.Seer;
    roll([1, 4]);
    assert.ok(!canUse(Guide.Seer));
    advanceForcedDark();
    assert.equal(s.phase, 'after');
    pickUp();
    change(Guide.Seer, BOTH_DICE);
    assert.deepEqual(s.dice, [5, 1]);
    leaveGuide(Guide.Seer);
    assert.ok(!hand().length && slot(-4));
    pickUp();
    assert.ok(!canUse(Guide.Seer));
    move(-3);
    leaveGuide(Guide.Seer);
    assert.equal(s.slot[-3], Guide.Seer);
    assert.ok(!slot(-4) && !hand().length);
    nextTurn();
    assert.equal(here(), 0);
    roll([1, 5]);
    move(-3);
    assert.equal(here(), -3);
    assert.equal(s.phase, 'discover');
  }));
test('Swapping the Fool toggles Reversal on a pending roll without rolling again', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Fool], celestial: Sky.Reversal });
    s.slot[-1] = Guide.Seer;
    roll([2, 6]);
    assert.equal(result(), 'Dark');
    replaceWatcher(Guide.Fool);
    assert.equal(result(), 'Light');
    assert.ok(canUse(Guide.Seer));
    replaceWatcher(Guide.Seer);
    assert.equal(result(), 'Dark');
    assert.deepEqual(s.dice, [2, 6]);
    assert.deepEqual(s.rollNotes, []);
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
    assert.equal(result(), 'Celestial');
    assert.equal(s.slot[-1], 6);
  }));
test('Sunless Court blocks Light Transcendence, including a watching Fool, but not neutral Harmony', () =>
  check(() => {
    assert.equal(alignment(Sky.Transcendence), 'Light');
    assert.equal(alignment(Sky.Harmony), 'Neutral');
    for (const side of ['Light', 'Dark', 'Neutral'])
      assert.equal(skies.filter((_, k) => alignment(k) === side).length, 4);
    for (const watcher of [Guide.Seer, Guide.Fool]) {
      stage({ tile: Path.SunlessCourt, h: [], celestial: Sky.Transcendence });
      s.slot[1] = watcher;
      s.revealed.push(Sky.Harmony);
      roll([3, 3]);
      assert.ok(!protectedByFool() && !active(Sky.Transcendence));
      assert.deepEqual(companions(), []);
      assert.ok(!canUse(Guide.Seer));
      assert.ok(active(Sky.Harmony));
      assert.equal(result(), 'Celestial');
    }
  }));
test('Only the active player can give on the same space, and giving stops at the roll', () =>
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
      assert.deepEqual(transfers(), []);
      give(0, 2);
      assert.deepEqual(hand(), [2]);
      assert.deepEqual(s.p[0].h, [5]);
      assert.equal(s.phase, 'after');
      assert.deepEqual(s.dice, [3, 4]);
    }
  }));
test('End-of-turn sharing follows the destination and keeps the active turn open', () =>
  check(() => {
    stage({ tile: 8, h: [4, 2] });
    s.map[2] = 9;
    s.p[1].x = 2;
    s.p[2].x = 1;
    assert.deepEqual(transfers(), [[2, 4], [2, 2]]);
    roll([5, 2]);
    assert.deepEqual(transfers(), []);
    move(2);
    assert.equal(s.phase, 'offer');
    assertNoGifts();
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
test('A newly met Guide can be given locally after a voluntary descent or an ordinary Dark win', () =>
  check(() => {
    for (const voluntary of [true, false]) {
      stage({ h: [] });
      s.slot[-1] = Guide.Shepherd;
      s.p[1].x = -1;
      roll(voluntary ? [4, 2] : [2, 4]);
      move(-1);
      assert.equal(s.phase, 'discover');
      assert.equal(transfers().length, 0);
      discover(s.a);
      give(1, Guide.Shepherd);
      assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Shepherd]);
      assert.deepEqual(hand(), []);
      assert.ok(!slot(-1));
    }
  }));
test('End-of-turn gifts respect Isolation at Origin and the Hermitage on a Path', () =>
  check(() => {
    for (const [destination, tile, celestial, allowed] of [
      [2, 9, 6, false],
      [2, 12, -1, false],
      [0, -1, 6, false],
      [0, -1, -1, true],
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
test('Communion allows distant giving before the roll and on arrival unless Isolation blocks it', () =>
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
    assert.equal(transfers().length, 0);
    resetSpread(Sky.Communion);
    assert.ok(transfers().some(([i]) => i === 1));
    roll([5, 3]);
    assert.deepEqual(transfers(), []);
    move(-1);
    assert.equal(s.phase, 'done');
    assert.ok(transfers().some(([i]) => i === 1));
    s.revealed.push(Sky.Isolation);
    assert.deepEqual(transfers(), []);
    for (const x of [-5, 5]) {
      me().x = s.p[1].x = x;
      begin();
      assert.equal(transfers().length, 0);
    }
  }));
test('A pending Dark roll allows a Weaver swap and reroll, with giving only after the Light landing', () =>
  check(() => {
    stage({
      tile: Path.EchoCave,
      h: [Guide.Shepherd, Guide.Architect],
      celestial: Sky.Communion,
      faces: [6],
    });
    s.slot[-1] = Guide.Weaver;
    s.p[1].x = -1;
    roll([1, 5]);
    assert.equal(result(), 'Dark');
    advanceForcedDark();
    assert.equal(s.phase, 'after');
    assertNoGifts();
    replaceWatcher(Guide.Architect);
    assert.ok(canUse(Guide.Weaver));
    advanceForcedDark();
    assert.equal(s.phase, 'after');
    change(Guide.Weaver, 0);
    assert.equal(result(), 'Light');
    assertNoGifts();
    move(0);
    assert.equal(s.phase, 'done');
    assert.ok(canUse(Guide.Shepherd));
    give(1, Guide.Weaver);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Weaver]);
  }));
test('Communion allows gifts during a voluntary Dark discovery and after the pickup', () =>
  check(() => {
    stage({ h: [Guide.Seer, Guide.Architect], celestial: Sky.Communion });
    s.slot[-1] = Guide.Alchemist;
    roll([5, 2]);
    move(-1);
    assert.equal(s.phase, 'discover');
    give(1, Guide.Seer);
    discover(s.a);
    assert.equal(s.phase, 'done');
    give(2, Guide.Alchemist);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Seer]);
    assert.deepEqual(s.p[2].h, [Guide.Alchemist]);
    assert.deepEqual(hand(), [Guide.Architect]);
  }));
test('Ties reopen giving only after Communion is revealed or Quiet Skies clears it', () =>
  check(() => {
    stage({ h: [Guide.Shepherd, Guide.Weaver] });
    s.p[1].x = -1;
    roll([3, 3]);
    assertNoGifts();
    settleTie();
    assert.equal(s.phase, 'spread');
    assertNoGifts();
    reveal(s.spread.indexOf(Sky.Communion));
    assert.ok(canUse(Guide.Shepherd));
    give(1, Guide.Weaver);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Weaver]);
    stage({ h: [Guide.Shepherd, Guide.Weaver], celestial: Sky.Communion });
    s.p[1].x = -1;
    roll([1, 1]);
    assertNoGifts();
    settleTie();
    assert.ok(!transfers().some(([i]) => i === 1));
    assert.ok(canUse(Guide.Shepherd));
    give(2, Guide.Weaver);
    assert.deepEqual(s.p[2].h, [Guide.Weaver]);
  }));
test('An ordinary rescue reopens giving on arrival, including after a Fool swap and reload', () =>
  check(() => {
    const { Shepherd, Guardian, Seer, Alchemist, Fool, Architect, Wanderer, Weaver } = Guide;
    stage({ h: [Shepherd, Fool], celestial: Sky.Communion });
    s.revealed.push(Sky.Reversal);
    s.p[1].x = -1;
    s.p[2].h = [Guardian];
    s.slot = { '-3': Weaver, '-4': Architect, '-5': Seer, 1: Alchemist, 2: Wanderer };
    roll([1, 5]);
    assert.equal(result(), 'Dark');
    advanceForcedDark();
    assert.equal(s.phase, 'catch');
    assertNoGifts();
    catchFall();
    assert.equal(s.phase, 'discover');
    assert.equal(here(), -1);
    assert.ok(canUse(Shepherd));
    assert.ok(transfers().some(([i]) => i === 1));
    s = decodeSave(JSON.stringify(s));
    discover(s.a, Fool);
    assert.deepEqual(hand(), [Shepherd, Guardian]);
    assert.ok(active(Sky.Reversal) && active(Sky.Communion));
    assert.ok(canUse(Shepherd));
    s = decodeSave(JSON.stringify(s));
    give(2, Guardian, true);
    assert.deepEqual(s.p[2].h, [Guardian]);
    nextTurn();
    assert.equal(s.a, 1);
    assert.ok(transfers().length > 0);
  }));
test('Once the last reroll fails, a single fall resolves without a movement choice', () =>
  check(() => {
    stage({ h: [Guide.Weaver], celestial: Sky.Communion, faces: [1] });
    s.slot[-3] = Guide.Seer;
    roll([2, 5]);
    advanceForcedDark();
    assert.equal(s.phase, 'after');
    change(Guide.Weaver, 0);
    advanceForcedDark();
    assert.equal(here(), -3);
    assert.equal(s.stats.falls, 1);
    assert.equal(s.phase, 'discover');
    assert.ok(transfers().some(([i]) => i === 1));
  }));
test('Two travelers can rescue each other on consecutive ordinary falls', () =>
  check(() => {
    stage({ tile: Path.MercysWell });
    s.p[1].x = -1;
    s.p[1].h = [Guide.Guardian];
    s.slot[-4] = Guide.Seer;
    for (const i of [0, 1]) {
      roll([2, 5]);
      move(-4);
      assert.equal(guardianOwner(), 1 - i);
      catchFall();
      assert.equal(here(), -2);
      discover(i);
      assert.ok(hand().includes(Guide.Guardian));
      assert.ok(!slot(-2));
      nextTurn();
    }
  }));
test('Only an outright win with a final Dark face of 6 ends the turn on landing', () =>
  check(() => {
    for (const [tile, faces, hard] of [
      [Path.TempleOfReturn, [3, 5], false],
      [Path.TempleOfReturn, [3, 6], true],
      [Path.FaultLine, [5, 6], false],
    ]) {
      stage({ tile, h: [Guide.Shepherd, Guide.Seer] });
      roll(faces);
      assert.equal(result(), 'Dark');
      move(0);
      assert.equal(s.p[0].x, 0);
      assert.equal(s.a, hard ? 1 : 0);
      assert.equal(s.phase, hard ? 'before' : 'done');
      if (!hard) assert.ok(canUse(Guide.Shepherd));
    }
    stage({ celestial: Sky.Reversal });
    s.slot[-1] = Guide.Seer;
    roll([2, 6]);
    assert.equal(result(), 'Light');
    move(-1);
    assert.equal(s.phase, 'discover');
  }));
test('Rerolling into or out of a Dark 6 changes the landing, with no gifts mid-roll', () =>
  check(() => {
    for (const [initial, face] of [[6, 5], [5, 6]]) {
      stage({ h: [Guide.Weaver], celestial: Sky.Communion, faces: [face] });
      s.slot[-1] = Guide.Seer;
      roll([2, initial]);
      advanceForcedDark();
      assertNoGifts();
      change(Guide.Weaver, 1);
      assert.deepEqual(s.dice, [2, face]);
      advanceForcedDark();
      assert.equal(s.p[0].x, -1);
      assert.ok(s.known[-1] && s.seen[-1]);
      assert.equal(s.slot[-1], Guide.Seer);
      assert.equal(s.a, face === 6 ? 1 : 0);
      assert.equal(s.phase, face === 6 ? 'before' : 'discover');
    }
  }));
test('A pending Dark 6 leaves Path, Celestial and Guide dice changes available', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [], celestial: Sky.Providence, faces: [2, 5] });
    s.slot[-1] = Guide.Alchemist;
    s.slot[-2] = Guide.Seer;
    roll([1, 6]);
    advanceForcedDark();
    assert.ok(has('Providence', 0) && has('Echo Cave', 1));
    pickUp();
    assert.ok(canUse(Guide.Alchemist));
    change('Providence', 0);
    change('Echo Cave', 1);
    change(Guide.Alchemist, 1);
    assert.deepEqual(s.dice, [2, 2]);
    assert.equal(result(), 'Celestial');
  }));
test('A saved Hard Fall respects Undertow and the Guardian but skips pickup either way', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    for (const rescue of [true, false]) {
      preset(20);
      roll([2, 6]);
      assert.ok(canUse(Guide.Alchemist));
      move(-5, false, 2);
      assert.equal(s.catchAt, -3);
      s = decodeSave(JSON.stringify(s));
      if (rescue) catchFall();
      else land();
      assert.equal(s.p[0].x, rescue ? -3 : -5);
      assert.equal(s.slot[-3], rescue ? Guide.Guardian : undefined);
      assert.equal(s.slot[-5], Guide.Seer);
      assert.deepEqual(s.p[0].h, [Guide.Alchemist]);
      assert.deepEqual([s.turn, s.a, s.phase], [2, 1, 'before']);
      assert.deepEqual(decodeSave(JSON.stringify(s)).p, s.p);
    }
  }));
test('The Rampart can prevent a Hard Fall while the Ledge changes only its landing', () =>
  check(() => {
    for (const tile of [Path.Rampart, Path.Ledge]) {
      for (const h of [[], [Guide.Shepherd, Guide.Weaver]]) {
        stage({ tile, h, celestial: Sky.Communion });
        s.revealed.push(Sky.Duality);
        s.slot[-3] = Guide.Alchemist;
        roll([3, 6]);
        advanceForcedDark();
        assert.equal(s.phase, 'after');
        assertNoGifts();
        if (tile === Path.Rampart) {
          stay();
          assert.equal(s.phase, 'done');
          assert.equal(here(), -1);
          assert.equal(canUse(Guide.Shepherd), h.length > 0);
        } else {
          move(-2);
          assert.equal(s.p[0].x, -2);
          assert.equal(s.a, 1);
          assert.equal(s.phase, 'before');
        }
      }
    }
  }));
test('A full recipient cannot receive, trade or have a Guide taken in any sharing window', () =>
  check(() => {
    stage({ h: [4, 1], celestial: Sky.Communion });
    s.p[1].h = [0, 7];
    s.slot[-1] = Guide.Weaver;
    const checkFull = () => {
      assert.ok(!transfers().some(([i]) => i === 1));
      assert.ok(!transfers(true).some(([i]) => i === 1));
      give(1, 1);
      give(1, 1, true);
      give(1, null, 7);
      give(1, 1, 0);
      assert.deepEqual(hand(), [4, 1]);
      assert.deepEqual(s.p[1].h, [0, 7]);
      assert.ok(!usedGuide(4));
    };
    checkFull();
    roll([5, 1]);
    checkFull();
    move(-1);
    checkFull();
    discover(-1);
    checkFull();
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
test('The Shepherd only sends another carried Guide, before rolling or after landing', () =>
  check(() => {
    for (const after of [false, true]) {
      stage({ tile: 1, h: [4, 0] });
      if (after) {
        roll([5, 1]);
        assert.ok(!canUse(Guide.Shepherd));
        move(0);
      }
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
      assert.ok(usedGuide(Guide.Shepherd));
      assert.ok(!canUse(4)); // Only the Shepherd remains.
    }
  }));
test('The Shepherd stays spent through pickups, swaps and a save, without limiting ordinary gifts', () =>
  check(() => {
    const { Shepherd, Guardian, Seer, Alchemist, Fool, Martyr, Architect, Wanderer, Weaver } = Guide;
    stage({ x: -2, tile: Path.EchoCave, h: [Shepherd, Guardian] });
    s.map[-1] = Path.MercysWell;
    s.slot = { '-2': Seer, '-1': Alchemist, 1: Fool, 2: Architect, 3: Wanderer, 4: Weaver };
    give(1, Guardian, true);
    pickUp();
    assert.deepEqual(hand(), [Shepherd, Seer]);
    assert.deepEqual(transfers(true), []);
    give(2, Seer, true);
    roll([5, 1]);
    s = decodeSave(JSON.stringify(s));
    move(-1);
    discover(s.a, Seer);
    assert.ok(!canUse(Shepherd));
    give(3, Alchemist, true);
    assert.equal(s.phase, 'done');
    assert.deepEqual(s.p.map((p) => p.h), [[Shepherd, Alchemist], [Martyr, Guardian], [], []]);
    s.p[3].x = -1;
    give(3, Alchemist);
    assert.deepEqual(hand(), [Shepherd]);
    assert.deepEqual(decodeSave(JSON.stringify(s)).p, s.p);
    pickUp();
    begin();
    assert.ok(canUse(Shepherd));
  }));
test('A full hand can give during a voluntary Dark discovery, and send a new Guide if the Shepherd is unused', () =>
  check(() => {
    for (const shepherd of [false, true]) {
      stage({ tile: Path.EchoCave, h: [Guide.Shepherd, Guide.Weaver] });
      s.slot[-2] = Guide.Seer;
      if (!shepherd) s.p[1].x = -2;
      roll([5, 1]);
      move(-2);
      assert.equal(s.phase, 'discover');
      give(1, Guide.Weaver, shepherd);
      assert.deepEqual(hand(), [Guide.Shepherd]);
      discover(s.a);
      assert.deepEqual(hand(), [Guide.Shepherd, Guide.Seer]);
      give(2, Guide.Seer, true);
      assert.deepEqual(s.p[2].h, shepherd ? [] : [Guide.Seer]);
      assert.ok(!slot(-2));
    }
  }));
test('Isolation blocks the Shepherd before leaving Origin and on returning', () =>
  check(() => {
    stage({ h: [Guide.Shepherd, Guide.Seer], celestial: Sky.Isolation });
    s.map[-1] = Path.EchoCave;
    s.slot[-1] = Guide.Weaver;
    assert.ok(!canUse(Guide.Shepherd));
    roll([4, 1]);
    assert.ok(!canUse(Guide.Shepherd));
    move(-1);
    assert.equal(s.phase, 'discover');
    give(1, Guide.Seer, true);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Seer]);
    discover(-1);
    assert.ok(!canUse(Guide.Shepherd));
    begin();
    assert.ok(!canUse(Guide.Shepherd));
    roll([4, 1]);
    assert.ok(!canUse(Guide.Shepherd));
    move(0);
    assert.equal(here(), 0);
    assert.ok(!canUse(Guide.Shepherd));
    give(1, Guide.Seer, true);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Seer]);
    assert.deepEqual(s.p[1].h, [Guide.Martyr]);
  }));
test('Transcendence lets a watching Shepherd send one companion and stay in place', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Weaver, Guide.Alchemist], celestial: Sky.Transcendence });
    s.slot[-1] = Guide.Shepherd;
    give(1, Guide.Weaver, true);
    give(2, Guide.Alchemist, true);
    assert.deepEqual(hand(), [Guide.Alchemist]);
    assert.equal(s.slot[-1], Guide.Shepherd);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Weaver]);
    assert.deepEqual(s.p[2].h, []);
  }));
test('The Hermitage prevents receiving, but the Shepherd can still give across locations', () =>
  check(() => {
    stage({ tile: 12, h: [4, 0] });
    s.p[1].x = here();
    assert.equal(transfers().length, 0);
    assert.ok(transfers(true).every(([i]) => i !== 1));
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
test('The Shrine stops every dice change while allowing other powers, status, and Benevolence', () =>
  check(() => {
    stage({ tile: Path.ShrineOfVows, h: [Guide.Shepherd, Guide.Alchemist], celestial: Sky.Benevolence });
    s.slot[1] = Guide.Weaver;
    s.revealed.push(Sky.Oppression, Sky.Harmony, Sky.Providence, Sky.Transcendence);
    roll([6, 3]);
    assert.deepEqual(s.dice, [6, 3]);
    assert.deepEqual(scores(), [7, 3]);
    assert.deepEqual(diceActions(), []);
    begin();
    give(2, Guide.Alchemist, true);
    replaceWatcher(Guide.Shepherd);
    roll([1, 4]);
    assert.deepEqual(diceActions(), []);
    begin();
    ignorePath();
    roll([1, 4]);
    assert.ok(canUse(Guide.Weaver));
    assert.ok(has('Providence', BOTH_DICE));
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
test('Duality offers both directions on a Light win and cannot skip a safe landing on Dark', () =>
  check(() => {
    for (const lightWins of [true, false]) {
      stage({ h: [Guide.Shepherd, Guide.Architect], celestial: Sky.Duality });
      s.slot[-1] = Guide.Seer;
      s.slot[-2] = Guide.Weaver;
      roll(lightWins ? [5, 2] : [2, 5]);
      if (lightWins) {
        assert.deepEqual(routes().map((r) => r.x), [1, 2, -1, -2]);
        move(-2, false, 2);
        assert.equal(here(), -2);
        assert.ok(canUse(Guide.Shepherd));
      } else {
        assert.deepEqual(routes().map((r) => r.x), [-1]);
        move(-2, false, 2);
        assert.equal(s.phase, 'after');
        advanceForcedDark();
        assert.equal(here(), -1);
        assert.ok(canUse(Guide.Shepherd));
      }
      assert.equal(s.phase, 'discover');
    }
  }));
test('Undertow forces two steps on Dark wins while Duality and Radiance only extend Light wins', () =>
  check(() => {
    stage({ tile: Path.EchoCave, celestial: Sky.Undertow });
    s.slot = { '-2': Guide.Fool, '-3': Guide.Guardian, '-4': Guide.Architect };
    roll([2, 5]);
    const destinations = () => routes().map((r) => r.x);
    assert.deepEqual(destinations(), [-3]);
    move(-2);
    assert.equal(s.phase, 'after');
    s.revealed.push(Sky.Duality, Sky.Radiance);
    assert.deepEqual(destinations(), [-3]);
    move(-4, false, 3);
    assert.equal(s.phase, 'after');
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
        stage({
          tile: Path.NarrowGate,
          h: borrowed ? [] : [Guide.Architect],
          celestial: Sky.Transcendence,
        });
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
        s.slot[2] = Guide.Seer;
        move(2);
        assert.equal(s.phase, 'done');
        assert.ok(usedGuide(Guide.Architect) && !canUse(Guide.Architect));
      }
    stage({ tile: Path.TempleOfSilence, h: [Guide.Architect] });
    s.seen[-3] = s.seen[-2] = true;
    roll([3, 3]);
    assert.ok(!canUse(Guide.Architect));
    s.map[1] = Path.ShrineOfVows;
    begin();
    roll([1, 4]);
    assert.ok(canUse(Guide.Architect));
    begin();
    roll([2, 2]);
    assert.ok(canUse(Guide.Architect));
    settleTie();
    assert.ok(!canUse(Guide.Architect));
  }));
test('The Architect can change a pending move and the Shrine lock without replaying dice', () =>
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
    roll([6, 4]);
    swap(2, 3);
    assert.deepEqual(s.dice, [6, 4]);
    assert.deepEqual(s.rollNotes, []);
    assert.ok(canUse(Guide.Weaver));
    begin();
    roll([5, 4]);
    swap(2, 3);
    assert.equal(path(), Path.ShrineOfVows);
    assert.ok(!canUse(Guide.Weaver));
  }));
test('An Architect received or borrowed after moving can act once without replaying the move', () =>
  check(() => {
    for (const borrow of [true, false]) {
      stage({ h: [], tile: Path.EchoCave, celestial: borrow ? Sky.Transcendence : -1 });
      s.map[-2] = Path.BeaconHill;
      s.seen[-1] = true;
      s.slot[-2] = Guide.Architect;
      roll([2, 4]);
      move(-2);
      discover(borrow ? -1 : s.a);
      assert.ok(canUse(Guide.Architect));
      swap(-2, -1);
      assert.deepEqual([at(-1), at(-2)], [Path.BeaconHill, Path.EchoCave]);
      assert.equal(here(), -2);
      assert.equal(s.phase, 'done');
      assert.deepEqual(s.dice, [2, 4]);
      assert.equal(slot(-2), borrow);
      assert.ok(!canUse(Guide.Architect));
      swap(-2, -1);
      assert.equal(at(-1), Path.BeaconHill);
      assert.deepEqual(diceActions(), []);
    }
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
          s.revealed = [Sky.Radiance, Sky.Undertow, Sky.Duality, Sky.Transcendence];
          assert.deepEqual(s.revealed.filter(active), s.revealed);
          assert.ok(canUse(Guide.Architect));
          assert.equal(transfers().length, 0);
          const before = [at(1), at(2)];
          if (!after) swap(1, 2);
          roll([2, 6]);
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
      assert.equal(result(), 'Celestial');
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
test('Both threshold returns preserve giving, even after failing the Summit on Dark 6', () =>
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
            roll(x < 0 ? [6, 3] : [1, 6]);
            assert.equal(transfers().length, 0);
            resolveTest();
            assert.equal(s.phase, 'done');
            assert.equal(here(), home);
            assert.equal(s.test, false);
            assert.ok(s.seen[home]);
            if (home < 0) assert.ok(s.known[home]);
            assert.equal(transfers().length, sky === Sky.Isolation ? 0 : h.length);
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
    beacon(1);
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

test('Saved ordinary landings allow Communion gifts in either direction', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two']);
    for (const [dice, destination] of [
      [[5, 2], 1],
      [[5, 2], -1],
      [[2, 5], -1],
    ]) {
      preset(30);
      give(1, Guide.Wanderer);
      roll(dice);
      assertNoGifts();
      move(destination);
      if (destination < 0) discover(-1);
      assert.equal(s.phase, 'done');
      s = decodeSave(JSON.stringify(s));
      give(1, Guide.Weaver);
      assert.ok(s.p[1].h.includes(Guide.Weaver));
    }
  }));
test('Harmony retains spent sources when resuming old and new pending rolls', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(12); // Echo Cave, Providence and Weaver.
    const faces = [4, 1, 2, 1, 6];
    die = () => faces.shift();
    change('Echo Cave', 1);
    const previous = JSON.stringify({ ...s, revealed: [Sky.Providence, Sky.Harmony] });
    s = decodeSave(previous);
    assert.deepEqual(s.dice, [1, 4]);
    assert.deepEqual(s.rollNotes, ['Echo Cave · Dark 5 → 4']);
    assert.ok(!has('Echo Cave', BOTH_DICE));
    change('Providence', BOTH_DICE);
    change(Guide.Weaver, BOTH_DICE);
    s = decodeSave(JSON.stringify(s));
    assert.deepEqual(s.dice, [1, 6]);
    assert.deepEqual(diceActions(), []);
    begin();
    roll([1, 5]);
    for (const source of ['Echo Cave', 'Providence', Guide.Weaver])
      assert.ok(has(source, BOTH_DICE));
  }));
test('Old Origin Martyr offers resume at the roll under Isolation, new valid offers stay open', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(3);
    move(1);
    assert.equal(s.phase, 'offer');
    assert.deepEqual(offers(), [[1, Guide.Martyr]]);
    // The old Origin rule allowed this proposal while Isolation was revealed.
    resetSpread(Sky.Isolation);
    s = decodeSave(JSON.stringify({ ...s, schema: 1 }));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [5, 2]);
    assert.deepEqual([s.to, s.pending, s.catchAt], [null, null, null]);
    assert.deepEqual(offers(), []);
    assert.ok(routes().find((r) => r.x === 1).block);
    // With a companion of our own, an offer is still legal under Isolation.
    hand().push(s.slot[-5]);
    delete s.slot[-5];
    move(1);
    s = decodeSave(JSON.stringify({ ...s, schema: 2 }));
    assert.equal(s.phase, 'offer');
    assert.deepEqual(offers(), [[s.a, hand()[0]]]);
    offer(s.a, hand()[0]);
    assert.equal(here(), 1);
  }));
test('Old Origin rescues recalculate Undertow once and new saves keep the correct catch', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(4);
    move(-3);
    assert.equal(s.phase, 'catch');
    assert.equal(s.catchAt, -1);
    resetSpread(Sky.Undertow);
    s = decodeSave(JSON.stringify({ ...s, schema: 1 }));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 5]);
    assert.deepEqual([s.to, s.pending, s.catchAt], [null, null, null]);
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-3, 2, -2]]);
    move(-3, false, 2);
    s = decodeSave(JSON.stringify({ ...s, schema: 2 }));
    assert.equal(s.phase, 'catch');
    assert.equal(s.catchAt, -2);
    catchFall();
    assert.equal(here(), -2);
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
    assert.equal(decodeSave(JSON.stringify({ ...s, schema: 1 })).phase, 'catch');
    s.catchAt = -4;
    s.pending = { ...s.pending, catchAt: -4, steps: 3, effects: ['Undertow', 'Duality'] };
    // Older journeys could use Duality to pass a safe mandatory landing.
    const oldCatch = JSON.stringify(s);
    for (const watched of [false, true]) {
      const saved = JSON.parse(oldCatch);
      if (watched) {
        saved.slot[-3] = saved.slot[4];
        delete saved.slot[4];
      }
      s = decodeSave(JSON.stringify(saved));
      assert.equal(s.phase, 'after');
      assert.deepEqual(s.dice, [2, 5]);
      assert.deepEqual([s.to, s.catchAt, s.pending], [null, null, null]);
      assert.deepEqual(routes().map((r) => [r.x, r.catchAt]), watched ? [[-3, null]] : [[-5, -3]]);
      move(-5, false, 3);
      assert.equal(s.phase, 'after');
    }
  }));
test('Every practice deal has nine unique Guides and eight unique Paths for all player counts', () =>
  check(() => {
    practiceAction = (fn) => fn();
    for (let seats = 2; seats <= 4; seats++) {
      fresh(arr(seats, (i) => 'Player ' + i));
      for (let i = 0; i < 37; i++) {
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

test('All 36 faces at every status separate real pairs, Balance and wins under Reversal', () =>
  check(() => {
    for (const tile of [-1, Path.MercysWell, Path.FaultLine])
      for (const h of [[], [Guide.Seer], [Guide.Seer, Guide.Weaver]])
        for (const celestial of [-1, Sky.Reversal]) {
          stage({ tile, h, celestial });
          for (let l = 1; l <= 6; l++)
            for (let d = 1; d <= 6; d++) {
              keep([l, d]);
              const delta = l - d + h.length - 1;
              if (l === d) {
                assert.deepEqual(scores(), [l, d]);
                assert.equal(result(), l === 1 ? 'Quiet' : 'Celestial');
                assert.deepEqual(routes(), []);
              } else if (delta === 0) {
                const expected = tile === Path.MercysWell ? 'Light' : tile === Path.FaultLine ? 'Dark' : 'Balance';
                assert.equal(result(), expected);
              } else {
                assert.equal(result(), (delta > 0) !== (celestial === Sky.Reversal) ? 'Light' : 'Dark');
              }
            }
        }
  }));

test('Taking or leaving a Guide recalculates Balance without rolling and never reopens a settled roll', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [], celestial: Sky.Transcendence });
    s.slot[-1] = Guide.Weaver;
    roll([4, 3]);
    assert.equal(result(), 'Balance');
    assert.ok(canUse(Guide.Weaver));
    assert.deepEqual(routes(), []);
    pickUp();
    assert.equal(result(), 'Light');
    leaveGuide(Guide.Weaver);
    assert.equal(result(), 'Balance');
    settleTie();
    assert.equal(s.phase, 'done');
    assert.equal(here(), -1);
    assert.deepEqual(s.revealed, [Sky.Transcendence]);
    pickUp();
    assert.ok(!canUse(Guide.Weaver));
    assert.deepEqual(routes(), []);
    assert.ok(canGiveNow());
  }));

test('Light 6 gives one optional step each way, uses final faces only and never extends a fall', () =>
  check(() => {
    stage({ h: [Guide.Weaver, Guide.Seer], faces: [6] });
    roll([5, 1]);
    assert.deepEqual(routes().map(r => r.x), [1, -1]);
    change(Guide.Weaver, 0);
    assert.deepEqual(routes().map(r => r.x), [1, 2, -1, -2]);
    resetSpread(Sky.Reversal);
    assert.deepEqual(routes().map(r => r.steps), [1]);
    assert.ok(!hardFall());
    keep([6, 6]);
    assert.deepEqual(routes(), []);
  }));

test('A Light jump can leave a gap. Returning across it does not grant additional steps', () =>
  check(() => {
    stage({ x: 1, tile: Path.GlassRidge, h: [Guide.Wanderer] });
    s.p[1].h = [];
    s.slot[1] = Guide.Seer;
    s.seen[1] = true;
    s.map[3] = Path.FaultLine;
    roll([4, 1]);
    move(3, true, 2);
    offer(0, Guide.Wanderer);
    assert.equal(here(), 3);
    assert.ok(!s.seen[2] && !slot(2));
    assert.ok(slot(3));
    begin();
    roll([4, 1]);
    const open = () => routes().filter(r => !r.block).map(r => r.x);
    assert.deepEqual(open(), [1]);
    assert.equal(stayReason(), 'Blocked');
    resetSpread(Sky.Duality);
    assert.deepEqual(open(), [1]);
    roll([6, 1]);
    assert.deepEqual(open(), [1, 0]);
    roll([2, 4]);
    assert.deepEqual(open(), [1]);
    assert.ok(routes()[0].fall);
    move(1);
    assert.equal(here(), 1);
  }));

test('Retracing follows revealed locations toward Dark, stops at gaps and never triggers a forced fall', () =>
  check(() => {
    stage({ x: 2, tile: Path.NarrowGate, h: [Guide.Wanderer] });
    s.slot = {1: Guide.Weaver, 2: Guide.Seer};
    for (const x of [1, 2, -1, -2, -4]) s.seen[x] = true;
    roll([5, 2]);
    const down = () => routes().filter(r => r.d < 0).map(r => r.x);
    assert.deepEqual(down(), [1, 0, -1, -2]);
    assert.ok(routes().every(r => r.d > 0 || !r.w));
    s.seen[-3] = true;
    assert.deepEqual(down(), [1, 0, -1, -2, -3, -4, -5]);
    move(-2, false, 4);
    assert.equal(here(), -2);
    assert.equal(s.stats.falls, 0);
    assert.ok(!usedGuide(Guide.Wanderer));
    assert.equal(s.phase, 'done');
  }));

test('A revealed Temple is an exact destination across gaps and follows the Architect', () =>
  check(() => {
    stage({ h: [Guide.Architect] });
    s.map[3] = Path.TempleOfReturn;
    s.map[4] = Path.NarrowGate;
    s.slot[3] = Guide.Seer;
    s.slot[4] = Guide.Weaver;
    roll([5, 2]);
    const destinations = () => routes().filter(r => r.d === 1 && !r.block).map(r => r.x);
    assert.deepEqual(destinations(), [1]);
    s.seen[3] = s.seen[4] = true;
    assert.deepEqual(destinations(), [1, 3]);
    swap(3, 4);
    assert.deepEqual(destinations(), [1, 4]);
    assert.equal(s.slot[4], Guide.Weaver);
    me().h = [Guide.Fool];
    assert.deepEqual(destinations(), [1]);
    me().h = [];
    move(4, false, 4);
    assert.equal(here(), 4);
    begin();
    roll([5, 2]);
    assert.ok(!routes().some(r => r.x === 5 && !r.block));
    assert.ok(stayReason());
    me().x = -1;
    begin();
    roll([5, 2]);
    assert.ok(!destinations().includes(4));
  }));

test('Beacon Hill works on arrival, on a pending roll and after an Architect swap, once per turn', () =>
  check(() => {
    stage({ h: [Guide.Architect] });
    s.p[1].x = -5;
    s.p[2].x = -3;
    s.map[-1] = Path.BeaconHill;
    s.map[-2] = Path.EchoCave;
    s.seen[-2] = true;
    s.slot[-1] = Guide.Weaver;
    roll([2, 5]);
    move(-1);
    assert.equal(s.phase, 'discover');
    assert.deepEqual(beaconTargets(), [1, 2]);
    beacon(1);
    assert.equal(s.p[1].x, -1);
    assert.equal(s.slot[-1], Guide.Weaver);
    discover(-1);
    beacon(2);
    assert.equal(s.p[2].x, -3);
    begin();
    resetSpread(Sky.Eclipse);
    assert.deepEqual(beaconTargets(), []);
    resetSpread();
    swap(-2, -1);
    assert.deepEqual(beaconTargets(), []);
    begin();
    roll([2, 3]);
    swap(-2, -1);
    assert.deepEqual(beaconTargets(), [2]);
    beacon(2);
    assert.equal(s.p[2].x, -1);
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 3]);
    assert.deepEqual(beaconTargets(), []);
  }));

test('Long journey tests wait for all eight Guides, and always send a failed traveler one step back', () =>
  check(() => {
    for (const journey of ['5/9', '9/9']) {
      fresh(['A', 'B', 'C', 'D'], journey);
      for (const p of s.p) p.h = [];
      me().x = 8;
      me().h = [Guide.Wanderer];
      s.slot = {};
      for (let i = 1; i <= 8; i++) {
        s.seen[i] = true;
        s.slot[i] = i === 8 ? Guide.Architect : i - 1;
      }
      resetSpread();
      begin();
      roll([5, 1]);
      delete s.slot[6];
      move(9);
      assert.equal(here(), 8);
      s.slot[6] = Guide.Martyr;
      move(9);
      offer(0, Guide.Wanderer);
      assert.equal(here(), 9);
      assert.ok(!s.test);
      begin();
      roll([3, 2]);
      assert.equal(result(), 'Balance');
      resolveTest();
      assert.equal(s.phase, 'after');
      settleTie();
      assert.equal(here(), 9);
      begin();
      roll([1, 6]);
      resolveTest();
      assert.equal(here(), 8);
      assert.equal(s.phase, 'done');
      me().x = -darkLimit();
      begin();
      roll([5, 2]);
      resolveTest();
      assert.equal(here(), -darkLimit() + 1);
    }
  }));
