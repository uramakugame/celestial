// One caption per committed action. Only the encounter history lives on
// the board. Each client chooses its own perspective from the two snapshots.
(() => {
  'use strict';
  const sequences = {
    summit: summitLines,
    precipice: ['Those who stare into the abyss', 'Rarely find their way back...'],
    beaconEscape: ['Within the darkness, a light burns bright.', 'You follow it.'],
  };
  const lines = {
    fall: ['Fall', 'Your footing gives way.'],
    hardFall: ['Hard Fall', 'You fall deeper.'],
    empty: ['Empty landing', 'No one was there to catch you.'],
    undertow: ['Undertow', 'Something pulls you deeper.'],
    cloud: ['Cloud’s Edge', 'The edge crumbles beneath your feet.'],
    crossing: ['Narrow Crossing', 'You find your balance. Then the bridge sways.'],
    sparrow: ['Sparrow’s Rest', 'You land beside a startled sparrow.'],
    fortress: ['Old Fortress', 'The walls hold.'],
    guardianGive: ['Guardian', 'You reach them just in time.'],
    guardianGet: ['Guardian', 'Someone is looking out for you.'],
    martyrGive: ['Martyr', 'May it guide their way.'],
    martyrGet: ['Martyr', 'May their sacrifice guide you.'],
    catchGive: ['Catch a traveler', 'Lucky for them, you were here.'],
    catchGet: ['Caught by a traveler', 'A familiar hand finds yours.'],
    catchGive2: ['Catch a traveler', 'That could have been worse.'],
    catchGet2: ['Caught by a traveler', 'It’s good to have friends.'],
    company: ['Unexpected company', 'You weren’t expecting company.'],
    together: ['Company in darkness', 'You’re not alone.'],
    leave: ['Leave a Guide', 'Perhaps someone will need them more.'],
    escapePair: ['Two escapes', 'Neither of you looks back.'],
    four: ['The Precipice', 'You’ve met with a terrible fate, haven’t you?'],
    attunedLostGive: ['Give a Guide', 'It’s dangerous to go alone.'],
    attunedLostGet: ['Receive a Guide', 'You’re not alone anymore.'],
    attunedGuidedGive: ['Give a Guide', 'A little extra help couldn’t hurt.'],
    attunedGuidedGet: ['Receive a Guide', 'Your steps feel a little lighter.'],
    guidedLostGive: ['Give your last Guide', 'You’ll find your own way.'],
    guidedLostGet: ['Receive a last Guide', 'You’re not alone anymore. They are.'],
    guidedGuidedGive: ['Give your last Guide', 'You trust them to go farther.'],
    guidedGuidedGet: ['Receive a last Guide', 'They’ve placed their trust in you.'],
    attunedLostAnswer: ['Answer the Shepherd', 'They called for help. You answered.'],
    attunedGuidedAnswer: ['Answer the Shepherd', 'They must have a plan.'],
    guidedLostAnswer: ['Answer the Shepherd', 'This time, you’ll walk alone.'],
    guidedGuidedAnswer: ['Answer the Shepherd', 'You hope they know what they’re doing.'],
    architect: ['Architect', 'The world rearranges itself beneath your feet.'],
    architect2: ['Architect', 'Even mountains can be moved.'],
    wanderer: ['Wanderer', 'Your feet remember roads you’ve never traveled.'],
    fool: ['Fool', 'Sometimes ignorance is a blessing.'],
    beacon: ['Keep watch', 'Somewhere below, someone is looking for a light.'],
    beacon2: ['Keep watch', 'A little longer. They might still be coming.'],
    beaconAlone: ['Keep watch', 'The path below is quiet.'],
    beaconAlone2: ['Keep watch', 'You keep the light burning, just in case.'],
    stargaze: ['Stargaze', 'You can’t watch the stars forever…'],
    stargaze2: ['Stargaze', 'Just a little longer.'],
    stargaze3: ['Stargaze', '…'],
    balance: ['Balance', 'Neither side gives way.'],
    harmony: ['Harmony', 'Neither side gives way, yet you find peace.'],
    followBeacon: ['Follow the Beacon', 'You follow the light. Someone greets you.'],
    beaconArrival: ['At the Beacon', 'Someone found their way back.'],
    waystone: ['The Waystone', 'You remember the way.'],
    summit: ['The Summit', landmarkFlavor.summit],
    summit2: ['The Summit', 'Once more, you stand beneath the heavens.'],
    descend: ['Descend', 'The journey is far from over.'],
    precipice: ['The Precipice', sequences.precipice.join(' ')],
    precipice2: ['The Precipice', 'You meet again.'],
    precipice3: ['The Precipice', 'The abyss is beginning to feel familiar.'],
    precipice4: ['The Precipice', 'It remembers you.'],
    escape1: ['Escape', 'You pull away, for now.'],
    escape2: ['Escape', 'Fortune favors you, but for how long...'],
    escape3: ['Escape', 'Remarkable.'],
    escape4: ['Escape', '...'],
    beaconEscape: ['Follow the Beacon', sequences.beaconEscape.join(' ')],
    beaconReturn: ['At the Beacon', 'A familiar face emerges from the darkness.'],
    origin: ['Origin', 'You’ve been here before.'],
    originLight: ['Origin', 'The journey has brought you back.'],
    originDark: ['Origin', 'You had almost forgotten what this place looked like.'],
    midDark: ['Into darkness', 'The darkness thickens.'],
    midLight: ['Into light', 'The light gets warmer.'],
    mercy: ['Mercy’s Well', 'A little mercy goes a long way.'],
  };
  paths.forEach(([name,,,line],i) => { if(line)lines['path'+i]=[name,line] });

  // Use the rules for the position *before* an action. An offering can
  // change the roll bonus, a Fool can be left behind, and the current
  // route no longer exists after landing. Never replay a command or roll.
  function select(before, after, owns = () => true) {
    if (!before || !after || before.turn !== after.turn || before.a !== after.a ||
        after.phase === 'end' || before.p.length !== after.p.length) return {};
    const live = s;
    try {
      s = before;
      const a = before.a, from = here(), x = after.p[a].x;
      const lost = before.p.findIndex((p,i) => p.h.length > after.p[i].h.length);
      const gained = before.p.findIndex((p,i) => p.h.length < after.p[i].h.length);
      if (from === x) {
        if (lost >= 0 && gained >= 0) {
          // A Shepherd request reverses the ordinary sender and recipient.
          // On a shared screen the person whose turn it is sees their side.
          const pair = (before.p[lost].h.length === 2 ? 'attuned' : 'guided') +
            (before.p[gained].h.length ? 'Guided' : 'Lost');
          if (owns(gained) && (a === gained || !owns(lost))) return {id:pair+'Get'};
          if (!owns(lost)) return {};
          const requested = shepherdDirection(before, after) === 'shepherdReceive';
          return {id:pair+(requested ? 'Answer' : 'Give')};
        }
        if (lost === a && x < 0 && !slot(x) && after.slot[x] != null)
          return owns(a) ? {id:'leave'} : {};
        if (after.story?.architect > before.story?.architect)
          return {id:after.story.architect % 2 ? 'architect' : 'architect2'};
        if (!owns(a)) return {};
        if (before.phase !== 'after' || after.phase !== 'done' || !before.dice) return {};
        const outcome = result();
        if (outcome === 'Balance') {
          if (protectedByFool() && !before.test && at(before.origin) === Path.FaultLine &&
              !benevolenceCovers(Path.FaultLine)) return {id:'fool'};
          return {id:'balance'};
        }
        if (before.test) return {};
        if (canStayAtRampart()) return {id:'fortress'};
        if (stayReason() === 'Stargaze')
          return {id:['stargaze','stargaze2','stargaze3'][me().memory?.stargaze || 0]};
        if (after.keptWatch) {
          const below = before.p.some(p => p.x < from);
          const again = me().memory?.beacon;
          return {id:below ? (again ? 'beacon2' : 'beacon') : (again ? 'beaconAlone2' : 'beaconAlone')};
        }
        // Staying on an active watch path has its own line, even under Harmony.
        return outcome === 'Harmony' ? {id:'harmony'} : {};
      }
      const route = before.pending || routes().find(r => r.x === x);
      const fall = after.landingFall;
      // A companion helps on the final landing, even after an extra step.
      // Only a waiting jewel at the required Dark landing breaks a fall.
      const darkLanding = !!fall && x < 0 && isPath(x);
      const catcher = fall ? companionAtLanding(x) : null;
      const guideCatch = darkLanding && from - x === route?.steps && catcher == null && slot(x);
      // The bird reacts to impact regardless of who broke the fall. Use
      // the revealed card, not the masked one a room saw before the move.
      const sparrow = darkLanding && after.map[x] === Path.Ledge;
      // Keep the landmark or Path narration for arrivals outside ordinary Darkness.
      const id = arrival(after, owns, route, lost, darkLanding ? catcher : null, sparrow);
      return {id, catcher, sparrow, guideCatch};
    } finally {
      s = live;
    }
  }

  // Pick one line per viewer before scheduling any motion. The first match
  // wins, so a line timed for landing can replace a takeoff line entirely.
  function arrival(after, owns, route, donor, caughtBy, sparrow) {
    const {a, story, landingFall:fall} = after;
    const {x, memory} = after.p[a];
    const activeSeat = owns(a);
    const neighbor = s.p.some((p,i) => i !== a && p.x === x && owns(i));
    const beacon = route?.travel === pathName(Path.BeaconHill);
    const escaping = here() === -darkLimit();
    const met = !s.seen[x] && after.seen[x] && !isThreshold(x) && x && paths[after.map[x]]
      ? 'path' + after.map[x] : null;
    if (story?.four && !s.story?.four) return 'four';
    // The score change and discovery get the sky before a Sparrow's Rest
    // reaction. They do not suppress the physical arrival on the board.
    const side = excursionAt(x, after);
    const midpoint = side && !isThreshold(x) && s.p.every(p => excursionAt(p.x,s) !== side);
    if (sparrow) {
      if (midpoint) return 'midDark';
      if (met) return met;
    }
    // Give each participant one personal line. Bystanders can still
    // discover a place without being addressed as a rescuer.
    if (donor >= 0 && donor !== a && (activeSeat || owns(donor))) {
      if (s.phase === 'catch' && x === s.catchAt && after.slot[x] === Guide.Guardian)
        return activeSeat ? 'guardianGet' : 'guardianGive';
      if (s.phase === 'offer' && after.slot[x] === Guide.Martyr)
        return activeSeat ? 'martyrGet' : 'martyrGive';
    }
    if (caughtBy != null && (activeSeat || owns(caughtBy))) {
      // A helping hand after a safe landing is visual only. Do not credit
      // a second rescue or change the game history for this reaction.
      const count = (story?.catches ?? 0) + Number(after.caughtBy == null);
      return (activeSeat ? 'catchGet' : 'catchGive') + (count % 2 ? '' : '2');
    }
    if (!activeSeat && neighbor && x < 0) {
      if (beacon && s.p.some((p,i) => p.x === x && owns(i) && canWatch(i)))
        return escaping ? 'beaconReturn' : 'beaconArrival';
      if (fall) return 'company';
      if (x < here()) return 'together';
    }
    if (activeSeat && sparrow && !route?.fall && restCatches(x)) return 'sparrow';
    if (escaping) {
      // A Beacon rescue has its own two perspectives. Keep the shared
      // consecutive-escape moment for ordinary returns.
      if (activeSeat && beacon) return 'beaconEscape';
      if (story?.lastEscape === after.turn && story.escapes === 2) return 'escapePair';
      // One departure per visit, including Beacon trips, even across reloads.
      if (activeSeat) return 'escape' + Math.min(4, memory?.precipice || 1);
    }
    if (activeSeat && here() === lightLimit() && s.test) return 'descend';
    if (activeSeat && x === lightLimit()) return memory?.summit > 1 ? 'summit2' : 'summit';
    if (activeSeat && x === -darkLimit())
      return ['precipice','precipice2','precipice3','precipice4'][Math.min(4,memory?.precipice || 1)-1];
    if (activeSeat && x === 0 && me().memory?.excursion)
      return me().memory.excursion < 0 ? 'originDark' : 'originLight';
    // Score changes are shared. Only entering a previously empty middle
    // region counts, never backing away from a threshold or loading a save.
    if (midpoint) return side < 0 ? 'midDark' : 'midLight';
    if (!activeSeat) return met;
    if (beacon) return 'followBeacon';
    if (route?.travel === pathName(Path.TempleOfReturn)) return 'waystone';
    if (met) return met;
    if (route?.w && route.effects.length === 1) return 'wanderer';
    const {outcome, rule} = rollDecision();
    if (outcome === 'Harmony') return 'harmony';
    if (rule === pathName(Path.MercysWell)) return 'mercy';
    if (rule === pathName(Path.FaultLine)) return 'crossing';
    if (fall && protectedByFool() && (skyReaches(Sky.Undertow) || skyReaches(Sky.Duality) ||
        (at(s.origin) === Path.GlassRidge && !benevolenceCovers(Path.GlassRidge)))) return 'fool';
    if (x === 0) return 'origin';
    if (!fall) return null;
    // Once rescues, milestones and discovery have had their turn, the
    // cause of a longer fall takes priority over the ordinary result.
    if (route?.effects.includes(pathName(Path.GlassRidge))) return 'cloud';
    if (route?.effects.includes(skyname(Sky.Undertow))) return 'undertow';
    if (route?.fall && here() - route.steps < 0) return 'empty';
    if (sparrow) return 'sparrow';
    return fall === 'Hard Fall' ? 'hardFall' : 'fall';
  }
  globalThis.CelestialMoments = {lines, sequences, select};
})();
