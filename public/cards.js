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
  ['Fool', 'Passive', 'Ignore all Path and Celestial effects, even those that help you.'],
  [
    'Wanderer',
    'On a Light win',
    'You may add 1 step in either direction. Stacks with Path and Celestial effects.',
  ],
  ['Architect', 'Once on your turn', 'Swap two revealed Paths on one side, even after moving.'],
];
const paths = [
  ['Beacon Hill', 'Once per turn, call a willing traveler here from deeper in Darkness, including the Precipice.', 'While here'],
  ['Echo Cave', 'You may reroll the Dark die once.', 'After rolling'],
  ['Sunrise Pass', 'On a Light win, you may add 1 step toward Light.', 'Light win'],
  ['Mercy’s Well', 'Equal totals from different faces count as a Light win.', 'Balance'],
  ['Hallowed Grove', 'Ignore all Dark Celestials this turn.', 'Throughout turn'],
  ['The Rampart', 'On a Dark win with a 6, you may stay here.', 'Dark win'],
  ['The Ledge', 'After the required steps of a fall, you may stop on an empty Dark space.', 'Dark win'],
  ['The Weeping Willow', 'Add 1 to Light when the dice show different faces.', 'After rolling'],
  ['Temple of Return', 'From Origin or Light, you may travel straight here on a Light win once this Temple is revealed and watched.', 'Light win'],
  ['The Observatory', 'While occupied, anyone revealing a Celestial looks at two face-down cards and awakens one. If only one remains, reveal it.', 'While occupied'],
  ['Glass Ridge', 'Add 1 required step to a Fall or Hard Fall.', 'Dark win'],
  ['The Fault Line', 'Equal totals from different faces count as a Dark win.', 'Balance'],
  [
    'The Hidden Valley',
    'You cannot receive Guides here. You may swap with the watching Guide.',
    'While here',
  ],
  [
    'Shrine of Vows',
    'Neither die can be rerolled or flipped, even by Celestials.',
    'During the roll',
  ],
  ['Sunless Court', 'Ignore all Light Celestials this turn.', 'Throughout turn'],
  ['Temple of Silence', 'You cannot invoke Guides here, even through Transcendence.', 'While here'],
];
const pathName = (k) => paths[k][0];
const skies = [
  ['Radiance', 'On a Light win, you may add 1 step toward Light.'],
  ['Harmony', 'Equal totals from different die faces count as a Light win.'],
  ['Benevolence', 'Light Path effects are dormant except at the Observatory and the Temple of Return.'],
  ['Providence', 'You may reroll a Light 1 once.'],
  ['Undertow', 'Add 1 required step to a Fall or Hard Fall.'],
  ['Eclipse', 'Dark Path effects are dormant. Waiting Guides still catch you.'],
  ['Isolation', 'Players cannot give or request Guides or offer the Martyr.'],
  ['Oppression', 'If your initial Light die shows 6, you must reroll it once.'],
  ['Duality', 'Rerolls and flips affect both dice. The Alchemist can flip doubles.'],
  ['Reversal', 'The lower total wins. Pairs and Balance resolve as usual.'],
  [
    'Transcendence',
    'Use the Guide watching your location, even at a threshold. Lost players remain Lost.',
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
