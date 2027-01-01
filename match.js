// One isolated instance of the browser rules per room. Only bundled source is
// compiled. A player sends an action name and data, never a board or a roll.
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');
const rules = new Script(
  ['cards.js', 'engine.js', 'actions.js'].map((name) =>
    readFileSync(join(__dirname, 'public', name), 'utf8')).join('\n') + `
  ({
    start(names, journey) { fresh(names, journey); },
    restore(game) { upgradeWatchRules(game); s = game; },
    get state() { return s; },
    set state(game) { s = game; },
    commands, castFor, guardianOwner, offers, transfers, shepherdDonors, isPendingFall,
    cancelMove, offer, give, log, who, gname
  })`,
  { filename: 'celestial-rules.js' },
);

const signatures = {
  reveal: 'n', quiet: 'n', bless: '', roll: '', rerollOppression: '', change: 'dn', swap: 'nn',
  give: 'nnb', requestGuide: ['n', 'nn'], leaveGuide: 'n', pickUp: '', replaceWatcher: 'n', move: 'n', stay: '',
  offer: 'nn', moveOffer: 'nnn', cancelMove: ['', 'b'], catchFall: '', fall: '', discover: ['n', 'nn'],
  endDiscovery: '', resolveTest: '', settleTie: '', nextTurn: '', respond: ['b', 'bn'], withdraw: '',
};
function validAction(action) {
  if (!action || typeof action.name !== 'string' || !Array.isArray(action.args) ||
      !Object.hasOwn(signatures, action.name)) return false;
  const signature = [].concat(signatures[action.name]).find((sig) => sig.length === action.args.length);
  return signature !== undefined && action.args.every((arg, i) => {
    if (signature[i] === 'b') return typeof arg === 'boolean';
    if (signature[i] === 'd' && typeof arg === 'string') return arg.length <= 40;
    return Number.isSafeInteger(arg);
  });
}
function publicGame(state) {
  const game = structuredClone(state);
  for (const x of Object.keys(game.map)) if (!game.seen[x]) delete game.map[x];
  for (const x of Object.keys(game.slot)) {
    if (+x < 0 && !game.known[x]) game.slot[x] = -1; // a watcher, identity unknown
  }
  // The table sees the two Stargazer’s Point candidates only after both are chosen.
  game.spread = game.spread.map((k, i) =>
    game.revealed.includes(k) || (game.preview?.length === 2 && game.preview.includes(i)) ? k : -1);
  return game;
}
function createMatch(names, saved = null, journey = '5/5', pending = null) {
  const engine = rules.runInNewContext();
  if (saved) engine.restore(structuredClone(saved));
  else engine.start(names, journey);
  // Before Keep watch, the Beacon could invite someone off the Precipice.
  // Restore the caller's decision without moving the invited traveler.
  let prompt = pending?.prompt && pending.prompt.kind !== 'beacon' ? { ...pending.prompt } : null;
  // Old rooms could pause mid-Fall for a Shepherd reply. Return the roll to
  // the active traveler without spending the Guide. Ordinary gifts still stand.
  if ((prompt?.kind === 'request' || prompt?.shepherd) && engine.isPendingFall()) prompt = null;
  // A restored Monastery may now silence the volunteer. Keep the traveler's
  // own offers available, or return to the roll if no offer is possible.
  if (prompt?.kind === 'martyr' && (engine.state.phase !== 'offer' ||
      !engine.offers().some(([i, g]) => i === prompt.to && g === prompt.guide))) prompt = null;
  let castIndex = pending?.castIndex ?? null;
  function decision() {
    if (prompt) return prompt.to;
    if (engine.state.phase === 'catch') return engine.guardianOwner();
    return engine.state.a;
  }
  function respond(yes, choice) {
    const {kind, to, guide, shepherd} = prompt;
    if (choice !== undefined && (!yes || kind !== 'request')) throw Error('Unexpected Guide choice.');
    if (kind === 'request') {
      if (yes) {
        if (!engine.shepherdDonors().includes(to) || !engine.state.p[to].h.includes(choice))
          throw Error('Choose a Guide you carry.');
        engine.commands.requestGuide(to, choice);
      } else engine.log(engine.who(to) + ' declined the Shepherd’s request.');
    } else if (kind === 'martyr') {
      if (yes) engine.offer(to, guide);
      else engine.cancelMove(true);
    } else if (yes) engine.give(to, guide, shepherd);
    else engine.log(engine.who(to) + ' declined the ' + engine.gname(guide) + '.');
    prompt = null;
  }
  // A traveler may choose their own offering locally. Replay both decisions
  // together so an invalid offer never commits the destination or reveals it.
  function moveOffer(x, owner, guide) {
    const original = engine.state;
    if (original.phase !== 'after' || owner !== original.a || x <= 0 || original.slot[x] != null)
      throw Error('That offering is unavailable.');
    const draft = structuredClone(original);
    engine.state = draft;
    try {
      engine.commands.move(x);
      if (draft.phase !== 'offer') throw Error('That destination is unavailable.');
      engine.commands.offer(owner, guide);
      if (draft.phase !== 'done' || draft.p[owner].x !== x || draft.slot[x] !== guide)
        throw Error('That offering is unavailable.');
    } catch (error) {
      engine.state = original;
      throw error;
    }
    castIndex = null;
  }
  // An unanswered request never transfers or spends a Guide. In particular,
  // backing out of a provisional Martyr destination is not a refusal by its owner.
  function withdraw() {
    if (!prompt || engine.state.phase === 'end') throw Error('No pending offer.');
    if (prompt.kind === 'martyr') engine.cancelMove();
    prompt = null;
    castIndex = null;
  }
  function act(owned, action) {
    if (!validAction(action)) throw Error('Unknown action.');
    const { name, args } = action;
    const s = engine.state;
    if (name === 'withdraw') {
      if (!owned.includes(s.a)) throw Error('Only the sender can withdraw.');
      return withdraw();
    }
    if (s.phase === 'end' || !owned.includes(decision())) throw Error('Another traveler must act.');
    if (prompt) {
      if (name !== 'respond') throw Error('Answer the offer first.');
      respond(...args);
      castIndex = null;
      return;
    }
    if (name === 'respond' || (s.phase === 'catch' && !['catchFall', 'fall'].includes(name)))
      throw Error('That decision is unavailable.');
    if (name === 'moveOffer') return moveOffer(...args);
    const [to, guide, shepherd] = args;
    if (name === 'requestGuide') {
      // A remote donor chooses what to give. Only a person leading both
      // travelers can send that choice with the request itself.
      if (!engine.shepherdDonors().includes(to)) throw Error('That request is unavailable.');
      if (owned.includes(to)) {
        if (!s.p[to].h.includes(guide)) throw Error('Choose a Guide you carry.');
      } else {
        if (guide !== undefined) throw Error('The other traveler must choose a Guide.');
        prompt = {kind: 'request', to};
        castIndex = null;
        return;
      }
    }
    if (name === 'cancelMove' && args[0]) {
      // A human controlling both travelers may decline in the local choice dialog.
      const volunteer = engine.offers().find(([i]) => i !== s.a);
      if (s.phase !== 'offer' || !volunteer || !owned.includes(volunteer[0]))
        throw Error('Only the owner may decline the Martyr.');
    }
    if (!owned.includes(to)) {
      const gift = name === 'give' && engine.transfers(shepherd).some(([i, g]) => i === to && g === guide);
      const martyr = name === 'offer' && s.phase === 'offer' &&
        engine.offers().some(([i, g]) => i === to && g === guide);
      if (gift || martyr) {
        prompt = {kind: gift ? 'gift' : 'martyr', to, guide, shepherd: !!shepherd};
        castIndex = null;
        return;
      }
    }
    const before = JSON.stringify(s);
    engine.commands[name](...args);
    if (before === JSON.stringify(s)) throw Error('That action is no longer available.');
    castIndex = engine.castFor(name, args);
  }
  return {
    act, withdraw,
    // Server-only. The public view omits the exact deck order and hidden watchers.
    checkpoint: () => structuredClone({ game: engine.state, prompt, castIndex }),
    view: () => ({ game: publicGame(engine.state), decision: decision(),
      prompt: prompt && {...prompt}, castIndex }),
    ended: () => engine.state.phase === 'end',
  };
}
function restoreMatch(checkpoint) {
  return createMatch(null, checkpoint.game, checkpoint.game.journey, checkpoint);
}
module.exports = { createMatch, restoreMatch };
