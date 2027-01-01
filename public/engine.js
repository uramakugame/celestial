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
// Both thresholds count as seen for Retrace from turn one. A visit leaves a
// permanent trace instead: the Precipice's Guide was identified, or a Guide
// was offered at the Summit. Both survive a retreat, a reload and room sync.
function thresholdReached(x) {
  return (x < 0 ? !!s.known[x] : slot(x)) || s.p.some(p => p.x === x);
}
// Story beats use only public, committed events. Keep these counters on the
// board so a room, an undo and a restored journey all remember the same visits.
function excursionAt(x, state) {
  return x * 2 >= lightLimit(state) ? 1 : -x * 2 >= darkLimit(state) ? -1 : 0;
}
function rememberJourney(state) {
  // For a save from before visit tracking, only infer current positions.
  const edge = -darkLimit(state);
  const count = (n, fallback = 0) => Number.isSafeInteger(n) && n >= 0 ? n : fallback;
  const story = state.story;
  state.story = {
    four: story?.four === true || (state.p.length === 4 && state.p.every(p => p.x === edge)),
    escapes: count(story?.escapes), lastEscape: count(story?.lastEscape, null),
    architect: count(story?.architect), catches: count(story?.catches),
  };
  for (const p of state.p) {
    const m = p.memory;
    p.memory = {
      summit: count(m?.summit, Number(p.x === lightLimit(state))),
      precipice: count(m?.precipice, Number(p.x === edge)),
      excursion: [-1, 0, 1].includes(m?.excursion) ? m.excursion : excursionAt(p.x, state),
      stargaze: Math.min(3, count(m?.stargaze)), beacon: count(m?.beacon),
    };
  }
}
function resetWatch(player) {
  player.memory.stargaze = player.memory.beacon = 0;
}
// A jump or fall reveals only the space where the traveler actually lands.
function arrive(player, x) {
  const from = player.x;
  player.x = x;
  if (x !== from) {
    const { memory } = player;
    resetWatch(player);
    if (x === lightLimit()) memory.summit++;
    if (x === -darkLimit()) {
      memory.precipice++;
      if (s.p.length === 4 && s.p.every(p => p.x === x)) s.story.four = true;
    }
    if (from === -darkLimit()) {
      s.story.escapes = s.story.lastEscape === s.turn - 1 ? s.story.escapes + 1 : 1;
      s.story.lastEscape = s.turn;
    }
    // Read the previous board for a return to Origin. A new excursion starts
    // only on landing there, not on a jump over it.
    memory.excursion = x === 0 ? 0 : excursionAt(x, s) || memory.excursion;
  }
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
  rememberJourney(s);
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
  rememberJourney(state);
  delete state.beaconUsed;
  state.caughtBy ??= null;
  let expired = false;
  const catching = state.phase === 'catch';
  const pathRoll = [Path.WeepingWillow, Path.HiddenValley].includes(state.map[state.origin]);
  if (catching || state.phase === 'offer') {
    // Use the incoming board so an open journey (or a room being validated)
    // cannot influence Sparrow's Rest, the Fool, Eclipse or a changed Willow roll.
    const current = s;
    try {
      s = state;
      if (catching) {
        expired = guardianOwner() < 0 || state.to < state.catchAt - 1 || !needsCatch(state.catchAt) ||
          state.p.some((p, i) => i !== state.a && p.x === state.catchAt);
      } else expired = !offers().length;
      if (!catching && result() === 'Harmony') {
        // A saved Light bonus may have extended a Harmony move before the rule changed.
        // Keep an offer only if the same destination and Wanderer cost still apply.
        s = { ...state, phase: 'after' };
        expired = !routes().some(r => !r.block && r.x === state.to &&
          r.steps === state.pending?.steps && r.w === state.pending?.w);
      } else if (pathRoll && result() !== (catching ? 'Dark' : 'Light')) expired = true;
      // A free step can replace a paid one. A longer forced fall can also
      // change which landing needs a Guardian. Recheck both against this board.
      const uses = k => state.pending?.effects?.includes(skyname(k));
      if (!expired && (active(Sky.Duality) || uses(Sky.Duality) || (!catching && uses(Sky.Radiance)))) {
        s = { ...state, phase: 'after' };
        const option = routes().find(r => !r.block && r.x === state.to &&
          (catching ? r.catchAt === state.catchAt : r.x > 0 && !slot(r.x)));
        if (option) state.pending = option;
        else expired = true;
      }
    } finally {
      s = current;
    }
  }
  if (expired) {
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
    caughtBy: null,
    shieldedLegacy: false,
    used: null,
    usedGuides: [],
    keptWatch: false,
    blessedAt: null,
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
// Only remember faces the group has seen, never positions in the spread.
// A single Stargazer pick stays hidden until the second card is selected.
function collectedSkies() {
  const known = new Set([...(s.pastSkies ?? []), ...s.revealed]);
  if (s.preview?.length === 2) for (const i of s.preview) known.add(s.spread[i]);
  return known;
}
function rememberSkies() {
  s.pastSkies = [...collectedSkies()].sort((a, b) => a - b);
}
function resetSpread(k = -1) {
  // Only fresh() deals the sky. A traveler can remember a card's position.
  if (s.revealed.length) rememberSkies();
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
function skyAnnouncement(k) {
  return skyname(k) + ' · ' + skies[k][1];
}
function reveal(index) {
  const k = s.spread[index];
  if (s.phase !== 'spread' || k == null || s.revealed.includes(k)) return;
  if (observing()) {
    s.preview ??= [];
    if (s.preview.length < 2) {
      // The first star is still face down. Only a second, distinct pick
      // exposes information and locks the pair.
      if (s.preview[0] === index) s.preview.pop();
      else s.preview.push(index);
      return;
    }
    if (!s.preview.includes(index)) return;
    rememberSkies();
    s.preview = [];
    log('Stargazer’s Point · ' + who() + ' chooses ' + skyname(k) + '.');
  }
  s.revealed.push(k);
  s.sky = k;
  s.stats.draws++;
  const t = skyAnnouncement(k);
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
function benevolenceCovers(k, i = s.a, x = s.origin) {
  return i === s.a && s.blessedAt != null && s.blessedAt === x && k === at(x);
}
function canBless() {
  if (s.test || (s.phase !== 'before' && s.phase !== 'after') ||
      !active(Sky.Benevolence) || s.blessedAt != null) return false;
  const k = path();
  return k >= 8 && k !== Path.Observatory && k !== Path.TempleOfReturn;
}
function bless() {
  if (!canBless()) return;
  s.blessedAt = s.origin;
  spendStar(Sky.Benevolence);
}
function pathFor(i, x, includeWatcher = true) {
  if (protectedByFool(i, includeWatcher)) return -1;
  const k = at(x) ?? -1;
  if (benevolenceCovers(k, i, x)) return -1;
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
// Before committing a fall, travelers can still change their hand and the
// resulting score. Discovery has its own Take / Swap / Leave controls.
const canManageGuides = () => ['before', 'after', 'done'].includes(s.phase);
const canAct = () => canManageGuides() || s.phase === 'discover';
function canGiveNow() {
  return canAct() && !active(Sky.Isolation);
}
// Abandoned Monastery only restricts travelers standing there.
function locationBlocks(k, i = s.a) {
  // A watching Fool protects everyone here under Transcendence, including
  // an off-turn recipient or someone intervening from the Monastery.
  return pathFor(i, s.p[i].x) === k;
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
function matchingFaces() {
  return !!s.dice && s.dice[0] === s.dice[1];
}
function applyDiceAction({ source, index }, old, nextFace = die) {
  const faces = old.map((face, i) => {
    if (index !== BOTH_DICE && index !== i) return face;
    return source === Guide.Alchemist ? oppositeFace(face) : nextFace();
  });
  const show = (d) => (index === BOTH_DICE ? d.join(' / ') : String(d[index]));
  const note =
    show(old) === show(faces) ? (index === BOTH_DICE ? ' (same pair)' : ' (same face)') : '';
  const name = typeof source === 'number' ? gname(source) : source;
  recordRoll(
    name + ' · ' + ['Light', 'Dark', 'Both'][index] +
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
    if (forced?.length > 2) s.practiceReroll = forced.slice(2, 3);
  }
}
function keep(d) {
  s.rolled = true;
  s.dice = d;

  s.phase = 'after';
  log(who() + ' rolled Light ' + d[0] + ' and Dark ' + d[1] + '.');
}
function oppressionAction() {
  return { source: skyname(Sky.Oppression), index: 0 };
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
  // Match the visible faces before any bonuses. Recheck after every change:
  // a new pair closes ordinary options, and breaking it opens them again.
  const pair = matchingFaces();
  if (!pair) {
    if (permit(Guide.Alchemist)) a.push({ source: Guide.Alchemist, index: s.dice[0] > s.dice[1] ? 0 : 1 });
    if (permit(Guide.Weaver)) a.push({ source: Guide.Weaver, index: 0 }, { source: Guide.Weaver, index: 1 });
    const echo = pathName(Path.EchoCave);
    if (path() === Path.EchoCave && !alreadyRerolled(echo)) a.push({ source: echo, index: 1 });
  }
  // Oppression resolves separately, before any of these optional choices.
  const providence = skyname(Sky.Providence);
  if (active(Sky.Providence) && !alreadyRerolled(providence)) a.push({ source: providence, index: 0 });
  if (!pair && permit(Guide.Seer)) a.push({ source: Guide.Seer, index: BOTH_DICE });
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
  if (source === skyname(Sky.Providence)) spendStar(Sky.Providence);
}
// Intervening invokes a carried Guide at the helper's own location.
function interventionOwner(k) {
  return s.p.findIndex((p, i) =>
    i !== s.a && p.h.includes(k) && !locationBlocks(Path.TempleOfSilence, i));
}
function guardianOwner() {
  return interventionOwner(Guide.Guardian);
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
// Paths can change the roll without taking away the traveler's actual Guides.
function aloneInWoods(i, x, tile) {
  return tile === Path.HiddenValley && !s.p.some((p, j) => j !== i && p.x === x);
}
function scores() {
  const [l, d] = s.dice;
  if (l === d) return [l, d];
  const tile = path();
  const guidesHeld = aloneInWoods(s.a, s.origin, tile) ? 0 : hand().length;
  const willow = tile === Path.WeepingWillow;
  const lightBonus = guidesHeld === 2 || (guidesHeld === 0 && willow);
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
  if (active(Sky.Harmony)) return { outcome: 'Harmony', rule: skyname(Sky.Harmony) };
  return { outcome: 'Balance' };
}
function result() {
  return rollDecision().outcome;
}
// Harmony permits a voluntary step without triggering either side's win effects.
function canChooseDirection(outcome) {
  return outcome === 'Light' || outcome === 'Harmony';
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
function canQuiet(k) {
  return s.rolled && !s.preview?.length && skyOpportunity() && active(Sky.Communion) &&
    s.revealed.some(star => star !== Sky.Communion && (k === undefined || star === k));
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
  if (s.phase !== 'spread' || !canQuiet(k)) return;
  turnStarDown(k);
  done('Communion · ' + who() + ' quiets ' + skyname(k) + '.');
}
// Keep each star in place for a future awakening. Spending a star is
// part of the current action and never ends the turn on its own.
function turnStarDown(k) {
  const index = s.revealed.indexOf(k);
  if (index < 0) return;
  rememberSkies();
  s.revealed.splice(index, 1);
  s.sky = s.revealed.at(-1) ?? -1;
}
function spendStar(k) {
  turnStarDown(k);
  log(who() + ' quiets ' + skyname(k) + '.');
}
function resolveTest() {
  if (!s.test || s.phase !== 'after' || !isThreshold(here())) return;
  const r = result();
  const towardLight = canChooseDirection(r);
  if (!towardLight && r !== 'Dark') return;

  if ((here() > 0) === towardLight) {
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
    : interventionOwner(Guide.Martyr);
}
function offers() {
  let list = hand().map((g) => [s.a, g]),
    a = eligibleMartyr();
  if (a >= 0) list.push([a, Guide.Martyr]);
  return list;
}
// Sparrow's Rest catches the required landing like a Guide, but doesn't
// occupy the slot. Unrevealed cards must yield the same routes in a room.
function restCatches(x) {
  // A borrowed Fool stays behind. Only a carried Fool reaches this empty landing.
  return x < 0 && isPath(x) && s.seen[x] && !slot(x) && pathFor(s.a, x, false) === Path.Ledge;
}
function needsCatch(x) {
  return x < 0 && isPath(x) && !slot(x) && !restCatches(x);
}
function travelerCatcher(x) {
  return needsCatch(x) ? companionAtLanding(x) : null;
}
function companionAtLanding(x) {
  // Anyone present can catch, even when Lost or isolated. Pick one nearby
  // helper for the animation and message only, in the board's seat order.
  const party = s.p.flatMap((p, i) => p.x === x || i === s.a ? [i] : []);
  if (party.length < 2) return null;
  const seat = party.indexOf(s.a);
  if (party.length === 3) return party[seat === 1 ? 2 : 1];
  return party[seat ^ 1]; // Two rows of pairs: 0 with 1, 2 with 3.
}
function target(d, n) {
  let x = Math.max(-darkLimit(), Math.min(lightLimit(), here() + d * n));
  if (d < 0 && result() === 'Dark') {
    while (x > 0 && !slot(x)) x--;
    // Check only the required Dark landing, never the extra step itself.
    if (needsCatch(x) && !s.p.some(p => p.x === x)) x--;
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
  if (s.phase !== 'offer' && result() === 'Dark') {
    s.landingFall = hardFall() ? 'Hard Fall' : 'Fall';
    // A helping hand after the extra step does not count as preventing it.
    if (here() - s.to === s.pending?.steps) s.caughtBy = travelerCatcher(s.to);
    if (s.caughtBy != null) s.story.catches++;
  }
  // Do not spend a star on a preview, withdrawn offer, or declined Martyr.
  if (s.pending?.effects?.includes(skyname(Sky.Radiance))) spendStar(Sky.Radiance);
  if (s.pending?.w) spend(Guide.Wanderer);
  if (s.pending?.fall && here() - s.to > s.pending.steps) s.stats.falls++;
  const beacon = s.pending?.travel === pathName(Path.BeaconHill);
  if (beacon) s.test = false;
  s.pending = null;
  const x = s.to,
    old = here();
  arrive(me(), x);
  const prefix = s.landingFall ? s.landingFall + ' · ' : '';
  log(prefix + who() + (beacon ? ' follows the Beacon from ' : ' moves from ') + loc(old) + ' to ' + loc(x) + '.');
  if (x < 0 && slot(x)) s.phase = 'discover';
  else if (s.caughtBy != null) finishLanding(who(s.caughtBy) + ' catches ' + who() + ' at ' + loc(x) + '.');
  else finishLanding();
}
function finishLanding(msg) {
  done(msg || who() + ' reached ' + loc(here()) + '.');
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
function recipient(i) {
  return s.p[i].h.length < 2;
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
  s.story.architect++;
  // Swapping a watch station away also ends a stay, even on another turn.
  for (const p of s.p) if (p.x === x || p.x === y) resetWatch(p);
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
// A traveler must be present to light the Beacon. As at Stargazer’s Point,
// the traveler receiving its benefit must be able to use Path effects.
function beaconDestination() {
  if (here() >= 0 || protectedByFool() || active(Sky.Eclipse)) return null;
  // An adjacent hill at the Precipice is already the ordinary escape.
  const beyond = here() + (s.test ? 1 : 0);
  const keeper = s.p.find((p, i) => p.x > beyond && at(p.x) === Path.BeaconHill && canWatch(i));
  return keeper?.x ?? null;
}
function canKeepWatch() {
  if (s.test || s.phase !== 'after' || !canChooseDirection(result())) return false;
  return at(here()) === Path.BeaconHill && path() === Path.BeaconHill;
}
function bonuses(d, outcome) {
  const forced = [],
    optional = [];
  if (outcome === 'Dark') {
    if (hardFall()) forced.push('Hard Fall');
    if (path() === Path.GlassRidge) forced.push(pathName(Path.GlassRidge));
    if (active(Sky.Undertow)) forced.push(skyname(Sky.Undertow));
    if (active(Sky.Duality)) forced.push(skyname(Sky.Duality));
  } else if (outcome === 'Light') {
    if (d === 1 && path() === Path.SunrisePass) optional.push(pathName(Path.SunrisePass));
    if (s.dice[0] === 6) optional.push('Light 6');
    if (d === 1 && active(Sky.Duality)) optional.push(skyname(Sky.Duality));
  }
  if (canChooseDirection(outcome) && permit(Guide.Wanderer)) optional.push(gname(Guide.Wanderer));
  // Use free steps and the per-turn Wanderer before spending a shared star.
  if (outcome === 'Light' && d === 1 && active(Sky.Radiance)) optional.push(skyname(Sky.Radiance));
  return { forced, optional };
}
function routes() {
  if (s.phase !== 'after' || !s.dice) return [];
  const r = result(),
    a = [];
  if (!canChooseDirection(r) && r !== 'Dark') return a;
  if (s.test) {
    if (here() === -darkLimit() && r === 'Light') addTravel(a);
    return a;
  }
  for (const d of canChooseDirection(r) ? [1, -1] : [-1]) {
    const { forced, optional } = bonuses(d, r);
    function add(effects) {
      const n = 1 + effects.length,
        x = target(d, n),
        w = effects.includes(gname(Guide.Wanderer));
      const fall = r === 'Dark' && here() - x > n;
      const first = here() - n;
      const catchAt = fall && first < 0 && guardianOwner() >= 0 ? first : null;
      if (a.some((v) => v.x === x)) return;
      a.push({ x, d, steps: n, effects, w, fall, catchAt, block: barred(x) });
    }
    for (let n = 0; n <= optional.length; n++) add(forced.concat(optional.slice(0, n)));
  }
  if (r === 'Light') addTravel(a);
  return a;
}

// Each shortcut is an alternative to normal movement. It never adds range
// to another move, and when routes coincide the Wanderer need not be spent.
function addTravel(options) {
  function add(x, travel) {
    const index = options.findIndex((r) => r.x === x);
    if (index >= 0 && !options[index].w && !options[index].effects.includes(skyname(Sky.Radiance))) return;
    const route = {
      x, d: Math.sign(x - here()), steps: Math.abs(x - here()), effects: [],
      w: false, fall: false, catchAt: null, block: barred(x), travel,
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
  if (!s.test && s.phase === 'after' && canChooseDirection(result()) && path() === Path.Observatory)
    return 'Stargaze';
  if (!s.test && s.phase === 'after' && result() === 'Harmony') return 'Harmony';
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
  if (reason === 'Stargaze') {
    const memory = me().memory;
    memory.stargaze = Math.min(3, memory.stargaze + 1);
  }
  if (reason === 'Keep watch') {
    me().memory.beacon++;
    s.keptWatch = true;
    done(who() + ' keeps the Beacon lit.');
    return;
  }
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

// The server protects the same shot the client plays. Leave the closing
// line on screen long enough to read after the traveler reaches Origin.
const sunlightMs = 3600;
const returnTiming = { sun: 1800, ascent: 4000, pause: 1000, stride: 1550, landing: 2050 };
// The silhouette has completely dissolved into the traveling light at 79%.
const lightDepartureMs = returnTiming.sun + returnTiming.ascent * .79 + returnTiming.pause;
function endingDuration(journey, outcome) {
  if (outcome === 'the Abyss') return 2500;
  return journey === '9/9' ? lightDepartureMs + 9 * returnTiming.stride + returnTiming.landing : sunlightMs;
}
const endingReadMs = 2500;
if (typeof module !== 'undefined') module.exports = { journeys, endingDuration, endingReadMs };
