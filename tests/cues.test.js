const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { createMatch } = require('../match');

const { Guide, Path, Sky, journeyCues, initial } = vm.runInNewContext(
  ['cards.js', 'engine.js', 'cues.js'].map(file =>
    readFileSync(join(__dirname, '../public', file), 'utf8')).join('\n') + `
  ({ Guide, Path, Sky, journeyCues, initial(names, x) {
    fresh(names);
    arrive(me(), x);
    begin();
    return s;
  } })`,
);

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
  };
}

test('The opening roll, rerolls, and flips sound different, even on repeated faces', () => {
  const step = table();
  step(['roll'], 'roll');
  step(['reroll'], 'change', Guide.Seer, 2);
  const flip = table({ hand: [Guide.Alchemist], dice: [1, 1], sky: [Sky.Duality] });
  flip(['flip'], 'change', Guide.Alchemist, 2);
  const forced = table({ dice: [6, 6], sky: [Sky.Oppression], setup(game) {
    game.phase = 'oppression';
    game.practiceReroll = [6];
  } });
  forced(['reroll'], 'rerollOppression');
  table({ x: -1, dice: [1, 1] })(['reroll'], 'change', 'Echo Cave', 1);
  table({ dice: [1, 2], sky: [Sky.Providence] })(['reroll'], 'change', 'Providence', 0);
});

test('The Observatory sounds only when a choice is committed, and Communion differs from Quiet Skies', () => {
  const step = table({ x: 1, tile: Path.Observatory, dice: [2, 2] });
  step([], 'reveal', Sky.Radiance);
  step([], 'reveal', Sky.Harmony);
  step(['awaken'], 'reveal', Sky.Radiance);
  step([], 'nextTurn');
  table({ dice: [3, 3], sky: [Sky.Communion] })(['quiet'], 'quiet', Sky.Communion);
  for (const sky of [[], [Sky.Radiance], [Sky.Undertow, Sky.Duality]])
    table({ dice: [1, 1], sky })(['clear'], 'settleTie');
});

test('Only a committed Light landing sounds, with a distinct cue when another traveler offers the Martyr', () => {
  const step = table({ dice: [4, 1], ally: [Guide.Martyr] });
  step([], 'move', 1);
  step([], 'offer', 1, Guide.Martyr);
  step([], 'respond', false);
  step([], 'move', 1);
  step(['move', 'place'], 'offer', 0, Guide.Seer);
  const accepted = table({ dice: [4, 1], ally: [Guide.Martyr] });
  accepted([], 'move', 1);
  accepted([], 'offer', 1, Guide.Martyr);
  accepted(['move', 'martyr'], 'respond', true);
});

test('A voluntary descent, a fall and a hard fall differ, including Guardian rescues', () => {
  const step = table({ dice: [4, 1], slot: { '-1': Guide.Fool } });
  step(['move'], 'move', -1);
  step(['swap'], 'discover', 0, Guide.Seer);
  step(['take'], 'pickUp');
  step(['leave'], 'leaveGuide', Guide.Fool);
  for (const [dark, cue] of [[5, 'fall'], [6, 'hardFall']]) {
    const rescue = table({ dice: [1, dark], ally: [Guide.Guardian] });
    rescue([], 'move', -5);
    rescue([cue, 'guardian'], 'catchFall');
    rescue(['take'], 'discover', 0);
    const decline = table({ dice: [1, dark], ally: [Guide.Guardian] });
    decline([], 'move', -5);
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

test('Giving and Beacon Hill wait for agreement, with the same giving cue for the Shepherd', () => {
  for (const remote of [false, true]) {
    const step = table({ hand: [Guide.Shepherd, Guide.Seer], setup(game) {
      if (remote) game.p[1].x = -1;
    } });
    step([], 'give', 1, Guide.Seer, remote);
    step([], 'respond', false);
    step([], 'give', 1, Guide.Seer, remote);
    step(['give'], 'respond', true);
  }
  const call = table({ x: -1, tile: Path.BeaconHill, setup(game) { game.p[1].x = -5; } });
  call([], 'beacon', 1);
  call(['beacon'], 'respond', true);
});

test('Game endings have a dedicated cue, threshold returns use ordinary movement', () => {
  for (const [x, dice, cue] of [[5, [5, 2], 'enlightenment'], [-5, [2, 5], 'abyss']]) {
    table({ x, dice })([cue], 'resolveTest');
    table({ x, dice: [...dice].reverse() })(['move'], 'resolveTest');
  }
});
