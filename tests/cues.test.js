const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { createMatch } = require('../match');

const { Guide, Path, Sky, castCue, journeyCues, turnCues, scoreFor, initial } = vm.runInNewContext(
  ['cards.js', 'engine.js', 'cues.js'].map(file =>
    readFileSync(join(__dirname, '../public', file), 'utf8')).join('\n') + `
  ({ Guide, Path, Sky, castCue, journeyCues, turnCues, scoreFor, initial(names, x) {
    fresh(names);
    arrive(me(), x);
    begin();
    return s;
  } })`,
);

test('All travelers influence the score, using the midpoint of each side independently', () => {
  for (const [journey, dark, light] of [['5/5', 5, 5], ['5/9', 5, 9], ['9/9', 9, 9]]) {
    const low = -Math.ceil(dark / 2), high = Math.ceil(light / 2);
    const theme = (x, y, a = 0, phase = 'before') =>
      scoreFor({ journey, p: [0, x, y, 0].map(x => ({x})), a, phase });
    assert.equal(theme(0, 0), 'journey');
    assert.equal(theme(low + 1, high - 1), 'journey');
    assert.equal(theme(low + 1, high), 'light');
    assert.equal(theme(low, high - 1), 'dark');
    assert.equal(theme(-dark, high - 1), 'precipice');
    assert.equal(theme(low, high), 'balance');
    assert.equal(theme(low, light - 1, 2), 'balance');
    assert.equal(theme(low, light), 'tension');
    assert.equal(theme(-dark, high), 'undertone');
    assert.equal(theme(-dark, light - 1, 2), 'undertone');
    assert.equal(theme(-dark, light, 2), 'thresholds');
    assert.equal(theme(-dark + 1, light), 'tension');
    assert.equal(theme(-dark + 1, light - 1), 'balance');
    assert.equal(theme(low + 1, light), 'summit');
    assert.equal(theme(-dark, light, 2, 'end'), 'enlightenment');
    assert.equal(theme(-dark, light, 1, 'end'), 'abyss');
  }
});

test('A retreat only changes the score if the last traveler leaves that threshold', () => {
  const game = { journey: '5/9', phase: 'before', p: [-5, 9, 9, -5].map(x => ({x})), a: 0 };
  for (const [i, x, expected] of [
    [0, -4, 'thresholds'], [1, 8, 'thresholds'], [2, 8, 'undertone'],
    [3, -4, 'balance'], [1, 9, 'tension'], [0, 0, 'tension'], [3, 0, 'summit'],
  ]) {
    game.a = i;
    game.p[i].x = x;
    assert.equal(scoreFor(game), expected);
  }
});

test('Departure turns 35–43 keep the danger audible until the final roll', () => {
  const game = { journey: '5/5', phase: 'done', p: [1, -4, 4, 1].map(x => ({x})), a: 1 };
  assert.equal(scoreFor(game), 'balance');
  for (const [turn, x] of [[36, 0], [37, 0], [38, -4], [39, 5], [40, 0], [41, 0], [42, -4], [43, 5]]) {
    game.a = (turn - 1) % 4;
    game.p[game.a].x = x;
    if (turn === 43) game.phase = 'end';
    assert.equal(scoreFor(game), turn < 39 ? 'balance' : turn === 43 ? 'enlightenment' : 'tension');
  }
});

test('Only the first traveler hears a fresh start. Restoring a roll is silent', () => {
  const match = createMatch(['Ari', 'Sol', 'Kai', 'Luz']);
  const fresh = match.view().game;
  assert.deepEqual([...turnCues(null, fresh, [0, 2])], ['turnStart']);
  assert.deepEqual([...turnCues(null, fresh, [1, 3])], []);
  assert.deepEqual([...turnCues(null, fresh, null)], []);
  assert.deepEqual([...turnCues(null, fresh, [0, 1, 2, 3])], []);
  assert.deepEqual([...turnCues(null, { ...fresh, localPlayers: ['Ari', 'Kai'] })], ['turnStart']);
  match.act([0], { name: 'reveal', args: [0] });
  const ready = match.view().game;
  assert.deepEqual([...turnCues(fresh, ready, [0])], []);
  assert.deepEqual([...turnCues(null, ready, [0])], []);
  assert.deepEqual([...turnCues(null, { ...fresh, rolled: true }, [0])], []);
});

test('Ending, starting and watching a turn pass are distinct, including a shared device', () => {
  const names = ['Ari', 'Sol', 'Kai', 'Luz'];
  const game = initial(names, 0);
  Object.assign(game, { a: 3, turn: 4, phase: 'done' });
  const match = createMatch(names, game);
  const before = match.view().game;
  match.act([3], { name: 'nextTurn', args: [] });
  const after = match.view().game;
  assert.deepEqual([...turnCues(before, after, [1, 3])], ['turnEnd']);
  assert.deepEqual([...turnCues(before, after, [0, 2])], ['turnStart']);
  assert.deepEqual([...turnCues(before, after, [2])], ['turnPass']);
  assert.deepEqual([...turnCues(before, after, [0, 3])], ['turnEnd', 'turnStart']);
  assert.deepEqual([...turnCues(before, { ...after, localPlayers: names })], ['turnEnd', 'turnStart']);
  assert.deepEqual([...turnCues(before, after, [0, 1, 2, 3])], ['turnPass']);
  assert.deepEqual([...turnCues(before, { ...after, localPlayers: ['Ari'] })], ['turnPass']);
  assert.deepEqual([...turnCues(before, after)], ['turnPass']);
  assert.deepEqual([...turnCues(after, after, [0])], []);
  assert.deepEqual([...turnCues(null, after, [0])], []);
  assert.deepEqual([...turnCues(after, before, null)], []);
  const skip = { ...after, turn: 29 };
  assert.deepEqual([...turnCues(before, skip, [0])], []);
  assert.deepEqual([...turnCues(before, skip, null)], ['turnPass']);
});

test('Ending a discovery leaves the Guide in place and hands off the turn in one update', () => {
  const names = ['Ari', 'Sol', 'Kai', 'Luz'];
  const game = initial(names, 0);
  Object.assign(game, { phase: 'after', rolled: true, dice: [4, 1] });
  const match = createMatch(names, game);
  const separate = createMatch(names, game);
  for (const room of [match, separate]) room.act([0], { name: 'move', args: [-1] });
  const before = match.view();
  assert.equal(before.game.phase, 'discover');
  const watcher = before.game.slot[-1];
  assert.ok(watcher >= 0);
  const end = { name: 'endDiscovery', args: [] };
  assert.throws(() => match.act([1], end), /Another traveler must act/);
  assert.deepEqual(match.view(), before);
  separate.act([0], { name: 'discover', args: [-1] });
  separate.act([0], { name: 'nextTurn', args: [] });
  match.act([0], end);
  const after = match.view();
  assert.deepEqual(after, separate.view());
  assert.equal(after.game.slot[-1], watcher);
  assert.equal(after.decision, 1);
  assert.deepEqual([...journeyCues(before.game, after.game, after.castIndex)], []);
  for (const [seat, cue] of [[0, 'turnEnd'], [1, 'turnStart'], [2, 'turnPass']])
    assert.deepEqual([...turnCues(before.game, after.game, [seat])], [cue]);
  assert.throws(() => match.act([1], end), /no longer available/);
  assert.deepEqual(match.view(), after);
});

// Use real, redacted room updates. Give each traveler their own controller
// so offers and replies arrive in separate revisions.
function table({ x = 0, tile, hand = [Guide.Seer], ally = [], dice, sky = [], slot = {}, setup } = {}) {
  const names = ['Ari', 'Sol', 'Kai', 'Luz'];
  const game = initial(names, x);
  game.p.forEach(p => { p.h = []; });
  game.p[0].h = hand;
  game.p[1].h = ally;
  game.map = { '-1': Path.EchoCave, 1: Path.GlassRidge, 2: Path.FaultLine };
  if (tile != null) game.map[x] = tile;
  game.slot = slot;
  game.spread = Object.values(Sky);
  game.revealed = sky;
  game.sky = sky.at(-1) ?? -1;
  if (dice) Object.assign(game, { phase: 'after', rolled: true, dice });
  setup?.(game);
  const match = createMatch(names, game);
  let current = match.view();
  return (expected, name, ...args) => {
    const before = current;
    match.act([before.decision], { name, args });
    current = match.view();
    assert.deepEqual([...journeyCues(before.game, current.game, current.castIndex)], expected, name);
    // Only the caster hears the dice early. All other actions wait for
    // confirmation before playing their game-specific sound.
    assert.equal(castCue(name, args, current.castIndex),
      current.castIndex === null ? null : expected[0], name);
    if (name !== 'nextTurn')
      assert.deepEqual([...turnCues(before.game, current.game, [0])], [], name);
  };
}

test('The opening roll, rerolls, and flips sound different, even on repeated faces', () => {
  const step = table();
  step(['roll'], 'roll');
  table({dice:[2,3]})(['reroll'], 'change', Guide.Seer, 2);
  const flip = table({ hand: [Guide.Alchemist], dice: [1, 2], sky: [Sky.Duality] });
  flip(['flip'], 'change', Guide.Alchemist, 1);
  const forced = table({ dice: [6, 6], sky: [Sky.Oppression], setup(game) {
    game.phase = 'oppression';
    game.practiceReroll = [6];
  } });
  forced(['reroll'], 'rerollOppression');
  table({ x: -1, dice: [1, 3] })(['reroll'], 'change', 'Echoing Depths', 1);
  table({ dice: [1, 2], sky: [Sky.Providence] })(['reroll'], 'change', 'Providence', 0);
});

test('Stargazer’s Point sounds only when a choice is committed, and Communion differs from Quiet Skies', () => {
  const step = table({ x: 1, tile: Path.Observatory, dice: [2, 2] });
  step([], 'reveal', Sky.Radiance);
  step([], 'reveal', Sky.Harmony);
  step(['awaken'], 'reveal', Sky.Radiance);
  step([], 'nextTurn');
  const communion = table({ dice: [3, 3], sky: [Sky.Communion, Sky.Undertow] });
  assert.throws(() => communion([], 'quiet', Sky.Communion), /no longer available/);
  communion(['quiet'], 'quiet', Sky.Undertow);
  for (const sky of [[], [Sky.Radiance], [Sky.Undertow, Sky.Duality]])
    table({ dice: [1, 1], sky })(['clear'], 'settleTie');
});

test('Only a committed Light landing sounds, with a distinct cue when another traveler offers the Martyr', () => {
  const step = table({ dice: [4, 1], ally: [Guide.Martyr] });
  step([], 'move', 1);
  step([], 'offer', 1, Guide.Martyr);
  step([], 'respond', false);
  step([], 'move', 1);
  step(['place'], 'offer', 0, Guide.Seer);
  const accepted = table({ dice: [4, 1], ally: [Guide.Martyr] });
  accepted([], 'move', 1);
  accepted([], 'offer', 1, Guide.Martyr);
  accepted(['martyr'], 'respond', true);
  table({ dice: [4, 1] })(['place'], 'moveOffer', 1, 0, Guide.Seer);
  table({ dice: [6, 1] })(['move', 'place'], 'moveOffer', 2, 0, Guide.Seer);
});

test('A voluntary descent, a fall and a hard fall differ, including Guardian rescues', () => {
  const step = table({ dice: [4, 1], slot: { '-1': Guide.Fool } });
  step(['move'], 'move', -1);
  step(['swap'], 'discover', 0, Guide.Seer);
  step(['take'], 'pickUp');
  step(['leave'], 'leaveGuide', Guide.Fool);
  for (const [dark, cue] of [[5, 'fall'], [6, 'hardFall']]) {
    const rescue = table({ dice: [1, dark], ally: [Guide.Guardian] });
    const stop=dark===6?-3:-2;
    rescue([], 'move', stop);
    rescue([cue, 'guardian'], 'catchFall');
    rescue(['take'], 'discover', 0);
    const decline = table({ dice: [1, dark], ally: [Guide.Guardian] });
    decline([], 'move', stop);
    decline([cue], 'fall');
  }
});

test('Swapping Guides sounds alike on both sides, distinct from swapping Paths', () => {
  for (const x of [-1, 1]) {
    const step = table({ x, slot: { [x]: Guide.Architect }, setup(game) {
      game.seen[1] = game.seen[2] = true;
    } });
    step(['swap'], 'replaceWatcher', Guide.Seer);
    step(['architect'], 'swap', 1, 2);
  }
});

test('Only deliberate watch plays the Beacon, once, independently of the Shepherd', () => {
  for (const [x, tile] of [[-1, Path.BeaconHill], [1, Path.Observatory]]) {
    const watch = table({ x, tile, hand: [Guide.Shepherd, Guide.Seer], dice: [5, 2],
      setup(game) { game.p[1].x = -5; } });
    if (tile === Path.BeaconHill) {
      watch(['beacon'], 'stay');
      watch([], 'give', 1, Guide.Seer, true);
      watch(['shepherdSend'], 'respond', true);
      watch([], 'nextTurn');
    } else {
      watch([], 'stay'); // Stargazing never plays the Beacon sound.
      watch([], 'nextTurn');
      const leave = table({ x, tile, hand: [Guide.Shepherd, Guide.Seer], dice: [5, 2] });
      leave(['move'], 'move', 0);
    }
    const balance = table({ x, tile, hand: [Guide.Shepherd, Guide.Seer], dice: [2, 3] });
    balance([], 'settleTie');
  }
  const escape = table({ x: -5, dice: [5, 2], setup(game) {
    game.map[-1] = Path.BeaconHill;
    game.seen[-1] = true;
    game.p[1].x = -1;
  } });
  escape(['move', 'move', 'move', 'move'], 'move', -1);
});

test('Giving waits for agreement, with distinct Shepherd send and receive cues', () => {
  for (const remote of [false, true]) {
    const step = table({ hand: [Guide.Shepherd, Guide.Seer], setup(game) {
      if (remote) game.p[1].x = -1;
    } });
    step([], 'give', 1, Guide.Seer, remote);
    step([], 'respond', false);
    step([], 'give', 1, Guide.Seer, remote);
    step([remote ? 'shepherdSend' : 'give'], 'respond', true);
  }
  const request = table({ hand: [Guide.Shepherd], ally: [Guide.Wanderer, Guide.Guardian] });
  request([], 'requestGuide', 1);
  request([], 'respond', false);
  request([], 'requestGuide', 1);
  request(['shepherdReceive'], 'respond', true, Guide.Guardian);
});

test('A borrowed Shepherd has its own cue even beside the recipient. A later gift stays ordinary', () => {
  const step = table({
    x: 1, slot: { 1: Guide.Shepherd }, sky: [Sky.Transcendence],
    hand: [Guide.Seer, Guide.Guardian], setup(game) { game.p[1].x = 1; },
  });
  step([], 'give', 1, Guide.Seer, true);
  step(['shepherdSend'], 'respond', true);
  step([], 'give', 1, Guide.Guardian, false);
  step(['give'], 'respond', true);
});

test('Travel to the Waystone plays the movement cue', () => {
  const move = table({ dice: [4, 3], sky: [Sky.Benevolence], slot: {3: Guide.Weaver}, setup(game) {
    game.map[3] = Path.TempleOfReturn;
    game.seen[3] = true;
  } });
  move(['move', 'move', 'move'], 'move', 3);
});

test('Game endings have a dedicated cue, threshold returns use ordinary movement', () => {
  for (const [x, dice, cue] of [[5, [5, 2], 'enlightenment'], [-5, [2, 5], 'abyss']]) {
    table({ x, dice })([cue], 'resolveTest');
    table({ x, dice: [...dice].reverse() })(['move'], 'resolveTest');
  }
});
