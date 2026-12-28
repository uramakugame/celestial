const test = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { io } = require('socket.io-client');
const { createApp } = require('../server');
const { roomUpdate } = require('../realtime');

async function table(t, options) {
  const app = createApp(options);
  app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const url = 'http://127.0.0.1:' + app.address().port;
  const clients = [];
  t.after(() => {
    for (const client of clients) client.disconnect();
    app.close();
  });
  return async (transport = 'websocket') => {
    const socket = io(url, { transports: [transport], forceNew: true, reconnection: false });
    clients.push(socket);
    await once(socket, 'connect');
    const send = (command, data = {}) => socket.timeout(3000).emitWithAck('room', command, data);
    return { socket, send };
  };
}
const auth = ({code, token}) => ({code, token});
const reveal = { revision: 1, action: { name: 'reveal', args: [0] } };

test('A socket is bound to one seat, with one update per action and full state on reconnect',
    { timeout: 10000 }, async t => {
  const connect = await table(t);
  const host = await connect(), guest = await connect('polling');
  const a = await host.send('create', { name: 'Ana' });
  const events = [];
  host.socket.on('state', next => events.push(next));
  const b = await guest.send('join', { code: a.code, name: 'Bea' });
  assert.equal((await guest.send('start', auth(a))).status, 403);
  const start = once(guest.socket, 'state');
  assert.deepEqual(await host.send('start'), {version: 3});
  const [view] = await start;
  assert.equal(view.you, b.you);
  assert.equal(view.match.game.spread.every(id => id === -1), true);
  assert.equal(view.match.game.slot[-1], -1);
  assert.equal(JSON.stringify(view).includes(a.token), false);
  assert.equal((await guest.send('act', { ...auth(a), ...reveal })).status, 403);
  const opening = once(guest.socket, 'state');
  assert.deepEqual(await host.send('act', reveal), {version: 4});
  const [opened] = await opening;
  assert.equal(opened.base, 3);
  assert.equal(opened.match.game.log.length, 1);
  assert.equal(opened.logLength, 2);
  assert.equal((await host.send('act', reveal)).status, 409);
  assert.deepEqual(events.map(e => e.version), [2, 3, 4]);
  assert.ok(events.every(e => e.you === a.you && !e.token && !JSON.stringify(e).includes(b.token)));
  guest.socket.disconnect();
  await host.send('act', {revision: 2, action: {name: 'roll', args: []}});
  const again = await connect();
  assert.equal((await again.send('state', {code: b.code, token: b.you})).status, 401);
  const resumed = await again.send('state', auth(b));
  assert.equal(resumed.you, b.you);
  assert.equal(resumed.revision, 3);
  assert.equal(resumed.base, undefined);
  assert.deepEqual(resumed.match, (await host.send('state')).match);
  assert.equal(resumed.match.game.log.length >= 3, true);
  const takeover = once(host.socket, 'state');
  assert.deepEqual(await again.send('leave'), {left: true});
  const [solo] = await takeover;
  assert.deepEqual(solo.seats, Array(4).fill(a.you));
  assert.equal((await again.send('state', auth(b))).status, 401);
});

test('Removal revokes the subscription and presence updates omit unchanged game data',
    { timeout: 10000 }, async t => {
  let clock = 0;
  const connect = await table(t, { now: () => clock });
  const host = await connect(), guest = await connect();
  const a = await host.send('create', { name: 'Ana' });
  const b = await guest.send('join', { code: a.code, name: 'Bea' });
  await host.send('start');
  clock = 61000;
  const presence = once(host.socket, 'state');
  await host.send('state');
  const [change] = await presence;
  assert.equal(change.base, 3);
  assert.equal(Object.hasOwn(change, 'match'), false);
  assert.equal(change.players[1].canRemove, true);
  const evicted = once(guest.socket, 'evicted');
  assert.deepEqual(await host.send('remove', {id: b.you}), {version: 5});
  const [error] = await evicted;
  assert.equal(error.status, 401);
  assert.equal((await guest.send('state', auth(b))).status, 401);
});

test('Log updates preserve duplicates and the 200-entry limit, with a full fallback if history differs', () => {
  const view = (version, log) => ({ version, revision: version, match: {game: { log }} });
  const before = Array.from({length: 200}, (_, i) => [200 - i, 'Action']);
  for (const log of [before, [[201, 'New'], ...before.slice(0, 199)],
    [[201, 'Again'], [201, 'Again'], ...before.slice(0, 198)]]) {
    const delta = roomUpdate(view(1, before), view(2, log));
    assert.equal(delta.base, 1);
    assert.equal(delta.match.game.log.length <= 2, true);
    assert.deepEqual(delta.match.game.log.concat(before).slice(0, delta.logLength), log);
  }
  const changed = view(2, [before[0], ...before.slice(2), [1, 'Elsewhere']]);
  assert.deepEqual(roomUpdate(view(1, before), changed), changed);
});
