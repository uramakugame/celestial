// Persisted IDs. Keep each card in its existing slot when editing names or copy.
const Guide = Object.freeze({
  Seer: 0,
  Alchemist: 1,
  Weaver: 2,
  Guardian: 3,
  Shepherd: 4,
  Martyr: 5,
  Fool: 6,
  Wanderer: 7,
  Architect: 8,
});
const Path = Object.freeze({
  BeaconHill: 0,
  EchoCave: 1,
  SunrisePass: 2,
  MercysWell: 3,
  HallowedGrove: 4,
  Rampart: 5,
  Ledge: 6,
  WeepingWillow: 7,
  TempleOfReturn: 8,
  Observatory: 9,
  GlassRidge: 10,
  FaultLine: 11,
  HiddenValley: 12,
  ShrineOfVows: 13,
  SunlessCourt: 14,
  TempleOfSilence: 15,
});
const Sky = Object.freeze({
  Radiance: 0,
  Harmony: 1,
  Benevolence: 2,
  Providence: 3,
  Undertow: 4,
  Eclipse: 5,
  Isolation: 6,
  Oppression: 7,
  Duality: 8,
  Reversal: 9,
  Transcendence: 10,
  Communion: 11,
});
const guides = [
  ['Seer', 'After rolling', 'Reroll both dice once. Keep the new pair.'],
  ['Alchemist', 'After rolling', 'You may flip the higher die to its opposite face.'],
  ['Weaver', 'After rolling', 'Reroll either die once.'],
  [
    'Guardian',
    'During another player’s fall',
    'Place the Guardian on the first empty Dark landing to catch another player.',
  ],
  [
    'Shepherd',
    'On your turn',
    'Once per turn, send another Guide or ask any traveler for one. They choose what to give.',
  ],
  ['Martyr', 'On another turn', 'Take the place of another player’s offering on the Light Path.'],
  ['Fool', 'Passive', 'Ignore all Path and Celestial effects, even those that benefit you.'],
  [
    'Wanderer',
    'On a Light win',
    'You may add 1 step in either direction. Stacks with Path and Celestial effects.',
  ],
  ['Architect', 'Once on your turn', 'Swap two revealed Paths on one side, even after moving.'],
];
// Keep the name, effect, timing and flavor together when a Path moves.
const paths = [
  [
    'The Watchfire',
    'A traveler unaffected by the Fool keeps the fire lit. From deeper in Darkness, you may come here on a Light win, even on an Abyss Roll. On a Light win here, you may stay.',
    'While occupied',
    'Perhaps this will light the way for others.',
  ],
  [
    'Echoing Depths',
    'You may reroll the Dark die once.',
    'After rolling',
    'You call into the darkness. Something answers.',
  ],
  [
    'Dawn’s Passage',
    'On a Light win, you may add 1 step toward Light.',
    'Light win',
    'Perhaps you have the strength for one more step.',
  ],
  [
    'Mercy’s Well',
    'Equal totals from different faces count as a Light win.',
    'Balance',
    'You lean over the edge. The water rises to meet you.',
  ],
  [
    'Hallowed Grove',
    'Ignore all Dark Celestials this turn.',
    'Throughout turn',
    'You haven’t felt this safe in a long time.',
  ],
  [
    'The Old Fortress',
    'On a Dark win with a 6, you may stay here.',
    'Dark win',
    'These walls have weathered far worse.',
  ],
  [
    'Sparrow’s Rest',
    'After the required steps of a fall, you may stop on an empty Dark space.',
    'Dark win',
    'There’s just enough room to catch your breath.',
  ],
  [
    'The Weeping Willow',
    'If Lost, ignore the +1 to Dark. If Guided, add 1 to Light. Attuned travelers keep their usual bonus.',
    'While Lost or Guided',
    'For a little while, you let it weep for you.',
  ],
  [
    'The Waystone',
    'Once this Path is revealed and a Guide watches it, you may travel straight here from Origin or Light on a Light win.',
    'Light win',
    'Every journey needs a checkpoint.',
  ],
  [
    'Stargazer’s Point',
    'While a traveler unaffected by the Fool is here, anyone revealing a Celestial looks at two and awakens one. Reveal the last card normally.',
    'While occupied',
    'You wonder if someone, somewhere, is looking back.',
  ],
  [
    'Cloud’s Edge',
    'Add 1 required step to a Fall or Hard Fall.',
    'Dark win',
    'You dislodge a pebble. You never hear it land.',
  ],
  [
    'Narrow Crossing',
    'Equal totals from different faces count as a Dark win.',
    'Balance',
    'You find your balance. Then the bridge sways.',
  ],
  [
    'Veiled Valley',
    'You cannot receive Guides here. You may swap with the watching Guide.',
    'While here',
    'The mist has already closed behind you.',
  ],
  [
    'The Oathstone',
    'Neither die can be rerolled or flipped, even by Celestials.',
    'During the roll',
    'You wonder if you chose your words carefully enough.',
  ],
  [
    'Twilight Terrace',
    'Ignore all Light Celestials this turn.',
    'Throughout turn',
    'You wait for morning. It never comes.',
  ],
  [
    'Abandoned Monastery',
    'You cannot invoke Guides here, even through Transcendence.',
    'While here',
    'You call into the light. Nothing answers.',
  ],
];
const landmarkFlavor = {
  origin: 'You take a deep breath. It’s time.',
  precipice: 'The abyss beckons…',
  summit: 'After an arduous climb, you find silence…',
};
const pathName = (k) => paths[k][0];
const skies = [
  ['Radiance', 'On a Light win, you may add 1 step toward Light.'],
  ['Harmony', 'Equal totals from different die faces count as a Light win.'],
  ['Benevolence', 'Light Path effects are dormant except at Stargazer’s Point and the Waystone.'],
  ['Providence', 'You may reroll a Light 1 once.'],
  ['Undertow', 'Add 1 required step to a Fall or Hard Fall.'],
  ['Eclipse', 'Dark Path effects are dormant. Waiting Guides still catch you.'],
  ['Isolation', 'Players cannot give or request Guides or offer the Martyr.'],
  ['Oppression', 'If your initial Light die shows 6, you must reroll it once.'],
  ['Duality', 'Rerolls and flips affect both dice. The Alchemist can flip doubles.'],
  ['Reversal', 'The lower total wins. Pairs and Balance resolve as usual.'],
  [
    'Transcendence',
    'The Guide watching your location accompanies you, even at a threshold. They do not count toward your Guide total.',
  ],
  ['Communion', 'Instead of revealing a Celestial, you may turn one revealed Celestial face down.'],
];
// Alignment is independent of the IDs stored in the spread and saved journeys.
const alignments = {
  Light: [Sky.Radiance, Sky.Transcendence, Sky.Benevolence, Sky.Providence],
  Dark: [Sky.Undertow, Sky.Eclipse, Sky.Isolation, Sky.Oppression],
  Neutral: [Sky.Duality, Sky.Reversal, Sky.Harmony, Sky.Communion],
};
const skyAlignment = Object.entries(alignments).reduce((byId, [name, ids]) => {
  for (const id of ids) byId[id] = name;
  return byId;
}, []);
const alignment = (k) => skyAlignment[k] ?? 'Clear';
