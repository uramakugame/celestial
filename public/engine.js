const arr = (n, f) => Array.from({ length: n }, (_, i) => f(i)),
  rand = (n) => Math.floor(Math.random() * n),
  mix = (a) => {
    for (let i = a.length - 1; i; i--) {
      let j = rand(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
// Save and lobby IDs count Dark/Light locations, including both thresholds.
const journeyNames = Object.freeze({
  '5/5': 'Departure',
  '5/9': 'Awakening',
  '9/9': 'Transcendence',
});
const journeys = Object.freeze(Object.keys(journeyNames));
const darkLimit = (state = s) => state?.journey === '9/9' ? 9 : 5;
const lightLimit = (state = s) => state?.journey?.endsWith('/9') ? 9 : 5;
const boardNums = (state = s) => {
  const dark = darkLimit(state);
  return arr(dark + lightLimit(state) + 1, (i) => i - dark);
};
const isThreshold = (x, state = s) => x === -darkLimit(state) || x === lightLimit(state);
const roman = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'],
  colors = ['#69e6dc', '#ffb576', '#c7a6ff', '#fa94b4'];
const loc = (x) =>
  x === 0
    ? 'Origin'
    : x === lightLimit()
      ? 'the Summit'
      : x === -darkLimit()
        ? 'the Precipice'
        : (x > 0 ? 'Light ' : 'Dark ') + roman[Math.abs(x)];
const gname = (g) => guides[g][0],
  skyname = (k) => skies[k]?.[0] || 'Quiet Skies';

let s;
const me = () => s.p[s.a],
  who = (i = s.a) => {
    const name = s.p[i].name;
    return s.p.some((p, j) => i !== j && p.name === name) ? name + ' (#' + (i + 1) + ')' : name;
  },
  hand = () => me().h,
  here = () => me().x,
  at = (x) => s.map[x],
  slot = (x) => s.slot[x] != null;
const isPath = (x) => x !== 0 && x > -darkLimit() && x < lightLimit();
// A jump or fall reveals only the space where the traveler actually lands.
function arrive(player, x) {
  player.x = x;
  s.seen[x] = true;
  if (x < 0 && slot(x)) s.known[x] = true;
}
function log(t) {
  s.log.unshift([s.turn, t]);
  s.log.length = Math.min(s.log.length, 200);
}
function fresh(names, journey = journeys[0]) {
  if (!journeys.includes(journey)) throw Error('Unknown journey.');
  let bag = mix(arr(9, (i) => i)),
    extra = rand(3);
  s = {
    journey,
    p: names.map((name, i) => ({
      name,
      x: 0,
      h: journey === '9/9' ? [] : bag.splice(0, names.length === 2 || (names.length === 3 && i === extra) ? 2 : 1),
    })),
    a: 0,
    turn: 1,
    slot: {},
    known: {},
    map: {},
    seen: { 0: true },
    log: [],
    sky: -1,
    spread: mix(arr(12, (i) => i)),
    revealed: [],
    stats: { draws: 0, falls: 0, tests: 0 },
  };
  s.seen[-darkLimit()] = s.seen[lightLimit()] = true;
  for (let i = 1; i <= darkLimit(); i++) s.slot[-i] = bag.pop();
  for (const d of [-1, 1])
    mix(arr(8, (i) => i + (d > 0 ? 8 : 0)))
      .slice(0, (d < 0 ? darkLimit() : lightLimit()) - 1)
      .forEach((k, i) => (s.map[d * (i + 1)] = k));
  begin();
  s.phase = 'spread';
  log('The journey begins at ' + loc(0) + '.');
}
function begin(test = isThreshold(here())) {
  Object.assign(s, {
    test,
    phase: 'before',
    dice: null,
    preview: [],
    balanceWin: null,
    landingFall: null,
    shieldedLegacy: false,
    used: null,
    usedGuides: [],
    ignored: false,
    beaconUsed: false,
    rerolled: [],
    rollNotes: [],
    to: null,
    pending: null,
    catchAt: null,
    martyrDeclined: false,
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
  // Only fresh() deals the sky. A traveler can remember a card's position.
  s.preview = [];
  s.revealed = k < 0 ? [] : [k];
  s.sky = k;
}
// The Observatory belongs to the board. Another traveler can keep it open
// while the player rolling the dice decides whether to change the sky.
function observing() {
  return s.rolled && s.spread.length - s.revealed.length >= 2 && !protectedByFool() &&
    s.p.some((p, i) => at(p.x) === Path.Observatory && !(i === s.a && s.ignored));
}
function reveal(index) {
  const k = s.spread[index];
  if (s.phase !== 'spread' || k == null || s.revealed.includes(k)) return;
  if (observing()) {
    s.preview ??= [];
    if (s.preview.length < 2) {
      if (!s.preview.includes(index)) s.preview.push(index);
      return;
    }
    if (!s.preview.includes(index)) return;
    s.preview = [];
    log('The Observatory · ' + who() + ' chooses ' + skyname(k) + '.');
  }
  s.revealed.push(k);
  s.sky = k;
  s.stats.draws++;
  const t = skyname(k) + ' · ' + skies[k][1];
  if (s.rolled) finishSky(t);
  else {
    s.phase = 'before';
    log(t);
  }
}
// Check location and Path restrictions before borrowing a watching Fool.
// The borrowed Fool then silences the sky, including Transcendence itself.
function skyReaches(k) {
  if (!s.revealed.includes(k)) return false;
  const origin = s.test || s.ignored ? null : at(s.origin);
  return !(
    (origin === Path.HallowedGrove && alignment(k) === 'Dark') ||
    (origin === Path.SunlessCourt && alignment(k) === 'Light')
  );
}
function protectedByFool(i = s.a) {
  const p = s.p[i];
  if (p.h.includes(Guide.Fool)) return true;
  return (
    i === s.a &&
    (s.shieldedLegacy || (s.slot[p.x] === Guide.Fool && skyReaches(Sky.Transcendence)))
  );
}
function path() {
  if (s.test || s.ignored || protectedByFool()) return -1;
  const k = at(s.origin) ?? -1;
  return s.revealed.includes(Sky.Eclipse) && k < 8 && k !== Path.HallowedGrove ? -1 : k;
}
function active(k) {
  return skyReaches(k) && !protectedByFool();
}
function companions() {
  const g = s.slot[here()];
  return active(Sky.Transcendence) && g != null ? [...hand(), g] : hand();
}
const testName = () => (here() > 0 ? 'Enlightenment Roll' : 'Abyss Roll');
// Discovery has its own Take / Swap / Leave controls.
const canManageGuides = () => ['before', 'after', 'done'].includes(s.phase);
const canAct = () => canManageGuides() || s.phase === 'discover';
function canGiveNow() {
  // Gifts can change the totals until a Harmony Path win has been committed.
  return canAct() && !(s.phase === 'after' && s.balanceWin);
}
// The Temple of Silence and the Hidden Valley only restrict travelers standing there.
// Benevolence covers the starting space, even if the traveler stays put.
function locationBlocks(k, i = s.a) {
  const x = s.p[i].x;
  return at(x) === k && !protectedByFool(i) && !(i === s.a && x === s.origin && s.ignored);
}
function permit(k) {
  if (!companions().includes(k) || usedGuide(k)) return false;
  return !locationBlocks(Path.TempleOfSilence) &&
    !(path() === Path.ShrineOfVows && [Guide.Seer, Guide.Alchemist, Guide.Weaver].includes(k));
}
function usedGuide(k) {
  return (s.usedGuides ?? [s.used]).includes(k);
}
function spend(k) {
  s.usedGuides ??= s.used === null ? [] : [s.used];
  if (!usedGuide(k)) s.usedGuides.push(k);
  s.used = k;
  log(who() + ' calls on the ' + gname(k) + '.');
}
function canIgnorePath() {
  return s.phase === 'before' && path() >= 8 && active(Sky.Benevolence);
}
function ignorePath() {
  if (!canIgnorePath()) return;
  s.ignored = true;
  log('Benevolence shields ' + who() + '.');
}
function nextTurn() {
  if (s.phase !== 'done') return;
  s.turn++;
  s.a = (s.a + 1) % s.p.length;
  begin();
}
function die() {
  if (typeof lesson !== 'undefined' && lesson) return tutorialDie();
  return rand(6) + 1;
}

const BOTH_DICE = 2;
const oppositeFace = (face) => 7 - face;
// Resolve the target before displaying a choice. Duality pairs flips and
// rerolls without changing which card is used or how often it can act.
function diceAction(source, index) {
  return index !== BOTH_DICE && active(Sky.Duality)
    ? { source, index: BOTH_DICE, duality: true }
    : { source, index };
}
function applyDiceAction({ source, index, duality }, old, nextFace = die) {
  const faces = old.map((face, i) => {
    if (index !== BOTH_DICE && index !== i) return face;
    return source === Guide.Alchemist ? oppositeFace(face) : nextFace();
  });
  const show = (d) => (index === BOTH_DICE ? d.join(' / ') : String(d[index]));
  const note =
    show(old) === show(faces) ? (index === BOTH_DICE ? ' (same pair)' : ' (same face)') : '';
  const name = typeof source === 'number' ? gname(source) : source;
  recordRoll(
    name + (duality ? ' + Duality' : '') + ' · ' + ['Light', 'Dark', 'Both'][index] +
      ' ' + show(old) + ' → ' + show(faces) + note,
  );
  return faces;
}

function recordRoll(t) {
  s.rollNotes.push(t);
  log(t);
}
function roll(forced = null) {
  if (s.phase !== 'before' && !(s.phase === 'after' && forced && !s.balanceWin)) return;
  if (
    forced &&
    (!Array.isArray(forced) ||
      forced.length < 2 ||
      !forced.every((v) => Number.isInteger(v) && v >= 1 && v <= 6))
  )
    return;
  s.rollNotes = [];
  keep(forced ? forced.slice(0, 2) : [die(), die()]);
  // Only the opening faces trigger Oppression. Even a pair of sixes waits.
  if (s.dice[0] === 6 && path() !== Path.ShrineOfVows && active(Sky.Oppression)) {
    s.phase = 'oppression';
    // Only scripted practice rolls supply future faces. Real dice wait for the click.
    if (forced?.length > 2) s.practiceReroll = forced.slice(2, 4);
  }
}
function keep(d) {
  s.rolled = true;
  s.dice = d;

  s.phase = 'after';
  log(who() + ' rolled Light ' + d[0] + ' and Dark ' + d[1] + '.');
}
function oppressionAction() {
  return diceAction(skyname(Sky.Oppression), 0);
}
function rerollOppression() {
  if (s.phase !== 'oppression') return;
  s.dice = applyDiceAction(oppressionAction(), s.dice, () => s.practiceReroll?.shift() ?? die());
  delete s.practiceReroll;
  s.phase = 'after';
}

// One list supplies the central controls, each die, Guide cards and the
// Path / Celestial details. Recompute it after every change, even for ties.
function rerollId(name) {
  if (name === skyname(Sky.Providence)) return 'sky:' + Sky.Providence;
  if (name === pathName(Path.EchoCave)) return 'path:' + Path.EchoCave;
  return name;
}
function alreadyRerolled(name) {
  return s.rerolled.includes(rerollId(name));
}
// Dice actions target Light (0), Dark (1), or both, even if the face stays the same.
function diceActions() {
  if (s.phase !== 'after' || !s.dice || s.balanceWin || path() === Path.ShrineOfVows) return [];
  const a = [];
  // The Alchemist compares the visible faces before bonuses or Reversal.
  const [light, dark] = s.dice;
  if (permit(Guide.Alchemist)) {
    const flip = diceAction(Guide.Alchemist, light > dark ? 0 : 1);
    // A single flip needs a higher die. A paired flip preserves doubles.
    if (light !== dark || flip.index === BOTH_DICE) a.push(flip);
  }
  if (permit(Guide.Weaver)) {
    const weaver = diceAction(Guide.Weaver, 0);
    a.push(weaver);
    if (weaver.index !== BOTH_DICE) a.push({ source: Guide.Weaver, index: 1 });
  }
  function optional(source, index) {
    if (!alreadyRerolled(source)) a.push(diceAction(source, index));
  }
  if (path() === Path.EchoCave) optional(pathName(Path.EchoCave), 1);
  if (active(Sky.Providence) && s.dice[0] === 1) optional(skyname(Sky.Providence), 0);
  if (permit(Guide.Seer)) a.push({ source: Guide.Seer, index: BOTH_DICE });
  return a;
}
function change(source, index) {
  const action = diceActions().find((a) => a.source === source && a.index === index);
  if (!action) return;
  if (typeof source === 'number') spend(source);
  else s.rerolled.push(rerollId(source));
  s.dice = applyDiceAction(action, s.dice);
}
function guardianOwner() {
  return s.p.findIndex((p, i) => i !== s.a && p.h.includes(Guide.Guardian));
}
function catchFall() {
  const i = guardianOwner();
  if (s.phase !== 'catch' || i < 0 || slot(s.catchAt)) return;
  s.p[i].h.splice(s.p[i].h.indexOf(Guide.Guardian), 1);
  s.to = s.catchAt;
  s.slot[s.to] = Guide.Guardian;
  log(who(i) + ' places the Guardian at ' + loc(s.to) + ' to catch ' + who() + '.');
  land();
}
function canUse(k, owner = s.a) {
  if (k === Guide.Guardian) return s.phase === 'catch' && owner === guardianOwner();
  if (k === Guide.Martyr) return s.phase === 'offer' && owner === eligibleMartyr();
  if (owner !== s.a || !canAct() || !permit(k)) return false;
  if (k === Guide.Shepherd) return transfers(true).length > 0;
  if (k === Guide.Architect) return swaps().length > 0;
  if (k === Guide.Wanderer) return s.phase === 'after' && routes().some((r) => r.w && !r.block);
  return diceActions().some((a) => a.source === k);
}
// Only companions in hand set your status. A borrowed Guide never changes it.
function scores() {
  const [l, d] = s.dice;
  if (l === d) return [l, d];
  // A win at the Well or Fault Line was settled before the sky changed.
  // Its only modifier is the +1 on the lower face from Lost or Attuned.
  if (s.balanceWin) return [Math.max(l, d), Math.max(l, d)];
  const lightBonus = Number(hand().length === 2) + Number(path() === Path.WeepingWillow);
  return [l + lightBonus, d + Number(hand().length === 0)];
}
function result() {
  if (s.balanceWin) return s.balanceWin;
  const [light, dark] = s.dice;
  if (light === dark) return light === 1 ? 'Quiet' : 'Celestial';
  const [l, d] = scores();
  if (l !== d) return (l > d) !== active(Sky.Reversal) ? 'Light' : 'Dark';
  if (path() === Path.FaultLine) return 'Dark';
  if (path() === Path.MercysWell) return 'Light';
  return 'Balance';
}
// Use the faces left by the final reroll or flip. A bonus may decide the
// winner, but cannot supply the six. Ties and threshold tests are separate.
function hardFall() {
  if (s.test || !['after', 'catch'].includes(s.phase) ||
      s.dice?.[1] !== 6 || s.dice[0] === 6) return false;
  const [light, dark] = scores();
  return light !== dark && result() === 'Dark';
}
function canStayAtRampart() {
  return (
    s.phase === 'after' && path() === Path.Rampart && s.dice.includes(6) && result() === 'Dark'
  );
}
function done(t) {
  s.phase = 'done';
  s.done = t;
  log(t);
}
// Balance describes the totals, independently of the win a Path may award.
function harmonyReady() {
  if (s.phase !== 'after' || s.balanceWin || !s.dice ||
      s.dice[0] === s.dice[1] || !active(Sky.Harmony)) return false;
  const [l, d] = scores();
  return l === d;
}
function skyOpportunity() {
  return s.phase === 'spread' ||
    (s.phase === 'after' && (result() === 'Celestial' || harmonyReady()));
}
function canQuiet() {
  return s.rolled && !s.preview?.length && skyOpportunity() && active(Sky.Communion);
}
function finishSky(message) {
  if (!s.balanceWin) return done(message);
  // The new sky can change movement, but never the resolved dice or Path win.
  log(message);
  s.phase = 'after';
}
function settleTie(useHarmony = false) {
  if (s.phase !== 'after') return;
  const outcome = result();
  if (useHarmony && !harmonyReady()) return;
  if (outcome === 'Balance' && !useHarmony) {
    done('Balance. ' + who() + ' stays at ' + loc(here()) + '.');
  } else if (outcome === 'Quiet') {
    resetSpread();
    done('Quiet Skies. All twelve Celestials are face down in their original positions.');
  } else if (outcome === 'Celestial' || useHarmony) {
    const full = s.revealed.length === s.spread.length && !canQuiet();
    if (useHarmony) {
      if (outcome !== 'Balance') {
        s.balanceWin = outcome;
        log(pathName(path()) + ' · Balance gives ' + who() + ' a ' + outcome + ' win.');
      }
      log('Harmony · ' + who() + ' uses Balance to change the sky.');
    }
    if (full) finishSky('All twelve Celestials are revealed.');
    else s.phase = 'spread';
  }
}
function quiet(index) {
  const k = s.spread[index];
  if (s.phase !== 'spread' || !canQuiet() || !s.revealed.includes(k)) return;
  s.revealed.splice(s.revealed.indexOf(k), 1);
  s.sky = s.revealed.at(-1) ?? -1;
  finishSky('Communion · ' + who() + ' quiets ' + skyname(k) + '.');
}
function resolveTest() {
  if (!s.test || s.phase !== 'after' || !isThreshold(here())) return;
  const r = result();
  if (r !== 'Light' && r !== 'Dark') return;

  if (here() > 0 === (r === 'Light')) {
    s.end = here() > 0 ? 'Enlightenment' : 'the Abyss';
    s.phase = 'end';
    log(who() + ' brought everyone to ' + s.end + '.');
  } else {
    arrive(me(), here() - Math.sign(here()));
    // A threshold return does not trigger a new landing or reset spent abilities.
    s.test = false;
    done(who() + (here() > 0 ? ' steps back to ' : ' survives and returns to ') + loc(here()) + '.');
  }
}
function eligibleMartyr() {
  return active(Sky.Isolation) || s.martyrDeclined
    ? -1
    : s.p.findIndex((p, i) => i !== s.a && p.h.includes(Guide.Martyr));
}
function offers() {
  let list = hand().map((g) => [s.a, g]),
    a = eligibleMartyr();
  if (a >= 0) list.push([a, Guide.Martyr]);
  return list;
}
function target(d, n, soft = false) {
  let x = Math.max(-darkLimit(), Math.min(lightLimit(), here() + d * n));
  if (d < 0 && result() === 'Dark') {
    while (x > 0 && !slot(x)) x--;
  }
  if (x < 0 && result() === 'Dark' && !soft) while (x > -darkLimit() && !slot(x)) x--;
  return x;
}
function barred(x) {
  if (x === lightLimit()) {
    for (let v = 1; v < x; v++) {
      if (!slot(v)) return 'First place a Guide on each of Light I–' + roman[x - 1] + '.';
    }
  }
  if (x > 0 && !slot(x) && !offers().length) return 'A Guide must watch over ' + loc(x) + '.';
  return '';
}
function move(x, w = false, steps = 1) {
  const route = routes().find((r) => r.x === x && r.w === w && r.steps === steps && !r.block);
  if (!route) return;
  s.to = x;
  s.pending = route;
  s.catchAt = route.catchAt;
  if (route.catchAt !== null) s.phase = 'catch';
  else if (x > 0 && !slot(x)) s.phase = 'offer';
  else land();
}
// Selecting a destination is provisional until the owner agrees to an offering.
function cancelMove(decline = false) {
  if (!['offer', 'catch'].includes(s.phase)) return;
  if (decline && s.phase === 'offer' && eligibleMartyr() >= 0) s.martyrDeclined = true;
  s.to = s.catchAt = s.pending = null;
  s.phase = 'after';
}
function offer(i, g) {
  if (
    s.phase !== 'offer' ||
    !(s.to > 0) ||
    slot(s.to) ||
    !offers().some(([owner, guide]) => owner === i && guide === g)
  )
    return;
  s.p[i].h.splice(s.p[i].h.indexOf(g), 1);
  s.slot[s.to] = g;
  log(who(i) + ' relinquishes the ' + gname(g) + ' at ' + loc(s.to) + '.');
  land();
}
function land() {
  if (!boardNums().includes(s.to) || !['after', 'catch', 'offer'].includes(s.phase)) return;
  if (s.phase === 'after' && !s.pending) return;
  if (s.to > 0 && !slot(s.to)) return;
  // An offering can change hand bonuses after a voluntary move was chosen.
  // Only a forced descent counts as a Fall, even when moving toward Dark.
  if (s.phase !== 'offer' && result() === 'Dark')
    s.landingFall = hardFall() ? 'Hard Fall' : 'Fall';
  if (s.pending?.w) spend(Guide.Wanderer);
  if (s.pending?.fall && here() - s.to > s.pending.steps) s.stats.falls++;
  s.pending = null;
  const x = s.to,
    old = here();
  arrive(me(), x);
  const prefix = s.landingFall ? s.landingFall + ' · ' : '';
  log(prefix + who() + ' moves from ' + loc(old) + ' to ' + loc(x) + '.');
  if (x < 0 && slot(x)) s.phase = 'discover';
  else finishLanding();
}
function finishLanding(msg) {
  done(
    (msg || who() + ' reached ' + loc(here()) + '.') +
      (isThreshold(here()) ? ' ' + testName() + ' on your next turn.' : ''),
  );
}
function canPickUp() {
  return canManageGuides() && here() < 0 && slot(here()) && recipient(s.a);
}
function pickUp() {
  if (!canPickUp()) return;
  const x = here(),
    g = s.slot[x];
  hand().push(g);
  delete s.slot[x];
  const t = 'The ' + gname(g) + ' joins ' + who() + '.';
  log(t);
  if (s.phase === 'done') s.done = t;
}
function canLeave() {
  return canManageGuides() && here() < 0 && !slot(here()) && hand().length > 0;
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
  return !locationBlocks(Path.HiddenValley, i);
}
function recipient(i) {
  return s.p[i].h.length < 2 && allowsReceiving(i);
}
function swaps() {
  const a = [], nums = boardNums();
  for (let x of nums)
    for (let y of nums)
      if (x < y && x * y > 0 && isPath(x) && isPath(y) && s.seen[x] && s.seen[y]) a.push([x, y]);
  return a;
}
function swap(x, y) {
  if (!canUse(Guide.Architect) || !swaps().some(([a, b]) => a === x && b === y)) return;
  spend(Guide.Architect);
  [s.map[x], s.map[y]] = [s.map[y], s.map[x]];
  const message = 'The Architect exchanged ' + loc(x) + ' and ' + loc(y) + '.';
  log(message);
  if (s.phase === 'done') s.done = message;
}
function transfers(shepherd = false) {
  const a = [];
  if (!canGiveNow() || active(Sky.Isolation)) return a;
  if (shepherd && !permit(Guide.Shepherd)) return a;
  const offered = shepherd ? hand().filter((g) => g !== Guide.Shepherd) : hand();
  s.p.forEach((p, i) => {
    if (i === s.a || (!shepherd && p.x !== here()) || !recipient(i)) return;
    for (const g of offered) a.push([i, g]);
  });
  return a;
}
function give(i, g, shepherd = false) {
  // Reject old exchange requests, including a Guide ID of zero.
  if (typeof shepherd !== 'boolean') return;
  if (!transfers(shepherd).some(([player, guide]) => player === i && guide === g)) return;
  if (shepherd) spend(Guide.Shepherd);
  hand().splice(hand().indexOf(g), 1);
  s.p[i].h.push(g);
  const message = who() + ' gives the ' + gname(g) + ' to ' + who(i) + '.';
  log(message);
  if (s.phase === 'done') s.done = message;
}
// Beacon Hill belongs to the location underfoot, including after a landing
// or Architect swap. Calling a traveler never activates a second landing.
function beaconTargets() {
  if (!canAct() || s.beaconUsed || at(here()) !== Path.BeaconHill ||
      protectedByFool() || active(Sky.Eclipse)) return [];
  return s.p.flatMap((p, i) => i !== s.a && p.x < 0 && p.x !== here() ? [i] : []);
}
function beacon(i) {
  if (!beaconTargets().includes(i)) return;
  const from = s.p[i].x;
  arrive(s.p[i], here());
  s.beaconUsed = true;
  const message = who() + ' calls ' + who(i) + ' from ' + loc(from) + ' to Beacon Hill at ' + loc(here()) + '.';
  log(message);
  if (s.phase === 'done') s.done = message;
}
function bonuses(d, outcome) {
  const forced = [],
    optional = [];
  if (outcome === 'Dark') {
    if (hardFall()) forced.push('Hard Fall');
    if (path() === Path.GlassRidge) forced.push(pathName(Path.GlassRidge));
    if (active(Sky.Undertow)) forced.push(skyname(Sky.Undertow));
  } else if (d === 1) {
    if (path() === Path.SunrisePass) optional.push(pathName(Path.SunrisePass));
    if (active(Sky.Radiance)) optional.push(skyname(Sky.Radiance));
  }
  if (outcome === 'Light') {
    if (s.dice[0] === 6) optional.push('Light 6');
    if (permit(Guide.Wanderer)) optional.push(gname(Guide.Wanderer));
  }
  return { forced, optional };
}
function routes() {
  if (s.test || s.phase !== 'after' || !s.dice) return [];
  const r = result(),
    a = [];
  if (!['Light', 'Dark'].includes(r)) return a;
  for (let d of r === 'Light' ? [1, -1] : [-1]) {
    const { forced, optional } = bonuses(d, r);
    function add(effects, soft = false) {
      const n = 1 + effects.length,
        x = target(d, n, soft),
        w = effects.includes(gname(Guide.Wanderer));
      const fall = r === 'Dark' && here() - x > n;
      const first = here() - n;
      const catchAt = fall && first < 0 && guardianOwner() >= 0 ? first : null;
      if (a.some((v) => v.x === x)) return;
      a.push({ x, d, steps: n, effects, w, fall, catchAt, soft, block: barred(x) });
    }
    for (let n = 0; n <= optional.length; n++) add(forced.concat(optional.slice(0, n)));
    if (r === 'Dark' && path() === Path.Ledge) add(forced, true);
  }
  if (r === 'Light') addTravel(a);
  return a;
}

// Each shortcut is an alternative to normal movement. It never adds range
// to another move, and when routes coincide the Wanderer need not be spent.
function addTravel(options) {
  function add(x, travel) {
    const index = options.findIndex((r) => r.x === x);
    if (index >= 0 && !options[index].w) return;
    const route = {
      x, d: Math.sign(x - here()), steps: Math.abs(x - here()), effects: [],
      w: false, fall: false, catchAt: null, soft: false, block: barred(x), travel,
    };
    if (index < 0) options.push(route);
    else options[index] = route;
  }

  // Leave a stranded traveler a way back across the first gap. The Guide
  // catching them (or Origin) is the entire trip, not a new starting point.
  if (here() > 1 && !slot(here() - 1)) {
    let x = here() - 1;
    while (x > 0 && !slot(x)) x--;
    add(x, 'Return');
  } else {
    // Thresholds are printed face up. Only a continuous revealed trail
    // can reach the Precipice by retracing, never by skipping the unknown.
    for (let x = here() - 1; x >= -darkLimit() && s.seen[x]; x--) {
      if (x > 0 && !slot(x)) break;
      add(x, 'Retrace');
    }
  }
  if (here() < 0 || protectedByFool()) return;
  for (let x = 1; x < lightLimit(); x++) {
    if (x !== here() && s.seen[x] && slot(x) && at(x) === Path.TempleOfReturn)
      add(x, pathName(Path.TempleOfReturn));
  }
}

function stayReason(options = routes()) {
  if (canStayAtRampart()) return pathName(Path.Rampart);
  if (!options.length) return '';
  const open = options.filter((r) => !r.block);
  return !open.length ||
    (options.some((r) => r.block && r.d === 1 && !r.w) && !open.some((r) => r.d === 1))
    ? 'Blocked'
    : '';
}
function stay() {
  if (skyOpportunity() && s.revealed.length === s.spread.length &&
      !['Light', 'Dark'].includes(result())) {
    done('All twelve Celestials are revealed. Stay here.');
    return;
  }
  const reason = stayReason();
  if (!reason) return;
  done(who() + ' stays at ' + loc(here()) + '.');
}
function canReplaceWatcher() {
  // A swap leaves a watcher in place and does not count as a gift.
  return canManageGuides() && here() !== 0 && slot(here()) && hand().length > 0;
}
function replaceWatcher(g) {
  const x = here(),
    index = hand().indexOf(g);
  if (!canReplaceWatcher() || index < 0) return;
  const watcher = s.slot[x];
  s.known[x] = true;
  [s.slot[x], hand()[index]] = [g, watcher];
  const t =
    who() + ' leaves the ' + gname(g) + ' at ' + loc(x) + ' and takes the ' + gname(watcher) + '.';
  log(t);
  if (s.phase === 'done') s.done = t;
}

if (typeof module !== 'undefined') module.exports = { journeys };
