const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Run the actual classic browser scripts without DOM or a network.
const game = new vm.Script(
  ['cards.js', 'engine.js']
    .map((file) => readFileSync(join(__dirname, '../public', file), 'utf8'))
    .join('\n') +
    `
function stage({h=[2],tile=-1,celestial=-1,faces=[],x=tile<0?0:tile<8?-1:1}={}){
 fresh(['A','B','C','D'])
 me().h=h;me().x=x
 s.p[1].h=[5];s.p[2].h=[];s.p[3].h=[]
 if(tile>=0)s.map[x]=tile
 s.sky=celestial;begin(Math.abs(x)===5)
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
            keep([light, dark]);
            assert.equal(
              has('Providence', 0),
              celestial === 3 && tile >= 0 && tile !== 14 && light === 1,
            );
            assert.equal(has('Refuge', 1), tile === 1 && celestial !== 5);
            for (const i of [0, 1]) assert.equal(has(2, i), ![13, 15].includes(tile));
            me().h = [];
            assert.equal(has('Solace', 2), tile === 7 && celestial !== 5);
            me().h = [2];
          }
      }
  }));
test('Light 1, Refuge, and Weaver have independent limits, including identical outcomes', () =>
  check(() => {
    stage({ tile: 1, celestial: 3, faces: [1, 5, 3] });
    roll(false, [1, 5]);
    change('Providence', 0);
    assert.match(s.rollNotes[0], /same face/);
    assert.equal(has('Providence', 0), false);
    change('Providence', 0);
    change('Refuge', 1);
    assert.equal(s.used, null);
    assert.equal(has('Refuge', 1), false);
    assert.equal(has(2, 0), true);
    change(2, 0);
    assert.equal(s.dice.join(), '3,5');
    assert.equal(diceActions().length, 0);
    begin();
    roll(false, [1, 2]);
    assert.ok(has('Providence', 0) && has('Refuge', 1));
  }));
test('A Weaver reroll can unlock Providence on a tie, including with a +1 Path', () =>
  check(() => {
    stage({ tile: 0, celestial: 3, faces: [1, 4] });
    roll(false, [5, 2]);
    assert.ok(!has('Providence', 0));
    change(2, 0);
    assert.equal(result(), 'Celestial');
    assert.ok(has('Providence', 0));
    change('Providence', 0);
    assert.equal(result(), 'Light');
    assert.equal(s.used, 2);
  }));
test('Oppression and Trial each handle initial sixes, even on Playtest replacement', () =>
  check(() => {
    for (let [tile, celestial] of [
      [1, 7],
      [9, -1],
      [9, 7],
    ]) {
      stage({ tile, celestial, faces: [6, 2] });
      roll(false, [6, 5]);
      assert.match(s.rollNotes[0], /same face/);
      if (celestial === 7) assert.match(s.rollNotes[0], /Oppression/);
      if (tile === 9) assert.match(s.rollNotes[0], /Trial/);
      roll(false, [6, 5]);
      assert.equal(s.dice.join(), '2,5');
    }
    stage({ tile: 4, celestial: 7 });
    roll(false, [6, 5]);
    assert.equal(s.dice[0], 6);
  }));
test('Both Seer candidates face the automatic reroll before selection', () =>
  check(() => {
    stage({ h: [0], tile: 1, celestial: 7, faces: [6, 2, 3, 6, 5, 1] });
    roll(true);
    assert.equal(s.choices.join(), '3,2,1,5');
    assert.equal(diceActions().length, 0);
    keep(s.choices[0]);
    assert.equal(result(), 'Light');
    assert.equal(s.used, 0);
  }));
test('Light 6 created by the Alchemist is not an initial 6', () =>
  check(() => {
    stage({ h: [1], tile: 1, celestial: 7 });
    roll(false, [1, 6]);
    change(1, 0);
    assert.equal(result(), 'Celestial');
    assert.equal(s.rollNotes.length, 1);
  }));
test('Solace rerolls both for a Lost player and can activate Providence', () =>
  check(() => {
    stage({ h: [], tile: 7, celestial: 3, faces: [1, 1, 4] });
    roll(false, [2, 6]);
    change('Solace', 2);
    assert.equal(result(), 'Dark');
    assert.ok(has('Providence', 0));
    assert.ok(!has('Solace', 2));
    change('Providence', 0);
    assert.equal(result(), 'Light');
  }));
test('Faith allows the declared Guide and Devotion blocks all own Guides', () =>
  check(() => {
    stage({ tile: 13, h: [1, 2] });
    s.declared = 2;
    roll(false, [2, 3]);
    assert.ok(canUse(2) && !canUse(1));
    stage({ tile: 15, h: [1, 2] });
    roll(false, [2, 3]);
    assert.ok(!canUse(2) && !canUse(1));
  }));
test('Healer and Martyr cards become usable at the same time as their action buttons', () =>
  check(() => {
    stage({ h: [3, 1], tile: 1 });
    s.slot[-2] = 7;
    roll(false, [1, 4]);
    move(-2);
    assert.ok(canUse(3));
    s.sky = 6;
    assert.ok(!canUse(3));
    s.sky = -1;
    discover(2);
    assert.equal(s.p[2].h[0], 7);
    assert.equal(s.used, 3);
    stage({ h: [], tile: 8 });
    s.p[1].x = 3;
    s.map[3] = 15;
    roll(false, [4, 1]);
    move(2);
    assert.ok(canUse(5, 1));
    s.sky = 6;
    assert.ok(!canUse(5, 1));
    s.sky = -1;
    offer(1, 5);
    assert.equal(s.slot[2], 5);
    assert.equal(s.phase, 'done');
  }));
test('Each threshold grants a fresh Guide action, no sky or Path, and a new turn after a Guided tie', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, celestial: 3, h: [1, 2] });
      roll(false, [1, 6]);
      assert.ok(!has('Providence', 0));
      change(1, 0);
      assert.equal(result(), 'Celestial');
      resolveTest();
      assert.equal(s.phase, 'done');
      assert.equal(here(), x);
      begin();
      roll(false, [1, 5]);
      assert.ok(canUse(2));
      resolveTest();
      if (x === 5) assert.equal(here(), 4);
      else assert.equal(s.end, 'Despair');
    }
  }));
test('Wanderer, Resurgence and Duality stack while preserving the shortest equivalent action', () =>
  check(() => {
    stage({ x: -2, tile: 2, celestial: 8, h: [7] });
    roll(false, [6, 1]);
    let up = routes().filter((r) => r.d === 1);
    assert.equal(up.map((r) => r.x).join(), '-1,0,1,2');
    assert.equal(up.map((r) => r.w).join(), 'false,false,false,true');
  }));
test('Nine unique Guides stay in play after a full-hand swap and catch', () =>
  check(() => {
    fresh(['One', 'Two']);
    s.sky = -1;
    const [leaving] = hand(),
      incoming = s.slot[-1];
    roll(false, [1, 5]);
    move(-1);
    discover(s.a, leaving);
    assert.equal(s.slot[-1], leaving);
    assert.ok(hand().includes(incoming));
    s.a = 1;
    begin();
    roll(false, [2, 5]);
    assert.equal(target(-1, 1), -1);
    assert.equal(new Set([...s.p.flatMap((p) => p.h), ...Object.values(s.slot)]).size, 9);
  }));
test('Equilibrium suspends every sky without clearing it or preventing Guided ties', () =>
  check(() => {
    for (let celestial = 0; celestial < 12; celestial++) {
      stage({ celestial });
      assert.equal(sky(), -1);
      roll(false, [6, 4]);
      assert.equal(result(), 'Light');
      assert.equal(routes().length, 2);
      roll(false, [2, 2]);
      assert.equal(result(), 'Celestial');
      assert.equal(s.sky, celestial);
      me().x = -1;
      s.map[-1] = 1;
      begin();
      assert.equal(sky(), celestial);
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
    roll(false, [4, 3]);
    replaceWatcher(1);
    assert.equal(s.slot[1], 2);
    done('end');
    replaceWatcher(1);
    assert.equal(s.slot[1], 1);
    me().h = [];
    assert.ok(!canReplaceWatcher());
  }));
test('Full hand can send Weaver after Seer without changing companions', () =>
  check(() => {
    stage({ h: [3, 0], faces: [1, 5, 2, 6] });
    s.slot[-1] = 2;
    roll(true);
    keep(s.choices[0]);
    move(-1);
    assert.ok(canUse(3));
    discover(2);
    assert.equal(hand().join(), '3,0');
    assert.equal(s.p[2].h[0], 2);
    assert.ok(!slot(-1));
  }));
test('Threshold arrivals wait, Lost ties are Dark and Guided ones clear the sky', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ h: [], x: x > 0 ? 4 : -4 });
      s.slot = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5 };
      roll(false, x > 0 ? [5, 2] : [2, 5]);
      move(x);
      assert.equal(s.phase, 'done');
      assert.ok(!s.test);
      begin();
      assert.ok(s.test);
      roll(false, [4, 4]);
      assert.equal(result(), 'Dark');
      resolveTest();
      if (x < 0) assert.equal(s.end, 'Despair');
      else assert.equal(here(), 4);
      stage({ x, celestial: 2 });
      roll(false, [1, 1]);
      resolveTest();
      assert.equal(s.sky, -1);
      assert.equal(here(), x);
      assert.equal(s.phase, 'done');
    }
  }));
test('Dark falls through Light gaps even when carrying a Guide. Light can step back and fill one', () =>
  check(() => {
    for (const h of [[], [0]]) {
      stage({ tile: 8, h, x: 3 });
      s.slot = { 1: 2, 3: 4 };
      roll(false, [2, 5]);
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
    roll(false, [5, 2]);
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
    roll(true);
    keep(s.choices[0]);
    assert.ok(canUse(1));
    change(1, 0);
    assert.ok(!canUse(1));
    assert.ok(!canReplaceWatcher());
  }));
