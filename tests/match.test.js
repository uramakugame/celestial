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
    p: initial.p.map((p, i) => ({ ...p, h: [i + 2] })),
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
test('Only the active traveler can confirm Oppression online and the server rerolls only Light', () => {
  for (const duality of [false, true]) {
    const g = fixture({ phase: 'oppression', rolled: true, dice: [6, 6], sky: 7,
      revealed: duality ? [8, 7] : [7] });
    const match = createMatch(names, g);
    assert.equal(match.view().decision, 0);
    deny(match, [1], 'rerollOppression');
    deny(match, [0], 'rerollOppression', 3);
    deny(match, [0], 'change', 2, 0);
    deny(match, [0], 'give', 1, 2, false);
    deny(match, [0], 'reveal', 1);
    deny(match, [0], 'settleTie');
    deny(match, [0], 'roll');
    const { game, decision, castIndex } = command(match, [0], 'rerollOppression');
    assert.equal(decision, 0);
    assert.equal(game.phase, 'after');
    assert.equal(castIndex, 0);
    assert.equal(game.rollNotes.length, 1);
    assert.ok(game.dice.every(n => Number.isInteger(n) && n >= 1 && n <= 6));
    assert.equal(game.dice[1], 6);
    deny(match, [0], 'rerollOppression');
  }
});
test('Online matches reject Guide and Path changes while Providence may reroll Light once', () => {
  for (const face of [1, 4, 6]) {
    const g = fixture({ origin: -1, phase: 'after', rolled: true, dice: [face, face],
      revealed: [8, 10, 3], sky: 3 });
    g.p[0].x = -1;
    g.p[0].h.push(g.slot[-2]); // Weaver and Alchemist, borrowing the watching Seer.
    delete g.slot[-2];
    [g.map[-1], g.map[-2]] = [g.map[-2], g.map[-1]];
    g.seen[-1] = g.known[-1] = true;
    const match = createMatch(names, g);
    for (const [source, index] of [[0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2],
      ['Echoing Depths', 1], ['Echo Cave', 1], ['Providence', 1], ['Providence', 2]])
      deny(match, [0], 'change', source, index);
    deny(match, [1], 'change', 'Providence', 0);
    const { game, castIndex } = command(match, [0], 'change', 'Providence', 0);
    assert.equal(castIndex, 0);
    assert.equal(game.dice[1], face);
    assert.deepEqual(game.revealed, [8, 10]);
    assert.equal(game.spread[3], -1);
    assert.deepEqual(game.usedGuides, []);
    deny(match, [0], 'change', 'Providence', 0);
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
test('Restoring a Willow offer drops a stale Martyr prompt when Harmony no longer gives a win', () => {
  // In the old rules Willow stacked with Attuned, producing a 5–5 tie for Harmony.
  const g = fixture({origin: -1, phase: 'offer', rolled: true, dice: [3, 5], revealed: [1, 0],
    to: 1, pending: {x: 1, steps: 2}});
  g.p[0].h.push(g.p[2].h.pop());
  g.map[-1] = 7;
  g.seen[-1] = g.known[-1] = true;
  g.p[0].x = -1;
  const match = createMatch(names, g, '5/5', {prompt: {kind: 'martyr', to: 3, guide: 5}});
  const view = match.view();
  assert.equal(view.decision, 0);
  assert.equal(view.game.phase, 'after');
  assert.deepEqual(view.game.dice, [3, 5]);
  assert.deepEqual(view.game.p, g.p);
  deny(match, [3], 'respond', true);
  assert.equal(command(match, [0], 'move', -2).game.p[0].x, -2);
});
test('Mid-roll gifts at the Willow break Balance when Attuned becomes Guided, even without Eclipse', () => {
  for (const shepherd of [false, true]) for (const eclipse of [false, true]) {
    const g = fixture({origin:-1, phase:'after', rolled:true, dice:[5,6], revealed: eclipse ? [5] : []});
    g.map[-1] = 7; // The Weeping Willow
    g.seen[-1] = g.known[-1] = true;
    g.p[0].x = -1;
    g.p[0].h.push(g.p[2].h.pop());
    if (!shepherd) g.p[1].x = -1;
    const match = createMatch(names, g);
    deny(match, [0], 'move', 0); // Attuned alone produces Balance.
    deny(match, [0], 'move', -3);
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
    assert.deepEqual(accepted.game.dice, [5,6]);
    assert.deepEqual(accepted.game.p.map(p => p.h), [[4],[3,2],[],[5]]);
    deny(match, [0], 'change', 2, 0);
    deny(match, [0], 'settleTie');
    const landing = command(match, [0], 'move', -3).game;
    assert.equal(landing.landingFall, 'Hard Fall');
    assert.equal(landing.p[0].x, -3);
  }
});
test('Giving away the last Guide at the Willow preserves a Light win unless Eclipse blocks it', () => {
  for (const eclipse of [false, true]) {
    const g = fixture({origin: -1, phase: 'after', rolled: true, dice: [4, 3], revealed: eclipse ? [5] : []});
    g.map[-1] = 7;
    g.seen[-1] = g.known[-1] = true;
    g.p[0].x = g.p[1].x = -1;
    const match = createMatch(names, g);
    const pending = command(match, [0], 'give', 1, 2, false);
    assert.equal(pending.decision, 1);
    const accepted = command(match, [1], 'respond', true);
    assert.deepEqual(accepted.game.p[0].h, []);
    assert.deepEqual(accepted.game.dice, [4, 3]);
    if (eclipse) {
      deny(match, [0], 'move', 0);
      assert.equal(command(match, [0], 'settleTie').game.phase, 'done');
    } else {
      deny(match, [0], 'settleTie');
      assert.equal(command(match, [0], 'move', 0).game.p[0].x, 0);
    }
  }
});
test('The Shepherd can offer a distant gift from Origin immediately after leaving the Temple', () => {
  const g = fixture({ origin: 1, phase: 'after', rolled: true, dice: [2, 5] });
  g.map[1] = 15; // Abandoned Monastery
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
test('The Lost Woods permits a distant gift with consent without needing Benevolence', () => {
  const g = fixture();
  g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd at Origin.
  g.map[1] = 12;
  g.p[1].x = 1;
  g.seen[1] = true;
  g.slot[1] = g.slot[-1];
  delete g.slot[-1];
  const match = createMatch(names, g);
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
test('Dark movement under Duality invokes the Guardian owner and returns landing choices to the traveler', () => {
  for (const rescue of [true,false]) {
    const game = fixture({phase:'after',dice:[2,4],rolled:true,revealed:[8]});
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
    const game = fixture({phase:'after', dice:[2,6], rolled:true, revealed:[4,11]});
    game.p[2].x = rescue ? -2 : -4; // A companion passed en route cannot intervene.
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
    assert.equal(arrival.game.caughtBy,null);
    if (rescue) {
      deny(match,[0],'give',2,2,false);
      assert.deepEqual(match.view().game.p[0].h,[2,3]);
    } else {
      const request = command(match,[0],'give',2,2,false);
      assert.equal(request.decision,2);
      const accepted = command(match,[2],'respond',true);
      assert.deepEqual(accepted.game.p[0].h,[7]);
      assert.deepEqual(accepted.game.p[2].h,[4,2]);
    }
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

test('A companion at the required Hard Fall plus Undertow landing keeps the Guardian in hand', () => {
  for (const mover of [0,1,2,3]) {
    const game = fixture({a:mover, phase:'after', dice:[2,6], rolled:true, revealed:[4]});
    game.p.forEach((p,i) => { if (i !== mover) p.x = -3; });
    game.seen[-3] = true;
    game.slot[1] = game.slot[-3];
    delete game.slot[-3];
    const match = createMatch(names,game);
    deny(match,[mover],'move',-4);
    const arrival = command(match,[mover],'move',-3);
    assert.equal(arrival.decision,mover);
    assert.equal(arrival.game.phase,'done');
    assert.equal(arrival.game.landingFall,'Hard Fall');
    assert.equal(arrival.game.caughtBy,[1,0,3,2][mover]);
    assert.equal(arrival.game.slot[-3],undefined);
    assert.deepEqual(arrival.game.p[1].h,[3]);
    assert.equal(command(match,[mover],'nextTurn').game.caughtBy,null);
  }
});

test('Ordinary Dark arrivals can offer a gift online after a rescue', () => {
  const game = fixture({phase:'after', dice:[2,5], rolled:true, revealed:[11]});
  game.p[2].x = game.p[3].x = -1;
  game.seen[-1] = true;
  game.slot[1] = game.slot[-1];
  delete game.slot[-1];
  const match = createMatch(names, game);
  deny(match,[0],'give',2,2,false);
  deny(match,[0],'move',-2);
  const arrival = command(match,[0],'move',-1);
  assert.equal(arrival.decision,0);
  assert.equal(arrival.prompt,null);
  assert.equal(arrival.game.phase,'done');
  assert.equal(arrival.game.caughtBy,2);
  assert.equal(arrival.game.slot[-1],undefined);
  deny(match,[1],'catchFall');
  deny(match,[1],'fall');
  deny(match,[0],'give',1,2,false);
  const gift = command(match,[0],'give',2,2,false);
  assert.equal(gift.decision,2);
  assert.equal(gift.prompt.kind,'gift');
  const accepted = command(match,[2],'respond',true);
  assert.deepEqual(accepted.game.p[0].h,[]);
  assert.deepEqual(accepted.game.p[1].h,[3]);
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

test('A Shepherd can keep watch and send the Seer, but cannot pull anyone off the Precipice', () => {
  for (const giveFirst of [false, true]) {
    const g = fixture({origin: -1, phase: 'after', rolled: true, dice: [5, 2]});
    g.p[0].x = -1;
    g.p[1].x = -5;
    g.seen[-1] = g.known[-1] = g.known[-5] = true;
    [g.slot[-1], g.p[0].h[0]] = [g.p[0].h[0], g.slot[-1]];
    g.p[0].h.push(g.p[2].h.pop()); // Seer and Shepherd.
    const match = createMatch(names, g);
    deny(match, [0], 'beacon', 1);
    deny(match, [0, 1], 'beacon', 1);
    deny(match, [1], 'stay');
    if (!giveFirst) command(match, [0], 'stay');
    const gift = command(match, [0], 'give', 1, 0, true);
    assert.equal(gift.decision, 1);
    deny(match, [0], 'nextTurn');
    deny(match, [0], 'respond', true);
    command(match, [1], 'respond', true);
    if (giveFirst) command(match, [0], 'stay');
    const {game, decision, prompt} = match.view();
    assert.equal(decision, 0);
    assert.equal(prompt, null);
    assert.equal(game.phase, 'done');
    assert.deepEqual(game.p.map(p => p.x), [-1, -5, 0, 0]);
    assert.deepEqual(game.p.map(p => p.h), [[4], [3, 0], [], [5]]);
    assert.deepEqual(game.usedGuides, [4]);
    deny(match, [0], 'stay');
    deny(match, [0], 'move', 0);
    const next = command(match, [0], 'nextTurn');
    assert.equal(next.decision, 1);
    assert.equal(next.game.test, true);
    assert.equal(next.game.origin, -5);
    deny(match, [1], 'move', -1);
  }
});

test('Only the traveler who wins Light can follow an occupied Beacon, even from an Abyss Roll', () => {
  for (const x of [-4, -5]) {
    const g = fixture({origin: x, test: x === -5, phase: 'after', rolled: true, dice: [5, 2]});
    g.p[0].x = x;
    g.p[1].x = -1;
    g.seen[x] = g.known[x] = g.seen[-1] = g.known[-1] = true;
    const match = createMatch(names, g);
    deny(match, [1], 'move', -1);
    deny(match, [0], 'move', -2);
    const landing = command(match, [0], 'move', -1);
    assert.equal(landing.decision, 0);
    assert.equal(landing.prompt, null);
    assert.equal(landing.game.test, false);
    assert.deepEqual(landing.game.p.map(p => p.x), [-1, -1, 0, 0]);
    assert.equal(landing.game.map[-2], undefined);
    assert.equal(landing.game.slot[-2], -1);
    deny(match, [0], 'move', 0);
    if (g.test) {
      const normal = command(createMatch(names, g), [0], 'resolveTest');
      assert.equal(normal.game.p[0].x, -4);
      assert.equal(normal.game.test, false);
    }
    for (const dice of [[2, 5], [4, 4]]) deny(createMatch(names, {...g, dice}), [0], 'move', -1);
    deny(createMatch(names, {...g, revealed: [5]}), [0], 'move', -1); // Eclipse.
    g.p[1].x = 0;
    deny(createMatch(names, g), [0], 'move', -1); // A Guide alone cannot keep watch.
  }
});

test('Leaving the Seer for a companion rechecks the Abyss result before following the Beacon', () => {
  for (const dark of [3, 4]) {
    const g = fixture({origin: -5, test: true, phase: 'after', rolled: true, dice: [5, dark]});
    g.p[0].x = g.p[2].x = -5;
    g.p[1].x = -1;
    g.seen[-1] = g.known[-1] = g.known[-5] = true;
    [g.slot[-1], g.p[0].h[0]] = [g.p[0].h[0], g.slot[-1]];
    g.p[2].h.push(g.slot[-5]);
    delete g.slot[-5];
    const match = createMatch(names, g);
    command(match, [0], 'leaveGuide', 0);
    if (dark === 4) {
      // Becoming Lost changes 5–4 to Balance, invalidating a stale route.
      deny(match, [0], 'move', -1);
      deny(match, [0], 'resolveTest');
      command(match, [0], 'settleTie');
    } else command(match, [0], 'move', -1);
    const {game} = match.view();
    assert.equal(game.slot[-5], 0);
    assert.equal(game.p[2].x, -5);
    assert.equal(game.p[0].x, dark === 4 ? -5 : -1);
  }
});

test('An old checkpoint gains public journey memories, without revealing the next card or hidden Guide', () => {
  const g = fixture({origin: -4, phase: 'after', dice: [2, 5], rolled: true});
  g.p[0].x = -4;
  g.seen[-4] = g.known[-4] = true;
  delete g.story;
  for (const p of g.p) delete p.memory;
  const match = createMatch(names, g);
  const before = match.view().game;
  assert.equal(before.p[0].memory.excursion, -1);
  assert.equal(before.p[0].memory.precipice, 0);
  assert.equal(before.slot[-5], -1);
  assert.equal(before.map[-3], undefined);
  deny(match, [1], 'move', -5);
  const after = command(match, [0], 'move', -5).game;
  assert.equal(after.p[0].memory.precipice, 1);
  assert.equal(after.p[1].memory.precipice, 0);
  assert.equal(after.slot[-5], 8);
  assert.equal(after.map[-3], undefined);
  assert.equal(after.slot[-3], -1);
  assert.deepEqual(after.spread, before.spread);
  assert.equal(after.story.four, false);
  assert.deepEqual(match.view().game, after);
});

test('Stargazer’s Point offers the active traveler a stay on a Light win and still helps companions', () => {
  const g = fixture({origin: 2, phase: 'after', rolled: true, dice: [5, 2]});
  g.p[0].x = 2;
  g.seen[2] = true;
  g.slot[2] = g.slot[-1];
  delete g.slot[-1];
  g.seen[3] = true;
  g.slot[3] = g.slot[-2];
  delete g.slot[-2];
  const match = createMatch(names, g);
  deny(match, [1], 'stay');
  deny(match, [0], 'nextTurn');
  assert.equal(command(match, [0], 'stay').game.p[0].memory.stargaze, 1);
  deny(match, [0], 'stay');
  const next = command(match, [0], 'nextTurn').game;
  assert.equal(next.p[0].memory.stargaze, 1);
  assert.equal(next.p[0].x, 2);
  assert.equal(command(createMatch(names, g), [0], 'move', 3).game.p[0].x, 3);
  // In a separate match, a traveler still at the Point helps a companion.
  const stars = createMatch(names, {...g, a: 1, origin: 0, dice: [3, 3]});
  deny(stars, [0], 'reveal', 1);
  assert.deepEqual(command(stars, [1], 'reveal', 1).game.preview, [1]);
  assert.deepEqual(command(stars, [1], 'reveal', 2).game.preview, [1, 2]);
  assert.deepEqual(command(stars, [1], 'reveal', 2).game.revealed, [2]);
});

test('The active traveler can move directly to the Waystone on a Light win, even under Benevolence', () => {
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

test('A Fall allows the Alchemist to flip, while the Architect waits for the landing', () => {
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
  deny(match, [0], 'swap', -2, -1);
  deny(match, [0], 'move', -2);
  const landing = command(match, [0], 'move', -1);
  assert.equal(landing.game.landingFall, 'Fall');
  assert.equal(landing.game.p[0].x, -1);
  command(match, [0], 'discover', -1);
  const swapped = command(match, [0], 'swap', -2, -1);
  assert.equal(swapped.game.map[-2], 0);
  assert.equal(swapped.game.phase, 'done');
});

test('Pending Falls allow Take, Swap and a local gift with consent but not a Shepherd request', () => {
  for (const [dark, landing] of [[5, -2], [6, -3]]) {
    const g = fixture({origin:-1, phase:'after', rolled:true, dice:[2, dark]});
    g.p[0].x = g.p[1].x = -1;
    g.p[0].h.push(g.p[2].h.pop()); // Weaver and Shepherd.
    g.seen[-1] = g.known[-1] = true;
    const match = createMatch(names, g);
    deny(match, [0], 'give', 3, 2, true);
    deny(match, [0, 3], 'give', 3, 2, true);
    deny(match, [0], 'give', 3, 2, false);
    const pending = command(match, [0], 'give', 1, 2, false);
    assert.deepEqual(pending.prompt, {kind:'gift', to:1, guide:2, shepherd:false});
    assert.deepEqual(pending.game.p, g.p);
    deny(match, [0], 'move', landing);
    const accepted = command(match, [1], 'respond', true);
    assert.deepEqual(accepted.game.p[0].h, [4]);
    assert.deepEqual(accepted.game.p[1].h, [3, 2]);
    assert.deepEqual(accepted.game.usedGuides, []);
    deny(match, [1], 'pickUp');
    deny(match, [1], 'replaceWatcher', 3);
    deny(match, [0], 'replaceWatcher', 2);
    const swapped = command(match, [0], 'replaceWatcher', 4).game;
    assert.deepEqual(swapped.p[0].h, [0]);
    assert.equal(swapped.slot[-1], 4);
    const taken = command(match, [0], 'pickUp').game;
    assert.deepEqual(taken.p[0].h, [0, 4]);
    assert.deepEqual(taken.dice, [2, dark]);
    assert.equal(taken.phase, 'after');
    assert.deepEqual(taken.usedGuides, []);
    command(match, [0], 'leaveGuide', 0);
    deny(match, [0], 'discover', 0);
    deny(match, [0], 'requestGuide', 3);
    deny(match, [0, 3], 'requestGuide', 3, 5);
    command(match, [0], 'move', landing);
    command(match, [0], 'discover', -1);
    assert.equal(command(match, [0], 'requestGuide', 3).decision, 3);
    command(match, [3], 'respond', false);
    command(match, [0], 'pickUp');
    assert.equal(command(match, [0], 'leaveGuide', 4).game.slot[landing], 4);
    assert.deepEqual(command(match, [0], 'replaceWatcher', g.slot[landing]).game.p[0].h, [4]);
  }
});

test('Leaving the Fool during a Hard Fall restores Reversal unless Transcendence keeps the Fool active', () => {
  for (const transcendence of [false, true]) {
    const g = fixture({origin:-1, phase:'after', rolled:true, dice:[2,6], revealed:transcendence ? [9,10] : [9]});
    g.p[0].x = -1;
    g.seen[-1] = g.known[-1] = true;
    [g.p[0].h[0], g.slot[-3]] = [g.slot[-3], g.p[0].h[0]];
    g.slot[1] = g.slot[-1];
    delete g.slot[-1];
    const match = createMatch(names, g);
    deny(match, [0], 'stay');
    const left = command(match, [0], 'leaveGuide', 6);
    assert.equal(left.game.slot[-1], 6);
    if (transcendence) {
      deny(match, [0], 'stay');
      assert.deepEqual(command(match, [0], 'pickUp').game.p[0].h, [6]);
      assert.equal(command(match, [0], 'move', -3).game.landingFall, 'Hard Fall');
    } else {
      deny(match, [0], 'move', -3);
      assert.equal(command(match, [0], 'stay').game.keptWatch, true);
    }
  }
});

test('A Dark threshold roll permits a Shepherd request at either end', () => {
  for (const x of [-5, 5]) {
    const g = fixture({origin:x, phase:'after', rolled:true, dice:[2,6], test:true, a:2});
    g.p[2].x = x;
    g.known[-5] = true;
    if (x > 0) {
      for (let i = 1; i <= 5; i++) {
        g.seen[i] = true;
        g.slot[i] = g.slot[-i];
        delete g.slot[-i];
      }
    }
    const match = createMatch(names, g);
    assert.equal(command(match, [2], 'requestGuide', 1).decision, 1);
    const reply = command(match, [1], 'respond', true, 3);
    assert.deepEqual(reply.game.p[2].h, [4, 3]);
    assert.equal(reply.game.test, true);
    const after = command(match, [2], 'resolveTest').game;
    if (x < 0) assert.equal(after.end, 'the Abyss');
    else assert.equal(after.p[2].x, 4);
  }
});

test('A Dark roll displaces the keeper by at most one extra empty step, even with an unattended Precipice', () => {
  for (const [dark, destination] of [[5, -3], [6, -4]]) {
    const g = fixture({origin: -1, phase: 'after', dice: [2, dark], rolled: true});
    g.p[0].x = -1;
    g.p[1].x = -5;
    g.seen[-1] = g.known[-1] = g.known[-5] = true;
    for (const n of [2, 3, 4]) {
      g.slot[n] = g.slot[-n];
      delete g.slot[-n];
    }
    const match = createMatch(names, g);
    deny(match, [0], 'stay');
    deny(match, [0], 'move', -5);
    const pending = command(match, [0], 'move', destination);
    assert.equal(pending.decision, 1);
    assert.equal(pending.game.catchAt, destination + 1);
    deny(match, [0], 'fall');
    const after = command(match, [1], 'fall');
    assert.equal(after.game.phase, 'done');
    assert.equal(after.game.p[0].x, destination);
    assert.equal(after.game.p[1].x, -5);
    assert.equal(after.game.map[destination + 1], undefined);
    assert.equal(command(match, [0], 'nextTurn').game.test, true);
  }
});

test('Face-down Celestials stay in the shared collection through Communion and Quiet Skies',()=>{
  const g=fixture({phase:'spread',rolled:true,dice:[5,5],revealed:[0,11],sky:11});
  const match=createMatch(names,g);
  const covered=command(match,[0],'quiet',0).game;
  assert.deepEqual(covered.pastSkies,[0,11]);
  assert.equal(covered.spread[0],-1);
  const later=createMatch(names,fixture({phase:'after',rolled:true,dice:[1,1],revealed:[11,4],sky:4,pastSkies:covered.pastSkies}));
  const reset=command(later,[0],'settleTie').game;
  assert.deepEqual(reset.revealed,[]);
  assert.deepEqual(reset.pastSkies,[0,4,11]);
  assert.ok(reset.spread.every(id=>id===-1));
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

test('Communion cannot quiet itself at a threshold, including when every card is face up', () => {
  const all = Array.from({length:12},(_,i)=>i);
  for (const revealed of [[11], all]) {
    const game = fixture({origin:-5, test:true, phase:'after', rolled:true, dice:[4,4], revealed, sky:11});
    game.p[0].x = -5;
    const match = createMatch(names,game);
    deny(match,[0],'quiet',11);
    if (revealed.length === 1) {
      const opened = command(match,[0],'reveal',0).game;
      assert.deepEqual(opened.revealed,[11,0]);
      continue;
    }
    const after = command(match,[0],'quiet',0).game;
    assert.equal(after.phase,'done');
    assert.equal(after.spread[11],11);
    assert.equal(after.spread[0],-1);
    assert.equal(after.p[0].x,-5);
    assert.equal(after.sky,11);
    assert.deepEqual(after.revealed,revealed.slice(1));
    assert.equal(after.stats.draws,0);
    deny(match,[0],'resolveTest');
    deny(match,[0],'quiet',1);
  }
});


test('Online Harmony allows one step or a stay with Stargazer’s Point and Communion', () => {
  const g = observatoryGame({dice: [4, 5], revealed: [1, 11]});
  g.p[0].h.push(g.slot[-2]); // Attuned brings Light up to 5.
  delete g.slot[-2];
  const match = createMatch(names, g);
  deny(match, [0], 'reveal', 2);
  deny(match, [0], 'quiet', 11);
  deny(match, [0], 'settleTie');
  deny(match, [1], 'move', 1);
  deny(match, [0], 'move', 2);
  const stayed = command(createMatch(names, g), [0], 'stay').game;
  assert.equal(stayed.phase, 'done');
  assert.equal(stayed.p[0].x, 0);
  const landing = command(match, [0], 'moveOffer', 1, 0, 2).game;
  assert.equal(landing.phase, 'done');
  assert.equal(landing.p[0].x, 1);
  assert.deepEqual(landing.preview, []);
  assert.deepEqual(landing.revealed, g.revealed);
  assert.equal(landing.stats.draws, 0);
});

test('Online Balance respects Mercy’s Well and Narrow Crossing before Harmony, even with Reversal', () => {
  for (const x of [-1, 1]) {
    // Harmony, Reversal and Communion.
    const g = fixture({origin:x, phase:'after', rolled:true, dice:[4,5], revealed:[1,9,11], sky:11});
    g.p[0].x = x;
    g.p[0].h.push(g.slot[-2]);
    delete g.slot[-2];
    // Move Mercy’s Well (Dark IV) or Narrow Crossing (Light IV) one step from Origin.
    [g.map[x], g.map[4 * x]] = [g.map[4 * x], g.map[x]];
    g.seen[x] = true;
    if (x > 0) {
      g.slot[1] = g.slot[-1];
      delete g.slot[-1];
      const shielded = createMatch(names, {...g, revealed: [...g.revealed, 2], sky: 2});
      deny(shielded, [0], 'ignorePath'); // Obsolete command.
      deny(shielded, [0], 'quiet', 11);
      deny(shielded, [0], 'moveOffer', 2, 0, 2);
      assert.deepEqual(command(shielded, [0], 'bless').game.revealed, g.revealed);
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
    else {
      g.p[1].x = -1; // An occupied Beacon cannot replace the one-step escape on Harmony.
      g.seen[-1] = g.known[-1] = true;
    }
    const match = createMatch(names, g);
    deny(match, [0], 'stay');
    deny(match, [0], 'move', x - 1);
    deny(match, [0], 'move', -1);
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

test('Only eligible off-turn travelers light the Beacon and open Stargazer’s Point for a remote player', () => {
  for (const [carried, secondTraveler, transcendence, available] of [
    [true, false, false, false], [true, true, false, true],
    [false, false, false, true], [false, false, true, false], [false, true, true, false],
  ]) {
    for (const site of [-1, 2]) {
      const g = site === 2 ? observatoryGame() :
        fixture({origin:-5, test:true, phase:'after', rolled:true, dice:[5,2]});
      g.revealed = transcendence ? [10] : [];
      g.sky = transcendence ? 10 : -1;
      g.p[0].x = g.origin;
      g.p[1].x = site;
      if (secondTraveler) g.p[2].x = site;
      g.seen[site] = g.known[site] = g.known[-5] = true;
      // Start the Fool in the first keeper's hand or on the Path itself.
      if (carried) [g.p[1].h[0], g.slot[-3]] = [g.slot[-3], g.p[1].h[0]];
      else [g.slot[site], g.slot[-3]] = [g.slot[-3], g.slot[site]];
      const match = createMatch(names, g);
      if (site === 2) {
        const state = command(match, [0], 'reveal', 1).game;
        assert.deepEqual(state.preview, available ? [1] : []);
        assert.equal(state.phase, available ? 'spread' : 'done');
        assert.equal(state.spread[1], available ? -1 : 1);
      } else if (available) {
        assert.equal(command(match, [0], 'move', -1).game.p[0].x, -1);
      } else {
        deny(match, [0], 'move', -1);
        assert.equal(command(match, [0], 'resolveTest').game.p[0].x, -4);
      }
    }
  }
});

test('An old committed Stargazer’s Point preview can finish once even if its keeper carries the Fool', () => {
  for (const preview of [[2], [2, 9]]) {
    const g = observatoryGame({phase:'spread', preview});
    [g.p[1].h[0], g.slot[-3]] = [g.slot[-3], g.p[1].h[0]];
    const match = createMatch(names, g);
    if (preview.length === 1) command(match, [0], 'reveal', 9);
    assert.deepEqual(match.view().game.preview, [2, 9]);
    deny(match, [0], 'reveal', 0);
    const chosen = command(match, [0], 'reveal', 2).game;
    assert.deepEqual(chosen.preview, []);
    assert.equal(chosen.phase, 'done');
    assert.equal(chosen.spread[9], -1);
  }
});

test('Online Stargazer’s Point lets the active traveler deselect a hidden star and use Communion', () => {
  const match = createMatch(names, observatoryGame({revealed:[0,11]}));
  const hidden = match.view().game.spread;
  const first = command(match, [0], 'reveal', 2).game;
  assert.deepEqual(first.preview, [2]);
  assert.deepEqual(first.spread, hidden);
  deny(match, [1], 'reveal', 2);
  deny(match, [0], 'quiet', 0);
  const cleared = command(match, [0], 'reveal', 2).game;
  assert.equal(cleared.phase, 'spread');
  assert.deepEqual(cleared.preview, []);
  assert.deepEqual(cleared.spread, hidden);
  assert.deepEqual(cleared.revealed, [0,11]);
  assert.deepEqual(cleared.pastSkies ?? [], []);
  assert.equal(cleared.stats.draws, 0);
  deny(match, [0], 'quiet', 11);
  const closed = command(match, [0], 'quiet', 0).game;
  assert.equal(closed.phase, 'done');
  assert.deepEqual(closed.spread, Array(11).fill(-1).concat(11));
});

test('Online Stargazer’s Point shows only two candidates and only the chosen one stays face up', () => {
  for (const chosen of [2, 9]) {
    const match = createMatch(names, observatoryGame());
    const hidden = Array(11).fill(-1).concat(11);
    deny(match,[1],'reveal',2);
    // A discarded first pick stays hidden and cannot replace either visible candidate.
    command(match,[0],'reveal',8);
    assert.deepEqual(command(match,[0],'reveal',8).game.preview,[]);
    const first = command(match,[0],'reveal',2);
    assert.equal(first.decision,0);
    assert.equal(first.game.phase,'spread');
    assert.deepEqual(first.game.spread,hidden);
    assert.deepEqual(first.game.preview,[2]);
    assert.deepEqual(first.game.pastSkies ?? [],[]);
    assert.deepEqual(first.game.revealed,[11]);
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
    assert.deepEqual(last.pastSkies,[2,9,11],'Both public choices are remembered without revealing their positions');
    deny(match,[0],'reveal',chosen === 2 ? 9 : 2);
    deny(match,[0],'quiet',11);
  }
});

test('The traveler at Stargazer’s Point still previews both cards under Benevolence', () => {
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

test('Stargazer’s Point skips previews when quieting, on double ones or with one hidden Celestial', () => {
  const quiet = createMatch(names, observatoryGame({revealed:[0,11]}));
  const closed = command(quiet,[0],'quiet',0).game;
  assert.equal(closed.phase,'done');
  assert.deepEqual(closed.revealed,[11]);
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

test('Abandoned Monastery checks the helper’s Fool and ignores unspent Benevolence for both interventions', () => {
  for (const rescue of ['Guardian', 'Martyr']) {
    for (const [exception, allowed] of [
      ['none', false], ['carried', true], ['watching', false], ['transcendent', true],
      ['transcendence-alone', false], ['benevolence', false],
    ]) {
      const guardian = rescue === 'Guardian', helper = guardian ? 1 : 3;
      const g = fixture({phase:'after', rolled:true, dice:guardian ? [2,4] : [4,2]});
      g.map[2] = 15; // Abandoned Monastery
      g.p[helper].x = 2;
      g.seen[2] = true;
      g.slot[2] = g.slot[-1];
      delete g.slot[-1];
      if (exception === 'carried') {
        g.p[helper].h.push(g.slot[-3]);
        delete g.slot[-3];
      }
      if (exception === 'watching' || exception === 'transcendent')
        [g.slot[2], g.slot[-3]] = [g.slot[-3], g.slot[2]];
      if (exception.startsWith('transcenden')) g.revealed.push(10);
      if (exception === 'benevolence') g.revealed.push(2);
      const match = createMatch(names, g);
      const move = command(match, [0], 'move', guardian ? -2 : 1);
      if (guardian) {
        assert.equal(move.decision, allowed ? helper : 0);
        if (allowed) assert.equal(command(match, [helper], 'catchFall').game.slot[-1], 3);
        else {
          deny(match, [helper], 'catchFall');
          assert.equal(move.game.p[0].x, -2);
          assert.deepEqual(move.game.p[helper].h, [3]);
        }
      } else if (allowed) {
        assert.equal(command(match, [0], 'offer', helper, 5).decision, helper);
        assert.equal(command(match, [helper], 'respond', true).game.slot[1], 5);
      } else {
        deny(match, [0], 'offer', helper, 5);
        assert.equal(command(match, [0], 'offer', 0, 2).game.slot[1], 2);
      }
    }
  }
});

test('A Fool watching the Lost Woods does not affect Shepherd exchanges or hand limits', () => {
  for (const request of [false, true]) {
    const g = fixture();
    g.map[1] = 12;
    g.slot[1] = g.slot[-3]; // Fool
    delete g.slot[-3];
    g.seen[1] = true;
    const receiver = request ? 0 : 1;
    g.p[receiver].x = 1;
    g.origin = g.p[0].x;
    if (request) [g.p[0].h, g.p[2].h] = [g.p[2].h, g.p[0].h];
    else g.p[0].h.push(g.p[2].h.pop());
    const action = request ? ['requestGuide', 1] : ['give', 1, 2, true];
    assert.equal(command(createMatch(names, g), [0], ...action).decision, 1);
    g.revealed = [10];
    const match = createMatch(names, g);
    const offer = command(match, [0], ...action);
    assert.equal(offer.decision, 1);
    assert.deepEqual(offer.game.p[receiver].h, g.p[receiver].h);
    const accepted = command(match, [1], 'respond', true, ...(request ? [3] : []));
    assert.deepEqual(accepted.game.p[receiver].h, request ? [4,3] : [3,2]);
    assert.deepEqual(accepted.game.usedGuides, [4]);
    g.p[receiver].h.push(g.slot[-1]);
    delete g.slot[-1];
    deny(createMatch(names, g), [0], ...action);
  }
});

test('A restored Monastery cancels stale rescue requests and preserves legal offers', () => {
  const {restoreMatch} = require('../match');
  for (const guardian of [true,false]) {
    const g = fixture({phase:'after',rolled:true,dice:guardian ? [2,4] : [4,2]});
    g.seen[2] = true;
    g.p[guardian ? 1 : 3].x = 2;
    g.slot[2] = g.slot[-1];
    delete g.slot[-1];
    const match = createMatch(names, g);
    command(match,[0],'move',guardian ? -2 : 1);
    if (!guardian) command(match,[0],'offer',3,5);
    const checkpoint = match.checkpoint();
    checkpoint.game.map[2] = 15;
    const restored = restoreMatch(checkpoint).view();
    assert.equal(restored.decision, 0);
    assert.equal(restored.prompt, null);
    assert.equal(restored.game.phase, guardian ? 'after' : 'offer');
    assert.deepEqual(restored.game.dice, g.dice);
    if (!guardian) {
      checkpoint.game.p[2].h.push(checkpoint.game.p[0].h.pop());
      assert.equal(restoreMatch(checkpoint).view().game.phase, 'after');
    }
    checkpoint.game.revealed = [2]; // Unspent Benevolence cannot aid another traveler.
    assert.equal(restoreMatch(checkpoint).view().decision, 0);
    checkpoint.game.revealed = [10];
    [checkpoint.game.slot[2], checkpoint.game.slot[-3]] = [checkpoint.game.slot[-3], checkpoint.game.slot[2]];
    assert.equal(restoreMatch(checkpoint).view().decision, guardian ? 1 : 3);
  }
});
