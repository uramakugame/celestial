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
// Server checkpoints and local saves can contain a provisional move from
// an older rule set. Preserve the dice and any still-valid choice.
function upgradeWatchRules(state) {
  delete state.beaconUsed;
  const oldChain = state.phase === 'catch' && state.to < state.catchAt - 1;
  let changedWinner = false;
  if ((state.phase === 'catch' || state.phase === 'offer') && state.map[state.origin] === Path.WeepingWillow) {
    // Evaluate the incoming roll without replacing an open journey during save validation.
    const current = s;
    try {
      s = state;
      changedWinner = result() !== (state.phase === 'catch' ? 'Dark' : 'Light');
    } finally {
      s = current;
    }
  }
  if (oldChain || changedWinner) {
    state.phase = 'after';
    state.to = state.catchAt = state.pending = null;
  }
}
function begin(test = isThreshold(here())) {
  Object.assign(s, {
    test,
    phase: 'before',
    dice: null,
    preview: [],
    landingFall: null,
    shieldedLegacy: false,
    used: null,
    usedGuides: [],
    keptWatch: false,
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
// A watch can benefit other travelers between turns. Check each occupant,
// including the Fool watching their Path under Transcendence.
function canWatch(i) {
  const tile = at(s.p[i].x);
  return (tile === Path.Observatory || tile === Path.BeaconHill) && !protectedByFool(i, true);
}
function observing() {
  // Finish a committed selection when resuming an older Stargazer’s Point turn.
  if (s.phase === 'spread' && s.preview?.length) return true;
  return s.rolled && s.spread.length - s.revealed.length >= 2 && !protectedByFool() &&
    s.p.some((p, i) => at(p.x) === Path.Observatory && canWatch(i));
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
    log('Stargazer’s Point · ' + who() + ' chooses ' + skyname(k) + '.');
  }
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
// Check location and Path restrictions before borrowing a watching Fool.
// The borrowed Fool then silences the sky, including Transcendence itself.
function skyReaches(k, i = s.a) {
  if (!s.revealed.includes(k)) return false;
  // The active traveler carries the starting Path's restrictions for the turn.
  // Other travelers receive help according to their own location.
  const origin = i !== s.a ? at(s.p[i].x) : s.test ? null : at(s.origin);
  return !(
    (origin === Path.HallowedGrove && alignment(k) === 'Dark') ||
    (origin === Path.SunlessCourt && alignment(k) === 'Light')
  );
}
function protectedByFool(i = s.a, includeWatcher = i === s.a) {
  const p = s.p[i];
  return p.h.includes(Guide.Fool) || (i === s.a && s.shieldedLegacy) ||
    (includeWatcher && s.slot[p.x] === Guide.Fool && skyReaches(Sky.Transcendence, i));
}
function benevolenceCovers(k, i = s.a) {
  return k >= 8 && k !== Path.Observatory && k !== Path.TempleOfReturn &&
    skyReaches(Sky.Benevolence, i);
}
function pathFor(i, x) {
  if (protectedByFool(i, true)) return -1;
  const k = at(x) ?? -1;
  if (benevolenceCovers(k, i)) return -1;
  return s.revealed.includes(Sky.Eclipse) && k < 8 && k !== Path.HallowedGrove ? -1 : k;
}
function path() {
  return s.test ? -1 : pathFor(s.a, s.origin);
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
  return canAct() && !active(Sky.Isolation);
}
// Abandoned Monastery and Veiled Valley only restrict travelers standing there.
function locationBlocks(k, i = s.a) {
  const x = s.p[i].x;
  return at(x) === k && !protectedByFool(i) && !benevolenceCovers(k, i);
}
function permit(k) {
  if (isPendingFall() && ![Guide.Seer, Guide.Alchemist, Guide.Weaver].includes(k)) return false;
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
  if (s.phase !== 'before' && !(s.phase === 'after' && forced)) return;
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
  if (s.phase !== 'after' || !s.dice || path() === Path.ShrineOfVows) return [];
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
  // Older tabs identify the Dark reroll by its previous display name.
  if (source === 'Echo Cave') source = pathName(Path.EchoCave);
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
  if (k === Guide.Shepherd) return transfers(true).length > 0 || shepherdDonors().length > 0;
  if (k === Guide.Architect) return swaps().length > 0;
  if (k === Guide.Wanderer) return s.phase === 'after' && routes().some((r) => r.w && !r.block);
  return diceActions().some((a) => a.source === k);
}
// Only companions in hand set your status. A borrowed Guide never changes it.
function scores() {
  const [l, d] = s.dice;
  if (l === d) return [l, d];
  const guidesHeld = hand().length;
  const willow = path() === Path.WeepingWillow;
  const lightBonus = guidesHeld === 2 || (guidesHeld === 1 && willow);
  const lostPenalty = guidesHeld === 0 && !willow;
  return [l + Number(lightBonus), d + Number(lostPenalty)];
}
// Return the winning rule with the outcome so the table shows what decided it.
function rollDecision() {
  const [light, dark] = s.dice;
  if (light === dark) return { outcome: light === 1 ? 'Quiet' : 'Celestial' };
  const [l, d] = scores();
  if (l !== d) {
    const reversed = active(Sky.Reversal);
    return {
      outcome: (l > d) !== reversed ? 'Light' : 'Dark',
      rule: reversed ? skyname(Sky.Reversal) : '',
    };
  }
  // On Balance an active Path takes precedence over a Celestial.
  const tile = path();
  if (tile === Path.FaultLine) return { outcome: 'Dark', rule: pathName(tile) };
  if (tile === Path.MercysWell) return { outcome: 'Light', rule: pathName(tile) };
  if (active(Sky.Harmony)) return { outcome: 'Light', rule: skyname(Sky.Harmony) };
  return { outcome: 'Balance' };
}
function result() {
  return rollDecision().outcome;
}
// A reroll or parting with a Guide can immediately change the outcome.
// Threshold tests are never Falls, and landing restores ordinary actions.
function isPendingFall() {
  return s.phase === 'after' && !s.test && result() === 'Dark';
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
function skyOpportunity() {
  return s.phase === 'spread' || (s.phase === 'after' && result() === 'Celestial');
}
function canQuiet() {
  return s.rolled && !s.preview?.length && skyOpportunity() && active(Sky.Communion);
}
function settleTie() {
  if (s.phase !== 'after') return;
  const outcome = result();
  if (outcome === 'Balance') {
    done('Balance. ' + who() + ' stays at ' + loc(here()) + '.');
  } else if (outcome === 'Quiet') {
    resetSpread();
    done('Quiet Skies. All twelve Celestials are face down in their original positions.');
  } else if (outcome === 'Celestial') {
    const full = s.revealed.length === s.spread.length && !canQuiet();
    if (full) done('All twelve Celestials are revealed.');
    else s.phase = 'spread';
  }
}
function quiet(index) {
  const k = s.spread[index];
  if (s.phase !== 'spread' || !canQuiet() || !s.revealed.includes(k)) return;
  s.revealed.splice(s.revealed.indexOf(k), 1);
  s.sky = s.revealed.at(-1) ?? -1;
  done('Communion · ' + who() + ' quiets ' + skyname(k) + '.');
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
    // Check only the required Dark landing, never the extra step itself.
    if (!soft && x < 0 && x > -darkLimit() && !slot(x)) x--;
  }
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
  const beacon = s.pending?.travel === pathName(Path.BeaconHill);
  if (beacon) s.test = false;
  s.pending = null;
  const x = s.to,
    old = here();
  arrive(me(), x);
  const prefix = s.landingFall ? s.landingFall + ' · ' : '';
  log(prefix + who() + (beacon ? ' follows the Watchfire from ' : ' moves from ') + loc(old) + ' to ' + loc(x) + '.');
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
  return canManageGuides() && !isPendingFall() && here() < 0 && slot(here()) && recipient(s.a);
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
  if (!canGiveNow()) return a;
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
  passGuide(s.a, i, g);
}
function shepherdDonors() {
  if (!canGiveNow() || !permit(Guide.Shepherd) || !recipient(s.a)) return [];
  return s.p.flatMap((p, i) => i !== s.a && p.h.length ? [i] : []);
}
// The donor chooses a companion. Only an accepted handoff spends the Shepherd.
function requestGuide(i, g) {
  if (!shepherdDonors().includes(i) || !s.p[i].h.includes(g)) return;
  spend(Guide.Shepherd);
  passGuide(i, s.a, g);
}
function passGuide(from, to, g) {
  const held = s.p[from].h;
  held.splice(held.indexOf(g), 1);
  s.p[to].h.push(g);
  const message = who(from) + ' gives the ' + gname(g) + ' to ' + who(to) + '.';
  log(message);
  if (s.phase === 'done') s.done = message;
}
// A traveler must be present to light the Watchfire. As at Stargazer’s Point,
// the traveler receiving its benefit must be able to use Path effects.
function beaconDestination() {
  if (here() >= 0 || protectedByFool() || active(Sky.Eclipse)) return null;
  // An adjacent hill at the Precipice is already the ordinary escape.
  const beyond = here() + (s.test ? 1 : 0);
  const keeper = s.p.find((p, i) => p.x > beyond && at(p.x) === Path.BeaconHill && canWatch(i));
  return keeper?.x ?? null;
}
function canKeepWatch() {
  if (s.test || s.phase !== 'after' || result() !== 'Light') return false;
  return at(here()) === Path.BeaconHill && path() === Path.BeaconHill;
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
  if (s.phase !== 'after' || !s.dice) return [];
  const r = result(),
    a = [];
  if (!['Light', 'Dark'].includes(r)) return a;
  if (s.test) {
    if (here() === -darkLimit() && r === 'Light') addTravel(a);
    return a;
  }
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

  const hill = beaconDestination();
  if (hill !== null) add(hill, pathName(Path.BeaconHill));
  if (s.test) return;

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
  if (canKeepWatch()) return 'Keep watch';
  if (canStayAtRampart()) return pathName(Path.Rampart);
  if (!options.length) return '';
  const open = options.filter((r) => !r.block);
  return !open.length ||
    (options.some((r) => r.block && r.d === 1 && !r.w) && !open.some((r) => r.d === 1))
    ? 'Blocked'
    : '';
}
function stay() {
  if (skyOpportunity() && s.revealed.length === s.spread.length) {
    done('All twelve Celestials are revealed. Stay here.');
    return;
  }
  const reason = stayReason();
  if (!reason) return;
  if (reason === 'Keep watch') {
    s.keptWatch = true;
    done(who() + ' keeps the Watchfire lit.');
    return;
  }
  done(who() + ' stays at ' + loc(here()) + '.');
}
function canReplaceWatcher() {
  // A swap leaves a watcher in place and does not count as a gift.
  return canManageGuides() && !isPendingFall() && here() !== 0 && slot(here()) && hand().length > 0;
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

// The server protects the same shot the client plays. Leave the closing
// line on screen long enough to read after the traveler reaches Origin.
function endingDuration(journey, outcome) {
  if (outcome === 'the Abyss') return 2500;
  return journey === '9/9' ? 2975 + 9 * 1550 + 2050 : journey === '5/9' ? 3000 : 3600;
}
const endingReadMs = 2500;
if (typeof module !== 'undefined') module.exports = { journeys, endingDuration, endingReadMs };
