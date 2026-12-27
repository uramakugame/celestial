// Both tables use the same move vocabulary. Only a local playtest can set dice.
// Selecting a legal spread position commits the roll. Under the Observatory
// the first selection also commits to awakening rather than quieting a card.
function selectCelestial(index, closing) {
  if (!Number.isInteger(index) || index < 0 || index >= s.spread.length ||
      !skyOpportunity() || s.revealed.includes(s.spread[index]) !== closing ||
      (closing && !canQuiet())) return;
  if (s.phase === 'after') settleTie(harmonyReady());
  if (closing) quiet(index);
  else reveal(index);
}
const commands = Object.freeze({
  reveal: (index) => selectCelestial(index, false),
  quiet: (index) => selectCelestial(index, true),
  roll: () => roll(),
  rerollOppression,
  beacon,
  ignorePath,
  change,
  swap,
  give,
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
  resolveTest,
  settleTie,
  nextTurn,
});
function castFor(name, args) {
  if (name === 'rerollOppression') return oppressionAction().index;
  return name === 'roll' ? BOTH_DICE : name === 'change' ? args[1] : null;
}
