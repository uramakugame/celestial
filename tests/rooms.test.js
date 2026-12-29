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

function table(t, options = {}) {
  let clock = 0;
  const rooms = createRooms({ now: () => clock, ...options });
  t.after(rooms.shutdown);
  return { ...rooms, tick: (ms) => { clock += ms; } };
}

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
  const started = await request('start', auth(host));
  assert.deepEqual(started.looks, updated.looks);
  const changed = await change(guest, 3, 0);
  assert.equal(changed.revision, started.revision);
  assert.equal(changed.version, started.version + 1);
  assert.deepEqual(changed.match, started.match);
  assert.deepEqual(changed.looks, [null, canonical, null, 0]);
  const opened = await request('act', action(host, started.revision, 'reveal', 0));
  assert.deepEqual(opened.looks, changed.looks);
  assert.deepEqual((await change(guest, 1, 2)).looks, [null, 2, null, 0]);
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
  await request('start', auth(a));
  await assert.rejects(request('reset', auth(b)), { status: 403 });
  const replay = await request('reset', auth(a));
  assert.equal(replay.match, null);
  assert.deepEqual(replay.seats, [a.you, b.you, a.you, b.you]);
  assert.equal((await request('start', auth(a))).revision, replay.revision + 1);
});

test('Expired lobbies free capacity and disconnected lobby members can reconnect', async (t) => {
  const { request, tick } = table(t, { capacity: 1, idleMs: 120_000 });
  const a = await request('create', { name: 'X' });
  await assert.rejects(request('create', { name: 'No room' }), { status: 503 });
  const b = await join(request, a, 'Y');
  tick(30_000);
  await assert.rejects(request('start', auth(a)), { status: 409 });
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
