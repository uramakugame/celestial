const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');
const { createRooms } = require('../rooms');
const { createMatch } = require('../match');
const { travelerSeats, travelerNames } = require('../public/seats');

const auth = ({ code, token }) => ({ code, token });
const action = (player, revision, name, ...args) => ({
  ...auth(player), revision, action: { name, args },
});
const join = (request, host, name) => request('join', { code: host.code, name });
const ready = (request, player, value = true) => request('ready', { ...auth(player), ready: value });

function table(t, options = {}) {
  let clock = 0;
  const rooms = createRooms({ now: () => clock, ...options });
  t.after(rooms.shutdown);
  return { ...rooms, tick: (ms) => { clock += ms; } };
}

test('Only the host can list a room, and the directory exposes only join information', async t => {
  const { request, subscribe } = table(t);
  const browse = () => request('browse', {});
  const host = await request('create', { name: 'Luz', listed: true });
  const guest = await join(request, host, 'Guest');
  await request('create', { name: 'Private' });
  assert.equal(host.listed, false);
  assert.deepEqual(await browse(), { rooms: [] });
  await assert.rejects(request('listing', { ...auth(guest), listed: true }), { status: 403 });
  await assert.rejects(request('listing', { ...auth(host), listed: 'true' }), { status: 400 });
  const updates = [];
  const sub = subscribe(auth(guest), state => updates.push(state), assert.fail);
  const receipt = await request('listing', { ...auth(host), listed: true }, undefined, true);
  sub.detach();
  assert.equal(updates.length, 1);
  assert.equal(updates[0].listed, true);
  assert.equal(updates[0].version, receipt.version);
  await request('journey', { ...auth(host), journey: '9/9' });
  assert.deepEqual(await browse(), { rooms: [{ code: host.code, roomName: 'Luz’s Room', journey: '9/9', count: 2 }] });
  await request('listing', { ...auth(host), listed: false });
  assert.deepEqual(await browse(), { rooms: [] });
});

test('Only the host can rename before play, without changing visibility or guest readiness', async t => {
  const { request, subscribe } = table(t);
  const host = await request('create', { name: 'Luz' });
  const guest = await join(request, host, 'Ari');
  const rename = roomName => request('rename', { ...auth(host), roomName });
  assert.equal(host.roomName, 'Luz’s Room');
  assert.equal(guest.roomName, host.roomName);
  await assert.rejects(request('rename', { ...auth(guest), roomName: 'Stars' }), { status: 403 });
  for (const bad of [null, 2, {}, '', '   ', '<b>', 'a\nb', 'x\u202ey', 'x\u2066y', '\ud800', '\u200b', '🌙'.repeat(41)])
    await assert.rejects(rename(bad), { status: 400 });
  assert.equal((await rename('🌙'.repeat(40))).roomName, '🌙'.repeat(40));
  assert.deepEqual(await request('browse', {}), { rooms: [] });
  await request('listing', { ...auth(host), listed: true });
  const before = await ready(request, guest);
  const updates = [];
  const sub = subscribe(auth(guest), next => updates.push(next), assert.fail);
  const named = await rename('  Cafe\u0301    &  "Stars"  ');
  sub.detach();
  assert.equal(named.roomName, 'Café & "Stars"');
  assert.equal(named.listed, true);
  assert.equal(named.revision, before.revision);
  assert.equal(named.players[1].ready, true);
  assert.deepEqual(updates.map(next => next.roomName), [named.roomName]);
  assert.deepEqual(await request('browse', {}), {
    rooms: [{ code: host.code, roomName: named.roomName, journey: '5/5', count: 2 }],
  });
  const started = await request('start', auth(host));
  assert.equal(started.roomName, named.roomName);
  await assert.rejects(rename('Too late'), { status: 409 });
});

test('When the host leaves, the default name follows the next host and chosen names persist', async t => {
  const { request } = table(t);
  for (const custom of [null, 'Aurora', 'Luz’s Room']) {
    const host = await request('create', { name: 'Luz' });
    const guest = await join(request, host, 'Ari');
    if (custom) await request('rename', { ...auth(host), roomName: custom });
    await request('listing', { ...auth(host), listed: true });
    await request('leave', auth(host));
    const inherited = await request('state', auth(guest));
    assert.equal(inherited.roomName, custom ?? 'Ari’s Room');
    assert.equal(inherited.listed, false);
    assert.deepEqual(await request('browse', {}), { rooms: [] });
  }
});

test('Full, offline and expired rooms disappear and a new host must opt in again', async t => {
  const { request, tick } = table(t, { idleMs: 40_000 });
  const count = async () => (await request('browse', {})).rooms.length;
  const host = await request('create', { name: 'Luz' });
  await request('listing', { ...auth(host), listed: true });
  const guest = await join(request, host, 'Ari');
  await join(request, host, 'Sol');
  const fourth = await join(request, host, 'Kai');
  assert.equal(await count(), 0);
  await request('leave', auth(fourth));
  assert.equal(await count(), 1);
  tick(30_000);
  await request('state', auth(guest));
  assert.equal(await count(), 0);
  await request('state', auth(host));
  assert.equal(await count(), 1);
  await request('leave', auth(host));
  assert.equal(await count(), 0);
  await request('listing', { ...auth(guest), listed: true });
  assert.equal(await count(), 1);
  tick(20_000);
  assert.equal(await count(), 1);
  tick(20_000);
  assert.equal(await count(), 0);
  await assert.rejects(request('state', auth(guest)), { status: 404 });
});

test('Starting a journey withdraws its listing through the next room setup', async t => {
  const { request } = table(t, { createMatch: () => ({
    view: () => ({ game: { phase: 'end' } }), ended: () => true,
  }) });
  const host = await request('create', { name: 'Luz' });
  const list = () => request('listing', { ...auth(host), listed: true });
  await list();
  assert.equal((await request('start', auth(host))).listed, false);
  await assert.rejects(list(), { status: 409 });
  assert.deepEqual(await request('browse', {}), { rooms: [] });
  assert.equal((await request('reset', auth(host))).listed, false);
  assert.deepEqual(await request('browse', {}), { rooms: [] });
});

test('Each guest must personally confirm before a multiplayer journey can start', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ana', requireReady: false });
  assert.equal(host.players[0].ready, true);
  const guest = await join(request, host, 'Bo');
  const third = await request('join', { code: host.code, name: 'Cy', ready: true });
  const start = () => request('start', { ...auth(host), ready: true, requireReady: false });
  assert.equal(third.players[2].ready, false);
  await assert.rejects(start(), { status: 409 });
  await assert.rejects(ready(request, host), { status: 403 });
  for (const value of ['true', 1, null, {}]) await assert.rejects(ready(request, guest, value), { status: 400 });
  const waiting = request('wait', { ...auth(host), version: third.version });
  const marked = await request('ready', { ...auth(guest), id: third.you, ready: true }, undefined, true);
  const update = await waiting;
  assert.deepEqual(marked, { version: update.version });
  assert.equal(update.players[1].ready, true);
  assert.equal(update.players[2].ready, false);
  assert.equal((await ready(request, guest)).version, update.version);
  await assert.rejects(start(), { status: 409 });
  await ready(request, third);
  await ready(request, guest, false);
  await assert.rejects(start(), { status: 409 });
  await ready(request, guest);
  assert.ok((await start()).match);
  await assert.rejects(ready(request, guest), { status: 409 });
});

test('Changing journey, seats or roster requires fresh confirmation, unlike listing and appearance', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ana' });
  const guest = await join(request, host, 'Bo');
  const journey = value => request('journey', { ...auth(host), journey: value });
  const assign = owner => request('assign', { ...auth(host), id: owner.you });
  const onlyHostReady = room => assert.ok(room.players.every(p => p.ready === (p.id === room.host)));
  await ready(request, guest);
  await request('listing', { ...auth(host), listed: true });
  await request('appearance', { ...auth(guest), seat: 1, look: 2 });
  assert.equal((await journey(host.journey)).players[1].ready, true);
  onlyHostReady(await journey('9/9'));
  await assert.rejects(request('start', auth(host)), { status: 409 });
  await ready(request, guest);
  const third = await join(request, host, 'Cy');
  onlyHostReady(third);
  await ready(request, guest);
  await ready(request, third);
  assert.equal((await assign(host)).players[1].ready, true);
  onlyHostReady(await assign(guest));
  const fourth = await join(request, host, 'Dee');
  await ready(request, guest);
  onlyHostReady(await request('remove', { ...auth(host), id: fourth.you }));
  await ready(request, guest);
  await ready(request, third);
  await request('leave', auth(host));
  const inherited = await request('state', auth(guest));
  assert.equal(inherited.host, guest.you);
  onlyHostReady(inherited);
  await assert.rejects(request('start', auth(guest)), { status: 409 });
  await ready(request, third);
  assert.ok((await request('start', auth(guest))).match);
});

test('Concurrent ready clicks allow cosmetic changes but reject outdated seat plans', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ana' });
  const guest = await join(request, host, 'Bo');
  const third = await join(request, host, 'Cy');
  const mark = (person, version) => request('ready', { ...auth(person), ready: true, version });
  await assert.rejects(mark(guest, guest.version), { status: 409 });
  await assert.rejects(mark(guest, third.version + 1), { status: 409 });
  await request('appearance', { ...auth(host), seat: 0, look: 2 });
  await mark(guest, third.version);
  const both = await mark(third, third.version);
  assert.ok(both.players.every(p => p.ready));
  await request('assign', { ...auth(host), id: guest.you });
  await assert.rejects(mark(third, both.version), { status: 409 });
});

test('Seat plans always place four travelers and separate repeated player names', () => {
  const ids = [0, 1, 2, 3];
  assert.deepEqual(travelerSeats([0]), [0, 0, 0, 0]);
  assert.deepEqual(travelerSeats([0, 1]), [0, 1, 0, 1]);
  assert.deepEqual(travelerSeats([0, 1, 2]), [0, 1, 0, 2]);
  assert.deepEqual(travelerSeats([0, 1, 2], 2), [2, 0, 2, 1]);
  assert.deepEqual(travelerSeats(ids), ids);
  assert.throws(() => travelerSeats([]));
  const players = ['Ana', 'Jules', 'Ana 1'].map((name, id) => ({ id, name }));
  assert.deepEqual(travelerNames(players, [0, 1, 0, 1]), ['Ana 1', 'Jules 1', 'Ana 2', 'Jules 2']);
  assert.equal(new Set(travelerNames(players, [0, 1, 0, 2])).size, 4);
});

test('One to four people can start a real match with four travelers and four unique starting Guides', async (t) => {
  const { request } = table(t);
  for (let count = 1; count <= 4; count++) {
    const host = await request('create', { name: 'Alex' });
    assert.match(host.code, /^[A-HJ-NP-Z2-9]{4}$/);
    assert.equal(host.you, host.host);
    const group = [host];
    while (group.length < count) group.push(await join(request, host, 'Guest ' + group.length));
    const ids = group.map((player) => player.you);
    const lobby = await request('state', auth(host));
    assert.deepEqual(lobby.seats, travelerSeats(ids));
    assert.equal(lobby.match, null);
    if (count === 3) {
      await assert.rejects(request('assign', { ...auth(group[1]), id: ids[2] }), { status: 403 });
      await request('assign', { ...auth(host), id: ids[1] });
    }
    if (count === 4) await assert.rejects(join(request, host, 'Extra'), { status: 409 });
    for (const guest of group.slice(1)) await ready(request, guest);
    const started = await request('start', auth(host));
    assert.deepEqual(started.seats, travelerSeats(ids, ids[1]));
    const { game, decision } = started.match;
    assert.equal(game.phase, 'spread');
    assert.equal(decision, 0);
    assert.equal(game.p.length, 4);
    assert.ok(game.p.every((p) => p.h.length === 1 && !p.x));
    assert.equal(new Set(game.p.map((p) => p.h[0])).size, 4);
    assert.equal(new Set(game.p.map((p) => p.name)).size, 4);
    assert.ok(game.spread.every((v) => v === -1));
    assert.ok(Object.values(game.slot).every((v) => v === -1));
    assert.deepEqual(game.map, {});
    await assert.rejects(join(request, host, 'Latecomer'), { status: 409 });
    const leader = group.find((player) => started.seats[0] === player.you);
    const opened = await request('act', action(leader, started.revision, 'reveal', 3));
    assert.equal(opened.match.game.phase, 'before');
    assert.equal(opened.match.game.revealed.length, 1);
    for (const viewer of group) {
      const view = await request('state', auth(viewer));
      assert.deepEqual(view.match, opened.match);
      for (const player of group) assert.ok(!JSON.stringify(view).includes(player.token));
    }
  }
});

test('Only the current controller can change each seat in every lobby and match lineup', async t => {
  const { request } = table(t);
  // Exercise all three choices of the player who controls two travelers in a trio.
  for (const [count, extra] of [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [4, 0]]) {
    const host = await request('create', { name: 'Host' });
    const players = [host];
    while (players.length < count) players.push(await join(request, host, 'Guest ' + players.length));
    if (extra) await request('assign', { ...auth(host), id: players[extra].you });
    for (const guest of players.slice(1)) await ready(request, guest);
    const seats = travelerSeats(players.map(p => p.you), players[extra].you);
    for (const phase of ['state', 'start']) {
      const before = await request(phase, auth(host));
      assert.deepEqual(before.seats, seats);
      const expected = seats.map((_, i) => phase === 'state' ? i : 3 - i);
      for (const player of players) {
        for (const [seat, owner] of seats.entries()) {
          const change = request('appearance', { ...auth(player), seat, look: expected[seat] });
          if (owner === player.you) await change;
          else await assert.rejects(change, { status: 403 });
        }
      }
      for (const player of players) {
        const after = await request('state', auth(player));
        assert.deepEqual(after.looks, expected);
        assert.equal(after.version, before.version + 4);
        assert.equal(after.revision, before.revision);
      }
    }
  }
});

test('Only an owner can share a validated look, visible to their room independently of the turn', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ana' });
  const guest = await join(request, host, 'Bo');
  const other = await request('create', { name: 'Bo' });
  const change = (player, seat, look) => request('appearance', { ...auth(player), seat, look });
  const colors = n => Array(n).fill('#abcdef');
  const look = { version: 1, name: 'Nova', hairStyle: 'braids', accessory: null,
    cloak: colors(5), scarf: colors(4), skin: colors(4), hair: colors(5) };
  await assert.rejects(change({ ...guest, token: other.token }, 1, look), { status: 401 });
  await assert.rejects(change(host, 1, look), { status: 403 });
  for (const seat of ['1', -1, 1.5, 4]) await assert.rejects(change(guest, seat, look), { status: 400 });
  for (const bad of [-1, 2.5, 4, '0', null, [], { ...look, name: 'Astronaut' },
    { ...look, extra: 'no' }, { ...look, skin: ['bad'] }, { ...look, accessory: {} }])
    await assert.rejects(change(guest, 1, bad), { status: 400 });
  assert.equal((await request('state', auth(host))).version, guest.version);
  const pending = request('wait', { ...auth(host), version: guest.version });
  const updated = await change(guest, 1, look);
  const canonical = JSON.parse(JSON.stringify(look).replaceAll('#abcdef', '#ABCDEF'));
  assert.deepEqual(updated.looks, [null, canonical, null, null]);
  assert.deepEqual((await pending).looks, updated.looks);
  assert.deepEqual((await request('state', auth(other))).looks, [null, null, null, null]);
  assert.deepEqual(await change(guest, 1, canonical), updated);
  await ready(request, guest);
  const started = await request('start', auth(host));
  assert.deepEqual(started.looks, updated.looks);
  assert.deepEqual(started.match.game.p.map(p => p.name), ['Ana 1', 'Bo 1', 'Ana 2', 'Bo 2']);
  assert.deepEqual(started.players.map(p => p.name), ['Ana', 'Bo']);
  const changed = await change(guest, 3, 0);
  assert.equal(changed.revision, started.revision);
  assert.equal(changed.version, started.version + 1);
  assert.deepEqual(changed.match, started.match);
  assert.deepEqual(changed.looks, [null, canonical, null, 0]);
  const opened = await request('act', action(host, started.revision, 'reveal', 0));
  assert.deepEqual(opened.looks, changed.looks);
  assert.deepEqual((await change(guest, 1, 2)).looks, [null, 2, null, 0]);
});

test('Room defaults stay on their seats while personal choices follow their owners', async t => {
  const { request } = table(t);
  const colors = n => Array(n).fill('#ABCDEF');
  const design = { version: 1, name: 'Aster', hairStyle: 'braids', accessory: null,
    cloak: colors(5), scarf: colors(4), skin: colors(4), hair: colors(5) };
  const looks = [design, 0, 1, { ...design, hairStyle: 'bun' }];
  const host = await request('create', { name: 'Ada', looks });
  assert.deepEqual(host.looks, looks);
  assert.equal((await request('appearance', { ...auth(host), seat: 0, look: design })).version, host.version);
  const guest = await request('join', { code: host.code, name: 'Bea', looks: [0, 0, 0, 0] });
  assert.deepEqual(guest.looks, looks);
  await assert.rejects(request('appearance', { ...auth(guest), seat: 0, look: 2 }), { status: 403 });
  const custom = { ...design, name: 'Nova', hairStyle: 'bob' };
  await request('appearance', { ...auth(guest), seat: 1, look: custom });
  const third = await join(request, host, 'Cy');
  assert.deepEqual(third.looks, [design, custom, 1, looks[3]]);
  const moved = await request('assign', { ...auth(host), id: guest.you });
  assert.deepEqual(moved.looks, [custom, 0, 1, looks[3]]);
  const restored = await request('remove', { ...auth(host), id: guest.you });
  assert.deepEqual(restored.looks, looks);
  await request('remove', { ...auth(host), id: third.you });
  const solo = await request('start', auth(host));
  assert.deepEqual(solo.looks, looks);
  assert.deepEqual(solo.match.game.p.map(p => p.name), ['Ada 1', 'Ada 2', 'Ada 3', 'Ada 4']);
  assert.deepEqual((await request('create', { name: 'Ada' })).looks, [null, null, null, null]);
});

test('Room creation validates all four initial looks before reserving a room', async t => {
  const { request } = table(t, { capacity: 1 });
  for (const looks of [null, '1234', [0], [0, 1, 2, 3, 0], [0, 1, 2, 4], [0, 1, 2, { name: 'Bad' }]]) {
    await assert.rejects(request('create', { name: 'Ada', looks }), { status: 400 });
  }
  const host = await request('create', { name: 'Ada', looks: [1, 3, 2, 0] });
  assert.deepEqual(host.looks, [1, 3, 2, 0]);
});

test('Lobby appearances follow each owner in order and never transfer to a new controller', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ana' });
  const change = (player, seat, look) => request('appearance', { ...auth(player), seat, look });
  await change(host, 0, 3);
  await change(host, 1, 0);
  const guest = await join(request, host, 'Bo');
  assert.deepEqual(guest.looks, [3, null, 0, null]);
  await change(guest, 1, 2);
  const third = await join(request, host, 'Cy');
  await change(third, 3, 1);
  const moved = await request('assign', { ...auth(host), id: third.you });
  assert.deepEqual(moved.looks, [1, 3, null, 2]);
  await assert.rejects(change(host, 0, 1), { status: 403 });
  const remaining = await request('remove', { ...auth(host), id: guest.you });
  assert.deepEqual(remaining.looks, [3, 1, null, null]);
  await change(host, 2, 0);
  await change(third, 3, 2);
  await ready(request, third);
  await request('start', auth(host));
  await request('leave', auth(host));
  const solo = await request('state', auth(third));
  assert.deepEqual(solo.seats, Array(4).fill(third.you));
  assert.deepEqual(solo.looks, [null, 1, null, 2]);
  await assert.rejects(change(host, 0, 3), { status: 401 });
  assert.deepEqual((await change(third, 0, 3)).looks, [3, 1, null, 2]);
});

test('Only the assigned player can act and the server rejects duplicate or invalid actions', async (t) => {
  const { request } = table(t);
  const host = await request('create', { name: 'Bea' });
  const guest = await join(request, host, 'Tara');
  await assert.rejects(request('start', auth(guest)), { status: 403 });
  await assert.rejects(request('assign', { ...auth(host), id: host.you }), { status: 409 });
  await ready(request, guest);
  const started = await request('start', auth(host));
  const revision = started.revision;
  await assert.rejects(request('start', auth(host)), { status: 409 });
  await assert.rejects(request('reset', auth(host)), { status: 409 });
  await assert.rejects(request('remove', { ...auth(host), id: guest.you }), { status: 403 });
  await assert.rejects(request('act', action(guest, revision, 'reveal', 1)), { status: 403 });
  await assert.rejects(request('act', action(host, revision, 'reveal', 12)), { status: 409 });
  await assert.rejects(request('act', action(host, revision, 'preset', 2)), { status: 409 });
  await assert.rejects(request('act', action(host, undefined, 'reveal', 2)), { status: 409 });
  const reveal = action(host, revision, 'reveal', 2);
  const [first, duplicate] = await Promise.allSettled([request('act', reveal), request('act', reveal)]);
  assert.equal(first.status, 'fulfilled');
  assert.equal(duplicate.reason.status, 409);
  await assert.rejects(request('act', action(host, revision + 1, 'roll', 6, 1)), { status: 409 });
  const after = await request('act', action(host, revision + 1, 'roll'));
  assert.equal(after.revision, revision + 2);
  assert.equal(after.match.castIndex, 2);
  assert.equal(after.match.game.turn, 1);
  const { dice, revealed, p } = after.match.game;
  const needsReroll = dice[0] === 6 && revealed.includes(7) && !p[0].h.includes(6);
  assert.equal(after.match.game.phase, needsReroll ? 'oppression' : 'after');
  assert.equal(after.match.game.p[0].x, 0);
  assert.ok(after.match.game.dice.every((die) => die >= 1 && die <= 6));
});

test('A lost join receipt can be retried in a full room without reseating, resetting readiness or revealing the retry key', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ada' });
  const data = { code: host.code, name: 'Luz', joinRetry: 'ab'.repeat(32) };
  await request('listing', { ...auth(host), listed: true });
  for (const invalid of [null, 123, 'x', 'zz'.repeat(32)])
    await assert.rejects(request('join', { ...data, joinRetry: invalid }), { status: 400 });
  const guest = await request('join', data);
  const current = await request('state', auth(host));
  for (const view of [current, await request('browse', {})]) {
    assert.ok(!JSON.stringify(view).includes(data.joinRetry));
    assert.ok(!JSON.stringify(view).includes(guest.token));
  }
  assert.ok(!JSON.stringify(guest).includes(data.joinRetry));
  await assert.rejects(request('join', { ...data, name: 'Kai' }), { status: 409 });
  await assert.rejects(request('join', { ...data, joinRetry: 'ef'.repeat(32) }), { status: 409 });
  const third = await join(request, host, 'Kai');
  const fourth = await join(request, host, 'Nova');
  for (const person of [guest, third, fourth]) await ready(request, person);
  const before = await request('state', auth(guest));
  assert.deepEqual(await request('join', data), { ...before, token: guest.token });
  await request('start', auth(host));
  const playing = await request('state', auth(guest));
  assert.deepEqual(await request('join', data), { ...playing, token: guest.token });
});

test('Reusing a join request after removal never restores the old credentials', async t => {
  const { request } = table(t);
  const host = await request('create', { name: 'Ada' });
  const data = { code: host.code, name: 'Luz', joinRetry: 'ab'.repeat(32) };
  const guest = await request('join', data);
  await request('remove', { ...auth(host), id: guest.you });
  const next = await request('join', data);
  assert.notEqual(next.you, guest.you);
  assert.notEqual(next.token, guest.token);
  await assert.rejects(request('state', auth(guest)), { status: 401 });
});

test('Session tokens bind to one room only, removed sessions cannot rejoin by token', async (t) => {
  const { request } = table(t);
  const a = await request('create', { name: '  Ana  María ' });
  const b = await request('create', { name: 'Same browser' });
  assert.equal(a.players[0].name, 'Ana María');
  assert.notEqual(a.code, b.code);
  await assert.rejects(request('state', { code: a.code, token: b.token }), { status: 401 });
  await assert.rejects(request('state', { code: a.code, token: a.you }), { status: 401 });
  await assert.rejects(request('state', { code: a.code }), { status: 401 });
  await assert.rejects(join(request, a, 'ana Mari\u0301a'), { status: 409 });
  const guest = await join(request, { code: a.code.toLowerCase() }, 'Guest');
  await assert.rejects(request('remove', { ...auth(guest), id: a.you }), { status: 403 });
  const waiting = request('wait', { ...auth(guest), version: guest.version });
  const remaining = await request('remove', { ...auth(a), id: guest.you });
  assert.deepEqual(remaining.seats, Array(4).fill(a.you));
  await assert.rejects(waiting, { status: 401 });
  await assert.rejects(request('state', auth(guest)), { status: 401 });
  await request('leave', auth(a));
  await assert.rejects(request('state', auth(a)), { status: 404 });
  assert.equal((await request('state', auth(b))).code, b.code);
});

test('Disconnect, resume and host takeover preserve the board and all seated players', async (t) => {
  const { request, tick } = table(t);
  const host = await request('create', { name: 'Rob' });
  const guest = await join(request, host, 'May');
  const friend = await join(request, host, 'Léa');
  const other = await join(request, host, 'Paz');
  for (const player of [guest, friend, other]) await ready(request, player);
  const start = await request('start', auth(host));
  tick(31_000);
  const interrupted = await request('state', auth(guest));
  assert.ok(!interrupted.players[0].online && !interrupted.players[0].canRemove);
  await assert.rejects(request('remove', { ...auth(guest), id: host.you }), { status: 403 });
  const resumed = await request('state', auth(host));
  assert.ok(resumed.players[0].online);
  assert.equal(start.revision, resumed.revision);
  assert.deepEqual(start.match, resumed.match);
  tick(60_000);
  const vacant = await request('state', auth(guest));
  assert.ok(vacant.players[0].canRemove);
  const updated = await request('remove', { ...auth(guest), id: host.you });
  assert.equal(updated.host, guest.you);
  assert.deepEqual(updated.seats, [friend.you, guest.you, friend.you, other.you]);
  assert.deepEqual(updated.match, start.match);
  await assert.rejects(request('state', auth(host)), { status: 401 });
  await assert.rejects(request('act', action(friend, start.revision, 'reveal', 0)), { status: 409 });
  // Other is still away, even though the deciding traveler has returned.
  await assert.rejects(request('act', action(friend, updated.revision, 'reveal', 0)), { status: 409 });
  await request('state', auth(other));
  const active = await request('act', action(friend, updated.revision, 'reveal', 0));
  await request('leave', auth(friend));
  const two = await request('state', auth(guest));
  assert.equal(two.seats.filter((id) => id === guest.you).length, 2);
  assert.deepEqual(two.match, active.match);
  await request('leave', auth(other));
  const solo = await request('state', auth(guest));
  assert.deepEqual(solo.seats, Array(4).fill(guest.you));
  assert.deepEqual(solo.match, active.match);
});

test('A departing player leaves their pending decision to the new controller', async (t) => {
  // Deal a known spread so the first reveal always permits a gift.
  const { request } = table(t, { createMatch(names) {
    const game = createMatch(names).view().game;
    game.spread = Array.from({ length: 12 }, (_, i) => i);
    game.map = { 1: 8, 2: 9, 3: 10, 4: 11, '-1': 0, '-2': 1, '-3': 2, '-4': 3 };
    game.p.forEach((p, i) => { p.h = [i]; });
    game.slot = { '-1': 4, '-2': 5, '-3': 6, '-4': 7, '-5': 8 };
    return createMatch(names, game);
  } });
  const a = await request('create', { name: 'A' });
  const b = await join(request, a, 'B');
  await ready(request, b);
  const started = await request('start', auth(a));
  const opening = await request('act', action(a, started.revision, 'reveal', 0));
  const game = opening.match.game;
  const gift = await request('act', action(a, opening.revision, 'give', 1, game.p[0].h[0], false));
  assert.equal(gift.match.prompt.kind, 'gift');
  assert.equal(gift.match.decision, 1);
  await assert.rejects(request('act', action(a, gift.revision, 'respond', true)), { status: 403 });
  await request('leave', auth(b));
  const after = await request('state', auth(a));
  assert.deepEqual(after.match.prompt, gift.match.prompt);
  const accepted = await request('act', action(a, after.revision, 'respond', true));
  assert.equal(accepted.match.prompt, null);
  assert.equal(accepted.match.game.p[1].h.length, 2);
});

test('The current host can return a finished group to the lobby', async (t) => {
  const { request } = table(t, { createMatch: () => ({
    view: () => ({ game: { phase: 'end' } }), ended: () => true,
  }) });
  const a = await request('create', { name: 'A' });
  const b = await join(request, a, 'B');
  await ready(request, b);
  await request('start', auth(a));
  await assert.rejects(request('reset', auth(b)), { status: 403 });
  const replay = await request('reset', auth(a));
  assert.equal(replay.match, null);
  assert.deepEqual(replay.seats, [a.you, b.you, a.you, b.you]);
  assert.equal(replay.players[0].ready, true);
  assert.equal(replay.players[1].ready, false);
  await assert.rejects(request('start', auth(a)), { status: 409 });
  await ready(request, b);
  assert.equal((await request('start', auth(a))).revision, replay.revision + 1);
});

test('Expired lobbies free capacity and disconnected lobby members can reconnect', async (t) => {
  const { request, tick } = table(t, { capacity: 1, idleMs: 120_000 });
  const a = await request('create', { name: 'X' });
  await assert.rejects(request('create', { name: 'No room' }), { status: 503 });
  const b = await join(request, a, 'Y');
  await ready(request, b);
  tick(30_000);
  await assert.rejects(request('start', auth(a)), { status: 409, message: /reconnect/ });
  await request('state', auth(b));
  await request('start', auth(a));
  tick(120_000);
  await assert.rejects(request('state', auth(a)), { status: 404 });
  await request('create', { name: 'New room' });
});

test('Long polls wake on game changes, time out, and release resources on disconnect or server stop', async (t) => {
  const { request, shutdown } = table(t, { waitMs: 50 });
  const a = await request('create', { name: 'Alex' });
  const wait = (version, signal) => request('wait', { ...auth(a), version }, signal);
  const first = wait(a.version);
  const started = await request('start', auth(a));
  assert.deepEqual(await first, started);
  assert.deepEqual(await wait(a.version), started);
  assert.deepEqual(await wait(started.version), { version: started.version });
  for (let i = 0; i < 5; i++) {
    const controller = new AbortController();
    const pending = wait(started.version, controller.signal);
    controller.abort();
    await pending;
  }
  const pending = wait(started.version);
  shutdown();
  await assert.rejects(pending, { status: 503 });
});

test('HTTP room API uses POST JSON, limits input and never serves private room files', async (t) => {
  const server = createApp({ waitMs: 30 });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => server.close());
  const root = 'http://127.0.0.1:' + server.address().port + '/';
  const post = (route, body, type = 'application/json') => fetch(root + 'api/' + route, {
    method: 'POST', headers: { 'Content-Type': type },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  for (const resource of ['rooms.js', 'match.js']) assert.equal((await fetch(root + resource)).status, 404);
  assert.equal((await fetch(root + 'api/create')).status, 405);
  assert.equal((await post('create', {}, 'text/plain')).status, 415);
  assert.equal((await post('create', '{bad')).status, 400);
  assert.equal((await post('create', { name: 'x'.repeat(9000) })).status, 413);
  for (const name of ['', '<b>bad</b>', 'a'.repeat(17), 'hi\u0000', null])
    assert.equal((await post('create', { name })).status, 400);
  const response = await post('create', { name: 'Zoe' });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const a = await response.json();
  const b = await (await post('join', { code: a.code, name: 'Max' })).json();
  assert.equal((await post('start', auth(a))).status, 409);
  assert.equal((await post('ready', { ...auth(b), ready: true })).status, 200);
  const started = await (await post('start', auth(a))).json();
  const poll = await post('wait', { ...auth(b), version: b.version });
  assert.equal(poll.status, 200);
  assert.deepEqual((await poll.json()).match, started.match);
  const revealed = await post('act', action(a, started.revision, 'reveal', 0));
  assert.equal((await revealed.json()).match.game.phase, 'before');
  const refused = await post('act', action(b, started.revision, 'roll'));
  assert.equal(refused.status, 409);
  assert.ok((await refused.json()).error);
});

test('Room seats reject invisible-only names and allow joined characters in visible names', async t => {
  const { request } = table(t);
  for (const name of ['\u200b', '\u200c \u200d', '\ufe0f', '\u3164'])
    await assert.rejects(request('create', {name}), {status:400});
  const host = await request('create', {name:'Moon 🌙'});
  await assert.rejects(join(request, host, '\u200d'), {status:400});
  const guest = await join(request, host, '👩‍🚀');
  assert.equal(guest.players[1].name, '👩‍🚀');
});

test('Only the last disconnected socket holds the journey and the same seat can return', async t => {
  const rooms = createRooms();
  t.after(rooms.shutdown);
  const request = rooms.request;
  const host = await request('create',{name:'Ada'});
  const guest = await join(request,host,'Luz');
  await ready(request,guest);
  const game = await request('start',auth(host));
  const a = rooms.subscribe(auth(guest),()=>{},()=>{});
  const b = rooms.subscribe(auth(guest),()=>{},()=>{});
  a.detach(true);
  assert.equal((await request('state',auth(host))).version,game.version);
  b.detach(true);
  const held = await request('state',auth(host));
  assert.equal(held.players[1].online,false);
  assert.equal(held.revision,game.revision);
  await assert.rejects(request('act',action(host,game.revision,'reveal',0)),{status:409});
  const back = await request('state',auth(guest));
  assert.equal(back.players[1].online,true);
  assert.deepEqual(back.match,game.match);
  await request('act',action(host,back.revision,'reveal',0));
});
