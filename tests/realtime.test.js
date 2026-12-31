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

test('A host rename reaches the guest without broadcasting the host token', { timeout: 10000 }, async t => {
  const connect = await table(t);
  const host = await connect(), guest = await connect('polling');
  const a = await host.send('create', { name: 'Ana' });
  const b = await guest.send('join', { code: a.code, name: 'Bea' });
  assert.equal(b.roomName, 'Ana’s Room');
  assert.equal((await guest.send('rename', { ...auth(a), roomName: 'Other' })).status, 403);
  const update = once(guest.socket, 'state');
  const receipt = await host.send('rename', { roomName: 'Aurora' });
  const [view] = await update;
  assert.deepEqual(receipt, { version: view.version });
  assert.equal(view.roomName, 'Aurora');
  assert.equal(view.listed, false);
  assert.equal(view.you, b.you);
  assert.ok(!JSON.stringify(view).includes(a.token));
});

test('Each guest controls their own readiness and the host must wait for everyone',
    { timeout: 10000 }, async t => {
  const connect = await table(t);
  const host = await connect(), guest = await connect(), other = await connect('polling');
  const { code } = await host.send('create', { name: 'Ana' });
  const b = await guest.send('join', { code, name: 'Bea' });
  const c = await other.send('join', { code, name: 'Cam' });
  const ready = view => [b.you, c.you].map(id => view.players.find(p => p.id === id).ready);
  assert.deepEqual(ready(c), [false, false]);
  assert.equal((await host.send('start')).status, 409);
  // Supplied seat information cannot override the guest's socket identity.
  assert.equal((await host.send('ready', { ...auth(b), id: b.you, ready: true })).status, 403);
  assert.deepEqual(await guest.send('ready', { ...auth(c), id: c.you, ready: true }), { version: 4 });
  assert.deepEqual(ready(await host.send('state')), [true, false]);
  assert.deepEqual(await guest.send('ready', { ready: true }), { version: 4 });
  assert.equal((await host.send('start')).status, 409);
  assert.deepEqual(await other.send('ready', { ready: true }), { version: 5 });
  assert.deepEqual(await guest.send('ready', { ready: false }), { version: 6 });
  assert.deepEqual(ready(await other.send('state')), [false, true]);
  assert.equal((await host.send('start')).status, 409);
  assert.deepEqual(await guest.send('ready', { ready: true }), { version: 7 });
  assert.deepEqual(await host.send('start'), { version: 8 });
  assert.equal((await guest.send('ready', { ready: false })).status, 409);
});

test('A socket is bound to one seat, with one update per action and full state on reconnect',
    { timeout: 10000 }, async t => {
  const connect = await table(t);
  const host = await connect(), guest = await connect('polling');
  const a = await host.send('create', { name: 'Ana' });
  const events = [];
  host.socket.on('state', next => events.push(next));
  const b = await guest.send('join', { code: a.code, name: 'Bea' });
  assert.equal((await guest.send('start', auth(a))).status, 403);
  assert.deepEqual(await guest.send('ready', { ready: true }), { version: 3 });
  const start = once(guest.socket, 'state');
  assert.deepEqual(await host.send('start'), {version: 4});
  const [view] = await start;
  assert.equal(view.you, b.you);
  assert.equal(view.match.game.spread.every(id => id === -1), true);
  assert.equal(view.match.game.slot[-1], -1);
  assert.equal(JSON.stringify(view).includes(a.token), false);
  assert.equal((await guest.send('act', { ...auth(a), ...reveal })).status, 403);
  const opening = once(guest.socket, 'state');
  assert.deepEqual(await host.send('act', reveal), {version: 5});
  const [opened] = await opening;
  assert.equal(opened.base, 4);
  assert.equal(opened.match.game.log.length, 1);
  assert.equal(opened.logLength, 2);
  assert.equal((await host.send('act', reveal)).status, 409);
  assert.deepEqual(events.map(e => e.version), [2, 3, 4, 5]);
  assert.equal(events[1].players.find(p => p.id === b.you).ready, true);
  assert.ok(events.every(e => e.you === a.you && !e.token && !JSON.stringify(e).includes(b.token)));
  const pause = once(host.socket, 'state');
  guest.socket.disconnect();
  const [away] = await pause;
  assert.equal(away.players.find(p => p.id === b.you).online, false);
  const roll = {revision: 2, action: {name: 'roll', args: []}};
  assert.equal((await host.send('act', roll)).status, 409);
  const again = await connect();
  assert.equal((await again.send('state', {code: b.code, token: b.you})).status, 401);
  const resumed = await again.send('state', auth(b));
  assert.equal(resumed.you, b.you);
  assert.equal(resumed.revision, 2);
  assert.equal(resumed.base, undefined);
  assert.deepEqual(resumed.match, (await host.send('state')).match);
  await host.send('act', roll);
  const rolled = await again.send('state');
  assert.equal(rolled.revision, 3);
  assert.equal(rolled.match.game.log.length >= 3, true);
  const takeover = once(host.socket, 'state');
  assert.deepEqual(await again.send('leave'), {left: true});
  const [solo] = await takeover;
  assert.deepEqual(solo.seats, Array(4).fill(a.you));
  assert.equal((await again.send('state', auth(b))).status, 401);
});

test('Both clients see room appearances, reconnect restores them and game deltas skip unchanged looks',
    { timeout: 10000 }, async t => {
  const connect = await table(t);
  const host = await connect(), guest = await connect('polling');
  const a = await host.send('create', { name: 'Ana' });
  const join = once(host.socket, 'state');
  const b = await guest.send('join', { code: a.code, name: 'Bo' });
  await join;
  const colors = n => Array(n).fill('#AABBCC');
  const look = { version: 1, name: 'Star', hairStyle: 'bob', accessory: null,
    cloak: colors(5), scarf: colors(4), skin: colors(4), hair: colors(5) };
  assert.equal((await host.send('appearance', { ...auth(b), seat: 1, look })).status, 403);
  const inLobby = once(host.socket, 'state');
  assert.deepEqual(await guest.send('appearance', { seat: 1, look }), { version: 3 });
  assert.deepEqual((await inLobby)[0].looks, [null, look, null, null]);
  assert.deepEqual(await guest.send('ready', { ready: true }), { version: 4 });
  const start = once(guest.socket, 'state');
  await host.send('start');
  const [initial] = await start;
  assert.deepEqual(initial.looks, [null, look, null, null]);
  const events = [host, guest].map(c => once(c.socket, 'state'));
  assert.deepEqual(await guest.send('appearance', { seat: 3, look: 0 }), { version: 6 });
  for (const [delta] of await Promise.all(events)) {
    assert.equal(delta.base, initial.version);
    assert.equal(delta.revision, initial.revision);
    assert.deepEqual(delta.looks, [null, look, null, 0]);
    assert.equal(Object.hasOwn(delta, 'match'), false);
  }
  const opening = once(guest.socket, 'state');
  assert.deepEqual(await host.send('act', reveal), { version: 7 });
  const [delta] = await opening;
  assert.equal(delta.base, 6);
  assert.equal(Object.hasOwn(delta, 'looks'), false);
  const paused = once(host.socket, 'state');
  guest.socket.disconnect();
  await paused;
  const reconnected = await connect();
  const full = await reconnected.send('state', auth(b));
  assert.deepEqual(full.looks, [null, look, null, 0]);
  assert.equal(full.version, 9);
  assert.equal(full.revision, 2);
  assert.equal(full.base, undefined);
});

test('Removal revokes the subscription and presence updates omit unchanged game data',
    { timeout: 10000 }, async t => {
  let clock = 0;
  const connect = await table(t, { now: () => clock });
  const host = await connect(), guest = await connect();
  const a = await host.send('create', { name: 'Ana' });
  const b = await guest.send('join', { code: a.code, name: 'Bea' });
  await guest.send('ready', { ready: true });
  await host.send('start');
  clock = 61000;
  const presence = once(host.socket, 'state');
  await host.send('state');
  const [change] = await presence;
  assert.equal(change.base, 4);
  assert.equal(Object.hasOwn(change, 'match'), false);
  assert.equal(change.players[1].canRemove, true);
  const evicted = once(guest.socket, 'evicted');
  assert.deepEqual(await host.send('remove', {id: b.you}), {version: 6});
  const [error] = await evicted;
  assert.equal(error.status, 401);
  assert.equal((await guest.send('state', auth(b))).status, 401);
});

test('Reactions are off-turn, scoped to a player’s current seats and invisible to state and logs',
    { timeout: 10000 }, async t => {
  let clock = 0;
  const connect = await table(t, { now: () => clock });
  const host = await connect(), guest = await connect('polling'), other = await connect();
  const a = await host.send('create', {name: 'Ana'});
  const hostSaw = [], guestSaw = [], otherSaw = [];
  for (const [client, seen] of [[host, hostSaw], [guest, guestSaw], [other, otherSaw]])
    client.socket.on('reaction', (...args) => seen.push(args));
  await other.send('create', {name: 'Ana'});
  await other.send('start');
  const b = await guest.send('join', {code: a.code, name: 'Bea'});
  guest.socket.emit('reaction', 1, 'ohno'); // Still in the lobby.
  await guest.send('state');
  await guest.send('ready', { ready: true });
  await host.send('start');
  const before = await host.send('state');
  const events = [];
  host.socket.on('state', data => events.push(data));
  assert.equal(before.match.decision, 0);
  const send = (i, kind) => guest.socket.emit('reaction', i, kind);
  send(0, 'thanks'); // Host seat.
  send('1', 'thanks');
  send(1, 'arbitrary text');
  send(1, {kind:'cheer'});
  send(3, 'help');
  send(1, 'ohno'); // Another seat shares the same cooldown.
  await guest.send('state');
  const twin = await connect();
  await twin.send('state', auth(b));
  twin.socket.emit('reaction', 1, 'cheer');
  await twin.send('state');
  assert.deepEqual(await host.send('state'), before);
  assert.deepEqual(hostSaw, [[3, 'help']]);
  clock += 750;
  send(1, 'withyou');
  await guest.send('state');
  host.socket.emit('reaction', 2, 'phew');
  assert.deepEqual(await host.send('state'), before);
  await guest.send('state');
  await other.send('state');
  assert.deepEqual(hostSaw, [[3, 'help'], [1, 'withyou']]);
  assert.deepEqual(guestSaw, [[2, 'phew']]);
  assert.deepEqual(otherSaw, []);
  assert.deepEqual(events, []);
  await guest.send('leave');
  clock += 750;
  send(1, 'cheer');
  assert.equal((await guest.send('state', auth(b))).status, 401);
  await host.send('state');
  assert.equal(hostSaw.length, 2);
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

for (const voluntary of [false,true]) {
  test('Final roll reaches both guests when host '+(voluntary?'leaves the room':'closes their connection'),
      {timeout:10000}, async t=>{
    let clock=0;
    const {createMatch}=require('../match');
    const connect=await table(t,{now:()=>clock,createMatch(names){
      const game=createMatch(names,null,'9/9').checkpoint().game;
      game.p[0].x=9;
      game.slot={};
      for(let i=1;i<=9;i++){game.seen[i]=true;game.slot[i]=i-1}
      Object.assign(game,{rolled:true,phase:'after',test:true,dice:[6,1],log:[[1,'Final roll']]});
      return createMatch(names,game);
    }});
    const host=await connect(),guests=[await connect(),await connect('polling')];
    const {code}=await host.send('create',{name:'June'});
    await host.send('journey',{journey:'9/9'});
    await guests[0].send('join',{code,name:'Ari'});
    await guests[1].send('join',{code,name:'Fern'});
    for(const guest of guests)await guest.send('ready',{ready:true});
    await host.send('start');
    const {revision}=await host.send('state');
    const captures=guests.map(({socket})=>new Promise(resolve=>{
      socket.on('state',frame=>{if(frame.match?.game.phase==='end')resolve(frame)});
    }));
    const result=await host.send('act',{revision,action:{name:'resolveTest',args:[]}});
    assert.ok(result.version);
    if(voluntary)await host.send('leave');
    host.socket.disconnect();
    const frames=await Promise.all(captures);
    for(const frame of frames){
      assert.equal(frame.match.game.end,'Enlightenment');
      assert.equal(frame.endingWait,24460);
    }
    clock=2000;
    for(const guest of guests){
      const snapshot=await guest.send('state');
      assert.equal(snapshot.match.game.phase,'end');
      assert.equal(snapshot.endingWait,22460);
    }
    if(voluntary)assert.equal((await guests[0].send('reset')).status,409);
    else {
      clock=61000;
      const snapshot=await guests[0].send('state');
      assert.equal(snapshot.endingWait,0);
      assert.equal(snapshot.players[0].canRemove,true);
    }
  });
}
