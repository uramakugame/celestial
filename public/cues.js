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
  if (!['done', 'discover'].includes(before.phase) || after.phase !== 'before' || after.turn <= before.turn) return [];
  // A room resync can skip several turns. Don't replay those handoffs.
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

// Only a completed exchange spends the Shepherd. Compare the active hand,
// since the Shepherd can be watching a Path or standing beside the donor.
function shepherdDirection(before, after) {
  if (!before || !after || before.turn !== after.turn || before.a !== after.a ||
      after.used !== Guide.Shepherd || before.used === Guide.Shepherd) return null;
  const a = after.a;
  const delta = after.p[a].h.length - before.p[a].h.length;
  if (delta === -1) return 'shepherdSend';
  if (delta === 1) return 'shepherdReceive';
  return null;
}

// One applied action, whether played here or confirmed by the room. A pending
// offer, a Stargazer’s Point preview or a canceled move hasn't changed the board.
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
  if (after.revealed.length < before.revealed.length && x === before.p[a].x) return ['quiet'];
  if (invoked(Guide.Architect)) return ['architect'];
  // Keep watch is one deliberate choice. A following gift has its own sound.
  if (after.keptWatch && !before.keptWatch) return ['beacon'];

  if (x !== before.p[a].x) {
    // Distinguish a voluntary descent from a forced fall, even across a gap.
    if (after.landingFall) {
      const fall = after.landingFall === 'Hard Fall' ? 'hardFall' : 'fall';
      return before.catchAt === x ? [fall, 'guardian'] : [fall];
    }
    // Each physical landing has one sound. An offering replaces the last step,
    // including when a room commits the destination and offering together.
    const steps = Array(Math.abs(x - before.p[a].x)).fill('move');
    if (x > 0 && before.slot[x] == null && after.slot[x] != null) {
      const offeredByAlly = traveler.h.length === before.p[a].h.length;
      steps[steps.length - 1] = offeredByAlly ? 'martyr' : 'place';
    }
    return steps;
  }

  const shepherd = shepherdDirection(before, after);
  if (shepherd) return [shepherd];
  if (after.p.some((p, i) => i !== a && p.h.length > before.p[i].h.length)) return ['give'];
  const old = before.slot[x], next = after.slot[x];
  if (old === next) return [];
  if (old == null) return ['leave'];
  if (next == null) return ['take'];
  return ['swap'];
}

// For local actions, confirmed room events and optimistic actions alike, wait
// until the renderer has created the trip before attaching its landing cues.
function presentAction(previous, cues) {
  const sameTurn=previous && previous.turn===s.turn && previous.a===s.a;
  const mover=sameTurn ? previous.p.findIndex((p,i)=>p.x!==s.p[i].x) : -1;
  const steps=mover>=0 && ['move','place','martyr','fall','hardFall'].includes(cues[0]) ? cues : null;
  if(!steps && cues.length)journeyAudio.play(cues);
  if(previous)globalThis.CelestialWorld?.watchfireSound?.();
  if(!sameTurn)return;
  globalThis.CelestialWorld?.transfer?.(previous.p, shepherdDirection(previous, s));
  globalThis.CelestialWorld?.pathExchange?.(previous);
  if(cues[0]==='clear')globalThis.CelestialStars?.quiet?.(previous);
  else if(previous.revealed.length>s.revealed.length)globalThis.presentStarSpend?.(previous);
  else globalThis.Skyward?.awaken?.(previous);
  globalThis.CelestialWorld?.narrate?.(previous);
  if(mover>=0)travel(previous.p[mover].x,mover,steps,previous);
  // Some flights and Guide effects begin after render, including room events.
  globalThis.CelestialReactions?.sync();
}

// Align each impact with the same clock that moves the traveler. Queue only
// the next contact, so canceling practice or changing views leaves no timers.
function beginFootfalls(m,cues) {
  m.cues=cues;
  m.heard=0;
  if(m.fall && m.count>1)journeyAudio.play(['fallAir']);
}
function soundFootfalls(m,now) {
  if(!m.cues)return;
  const lead=m.fall?120:0;
  const landed=Math.min(m.count,Math.floor((now+lead-m.start+m.pause)/m.stride));
  if(landed<=m.heard)return;
  const impact=m.start+landed*m.stride-m.pause;
  const last=landed===m.count;
  if(now<impact+250){
    if(m.fall){
      const cue=m.cues[0]+(last?'Impact':'Step');
      journeyAudio.play([cue],impact);
      if(last && m.cues.includes('guardian'))journeyAudio.play(['guardian'],impact);
    }else journeyAudio.play([m.cues[landed-1]]);
  }
  m.heard=landed;
  if(last)delete m.cues;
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
