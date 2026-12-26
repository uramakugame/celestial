// Both tables use the same move vocabulary. Only a local playtest can set dice.
const commands = Object.freeze({
  reveal(index) {
    if (!Number.isInteger(index) || index < 0 || index >= s.spread.length ||
        s.revealed.includes(s.spread[index])) return;
    if (s.phase === 'after' && result() === 'Celestial') settleTie();
    reveal(index);
  },
  roll: () => roll(),
  declare,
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
  return name === 'roll' ? BOTH_DICE : name === 'change' ? args[1] : null;
}
