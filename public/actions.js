// Both tables use the same move vocabulary. Only a local playtest can set dice.
// Selecting a legal spread position commits the roll. Clearing the first
// hidden Stargazer pick restores Communion, without reopening the dice.
function selectCelestial(index, closing) {
  if (!Number.isInteger(index) || index < 0 || index >= s.spread.length ||
      !skyOpportunity() || s.revealed.includes(s.spread[index]) !== closing ||
      (closing && !canQuiet(s.spread[index]))) return;
  if (s.phase === 'after') settleTie();
  if (closing) quiet(index);
  else reveal(index);
}
const commands = Object.freeze({
  reveal: (index) => selectCelestial(index, false),
  quiet: (index) => selectCelestial(index, true),
  roll: () => roll(),
  bless,
  rerollOppression,
  change,
  swap,
  give,
  requestGuide,
  leaveGuide,
  pickUp,
  replaceWatcher,
  move(x) {
    const route = routes().find((r) => r.x === x && !r.block);
    if (route) move(x, route.w, route.steps);
  },
  stay,
  offer,
  cancelMove,
  catchFall,
  fall() {
    if (s.phase === 'catch') land();
  },
  discover,
  // Passing a waiting Guide and handing off is one reversible decision.
  // The room checks ownership once and never exposes an intermediate turn.
  endDiscovery() {
    if (s.phase !== 'discover') return;
    discover(-1);
    nextTurn();
  },
  resolveTest,
  settleTie,
  nextTurn,
});
function castFor(name, args) {
  if (name === 'rerollOppression') return oppressionAction().index;
  return name === 'roll' ? BOTH_DICE : name === 'change' ? args[1] : null;
}
