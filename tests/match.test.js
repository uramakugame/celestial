const test = require('node:test');
const assert = require('node:assert/strict');
const { createMatch } = require('../match');

const names = ['Eira', 'Tala', 'Ximena', 'Hugo'];
function fixture(overrides = {}) {
  const initial = createMatch(names).view().game;
  // Reveal deterministic cards to the engine only. The public view must hide them.
  Object.assign(initial, {
    map: { '-1': 0, '-2': 1, '-3': 2, '-4': 3, 1: 8, 2: 9, 3: 10, 4: 11 },
    slot: { '-1': 0, '-2': 1, '-3': 6, '-4': 7, '-5': 8 },
    p: names.map((name, i) => ({ name, x: 0, h: [i + 2] })),
    spread: Array.from({ length: 12 }, (_, i) => i),
    phase: 'before',
    ...overrides,
  });
  return initial;
}
function command(match, seats, name, ...args) {
  match.act(seats, {name, args});
  return match.view();
}
function deny(match, ...args) {
  const previous = match.view();
  assert.throws(() => command(match, ...args));
  assert.deepEqual(match.view(), previous);
}
test('A Guide passes between people only with consent, including a Shepherd gift', () => {
  const game = fixture();
  game.p[2].x = -1;
  game.p[0].h.push(game.p[2].h.pop());
  game.seen[-1] = game.known[-1] = true;
  const match = createMatch(names, game);
  deny(match, [0], 'give', 2, 2, false);
  deny(match, [0], 'give', 2, 4, true);
  const requested = command(match, [0], 'give', 2, 2, true);
  assert.equal(requested.decision, 2);
  assert.deepEqual(requested.game.p[0].h, [2,4]);
  deny(match, [0], 'respond', true);
  deny(match, [2], 'roll');
  const declined = command(match, [2], 'respond', false);
  assert.equal(declined.decision, 0);
  assert.deepEqual(declined.game.p, game.p);
  command(match, [0], 'give', 2, 2, true);
  const accepted = command(match, [2], 'respond', true);
  assert.deepEqual(accepted.game.p.map(p => p.h), [[4],[3],[2],[5]]);
  assert.equal(accepted.decision, 0);
  deny(match, [2], 'respond', true);
});
test('The Martyr’s controller decides, including a single person leading both travelers', () => {
  for (const together of [true, false]) {
    for (const agrees of [true,false]) {
      const match = createMatch(names, fixture({phase:'after', dice:[4,2], rolled:true}));
      const owner = together ? [0,3] : [0];
      assert.equal(command(match,owner,'move',1).game.phase,'offer');
      if (!together) {
        deny(match,[0],'cancelMove',true);
        const ask = command(match,owner,'offer',3,5);
        assert.equal(ask.decision,3);
        assert.equal(ask.prompt.kind,'martyr');
        deny(match,[0],'respond',true);
        command(match,[3],'respond',agrees);
      } else if (agrees) command(match,owner,'offer',3,5);
      else command(match,owner,'cancelMove',true);
      const { decision, prompt, game } = match.view();
      assert.equal(decision,0);
      assert.equal(prompt,null);
      assert.equal(game.p[0].x,agrees?1:0);
      assert.equal(game.slot[1],agrees?5:undefined);
      assert.equal(game.martyrDeclined,!agrees);
    }
  }
});
test('Dark movement invokes the Guardian owner and returns landing choices to the traveler', () => {
  for (const rescue of [true,false]) {
    const game = fixture({phase:'after',dice:[2,4],rolled:true,revealed:[4,8]});
    game.slot[1]=game.slot[-2];
    delete game.slot[-2];
    const match = createMatch(names, game);
    deny(match,[0],'move',-4);
    const falling = command(match,[0],'move',-3);
    assert.equal(falling.decision,1);
    assert.equal(falling.game.catchAt,-2);
    deny(match,[0],'fall');
    deny(match,[0],'catchFall');
    deny(match,[1],'cancelMove');
    const arrival = command(match,[1],rescue?'catchFall':'fall');
    assert.equal(arrival.decision,0);
    assert.equal(arrival.game.p[0].x,rescue?-2:-3);
    assert.equal(arrival.game.phase,'discover');
    assert.equal(arrival.game.slot[rescue?-2:-3],rescue?3:6);
    deny(match,[1],'discover',0);
    command(match,[0],'discover',-1);
    assert.equal(command(match,[0],'nextTurn').decision,1);
  }
});
test('A Hard Fall ends the turn on landing, even after another person catches it', () => {
  for (const rescue of [true, false]) {
    const game = fixture({phase:'after', dice:[2,6], rolled:true, revealed:[4,8]});
    game.slot[1] = game.slot[-2];
    delete game.slot[-2];
    const match = createMatch(names, game);
    const falling = command(match,[0],'move',-3);
    assert.equal(falling.decision,1);
    assert.equal(falling.game.catchAt,-2);
    assert.equal(falling.game.slot[-3],-1);
    const arrival = command(match,[1],rescue?'catchFall':'fall');
    assert.equal(arrival.game.turn,2);
    assert.equal(arrival.game.phase,'before');
    assert.equal(arrival.decision,1);
    assert.equal(arrival.game.p[0].x,rescue?-2:-3);
    assert.deepEqual(arrival.game.p[0].h,[2]);
    assert.equal(arrival.game.slot[-3],rescue?-1:6);
    assert.equal(arrival.game.slot[-2],rescue?3:undefined);
    deny(match,[0],'pickUp');
    deny(match,[0],'give',1,2,false);
    deny(match,[1],'discover',0);
  }
});
test('Ordinary Dark arrivals can offer a gift online after a rescue', () => {
  const game = fixture({phase:'after', dice:[2,5], rolled:true, revealed:[11]});
  game.slot[1] = game.slot[-1];
  delete game.slot[-1];
  const match = createMatch(names, game);
  deny(match,[0],'give',2,2,false);
  command(match,[0],'move',-2);
  command(match,[1],'catchFall');
  assert.equal(command(match,[0],'discover',0).game.p[0].h.includes(3),true);
  const gift = command(match,[0],'give',2,2,false);
  assert.equal(gift.decision,2);
  assert.equal(gift.prompt.kind,'gift');
  const accepted = command(match,[2],'respond',true);
  assert.deepEqual(accepted.game.p[0].h,[3]);
  assert.deepEqual(accepted.game.p[2].h,[4,2]);
});
test('Rooms isolate hidden information and do not accept local-only tools', () => {
  const match = createMatch(names, fixture({phase:'spread'}));
  for (const key of ['__proto__','constructor','preset','newJourney','forceRoll','undo','fresh','end'])
    deny(match,[0],key);
  deny(match,[0],'reveal',43);
  const {game} = command(match,[0],'reveal',11);
  assert.equal(game.spread[11],11);
  assert.ok(game.spread.slice(0,11).every(v=>v===-1));
  game.p[0].h.length=0;
  assert.deepEqual(match.view().game.p[0].h,[2]);
  const other = createMatch(names, fixture({phase:'spread'}));
  assert.equal(other.view().game.phase,'spread');
  deny(match,[0],'roll',[6,1]);
  deny(match,[0],'give',0,2,false);
  deny(match,[0],'respond',true);
  const sent = command(match,[0,1],'give',1,2,false);
  assert.equal(sent.prompt,null);
  assert.deepEqual(sent.game.p[1].h,[3,2]);
});
test('At either end of the journey, confirm a real threshold result to finish for everyone', () => {
  for (const x of [5,-5]) {
    const g = fixture({origin:x,phase:'after',test:true,dice:x>0?[5,1]:[1,5],rolled:true});
    g.p[0].x=x;
    if (x>0) g.slot={1:0,2:1,3:6,4:7,5:8};
    const match = createMatch(names, g);
    deny(match,[1],'resolveTest');
    const finish = command(match,[0],'resolveTest');
    assert.equal(finish.game.end,x>0?'Enlightenment':'the Abyss');
    assert.ok(match.ended());
    deny(match,[0],'nextTurn');
  }
});

test('Beacon Hill requires the invited controller, moves only their traveler and cancels a pending Abyss test', () => {
  const g = fixture({origin: -1});
  g.p[0].x = -1;
  g.p[1].x = -5;
  g.p[2].x = -3;
  g.seen[-1] = g.known[-1] = g.known[-5] = true;
  const match = createMatch(names, g);
  deny(match, [0], 'beacon', 3);
  deny(match, [0], 'beacon', 0);
  const called = command(match, [0], 'beacon', 1);
  assert.equal(called.decision, 1);
  assert.deepEqual(called.prompt, {kind: 'beacon', to: 1});
  deny(match, [0], 'respond', true);
  deny(match, [1], 'roll');
  const refused = command(match, [1], 'respond', false);
  assert.equal(refused.decision, 0);
  assert.equal(refused.game.p[1].x, -5);
  assert.ok(!refused.game.beaconUsed);
  command(match, [0], 'beacon', 1);
  const accepted = command(match, [1], 'respond', true);
  assert.equal(accepted.game.p[1].x, -1);
  assert.deepEqual(accepted.game.slot, called.game.slot);
  assert.deepEqual(accepted.game.p.map(p => p.h), g.p.map(p => p.h));
  assert.equal(accepted.decision, 0);
  deny(match, [0], 'beacon', 2);
  const next = createMatch(names, {...g, p: accepted.game.p, phase: 'done', beaconUsed: true});
  const started = command(next, [0], 'nextTurn');
  assert.ok(!started.game.test && !started.game.beaconUsed);
  assert.equal(started.game.origin, -1);
  const local = command(next, [1,2], 'beacon', 2);
  assert.equal(local.prompt, null);
  assert.equal(local.game.p[2].x, -1);
});

test('Online threshold pairs allow a sky choice and reject a forged win or movement', () => {
  const g = fixture({origin: -5, phase: 'after', dice: [4,4], rolled: true, test: true});
  g.p[0].x = -5;
  const match = createMatch(names, g);
  deny(match, [0], 'resolveTest');
  deny(match, [0], 'move', -4);
  const after = command(match, [0], 'reveal', 2);
  assert.equal(after.game.phase, 'done');
  assert.deepEqual(after.game.revealed, [2]);
  assert.equal(after.game.p[0].x, -5);
  assert.ok(!match.ended());
});

test('A remote Beacon rescue resolves a pending forced fall just like shared controls', () => {
  for (const local of [true, false]) {
    const g = fixture({origin: -1, phase: 'after', dice: [2, 5], rolled: true});
    g.p[0].x = -1;
    g.p[0].h = [];
    g.p[1].h.push(2);
    g.p[1].x = -5;
    g.slot[1] = g.slot[-1];
    delete g.slot[-1];
    g.seen[-1] = g.known[-5] = g.seen[1] = true;
    const match = createMatch(names, g);
    command(match, local ? [0, 1] : [0], 'beacon', 1);
    if (!local) command(match, [1], 'respond', true);
    const { game, decision } = match.view();
    assert.equal(decision, 0);
    assert.equal(game.p[1].x, -1);
    assert.equal(game.p[0].x, -2);
    assert.equal(game.phase, 'discover');
  }
});
