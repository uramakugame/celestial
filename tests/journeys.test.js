const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');
const { createRooms } = require('../rooms');

const source = ['cards.js', 'engine.js', 'storage.js']
  .map((file) => readFileSync(join(__dirname, '../public', file), 'utf8')).join('\n');
const game = new vm.Script(source + `
  ({
    deal(journey) { fresh(['A','B','C','D'], journey); return JSON.stringify(s); },
    decode(data) { return JSON.stringify(decodeSave(data)); }
  })
`);

test('Each board deals exactly nine unique Guides and the correct distinct Paths', () => {
  const engine = game.runInNewContext();
  for (const journey of ['5/5', '5/9', '9/9']) {
    const [dark, light] = journey.split('/').map(Number);
    const raw = engine.deal(journey);
    const { p, slot, map, seen } = JSON.parse(raw);
    assert.equal(p.length, 4);
    assert.ok(p.every((v) => v.x === 0 && v.h.length === (dark === 9 ? 0 : 1)));
    assert.deepEqual([...p.flatMap((v) => v.h), ...Object.values(slot)].sort(), [0, 1, 2, 3, 4, 5, 6, 7, 8]);
    for (let x = 1; x <= dark; x++) assert.ok(Number.isInteger(slot[-x]));
    assert.equal(new Set(Object.values(map)).size, dark + light - 2);
    for (let x = -dark; x <= light; x++) {
      if (x === -dark || x === 0 || x === light) {
        assert.equal(seen[x], true);
        assert.equal(map[x], undefined);
      } else {
        assert.ok(Number.isInteger(map[x]));
        assert.equal(map[x] < 8, x < 0);
        assert.ok(!seen[x]);
      }
    }
    // Decoding a save uses its own dimensions even after loading another board.
    engine.deal(dark === 9 ? '5/9' : '9/9');
    assert.equal(engine.decode(raw), raw);
  }
});

test('Loading an older journey preserves explored spaces without revealing adjacent Paths', () => {
  const engine = game.runInNewContext();
  const saved = JSON.parse(engine.deal('9/9'));
  saved.schema = 2;
  saved.p[0].x = saved.origin = -5;
  saved.seen = { '-9': true, '-5': true, 0: true, 9: true };
  saved.known = { '-5': true };
  const { seen, known } = JSON.parse(engine.decode(JSON.stringify(saved)));
  assert.deepEqual(seen, saved.seen);
  assert.deepEqual(known, saved.known);
});

test('Default old saves to the short board and validate the full extent of long journeys', () => {
  const engine = game.runInNewContext();
  const legacy = JSON.parse(engine.deal());
  delete legacy.journey;
  legacy.beaconUsed = true; // A legacy invitation to the Beacon did not alter the dice.
  legacy.templeUsed = true;
  legacy.declared = -1;
  const migrated = JSON.parse(engine.decode(JSON.stringify(legacy)));
  assert.equal(migrated.journey, '5/5');
  assert.ok(!('beaconUsed' in migrated));
  assert.ok(!('templeUsed' in migrated));
  assert.deepEqual(migrated.slot, legacy.slot);
  const long = JSON.parse(engine.deal('5/9'));
  assert.throws(() => engine.decode(JSON.stringify({ ...long, journey: '9/5' })));
  assert.throws(() => engine.decode(JSON.stringify({ ...long, journey: '5/5' })));
  long.p[0].x = -6;
  assert.throws(() => engine.decode(JSON.stringify(long)));
  long.p[0].x = long.origin = -5;
  long.test = true;
  long.dice = [4, 4];
  long.rolled = true;
  long.beaconUsed = true;
  assert.ok(!('beaconUsed' in JSON.parse(engine.decode(JSON.stringify(long)))));
  long.p[0].x = long.origin = 9;
  long.slot[9] = long.p[0].h.pop();
  assert.throws(() => engine.decode(JSON.stringify(long)));
  for (let x = 1; x <= 5; x++) {
    long.slot[x] = long.slot[-x];
    delete long.slot[-x];
  }
  for (let i = 1; i < 4; i++) long.slot[5 + i] = long.p[i].h.pop();
  assert.equal(JSON.parse(engine.decode(JSON.stringify(long))).test, true);
  delete long.map[8];
  assert.throws(() => engine.decode(JSON.stringify(long)));
});

test('Only a lobby host can change length, and the group keeps it when the host leaves', async (t) => {
  const rooms = createRooms();
  t.after(rooms.shutdown);
  const { request } = rooms;
  const { code, token, journey } = await request('create', { name: 'Rae' });
  assert.equal(journey, '5/5');
  const host = { code, token };
  const friend = await request('join', { code, name: 'Marc' });
  const guest = { code, token: friend.token };
  await assert.rejects(request('journey', { ...guest, journey: '9/9' }), { status: 403 });
  for (const invalid of ['5', '9/5', ['5/9'], {}, null]) {
    await assert.rejects(request('journey', { ...host, journey: invalid }), { status: 400 });
  }
  const pending = request('wait', { ...guest, version: friend.version });
  await request('journey', { ...host, journey: '5/9' });
  assert.equal((await pending).journey, '5/9');
  await request('journey', { ...host, journey: '9/9' });
  await request('leave', host);
  const started = await request('start', guest);
  assert.equal(started.match.game.journey, '9/9');
  assert.ok(started.match.game.p.every((p) => !p.h.length));
  assert.deepEqual(Object.values(started.match.game.slot), Array(9).fill(-1));
  assert.deepEqual(started.match.game.map, {});
  await assert.rejects(request('journey', { ...guest, journey: '5/5' }), { status: 409 });
  assert.deepEqual((await request('state', guest)).match, started.match);
});

test('A return to the lobby preserves the length and allows the host to change it', async (t) => {
  const rooms = createRooms({ createMatch: (names, journey) => ({
    view: () => ({ game: { journey } }), ended: () => true,
  }) });
  t.after(rooms.shutdown);
  const { request } = rooms;
  const { code, token } = await request('create', { name: 'Rae' });
  const host = { code, token };
  await request('journey', { ...host, journey: '5/9' });
  assert.equal((await request('start', host)).match.game.journey, '5/9');
  assert.equal((await request('reset', host)).journey, '5/9');
  await request('journey', { ...host, journey: '5/5' });
  assert.equal((await request('start', host)).match.game.journey, '5/5');
});
