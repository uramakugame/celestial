const test = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, rmSync, statSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { createApp } = require('../server');
const { createRooms } = require('../rooms');
const { createMatch } = require('../match');
const { openRoomStore } = require('../room-store');

const auth = ({ code, token }) => ({ code, token });
const act = (who, revision, name, ...args) => ({ ...auth(who), revision, action: { name, args } });
function database(t) {
  const dir = mkdtempSync(join(tmpdir(), 'celestial-rooms-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return join(dir, 'rooms.sqlite');
}
function table(t, fixture) {
  const path = database(t);
  let room, store, clock = 0;
  function restart() {
    room?.shutdown();
    store = openRoomStore(path);
    room = createRooms({ store, now: () => clock, createMatch: fixture });
  }
  restart();
  t.after(() => room.shutdown());
  return {
    path, restart, tick: ms => { clock += ms; }, stop: () => room.shutdown(),
    request: (...args) => room.request(...args),
    subscribe: (...args) => room.subscribe(...args),
    totals: () => store.totals().map(row => ({ ...row })),
  };
}

test('A new HTTP server recovers real rolls, host ownership, hidden information and current revision', async t => {
  const databasePath = database(t);
  let app;
  async function start() {
    app?.close();
    app = createApp({ databasePath });
    await new Promise(done => app.listen(0, '127.0.0.1', done));
  }
  t.after(() => app?.close());
  const url = route => 'http://127.0.0.1:' + app.address().port + '/' + route;
  async function post(route, body, status = 200) {
    const result = await fetch(url('api/' + route), {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    assert.equal(result.status, status);
    return result.json();
  }
  await start();
  const host = await post('create', { name: 'Ari' });
  const guest = await post('join', { name: 'Paz', code: host.code });
  await post('journey', { ...auth(host), journey: '5/9' });
  await post('appearance', { ...auth(guest), seat: 1, look: 2 });
  await post('ready', { ...auth(guest), ready: true });
  await post('start', auth(host));
  await post('act', act(host, 1, 'reveal', 0));
  const rolled = await post('act', act(host, 2, 'roll'));
  await start();
  const restored = await post('state', auth(guest));
  assert.deepEqual(restored.match, rolled.match);
  assert.deepEqual(restored.seats, rolled.seats);
  assert.deepEqual(restored.looks, rolled.looks);
  assert.equal(restored.revision, rolled.revision);
  assert.equal(restored.host, host.you);
  assert.equal(restored.you, guest.you);
  assert.ok(restored.version > rolled.version);
  assert.equal(restored.match.game.spread.filter(id => id !== -1).length, 1);
  assert.equal(restored.match.game.slot[-1], -1);
  assert.deepEqual(restored.match.game.map, {});
  assert.equal(JSON.stringify(restored).includes('tokenHash'), false);
  assert.equal((await post('state', auth(host))).players.every(p => p.online), true);
  await post('act', act(host, 2, 'roll'), 409);
  await post('state', {code: host.code, token: 'invalid'}, 401);
  for (const file of ['room-store.js', 'rooms.sqlite', 'rooms.sqlite-journal']) {
    assert.equal((await fetch(url(file))).status, 404);
  }
});

test('A restored room retains the saved lineup beneath a guest’s equipped look', async t => {
  const { request, restart } = table(t);
  const colors = n => Array(n).fill('#AABBCC');
  const design = { version: 1, name: 'Star', hairStyle: 'long', accessory: null,
    cloak: colors(5), scarf: colors(4), skin: colors(4), hair: colors(5) };
  const looks = [1, design, 2, 0];
  const host = await request('create', { name: 'Ari', looks });
  const guest = await request('join', { name: 'Paz', code: host.code });
  await request('appearance', { ...auth(guest), seat: 1, look: 3 });
  restart();
  assert.deepEqual((await request('state', auth(host))).looks, [1, 3, 2, 0]);
  const solo = await request('remove', { ...auth(host), id: guest.you });
  assert.deepEqual(solo.looks, looks);
  assert.equal(Object.hasOwn(solo, 'lineup'), false);
});

test('Restored setup stays out of discovery until the host returns and preserves guest readiness', async t => {
  const { request, path, restart } = table(t);
  const host = await request('create', { name: 'Ari' });
  const join = { code: host.code, name: 'Jade', joinRetry: 'a'.repeat(64) };
  const guest = await request('join', join);
  await request('rename', { ...auth(host), roomName: 'The North' });
  await request('listing', { ...auth(host), listed: true });
  await request('ready', { ...auth(guest), ready: true });
  restart();
  assert.deepEqual(await request('browse', {}), { rooms: [] });
  const retry = await request('join', join);
  assert.equal(retry.token, guest.token);
  assert.equal(retry.players.length, 2);
  assert.equal(retry.players[0].online, false);
  assert.equal(retry.players[1].ready, true);
  assert.deepEqual(await request('browse', {}), { rooms: [] });
  await request('state', auth(host));
  assert.equal((await request('browse', {})).rooms[0].roomName, 'The North');
  assert.ok((await request('start', auth(host))).match);
  assert.equal(statSync(path).mode & 0o077, 0);
  for (const secret of [host.token, guest.token, join.joinRetry]) {
    assert.equal(readFileSync(path).includes(secret), false);
  }
});

function fixture(adjust) {
  return (names, journey) => {
    const game = createMatch(names, null, journey).checkpoint().game;
    game.spread = Array.from({ length: 12 }, (_, i) => i);
    game.p.forEach((player, i) => { player.h = [i + 2]; });
    game.slot = { '-1': 0, '-2': 1, '-3': 6, '-4': 7, '-5': 8 };
    Object.assign(game, { phase: 'after', rolled: true, dice: [2, 4] });
    adjust(game);
    return createMatch(names, game);
  };
}
async function pair(request, journey = '5/5') {
  const host = await request('create', { name: 'Ari' });
  const guest = await request('join', { name: 'Luz', code: host.code });
  await request('journey', { ...auth(host), journey });
  await request('ready', { ...auth(guest), ready: true });
  await request('start', auth(host));
  return {host, guest};
}

test('A keeper can send a Guide after a restart, but cannot pull the guest off the Precipice', async t => {
  const {request, restart} = table(t, fixture(g => {
    g.origin = g.p[0].x = -1;
    g.p[1].x = -5;
    g.map[-1] = 0;
    g.seen[-1] = g.known[-1] = g.known[-5] = true;
    g.dice = [5, 2];
    g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd.
  }));
  const {host, guest} = await pair(request);
  await assert.rejects(request('act', act(guest, 1, 'stay')), {status:403});
  await assert.rejects(request('act', act(host, 1, 'beacon', 1)), {status:409});
  const kept = await request('act', act(host, 1, 'stay'));
  assert.equal(kept.match.game.keptWatch, true);
  restart();
  assert.deepEqual((await request('state', auth(guest))).match, kept.match);
  const gift = await request('act', act(host, 2, 'give', 1, 2, true));
  assert.equal(gift.match.decision, 1);
  await request('act', act(guest, 3, 'respond', true));
  const next = await request('act', act(host, 4, 'nextTurn'));
  assert.deepEqual(next.match.game.p[1].h, [3, 2]);
  assert.equal(next.match.game.keptWatch, false);
  assert.equal(next.match.game.origin, -5);
  assert.equal(next.match.game.test, true);
  await assert.rejects(request('act', act(guest, 5, 'move', -1)), {status:409});
});

test('Legacy checkpoints release obsolete Beacon invitations and uncommitted long slides', () => {
  const {restoreMatch} = require('../match');
  const checkpoint = fixture(g => {
    g.origin = g.p[0].x = -1;
    g.p[1].x = -5;
    g.map[-1] = 0;
    g.seen[-1] = g.known[-1] = g.known[-5] = true;
    g.dice = [5, 2];
  })(['A', 'B', 'C', 'D'], '5/5').checkpoint();
  checkpoint.game.beaconUsed = false;
  checkpoint.prompt = {kind:'beacon', to:1};
  const old = restoreMatch(checkpoint);
  assert.equal(old.view().prompt, null);
  assert.equal(old.view().decision, 0);
  assert.equal(old.view().game.p[1].x, -5);
  assert.equal('beaconUsed' in old.view().game, false);
  assert.throws(() => old.act([1], {name:'respond', args:[true]}));
  old.act([0], {name:'stay', args:[]});
  assert.equal(old.view().game.keptWatch, true);

  checkpoint.prompt = null;
  const g = checkpoint.game;
  for (const n of [2, 3, 4]) {
    g.slot[n] = g.slot[-n];
    delete g.slot[-n];
  }
  Object.assign(g, {phase:'catch', dice:[2, 5], catchAt:-2, to:-5, pending:{x:-5, steps:1, fall:true, catchAt:-2}});
  const pending = restoreMatch(checkpoint);
  assert.equal(pending.view().game.phase, 'after');
  assert.equal(pending.view().decision, 0);
  assert.deepEqual(pending.view().game.dice, g.dice);
  assert.throws(() => pending.act([1], {name:'fall', args:[]}));
  assert.throws(() => pending.act([0], {name:'move', args:[-5]}));
  pending.act([0], {name:'move', args:[-3]});
  assert.equal(pending.view().decision, 1);
  pending.act([1], {name:'fall', args:[]});
  assert.equal(pending.view().game.p[0].x, -3);
});

test('Resuming a pending Fall drops obsolete Shepherd replies but preserves an ordinary gift', () => {
  const { restoreMatch } = require('../match');
  const checkpoint = fixture(g => {
    g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd.
  })(['A', 'B', 'C', 'D'], '5/5').checkpoint();
  for (const prompt of [{kind:'request', to:1}, {kind:'gift', to:1, guide:2, shepherd:true}]) {
    const saved = structuredClone(checkpoint);
    if (prompt.kind === 'request') saved.game.p[2].h.push(saved.game.p[0].h.shift());
    const match = restoreMatch({...saved, prompt});
    assert.equal(match.view().prompt, null);
    assert.equal(match.view().decision, 0);
    assert.deepEqual(match.checkpoint().game, saved.game);
    assert.throws(() => match.act([1], {name:'respond', args:[true]}));
    match.act([0], {name:'move', args:[-1]});
    assert.equal(match.view().game.p[0].x, -1);
  }
  const prompt = {kind:'gift', to:1, guide:2, shepherd:false};
  const gift = restoreMatch({...checkpoint, prompt});
  assert.deepEqual(gift.view().prompt, prompt);
  gift.act([1], {name:'respond', args:[true]});
  assert.deepEqual(gift.view().game.p[1].h, [3, 2]);
});

test('Without a reply, the Shepherd request survives a restart and only the donor can resolve it once', async t => {
  const { request, restart } = table(t, fixture(g => {
    g.dice = [4, 2];
    g.p[0].h = [4];
    g.p[2].h = [2];
    g.p[1].x = -2;
    g.seen[-2] = g.known[-2] = true;
  }));
  const { host, guest } = await pair(request);
  const asked = await request('act', act(host, 1, 'requestGuide', 1));
  assert.deepEqual(asked.match.prompt, {kind: 'request', to: 1});
  restart();
  const restored = await request('state', auth(host));
  assert.deepEqual(restored.match, asked.match);
  await assert.rejects(request('act', act(host, 2, 'respond', true, 3)), { status: 403 });
  const accept = () => request('act', act(guest, 2, 'respond', true, 3));
  const response = await accept();
  assert.deepEqual(response.match.game.p[0].h, [4, 3]);
  assert.equal(response.match.prompt, null);
  restart();
  await assert.rejects(accept(), { status: 409 });
  assert.deepEqual((await request('state', auth(host))).match, response.match);
});

test('A pending Guardian catch retains the real unseen Guide until landing after restart', async t => {
  const { request, restart } = table(t, fixture(g => {
    // Duality alone forces two steps. Restore rechecks that same catch point.
    g.revealed = [8];
    g.slot[1] = g.slot[-2];
    delete g.slot[-2];
  }));
  const { host, guest } = await pair(request);
  const offer = await request('act', act(host, 1, 'move', -3));
  assert.equal(offer.match.game.catchAt, -2);
  assert.equal(offer.match.decision, 1);
  assert.equal(offer.match.game.slot[-3], -1);
  restart();
  assert.deepEqual((await request('state', auth(guest))).match, offer.match);
  await assert.rejects(request('act', act(host, 2, 'catchFall')), { status: 403 });
  const landed = await request('act', act(guest, 2, 'fall'));
  assert.equal(landed.match.game.slot[-3], 6);
  assert.equal(landed.match.game.slot[-4], -1);
  assert.equal(landed.match.game.p[0].x, -3);
});

test('The Transcendence ending remains protected across restart, host departure and guest takeover', async t => {
  const { request, restart, tick, totals } = table(t, fixture(g => {
    g.p.forEach(p => p.h = []);
    g.slot = Object.fromEntries(Array.from({length: 9}, (_, i) => [i + 1, i]));
    Object.assign(g, { origin: 9, turn: 90, test: true, dice: [6, 1] });
    g.p[0].x = 9;
  }));
  const { host, guest } = await pair(request, '9/9');
  tick(4000);
  const result = await request('act', act(host, 1, 'resolveTest'));
  assert.ok(result.endingWait > 18_000);
  tick(1000);
  restart();
  const resume = await request('state', auth(host));
  assert.deepEqual(resume.match, result.match);
  assert.equal(resume.endingWait, result.endingWait - 1000);
  await assert.rejects(request('reset', auth(host)), {status: 409});
  await request('leave', auth(host));
  restart();
  const next = await request('state', auth(guest));
  assert.equal(next.host, guest.you);
  assert.equal(next.match.game.end, 'Enlightenment');
  await assert.rejects(request('state', auth(host)), {status: 401});
  tick(next.endingWait - 1);
  await assert.rejects(request('reset', auth(guest)), {status: 409});
  tick(1);
  assert.equal((await request('reset', auth(guest))).match, null);
  restart();
  assert.equal((await request('state', auth(guest))).match, null);
  assert.deepEqual(totals(), [{mode:'9/9', started:1, enlightened:1, abyss:0, abandoned:0,
    completed_turns:90, completed_ms:4000}]);
});

test('Quiet connected rooms survive, while expired and voluntarily closed rooms stay gone', async t => {
  const { request, restart, tick, totals, subscribe } = table(t);
  const host = await request('create', { name: 'Ari' });
  await request('start', auth(host));
  const connection = subscribe(auth(host), () => {}, assert.fail);
  const hour = 3_600_000;
  for (let i = 0; i < 7; i++) {
    tick(hour);
    connection.heartbeat();
  }
  connection.detach();
  restart();
  assert.ok((await request('state', auth(host))).match);
  tick(6 * hour);
  restart();
  await assert.rejects(request('state', auth(host)), { status: 404 });
  const solo = await request('create', { name: 'Ari' });
  await request('start', auth(solo));
  await request('leave', auth(solo));
  restart();
  await assert.rejects(request('state', auth(solo)), { status: 404 });
  assert.equal(totals()[0].abandoned, 2);
  assert.equal(totals()[0].started, 2);
});

test('Reconnecting after downtime restarts an idle warning and invalidates pre-restart claims', async t => {
  const { request, restart, tick } = table(t);
  const { host, guest } = await pair(request);
  for (let i = 0; i < 6; i++) {
    tick(20_000);
    await request('state', auth(host));
    await request('state', auth(guest));
  }
  assert.equal((await request('state', auth(host))).idle.stage, 'warning');
  for (let i = 0; i < 3; i++) {
    tick(20_000);
    await request('state', auth(host));
    await request('state', auth(guest));
  }
  const {idle, version, revision} = await request('state', auth(guest));
  assert.equal(idle.canRecover, true);
  const claim = { ...auth(guest), version, revision, id: host.you };
  tick(300_000);
  restart();
  const restored = await request('state', auth(guest));
  assert.equal(restored.idle, null);
  assert.equal(restored.players[0].canRemove, false);
  await assert.rejects(request('claimIdle', claim), { status: 409 });
  const current = await request('state', auth(host));
  assert.equal(current.idle, null);
  assert.equal(current.players.length, 2);
});

test('A rejected SQLite write never announces or retains an unsaved roll', async t => {
  const { request, path, stop, restart, subscribe } = table(t);
  const host = await request('create', { name: 'Ari' });
  await request('start', auth(host));
  const before = await request('act', act(host, 1, 'reveal', 0));
  stop();
  const db = new DatabaseSync(path);
  db.exec(`CREATE TRIGGER full BEFORE INSERT ON rooms
    WHEN json_extract(NEW.checkpoint, '$.revision') > 2
    BEGIN SELECT RAISE(ABORT, 'Disk full'); END`);
  db.close();
  restart();
  const restored = await request('state', auth(host));
  const notices = [];
  const connection = subscribe(auth(host), state => notices.push(state), assert.fail);
  await assert.rejects(request('act', act(host, 2, 'roll')), /Disk full/);
  assert.deepEqual((await request('state', auth(host))).match, before.match);
  assert.equal(notices.length, 0);
  await request('appearance', { ...auth(host), seat: 0, look: 2 });
  assert.equal(notices[0].version, restored.version + 1);
  connection.detach();
  restart();
  assert.deepEqual((await request('state', auth(host))).match, before.match);
});

test('Database path and exclusive writer guards fail closed', t => {
  const path = database(t);
  assert.throws(() => openRoomStore('game.sqlite'), /absolute/);
  assert.throws(() => openRoomStore(join(__dirname, '..', 'public', 'game.sqlite')), /public/);
  const store = openRoomStore(path);
  try { assert.throws(() => openRoomStore(path), /locked/); }
  finally { store.close(); }
});

test('Restoring a room returns a legacy Guardian prompt at revealed Sparrow’s Rest to the roller', () => {
  const {restoreMatch} = require('../match');
  const checkpoint = fixture(g => {
    g.map[-1] = 6; // Sparrow’s Rest
    g.seen[-1] = true;
    g.slot[1] = g.slot[-1];
    delete g.slot[-1];
    g.dice = [2, 5];
  })(['A','B','C','D'], '5/5').checkpoint();
  Object.assign(checkpoint.game, {phase:'catch', catchAt:-1, to:-2, pending:{x:-2, steps:1, fall:true, catchAt:-1}});
  const restored = restoreMatch(checkpoint);
  assert.equal(restored.view().decision, 0);
  assert.equal(restored.view().game.phase, 'after');
  assert.deepEqual(restored.view().game.dice, [2, 5]);
  assert.throws(() => restored.act([1], {name:'catchFall', args:[]}));
  restored.act([0], {name:'move', args:[-1]});
  assert.equal(restored.view().game.p[0].x, -1);
  assert.deepEqual(restored.view().game.p[1].h, [3]);
});
