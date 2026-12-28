// Pass null for local control. A decision about a gift or rescue temporarily
// changes who can act, but only a new traveler's turn changes these sounds.
function turnCues(before, after, controlledSeats = null) {
  if (!after) return [];
  const owns = seat => controlledSeats === null || controlledSeats.includes(seat);
  // Recompute ownership after a takeover. The tutorial and quick local
  // table have no player list and use the quieter one-person handoff.
  const solo = controlledSeats === null
    ? (after.localPlayers?.length ?? 1) === 1
    : controlledSeats.length === after.p.length;
  if (!before) {
    return !solo && after.turn === 1 && after.phase === 'spread' && !after.rolled && owns(after.a)
      ? ['turnStart'] : [];
  }
  if (before.phase !== 'done' || after.phase !== 'before' || after.turn <= before.turn) return [];
  // Only the tutorial skips intervening turns to reach the final climb.
  if (controlledSeats !== null && after.turn !== before.turn + 1) return [];
  if (solo) return ['turnPass'];
  const cues = [];
  if (owns(before.a)) cues.push('turnEnd');
  if (owns(after.a)) cues.push('turnStart');
  return cues.length ? cues : ['turnPass'];
}

// The player knows which dice they touched before the room sends the faces.
function castCue(name, args, castIndex) {
  if (castIndex === null) return null;
  if (name === 'roll') return 'roll';
  return name === 'change' && args[0] === Guide.Alchemist ? 'flip' : 'reroll';
}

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
    // A room can commit the destination and the offering in one update.
    if (x > 0 && before.slot[x] == null && after.slot[x] != null) {
      const offeredByAlly = traveler.h.length === before.p[a].h.length;
      return ['move', offeredByAlly ? 'martyr' : 'place'];
    }
    return ['move'];
  }

  if (invoked(Guide.Shepherd) || after.p.some((p, i) => i !== a && p.h.length > before.p[i].h.length))
    return ['give'];
  const old = before.slot[x], next = after.slot[x];
  if (old === next) return [];
  if (old == null) return ['leave'];
  if (next == null) return ['take'];
  return ['swap'];
}

// Rows follow Light progress. Columns follow Dark progress.
const journeyThemes = [
  // Near Origin  Dark midpoint  Precipice
  ['journey',     'dark',        'precipice'],  // Near Origin
  ['light',       'balance',     'undertone'],  // Light midpoint
  ['summit',      'tension',     'thresholds'], // Summit
];

// Use the farthest traveler on each side, even while someone else is
// rolling. Awakening has different midpoints for Light and Dark.
function scoreFor(game) {
  if (game.phase === 'end')
    return game.p[game.a].x > 0 ? 'enlightenment' : 'abyss';
  const positions = game.p.map(p => p.x);
  const stage = (distance, limit) => distance >= limit ? 2 : distance * 2 >= limit ? 1 : 0;
  const light = stage(Math.max(...positions), lightLimit(game));
  const dark = stage(-Math.min(...positions), darkLimit(game));
  return journeyThemes[light][dark];
}
