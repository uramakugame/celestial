// One applied action, whether played here or confirmed by the room. A pending
// offer, an Observatory preview or a canceled move hasn't changed the board.
function journeyCues(before, after, castIndex = null) {
  if (!before || !after || before.turn !== after.turn || before.a !== after.a ||
      before.phase === 'end') return [];
  const a = after.a, traveler = after.p[a], x = traveler.x;
  const invoked = (guide) => after.used === guide && before.used !== guide;

  if (after.phase === 'end') return [x > 0 ? 'enlightenment' : 'abyss'];
  // The cast animates even if a reroll lands on exactly the same faces.
  if (castIndex !== null && after.dice) {
    if (!before.rolled) return ['roll'];
    if (invoked(Guide.Alchemist)) return ['flip'];
    return ['reroll'];
  }
  if (before.phase === 'after' && after.phase === 'done' &&
      before.dice[0] === 1 && before.dice[1] === 1) return ['clear'];
  if (after.revealed.length > before.revealed.length) return ['awaken'];
  if (after.revealed.length < before.revealed.length) return ['quiet'];
  if (invoked(Guide.Architect)) return ['architect'];
  if (after.beaconUsed && !before.beaconUsed) return ['beacon'];

  if (x !== before.p[a].x) {
    // Distinguish a voluntary descent from a forced fall, even across a gap.
    if (after.landingFall) {
      const fall = after.landingFall === 'Hard Fall' ? 'hardFall' : 'fall';
      return before.catchAt === x ? [fall, 'guardian'] : [fall];
    }
    if (before.phase === 'offer') {
      const offeredByAlly = traveler.h.length === before.p[a].h.length;
      return ['move', offeredByAlly ? 'martyr' : 'place'];
    }
    return ['move'];
  }

  if (after.p.some((p, i) => i !== a && p.h.length > before.p[i].h.length)) return ['give'];
  const old = before.slot[x], next = after.slot[x];
  if (old === next) return [];
  if (old == null) return ['leave'];
  if (next == null) return ['take'];
  return ['swap'];
}
