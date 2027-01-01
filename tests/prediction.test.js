const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const { createMatch } = require('../match');
const { roomUpdate } = require('../realtime');

// Stop the wire between clicks and deliberately deliver just one room update
// at a time. Use the production client, match, redaction and log patch code.
const client = new Script(['cards', 'engine', 'actions', 'cues', 'lobby'].map(name =>
  readFileSync(join(__dirname, '../public', name + '.js'), 'utf8')).join('\n') + `
  online = initial;
  s = online.match.game;
  session = {ready: true, offering: null, pending: [], outbox: []};
  requestRoom = (path, data) => { sent.push(structuredClone(data)); return new Promise(() => {}); };
  signalAction = ({name}) => { busy.push(name); return () => busy.pop(); };
  feedback = message => notices.push(message);
  function render() { paints++; }
  function focusDecision() {}
  function closeDialog() {}
  function showTable() {}
  function travel() {}
  const m = {open: false};
  const $ = () => m;
  ({
    play(name, ...args) { roomAction(name, args); },
    receive(next) { acceptUpdate(session, next); },
    get game() { return structuredClone(s); },
    get confirmed() { return online.match.game; },
    get result() { return result(); },
    get paints() { return paints; },
    Guide, Sky, Path, canUse
  })`);

const names = ['Ada', 'Kai', 'Mira', 'Ren'];
function table(setup) {
  const sent = [], busy = [], notices = [], heard = [];
  const game = createMatch(names).view().game;
  Object.assign(game, {
    phase: 'before', origin: -1, seen: {0: true, '-1': true, '-2': true}, known: {'-1': true},
    p: names.map((name, i) => ({name, x: i ? 0 : -1, h: [i + 2]})),
    slot: {'-1': 8, '-2': 0, '-3': 1, '-4': 6, '-5': 7},
    map: {'-1': 1, '-2': 5, '-3': 3, '-4': 2, 1: 8, 2: 9, 3: 10, 4: 11},
    spread: Array.from({length: 12}, (_, i) => i),
  });
  setup?.(game);
  const match = createMatch(names, game);
  const snapshot = {version: 1, revision: 1, match: match.view(), you: 'a',
    seats: ['a', 'b', 'a', 'b'], players: [{online: true}, {online: true}]};
  const ui = client.runInNewContext({
    initial: snapshot, structuredClone, busy, notices, sent, paints: 0,
    location: {protocol: 'https:'}, document: {body: {hasAttribute() {}}, querySelector() { return {}; }},
    journeyAudio: {play: cues => heard.push(...cues), input() {}},
  });
  let last = snapshot;
  function publish(action) {
    if (action) match.act([0], action);
    const next = {...last, version: last.version + 1, revision: last.revision + Number(!!action), match: match.view()};
    ui.receive(roomUpdate(last, next));
    last = next;
  }
  function confirm() {
    assert.equal(sent.length, 1);
    const {revision, action} = sent.shift();
    assert.equal(revision, last.revision);
    publish(action);
    return action.name;
  }
  return {ui, sent, busy, heard, notices, publish, confirm};
}

test('Borrow the Architect, swap Paths, take back the Weaver and roll without waiting', () => {
  const {ui, sent, busy, heard, notices, publish, confirm} = table();
  const original = structuredClone(ui.confirmed);
  ui.play('replaceWatcher', ui.Guide.Weaver);
  ui.play('swap', -2, -1);
  ui.play('replaceWatcher', ui.Guide.Architect);
  ui.play('roll');
  ui.play('roll');
  assert.equal(ui.game.map[-1], ui.Path.Rampart);
  assert.deepEqual(ui.game.p[0].h, [ui.Guide.Weaver]);
  assert.equal(ui.game.dice, null);
  assert.deepEqual(ui.confirmed, original);
  assert.deepEqual(heard, ['swap', 'architect', 'swap']);
  assert.deepEqual(busy, ['roll']);
  publish(); // presence change, same revision
  for (const expected of ['replaceWatcher', 'swap', 'replaceWatcher']) {
    assert.equal(sent.length, 1);
    assert.equal(confirm(), expected);
    assert.equal(ui.game.map[-1], ui.Path.Rampart);
    assert.equal(ui.paints, 3);
  }
  assert.deepEqual(ui.game, ui.confirmed);
  assert.deepEqual(heard, ['swap', 'architect', 'swap']);
  assert.equal(confirm(), 'roll');
  assert.deepEqual(ui.game, ui.confirmed);
  assert.ok(ui.game.rolled);
  assert.deepEqual(busy, []);
  assert.deepEqual(notices, []);
});

test('All legal Alchemist flips match the room, even while Duality is lit', () => {
  for (const paired of [false, true]) for (let l = 1; l <= 6; l++) for (let d = 1; d <= 6; d++) {
    if (l === d) continue;
    const {ui, heard, confirm} = table(game => {
      game.p[0].h = [1];
      game.slot[-3] = 2;
      Object.assign(game, {phase: 'after', rolled: true, dice: [l, d], revealed: paired ? [8] : []});
    });
    ui.play('change', ui.Guide.Alchemist, l > d ? 0 : 1);
    assert.deepEqual(ui.game.dice, [l > d ? 7 - l : l, d > l ? 7 - d : d]);
    assert.deepEqual(ui.confirmed.dice, [l, d]);
    assert.equal(confirm(), 'change');
    assert.deepEqual(ui.game, ui.confirmed);
    assert.equal(ui.paints, 1);
    assert.deepEqual(heard, ['flip']);
  }
});

test('Leaving the Fool during a Hard Fall opens Light actions. Taking it back closes them again', () => {
  const {ui, heard, confirm, busy} = table(game => {
    game.p[0].h = [6, 2];
    delete game.slot[-4];
    delete game.slot[-1];
    Object.assign(game, {phase: 'after', rolled: true, dice: [2, 6], revealed: [9]});
  });
  assert.equal(ui.result, 'Dark');
  ui.play('leaveGuide', ui.Guide.Fool);
  assert.equal(ui.result, 'Light');
  ui.play('pickUp');
  assert.equal(ui.result, 'Dark');
  ui.play('change', ui.Guide.Weaver, 0);
  assert.deepEqual(busy, ['change']);
  assert.deepEqual(ui.game.dice, [2, 6]);
  assert.deepEqual(heard, ['leave', 'take']);
  assert.equal(confirm(), 'leaveGuide');
  assert.equal(confirm(), 'pickUp');
  assert.deepEqual(ui.game, ui.confirmed);
  assert.equal(confirm(), 'change');
  assert.deepEqual(ui.game, ui.confirmed);
  assert.deepEqual(busy, []);
});

test('After an Architect swap, spending Benevolence enables the watching Alchemist online', () => {
  const {ui, sent, confirm, heard} = table(game => {
    game.origin = game.p[0].x = 1;
    game.p[0].h = [0, 8]; // Seer and Architect.
    game.slot[1] = 1; // Watching Alchemist.
    game.slot[2] = 2;
    delete game.slot[-1];
    delete game.slot[-2];
    delete game.slot[-3];
    game.map[1] = 14; // Twilight Terrace blocks Benevolence and Transcendence.
    game.map[2] = 13; // The Oathstone blocks dice changes until Benevolence is spent.
    game.seen[1] = game.seen[2] = true;
    Object.assign(game, {phase: 'after', rolled: true, dice: [4, 5], revealed: [2, 10], sky: 10});
  });
  assert.equal(ui.result, 'Balance');
  assert.equal(ui.canUse(ui.Guide.Alchemist), false);
  ui.play('swap', 1, 2);
  assert.equal(ui.game.map[1], ui.Path.ShrineOfVows);
  assert.equal(ui.confirmed.map[1], ui.Path.SunlessCourt);
  assert.equal(ui.canUse(ui.Guide.Alchemist), false);
  ui.play('bless');
  assert.equal(sent.length, 1);
  assert.equal(confirm(), 'swap');
  assert.ok(ui.confirmed.revealed.includes(ui.Sky.Benevolence));
  assert.equal(confirm(), 'bless');
  assert.deepEqual(ui.confirmed.revealed, [ui.Sky.Transcendence]);
  assert.equal(ui.confirmed.blessedAt, 1);
  assert.equal(ui.canUse(ui.Guide.Alchemist), true);
  assert.deepEqual(ui.game.dice, [4, 5]);
  ui.play('change', ui.Guide.Alchemist, 1);
  assert.deepEqual(ui.game.dice, [4, 2]);
  assert.equal(ui.result, 'Light');
  assert.equal(sent.length, 1);
  assert.deepEqual(ui.confirmed.dice, [4, 5]);
  assert.equal(confirm(), 'change');
  assert.deepEqual(ui.game, ui.confirmed);
  assert.deepEqual(heard, ['architect', 'quiet', 'flip']);
});

test('Back from a local offering retains the pending flip', () => {
  const offer = table(game => {
    game.origin = game.p[0].x = 0;
    game.p[0].h = [1];
    game.slot[-3] = 2;
    game.p[3].h = [];
    Object.assign(game, {phase: 'after', rolled: true, dice: [4, 6]});
  });
  offer.ui.play('change', offer.ui.Guide.Alchemist, 1);
  const after = offer.ui.game;
  offer.ui.play('move', 1);
  assert.equal(offer.ui.game.phase, 'offer');
  offer.ui.play('cancelMove');
  assert.deepEqual(offer.ui.game, after);
  offer.ui.play('move', 1);
  offer.confirm();
  assert.equal(offer.ui.game.phase, 'offer');
  offer.ui.play('offer', 0, offer.ui.Guide.Alchemist);
  assert.equal(offer.confirm(), 'moveOffer');
  assert.equal(offer.ui.game.p[0].x, 1);
});

test('A conflicting update cancels every dependent click and clears pending roll feedback', () => {
  const {ui, sent, notices, busy, publish} = table();
  ui.play('pickUp');
  ui.play('leaveGuide', ui.Guide.Weaver);
  ui.play('roll');
  publish({name: 'replaceWatcher', args: [ui.Guide.Weaver]});
  assert.deepEqual(ui.game, ui.confirmed);
  assert.equal(ui.game.slot[-1], ui.Guide.Weaver);
  assert.deepEqual(busy, []);
  assert.equal(sent.length, 1);
  assert.equal(notices.length, 1);
});
