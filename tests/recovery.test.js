const test = require('node:test');
const assert = require('node:assert/strict');
const { createRooms } = require('../rooms');
const { createMatch } = require('../match');

const auth = ({code, token}) => ({code, token});
function fixedMatch(names, configure) {
  const g = createMatch(names).view().game;
  Object.assign(g, {
    map: {'-1':0, '-2':1, '-3':2, '-4':3, 1:8, 2:9, 3:10, 4:11},
    slot: {'-1':0, '-2':1, '-3':6, '-4':7, '-5':8},
    p: names.map((name, i) => ({name, x:0, h:[i + 2]})),
    spread: Array.from({length:12}, (_, i) => i), phase:'before',
  });
  configure?.(g);
  return createMatch(names, g);
}

async function group(t, configure, count = 4) {
  let time = 0;
  const rooms = createRooms({now: () => time, createMatch: names => fixedMatch(names, configure)});
  t.after(rooms.shutdown);
  const request = (player, command, data = {}) => rooms.request(command, {...auth(player), ...data});
  const host = await rooms.request('create', {name:'Ada'});
  const players = [host];
  for (const name of ['Bea','Cy','Di'].slice(0, count - 1))
    players.push(await rooms.request('join', {name, code:host.code}));
  for (const p of players.slice(1)) await request(p, 'ready', {ready:true});
  const initial = await request(host, 'start');
  const sockets = players.map(p => rooms.subscribe(auth(p), () => {}, () => {}));
  function tick(ms) {
    while (ms > 0) {
      const step = Math.min(12000, ms);
      time += step;
      ms -= step;
      sockets.forEach(socket => socket.heartbeat());
    }
  }
  const act = (player, {revision}, name, ...args) => request(player, 'act', {revision, action:{name, args}});
  const claim = (player, {revision, version, idle}) => request(player, 'claimIdle', {revision, version, id:idle.id});
  return {players, request, initial, tick, act, claim, sockets};
}

test('Only the sender can withdraw, keeping the exact dice, Guide, power and route available', () => {
  for (const kind of ['gift','shepherd','request','martyr']) {
    const match = fixedMatch(['Ada','Bea','Cy','Di'], g => {
      Object.assign(g, {phase:'after', rolled:true, dice:[4,2]});
      if (kind === 'shepherd') {
        g.p[0].h.push(g.p[2].h.pop());
        g.p[1].x = -2;
      } else if (kind === 'request') g.a = 2;
    });
    const initial = match.view();
    const send = (name, ...args) => match.act([initial.decision], {name, args});
    const ask = () => {
      if (kind === 'martyr') {
        send('move', 1);
        send('offer', 3, 5);
      } else if (kind === 'request') send('requestGuide', 1);
      else send('give', 1, 2, kind === 'shepherd');
    };
    assert.throws(() => send('withdraw'));
    ask();
    const pending = match.view();
    assert.ok(pending.prompt);
    assert.throws(() => send('withdraw', true));
    assert.throws(() => match.act([pending.decision], {name:'withdraw',args:[]}));
    assert.deepEqual(match.view(), pending);
    send('withdraw');
    assert.deepEqual(match.view(), initial);
    ask();
    assert.deepEqual(match.view(), pending);
  }
});

test('Withdraw and reply are mutually exclusive even when both arrive together', async t => {
  for (const withdrawFirst of [true,false]) {
    const {players:[host,guest,other], act, initial} = await group(t);
    const offer = await act(host, initial, 'give', 1, 2, false);
    await assert.rejects(act(other, offer, 'withdraw'), {status:403});
    await assert.rejects(act(guest, offer, 'withdraw'), {status:403});
    const withdraw = () => act(host, offer, 'withdraw');
    const accept = () => act(guest, offer, 'respond', true);
    const [first, second] = await Promise.allSettled(withdrawFirst ? [withdraw(), accept()] : [accept(), withdraw()]);
    assert.equal(first.status, 'fulfilled');
    assert.equal(second.reason.status, 409);
    assert.equal(first.value.match.prompt, null);
    assert.equal(first.value.match.game.p[1].h.length, withdrawFirst ? 1 : 2);
    assert.equal(first.value.match.decision, 0);
  }
});

test('A connected idle host keeps their seat until warned, given a minute and explicitly removed', async t => {
  const {players:[host,guest,other], initial, tick, request, act, claim} = await group(t);
  tick(119999);
  assert.equal((await request(guest,'state')).idle, null);
  tick(1);
  const warning = await request(guest,'state');
  assert.deepEqual(warning.idle,{id:host.you, optional:false, stage:'warning', canRecover:false});
  assert.equal(warning.revision, initial.revision);
  assert.ok(warning.players.every(p => p.online && !p.canRemove));
  await assert.rejects(request(guest,'stillHere',{revision:initial.revision}),{status:403});
  tick(59999);
  await assert.rejects(claim(guest,warning),{status:403});
  tick(1);
  const first = await request(guest,'state');
  assert.equal(first.idle.canRecover, true);
  await assert.rejects(claim(host,first),{status:403});
  await assert.rejects(claim(guest,{...first, idle:{id:other.you}}),{status:409});
  const extended = await request(host, 'stillHere', {revision:first.revision});
  assert.equal(extended.idle, null);
  assert.equal(extended.revision, initial.revision);
  tick(600000);
  await assert.rejects(claim(guest,first),{status:409});
  const second = await request(guest,'state');
  assert.deepEqual(second.seats,initial.seats);
  assert.deepEqual(second.match,initial.match);
  const recovered = await claim(guest,second);
  assert.equal(recovered.host,guest.you);
  assert.equal(recovered.seats[0],other.you);
  assert.deepEqual(recovered.match,initial.match);
  assert.equal(recovered.idle,null);
  await assert.rejects(request(host,'state'),{status:401});
  await assert.rejects(act(other,initial,'roll'),{status:409});
  assert.equal((await act(other,recovered,'roll')).match.game.rolled,true);
});

test('Only the host can recover an idle guest Guardian. The successor makes the catch decision.',async t=>{
  const {players:[host,guardian,other,next], initial, tick, request, act, claim} = await group(t, g=>{
    // Undertow alone puts the required landing on the empty Dark II.
    Object.assign(g, {phase:'after',dice:[2,4],rolled:true,revealed:[4]});
    g.slot[1]=g.slot[-2];
    delete g.slot[-2];
  });
  const pending=await act(host,initial,'move',-3);
  assert.equal(pending.match.game.catchAt,-2);
  assert.equal(pending.match.decision, 1);
  tick(180000);
  const status=await request(host,'state');
  assert.equal(status.idle.id,guardian.you);
  await assert.rejects(claim(other,status),{status:403});
  const resumed=await claim(host,status);
  assert.deepEqual(resumed.match,pending.match);
  assert.equal(resumed.seats[1],next.you);
  assert.equal((await act(next,resumed,'catchFall')).match.game.p[0].x,-2);
});

test('Clearing an abandoned optional request can neither kick anyone nor accept on their behalf', async t=>{
  const {players:[host,guest,other], initial, act, tick, claim, request} = await group(t);
  await act(host,initial,'give',1,2,false);
  tick(180000);
  const pending=await request(other,'state');
  assert.equal(pending.idle.optional,true);
  const cleared=await claim(other,pending);
  assert.deepEqual(cleared.seats,initial.seats);
  assert.deepEqual(cleared.match,initial.match);
  await assert.rejects(act(guest,pending,'respond',true),{status:409});
  tick(180000);
  const idle=await request(other,'state');
  const rolled=await act(host,idle,'roll');
  assert.equal(rolled.idle,null);
  await assert.rejects(claim(other,idle),{status:409});
});

test('A solo game and a completed group never offer idle recovery', async t=>{
  for (const count of [1,4]) {
    const {players:[host], tick, request}=await group(t,g=>{if(count===4) g.phase='end'}, count);
    tick(600000);
    assert.equal((await request(host,'state')).idle,null);
  }
});

test('A third player can volunteer to host only after a blocked decision and an unanswered check', async t => {
  for (const disconnected of [false, true]) {
    const {players:[host,guest,other], initial, request, claim, tick, sockets, act} = await group(t, g => {g.a=1}, 3);
    const recovery = ({version, revision}) => ({id:guest.you, revision, version});
    await assert.rejects(request(other,'askHost',recovery(initial)), {status:409});
    if (disconnected) sockets[1].detach(true);
    tick(disconnected ? 60000 : 180000);
    const away = await request(other,'state');
    assert.equal(away.hostCheck.action, 'askHost');
    await assert.rejects(request(other,'takeHost',recovery(away)), {status:403});
    const asked = await request(other,'askHost',recovery(away));
    assert.equal(asked.hostCheck.remaining, 60000);
    const notified = await request(host,'state');
    assert.equal(notified.hostCheck.action,'keepHost');
    tick(45000);
    const here = await request(host,'keepHost',recovery(notified));
    assert.equal(here.hostCheck,undefined);
    tick(15000);
    await assert.rejects(request(other,'takeHost',recovery(here)), {status:403});
    await assert.rejects(request(other,'askHost',recovery(here)), {status:403});
    tick(105000);
    const check = await request(other,'state');
    const pending = await request(other,'askHost',recovery(check));
    tick(59999);
    await assert.rejects(request(other,'takeHost',recovery(pending)), {status:403});
    tick(1);
    const idle = await request(other,'state');
    assert.equal(idle.hostCheck.action,'takeHost');
    await assert.rejects(request(host,'takeHost',recovery(idle)), {status:403});
    if (!disconnected) await assert.rejects(claim(other,idle), {status:403});
    const led = await request(other,'takeHost',recovery(idle));
    assert.equal(led.host,other.you);
    assert.equal(led.players.length,3);
    assert.deepEqual(led.seats,initial.seats);
    assert.deepEqual(led.match,initial.match);
    const after = disconnected ? await request(other,'remove',recovery(led)) : await claim(other,led);
    assert.equal(after.players.length,2);
    assert.ok(after.players.some(p=>p.id===host.you));
    await assert.rejects(request(guest,'state'),{status:401});
    const controller = [host,other].find(p=>p.you === after.seats[after.match.decision]);
    assert.equal((await act(controller,after,'roll')).match.game.rolled,true);
  }
});

test('Reconnecting cancels a pending host check, and an old confirmation cannot retire a returned traveler', async t => {
  const {players:[host,guest,other], request, tick, sockets} = await group(t,null,3);
  sockets[1].detach(true);
  tick(60000);
  const {version,revision} = await request(host,'state');
  const data = {id:guest.you,version,revision};
  await request(other,'askHost',data);
  const back = await request(guest,'state');
  assert.equal(back.hostCheck,undefined);
  assert.equal((await request(host,'state')).hostCheck,undefined);
  await assert.rejects(request(host,'remove',data),{status:403});
  await assert.rejects(request(other,'takeHost',data),{status:409});
});
