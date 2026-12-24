const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  rand = (n) => Math.floor(Math.random() * n),
  mix = (a) => {
    for (let i = a.length - 1; i; i--) {
      let j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
const nums = arr(11, (i) => i - 5),
  roman = ['', 'I', 'II', 'III', 'IV', 'V'],
  colors = ['#69e6dc', '#ffb576', '#c7a6ff', '#fa94b4'];
const loc = (x) =>
  x === 0
    ? 'Equilibrium'
    : (x > 0 ? 'Light' : 'Dark') + ' ' + (Math.abs(x) == 5 ? 'Threshold' : roman[Math.abs(x)]);
const gname = (g) => guides[g][0],
  skyname = (k) => skies[k]?.[0] || 'Quiet Skies',
  alignment = (k) => (k < 0 ? 'Clear' : k < 4 ? 'Light' : k < 8 ? 'Dark' : 'Neutral');

let s;
const me = () => s.p[s.a],
  who = (i = s.a) => s.p[i].name,
  hand = () => me().h,
  here = () => me().x,
  at = (x) => s.map[x],
  slot = (x) => s.slot[x] != null;
const isPath = (x) => Math.abs(x) > 0 && Math.abs(x) < 5;
function log(t) {
  s.log.unshift([s.turn, t]);
  s.log.length = Math.min(s.log.length, 200);
}
function fresh(names) {
  let bag = mix(arr(9, (i) => i)),
    extra = rand(3);
  s = {
    p: names.map((name, i) => ({
      name,
      x: 0,
      h: bag.splice(0, names.length === 2 || (names.length === 3 && i === extra) ? 2 : 1),
    })),
    a: 0,
    turn: 1,
    slot: {},
    known: {},
    map: {},
    seen: { 0: true, 5: true, '-5': true },
    log: [],
    sky: -1,
    deck: mix(arr(12, (i) => i)),
    discard: [],
    stats: { draws: 0, falls: 0, tests: 0 },
  };
  for (let i = 1; i <= 5; i++) s.slot[-i] = bag.pop();
  for (const d of [-1, 1])
    mix(arr(8, (i) => i + (d > 0 ? 8 : 0)))
      .slice(0, 4)
      .forEach((k, i) => (s.map[d * (i + 1)] = k));
  begin();
  drawSky();
  log('The journey begins at Equilibrium.');
}
function begin(test = Math.abs(here()) === 5) {
  Object.assign(s, {
    test,
    phase: 'before',
    dice: null,
    choices: null,
    used: null,
    usedGuides: [],
    ignored: false,
    declared: null,
    rerolled: [],
    rollNotes: [],
    to: null,
    done: '',
    origin: here(),
    rolled: false,
  });
  if (test) {
    s.stats.tests++;
    log(who() + ' faces the ' + testName() + '.');
  }
}
function drawSky(clear = false) {
  if (!clear && !s.deck.length) s.deck = mix(s.discard.splice(0));
  if (s.sky >= 0) s.discard.push(s.sky);
  s.sky = clear ? -1 : s.deck.pop();
  if (!clear) s.stats.draws++;
  log(clear ? 'Quiet Skies. The Celestial fades.' : skyname(s.sky) + ' now governs the journey.');
}
function path() {
  if (s.test || s.ignored) return -1;
  const k = at(s.origin) ?? -1;
  return s.sky === 5 && k < 8 && k !== 4 ? -1 : k;
}
function sky() {
  if (s.origin === 0) return -1;
  if (s.test) return -1;
  return (path() === 4 && s.sky >= 4 && s.sky < 8) || (path() === 14 && s.sky >= 0 && s.sky < 4)
    ? -1
    : s.sky;
}
const testName = () => (here() > 0 ? 'Enlightenment Roll' : 'Despair Roll');
function permit(k) {
  return (
    hand().includes(k) &&
    !usedGuide(k) &&
    path() !== 15 &&
    (path() !== 13 || s.declared === k) &&
    (!s.test || k < 3)
  );
}
function usedGuide(k) {
  return (s.usedGuides ?? [s.used]).includes(k);
}
function spend(k) {
  s.usedGuides ??= s.used === null ? [] : [s.used];
  s.usedGuides.push(k);
  s.used = k;
  log(who() + ' calls on the ' + gname(k) + '.');
}
function die() {
  return rand(6) + 1;
}

// Roll once per initial pair, including both Seer candidates and playtest rolls.
// Both cards refer to the same initial 6, so they share the forced reroll.
function pair(dice, which = '') {
  const d = dice ? [...dice] : [die(), die()];
  if (d[0] === 6) {
    const causes = [];
    if (path() === 9) causes.push('Trial');
    if (sky() === 7) causes.push('Oppression');
    if (causes.length) {
      d[0] = die();
      recordRoll(
        which + causes.join(' + ') + ' · Light 6 → ' + d[0] + (d[0] === 6 ? ' (same face)' : ''),
      );
    }
  }
  return d;
}
function recordRoll(t) {
  s.rollNotes.push(t);
  log(t);
}
function roll(seer = false, forced = null) {
  if (s.phase !== 'before' && !(s.phase === 'after' && forced)) return;
  if (seer && !permit(0)) return;
  s.rolled = true;
  s.rollNotes = [];
  if (seer) {
    spend(0);
    s.choices = [pair(null, 'First pair · '), pair(null, 'Second pair · ')];
    s.phase = 'choose';
    log('The Seer saw ' + s.choices.map((d) => d.join(' / ')).join(' and ') + '.');
  } else keep(pair(forced));
}
function keep(d) {
  s.rolled = true;
  s.dice = d;
  s.choices = null;
  s.phase = 'after';
  log(who() + ' rolled Light ' + d[0] + ' and Dark ' + d[1] + '.');
}

// One list supplies the central controls, each die, Guide cards and the
// Path / Celestial details. Recompute it after every change, even for ties.
function diceActions() {
  if (s.phase !== 'after' || !s.dice) return [];
  let a = [];
  for (let source of [1, 2])
    if (permit(source)) {
      for (let index of [0, 1]) a.push({ source, index });
    }
  function optional(source, index) {
    if (!s.rerolled.includes(source)) a.push({ source, index });
  }
  if (path() === 1) optional('Refuge', 1);
  if (path() === 7 && !hand().length) optional('Solace', 2);
  if (sky() === 3 && s.dice[0] === 1) optional('Providence', 0);
  return a;
}
function change(source, index) {
  if (!diceActions().some((a) => a.source === source && a.index === index)) return;
  let isGuide = typeof source === 'number';
  if (isGuide) spend(source);
  else s.rerolled.push(source);
  const old = s.dice.slice();
  if (index === 2) s.dice = [die(), die()];
  else s.dice[index] = source === 1 ? 7 - old[index] : die();
  const show = (d) => (index === 2 ? d.join(' / ') : String(d[index]));
  const note = show(old) === show(s.dice) ? (index === 2 ? ' (same pair)' : ' (same face)') : '';
  const name = isGuide ? gname(source) : source;
  recordRoll(
    name + ' · ' + ['Light', 'Dark', 'Both'][index] + ' ' + show(old) + ' → ' + show(s.dice) + note,
  );
}
function healerTargets() {
  // The Healer reacts to finding a Guide after the movement action is complete.
  if (
    s.phase !== 'discover' ||
    !hand().includes(3) ||
    sky() === 6 ||
    path() === 15 ||
    (path() === 13 && s.declared !== 3)
  )
    return [];
  return s.p.map((_, i) => i).filter((i) => i !== s.a && recipient(i));
}
function canUse(k, owner = s.a) {
  if (k === 3) return owner === s.a && healerTargets().length > 0;
  if (k === 5) return s.phase === 'offer' && owner === eligibleMartyr();
  if (owner !== s.a || !permit(k)) return false;
  if (s.phase === 'before')
    return (
      k === 0 ||
      (k === 4 && transfers(true).length > 0) ||
      (k === 6 && path() >= 0) ||
      (k === 8 && swaps().length > 0)
    );
  if (k === 7) return s.phase === 'after' && routes().some((r) => r.w && !r.block);
  return diceActions().some((a) => a.source === k);
}
function scores() {
  return [s.dice[0] + (path() === 0 ? 1 : 0), s.dice[1] + (path() === 8 ? 1 : 0)];
}
function result() {
  let [l, d] = scores();
  if (l !== d) return l > d !== (sky() === 9) ? 'Light' : 'Dark';
  if (path() === 11) return 'Dark';
  if (!hand().length) return path() === 3 || sky() === 1 ? 'Light' : 'Dark';
  return l === 1 ? 'Quiet' : 'Celestial';
}
function done(t) {
  s.phase = 'done';
  s.done = t;
  log(t);
}
function settleTie() {
  const quiet = result() === 'Quiet';
  drawSky(quiet);
  done(
    (quiet ? 'Quiet Skies. No Celestial is active.' : skyname(s.sky) + ' · ' + skies[s.sky][1]) +
      (s.test ? ' Stay here and try again next turn.' : ''),
  );
}
function resolveTest() {
  let r = result();
  if (r === 'Quiet' || r === 'Celestial') return settleTie();
  if (here() > 0 === (r === 'Light')) {
    s.end = here() > 0 ? 'Enlightenment' : 'Despair';
    s.phase = 'end';
    log(who() + ' brought everyone to ' + s.end + '.');
  } else {
    me().x = here() > 0 ? 4 : -4;
    s.seen[here()] = true;
    done(who() + (here() > 0 ? ' steps back to Light IV.' : ' survives and returns to Dark IV.'));
  }
}
function eligibleMartyr() {
  return sky() === 6 ? -1 : s.p.findIndex((p, i) => i !== s.a && p.h.includes(5));
}
function offers(x) {
  let list = hand().map((g) => [s.a, g]),
    a = eligibleMartyr();
  if (a >= 0) list.push([a, 5]);
  return list;
}
function target(d, n, soft = false) {
  let x = Math.max(-5, Math.min(5, here() + d * n));
  if (d < 0 && result() === 'Dark') {
    while (x > 0 && !slot(x)) x--;
  }
  if (x < 0 && result() === 'Dark' && !soft) while (x > -5 && !slot(x)) x--;
  return x;
}
function barred(x) {
  if (x === 5 && [1, 2, 3, 4].some((v) => !slot(v))) return 'First place a Guide on each of Light I–IV.';
  if (x > 0 && !slot(x) && !offers(x).length) return 'A Guide must watch over ' + loc(x) + '.';
  return '';
}
function move(x, w = false) {
  if (barred(x)) return;
  if (w) spend(7);
  if (result() === 'Dark' && here() - x > 1) s.stats.falls++;
  s.to = x;
  if (x > 0 && !slot(x)) s.phase = 'offer';
  else land();
}
function offer(i, g) {
  s.p[i].h.splice(s.p[i].h.indexOf(g), 1);
  s.slot[s.to] = g;
  log(who(i) + ' relinquishes the ' + gname(g) + ' at ' + loc(s.to) + '.');
  land();
}
function land() {
  let x = s.to,
    old = here(),
    trans = sky() === 10 && isPath(old);
  me().x = x;
  s.seen[x] = true;
  log(who() + ' moves from ' + loc(old) + ' to ' + loc(x) + '.');
  if (trans) {
    let pool = arr(8, (i) => i + (old > 0 ? 8 : 0)).filter((k) => !Object.values(s.map).includes(k));
    s.map[old] = pool[rand(pool.length)];
    log('Transformation reveals ' + paths[at(old)][0] + ' at ' + loc(old) + '.');
  }
  if (x < 0 && slot(x)) {
    s.phase = 'discover';
    s.known[x] = true;
    return;
  }
  finishLanding();
}
function finishLanding(msg) {
  done(
    (msg || who() + ' reached ' + loc(here()) + '.') +
      (Math.abs(here()) === 5 ? ' ' + testName() + ' on your next turn.' : ''),
  );
}
function canLeave() {
  return (
    here() < 0 &&
    !slot(here()) &&
    hand().length > 0 &&
    ((s.phase === 'before' && !s.rolled) || s.phase === 'done')
  );
}
function leaveGuide(g) {
  if (!canLeave() || !hand().includes(g)) return;
  const x = here();
  hand().splice(hand().indexOf(g), 1);
  s.slot[x] = g;
  s.known[x] = true;
  const t = who() + ' left the ' + gname(g) + ' at ' + loc(x) + '.';
  log(t);
  if (s.phase === 'done') s.done = t;
}
function discover(i, leaving = null) {
  const x = here(),
    g = s.slot[x];
  if (s.phase !== 'discover' || x >= 0 || g == null) return;
  let t;
  if (i === -1) t = 'The ' + gname(g) + ' stays at ' + loc(x) + '.';
  else if (leaving !== null) {
    const index = hand().indexOf(leaving);
    if (i !== s.a || index < 0) return;
    hand()[index] = g;
    s.slot[x] = leaving;
    s.known[x] = true;
    t = who() + ' took the ' + gname(g) + ' and left the ' + gname(leaving) + ' at ' + loc(x) + '.';
  } else {
    if (!recipient(i)) return;
    if (i !== s.a) {
      if (!healerTargets().includes(i)) return;
      spend(3);
    }
    s.p[i].h.push(g);
    delete s.slot[x];
    t = 'The ' + gname(g) + ' joins ' + who(i) + '.';
  }

  finishLanding(t);
}
function recipient(i) {
  return s.p[i].h.length < 2 && at(s.p[i].x) !== 12;
}
function swaps() {
  let a = [];
  for (let x of nums)
    for (let y of nums)
      if (x < y && x * y > 0 && isPath(x) && isPath(y) && s.seen[x] && s.seen[y]) a.push([x, y]);
  return a;
}
function swap(x, y) {
  spend(8);
  [s.map[x], s.map[y]] = [s.map[y], s.map[x]];
  log('The Architect exchanged ' + loc(x) + ' and ' + loc(y) + '.');
}
function transfers(shepherd = false) {
  let a = [];
  if (sky() === 6) return a;
  s.p.forEach((p, i) => {
    if (i === s.a || (!shepherd && sky() !== 11 && p.x !== here())) return;
    if (recipient(i)) for (let g of hand()) a.push([i, g, null]);
    if (shepherd) return;
    if (recipient(s.a)) for (let g of p.h) a.push([i, null, g]);
    if (at(here()) !== 12 && at(p.x) !== 12) for (let g of hand()) for (let h of p.h) a.push([i, g, h]);
  });
  return a;
}
function give(i, g, h, shepherd = false) {
  if (shepherd) spend(4);
  function send(a, b, k) {
    if (k === null) return;
    const u = s.p[a].h;
    u.splice(u.indexOf(k), 1);
    s.p[b].h.push(k);
    log(who(a) + ' gives the ' + gname(k) + ' to ' + who(b) + '.');
  }
  send(s.a, i, g);
  send(i, s.a, h);
  if (s.declared !== null && s.declared >= 0 && !hand().includes(s.declared)) s.declared = null;
}
function bonuses(d) {
  const forced = [],
    optional = [];
  if (result() === 'Dark') {
    if (path() === 10) forced.push('Pride');
    if (sky() === 4) forced.push('Undertow');
  } else if (d === 1) {
    if (path() === 2) optional.push('Resurgence');
    if (sky() === 0) optional.push('Radiance');
  }
  if (sky() === 8) optional.push('Duality');
  if (permit(7)) optional.push('Wanderer');
  return { forced, optional };
}
function routes() {
  const r = result(),
    a = [];
  if (s.test || !['Light', 'Dark'].includes(r)) return a;
  for (let d of r === 'Light' ? [1, -1] : [-1]) {
    const { forced, optional } = bonuses(d);
    function add(effects, soft = false) {
      const n = 1 + effects.length,
        x = target(d, n, soft),
        w = effects.includes('Wanderer');
      // Prefer the shortest route to a given destination, saving the Guide action.
      if (a.some((v) => v.x === x)) return;
      const fall = r === 'Dark' && here() - x > n;
      let text = (fall ? 'Fall to ' : d > 0 ? '→ ' : '← ') + loc(x);
      if (effects.length > 1 || forced.length || (effects.length && !w))
        text += ' · ' + Math.abs(x - here()) + ' steps';
      if (w) text += ' · Wanderer';
      if (soft) text += ' · Respite';
      a.push({ x, text, w, block: barred(x), d, effects });
    }
    for (let n = 0; n <= optional.length; n++) add(forced.concat(optional.slice(0, n)));
    if (r === 'Dark' && path() === 6) add([], true);
  }
  return a;
}

function canReplaceWatcher() {
  return (
    here() !== 0 &&
    slot(here()) &&
    hand().length > 0 &&
    at(here()) !== 12 &&
    (s.phase === 'done' || (s.phase === 'before' && !s.rolled))
  );
}
function replaceWatcher(g) {
  const x = here(),
    index = hand().indexOf(g);
  if (!canReplaceWatcher() || index < 0) return;
  const watcher = s.slot[x];
  s.known[x] = true;
  [s.slot[x], hand()[index]] = [g, watcher];
  if (s.declared === g) s.declared = null;
  const t =
    who() + ' leaves the ' + gname(g) + ' at ' + loc(x) + ' and takes the ' + gname(watcher) + '.';
  log(t);
  if (s.phase === 'done') s.done = t;
}
