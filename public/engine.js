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
    : x === 5
      ? 'the Summit'
      : x === -5
        ? 'the Precipice'
        : (x > 0 ? 'Light ' : 'Dark ') + roman[Math.abs(x)];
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
    spread: mix(arr(12, (i) => i)),
    revealed: [],
    stats: { draws: 0, falls: 0, tests: 0 },
  };
  for (let i = 1; i <= 5; i++) s.slot[-i] = bag.pop();
  for (const d of [-1, 1])
    mix(arr(8, (i) => i + (d > 0 ? 8 : 0)))
      .slice(0, 4)
      .forEach((k, i) => (s.map[d * (i + 1)] = k));
  begin();
  s.phase = 'spread';
  log('The journey begins at Equilibrium.');
}
function begin(test = Math.abs(here()) === 5) {
  Object.assign(s, {
    test,
    phase: 'before',
    dice: null,
    hermit: false,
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
function resetSpread(k = -1) {
  s.spread = mix(arr(12, (i) => i));
  s.revealed = k < 0 ? [] : [k];
  s.sky = k;
}
function reveal(index) {
  const k = s.spread[index];
  if (s.phase !== 'spread' || k == null || s.revealed.includes(k)) return;
  s.revealed.push(k);
  s.sky = k;
  s.stats.draws++;
  const t = skyname(k) + ' · ' + skies[k][1];
  if (s.rolled) done(t);
  else {
    s.phase = 'before';
    log(t);
  }
}
function path() {
  if (s.test || s.ignored || s.hermit) return -1;
  const k = at(s.origin) ?? -1;
  return s.revealed.includes(5) && k < 8 && k !== 4 ? -1 : k;
}
function active(k) {
  if (s.origin === 0 || s.test || s.hermit || !s.revealed.includes(k)) return false;
  if ((path() === 4 && alignment(k) === 'Dark') || (path() === 14 && alignment(k) === 'Light'))
    return false;
  if (k === 11 && active(6)) return false;
  return true;
}
function companions() {
  const g = s.slot[here()];
  return active(10) && g != null ? [...hand(), g] : hand();
}
const testName = () => (here() > 0 ? 'Enlightenment Roll' : 'Abyss Roll');
function permit(k) {
  return (
    companions().includes(k) &&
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

// Playtest can supply replacement Light faces after the starting pair.
function pair(dice) {
  let [light, dark, ...rerolls] = dice ?? [die(), die()];
  function rerollSix(source) {
    if (light !== 6) return;
    light = rerolls.shift() ?? die();
    recordRoll(source + ' · Light 6 → ' + light + (light === 6 ? ' (same face)' : ''));
  }
  // Each card checks the face left by the previous card, exactly once.
  if (path() === 9) rerollSix(pathName(9));
  if (active(7)) rerollSix(skyname(7));
  return [light, dark];
}
function recordRoll(t) {
  s.rollNotes.push(t);
  log(t);
}
function roll(forced = null) {
  if (s.phase !== 'before' && !(s.phase === 'after' && forced)) return;
  s.rolled = true;
  s.rollNotes = [];
  keep(pair(forced));
}
function keep(d) {
  s.rolled = true;
  s.dice = d;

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
  if (path() === 1) optional(pathName(1), 1);
  if (path() === 7 && !hand().length) optional(pathName(7), 2);
  if (active(3) && s.dice[0] === 1) optional('Providence', 0);
  if (permit(0)) a.push({ source: 0, index: 2 });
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
function guardianOwner() {
  return s.p.findIndex((p, i) => i !== s.a && p.h.includes(3));
}
function catchFall() {
  const i = guardianOwner();
  if (s.phase !== 'catch' || i < 0) return;
  s.p[i].h.splice(s.p[i].h.indexOf(3), 1);
  s.to = s.catchAt;
  s.slot[s.to] = 3;
  s.known[s.to] = true;
  log(who(i) + ' places the Guardian at ' + loc(s.to) + ' to catch ' + who() + '.');
  land();
}
function canUse(k, owner = s.a) {
  if (k === 3) return s.phase === 'catch' && owner === guardianOwner();
  if (k === 5) return s.phase === 'offer' && owner === eligibleMartyr();
  if (owner !== s.a || !permit(k)) return false;
  if (k === 4) return transfers(true).length > 0;
  if (s.phase === 'before')
    return (k === 6 && (path() >= 0 || s.revealed.some(active))) || (k === 8 && swaps().length > 0);
  if (k === 7) return s.phase === 'after' && routes().some((r) => r.w && !r.block);
  return diceActions().some((a) => a.source === k);
}
function scores() {
  return [s.dice[0] + (path() === 0 ? 1 : 0), s.dice[1] + (path() === 8 ? 1 : 0)];
}
function result() {
  let [l, d] = scores();
  if (l !== d) return l > d !== active(9) ? 'Light' : 'Dark';
  if (s.test) return hand().length ? 'Light' : 'Dark';
  if (path() === 11) return 'Dark';
  if (!hand().length) return path() === 3 || active(1) ? 'Light' : 'Dark';
  return l === 1 ? 'Quiet' : 'Celestial';
}
function canStayAtRampart() {
  return s.phase === 'after' && path() === 5 && s.dice.includes(6) && result() === 'Dark';
}
function done(t) {
  s.phase = 'done';
  s.done = t;
  log(t);
}
function settleTie() {
  if (s.phase !== 'after' || s.test) return;
  if (result() === 'Quiet') {
    resetSpread();
    done('Quiet Skies. All twelve Celestials are shuffled face down.');
  } else if (result() === 'Celestial') {
    if (s.revealed.length === 12) done('All twelve Celestials remain active. Stay here.');
    else s.phase = 'spread';
  }
}
function resolveTest() {
  let r = result();

  if (here() > 0 === (r === 'Light')) {
    s.end = here() > 0 ? 'Enlightenment' : 'the Abyss';
    s.phase = 'end';
    log(who() + ' brought everyone to ' + s.end + '.');
  } else {
    me().x = here() > 0 ? 4 : -4;
    s.seen[here()] = true;
    done(who() + (here() > 0 ? ' steps back to Light IV.' : ' survives and returns to Dark IV.'));
  }
}
function eligibleMartyr() {
  return active(6) ? -1 : s.p.findIndex((p, i) => i !== s.a && p.h.includes(5));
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
function move(x, w = false, steps = 1) {
  if (result() === 'Dark' && x > 0 && !slot(x)) return;

  if (barred(x)) return;
  if (w) spend(7);
  if (result() === 'Dark' && here() - x > 1) s.stats.falls++;
  s.to = x;
  s.catchAt = here() - steps;
  if (result() === 'Dark' && s.catchAt < 0 && x < s.catchAt && guardianOwner() >= 0) {
    s.phase = 'catch';
    return;
  }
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
    old = here();
  me().x = x;
  s.seen[x] = true;
  log(who() + ' moves from ' + loc(old) + ' to ' + loc(x) + '.');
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
    if (i !== s.a) return;
    s.p[i].h.push(g);
    delete s.slot[x];
    t = 'The ' + gname(g) + ' joins ' + who(i) + '.';
  }

  finishLanding(t);
}
function allowsReceiving(i) {
  // Only the current traveler can have waived their own location effect.
  return at(s.p[i].x) !== 12 || (i === s.a && here() === s.origin && path() !== 12);
}
function recipient(i) {
  return s.p[i].h.length < 2 && allowsReceiving(i);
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
  const a = [];
  if (s.test || (here() !== 0 && active(6))) return a;
  if (shepherd) {
    if (!permit(4) || !['before', 'after'].includes(s.phase)) return a;
  } else if (s.phase !== 'before' && s.phase !== 'done') return a;
  // Communion extends the pre-roll window only. At turn end, meet in person.
  const anywhere = shepherd || (s.phase === 'before' && active(11));
  const offered = shepherd ? hand().filter((g) => g !== 4) : hand();
  const canExchange = !shepherd && allowsReceiving(s.a);
  s.p.forEach((p, i) => {
    if (i === s.a || (!anywhere && p.x !== here())) return;
    // Every choice starts with a Guide the active player offers.
    if (recipient(i)) for (const g of offered) a.push([i, g, null]);
    if (canExchange && allowsReceiving(i))
      for (const g of offered) for (const h of p.h) a.push([i, g, h]);
  });
  return a;
}
function give(i, g, h = null, shepherd = false) {
  if (
    !transfers(shepherd).some(([player, out, incoming]) => player === i && out === g && incoming === h)
  )
    return;
  if (shepherd) spend(4);
  const mine = hand(),
    theirs = s.p[i].h;
  let message;
  if (h === null) {
    mine.splice(mine.indexOf(g), 1);
    theirs.push(g);
    message = who() + ' gives the ' + gname(g) + ' to ' + who(i) + '.';
  } else {
    mine[mine.indexOf(g)] = h;
    theirs[theirs.indexOf(h)] = g;
    message = who() + ' exchanges the ' + gname(g) + ' for ' + who(i) + '’s ' + gname(h) + '.';
  }
  log(message);
  if (s.phase === 'done') s.done = message;
  if (s.declared !== null && s.declared >= 0 && !hand().includes(s.declared)) s.declared = null;
}
function bonuses(d) {
  const forced = [],
    optional = [];
  if (result() === 'Dark') {
    if (path() === 10) forced.push(pathName(10));
    if (active(4)) forced.push('Undertow');
  } else if (d === 1) {
    if (path() === 2) optional.push(pathName(2));
    if (active(0)) optional.push('Radiance');
  }
  if (active(8)) optional.push('Duality');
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
      if (soft) text += ' · ' + pathName(6);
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
    allowsReceiving(s.a) &&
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
