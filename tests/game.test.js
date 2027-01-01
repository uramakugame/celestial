const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

// Run the actual classic browser scripts without DOM or a network.
const game = new vm.Script(
  ['cards.js', 'engine.js', 'actions.js', 'storage.js', 'practice.js']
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
 assert.deepEqual(shepherdDonors(),[])
 requestGuide(1,s.p[1].h[0])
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
        const weaver = ![Path.ShrineOfVows, Path.TempleOfSilence].includes(tile);
        const providence = celestial === Sky.Providence && ![Path.SunlessCourt, Path.ShrineOfVows].includes(tile);
        const echo = tile === Path.EchoCave && celestial !== Sky.Eclipse;
        const willow = tile === Path.WeepingWillow && celestial !== Sky.Eclipse;
        const alone = tile === Path.HiddenValley;
        for (let light = 1; light <= 6; light++)
          for (let dark = 1; dark <= 6; dark++) {
            begin();
            keep([light, dark]);
            const distinct = light !== dark;
            assert.equal(has('Providence', 0), providence);
            assert.equal(has('Echoing Depths', 1), distinct && echo);
            for (const i of [0, 1]) assert.equal(has(Guide.Weaver, i), distinct && weaver);
            assert.equal(diceActions().length, Number(providence) + (distinct ? Number(echo) + 2 * Number(weaver) : 0));
            assert.deepEqual(scores(), [light, dark + Number(distinct && alone)]);
            me().h = [];
            assert.ok(!diceActions().some(a => a.source === pathName(Path.WeepingWillow)));
            assert.deepEqual(scores(), [light + Number(distinct && willow), dark + Number(distinct && !willow)]);
            me().h = [Guide.Weaver, Guide.Seer];
            assert.deepEqual(scores(), [light + Number(distinct && !alone), dark + Number(distinct && alone)]);
            me().h = [Guide.Weaver];
          }
      }
  }));
test('Providence stays quiet across turns until awakened, while Echoing Depths and Weaver refresh', () =>
  check(() => {
    stage({ tile: Path.EchoCave, celestial: Sky.Providence, faces: [4, 5, 3] });
    const position = s.spread.indexOf(Sky.Providence);
    roll([4, 5]);
    change('Providence', 0);
    assert.match(s.rollNotes[0], /same face/);
    assert.ok(!active(Sky.Providence) && !has('Providence', 0));
    assert.equal(s.spread[position], Sky.Providence);
    change('Providence', 0);
    change('Echoing Depths', 1);
    assert.equal(s.used, null);
    assert.ok(!has('Echoing Depths', 1) && has(Guide.Weaver, 0));
    change(Guide.Weaver, 0);
    assert.deepEqual(s.dice, [3, 5]);
    assert.deepEqual(diceActions(), []);
    begin();
    roll([1, 2]);
    assert.ok(!has('Providence', 0) && has('Echoing Depths', 1) && has(Guide.Weaver, 0));
    change('Providence', 0);
    begin();
    roll([3, 3]);
    commands.reveal(position);
    assert.ok(active(Sky.Providence));
    begin();
    roll([6, 2]);
    assert.ok(has('Providence', 0));
  }));
test('Duality keeps single-die targets for the Weaver, Alchemist, Echoing Depths and Providence', () =>
  check(() => {
    stage({
      tile: Path.EchoCave,
      h: [Guide.Weaver, Guide.Alchemist],
      celestial: Sky.Duality,
      faces: [2, 3, 6],
    });
    s.revealed.push(Sky.Providence, Sky.Oppression);
    roll([4, 5]);
    const targets = (k) => diceActions().filter((a) => a.source === k).map((a) => a.index);
    assert.deepEqual(targets(Guide.Weaver), [0, 1]);
    assert.deepEqual(targets(Guide.Alchemist), [1]);
    assert.deepEqual(targets('Echoing Depths'), [1]);
    assert.deepEqual(targets('Providence'), [0]);
    const before = JSON.stringify(s);
    for (const source of [Guide.Weaver, Guide.Alchemist, 'Echoing Depths', 'Providence'])
      change(source, BOTH_DICE);
    assert.equal(JSON.stringify(s), before);
    change(Guide.Weaver, 0);
    assert.deepEqual(s.dice, [2, 5]);
    change('Echoing Depths', 1);
    assert.deepEqual(s.dice, [2, 3]);
    change('Providence', 0);
    assert.deepEqual(s.dice, [6, 3]); // An optional 6 does not restart Oppression.
    assert.deepEqual(targets(Guide.Alchemist), [0]);
    change(Guide.Alchemist, 0);
    assert.deepEqual(s.dice, [1, 3]);
    assert.deepEqual(diceActions(), []);
    assert.deepEqual(s.revealed, [Sky.Duality, Sky.Oppression]);
    assert.deepEqual(s.usedGuides, [Guide.Weaver, Guide.Alchemist]);
  }));
test('Matching faces block carried and borrowed dice Guides and Echoing Depths until Providence breaks the match', () =>
  check(() => {
    const guides = [Guide.Alchemist, Guide.Weaver, Guide.Seer];
    for (const borrowed of guides)
      for (const face of [1, 3, 6]) {
        stage({ tile: Path.EchoCave, h: guides.filter(g => g !== borrowed),
          celestial: Sky.Transcendence, faces: [2] });
        s.revealed.push(Sky.Duality, Sky.Providence);
        s.slot[-1] = borrowed;
        roll([face, face]);
        assert.equal(result(), face === 1 ? 'Quiet' : 'Celestial');
        assert.deepEqual(diceActions(), [{ source: 'Providence', index: 0 }]);
        const before = JSON.stringify(s);
        for (const guide of guides) {
          assert.ok(!canUse(guide));
          for (const target of [0, 1, BOTH_DICE]) commands.change(guide, target);
        }
        commands.change('Echoing Depths', 1);
        commands.change('Providence', 1);
        assert.equal(JSON.stringify(s), before);
        commands.change('Providence', 0);
        assert.deepEqual(s.dice, [2, face]);
        assert.ok(!active(Sky.Providence) && !skyOpportunity());
        assert.ok(guides.every(g => canUse(g)) && has('Echoing Depths', 1));
        assert.equal(s.slot[-1], borrowed);
      }
  }));
test('A reroll or flip that creates a match immediately locks every remaining Guide and Path action', () =>
  check(() => {
    for (const [source, index, faces] of [
      [Guide.Seer, BOTH_DICE, [4, 4]], [Guide.Alchemist, 1, []],
      [Guide.Weaver, 0, [5]], ['Echoing Depths', 1, [2]], ['Providence', 0, [5]],
    ]) {
      stage({ tile: Path.EchoCave, h: [Guide.Weaver, Guide.Alchemist], celestial: Sky.Transcendence, faces });
      s.revealed.push(Sky.Providence);
      s.slot[-1] = Guide.Seer;
      roll([2, 5]);
      change(source, index);
      assert.equal(result(), 'Celestial');
      assert.deepEqual(diceActions(), source === 'Providence' ? [] : [{ source: 'Providence', index: 0 }]);
      const before = JSON.stringify(s);
      change(Guide.Seer, BOTH_DICE);
      change(Guide.Weaver, 1);
      change('Echoing Depths', 1);
      assert.equal(JSON.stringify(s), before);
    }
  }));
test('The Fool keeps the Alchemist limited to the higher die at Origin and on Paths', () =>
  check(() => {
    for (const tile of [-1, Path.EchoCave]) {
      stage({ tile, h: [Guide.Alchemist, Guide.Fool], celestial: Sky.Duality });
      roll([6, 6]);
      assert.ok(!canUse(Guide.Alchemist));
      roll([2, 5]);
      change(Guide.Alchemist, BOTH_DICE);
      assert.deepEqual(s.dice, [2, 5]);
      change(Guide.Alchemist, 1);
      assert.deepEqual(s.dice, [2, 2]);
    }
  }));
test('A borrowed Seer still rerolls both distinct faces under Duality and the Willow helps a Lost traveler', () =>
  check(() => {
    stage({ tile: Path.WeepingWillow, h: [], celestial: Sky.Duality, faces: [5, 4] });
    s.revealed.push(Sky.Transcendence);
    s.slot[-1] = Guide.Seer;
    roll([2, 3]);
    assert.deepEqual(diceActions(), [{ source: Guide.Seer, index: BOTH_DICE }]);
    assert.equal(result(), 'Balance');
    change(Guide.Seer, BOTH_DICE);
    assert.deepEqual(s.dice, [5, 4]);
    assert.deepEqual(scores(), [6, 4]);
    assert.equal(result(), 'Light');
    assert.deepEqual(diceActions(), []);
    assert.equal(s.rollNotes.length, 1);
  }));
test('The Fool suppresses Oppression and Providence at Origin and on Paths', () =>
  check(() => {
    for (const tile of [-1, Path.Observatory]) {
      stage({ tile, h: [Guide.Fool, Guide.Weaver], celestial: Sky.Providence, faces: [3] });
      s.revealed.push(Sky.Oppression);
      roll([6, 5]);
      assert.equal(s.phase, 'after');
      assert.ok(!has('Providence', 0));
      change(Guide.Weaver, 1);
      assert.deepEqual(s.dice, [6, 3]);
    }
  }));
test('Swapping the Fool restores Path and sky actions without refreshing a spent Weaver', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Fool, Guide.Weaver], celestial: Sky.Providence, faces: [4] });
    s.slot[-1] = Guide.Seer;
    roll([6, 3]);
    assert.ok(!has('Providence', 0) && !has('Echoing Depths', 1));
    change(Guide.Weaver, 0);
    assert.deepEqual(s.dice, [4, 3]);
    replaceWatcher(Guide.Fool);
    assert.ok(!canUse(Guide.Weaver));
    assert.ok(has('Providence', 0) && has('Echoing Depths', 1));
  }));
test('Equal adjusted totals still allow Guide, Path and Celestial dice changes', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Weaver, Guide.Seer], celestial: Sky.Providence, faces: [3, 5] });
    roll([5, 4]);
    assert.ok(has('Providence', 0));
    change(Guide.Weaver, 0);
    assert.equal(result(), 'Balance');
    assert.deepEqual(scores(), [4, 4]);
    assert.ok(has('Providence', 0) && has('Echoing Depths', 1) && canUse(Guide.Seer));
    change('Providence', 0);
    assert.equal(result(), 'Light');
    assert.equal(s.used, Guide.Weaver);
  }));
test('Oppression pauses on the original double six before revealing a star or using Guides', () =>
  check(() => {
    const faces = [6, 6, 4];
    stage({ tile: Path.BeaconHill, h: [Guide.Weaver, Guide.Architect], celestial: Sky.Oppression, faces });
    s.revealed.push(Sky.Reversal, Sky.Communion);
    s.seen[-1] = s.seen[-2] = true;
    s.slot[-1] = Guide.Fool;
    s.p[1].x = -2;
    commands.roll();
    assert.equal(s.phase, 'oppression');
    assert.deepEqual(s.dice, [6, 6]);
    assert.deepEqual(faces, [4]); // No replacement face sampled yet.
    assert.match(s.log[0][1], /rolled Light 6 and Dark 6/);
    assert.deepEqual(s.rollNotes, []);
    assert.ok(!skyOpportunity() && !canQuiet() && !canManageGuides());
    assertNoGifts();
    assert.ok(!canUse(Guide.Weaver) && !canUse(Guide.Architect));
    assert.deepEqual(diceActions(), []);
    assert.deepEqual(routes(), []);
    const pending = JSON.stringify(s);
    commands.change(Guide.Weaver, 0);
    commands.swap(-2, -1);
    commands.replaceWatcher(Guide.Weaver);
    assert.equal(commands.beacon, undefined);
    commands.reveal(s.spread.indexOf(Sky.Isolation));
    commands.quiet(s.spread.indexOf(Sky.Oppression));
    commands.settleTie();
    commands.move(0);
    commands.stay();
    commands.nextTurn();
    commands.roll();
    assert.equal(JSON.stringify(s), pending);
    commands.rerollOppression();
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [4, 6]);
    assert.equal(result(), 'Light'); // Reversal applies to the confirmed dice.
    assert.deepEqual(s.rollNotes, ['Oppression · Light 6 → 4']);
    assert.ok(canUse(Guide.Weaver) && canUse(Guide.Architect));
    assert.ok(routes().some(r => r.x === 0));
  }));
test('Oppression rerolls Light once even when the new face is another 6', () =>
  check(() => {
    for (const tile of [Path.EchoCave, Path.Observatory]) {
      stage({ tile, celestial: Sky.Oppression, faces: [6, 2] });
      roll([6, 5]);
      assert.equal(s.phase, 'oppression');
      assert.deepEqual(routes(), []);
      commands.rerollOppression();
      assert.equal(s.phase, 'after');
      assert.deepEqual(s.rollNotes, ['Oppression · Light 6 → 6 (same face)']);
      const after = JSON.stringify(s);
      commands.rerollOppression();
      assert.equal(JSON.stringify(s), after);
      roll([6, 5]);
      commands.rerollOppression();
      assert.deepEqual(s.dice, [2, 5]);
      roll([5, 6]);
      assert.deepEqual(s.rollNotes, []);
    }
    for (const tile of [Path.HallowedGrove, Path.ShrineOfVows]) {
      stage({ tile, celestial: Sky.Oppression });
      roll([6, 5]);
      assert.equal(s.phase, 'after');
      commands.rerollOppression();
      assert.deepEqual(s.dice, [6, 5]);
    }
  }));
test('Only Oppression forces a Light reroll at Stargazer’s Point, even with Duality', () =>
  check(() => {
    stage({ tile: Path.Observatory, celestial: Sky.Duality });
    roll([6, 4]);
    assert.deepEqual(s.dice, [6, 4]);
    assert.deepEqual(s.rollNotes, []);
    s.revealed.push(Sky.Oppression);
    roll([6, 4, 6]);
    assert.equal(s.phase, 'oppression');
    commands.rerollOppression();
    assert.deepEqual(s.dice, [6, 4]);
    assert.deepEqual(s.rollNotes, ['Oppression · Light 6 → 6 (same face)']);
    roll([6, 2, 3]);
    commands.rerollOppression();
    assert.deepEqual(s.dice, [3, 2]);
    assert.equal(s.rollNotes.length, 1);
    roll([4, 6]);
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.rollNotes, []);
  }));
test('The Old Fortress checks either final face for a 6 only on a Dark win, including Reversal', () =>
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
test('Seer may reroll both after Echoing Depths without refreshing it', () =>
  check(() => {
    stage({ tile: 1, h: [0], faces: [3, 4, 1] });
    roll([1, 6]);
    change('Echoing Depths', 1);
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
    assert.ok(!canUse(1) && !canUse(2));
    roll([2, 1]);
    assert.ok(has(1, 0) && canUse(2));
    change(2, 1);
    assert.equal(result(), 'Balance');
    assert.ok(has(1, 1) && !has(1, 0));
    stage({ h: [], tile: 1, celestial: 10, faces: [2] });
    s.slot[-1] = 1;
    roll([4, 5]);
    assert.ok(has(1, 1));
    change('Echoing Depths', 1);
    assert.ok(has(1, 0) && !has(1, 1));
    change(1, 0);
    assert.equal(s.slot[-1], 1);
    assert.equal(hand().length, 0);
  }));
test('Optimal Alchemist play wins 21 of 36 rolls at either threshold with or without Duality', () =>
  check(() => {
    for (const x of [-5, 5])
      for (const celestial of [-1, Sky.Duality]) {
        stage({ x, h: [Guide.Alchemist], celestial });
        let wins = 0;
        for (let light = 1; light <= 6; light++)
          for (let dark = 1; dark <= 6; dark++) {
            begin();
            roll([light, dark]);
            assert.ok(!has(Guide.Alchemist, BOTH_DICE));
            assert.equal(has(Guide.Alchemist, 0), light > dark);
            assert.equal(has(Guide.Alchemist, 1), dark > light);
            if (result() === 'Dark') change(Guide.Alchemist, 1);
            if (result() === 'Light') wins++;
          }
        assert.equal(wins, 21);
      }
  }));
test('A borrowed Alchemist cannot flip matching dice at a threshold even with Duality', () =>
  check(() => {
    stage({ x: 5, h: [], celestial: Sky.Transcendence });
    s.revealed.push(Sky.Duality);
    s.slot[5] = Guide.Alchemist;
    roll([6, 6]);
    assert.ok(!canUse(Guide.Alchemist));
    change(Guide.Alchemist, BOTH_DICE);
    assert.deepEqual(s.dice, [6, 6]);
    assert.equal(result(), 'Celestial');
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
test('The Lost Woods changes the score only when alone, leaving carried dice Guides available', () =>
  check(() => {
    for (const h of [[Guide.Weaver], [Guide.Weaver, Guide.Seer]]) {
      stage({ tile: Path.HiddenValley, h: [...h] });
      s.slot[1] = Guide.Alchemist;
      roll([5, 4]);
      assert.deepEqual(scores(), [5, 5]);
      assert.equal(result(), 'Balance');
      assert.ok(h.every(g => canUse(g)));
      s.p[1].x = here();
      assert.deepEqual(scores(), [5 + Number(h.length === 2), 4]);
      assert.equal(result(), 'Light');
      s.p[1].x = 0;
      assert.deepEqual(scores(), [5, 5]);
      assert.deepEqual(hand(), h);
    }
  }));
test('The Willow helps only Lost travelers unless Eclipse or a Fool suppresses it', () =>
  check(() => {
    stage({ h: [Guide.Shepherd], tile: Path.WeepingWillow });
    roll([5, 4]);
    assert.deepEqual(scores(), [5, 4]);
    assert.deepEqual(routes().map(r => r.steps), [1, 1]);
    leaveGuide(Guide.Shepherd);
    assert.deepEqual(hand(), []);
    assert.deepEqual(scores(), [6, 4]);
    assert.deepEqual(diceActions(), []);
    resetSpread(Sky.Eclipse);
    assert.deepEqual(scores(), [5, 5]);
    assert.equal(result(), 'Balance');
    resetSpread(Sky.Transcendence);
    assert.deepEqual(scores(), [6, 4]);
    s.slot[-1] = Guide.Fool;
    assert.deepEqual(scores(), [5, 5]);
    assert.equal(result(), 'Balance');
    me().h = [Guide.Shepherd];
    assert.deepEqual(scores(), [5, 4]);
    me().h = [];
    pickUp();
    assert.deepEqual(hand(), [Guide.Fool]);
    assert.deepEqual(scores(), [5, 4]);
    assert.deepEqual(s.dice, [5, 4]);
  }));
test('Attuned Light 5 against Dark 6 under Reversal is Balance at the Willow, never a Hard Fall', () =>
  check(() => {
    stage({ tile: Path.WeepingWillow, h: [Guide.Seer, Guide.Weaver], celestial: Sky.Reversal });
    roll([5, 6]);
    assert.deepEqual(scores(), [6, 6]);
    assert.equal(result(), 'Balance');
    assert.ok(!hardFall() && !skyOpportunity());
    s.revealed.push(Sky.Harmony);
    assert.equal(result(), 'Harmony');
    assert.ok(!hardFall());
  }));
test('A gift under the Willow removes the Attuned bonus when the traveler becomes Guided', () =>
  check(() => {
    for (const shepherd of [false, true]) {
      stage({ tile: Path.WeepingWillow, h: [Guide.Shepherd, Guide.Weaver], celestial: Sky.Harmony });
      if (!shepherd) s.p[1].x = here();
      roll([5, 6]);
      assert.deepEqual(scores(), [6, 6]);
      assert.equal(result(), 'Harmony');
      assert.ok(!hardFall() && !skyOpportunity());
      give(1, Guide.Weaver, shepherd);
      assert.deepEqual(hand(), [Guide.Shepherd]);
      assert.equal(usedGuide(Guide.Shepherd), shepherd);
      assert.equal(s.phase, 'after');
      assert.deepEqual(s.dice, [5, 6]);
      assert.deepEqual(scores(), [5, 6]);
      assert.equal(result(), 'Dark');
      assert.ok(hardFall());
      s.revealed.push(Sky.Eclipse);
      assert.deepEqual(scores(), [5, 6]);
      assert.equal(result(), 'Dark');
      assert.ok(hardFall());
    }
  }));
test('At the Willow, leaving the last Guide can restore Harmony and allow pickup again', () =>
  check(() => {
    stage({ tile: Path.WeepingWillow, h: [], celestial: Sky.Harmony });
    s.revealed.push(Sky.Communion, Sky.Isolation);
    s.slot[-1] = Guide.Seer;
    pickUp();
    roll([4, 5]);
    assert.deepEqual(scores(), [4, 5]);
    assert.equal(result(), 'Dark');
    assert.ok(canUse(Guide.Seer) && isPendingFall());
    leaveGuide(Guide.Seer);
    assert.deepEqual(scores(), [5, 5]);
    assert.equal(result(), 'Harmony');
    assert.ok(!canQuiet() && !skyOpportunity() && canPickUp());
    pickUp();
    commands.move(0);
    assert.deepEqual(hand(), [Guide.Seer]);
    assert.equal(here(), -1);
    assert.ok(isPendingFall());
    assert.deepEqual(s.dice, [4, 5]);
    assert.deepEqual(s.revealed, [Sky.Harmony, Sky.Communion, Sky.Isolation]);
  }));
test('Harmony grants neutral movement while Mercy’s Well and Narrow Crossing still decide Balance', () =>
  check(() => {
    for (const [tile, win] of [[-1, 'Harmony'], [Path.MercysWell, 'Light'], [Path.FaultLine, 'Dark']]) {
      stage({ tile, h: [Guide.Weaver, Guide.Wanderer], celestial: Sky.Harmony });
      s.revealed.push(Sky.Communion, Sky.Reversal, Sky.Radiance);
      s.slot[1] = Guide.Architect;
      roll([4, 5]);
      assert.deepEqual(rollDecision(), {
        outcome: win, rule: tile === -1 ? skyname(Sky.Harmony) : pathName(tile),
      });
      assert.ok(!skyOpportunity() && !canQuiet() && has(Guide.Weaver, 0));
      const before = JSON.stringify(s);
      commands.reveal(s.spread.indexOf(Sky.Eclipse));
      commands.quiet(s.spread.indexOf(Sky.Harmony));
      commands.settleTie();
      assert.equal(JSON.stringify(s), before);
      if (win === 'Harmony') {
        assert.ok(canUse(Guide.Wanderer));
        assert.deepEqual(routes().map(r => [r.x, r.w]), [[1, false], [2, true], [-1, false], [-2, true]]);
      } else if (win === 'Light') {
        assert.ok(canUse(Guide.Wanderer));
        assert.ok(routes().some(r => r.d === 1 && r.steps === 3 && r.w));
      } else assert.deepEqual(routes().map(r => r.x), [0]);
      commands.move(tile === -1 ? 1 : 0);
      assert.equal(s.phase, 'done');
      assert.equal(s.landingFall, win === 'Dark' ? 'Fall' : null);
      assert.equal(s.stats.draws, 0);
    }
  }));
test('Harmony allows a voluntary step or a stay without Light 6, Dawn’s Passage, Duality, Radiance or Undertow', () =>
  check(() => {
    for (const x of [-2, -1, 0]) {
      stage({ tile: Path.SunrisePass, h: [], celestial: Sky.Harmony });
      s.revealed.push(Sky.Radiance, Sky.Undertow, Sky.Duality);
      roll([6, 5]);
      assert.equal(result(), 'Harmony');
      assert.deepEqual(routes().map(r => r.x), [0, -2]);
      assert.ok(routes().every(r => !r.fall && r.catchAt === null && r.effects.length === 0));
      assert.equal(stayReason(), 'Harmony');
      if (x === -1) commands.stay();
      else commands.move(x);
      assert.equal(here(), x);
      assert.equal(s.phase, 'done');
      assert.equal(s.landingFall, null);
      assert.ok(!s.keptWatch);
    }
  }));
test('Harmony can spend the Wanderer on a longer step and keep watch at the Beacon', () =>
  check(() => {
    for (const x of [-3, -1]) {
      stage({ tile: Path.BeaconHill, h: [Guide.Wanderer, Guide.Seer], celestial: Sky.Harmony });
      roll([5, 6]);
      assert.equal(stayReason(), 'Keep watch');
      if (x === -1) commands.stay();
      else commands.move(x);
      assert.equal(s.phase, 'done');
      assert.equal(here(), x);
      assert.equal(s.landingFall, null);
      assert.equal(s.keptWatch, x === -1);
      assert.equal(usedGuide(Guide.Wanderer), x === -3);
    }
  }));
test('Harmony only applies to the final totals and true pairs still resolve normally', () =>
  check(() => {
    for (const tile of [-1, Path.MercysWell, Path.FaultLine]) {
      stage({ tile, h: [Guide.Weaver, Guide.Seer], celestial: Sky.Harmony, faces: [2, 3, 1] });
      roll([3, 5]);
      assert.equal(result(), 'Dark');
      change(Guide.Seer, BOTH_DICE);
      assert.equal(result(), tile === Path.FaultLine ? 'Dark' : tile === Path.MercysWell ? 'Light' : 'Harmony');
      assert.ok(!skyOpportunity());
      change(Guide.Weaver, 1);
      assert.equal(result(), 'Light');
      assert.ok(!skyOpportunity());
      const start = here();
      for (const face of [1, 5]) {
        begin();
        resetSpread(Sky.Harmony);
        roll([face, face]);
        assert.deepEqual(routes(), []);
        if (face === 1) commands.settleTie();
        else commands.reveal(s.spread.indexOf(Sky.Isolation));
        assert.equal(s.phase, 'done');
        assert.equal(here(), start);
        assert.equal(s.stats.draws, Number(face === 5));
        assert.deepEqual(s.revealed, face === 1 ? [] : [Sky.Harmony, Sky.Isolation]);
      }
    }
  }));
test('A watching or carried Fool suppresses both Narrow Crossing and Harmony', () =>
  check(() => {
    stage({ tile: Path.FaultLine, h: [], celestial: Sky.Harmony });
    s.slot[1] = Guide.Fool;
    roll([4, 3]);
    assert.equal(result(), 'Dark');
    s.revealed.push(Sky.Transcendence);
    assert.equal(result(), 'Balance');
    stage({ tile: Path.FaultLine, h: [Guide.Fool, Guide.Seer], celestial: Sky.Harmony });
    roll([3, 4]);
    assert.equal(result(), 'Balance');
    assert.deepEqual(routes(), []);
    assert.ok(!skyOpportunity());
  }));
test('Eclipse suppresses Mercy’s Well but leaves neutral Harmony active', () =>
  check(() => {
    stage({ tile: Path.MercysWell, h: [], celestial: Sky.Eclipse });
    roll([5, 4]);
    assert.equal(result(), 'Balance');
    s.revealed.push(Sky.Harmony);
    assert.deepEqual(rollDecision(), { outcome: 'Harmony', rule: skyname(Sky.Harmony) });
  }));
test('A full spread cannot turn a Dark win into a stay', () =>
  check(() => {
    stage({ tile: Path.FaultLine, h: [] });
    s.revealed = Object.values(Sky);
    s.slot = { 1: Guide.Weaver, '-2': Guide.Seer };
    roll([5, 2]); // Reversal gives Dark the win even with Benevolence active.
    assert.equal(result(), 'Dark');
    assert.ok(!canQuiet());
    commands.stay();
    commands.settleTie();
    assert.equal(s.phase, 'after');
    assert.equal(routes().length, 1);
    assert.equal(routes()[0].x, -2); // Undertow and Duality each add one required step.
    commands.quiet(s.spread.indexOf(Sky.Undertow));
    assert.ok(active(Sky.Undertow));
    assert.equal(result(), 'Dark');
    assert.equal(routes()[0].x, -2);
    commands.move(-2);
    assert.equal(s.landingFall, 'Fall');
  }));
test('Stargazer’s Point previews on a true pair survive save and reload without allowing movement', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(39);
    const start = here();
    assert.equal(at(s.p[1].x), Path.Observatory);
    assert.equal(result(), 'Celestial');
    assert.ok(canQuiet());
    const first = s.spread.indexOf(Sky.Eclipse);
    const second = s.spread.indexOf(Sky.Radiance);
    const restore = () => { s = decodeSave(JSON.stringify({ ...s, schema: saveSchema })); };
    commands.reveal(first);
    restore();
    assert.equal(s.phase, 'spread');
    commands.reveal(second);
    restore();
    assert.equal(s.phase, 'spread');
    assert.deepEqual(s.preview, [first, second]);
    for (const preview of [[first, first], [first, s.spread.indexOf(Sky.Communion)], [first, second, 12]])
      assert.throws(() => decodeSave(JSON.stringify({ ...s, preview })));
    assert.ok(!active(Sky.Eclipse) && !active(Sky.Radiance));
    commands.reveal(first);
    restore();
    assert.ok(active(Sky.Eclipse) && !active(Sky.Radiance));
    assert.equal(s.stats.draws, 1);
    assert.ok(!skyOpportunity());
    assert.deepEqual(diceActions(), []);
    assert.deepEqual(routes(), []);
    assert.equal(s.phase, 'done');
    assert.equal(here(), start);
  }));
test('A prior Stargazer’s Point commitment finishes once if its only keeper now carries the Fool', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(39);
    const first = s.spread.indexOf(Sky.Eclipse);
    const second = s.spread.indexOf(Sky.Radiance);
    const fool = boardNums().find(x => s.slot[x] === Guide.Fool);
    [s.p[1].h[0], s.slot[fool]] = [s.slot[fool], s.p[1].h[0]];
    assert.ok(!observing());
    const prior = { ...s, schema: saveSchema, phase: 'spread' };
    for (const preview of [[first], [first, second]]) {
      s = decodeSave(JSON.stringify({ ...prior, preview }));
      assert.ok(observing() && !canQuiet());
      if (preview.length === 1) commands.reveal(second);
      assert.deepEqual(s.preview, [first, second]);
      commands.reveal(second);
      assert.deepEqual(s.preview, []);
      assert.equal(s.revealed.at(-1), Sky.Radiance);
      assert.equal(s.stats.draws, 1);
      assert.equal(s.phase, 'done');
      assert.ok(!observing());
    }
  }));
test('Old Harmony previews resume at the original dice without changing the sky', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(30);
    s.p[1].x = 2; // Another traveler is watching from Stargazer’s Point.
    const sky = [...s.revealed];
    const preview = [s.spread.indexOf(Sky.Radiance), s.spread.indexOf(Sky.Eclipse)];
    for (const balanceWin of [null, 'Dark']) {
      if (balanceWin) {
        [s.map[1], s.map[3]] = [Path.FaultLine, Path.TempleOfReturn];
        s.origin = me().x = 1;
      }
      const prior = { ...s, schema: 4, phase: 'spread', balanceWin };
      assert.throws(() => decodeSave(JSON.stringify({ ...prior, schema: saveSchema })), /Invalid sky choice/);
      for (const count of [0, 1, 2]) {
        s = decodeSave(JSON.stringify({ ...prior, preview: preview.slice(0, count) }));
        assert.equal(s.phase, 'after');
        assert.ok(!('balanceWin' in s));
        assert.deepEqual(s.preview, []);
        assert.deepEqual(s.dice, [4, 5]);
        assert.deepEqual(s.revealed, sky);
        assert.equal(s.stats.draws, 0);
        assert.equal(result(), balanceWin ?? 'Harmony');
        assert.ok(!skyOpportunity() && !canQuiet());
        assert.ok(canUse(Guide.Weaver));
      }
    }
  }));
test('A completed sky change from an old Harmony turn survives a reload', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(30);
    const revealed = [...s.revealed, Sky.Radiance];
    s = decodeSave(JSON.stringify({
      ...s, schema: 4, phase: 'done', revealed, sky: Sky.Radiance, stats: { ...s.stats, draws: 1 },
    }));
    assert.equal(s.phase, 'done');
    assert.deepEqual(s.revealed, revealed);
    assert.equal(s.stats.draws, 1);
    assert.deepEqual(routes(), []);
  }));
test('Benevolence must be spent to ignore a harmful Light Path for this turn', () =>
  check(() => {
    for (const tile of Object.values(Path)) {
      stage({ tile, h: [], celestial: Sky.Benevolence });
      const unchanged = tile < 8 || [Path.TempleOfReturn, Path.Observatory, Path.SunlessCourt].includes(tile);
      assert.equal(active(Sky.Benevolence), tile !== Path.SunlessCourt);
      assert.equal(path(), tile);
      commands.bless();
      assert.equal(s.revealed.includes(Sky.Benevolence), unchanged);
      assert.equal(path(), unchanged ? tile : -1);
      roll([4, 3]);
      assert.equal(path(), unchanged ? tile : -1);
      assert.deepEqual(hand(), []);
      if (tile === Path.FaultLine) {
        assert.deepEqual(scores(), [4, 4]);
        assert.equal(result(), 'Balance');
        begin();
        assert.equal(path(), tile);
      }
    }
    assert.ok(!('ignorePath' in commands));
  }));
test('Spending Benevolence permits Oppression, but the resulting match still blocks the Seer', () =>
  check(() => {
    for (const tile of [Path.TempleOfSilence, Path.ShrineOfVows]) {
      stage({ tile, h: [Guide.Seer], celestial: Sky.Benevolence, faces: [3] });
      s.revealed.push(Sky.Oppression);
      commands.bless();
      assert.ok(!active(Sky.Benevolence));
      roll([6, 3]);
      assert.equal(s.phase, 'oppression');
      assert.ok(!canUse(Guide.Seer));
      commands.rerollOppression();
      assert.deepEqual(s.dice, [3, 3]);
      assert.ok(!canUse(Guide.Seer) && skyOpportunity());
    }
  }));
test('Benevolence lets Harmony decide Balance on Narrow Crossing, even under Reversal', () =>
  check(() => {
    stage({ tile: Path.FaultLine, h: [], celestial: Sky.Harmony });
    s.revealed.push(Sky.Benevolence, Sky.Reversal);
    roll([4, 3]);
    assert.equal(result(), 'Dark');
    commands.bless();
    assert.deepEqual(scores(), [4, 4]);
    assert.deepEqual(rollDecision(), { outcome: 'Harmony', rule: skyname(Sky.Harmony) });
    assert.ok(!skyOpportunity());
  }));
test('Benevolence removes only the Cloud’s Edge step from a Hard Fall under Undertow', () =>
  check(() => {
    stage({ tile: Path.GlassRidge, x: 4, celestial: Sky.Undertow });
    s.slot = { 1: Guide.Seer, 4: Guide.Wanderer };
    roll([2, 6]);
    assert.deepEqual(routes().map(r => r.x), [0]);
    s.revealed.push(Sky.Benevolence);
    assert.deepEqual(routes().map(r => r.x), [0]);
    commands.bless();
    assert.deepEqual(routes().map(r => r.x), [1]);
    assert.deepEqual(bonuses(-1, result()).forced, ['Hard Fall', 'Undertow']);
  }));
test('Narrow Crossing forces a Fall on equal totals unless the Architect moves it before the roll', () =>
  check(() => {
    stage({ tile: Path.FaultLine, h: [Guide.Architect, Guide.Weaver], celestial: Sky.Harmony });
    s.map[2] = Path.GlassRidge;
    s.seen[1] = s.seen[2] = true;
    s.slot = { 1: Guide.Seer, 2: Guide.Guardian };
    roll([3, 4]);
    assert.equal(result(), 'Dark');
    commands.swap(1, 2);
    assert.deepEqual(s.dice, [3, 4]);
    assert.equal(at(1), Path.FaultLine);
    assert.ok(isPendingFall() && !usedGuide(Guide.Architect));
    begin();
    commands.swap(1, 2);
    roll([3, 4]);
    assert.equal(result(), 'Harmony');
    commands.move(2);
    assert.equal(here(), 2);
    assert.equal(s.landingFall, null);
  }));
test('Using Communion to quiet Benevolence does not protect the traveler at Abandoned Monastery', () =>
  check(() => {
    stage({ tile: Path.TempleOfSilence, h: [Guide.Shepherd, Guide.Seer], celestial: Sky.Benevolence });
    s.revealed.push(Sky.Communion);
    roll([4, 4]);
    assert.ok(!canUse(Guide.Shepherd));
    commands.quiet(s.spread.indexOf(Sky.Benevolence));
    assert.equal(s.phase, 'done');
    assert.ok(!canUse(Guide.Shepherd));
    assert.equal(path(), Path.TempleOfSilence);
  }));
test('The Fool keeps the revealing traveler from using an occupied Stargazer’s Point', () =>
  check(() => {
    for (const watching of [false, true]) {
      stage({ x: 4, tile: Path.TempleOfReturn, h: watching ? [Guide.Seer, Guide.Guardian] : [Guide.Fool],
        celestial: Sky.Transcendence });
      s.slot[4] = watching ? Guide.Fool : Guide.Seer;
      s.map[2] = Path.Observatory;
      s.p[1].x = 2;
      s.slot[2] = Guide.Wanderer;
      roll([3, 3]);
      assert.ok(protectedByFool());
      commands.reveal(s.spread.indexOf(Sky.Radiance));
      assert.deepEqual(s.preview, []);
      assert.deepEqual(s.revealed, [Sky.Transcendence, Sky.Radiance]);
      assert.equal(s.stats.draws, 1);
      assert.equal(s.phase, 'done');
    }
  }));
test('Only eligible travelers can watch Stargazer’s Point or the Beacon for another traveler', () =>
  check(() => {
    for (const tile of [Path.Observatory, Path.BeaconHill]) {
      const stars = tile === Path.Observatory;
      const x = stars ? 2 : -1;
      for (const placed of [false, true]) {
        for (const transcendence of [false, true]) {
          for (const companion of [false, true]) {
            stage({ x: -4, tile: Path.EchoCave, celestial: transcendence ? Sky.Transcendence : -1 });
            s.map[x] = tile;
            s.slot[x] = placed ? Guide.Fool : Guide.Wanderer;
            s.p[1].h = placed ? [Guide.Seer] : [Guide.Fool];
            arrive(s.p[1], x);
            if (companion) arrive(s.p[2], x);
            assert.equal(canWatch(1), placed && !transcendence);
            assert.equal(canWatch(2), companion && !(placed && transcendence));
            const available = placed ? !transcendence : companion;
            roll(stars ? [4, 4] : [5, 2]);
            if (stars) {
              assert.equal(observing(), available);
              const first = s.spread.indexOf(Sky.Eclipse);
              const second = s.spread.indexOf(Sky.Radiance);
              commands.reveal(first);
              if (available) {
                commands.reveal(second);
                assert.deepEqual(s.preview, [first, second]);
                assert.equal(s.stats.draws, 0);
                commands.reveal(second);
              }
              assert.equal(s.revealed.at(-1), available ? Sky.Radiance : Sky.Eclipse);
              assert.equal(s.stats.draws, 1);
              assert.equal(s.phase, 'done');
            } else {
              assert.equal(beaconDestination(), available ? x : null);
              commands.move(x);
              assert.equal(here(), available ? x : -4);
            }
          }
        }
      }
    }
  }));
test('Benevolence keeps Stargazer’s Point available to a traveler without the Fool', () =>
  check(() => {
    for (const guide of [Guide.Seer, Guide.Fool]) {
      stage({ tile: Path.Observatory, h: [guide], celestial: Sky.Benevolence });
      s.seen[1] = true;
      s.slot[1] = Guide.Wanderer;
      roll([4, 4]);
      commands.reveal(s.spread.indexOf(Sky.Radiance));
      if (guide === Guide.Seer) {
        assert.equal(s.phase, 'spread');
        const second = s.spread.indexOf(Sky.Providence);
        commands.reveal(second);
        commands.reveal(second);
        assert.deepEqual(s.revealed, [Sky.Benevolence, Sky.Providence]);
      } else assert.deepEqual(s.revealed, [Sky.Benevolence, Sky.Radiance]);
      assert.equal(s.phase, 'done');
      assert.equal(s.stats.draws, 1);
    }
  }));
test('Old manual Benevolence choices cannot suppress Stargazer’s Point or the Waystone on reload', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    for (const index of [17, 33]) {
      preset(index);
      resetSpread(Sky.Benevolence);
      const saved = { ...s, schema: 5, ignored: true };
      s = decodeSave(JSON.stringify(saved));
      assert.ok(!('ignored' in s));
      if (index === 17) {
        assert.equal(path(), Path.Observatory);
        assert.ok(observing() && skyOpportunity());
        assert.deepEqual(s.dice, [3, 3]);
      } else {
        assert.equal(here(), 0);
        assert.ok(routes().some(r => r.x === 3 && r.travel === pathName(Path.TempleOfReturn)));
        commands.move(3);
        assert.equal(here(), 3);
        assert.ok(!s.seen[1] && !s.seen[2]);
        assert.equal(beaconDestination(), null);
      }
    }
  }));
test('The Oathstone blocks dice changes even with two dice Guides', () =>
  check(() => {
    stage({ tile: Path.ShrineOfVows, h: [Guide.Alchemist, Guide.Weaver] });
    roll([2, 3]);
    assert.deepEqual(diceActions(), []);
  }));
test('Abandoned Monastery blocks held and watching Guides even after swapping them under Transcendence', () =>
  check(() => {
    for (const [held, watching] of [[Guide.Weaver, Guide.Alchemist], [Guide.Architect, Guide.Shepherd]]) {
      stage({ tile: Path.TempleOfSilence, h: [held, Guide.Seer], celestial: Sky.Transcendence });
      s.seen[-1] = s.seen[-2] = true;
      s.slot[1] = watching;
      const blocked = () => {
        assert.ok(!canUse(held) && !canUse(watching));
        assert.deepEqual(diceActions(), []);
      };
      blocked();
      roll([2, 3]);
      blocked();
      replaceWatcher(held);
      assert.deepEqual(hand(), [watching, Guide.Seer]);
      blocked();
      begin();
      blocked();
      s.revealed.push(Sky.Benevolence);
      blocked();
      commands.bless();
      if (held === Guide.Weaver) roll([2, 3]);
      assert.ok(canUse(held) && canUse(watching));
    }
  }));
test('Leaving Abandoned Monastery restores Guide actions immediately, including on a fall', () =>
  check(() => {
    for (const dark of [4, 6]) {
      stage({ tile: Path.TempleOfSilence, h: [Guide.Shepherd, Guide.Architect] });
      s.p[1].x = 1;
      s.slot[1] = Guide.Seer;
      s.slot[-1] = Guide.Weaver;
      s.seen[-1] = s.seen[-2] = true;
      assert.ok(!canUse(Guide.Shepherd) && !canUse(Guide.Architect));
      roll([2, dark]);
      assert.ok(!canUse(Guide.Shepherd) && !canUse(Guide.Architect));
      if (dark === 4) move(0);
      else move(-1, false, 2);
      assert.equal(here(), dark === 4 ? 0 : -1);
      assert.equal(s.phase, dark === 4 ? 'done' : 'discover');
      assert.ok(canUse(Guide.Shepherd) && canUse(Guide.Architect));
      give(1, Guide.Architect, true);
      assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Architect]);
      assert.ok(usedGuide(Guide.Shepherd));
    }
  }));
test('Benevolence covers only the starting Path and requires a new use at the Monastery', () =>
  check(() => {
    for (const tile of [Path.GlassRidge, Path.SunlessCourt]) {
      stage({ tile, h: [Guide.Shepherd, Guide.Seer], celestial: Sky.Transcendence });
      s.revealed.push(Sky.Benevolence);
      s.map[2] = Path.TempleOfSilence;
      s.slot[1] = Guide.Weaver;
      s.slot[2] = Guide.Architect;
      s.seen[1] = true;
      s.p[1].x = 2;
      commands.bless();
      assert.equal(s.revealed.includes(Sky.Benevolence), tile === Path.SunlessCourt);
      roll([4, 2]);
      assert.ok(canUse(Guide.Shepherd));
      move(2);
      assert.equal(here(), 2);
      assert.ok(!canUse(Guide.Shepherd) && !canUse(Guide.Architect));
      assert.ok(transfers().length);
      begin();
      assert.ok(!canUse(Guide.Shepherd) && !canUse(Guide.Architect));
      if (!active(Sky.Benevolence)) s.revealed.push(Sky.Benevolence);
      commands.bless();
      assert.ok(canUse(Guide.Shepherd) && canUse(Guide.Architect));
    }
  }));
test('A watching Fool shields the traveler from Abandoned Monastery only through Transcendence', () =>
  check(() => {
    stage({ tile: Path.TempleOfSilence, h: [Guide.Weaver], celestial: Sky.Transcendence });
    s.revealed.push(Sky.Reversal, Sky.Duality);
    s.slot[1] = Guide.Fool;
    roll([2, 4]);
    assert.ok(protectedByFool() && canUse(Guide.Weaver));
    assert.ok(has(Guide.Weaver, 0) && !has(Guide.Weaver, BOTH_DICE));
    assert.equal(result(), 'Dark');
    resetSpread(Sky.Reversal);
    assert.ok(!protectedByFool() && !canUse(Guide.Weaver));
    assert.equal(result(), 'Light');
  }));
test('Guardian catches an empty Dark fall and Martyr protects Light', () =>
  check(() => {
    stage({ h: [1], tile: 1 });
    s.p[2].h = [3];
    s.slot[-4] = 7;
    roll([1, 4]);
    move(-3);
    assert.ok(canUse(3, 2));
    catchFall();
    assert.equal(here(), -2);
    assert.equal(s.slot[-2], 3);
    assert.equal(s.p[2].h.length, 0);
    stage({ h: [], tile: 8 });
    s.p[1].x = 3;
    s.map[3] = Path.TempleOfSilence;
    s.p[1].h.push(Guide.Fool);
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
      stage({ x, h: [Guide.Wanderer], faces: [1, 5] });
      s.revealed = arr(12, (k) => k);
      assert.deepEqual(s.revealed.filter(active), s.revealed);
      roll([6, 3]);
      assert.equal(s.phase, 'oppression');
      commands.resolveTest();
      assert.equal(s.phase, 'oppression');
      assert.equal(here(), x);
      commands.rerollOppression();
      assert.deepEqual(s.dice, [1, 3]);
      assert.equal(result(), 'Light'); // Reversal
      assert.ok(!canUse(Guide.Wanderer));
      change('Providence', 0);
      assert.deepEqual(s.dice, [5, 3]);
      assert.ok(!active(Sky.Providence));
      assert.equal(result(), 'Dark');
      assert.deepEqual(routes(), []);
      resolveTest();
      if (x === 5) assert.equal(here(), 4);
      else assert.equal(s.end, 'the Abyss');
    }
  }));
test('Harmony lets Lost and Attuned travelers pass either threshold on Balance', () =>
  check(() => {
    for (const x of [-5, 5])
      for (const h of [[], [Guide.Seer, Guide.Weaver]]) {
        stage({ x, h, celestial: Sky.Harmony });
        s.revealed.push(Sky.Reversal, Sky.Communion);
        roll(h.length ? [3, 4] : [4, 3]);
        assert.deepEqual(scores(), [4, 4]);
        assert.equal(result(), 'Harmony');
        assert.ok(!skyOpportunity() && !canQuiet());
        assert.deepEqual(routes(), []);
        commands.resolveTest();
        if (x > 0) assert.equal(s.end, 'Enlightenment');
        else {
          assert.equal(here(), -4);
          assert.equal(s.phase, 'done');
        }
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
test('Same-space and Shepherd gifts leave a pending threshold pair intact', () =>
  check(() => {
    for (const x of [-5, 5]) {
      stage({ x, h: [Guide.Shepherd, Guide.Seer] });
      s.p[1].x = x;
      assert.deepEqual(transfers(), [[1, Guide.Shepherd], [1, Guide.Seer]]);
      assert.ok(canUse(Guide.Shepherd));
      roll([3, 3]);
      assert.equal(result(), 'Celestial');
      assert.ok(canUse(Guide.Shepherd));
      give(2, Guide.Seer, true);
      assert.deepEqual(transfers(), [[1, Guide.Shepherd]]);
      give(1, Guide.Shepherd);
      assert.deepEqual(hand(), []);
      assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Shepherd]);
      assert.deepEqual(s.p[2].h, [Guide.Seer]);
      assert.equal(result(), 'Celestial');
      assert.deepEqual(s.dice, [3, 3]);
      resolveTest();
      assert.equal(s.phase, 'after');
      assertNoGifts();
      settleTie();
      assert.equal(s.phase, 'spread');
    }
  }));
test('Duality stacks with Dawn’s Passage and Light 6 before the Wanderer and Radiance', () =>
  check(() => {
    stage({ x: -2, tile: Path.SunrisePass, celestial: Sky.Radiance, h: [Guide.Wanderer] });
    s.revealed.push(Sky.Duality);
    roll([6, 1]);
    const up = routes().filter(r => r.d === 1);
    assert.deepEqual(up.map(r => r.x), [-1, 0, 1, 2, 3, 4]);
    assert.deepEqual(up.map(r => r.w), [false, false, false, false, true, true]);
    assert.deepEqual(up[3].effects.slice().sort(), [pathName(Path.SunrisePass), 'Light 6', 'Duality'].sort());
    assert.deepEqual(up[5].effects.slice(3), ['Wanderer', 'Radiance']);
    assert.deepEqual(routes().filter(r => r.d === -1).map(r => r.effects),
      [[], ['Light 6'], ['Light 6', 'Wanderer']]);
    commands.move(2);
    offer(0, Guide.Wanderer);
    assert.equal(here(), 2);
    assert.ok(!usedGuide(Guide.Wanderer) && active(Sky.Radiance) && active(Sky.Duality));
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
      assert.deepEqual(companions(), hand());
      roll([2, 2]);
      assert.equal(result(), 'Celestial');
      assert.equal(s.sky, celestial);
    }
  }));
test('At Origin Oppression can create a match that only Providence can break before an Alchemist flip', () =>
  check(() => {
    stage({ h: [Guide.Alchemist], celestial: Sky.Duality, faces: [1, 6] });
    s.revealed.push(Sky.Oppression, Sky.Providence);
    roll([6, 1]);
    commands.rerollOppression();
    assert.deepEqual(s.dice, [1, 1]);
    assert.deepEqual(diceActions(), [{ source: 'Providence', index: 0 }]);
    change('Providence', 0);
    assert.deepEqual(s.dice, [6, 1]);
    assert.equal(s.phase, 'after');
    change(Guide.Alchemist, 0);
    assert.deepEqual(s.dice, [1, 1]);
    assert.equal(result(), 'Quiet');
    settleTie();
    assert.deepEqual(s.revealed, []);
  }));
test('At Origin Duality follows Reversal and stacks with Radiance or Undertow', () =>
  check(() => {
    stage({ celestial: Sky.Reversal });
    s.revealed.push(Sky.Radiance, Sky.Duality, Sky.Undertow);
    s.p[2].h = [Guide.Guardian];
    s.slot[-1] = Guide.Architect;
    s.slot[-4] = Guide.Seer;
    roll([1, 4]);
    assert.equal(result(), 'Light');
    assert.deepEqual(routes().map((r) => r.x), [1, 2, 3, -1]);
    roll([4, 1]);
    assert.equal(result(), 'Dark');
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-4, 3, -3]]);
    move(-4, false, 3);
    catchFall();
    assert.equal(here(), -3);
    assert.equal(s.slot[-3], Guide.Guardian);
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
test('Taking the Seer after rolling can rescue a Fall and guard a different Path next turn', () =>
  check(() => {
    stage({ x: -4, tile: Path.EchoCave, h: [], faces: [5, 1] });
    s.slot[-4] = Guide.Seer;
    roll([1, 4]);
    assert.ok(!canUse(Guide.Seer));
    assert.equal(s.phase, 'after');
    pickUp();
    change(Guide.Seer, BOTH_DICE);
    assert.deepEqual(hand(), [Guide.Seer]);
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
    roll([1, 6]);
    move(-3, false, 2);
    assert.equal(here(), -3);
    assert.equal(s.phase, 'discover');
  }));
test('A pending Fall allows leaving, giving or swapping the Fool to restore Reversal', () =>
  check(() => {
    for (const parting of ['leave', 'give', 'swap']) {
      stage({ tile: Path.EchoCave, h: [Guide.Fool], celestial: Sky.Reversal });
      if (parting === 'swap') s.slot[-1] = Guide.Seer;
      arrive(s.p[1], -1);
      roll([2, 6]);
      assert.ok(isPendingFall() && hardFall());
      if (parting === 'swap') {
        commands.replaceWatcher(Guide.Fool);
        assert.equal(result(), 'Light');
        assert.deepEqual(hand(), [Guide.Seer]);
        assert.equal(s.slot[-1], Guide.Fool);
        commands.replaceWatcher(Guide.Seer);
        assert.ok(isPendingFall() && hardFall());
      } else {
        if (parting === 'give') commands.give(1, Guide.Fool);
        else commands.leaveGuide(Guide.Fool);
        assert.deepEqual(hand(), []);
        assert.equal(result(), 'Light');
        assert.ok(!isPendingFall() && !hardFall());
        if (parting === 'leave') {
          assert.ok(canPickUp());
          commands.pickUp();
          assert.ok(isPendingFall());
        } else assert.ok(s.p[1].h.includes(Guide.Fool));
      }
      assert.deepEqual(s.dice, [2, 6]);
      assert.deepEqual(s.rollNotes, []);
    }
  }));

test('Quiet Skies preserves the deal for another traveler after a reload in every journey', () =>
  check(() => {
    for (const journey of journeys) {
      fresh(['A', 'B', 'C', 'D'], journey);
      const deal = [...s.spread];
      const position = deal.indexOf(Sky.Transcendence);
      commands.reveal(position);
      for (let round = 0; round < 2; round++) {
        if (round) nextTurn();
        roll([1, 1]);
        commands.settleTie();
        assert.equal(s.phase, 'done');
        assert.equal(s.sky, -1);
        assert.deepEqual(s.revealed, []);
        assert.ok(!active(Sky.Transcendence));
        s = decodeSave(JSON.stringify({ ...s, schema: saveSchema }));
        assert.deepEqual(s.spread, deal);
        nextTurn();
        roll([3, 3]);
        commands.reveal(position);
        assert.deepEqual(s.revealed, [Sky.Transcendence]);
        assert.equal(s.stats.draws, round + 2);
      }
    }
  }));
test('Reveal in place, exhaust, then Quiet Skies restores all twelve', () =>
  check(() => {
    fresh(['A', 'B']);
    if (hand().includes(Guide.Fool)) s.a = 1;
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
    assert.equal(s.phase, 'spread');
    s = decodeSave(JSON.stringify(s));
    quiet(s.spread.indexOf(Sky.Isolation));
    assert.equal(s.phase, 'done');
    assert.equal(s.revealed.length, 11);
    assert.ok(!active(Sky.Isolation));
    assert.equal(s.spread.join(), positions);
    begin();
    roll([2, 2]);
    settleTie();
    reveal(s.spread.indexOf(Sky.Isolation));
    assert.equal(s.revealed.length, 12);
    begin();
    roll([4, 4]);
    stay();
    assert.equal(s.phase, 'done');
    assert.equal(s.revealed.length, 12);
    begin();
    roll([1, 1]);
    settleTie();
    assert.equal(s.revealed.length, 0);
    assert.equal(new Set(s.spread).size, 12);
    assert.equal(s.spread.join(), positions);
  }));
test('Duality follows the Oppression reroll while Isolation blocks gifts outside Hallowed Grove', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [Guide.Wanderer], faces: [1] });
    s.p[1].x = here();
    s.revealed = [Sky.Communion, Sky.Isolation, Sky.Radiance, Sky.Duality, Sky.Oppression, Sky.Reversal];
    assert.ok(active(Sky.Communion) && active(Sky.Isolation));
    assert.deepEqual(transfers(), []);
    roll([6, 4]);
    commands.rerollOppression();
    assert.equal(result(), 'Light');
    assert.deepEqual(routes().filter(r => r.d === 1).map(r => r.steps), [1, 2, 3, 4]);
    s.map[-1] = Path.HallowedGrove;
    begin();
    assert.ok(active(Sky.Communion) && !active(Sky.Isolation) && transfers().length);
    s.map[-1] = Path.EchoCave;
    s.revealed.push(Sky.Eclipse);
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
test('Twilight Terrace blocks all four Light Celestials, including Benevolence, until the Architect moves the Court', () =>
  check(() => {
    stage({ tile: Path.SunlessCourt, h: [Guide.Architect] });
    s.revealed = [...alignments.Light];
    s.seen[1] = s.seen[2] = true;
    s.map[2] = Path.GlassRidge;
    assert.ok(!alignments.Light.some(active));
    assert.equal(path(), Path.SunlessCourt);
    swap(1, 2);
    assert.equal(at(here()), Path.GlassRidge);
    assert.ok(alignments.Light.every(active));
    assert.equal(path(), Path.GlassRidge);
    commands.bless();
    assert.equal(path(), -1);
    roll([2, 4]);
    assert.deepEqual(bonuses(-1, result()).forced, []);
  }));
test('Carrying the Fool silences Twilight Terrace and keeps the sky quiet for that traveler', () =>
  check(() => {
    stage({ tile: Path.SunlessCourt, h: [Guide.Fool] });
    s.revealed = [...alignments.Light, Sky.Undertow];
    assert.equal(path(), -1);
    assert.ok(!s.revealed.some(active));
  }));
test('Twilight Terrace blocks Light Transcendence, including a watching Fool, but not neutral Harmony', () =>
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
test('Only the active player can give on the same space, including during the roll', () =>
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
      assert.deepEqual(transfers(), [[0, 2]]);
      give(0, 2);
      assert.deepEqual(hand(), []);
      assert.deepEqual(s.p[0].h, [5, 2]);
      assert.equal(s.phase, 'after');
      assert.deepEqual(s.dice, [3, 4]);
      assert.deepEqual(scores(), [3, 5]);
      assert.ok(!canUse(Guide.Weaver));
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
    assert.deepEqual(transfers(), [[2, 4], [2, 2]]);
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
test('Giving Guides after landing respects Isolation and works in the Lost Woods', () =>
  check(() => {
    for (const [destination, tile, celestial, allowed] of [
      [2, 9, 6, false],
      [2, 12, -1, true],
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
test('With Communion active only the Shepherd can send Guides to a distant traveler', () =>
  check(() => {
    stage({ tile: Path.TempleOfReturn, h: [Guide.Shepherd, Guide.Weaver], celestial: Sky.Communion });
    s.slot[1] = Guide.Architect;
    assert.deepEqual(transfers(), []);
    assert.ok(canUse(Guide.Shepherd));
    give(1, Guide.Weaver);
    assert.ok(hand().includes(Guide.Weaver));
    s.p[1].x = here();
    assert.deepEqual(transfers(), [[1, Guide.Shepherd], [1, Guide.Weaver]]);
    s.revealed.push(Sky.Isolation);
    assert.ok(active(Sky.Communion));
    assertNoGifts();
    for (const x of [-5, 5]) {
      me().x = s.p[1].x = x;
      begin();
      assertNoGifts();
    }
  }));
test('The Shepherd waits out a Fall while a normal gift and a borrowed Weaver can still help', () =>
  check(() => {
    stage({
      tile: Path.EchoCave,
      h: [Guide.Shepherd, Guide.Architect],
      celestial: Sky.Transcendence,
      faces: [6],
    });
    s.slot[-1] = Guide.Weaver;
    s.p[1].x = -1;
    s.p[3].h = [Guide.Seer];
    roll([1, 5]);
    assert.ok(isPendingFall() && canUse(Guide.Weaver));
    assert.ok(!canUse(Guide.Shepherd));
    assert.deepEqual(transfers(true), []);
    commands.give(2, Guide.Architect, true);
    assert.deepEqual(s.p[2].h, []);
    commands.give(1, Guide.Architect);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Architect]);
    assert.deepEqual(shepherdDonors(), []);
    commands.requestGuide(3, Guide.Seer);
    assert.deepEqual(hand(), [Guide.Shepherd]);
    assert.ok(!usedGuide(Guide.Shepherd));
    commands.change(Guide.Weaver, 0);
    assert.equal(result(), 'Light');
    assert.ok(canUse(Guide.Shepherd));
    commands.requestGuide(3, Guide.Seer);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Seer]);
    assert.ok(usedGuide(Guide.Shepherd));
    commands.move(0);
    assert.equal(s.phase, 'done');
  }));
test('Gifts during a voluntary Dark discovery and after the pickup stay local under Communion', () =>
  check(() => {
    stage({ h: [Guide.Seer, Guide.Architect], celestial: Sky.Communion });
    s.slot[-1] = Guide.Alchemist;
    s.p[1].x = s.p[2].x = -1;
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
test('Ties allow gifts until the sky choice is committed and again on resolution', () =>
  check(() => {
    stage({ h: [Guide.Shepherd, Guide.Weaver] });
    s.p[1].x = -1;
    roll([3, 3]);
    assert.ok(canUse(Guide.Shepherd));
    settleTie();
    assert.equal(s.phase, 'spread');
    assertNoGifts();
    reveal(s.spread.indexOf(Sky.Communion));
    assert.ok(canUse(Guide.Shepherd));
    assert.ok(!transfers().some(([i]) => i === 1));
    give(1, Guide.Weaver, true);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Weaver]);
    stage({ h: [Guide.Shepherd, Guide.Weaver], celestial: Sky.Communion });
    s.p[1].x = -1;
    roll([1, 1]);
    assert.ok(canUse(Guide.Shepherd));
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
    s.p[2].h = [Guardian];
    s.slot = { '-3': Weaver, '-4': Architect, '-5': Seer, 1: Alchemist, 2: Wanderer };
    roll([1, 5]);
    assert.equal(result(), 'Dark');
    assert.equal(s.phase, 'after');
    move(-2);
    assert.equal(s.phase, 'catch');
    assertNoGifts();
    catchFall();
    assert.equal(s.phase, 'discover');
    assert.equal(here(), -1);
    assert.ok(canUse(Shepherd));
    assert.ok(transfers(true).some(([i]) => i === 1));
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
test('A failed final reroll still waits for the traveler to select the only possible fall', () =>
  check(() => {
    stage({ h: [Guide.Weaver], celestial: Sky.Communion, faces: [1] });
    s.slot[-2] = Guide.Seer;
    s.p[1].x = -2;
    roll([2, 5]);
    assert.equal(s.phase, 'after');
    change(Guide.Weaver, 0);
    assert.equal(s.phase, 'after');
    assert.equal(here(), 0);
    assert.deepEqual(routes().map((r) => r.x), [-2]);
    move(-2);
    assert.equal(here(), -2);
    assert.equal(s.landingFall, 'Fall');
    assert.equal(s.stats.falls, 1);
    assert.equal(s.phase, 'discover');
    assert.ok(transfers().some(([i]) => i === 1));
  }));
test('Travelers help on the required Dark landing without spending Guides or overriding existing catches', () =>
  check(() => {
    for (const setup of ['Lost', 'Fool', 'Isolation', 'Eclipse', 'Guide', 'Sparrow', 'walking']) {
      stage({ h: setup === 'Fool' ? [Guide.Fool] : [] });
      s.map[-1] = ['Sparrow', 'Fool', 'Eclipse'].includes(setup) ? Path.Ledge : Path.EchoCave;
      s.p[1].h = [];
      s.p[2].h = [Guide.Guardian];
      if (setup === 'Guide') s.slot[-1] = Guide.Seer;
      if (setup === 'Eclipse') resetSpread(Sky.Eclipse);
      if (setup === 'Isolation') resetSpread(Sky.Isolation);
      arrive(s.p[1], -1);
      roll(setup === 'walking' ? [5, 1] : [1, 5]);
      commands.move(-1);
      assert.equal(here(), -1, setup);
      assert.equal(s.caughtBy, ['Guide', 'Sparrow', 'walking'].includes(setup) ? null : 1, setup);
      assert.equal(s.story.catches, s.caughtBy == null ? 0 : 1, setup);
      assert.equal(s.phase, setup === 'Guide' ? 'discover' : 'done');
      assert.equal(slot(-1), setup === 'Guide');
      assert.deepEqual(s.p[2].h, [Guide.Guardian]);
      assert.equal(s.stats.falls, 0);
    }
  }));
test('Passing a traveler, meeting one on an extra step, or reaching the Precipice is not a catch', () =>
  check(() => {
    stage({ celestial: Sky.Undertow });
    arrive(s.p[1], -1);
    arrive(s.p[2], -2);
    arrive(s.p[3], -4);
    roll([1, 6]);
    assert.deepEqual(routes().map(r => [r.x, r.steps]), [[-4, 3]]);
    commands.move(-4);
    assert.equal(here(), -4);
    assert.equal(s.caughtBy, null);
    assert.equal(s.stats.falls, 1);

    stage({ x: -4, tile: Path.EchoCave });
    arrive(s.p[1], -5);
    roll([1, 5]);
    commands.move(-5);
    assert.equal(here(), -5);
    assert.equal(s.caughtBy, null);
  }));
test('An old Guardian prompt at an occupied landing resumes with the same dice and a traveler rescue', () =>
  check(() => {
    fresh(['A', 'B', 'C', 'D']);
    s.p.forEach((p, i) => p.h = [i]);
    s.slot = { '-2': 5, '-3': 6, '-4': 7, '-5': 8, 1: 4 };
    s.map[-1] = Path.EchoCave;
    begin();
    roll([2, 5]);
    commands.move(-2);
    assert.equal(s.phase, 'catch');
    delete s.caughtBy;
    arrive(s.p[1], -1); // This companion did not stop a Fall in older versions.
    s = decodeSave(JSON.stringify(s));
    assert.deepEqual(s.dice, [2, 5]);
    assert.equal(s.phase, 'after');
    assert.equal(s.catchAt, null);
    assert.equal(s.pending, null);
    commands.move(-1);
    assert.equal(s.caughtBy, 1);
    assert.equal(decodeSave(JSON.stringify(s)).caughtBy, 1);
    assert.throws(() => decodeSave(JSON.stringify({...s, caughtBy: 0})), /Invalid game position/);
    assert.throws(() => decodeSave(JSON.stringify({...s, caughtBy: 3})), /Invalid game position/);
  }));
test('Two travelers can rescue each other on consecutive ordinary falls', () =>
  check(() => {
    stage({ tile: Path.MercysWell });
    // The second fall targets the revealed, unguarded Path from the first rescue.
    s.map[-2] = Path.EchoCave;
    s.p[1].x = -1;
    s.p[1].h = [Guide.Guardian];
    s.slot[-4] = Guide.Seer;
    roll([2, 5]);
    move(-3);
    assert.equal(guardianOwner(), 1);
    catchFall();
    assert.equal(here(), -2);
    assert.equal(s.caughtBy, null);
    discover(0);
    assert.ok(hand().includes(Guide.Guardian));
    assert.ok(!slot(-2));
    nextTurn();

    // The rescued traveler now catches the Guardian's former owner in person.
    roll([2, 5]);
    assert.deepEqual(routes().map(r => [r.x, r.catchAt]), [[-2, null]]);
    move(-2);
    assert.equal(s.phase, 'done');
    assert.equal(s.caughtBy, 0);
    assert.equal(s.done, 'A catches B at Dark II.');
    assert.ok(s.p[0].h.includes(Guide.Guardian));
    assert.ok(!slot(-2));
    nextTurn();
    assert.equal(s.caughtBy, null);
  }));
test('Only an outright Dark win with a final Dark face of 6 forces the extra step', () =>
  check(() => {
    for (const [tile, faces, hard] of [
      [Path.TempleOfReturn, [3, 5], false],
      [Path.TempleOfReturn, [3, 6], true],
      [Path.FaultLine, [5, 6], false],
    ]) {
      stage({ tile, h: [Guide.Shepherd, Guide.Seer] });
      s.slot[-1] = Guide.Architect;
      roll(faces);
      assert.equal(result(), 'Dark');
      assert.equal(hardFall(), hard);
      const [x, steps] = hard ? [-1, 2] : [0, 1];
      assert.deepEqual(routes().map((r) => [r.x, r.steps]), [[x, steps]]);
      move(x, false, steps);
      assert.equal(here(), x);
      assert.equal(s.landingFall, hard ? 'Hard Fall' : 'Fall');
      assert.equal(s.a, 0);
      assert.equal(s.phase, hard ? 'discover' : 'done');
      assert.ok(canUse(Guide.Shepherd));
    }
    stage({ celestial: Sky.Reversal });
    s.slot[-1] = Guide.Seer;
    roll([2, 6]);
    assert.equal(result(), 'Light');
    assert.ok(!hardFall());
    move(-1);
    assert.equal(s.phase, 'discover');
    assert.equal(s.landingFall, null);
  }));
test('Lost adds to the score but only a die showing 6 can trigger a Hard Fall', () =>
  check(() => {
    stage({ h: [] });
    s.slot[-1] = Guide.Weaver;
    s.slot[-2] = Guide.Seer;
    for (const d of [5, 6]) {
      keep([4, d]);
      assert.equal(scores()[1], d + 1);
      assert.deepEqual(routes().map(r => r.x), [d === 5 ? -1 : -2]);
    }
    keep([6, 6]);
    assert.ok(!hardFall());
    assert.deepEqual(routes(), []);
  }));
test('Rerolling into or out of a Dark 6 changes the landing and keeps local giving open', () =>
  check(() => {
    for (const [initial, face] of [[6, 5], [5, 6]]) {
      stage({ h: [Guide.Weaver], celestial: Sky.Communion, faces: [face] });
      s.slot[-1] = Guide.Seer;
      s.slot[-2] = Guide.Alchemist;
      roll([2, initial]);
      assert.ok(transfers().some(([i]) => i === 1));
      change(Guide.Weaver, 1);
      assert.deepEqual(s.dice, [2, face]);
      assert.equal(s.phase, 'after');
      assert.ok(transfers().some(([i]) => i === 1));
      const x = face === 6 ? -2 : -1;
      move(x, false, -x);
      assert.equal(here(), x);
      assert.ok(s.known[x] && s.seen[x]);
      assert.ok(!s.known[x === -2 ? -1 : -2]);
      assert.equal(s.a, 0);
      assert.equal(s.phase, 'discover');
      assert.ok(canGiveNow());
    }
  }));
test('Pending falls block the Architect and Shepherd but leave Take and Swap available', () =>
  check(() => {
    for (const x of [-5, -1, 1, 5]) {
      for (const celestial of [null, Sky.Reversal]) {
        stage({x, tile: x < 0 ? Path.EchoCave : Path.GlassRidge,
          h: [Guide.Architect], celestial: Sky.Transcendence});
        if (celestial !== null) s.revealed.push(celestial);
        s.slot[x] = Guide.Shepherd;
        s.seen[2] = s.seen[3] = true;
        s.p[1].h = [Guide.Seer];
        for (const faces of [[1, 6], [4, 5], [5, 2], [3, 3], [1, 1]]) {
          roll(faces);
          const falling = !isThreshold(x) && result() === 'Dark';
          assert.equal(isPendingFall(), falling);
          assert.equal(canPickUp(), x < 0);
          assert.equal(canReplaceWatcher(), true);
          assert.equal(canUse(Guide.Architect), !falling);
          assert.equal(canUse(Guide.Shepherd), !falling);
          if (!falling) continue;
          const before = JSON.stringify(s);
          if (x > 0) commands.pickUp();
          commands.replaceWatcher(Guide.Fool); // Not in hand.
          commands.swap(2, 3);
          commands.requestGuide(1, Guide.Seer);
          commands.give(1, Guide.Architect, true);
          assert.equal(JSON.stringify(s), before);
        }
      }
    }
  }));
test('Take and Swap stay available through rerolls into and out of a Hard Fall', () =>
  check(() => {
    stage({tile: Path.EchoCave, h: [Guide.Weaver], celestial: Sky.Transcendence, faces: [5, 2, 6]});
    s.slot[-1] = Guide.Seer;
    roll([1, 6]);
    assert.ok(isPendingFall() && canPickUp() && canReplaceWatcher());
    commands.change(Guide.Seer, BOTH_DICE);
    assert.ok(!isPendingFall() && canPickUp() && canReplaceWatcher());
    commands.change(Guide.Weaver, 1);
    assert.ok(isPendingFall() && canPickUp() && canReplaceWatcher());
    assert.ok(has('Echoing Depths', 1));
  }));
test('A pending Dark 6 leaves Path, Celestial and Guide dice changes available', () =>
  check(() => {
    stage({ tile: Path.EchoCave, h: [], celestial: Sky.Providence, faces: [2, 5] });
    s.slot[-1] = Guide.Alchemist;
    s.slot[-2] = Guide.Seer;
    roll([1, 6]);
    assert.ok(has('Providence', 0) && has('Echoing Depths', 1));
    assert.ok(!canUse(Guide.Alchemist));
    pickUp();
    assert.deepEqual(hand(), [Guide.Alchemist]);
    assert.ok(canUse(Guide.Alchemist));
    change('Providence', 0);
    change('Echoing Depths', 1);
    change(Guide.Alchemist, 1);
    assert.deepEqual(s.dice, [2, 2]);
    assert.equal(result(), 'Celestial');
  }));
test('A saved Hard Fall with Undertow allows pickup after a rescue or landing at the Precipice', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    for (const rescue of [true, false]) {
      preset(20);
      roll([2, 6]);
      assert.ok(canUse(Guide.Alchemist));
      move(-5, false, 3);
      assert.equal(s.catchAt, -4);
      s = decodeSave(JSON.stringify(s));
      if (rescue) catchFall();
      else land();
      assert.equal(here(), rescue ? -4 : -5);
      assert.equal(s.slot[-4], rescue ? Guide.Guardian : undefined);
      assert.equal(s.slot[-5], Guide.Seer);
      assert.deepEqual([s.turn, s.a, s.phase], [1, 0, 'discover']);
      discover(s.a);
      assert.deepEqual(hand(), [Guide.Alchemist, rescue ? Guide.Guardian : Guide.Seer]);
      assert.equal(s.phase, 'done');
      const restored = decodeSave(JSON.stringify(s));
      assert.deepEqual(restored.p, s.p);
      assert.equal(restored.landingFall, 'Hard Fall');
    }
  }));
test('Resuming a legacy Guardian prompt recalculates the Hard Fall from the original dice', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(20);
    roll([2, 6]);
    move(-5, false, 3);
    s.catchAt = s.pending.catchAt = -3;
    s.pending.steps = 2;
    s.pending.effects = ['Undertow'];
    s = decodeSave(JSON.stringify({ ...s, schema: 2 }));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 6]);
    assert.equal(s.pending, null);
    assert.equal(s.catchAt, null);
    assert.deepEqual(routes().map(r => [r.x, r.steps, r.catchAt]), [[-5, 3, -4]]);
  }));
test('After a Hard Fall the traveler can swap, use the Architect, give and leave a Guide', () =>
  check(() => {
    stage({ h: [Guide.Shepherd, Guide.Weaver] });
    s.slot[-1] = Guide.Seer;
    s.slot[-2] = Guide.Architect;
    s.map[-2] = Path.BeaconHill;
    s.map[-3] = Path.EchoCave;
    s.seen[-3] = true;
    roll([1, 6]);
    assert.ok(!canUse(Guide.Shepherd));
    move(-2, false, 2);
    assert.ok(canUse(Guide.Shepherd));
    discover(0, Guide.Weaver);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Architect]);
    assert.equal(s.slot[-2], Guide.Weaver);
    assert.ok(s.seen[-2] && !s.seen[-1]);
    swap(-3, -2);
    assert.equal(s.map[-3], Path.BeaconHill);
    give(2, Guide.Architect, true);
    assert.deepEqual(s.p[2].h, [Guide.Architect]);
    pickUp();
    leaveGuide(Guide.Shepherd);
    assert.equal(s.slot[-2], Guide.Shepherd);
    assert.deepEqual(hand(), [Guide.Weaver]);
    assert.deepEqual([s.turn, s.a, s.phase], [1, 0, 'done']);
  }));
test('Under Duality the Old Fortress protects the starting Path and Sparrow’s Rest protects the required landing', () =>
  check(() => {
    for (const tile of [Path.Rampart, Path.Ledge]) {
      for (const h of [[], [Guide.Shepherd, Guide.Weaver]]) {
        stage({ tile: tile === Path.Rampart ? tile : Path.EchoCave, h, celestial: Sky.Communion });
        if (tile === Path.Ledge) {
          s.map[-4] = tile;
          s.seen[-4] = true;
        }
        s.revealed.push(Sky.Duality);
        s.slot[-5] = Guide.Alchemist;
        roll([3, 6]);
        assert.equal(s.phase, 'after');
        assert.ok(!canUse(Guide.Shepherd));
        if (tile === Path.Rampart) {
          stay();
          assert.equal(s.landingFall, null);
          assert.equal(here(), -1);
        } else {
          assert.deepEqual(routes().map(r => r.x), [-4]);
          move(-4, false, 3);
          assert.equal(here(), -4);
          assert.equal(s.landingFall, 'Hard Fall');
        }
        assert.equal(s.phase, 'done');
        assert.equal(s.a, 0);
        assert.equal(canUse(Guide.Shepherd), h.length > 0);
      }
    }
  }));
test('Hard Fall, Cloud’s Edge, Undertow and Duality all apply before a single Guardian rescue', () =>
  check(() => {
    stage({ tile: Path.GlassRidge, celestial: Sky.Undertow, h: [Guide.Wanderer] });
    s.revealed.push(Sky.Duality);
    s.p[2].h = [Guide.Guardian];
    s.slot = { '-1': Guide.Seer, '-2': Guide.Weaver, '-3': Guide.Architect, '-5': Guide.Alchemist };
    roll([2, 6]);
    const { forced, optional } = bonuses(-1, 'Dark');
    assert.deepEqual(forced.sort(), ['Hard Fall', pathName(Path.GlassRidge), 'Undertow', 'Duality'].sort());
    assert.deepEqual(optional, []);
    assert.deepEqual(routes().map(r => [r.x, r.steps, r.catchAt]), [[-5, 5, -4]]);
    move(-5, false, 5);
    assert.equal(s.phase, 'catch');
    catchFall();
    assert.equal(here(), -4);
    assert.equal(s.stats.falls, 0);
    discover(0);
    assert.ok(hand().includes(Guide.Guardian));
  }));
test('A full recipient cannot receive, trade or have a Guide taken in any sharing window', () =>
  check(() => {
    stage({ h: [4, 1], celestial: Sky.Communion });
    s.p[1].h = [0, 7];
    s.slot[-1] = Guide.Weaver;
    const checkFull = () => {
      assert.ok(!transfers().some(([i]) => i === 1));
      assert.ok(!transfers(true).some(([i]) => i === 1));
      assert.deepEqual(shepherdDonors(), []);
      requestGuide(1, Guide.Seer);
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
test('Same-space sharing can give the Shepherd but cannot exchange it, even with Communion', () =>
  check(() => {
    for (const celestial of [-1, 11]) {
      stage({ tile: 1, h: [4], celestial });
      s.p[1].x = here();
      assert.deepEqual(transfers(true), []);
      assert.deepEqual(shepherdDonors(), [1]);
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
test('The Shepherd only sends another carried Guide, including during a roll', () =>
  check(() => {
    for (const phase of ['before', 'after', 'done']) {
      stage({ tile: 1, h: [4, 0] });
      if (phase !== 'before') roll([5, 1]);
      if (phase === 'done') move(0);
      assert.equal(s.phase, phase);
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
      assert.ok(!canUse(4));
      requestGuide(1, Guide.Seer);
      assert.deepEqual(hand(), [Guide.Shepherd]);
    }
  }));
test('A Lost traveler may borrow the watching Shepherd and use a donated Guide during the same roll', () =>
  check(() => {
    stage({ x: 2, tile: Path.Observatory, h: [], faces: [5, 1] });
    s.slot[2] = Guide.Shepherd;
    s.p[1].x = -3;
    s.p[1].h = [Guide.Guardian, Guide.Seer];
    roll([4, 3]);
    assert.deepEqual(shepherdDonors(), []);
    resetSpread(Sky.Transcendence);
    assert.ok(canUse(Guide.Shepherd));
    assert.deepEqual(shepherdDonors(), [1]);
    assert.equal(result(), 'Balance');
    const before = JSON.stringify(s);
    requestGuide(1, Guide.Alchemist);
    requestGuide(2, Guide.Guardian);
    requestGuide(s.a, Guide.Shepherd);
    assert.equal(JSON.stringify(s), before);
    requestGuide(1, Guide.Seer);
    assert.deepEqual(hand(), [Guide.Seer]);
    assert.deepEqual(s.p[1].h, [Guide.Guardian]);
    assert.equal(s.slot[2], Guide.Shepherd);
    assert.equal(s.phase, 'after');
    assert.equal(result(), 'Light');
    assert.ok(usedGuide(Guide.Shepherd));
    assert.deepEqual(transfers(true), []);
    requestGuide(1, Guide.Guardian);
    give(2, Guide.Seer, true);
    assert.deepEqual(hand(), [Guide.Seer]);
    change(Guide.Seer, BOTH_DICE);
    assert.deepEqual(s.dice, [5, 1]);
  }));
test('Requests work in the Lost Woods but respect Isolation, Abandoned Monastery and required decisions', () =>
  check(() => {
    for (const tile of [Path.HiddenValley, Path.TempleOfSilence]) {
      stage({ tile, h: [Guide.Shepherd] });
      if (tile === Path.TempleOfSilence) {
        assertNoGifts();
        resetSpread(Sky.Benevolence);
        commands.bless();
      }
      assert.deepEqual(shepherdDonors(), [1]);
      requestGuide(1, Guide.Martyr);
      assert.deepEqual(hand(), [Guide.Shepherd, Guide.Martyr]);
      assert.deepEqual(s.p[1].h, []);
    }
    stage({ h: [Guide.Shepherd], celestial: Sky.Isolation });
    assertNoGifts();
    s.map[1] = Path.Observatory;
    resetSpread(Sky.Oppression);
    roll([6, 3, 5]);
    assertNoGifts();
    rerollOppression();
    move(1);
    assert.equal(s.phase, 'offer');
    assertNoGifts();
    offer(1, Guide.Martyr);
    assert.deepEqual(shepherdDonors(), []);
    s.p[2].h = [Guide.Wanderer];
    requestGuide(2, Guide.Wanderer);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Wanderer]);
    assert.equal(s.phase, 'done');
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
test('The Lost Woods allows local gifts and the Shepherd can still give across locations', () =>
  check(() => {
    stage({ tile: 12, h: [4, 0] });
    s.p[1].x = here();
    assert.equal(transfers().length, 2);
    assert.ok(transfers(true).some(([i]) => i === 1));
    give(2, 0, true);
    assert.equal(s.p[2].h.join(), '0');
    assert.equal(transfers(true).length, 0);
  }));
test('A traveler in the Lost Woods can receive a distant gift even if the sender cannot spend Benevolence', () =>
  check(() => {
    stage({ tile: Path.SunlessCourt, h: [Guide.Shepherd, Guide.Weaver] });
    s.map[2] = Path.HiddenValley;
    s.slot = { 1: Guide.Architect, 2: Guide.Seer };
    s.p[1].x = 2;
    assert.ok(recipient(1));
    resetSpread(Sky.Benevolence);
    assert.ok(!active(Sky.Benevolence));
    assert.ok(recipient(1));
    commands.give(1, Guide.Weaver, true);
    assert.deepEqual(s.p[1].h, [Guide.Martyr, Guide.Weaver]);
    assert.ok(usedGuide(Guide.Shepherd));
  }));
test('A traveler arriving at the Lost Woods can request a Guide without spending Benevolence', () =>
  check(() => {
    stage({ h: [Guide.Shepherd], celestial: Sky.Benevolence });
    s.map[1] = Path.HiddenValley;
    s.slot[1] = Guide.Weaver;
    roll([5, 1]);
    move(1);
    assert.equal(s.phase, 'done');
    assert.ok(recipient(s.a));
    requestGuide(1, Guide.Martyr);
    assert.ok(active(Sky.Benevolence));
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Martyr]);
  }));
test('The Martyr can watch over the Lost Woods on entry or the next Light Path when leaving it', () =>
  check(() => {
    for (const entering of [true, false]) {
      stage({ tile: entering ? Path.Observatory : Path.HiddenValley, h: [] });
      s.map[2] = entering ? Path.HiddenValley : Path.Observatory;
      s.slot[1] = Guide.Architect;
      assert.ok(recipient(s.a));
      roll([5, 2]);
      move(2);
      assert.equal(s.phase, 'offer');
      assert.deepEqual(offers(), [[1, Guide.Martyr]]);
      offer(1, Guide.Martyr);
      assert.equal(here(), 2);
      assert.equal(s.slot[2], Guide.Martyr);
      assert.deepEqual(hand(), []);
      assert.ok(recipient(s.a));
    }
  }));
test('The passive Fool silences the Temple, harmful skies and helpful skies', () =>
  check(() => {
    stage({ tile: 15, h: [6, 0], celestial: 2 });
    s.revealed.push(7, 9);
    assert.equal(path(), -1);
    assert.equal(active(Sky.Benevolence), false);
    assert.equal(canUse(6), false);
    roll([6, 3]);
    assert.equal(result(), 'Light');
    assert.equal(canUse(0), true);
    assert.equal(s.rollNotes.length, 0);
  }));
test('The Lost Woods permits swaps on arrival and during a roll, plus receiving Guides', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(38);
    move(1);
    offer(1, Guide.Martyr);
    assert.equal(at(here()), Path.HiddenValley);
    assert.equal(s.phase, 'done');
    for (const phase of ['done', 'before', 'after']) {
      if (phase === 'before') begin();
      if (phase === 'after') roll([4, 2]);
      assert.equal(s.phase, phase);
      assert.ok(recipient(s.a) && canReplaceWatcher());
      replaceWatcher(Guide.Weaver);
      assert.deepEqual(hand(), [Guide.Martyr]);
      assert.equal(s.slot[1], Guide.Weaver);
      assert.ok(recipient(s.a) && canReplaceWatcher());
      replaceWatcher(Guide.Martyr);
      assert.deepEqual(hand(), [Guide.Weaver]);
      assert.equal(s.slot[1], Guide.Martyr);
      assert.equal(s.phase, phase);
    }
    assert.ok(canUse(Guide.Weaver));
    assert.deepEqual(s.dice, [4, 2]);
    s.a = 1;
    begin();
    pickUp();
    const [gift] = hand().filter(g => g !== Guide.Shepherd);
    assert.ok(canUse(Guide.Shepherd));
    give(0, gift, true);
    assert.deepEqual(s.p[0].h, [Guide.Weaver, gift]);
    assert.ok(usedGuide(Guide.Shepherd));
  }));
test('The Lost Woods permits giving and receiving Guides with and without the Fool', () =>
  check(() => {
    stage({ h: [Guide.Fool] });
    s.map[1] = Path.HiddenValley;
    s.slot[1] = Guide.Architect;
    s.p[1].x = 1;
    roll([5, 4]);
    move(1);
    assert.ok(recipient(s.a) && canReplaceWatcher());
    assert.ok(transfers().some(([i,g]) => i === 1 && g === Guide.Fool));
    replaceWatcher(Guide.Fool);
    assert.ok(recipient(s.a) && canReplaceWatcher());
    replaceWatcher(Guide.Architect);
    assert.ok(recipient(s.a));
    nextTurn();
    give(0, Guide.Martyr);
    assert.deepEqual(s.p[0].h, [Guide.Fool, Guide.Martyr]);
  }));
test('The Shrine stops every dice change while allowing other powers, status, and Benevolence', () =>
  check(() => {
    stage({ tile: Path.ShrineOfVows, h: [Guide.Shepherd, Guide.Alchemist] });
    s.slot[1] = Guide.Weaver;
    s.revealed.push(Sky.Oppression, Sky.Duality, Sky.Providence, Sky.Transcendence);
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
    s.revealed.push(Sky.Benevolence);
    commands.bless();
    roll([1, 4]);
    assert.ok(canUse(Guide.Weaver));
    assert.ok(has('Providence', 0));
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
          [[-4, 2, hasGuardian ? -3 : null]],
        );
        move(-3, false, 2);
        assert.equal(s.phase, 'after');
        move(-5, false, 2); // Only one extra step for an empty landing.
        assert.equal(s.phase, 'after');
        move(-4, false, 2);
        if (hasGuardian) {
          assert.equal(s.stats.falls, 0);
          if (accept) catchFall();
          else land();
        }
        assert.equal(here(), hasGuardian && accept ? -3 : -4);
        assert.equal(s.stats.falls, hasGuardian && accept ? 0 : 1);
        assert.ok(!usedGuide(Guide.Wanderer));
      }
  }));
test('Duality offers one extra step toward Light and requires one more step on a Fall', () =>
  check(() => {
    for (const lightWins of [true, false]) {
      stage({ h: [Guide.Shepherd, Guide.Architect], celestial: Sky.Duality });
      s.slot[-1] = Guide.Seer;
      s.slot[-2] = Guide.Weaver;
      roll(lightWins ? [5, 2] : [2, 5]);
      assert.deepEqual(routes().map(r => [r.x, r.effects]), lightWins
        ? [[1, []], [2, ['Duality']], [-1, []]]
        : [[-2, ['Duality']]]);
      commands.move(lightWins ? -2 : -1);
      assert.equal(s.phase, 'after');
      commands.move(lightWins ? -1 : -2);
      assert.equal(here(), lightWins ? -1 : -2);
      assert.equal(s.landingFall, lightWins ? null : 'Fall');
      assert.ok(active(Sky.Duality));
      assert.ok(canUse(Guide.Shepherd));
      assert.equal(s.phase, 'discover');
    }
  }));
test('A carried or borrowed Fool suppresses both Duality steps', () =>
  check(() => {
    for (const borrowed of [false, true]) {
      stage({ tile: Path.EchoCave, h: [borrowed ? Guide.Weaver : Guide.Fool], celestial: Sky.Duality });
      if (borrowed) {
        s.revealed.push(Sky.Transcendence);
        s.slot[-1] = Guide.Fool;
      }
      s.slot[-2] = Guide.Seer;
      roll([5, 2]);
      assert.deepEqual(routes().map(r => r.x), [0, -2]);
      roll([2, 5]);
      assert.deepEqual(routes().map(r => [r.x, r.steps]), [[-2, 1]]);
    }
  }));
test('Duality stacks with Undertow on Dark wins and Radiance on Light wins', () =>
  check(() => {
    stage({ tile: Path.EchoCave, celestial: Sky.Undertow });
    s.slot = { '-2': Guide.Fool, '-3': Guide.Guardian, '-4': Guide.Architect };
    roll([2, 5]);
    const destinations = () => routes().map((r) => r.x);
    assert.deepEqual(destinations(), [-3]);
    move(-2);
    assert.equal(s.phase, 'after');
    s.revealed.push(Sky.Duality, Sky.Radiance);
    assert.deepEqual(destinations(), [-4]);
    move(-3, false, 2);
    assert.equal(s.phase, 'after');
    roll([5, 2]);
    assert.deepEqual(destinations(), [0, 1, 2, -2]);
    resetSpread(Sky.Radiance);
    assert.deepEqual(destinations(), [0, 1, -2]);
    roll([2, 5]);
    assert.deepEqual(destinations(), [-2]);
  }));
test('Falling from Sparrow’s Rest with Undertow and Duality needs the Guardian to stop on an empty landing', () =>
  check(() => {
    stage({ tile: Path.Ledge, celestial: Sky.Undertow });
    s.map[-4] = Path.SunrisePass;
    s.seen[-4] = true;
    s.revealed.push(Sky.Duality);
    s.p[1].h = [Guide.Guardian];
    roll([1, 4]);
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-5, 3, -4]]);
    move(-4, false, 3);
    assert.equal(s.phase, 'after');
    move(-5, false, 3);
    assert.equal(s.phase, 'catch');
    catchFall();
    assert.equal(here(), -4);
    assert.equal(s.slot[-4], Guide.Guardian);
    assert.equal(s.stats.falls, 0);
  }));
test('Sparrow’s Rest catches only at the required landing, never in passing or on departure', () =>
  check(() => {
    for (const rest of [-1, -2, -3, -4]) {
      stage({ tile: Path.EchoCave });
      for (const x of [-1, -2, -3, -4]) {
        s.map[x] = x === rest ? Path.Ledge : Path.SunrisePass;
        s.seen[x] = true;
      }
      roll([2, 6]);
      assert.deepEqual(routes().map(r => r.x), rest === -3 ? [-3] : [-4]);
      commands.move(-4);
      if (rest === -3) {
        assert.equal(s.phase, 'after');
        commands.move(-3);
      }
      assert.equal(here(), rest === -3 ? -3 : -4);
      assert.equal(s.stats.falls, rest === -3 ? 0 : 1);
    }
  }));
test('A real Guide catches normally and a concealed or suppressed Sparrow’s Rest gives no shelter', () =>
  check(() => {
    for (const cause of ['guided','hidden','eclipse','carried Fool','ordinary']) {
      stage({ tile:Path.EchoCave, h:[cause==='carried Fool' ? Guide.Fool : Guide.Weaver] });
      s.map[-2] = Path.Ledge;
      s.seen[-2] = cause !== 'hidden';
      if (cause === 'guided') s.slot[-2] = Guide.Architect;
      if (cause === 'eclipse') s.revealed.push(Sky.Eclipse);
      roll([1, 4]);
      assert.equal(routes().length,1,cause);
      const caught=cause === 'guided' || cause === 'ordinary';
      assert.equal(routes()[0].x,caught ? -2 : -3,cause);
      commands.move(caught ? -2 : -3);
      assert.equal(s.phase,cause === 'guided' ? 'discover' : 'done',cause);
    }
  }));
test('The Fool at the starting Path silences Undertow for the roll but leaves Sparrow’s Rest subject to Eclipse', () =>
  check(() => {
    for (const eclipse of [false, true]) {
      stage({ tile: Path.EchoCave, celestial: Sky.Transcendence, h: [Guide.Weaver] });
      s.slot[-1] = Guide.Fool;
      s.map[-2] = Path.Ledge;
      s.seen[-2] = true;
      s.revealed.push(Sky.Undertow);
      if (eclipse) s.revealed.push(Sky.Eclipse);
      roll([1, 4]);
      assert.equal(active(Sky.Undertow), false);
      assert.deepEqual(routes().map(r => [r.steps, r.x, r.fall]), [[1, eclipse ? -3 : -2, eclipse]]);
      assert.equal(here(), -1);
      assert.equal(active(Sky.Undertow), false);
    }
  }));
test('The Fool watching Sparrow’s Rest catches as a Guide with or without Transcendence', () =>
  check(() => {
    for (const celestial of [-1, Sky.Transcendence]) {
      stage({ tile: Path.EchoCave, celestial, h: [Guide.Weaver] });
      s.map[-2] = Path.Ledge;
      s.seen[-2] = s.known[-2] = true;
      s.slot[-2] = Guide.Fool;
      roll([1, 4]);
      assert.equal(restCatches(-2), false);
      assert.deepEqual(routes().map(r => [r.x, r.fall, r.catchAt]), [[-2, false, null]]);
      commands.move(-2);
      assert.equal(here(), -2);
      assert.equal(s.phase, 'discover');
      assert.equal(s.slot[-2], Guide.Fool);
    }
  }));
test('Hard Fall plus Undertow checks Sparrow’s Rest at step three only', () =>
  check(() => {
    for (const rest of [-2, -3, -4]) {
      stage({ tile:Path.EchoCave, celestial:Sky.Undertow });
      for (const x of [-2,-3,-4]) {
        s.map[x] = x === rest ? Path.Ledge : Path.SunrisePass;
        s.seen[x] = true;
      }
      roll([2,6]);
      assert.deepEqual(routes().map(r=>[r.steps,r.x]),[[3,rest===-4 ? -4 : -5]]);
    }
  }));
test('Architect can swap once before or after the roll, including through Transcendence', () =>
  check(() => {
    for (const borrowed of [true, false])
      for (const after of [true, false]) {
        stage({
          tile: Path.Observatory,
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
    assert.ok(!canUse(Guide.Architect));
    roll([4, 1]);
    assert.ok(canUse(Guide.Architect));
    begin();
    roll([2, 2]);
    assert.ok(canUse(Guide.Architect));
    settleTie();
    assert.ok(!canUse(Guide.Architect));
  }));
test('The Architect can adjust a Light win, while a pending Fall locks the Paths', () =>
  check(() => {
    stage({ x: 3, tile: Path.GlassRidge, h: [Guide.Architect, Guide.Weaver] });
    s.seen[2] = s.seen[3] = true;
    s.map[2] = Path.Observatory;
    s.slot = { 1: Guide.Seer, 2: Guide.Alchemist, 3: Guide.Guardian };
    roll([2, 5]);
    assert.equal(routes()[0].x, 1);
    swap(2, 3);
    assert.equal(routes()[0].x, 1);
    assert.ok(!usedGuide(Guide.Architect));
    begin();
    swap(2, 3);
    roll([2, 5]);
    assert.equal(routes()[0].x, 2);
    begin();
    s.map[3] = Path.ShrineOfVows;
    s.map[2] = Path.Observatory;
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
          assert.deepEqual(s.dice, [2, 1]);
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
      assert.ok(canUse(Guide.Shepherd) && !canUse(Guide.Wanderer));
      requestGuide(1, Guide.Martyr);
      assert.deepEqual(hand(), [Guide.Shepherd, Guide.Martyr]);
      assert.deepEqual(routes(), []);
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
            assert.ok(!s.seen[home - Math.sign(home)]);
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
    commands.move(-1);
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

test('Saved ordinary landings preserve same-space sharing and no longer allow Communion gifts across the board', () =>
  check(() => {
    for (const [dice, destination] of [
      [[5, 2], 1],
      [[5, 2], -1],
      [[2, 5], -1],
    ]) {
      stage({ h: [Guide.Weaver, Guide.Wanderer], celestial: Sky.Communion });
      s.p[1].x = destination;
      s.map[1] = Path.Observatory;
      s.slot = {
        1: Guide.Architect, '-1': Guide.Seer, '-2': Guide.Shepherd,
        '-3': Guide.Guardian, '-4': Guide.Fool, '-5': Guide.Alchemist,
      };
      assert.ok(!transfers().some(([i]) => i === 1));
      roll(dice);
      assert.ok(!transfers().some(([i]) => i === 1));
      assert.ok(transfers().some(([i]) => i === 2));
      move(destination);
      if (destination < 0) discover(-1);
      assert.equal(s.phase, 'done');
      s = decodeSave(JSON.stringify(s));
      assert.ok(!transfers().some(([i]) => i === 2));
      give(1, Guide.Weaver);
      assert.ok(s.p[1].h.includes(Guide.Weaver));
    }
  }));
test('A command from an older Echo Cave tab and its saved reroll share the Echoing Depths limit', () =>
  check(() => {
    practiceAction = fn => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(12);
    die = () => 3;
    change('Echo Cave', 1);
    assert.deepEqual(s.dice, [1, 3]);
    assert.ok(!has('Echoing Depths', 1));
    s = decodeSave(JSON.stringify({ ...s, rerolled: ['Echo Cave'] }));
    assert.deepEqual(s.rerolled, ['path:1']);
    die = () => { throw Error('Spent reroll'); };
    change('Echoing Depths', 1);
    change('Echo Cave', 1);
  }));
test('Resuming with Duality preserves spent dice actions and a quieted Providence', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(12); // Echoing Depths, Providence and Weaver.
    const faces = [4, 3, 6];
    die = () => faces.shift();
    change('Echoing Depths', 1);
    const previous = JSON.stringify({ ...s, revealed: [Sky.Providence, Sky.Duality] });
    s = decodeSave(previous);
    assert.deepEqual(s.dice, [1, 4]);
    assert.deepEqual(s.rollNotes, ['Echoing Depths · Dark 5 → 4']);
    assert.ok(!has('Echoing Depths', 1));
    change('Providence', 0);
    change(Guide.Weaver, 1);
    s = decodeSave(JSON.stringify(s));
    assert.deepEqual(s.dice, [3, 6]);
    assert.deepEqual(s.revealed, [Sky.Duality]);
    assert.deepEqual(diceActions(), []);
    begin();
    roll([1, 5]);
    assert.ok(has('Echoing Depths', 1) && has(Guide.Weaver, 0) && has(Guide.Weaver, 1));
    assert.ok(!has('Providence', 0));
  }));
test('Schema 3 Duality offers resume at the dice while current offers survive a reload', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(6);
    s.p[2].h.push(s.slot[2]);
    delete s.slot[2];
    delete s.seen[2];
    resetSpread(Sky.Radiance);
    roll([5, 2]);
    move(2, false, 2);
    assert.equal(s.phase, 'offer');
    assert.equal(decodeSave(JSON.stringify({ ...s, schema: 3 })).phase, 'offer');
    s.pending.effects = ['Duality'];
    resetSpread(Sky.Duality);
    s = decodeSave(JSON.stringify({ ...s, schema: 3 }));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [5, 2]);
    assert.deepEqual([s.to, s.pending, s.catchAt], [null, null, null]);
    assert.ok(has(Guide.Weaver, 0) && has(Guide.Weaver, 1));
    move(2, false, 2);
    s = decodeSave(JSON.stringify({ ...s, schema: saveSchema }));
    assert.equal(s.phase, 'offer');
    assert.equal(s.to, 2);
    assert.deepEqual(s.pending.effects, ['Duality']);
    offer(s.a, Guide.Weaver);
    assert.equal(here(), 2);
    assert.ok(active(Sky.Duality));
  }));
test('A schema 3 Crossroads rescue rechecks the original roll with the current Weeping Willow', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(4);
    arrive(me(), -1);
    begin();
    leaveGuide(Guide.Alchemist);
    assert.deepEqual(hand(), []);
    roll([4, 5]);
    move(-3);
    assert.equal(s.phase, 'catch');
    s.map[-1] = Path.WeepingWillow;
    const saved = { ...s, schema: 3, rerolled: ['The Crossroads'] };
    s = decodeSave(JSON.stringify(saved));
    assert.equal(s.phase, 'after');
    assert.deepEqual([s.to, s.pending, s.catchAt], [null, null, null]);
    assert.deepEqual(s.dice, [4, 5]);
    assert.deepEqual(s.rerolled, ['path:7']);
    assert.deepEqual(scores(), [5, 5]);
    assert.equal(result(), 'Balance');
    roll([3, 5]);
    move(-3);
    assert.equal(s.phase, 'catch');
    assert.equal(decodeSave(JSON.stringify({ ...s, schema: saveSchema })).phase, 'catch');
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
    move(-2);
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
    move(-3);
    assert.equal(decodeSave(JSON.stringify(s)).phase, 'catch');
    s.to = -4;
    s.catchAt = -3;
    s.pending = { ...s.pending, x: -4, catchAt: -3, steps: 2, w: true, effects: ['Wanderer'] };
    s = decodeSave(JSON.stringify(s));
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 5]);
    assert.deepEqual([s.to, s.catchAt, s.pending], [null, null, null]);
    assert.deepEqual(routes().map((r) => r.catchAt), [-2]);
  }));
test('Undertow counts two steps before a catch and only current Duality rescues stay open', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(20);
    assert.deepEqual(routes().map((r) => [r.x, r.steps, r.catchAt]), [[-4, 2, -3]]);
    move(-5, false, 3);
    assert.equal(s.phase, 'after');
    move(-4, false, 2);
    assert.equal(s.catchAt, -3);
    assert.equal(decodeSave(JSON.stringify({ ...s, schema: 1 })).phase, 'catch');
    s.to = -5;
    s.catchAt = -4;
    s.pending = { ...s.pending, x: -5, catchAt: -4, steps: 3, effects: ['Undertow', 'Duality'] };
    // Older journeys could use Duality to pass a safe mandatory landing.
    const oldCatch = JSON.stringify({ ...s, schema: 3 });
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
      assert.deepEqual(routes().map((r) => [r.x, r.catchAt]), watched ? [[-3, null]] : [[-4, -3]]);
      move(-5, false, 3);
      assert.equal(s.phase, 'after');
    }
    s.revealed.push(Sky.Duality);
    move(-5, false, 3);
    s = decodeSave(JSON.stringify({ ...s, schema: saveSchema }));
    assert.equal(s.phase, 'catch');
    assert.equal(s.catchAt, -4);
    catchFall();
    assert.equal(here(), -4);
  }));
test('Practice rolls offer Providence on a Light 3 and lock both Guides on double sixes', () =>
  check(() => {
    practiceAction = fn => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(25);
    assert.deepEqual(s.dice, [3, 5]);
    assert.ok(has('Providence', 0) && has('Echoing Depths', 1));
    assert.ok(canUse(Guide.Weaver) && canUse(Guide.Alchemist));
    die = () => 5;
    change('Providence', 0);
    s = decodeSave(JSON.stringify(s));
    assert.deepEqual(s.dice, [5, 5]);
    assert.ok(!active(Sky.Providence) && skyOpportunity());
    assert.deepEqual(diceActions(), []);
    preset(27);
    assert.deepEqual(s.dice, [6, 6]);
    assert.ok(hand().includes(Guide.Weaver) && hand().includes(Guide.Alchemist));
    assert.ok(skyOpportunity() && !canUse(Guide.Weaver) && !canUse(Guide.Alchemist));
    assert.deepEqual(diceActions(), []);
  }));
test('Saving before or after Oppression preserves the mandatory Light reroll exactly once', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(26);
    const restore = () => { s = decodeSave(JSON.stringify({ ...s, schema: saveSchema })); };
    restore();
    assert.equal(s.phase, 'oppression');
    assert.deepEqual(s.dice, [6, 6]);
    assert.deepEqual(s.rollNotes, []);
    assert.deepEqual(s.practiceReroll, [3]);
    for (const invalid of [{ rolled: false }, { dice: [5, 6] }, { revealed: [Sky.Duality] },
      { practiceReroll: [0, 4] }, { practiceReroll: [1, 2, 3] }])
      assert.throws(() => decodeSave(JSON.stringify({ ...s, ...invalid })));
    commands.rerollOppression();
    restore();
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [3, 6]);
    assert.deepEqual(s.rollNotes, ['Oppression · Light 6 → 3']);
    assert.ok(!('practiceReroll' in s));
    const confirmed = JSON.stringify(s);
    commands.rerollOppression();
    assert.equal(JSON.stringify(s), confirmed);
    // An older practice save supplied a second queued face for Duality.
    preset(26);
    s = decodeSave(JSON.stringify({
      ...s, revealed: [Sky.Oppression, Sky.Duality], dice: [6, 4], practiceReroll: [3, 5],
    }));
    commands.rerollOppression();
    assert.deepEqual(s.dice, [3, 4]);
    assert.ok(!('practiceReroll' in s));
  }));
test('Every practice deal has nine unique Guides and eight unique Paths for all player counts', () =>
  check(() => {
    practiceAction = (fn) => fn();
    for (let seats = 2; seats <= 4; seats++) {
      fresh(arr(seats, (i) => 'Player ' + i));
      for (let i = 0; i <= 41; i++) {
        preset(i);
        const decoded = decodeSave(JSON.stringify(s));
        assert.equal(decoded.p.length, seats);
        assert.equal(new Set(Object.values(decoded.map)).size, 8);
        if (i === 40) assert.ok(shepherdDonors().length);
        if (i === 41) {
          assert.ok(active(Sky.Harmony) && !active(Sky.Benevolence));
          assert.equal(result(), 'Dark');
        }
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

test('All 36 rolls at every status respect Path precedence, Harmony and Reversal', () =>
  check(() => {
    for (const tile of [-1, Path.MercysWell, Path.FaultLine, Path.WeepingWillow, Path.HiddenValley])
      for (const h of [[], [Guide.Seer], [Guide.Seer, Guide.Weaver]])
        for (const celestial of [-1, Sky.Reversal]) {
          stage({ tile, h, celestial });
          for (let l = 1; l <= 6; l++)
            for (let d = 1; d <= 6; d++) {
              keep([l, d]);
              const lost = !h.length || tile === Path.HiddenValley;
              const delta = l - d + (lost ? (tile === Path.WeepingWillow ? 1 : -1) : h.length - 1);
              assert.equal(skyOpportunity(), l === d && l !== 1);
              if (l !== d && delta === 0)
                assert.equal(result(), tile === Path.MercysWell ? 'Light' : tile === Path.FaultLine ? 'Dark' : 'Balance');
              s.revealed.push(Sky.Harmony);
              assert.equal(skyOpportunity(), l === d && l !== 1);
              if (l === d) {
                assert.deepEqual(scores(), [l, d]);
                assert.equal(result(), l === 1 ? 'Quiet' : 'Celestial');
                assert.deepEqual(routes(), []);
              } else if (delta === 0) {
                assert.equal(result(), tile === Path.FaultLine ? 'Dark' : tile === Path.MercysWell ? 'Light' : 'Harmony');
              } else {
                assert.equal(result(), (delta > 0) !== (celestial === Sky.Reversal) ? 'Light' : 'Dark');
              }
              s.revealed.pop();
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

test('Returning across a Light gap gains no extra steps from Duality', () =>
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
    assert.ok(s.seen[3] && !s.seen[2] && !s.seen[4] && !slot(2));
    assert.ok(slot(3));
    begin();
    roll([4, 1]);
    const open = () => routes().filter(r => !r.block).map(r => r.x);
    assert.deepEqual(open(), [1]);
    assert.equal(stayReason(), 'Blocked');
    resetSpread(Sky.Duality);
    assert.deepEqual(open(), [1]);
    assert.equal(routes().find(r => r.x === 1).travel, 'Return');
    roll([6, 1]);
    assert.deepEqual(open(), [1]);
    assert.deepEqual(routes().find(r => r.x === 1).effects, ['Light 6']);
    roll([2, 4]);
    assert.deepEqual(open(), [1]);
    // Duality reaches Light I directly, without an extra step for the gap.
    assert.deepEqual(routes().map(r => [r.steps, r.fall]), [[2, false]]);
    move(1, false, 2);
    assert.equal(here(), 1);
    assert.equal(s.landingFall, 'Fall');
  }));

test('A long jump reveals only the landing, leaving skipped Paths and Guides hidden', () =>
  check(() => {
    fresh(['A', 'B', 'C', 'D'], '9/9');
    resetSpread(Sky.Duality);
    begin();
    const start = Number(Object.keys(s.slot).find(x => s.slot[x] === Guide.Wanderer));
    delete s.slot[start];
    me().h = [Guide.Wanderer];
    roll([6, 1]);
    move(-3, true, 3);
    assert.equal(here(), -3);
    for (let x = -9; x <= 9; x++) {
      assert.equal(!!s.seen[x], [-9, -3, 0, 9].includes(x));
      assert.equal(!!s.known[x], x === -3 && slot(x));
    }
    assert.equal(s.landingFall, null);
  }));

test('In Departure, retracing from Origin stops at Dark III until someone lands on Dark IV', () =>
  check(() => {
    stage({ h: [Guide.Architect] });
    s.map[-2] = Path.EchoCave; // The empty landing must allow the extra step to III.
    s.seen[-1] = s.seen[-2] = true;
    s.slot[-3] = Guide.Seer;
    roll([1, 6]);
    move(-3, false, 2);
    discover(-1);
    assert.ok(s.seen[-3] && !s.seen[-4] && s.seen[-5]);
    assert.ok(!swaps().some(pair => pair.includes(-4)));
    nextTurn();
    assert.equal(here(), 0);
    roll([4, 1]);
    const down = () => routes().filter(r => r.d < 0).map(r => r.x);
    assert.deepEqual(down(), [-1, -2, -3]);
    move(-5, false, 5);
    assert.equal(here(), 0);
    move(-3, false, 3);
    discover(-1);
    begin();
    roll([4, 1]);
    move(-4);
    assert.ok(s.seen[-4]);
    nextTurn();
    assert.equal(here(), 0);
    roll([4, 1]);
    assert.deepEqual(down(), [-1, -2, -3, -4, -5]);
    move(-5, false, 5);
    assert.equal(here(), -5);
  }));

test('The Temple stays hidden until the first offering and then opens for other travelers on a Light win', () =>
  check(() => {
    stage();
    s.map[1] = Path.Observatory;
    s.map[2] = Path.TempleOfReturn;
    s.slot[1] = Guide.Architect;
    roll([4, 1]);
    move(1);
    assert.ok(s.seen[1] && !s.seen[2]);
    begin();
    roll([4, 1]);
    move(2);
    assert.equal(s.phase, 'offer');
    assert.ok(!s.seen[2]);
    offer(0, Guide.Weaver);
    assert.ok(s.seen[2] && !s.seen[3]);
    assert.equal(beaconDestination(), null);
    assert.equal(s.p[1].x, 0);
    nextTurn();
    roll([4, 1]);
    assert.ok(routes().some(r => r.x === 2 && r.travel === pathName(Path.TempleOfReturn)));
    commands.move(2);
    assert.equal(here(), 2);
    assert.equal(s.slot[2], Guide.Weaver);
  }));

test('Retracing follows revealed locations toward Dark, stops at gaps and never triggers a forced fall', () =>
  check(() => {
    stage({ x: 2, tile: Path.Observatory, h: [Guide.Wanderer] });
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
    s.map[4] = Path.Observatory;
    s.slot[3] = Guide.Seer;
    roll([5, 2]);
    const destinations = () => routes().filter(r => r.d === 1 && !r.block).map(r => r.x);
    assert.deepEqual(destinations(), [1]);
    s.seen[3] = s.seen[4] = true;
    assert.deepEqual(destinations(), [1, 3]);
    swap(3, 4);
    assert.equal(s.slot[3], Guide.Seer);
    assert.deepEqual(destinations(), [1]);
    s.slot[4] = Guide.Weaver;
    assert.deepEqual(destinations(), [1, 4]);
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

test('A Waystone shortcut across a gap requires a Light win even with Harmony and Benevolence', () =>
  check(() => {
    stage({ tile: Path.Observatory, h: [], celestial: Sky.Benevolence });
    s.map[4] = Path.TempleOfReturn;
    s.seen[1] = s.seen[4] = true;
    s.slot = {1: Guide.Seer, 4: Guide.Alchemist};
    roll([4, 3]);
    assert.equal(result(), 'Balance');
    assert.deepEqual(routes(), []);
    s.revealed.push(Sky.Harmony);
    assert.equal(result(), 'Harmony');
    assert.ok(!routes().some(r => r.travel));
    commands.move(4);
    assert.equal(here(), 1);
    roll([5, 3]);
    assert.equal(result(), 'Light');
    assert.ok(routes().some(r => r.x === 4 && r.travel === pathName(Path.TempleOfReturn)));
    assert.equal(here(), 1);
    commands.move(4);
    assert.equal(here(), 4);
    assert.ok(!s.seen[2] && !s.seen[3]);
    begin();
    assert.equal(path(), Path.TempleOfReturn);
    assert.equal(beaconDestination(), null);
  }));

test('The Temple cannot bypass a fall and does not spend the Wanderer when both reach it', () =>
  check(() => {
    stage({ h: [Guide.Wanderer] });
    s.map[2] = Path.TempleOfReturn;
    s.seen[2] = true;
    s.slot[2] = Guide.Seer;
    roll([2, 5]);
    assert.ok(!routes().some(r => r.x === 2));
    commands.move(2);
    assert.equal(here(), 0);
    begin();
    roll([5, 2]);
    const options = routes().filter(r => r.x === 2);
    assert.equal(options.length, 1);
    assert.equal(options[0].travel, pathName(Path.TempleOfReturn));
    commands.move(2);
    assert.equal(here(), 2);
    assert.ok(!usedGuide(Guide.Wanderer));
  }));

test('The Fool watching the Waystone counts as a Guide and takes effect on arrival', () =>
  check(() => {
    stage({ celestial: Sky.Transcendence });
    s.map[4] = Path.TempleOfReturn;
    s.seen[4] = true;
    s.slot[4] = Guide.Fool;
    roll([5, 2]);
    assert.ok(!protectedByFool());
    assert.ok(routes().some(r => r.x === 4 && r.travel === pathName(Path.TempleOfReturn)));
    commands.move(4);
    assert.equal(here(), 4);
    assert.ok(protectedByFool());
  }));

test('A Fool watching the starting Path under Transcendence prevents the Temple shortcut', () =>
  check(() => {
    stage({ tile: Path.Observatory });
    s.map[4] = Path.TempleOfReturn;
    s.seen[1] = s.seen[4] = true;
    s.slot = {1: Guide.Fool, 4: Guide.Alchemist};
    roll([5, 2]);
    assert.ok(routes().some(r => r.x === 4));
    s.revealed.push(Sky.Transcendence);
    assert.equal(result(), 'Light');
    assert.ok(!routes().some(r => r.x === 4));
    commands.move(4);
    assert.equal(here(), 1);
  }));

test('Falls check only the required Dark landing, even across gaps and with Undertow', () =>
  check(() => {
    for (const sky of [-1, Sky.Undertow]) {
      for (const dark of [5, 6]) {
        const steps = 1 + Number(dark === 6) + Number(sky === Sky.Undertow);
        for (let mask = 0; mask < 16; mask++) {
          stage({celestial: sky});
          s.p[1].h = [Guide.Guardian];
          [Guide.Seer, Guide.Alchemist, Guide.Shepherd, Guide.Martyr].forEach((guide, i) => {
            if (mask & (1 << i)) s.slot[-1 - i] = guide;
          });
          roll([2, dark]);
          const empty = !slot(-steps);
          assert.deepEqual(routes().map(r => [r.steps, r.x, r.catchAt]),
            [[steps, -steps - Number(empty), empty ? -steps : null]]);
        }
      }
    }
  }));
test('An empty Dark landing adds just one step even after every Guide has left Darkness', () =>
  check(() => {
    for (const journey of journeys) {
      fresh(['A', 'B', 'C', 'D'], journey);
      resetSpread();
      // Lost at Dark I with no helpful Path effect, every Dark landing empty.
      s.slot = {};
      for (let n = 1; n <= lightLimit(); n++) s.slot[n] = n - 1;
      for (const p of s.p) p.h = [];
      if (lightLimit() === 5) {
        s.p[1].h = [5, 6];
        s.p[2].h = [7, 8];
      }
      s.map[-1] = Path.EchoCave;
      // The first fall reveals III, the second checks it as its required landing.
      s.map[-3] = Path.MercysWell;
      for (const [faces, required] of [[[1, 5], 1], [[1, 6], 2]]) {
        arrive(me(), -1);
        begin();
        roll(faces);
        const landing = -1 - required - 1;
        assert.deepEqual(routes().map(r => [r.x, r.steps, r.fall]), [[landing, required, true]]);
        commands.move(-darkLimit());
        assert.equal(s.phase, 'after');
        commands.move(landing);
        assert.equal(here(), landing);
        assert.equal(s.phase, 'done');
        assert.ok(s.seen[landing]);
        assert.ok(!s.seen[-2]);
      }
      arrive(me(), 1 - darkLimit());
      begin();
      roll([1, 6]);
      assert.deepEqual(routes().map(r => [r.x, r.fall]), [[-darkLimit(), false]]);
    }
  }));

test('An older Willow Hard Fall under Reversal returns to Balance before the Guardian acts', () =>
  check(() => {
    practiceAction = fn => fn();
    fresh(['A', 'B', 'C', 'D']);
    preset(55);
    s.slot[-1] = s.slot[-3];
    delete s.slot[-3];
    const prior = { ...s, schema: saveSchema, phase: 'catch', catchAt: -3, to: -4,
      pending: { x: -4, steps: 2, fall: true, catchAt: -3 } };
    preset(15);
    const current = s;
    const restored = decodeSave(JSON.stringify(prior));
    assert.equal(s, current);
    s = restored;
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [5, 6]);
    assert.deepEqual([s.pending, s.to, s.catchAt], [null, null, null]);
    assert.equal(guardianOwner(), 1);
    assert.equal(result(), 'Balance');
  }));

test('Restoring an old catch checks whether Sparrow’s Rest can catch on the saved board', () =>
  check(() => {
    practiceAction = fn => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(4);
    move(-2);
    assert.equal(s.phase, 'catch');
    s.map[-1] = Path.Ledge;
    s.seen[-1] = true;
    const prior = JSON.stringify({ ...s, schema: saveSchema });
    const restore = adjust => {
      const game = JSON.parse(prior);
      adjust?.(game);
      const current = s;
      const restored = decodeSave(JSON.stringify(game));
      assert.equal(s, current);
      return restored;
    };
    // A different journey is still open while decoding this one.
    preset(4);
    assert.equal(restore(game => delete game.seen[-1]).phase, 'catch');
    assert.equal(restore(game => game.revealed.push(Sky.Eclipse)).phase, 'catch');
    assert.equal(restore(game => {
      [game.p[0].h[0], game.slot[1]] = [game.slot[1], game.p[0].h[0]];
    }).phase, 'catch');
    s = restore();
    assert.equal(s.phase, 'after');
    assert.deepEqual(s.dice, [2, 5]);
    assert.deepEqual([s.pending, s.to, s.catchAt], [null, null, null]);
    assert.deepEqual(routes().map(r => [r.x, r.catchAt]), [[-1, null]]);
    commands.move(-1);
    assert.equal(here(), -1);
    assert.equal(guardianOwner(), 1);
    assert.equal(slot(-1), false);
  }));

test('A saved Guardian decision from the old chain returns to the roll without spending the Guardian', () =>
  check(() => {
    practiceAction = (fn) => fn();
    fresh(['One', 'Two', 'Three', 'Four']);
    preset(4);
    commands.move(-2);
    assert.equal(s.phase, 'catch');
    const saved = decodeSave(JSON.stringify({ ...s, schema: saveSchema }));
    assert.equal(saved.phase, 'catch');
    s.to = s.pending.x = -3;
    s = decodeSave(JSON.stringify({ ...s, schema: saveSchema, beaconUsed: true }));
    assert.equal(s.phase, 'after');
    assert.ok(!('beaconUsed' in s));
    assert.deepEqual(s.dice, saved.dice);
    assert.deepEqual(s.p, saved.p);
    assert.deepEqual([s.pending, s.to, s.catchAt], [null, null, null]);
    assert.deepEqual(routes().map(r => [r.x, r.catchAt]), [[-2, -1]]);
  }));

test('Visits belong to each traveler and only a committed offering reaches the Summit', () =>
  check(() => {
    stage({ x: 4, tile: Path.TempleOfReturn, h: [Guide.Seer] });
    for (let i = 1; i <= 4; i++) s.slot[i] = i;
    roll([5, 2]);
    commands.move(5);
    assert.equal(s.phase, 'offer');
    assert.equal(me().memory.summit, 0);
    commands.cancelMove();
    assert.equal(me().memory.summit, 0);
    commands.move(5);
    commands.offer(0, Guide.Seer);
    assert.equal(me().memory.summit, 1);
    assert.equal(s.p[1].memory.summit, 0);
    begin();
    roll([1, 5]);
    commands.resolveTest();
    assert.equal(here(), 4);
    begin();
    roll([5, 1]);
    commands.move(5);
    assert.equal(me().memory.summit, 2);
    assert.equal(me().memory.excursion, 1);
  }));

test('Only a return to Origin clears the last midpoint reached in any journey length', () =>
  check(() => {
    for (const journey of journeys) {
      fresh(['A','B','C','D'], journey);
      for (const side of [-1, 1]) {
        const mid = side * Math.ceil((side < 0 ? darkLimit() : lightLimit()) / 2);
        arrive(me(), mid - side);
        assert.equal(me().memory.excursion, 0);
        arrive(me(), mid);
        arrive(me(), side);
        assert.equal(me().memory.excursion, side);
        assert.equal(s.p[1].memory.excursion, 0);
        arrive(me(), 0);
        assert.equal(me().memory.excursion, 0);
      }
    }
  }));

test('A full Precipice is remembered once across escapes, saved turns and later returns', () =>
  check(() => {
    fresh(['A','B','C','D']);
    for (const p of s.p) {
      assert.equal(s.story.four, false);
      arrive(p, -5);
      assert.equal(p.memory.precipice, 1);
    }
    assert.equal(s.story.four, true);
    begin();
    for (const count of [1, 2]) {
      roll([5, 1]);
      commands.resolveTest();
      assert.equal(here(), -4);
      assert.equal(s.story.escapes, count);
      assert.equal(s.story.lastEscape, s.turn);
      commands.nextTurn();
      s = decodeSave(JSON.stringify(s));
      assert.equal(s.story.four, true);
    }
    // A turn without an escape breaks the sequence.
    roll([1, 1]);
    commands.settleTie();
    commands.nextTurn();
    roll([5, 1]);
    commands.resolveTest();
    assert.equal(s.story.escapes, 1);
    arrive(me(), -5);
    assert.equal(me().memory.precipice, 2);
    assert.equal(s.story.four, true);
    // Restoring a save from before tracking began should infer only known visits.
    delete s.story;
    for (const p of s.p) delete p.memory;
    s = decodeSave(JSON.stringify(s));
    assert.equal(s.story.four, false);
    assert.equal(me().memory.precipice, 1);
    assert.equal(s.p[0].memory.precipice, 0);
    assert.equal(s.p[0].memory.excursion, -1);
  }));

test('Stargazing reaches silence on the third stay and resets when the Architect moves the Point', () =>
  check(() => {
    stage({ tile: Path.Observatory, h: [Guide.Architect] });
    s.map[2] = Path.TempleOfReturn;
    s.seen[1] = s.seen[2] = true;
    for (const count of [1, 2, 3, 3]) {
      begin();
      roll([4, 1]);
      commands.stay();
      assert.equal(me().memory.stargaze, count);
    }
    begin();
    commands.swap(1, 2);
    assert.equal(me().memory.stargaze, 0);
    assert.equal(s.story.architect, 1);
    commands.swap(1, 2);
    assert.equal(s.story.architect, 1);
    begin();
    commands.swap(1, 2);
    assert.equal(s.story.architect, 2);
    roll([4, 1]);
    commands.stay();
    assert.equal(me().memory.stargaze, 1);
  }));

test('A Light win lets a traveler stay at the Beacon or Stargazer’s Point', () =>
  check(() => {
    for (const tile of [Path.BeaconHill, Path.Observatory]) {
      stage({tile, h: [Guide.Wanderer], celestial: Sky.Benevolence});
      const x = here();
      s.p[1].x = -5;
      for (const faces of [null, [1, 5], [2, 6], [3, 3], [1, 1]]) {
        begin();
        if (faces) roll(faces);
        assert.equal(stayReason(), '');
        const before = JSON.stringify(s);
        commands.stay();
        assert.equal(JSON.stringify(s), before);
      }
      roll([6, 1]);
      assert.ok(routes().length > 1);
      if (tile === Path.Observatory) {
        // The staged card can duplicate a randomly dealt neighbor. Make
        // the landing a different Path so moving actually ends this watch.
        s.map[x + 1] = Path.TempleOfReturn;
        assert.ok(observing());
        assert.equal(stayReason(), 'Stargaze');
        commands.stay();
        assert.equal(s.phase, 'done');
        assert.equal(me().memory.stargaze, 1);
        assert.ok(!s.keptWatch);
        assert.ok(!usedGuide(Guide.Wanderer));
        begin();
        roll([6, 1]);
        commands.move(x + 1);
        commands.offer(0, Guide.Wanderer);
        assert.equal(here(), x + 1);
        assert.equal(me().memory.stargaze, 0);
        assert.ok(!observing());
        continue;
      }
      assert.equal(stayReason(), 'Keep watch');
      commands.stay();
      assert.equal(s.phase, 'done');
      assert.equal(here(), x);
      assert.equal(s.p[1].x, -5);
      assert.ok(s.keptWatch);
      assert.equal(me().memory.beacon, 1);
      assert.match(s.done, /keeps the Beacon lit/);
      assert.ok(!usedGuide(Guide.Wanderer));
      const settled = JSON.stringify(s);
      commands.stay();
      commands.move(0);
      assert.equal(JSON.stringify(s), settled);
      commands.nextTurn();
      assert.equal(s.a, 1);
      assert.ok(!s.keptWatch && s.test);
    }
  }));

test('Keep watch follows live Paths, final totals, Eclipse and the Fool, never a standing Guide', () =>
  check(() => {
    for (const tile of [Path.BeaconHill, Path.Observatory]) {
      const keep = tile === Path.BeaconHill ? 'Keep watch' : 'Stargaze';
      stage({tile, h: [], celestial: Sky.Transcendence});
      const x = here();
      s.slot[x] = Guide.Seer;
      roll([4, 3]);
      assert.equal(result(), 'Balance');
      assert.equal(stayReason(), '');
      s.revealed.push(Sky.Harmony);
      assert.equal(stayReason(), keep);
      s.revealed.push(Sky.Eclipse);
      assert.equal(stayReason(), tile === Path.BeaconHill ? 'Harmony' : 'Stargaze');
      resetSpread(Sky.Transcendence);
      roll([5, 1]);
      assert.equal(stayReason(), keep);
      assert.ok(canWatch(s.a));
      s.slot[x] = Guide.Fool;
      assert.ok(!canWatch(s.a));
      assert.ok(!canKeepWatch());
      assert.notEqual(stayReason(), keep);
      resetSpread();
      me().h = [Guide.Fool];
      assert.ok(!canWatch(s.a));
      assert.ok(!canKeepWatch());
      assert.notEqual(stayReason(), keep);
      stage({tile, h:[Guide.Architect]});
      const other = x * 2;
      s.seen[x] = s.seen[other] = true;
      s.map[other] = x < 0 ? Path.EchoCave : Path.TempleOfReturn;
      roll([5, 1]);
      assert.ok(canWatch(s.a));
      assert.equal(stayReason(), keep);
      commands.swap(Math.min(x, other), Math.max(x, other));
      assert.ok(!canKeepWatch() && !canWatch(s.a));
      begin();
      roll([5, 1]);
      commands.swap(Math.min(x, other), Math.max(x, other));
      assert.ok(canWatch(s.a));
      assert.equal(stayReason(), keep);
    }
    for (let tile = 0; tile < paths.length; tile++) {
      stage({tile});
      roll([5, 1]);
      assert.equal(canKeepWatch(), tile === Path.BeaconHill);
    }
  }));

test('Only another traveler on the Beacon can light an optional shortcut from deeper Darkness', () =>
  check(() => {
    stage({x: -4, tile: Path.EchoCave, h: [Guide.Wanderer]});
    s.map[-1] = Path.BeaconHill;
    s.seen[-1] = true;
    s.slot[-1] = Guide.Seer;
    const hill = () => routes().filter(r => r.travel === 'The Beacon');
    roll([5, 2]);
    assert.deepEqual(hill(), []); // A Guide alone never lights the Beacon.
    arrive(s.p[1], -1);
    s.p[1].h = [Guide.Fool];
    assert.deepEqual(hill(), []);
    arrive(s.p[2], -1);
    assert.deepEqual(hill().map(r => [r.x, r.steps, r.w]), [[-1, 3, false]]);
    assert.ok(routes().some(r => r.x === -3));
    assert.ok(!routes().some(r => r.x === 0));
    for (const x of [-1, 0, 1]) {
      me().x = x;
      begin();
      roll([5, 2]);
      assert.deepEqual(hill(), []);
    }
    arrive(me(), -3);
    begin();
    roll([5, 2]);
    assert.deepEqual(routes().filter(r => r.x === -1).map(r => r.w), [false]);
    commands.move(-1);
    assert.equal(here(), -1);
    assert.equal(s.phase, 'discover');
    assert.ok(!usedGuide(Guide.Wanderer));
    assert.ok(!s.seen[-2]);
    assert.equal(s.slot[-1], Guide.Seer);
  }));

test('A keeper never bypasses the Abyss Roll. Only Light offers the occupied beacon alongside retreat', () =>
  check(() => {
    for (const journey of journeys) {
      fresh(['A', 'B', 'C', 'D'], journey);
      const edge = -darkLimit();
      s.map[-1] = Path.BeaconHill;
      arrive(s.p[1], -1);
      s.p[1].h = [];
      me().h = [Guide.Wanderer];
      arrive(me(), edge);
      begin();
      resetSpread(Sky.Radiance);
      for (const faces of [null, [3, 3], [1, 1], [1, 5]]) {
        if (faces) roll(faces);
        assert.deepEqual(routes(), []);
        commands.move(-1);
        assert.equal(here(), edge);
      }
      roll([6, 1]);
      assert.deepEqual(routes().map(r => [r.x, r.steps, r.travel]), [[-1, -edge-1, 'The Beacon']]);
      assert.ok(!canUse(Guide.Wanderer));
      commands.resolveTest();
      assert.equal(here(), edge+1);
      assert.equal(s.phase, 'done');
      arrive(me(), edge);
      begin();
      roll([5, 2]);
      commands.move(-1);
      assert.equal(here(), -1);
      assert.ok(!s.test && !usedGuide(Guide.Wanderer));
      assert.equal(s.phase, 'discover');
      arrive(me(), edge);
      s.map[-1] = Path.EchoCave;
      s.map[edge+1] = Path.BeaconHill;
      arrive(s.p[1], edge+1);
      begin();
      roll([5, 2]);
      assert.deepEqual(routes(), []);
      commands.resolveTest();
      assert.equal(here(), edge+1);
    }
  }));

test('A Beacon shortcut rechecks Eclipse, the moving traveler’s Fool and Architect swaps', () =>
  check(() => {
    stage({x:-4, tile:Path.EchoCave, h:[Guide.Architect]});
    s.map[-1] = Path.BeaconHill;
    s.map[-2] = Path.Rampart;
    s.seen[-2] = true;
    arrive(s.p[1], -1);
    const open = () => routes().some(r => r.travel === 'The Beacon');
    for (const sky of Object.values(Sky)) {
      resetSpread(sky);
      roll(sky === Sky.Reversal ? [2, 5] : [5, 2]);
      assert.equal(open(), sky !== Sky.Eclipse);
    }
    resetSpread(Sky.Transcendence);
    for (const guide of Object.values(Guide)) {
      s.slot[-4] = guide;
      assert.equal(open(), guide !== Guide.Fool);
    }
    me().h = [Guide.Fool];
    assert.ok(!open());
    resetSpread();
    me().h = [Guide.Architect];
    assert.ok(open());
    commands.swap(-2, -1);
    assert.ok(!open());
    commands.move(-1);
    assert.equal(here(), -4);
    arrive(s.p[2], -2);
    assert.ok(open());
    commands.move(-2);
    assert.equal(here(), -2);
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

test('A helper’s Monastery blocks invocation, without silencing passive catches or ordinary sharing', () =>
  check(() => {
    stage({ h: [Guide.Shepherd], x: 0 });
    s.map[1] = Path.TempleOfSilence;
    s.slot[1] = Guide.Fool;
    arrive(s.p[1], 1);
    s.p[1].h = [Guide.Martyr, Guide.Guardian];
    assert.equal(guardianOwner(), -1);
    assert.equal(eligibleMartyr(), -1);
    assert.ok(shepherdDonors().includes(1));
    requestGuide(1, Guide.Martyr);
    assert.deepEqual(hand(), [Guide.Shepherd, Guide.Martyr]);
    assert.equal(guardianOwner(), -1);
    s.revealed.push(Sky.Transcendence);
    assert.equal(guardianOwner(), 1);
    s.revealed.length = 0;
    s.map[-1] = Path.EchoCave;
    arrive(s.p[1], -1);
    assert.equal(guardianOwner(), 1);
    roll([2, 5]);
    move(-1);
    assert.equal(s.caughtBy, 1);
    assert.deepEqual(s.p[1].h, [Guide.Guardian]);
  }));
