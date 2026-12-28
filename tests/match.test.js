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
test('Only the active traveler can confirm Oppression online and the server chooses the faces', () => {
  for (const duality of [false, true]) {
    const g = fixture({ phase: 'oppression', rolled: true, dice: [6, 6], sky: 7,
      revealed: duality ? [8, 7] : [7] });
    const match = createMatch(names, g);
    assert.equal(match.view().decision, 0);
    deny(match, [1], 'rerollOppression');
    deny(match, [0], 'rerollOppression', 3);
    deny(match, [0], 'change', 2, duality ? 2 : 0);
    deny(match, [0], 'give', 1, 2, false);
    deny(match, [0], 'reveal', 1);
    deny(match, [0], 'settleTie');
    deny(match, [0], 'roll');
    const { game, decision, castIndex } = command(match, [0], 'rerollOppression');
    assert.equal(decision, 0);
    assert.equal(game.phase, 'after');
    assert.equal(castIndex, duality ? 2 : 0);
    assert.equal(game.rollNotes.length, 1);
    assert.ok(game.dice.every(n => Number.isInteger(n) && n >= 1 && n <= 6));
    if (!duality) assert.equal(game.dice[1], 6);
    deny(match, [0], 'rerollOppression');
  }
});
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
  deny(match, [2], 'respond', true, 2);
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
test('A watching Shepherd can ask mid-roll, but only the donor chooses which Guide to send', () => {
  const g = fixture({origin: 1, phase: 'after', rolled: true, dice: [4, 3], revealed: [10]});
  g.p[0].x = 1;
  g.seen[1] = true;
  g.slot[1] = g.p[2].h.pop(); // Shepherd borrowed through Transcendence.
  g.p[1].x = -4;
  g.seen[-4] = g.known[-4] = true;
  g.p[1].h.push(g.slot[-1]); // Guardian and Seer (ID zero).
  g.slot[-1] = g.p[0].h.pop();
  const match = createMatch(names, g);
  deny(match, [0], 'requestGuide', 0);
  deny(match, [0], 'requestGuide', 2); // Empty hand.
  deny(match, [0], 'requestGuide', 1, 0); // Cannot choose for another person.
  deny(match, [1], 'requestGuide', 3);
  const pending = command(match, [0], 'requestGuide', 1);
  assert.deepEqual(pending.prompt, {kind: 'request', to: 1});
  assert.equal(pending.decision, 1);
  assert.deepEqual(pending.game.p, g.p);
  deny(match, [0], 'respond', true, 0);
  deny(match, [3], 'respond', false);
  deny(match, [0], 'settleTie');
  deny(match, [1], 'roll');
  deny(match, [1], 'respond', false, 3);
  deny(match, [1], 'respond', true);
  deny(match, [1], 'respond', true, 5); // Another traveler's Guide.
  const declined = command(match, [1], 'respond', false);
  assert.equal(declined.decision, 0);
  assert.deepEqual(declined.game.p, g.p);
  assert.deepEqual(declined.game.usedGuides, []);

  command(match, [0], 'requestGuide', 1);
  const accepted = command(match, [1], 'respond', true, 0);
  assert.equal(accepted.decision, 0);
  assert.equal(accepted.prompt, null);
  assert.deepEqual(accepted.game.p.map(p => p.h), [[0], [3], [], [5]]);
  assert.equal(accepted.game.slot[1], 4);
  assert.deepEqual(accepted.game.usedGuides, [4]);
  assert.deepEqual(accepted.game.dice, [4, 3]);
  deny(match, [1], 'respond', true, 3);
  deny(match, [0], 'requestGuide', 1);
  deny(match, [0], 'give', 1, 0, true);
  deny(match, [0], 'settleTie'); // Becoming Guided turned Balance into Light.
});
test('A controller leading both travelers chooses a Guide locally with the same restrictions', () => {
  const g = fixture({a: 2});
  const match = createMatch(names, g);
  deny(match, [2, 1], 'requestGuide', 1);
  deny(match, [2, 1], 'requestGuide', 1, 2);
  const accepted = command(match, [2, 1], 'requestGuide', 1, 3);
  assert.equal(accepted.prompt, null);
  assert.equal(accepted.decision, 2);
  assert.deepEqual(accepted.game.p.map(p => p.h), [[2], [], [4, 3], [5]]);
  assert.deepEqual(accepted.game.usedGuides, [4]);
  deny(match, [2, 1], 'give', 1, 3, true);
  const isolated = createMatch(names, {...g, revealed: [6]});
  deny(isolated, [2, 1], 'requestGuide', 1, 3);
  deny(isolated, [2], 'requestGuide', 1);
});
test('Mid-roll gifts wait for consent before changing the result of an Attuned Willow roll', () => {
  for (const shepherd of [false, true]) {
    const g = fixture({origin:-1, phase:'after', rolled:true, dice:[4,6]});
    g.map[-1] = 7; // The Weeping Willow
    g.seen[-1] = g.known[-1] = true;
    g.p[0].x = -1;
    g.p[0].h.push(g.p[2].h.pop());
    if (!shepherd) g.p[1].x = -1;
    const match = createMatch(names, g);
    deny(match, [0], 'move', -3); // Attuned + Willow produces Balance.
    deny(match, [1], 'give', 0, 3, false);
    const pending = command(match, [0], 'give', 1, 2, shepherd);
    assert.equal(pending.decision, 1);
    assert.deepEqual(pending.game.p, g.p);
    deny(match, [0], 'settleTie');
    deny(match, [1], 'change', 2, 0);
    const declined = command(match, [1], 'respond', false);
    assert.deepEqual(declined.game.p, g.p);
    assert.equal(declined.game.phase, 'after');
    command(match, [0], 'give', 1, 2, shepherd);
    const accepted = command(match, [1], 'respond', true);
    assert.equal(accepted.decision, 0);
    assert.equal(accepted.game.phase, 'after');
    assert.deepEqual(accepted.game.dice, [4,6]);
    assert.deepEqual(accepted.game.p.map(p => p.h), [[4],[3,2],[],[5]]);
    deny(match, [0], 'settleTie');
    deny(match, [0], 'change', 2, 0);
    const landing = command(match, [0], 'move', -3).game;
    assert.equal(landing.landingFall, 'Hard Fall');
    assert.equal(landing.p[0].x, -3);
  }
});
test('The Shepherd can offer a distant gift from Origin immediately after leaving the Temple', () => {
  const g = fixture({ origin: 1, phase: 'after', rolled: true, dice: [2, 5] });
  g.map[1] = 15; // Temple of Silence
  g.seen[1] = true;
  g.p[0].x = g.p[1].x = 1;
  g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd
  g.slot[1] = g.p[3].h.pop();
  const match = createMatch(names, g);
  deny(match, [0], 'give', 1, 2, true);
  const landed = command(match, [0], 'move', 0);
  assert.equal(landed.game.phase, 'done');
  deny(match, [0], 'give', 1, 2, false);
  const request = command(match, [0], 'give', 1, 2, true);
  assert.equal(request.decision, 1);
  const accepted = command(match, [1], 'respond', true);
  assert.deepEqual(accepted.game.p[1].h, [3, 2]);
  assert.deepEqual(accepted.game.usedGuides, [4]);
  assert.equal(accepted.decision, 0);
});
test('Benevolence lets a remote traveler receive a Guide at the Hidden Valley with consent', () => {
  const g = fixture();
  g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd at Origin.
  g.map[1] = 12;
  g.p[1].x = 1;
  g.seen[1] = true;
  g.slot[1] = g.slot[-1];
  delete g.slot[-1];
  deny(createMatch(names, g), [0], 'give', 1, 2, true);
  const match = createMatch(names, {...g, revealed: [2], sky: 2});
  const offered = command(match, [0], 'give', 1, 2, true);
  assert.equal(offered.decision, 1);
  assert.deepEqual(offered.game.p[1].h, [3]);
  const accepted = command(match, [1], 'respond', true);
  assert.deepEqual(accepted.game.p[1].h, [3, 2]);
  assert.deepEqual(accepted.game.usedGuides, [4]);
  const isolated = createMatch(names, {...g, revealed: [2, 6], sky: 6});
  deny(isolated, [0], 'give', 1, 2, true);
});
test('A local choice of a Guide and destination commits the same move as two decisions', () => {
  const game = fixture({phase:'after', dice:[4,2], rolled:true});
  game.p[0].h.push(game.slot[-4]); // Wanderer makes Light II reachable.
  delete game.slot[-4];
  for (const guide of game.p[0].h) {
    const staged = createMatch(names, game);
    const combined = createMatch(names, game);
    assert.equal(command(staged,[0],'move',2).game.phase, 'offer');
    deny(staged,[0],'moveOffer',1,0,guide);
    const expected = command(staged,[0],'offer',0,guide);
    const landed = command(combined,[0],'moveOffer',2,0,guide);
    assert.deepEqual(landed, expected);
    assert.equal(landed.game.slot[2], guide);
    assert.deepEqual(landed.game.map, {2:9});
    deny(combined,[0],'moveOffer',2,0,guide);
  }
});
test('A rejected combined move leaves the roll intact and cannot spend another traveler’s Martyr', () => {
  const game = fixture({phase:'after', dice:[4,2], rolled:true});
  const match = createMatch(names, game);
  deny(match,[1],'moveOffer',1,0,2);
  deny(match,[0],'moveOffer',1,0);
  deny(match,[0],'moveOffer',1,0,'2');
  deny(match,[0],'moveOffer',1,0,0); // Hidden Guide, not in hand.
  deny(match,[0],'moveOffer',2,0,2); // Beyond normal movement.
  deny(match,[0],'moveOffer',1,3,5);
  deny(match,[0,3],'moveOffer',1,3,5);
  deny(match,[0],'moveOffer',-1,0,2);
  assert.equal(command(match,[0],'move',1).game.phase, 'offer');
  assert.equal(command(match,[0],'offer',3,5).decision, 3);
  deny(match,[3],'moveOffer',1,0,2);
  assert.equal(command(match,[3],'respond',true).game.slot[1], 5);

  game.slot[1] = game.slot[-1]; // Zero is also a valid watcher.
  delete game.slot[-1];
  const occupied = createMatch(names, game);
  deny(occupied,[0],'moveOffer',1,0,2);
  assert.equal(command(occupied,[0],'move',1).game.slot[1], 0);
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
    deny(match,[0],'moveOffer',-3,0,2);
    const falling = command(match,[0],'move',-3);
    assert.equal(falling.decision,1);
    assert.equal(falling.game.catchAt,-2);
    deny(match,[0],'fall');
    deny(match,[0],'catchFall');
    deny(match,[1],'moveOffer',1,0,2);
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
test('A Hard Fall adds to Undertow before the Guardian acts and leaves the traveler in control', () => {
  for (const rescue of [true, false]) {
    const game = fixture({phase:'after', dice:[2,6], rolled:true, revealed:[4,8,11]});
    game.p[2].x = rescue ? -3 : -4;
    game.seen[game.p[2].x] = true;
    game.slot[1] = game.slot[-3];
    delete game.slot[-3];
    const match = createMatch(names, game);
    deny(match,[0],'move',-2);
    deny(match,[0],'give',2,2,false);
    const falling = command(match,[0],'move',-4);
    assert.equal(falling.decision,1);
    assert.equal(falling.game.catchAt,-3);
    assert.equal(falling.game.slot[-4],-1);
    const arrival = command(match,[1],rescue?'catchFall':'fall');
    assert.equal(arrival.game.turn,1);
    assert.equal(arrival.game.phase,'discover');
    assert.equal(arrival.game.landingFall,'Hard Fall');
    assert.equal(arrival.decision,0);
    assert.equal(arrival.game.p[0].x,rescue?-3:-4);
    assert.deepEqual(arrival.game.p[0].h,[2]);
    assert.equal(arrival.game.slot[-4],rescue?-1:7);
    assert.equal(arrival.game.slot[-3],rescue?3:undefined);
    deny(match,[1],'discover',0);
    command(match,[0],'discover',0);
    deny(match,[0],'give',1,2,false); // Communion cannot reach a distant traveler.
    const request = command(match,[0],'give',2,2,false);
    assert.equal(request.decision,2);
    const accepted = command(match,[2],'respond',true);
    assert.deepEqual(accepted.game.p[0].h,[rescue?3:7]);
    assert.deepEqual(accepted.game.p[2].h,[4,2]);
    const next = command(match,[0],'nextTurn');
    assert.equal(next.decision,1);
    assert.equal(next.game.landingFall,null);
  }
});

test('A Hard Fall reveals just the landing Path and Guide online', () => {
  const match = createMatch(names, fixture({phase:'after', dice:[2,6], rolled:true}));
  assert.deepEqual(match.view().game.map, {});
  const { game } = command(match,[0],'move',-2);
  assert.deepEqual(game.map, {'-2':1});
  assert.deepEqual(game.slot, {'-1':-1, '-2':1, '-3':-1, '-4':-1, '-5':-1});
  assert.equal(game.phase,'discover');
  assert.equal(game.stats.falls,0);
  command(match,[0],'discover',-1);
  assert.deepEqual(command(match,[0],'nextTurn').game.map,game.map);
});

test('Ordinary Dark arrivals can offer a gift online after a rescue', () => {
  const game = fixture({phase:'after', dice:[2,5], rolled:true, revealed:[11]});
  game.p[2].x = -1;
  game.seen[-1] = true;
  game.slot[1] = game.slot[-1];
  delete game.slot[-1];
  const match = createMatch(names, game);
  deny(match,[0],'give',2,2,false);
  command(match,[0],'move',-2);
  command(match,[1],'catchFall');
  assert.equal(command(match,[0],'discover',0).game.p[0].h.includes(3),true);
  deny(match,[0],'give',1,2,false);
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
  assert.deepEqual(accepted.game.map, called.game.map);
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

test('The active traveler can move directly to the Temple of Return on a Light win, even under Benevolence', () => {
  for (const origin of [0, 1]) {
    const g = fixture({origin, phase: 'after', rolled: true, dice: [4, 3], revealed: [2], sky: 2});
    g.p[0].x = origin;
    [g.map[1], g.map[4]] = [g.map[4], g.map[1]];
    g.seen[1] = g.seen[4] = true;
    g.slot[1] = g.slot[-1];
    g.slot[4] = g.slot[-2];
    delete g.slot[-1];
    delete g.slot[-2];
    const match = createMatch(names, g);
    const before = match.view().game;
    deny(match, [1], 'move', 4);
    deny(match, [0], 'move', 3); // The Temple gives no intermediate stops.
    const landing = command(match, [0], 'move', 4);
    assert.equal(landing.decision, 0);
    assert.equal(landing.prompt, null);
    assert.equal(landing.game.phase, 'done');
    assert.deepEqual(landing.game.p.map(p => p.x), [4, 0, 0, 0]);
    assert.deepEqual(landing.game.p.map(p => p.h), g.p.map(p => p.h));
    assert.deepEqual(landing.game.slot, before.slot);
    assert.deepEqual(landing.game.map, before.map); // Light II and III stay hidden.
    deny(match, [0], 'beacon', 1);
    deny(match, [0, 1], 'beacon', 1);
    deny(match, [0], 'move', 3);
  }
});

test('The Temple shortcut requires a revealed, guided Temple and a Light win from Origin or Light', () => {
  const g = fixture({phase: 'after', rolled: true, dice: [4, 3], revealed: [2], sky: 2});
  [g.map[1], g.map[4]] = [g.map[4], g.map[1]];
  g.seen[4] = true;
  deny(createMatch(names, g), [0], 'move', 4); // Revealed but empty.
  g.slot[4] = g.slot[-2];
  delete g.slot[-2];
  g.seen[4] = false;
  deny(createMatch(names, g), [0], 'move', 4); // Hidden.
  g.seen[4] = true;
  for (const dice of [[3, 4], [3, 3]]) {
    deny(createMatch(names, {...g, dice}), [0], 'move', 4);
  }
  g.p[0].x = g.origin = -1;
  g.seen[-1] = g.known[-1] = true;
  deny(createMatch(names, g), [0], 'move', 4);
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

test('A final Alchemist flip and Architect swap both leave a single Fall awaiting selection', () => {
  const g = fixture({phase: 'after', dice: [1, 5], rolled: true});
  g.p[0].h = [1];
  g.slot[-2] = 2;
  g.seen[-1] = g.seen[-2] = true;
  const first = createMatch(names, g);
  const flipped = command(first, [0], 'change', 1, 1);
  assert.deepEqual(flipped.game.dice, [1, 2]);
  assert.equal(flipped.game.phase, 'after');
  assert.equal(flipped.game.p[0].x, 0);
  g.p[0].h = [8];
  g.slot[-5] = 1;
  const match = createMatch(names, g);
  const swapped = command(match, [0], 'swap', -2, -1);
  assert.equal(swapped.game.map[-2], 0);
  assert.equal(swapped.game.p[0].x, 0);
  assert.equal(swapped.game.phase, 'after');
  deny(match, [0], 'move', -2);
  const landing = command(match, [0], 'move', -1);
  assert.equal(landing.game.landingFall, 'Fall');
  assert.equal(landing.game.p[0].x, -1);
});

test('Neither a remote nor a local Beacon rescue commits a pending Fall', () => {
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
    assert.equal(game.p[0].x, -1);
    assert.equal(game.phase, 'after');
    assert.deepEqual(game.dice, [2, 5]);
    deny(match, [1], 'move', -2);
    const landing = command(match, [0], 'move', -2);
    assert.equal(landing.game.p[0].x, -2);
    assert.equal(landing.game.phase, 'discover');
  }
});


test('With Harmony, matching faces still let the active traveler reveal or quiet one Celestial', () => {
  // Harmony, Isolation and Communion are face up. The active traveler is Attuned.
  for (const action of ['reveal', 'quiet']) {
    const g = fixture({phase: 'after', rolled: true, dice: [5,5], revealed: [1,6,11], sky: 11});
    g.p[0].h.push(g.slot[-1]);
    delete g.slot[-1];
    [g.spread[0],g.spread[6]] = [g.spread[6],g.spread[0]];
    const match = createMatch(names,g);
    deny(match,[1],'quiet',0);
    deny(match,[0],'quiet',6); // position 6 is hidden even though card 6 is visible
    deny(match,[0],'reveal',0);
    deny(match,[0],'move',1);
    const {game} = command(match,[0],action,action === 'reveal' ? 6 : 0);
    assert.equal(game.phase,'done');
    assert.equal(game.p[0].x,0);
    assert.equal(game.stats.draws,Number(action === 'reveal'));
    assert.deepEqual(game.revealed,action === 'reveal' ? [1,6,11,0] : [1,11]);
    assert.equal(game.spread[0],action === 'quiet' ? -1 : 6);
    assert.equal(game.spread[6],action === 'reveal' ? 0 : -1);
    deny(match,[0],'reveal',2);
    deny(match,[0],'quiet',11);
  }
});

test('Communion cannot bypass a roll, a double one, the Fool or Balance', () => {
  for (const [tile, hand, dice, sky] of [
    [8,[2],[1,1],[1,11]], [8,[2],[5,2],[1,11]], [8,[2],[3,3],[1]],
    [8,[6],[3,3],[1,11]], [8,[],[5,4],[11]], [11,[],[5,4],[11]], [3,[],[5,4],[11]],
  ]) {
    const x = tile < 8 ? -1 : 1;
    const game = fixture({phase:'after',origin:x,rolled:true,dice,revealed:sky,sky:sky.at(-1)});
    game.p[0].x = x;
    game.p[0].h = hand;
    game.map[x] = tile;
    const match = createMatch(names,game);
    deny(match,[0],'quiet',sky.at(-1));
    if (dice[0] !== dice[1] || dice[0] === 1) deny(match,[0],'reveal',4);
    if (dice[0] === 1) assert.deepEqual(command(match,[0],'settleTie').game.revealed,[]);
  }
  for (const phase of ['before','spread','done']) {
    const match = createMatch(names, fixture({phase, revealed:[11], sky:11}));
    deny(match,[0],'quiet',11);
  }
});

test('Communion can quiet itself at a threshold, including when every card is face up', () => {
  const all = Array.from({length:12},(_,i)=>i);
  for (const revealed of [[11], all]) {
    const game = fixture({origin:-5, test:true, phase:'after', rolled:true, dice:[4,4], revealed, sky:11});
    game.p[0].x = -5;
    const match = createMatch(names,game);
    const after = command(match,[0],'quiet',11).game;
    assert.equal(after.phase,'done');
    assert.equal(after.spread[11],-1);
    assert.equal(after.p[0].x,-5);
    assert.equal(after.sky,revealed.at(-2) ?? -1);
    assert.deepEqual(after.revealed,revealed.slice(0,-1));
    assert.equal(after.stats.draws,0);
    deny(match,[0],'resolveTest');
    deny(match,[0],'quiet',1);
  }
});


test('Online Harmony gives Light movement on Balance even with the Observatory and Communion', () => {
  const g = observatoryGame({dice: [4, 5], revealed: [1, 11]});
  g.p[0].h.push(g.slot[-2]); // Attuned brings Light up to 5.
  delete g.slot[-2];
  const match = createMatch(names, g);
  deny(match, [0], 'reveal', 2);
  deny(match, [0], 'quiet', 11);
  deny(match, [0], 'settleTie');
  deny(match, [1], 'move', 1);
  const landing = command(match, [0], 'moveOffer', 1, 0, 2).game;
  assert.equal(landing.phase, 'done');
  assert.equal(landing.p[0].x, 1);
  assert.deepEqual(landing.preview, []);
  assert.deepEqual(landing.revealed, g.revealed);
  assert.equal(landing.stats.draws, 0);
});

test('Online Balance respects Mercy’s Well and the Fault Line before Harmony, even with Reversal', () => {
  for (const x of [-1, 1]) {
    // Harmony, Reversal and Communion.
    const g = fixture({origin:x, phase:'after', rolled:true, dice:[4,5], revealed:[1,9,11], sky:11});
    g.p[0].x = x;
    g.p[0].h.push(g.slot[-2]);
    delete g.slot[-2];
    // Move Mercy’s Well (Dark IV) or the Fault Line (Light IV) one step from Origin.
    [g.map[x], g.map[4 * x]] = [g.map[4 * x], g.map[x]];
    g.seen[x] = true;
    if (x > 0) {
      g.slot[1] = g.slot[-1];
      delete g.slot[-1];
      const shielded = createMatch(names, {...g, revealed: [...g.revealed, 2], sky: 2});
      deny(shielded, [0], 'ignorePath'); // Obsolete clients cannot toggle the passive effect.
      deny(shielded, [0], 'quiet', 11);
      const ascent = command(shielded, [0], 'moveOffer', 2, 0, 2).game;
      assert.equal(ascent.p[0].x, 2);
      assert.equal(ascent.landingFall, null);
    }
    const match = createMatch(names, g);
    deny(match, [0], 'reveal', 5);
    deny(match, [0], 'quiet', 1);
    deny(match, [0], 'settleTie');
    if (x > 0) deny(match, [0], 'moveOffer', 2, 0, 2);
    const landing = command(match, [0], 'move', 0).game;
    assert.equal(landing.p[0].x, 0);
    assert.equal(landing.phase, 'done');
    assert.deepEqual(landing.revealed, g.revealed);
    assert.equal(landing.landingFall, x > 0 ? 'Fall' : null);
  }
});

test('Lost travelers can use Harmony to pass either threshold on Balance', () => {
  for (const x of [5, -5]) {
    const g = fixture({origin: x, phase: 'after', test: true, rolled: true,
      dice: [5, 4], revealed: [1, 11], sky: 11});
    g.p[0].x = x;
    g.p[1].h.push(g.p[0].h.pop());
    if (x > 0) g.slot = {1: 0, 2: 1, 3: 6, 4: 7, 5: 8};
    const match = createMatch(names, g);
    deny(match, [0], 'reveal', 2);
    deny(match, [0], 'quiet', 11);
    deny(match, [0], 'settleTie');
    const after = command(match, [0], 'resolveTest').game;
    assert.deepEqual(after.revealed, g.revealed);
    if (x > 0) assert.equal(after.end, 'Enlightenment');
    else {
      assert.equal(after.phase, 'done');
      assert.equal(after.p[0].x, -4);
    }
  }
});

function observatoryGame(overrides = {}) {
  const g = fixture({phase:'after', rolled:true, dice:[3,3], revealed:[11], sky:11, ...overrides});
  g.p[1].x = 2;
  g.seen[2] = true;
  g.slot[2] = g.slot[-1];
  delete g.slot[-1];
  // Make sure spread positions and card IDs are different for the preview.
  [g.spread[2],g.spread[9]] = [g.spread[9],g.spread[2]];
  return g;
}

test('Online Observatory shows only two candidates and only the chosen one stays face up', () => {
  for (const chosen of [2, 9]) {
    const match = createMatch(names, observatoryGame());
    const hidden = Array(11).fill(-1).concat(11);
    deny(match,[1],'reveal',2);
    const first = command(match,[0],'reveal',2);
    assert.equal(first.decision,0);
    assert.equal(first.game.phase,'spread');
    assert.deepEqual(first.game.spread,hidden);
    assert.deepEqual(first.game.preview,[2]);
    assert.deepEqual(first.game.revealed,[11]);
    deny(match,[0],'reveal',2);
    deny(match,[0],'quiet',11);
    deny(match,[0],'change',2,0);
    deny(match,[0],'give',2,2,false);
    deny(match,[1],'reveal',9);
    const second = command(match,[0],'reveal',9);
    assert.equal(second.game.phase,'spread');
    assert.equal(second.game.sky,11);
    assert.deepEqual(second.game.preview,[2,9]);
    assert.deepEqual(second.game.spread,[-1,-1,9,-1,-1,-1,-1,-1,-1,2,-1,11]);
    assert.deepEqual(second.game.revealed,[11]);
    assert.equal(second.game.stats.draws,0);
    deny(match,[0],'reveal',8);
    deny(match,[0],'quiet',11);
    deny(match,[0],'stay');
    const last = command(match,[0],'reveal',chosen).game;
    hidden[chosen] = chosen === 2 ? 9 : 2;
    assert.deepEqual(last.spread,hidden);
    assert.equal(last.phase,'done');
    assert.equal(last.sky,hidden[chosen]);
    assert.equal(last.stats.draws,1);
    assert.deepEqual(last.revealed,[11,hidden[chosen]]);
    deny(match,[0],'reveal',chosen === 2 ? 9 : 2);
    deny(match,[0],'quiet',11);
  }
});

test('The traveler at the Observatory still previews both cards under Benevolence', () => {
  const g = observatoryGame({a: 1, origin: 2, revealed: [2], sky: 2});
  const match = createMatch(names, g);
  const first = command(match, [1], 'reveal', 0).game;
  assert.deepEqual(first.preview, [0]);
  assert.equal(first.spread[0], -1);
  const both = command(match, [1], 'reveal', 1).game;
  assert.deepEqual(both.spread.slice(0, 2), [0, 1]);
  const chosen = command(match, [1], 'reveal', 1).game;
  assert.deepEqual(chosen.revealed, [2, 1]);
  assert.equal(chosen.phase, 'done');
});

test('Observatory skips previews when quieting, on double ones or with one hidden Celestial', () => {
  const quiet = createMatch(names, observatoryGame());
  const closed = command(quiet,[0],'quiet',11).game;
  assert.equal(closed.phase,'done');
  assert.deepEqual(closed.revealed,[]);
  const reset = createMatch(names, observatoryGame({dice:[1,1]}));
  deny(reset,[0],'reveal',1);
  const cleared = command(reset,[0],'settleTie').game;
  assert.equal(cleared.phase,'done');
  assert.deepEqual(cleared.spread, Array(12).fill(-1));
  const one = createMatch(names, observatoryGame({revealed:[0,1,2,3,4,5,6,7,8,10,11]}));
  const opened = command(one,[0],'reveal',2).game;
  assert.equal(opened.phase,'done');
  assert.equal(opened.sky,9);
  assert.equal(opened.stats.draws,1);
  assert.equal(opened.revealed.length,12);
});
