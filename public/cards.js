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
// The optional final field on a card is its full collection wording.
// Gameplay uses the short effect, so other cards can be discovered in play.
const guides = [
  ['Seer', 'If the faces differ', 'Reroll both dice once. Keep the new roll.'],
  ['Alchemist', 'If the faces differ', 'You may flip the higher die to its opposite face.'],
  ['Weaver', 'If the faces differ', 'Reroll either die once.'],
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
    'When choosing a direction',
    'You may add 1 step in either direction.',
    'You may add 1 step in either direction. Stacks with Path and Celestial effects.',
  ],
  ['Architect', 'Once on your turn', 'Swap two revealed Paths on one side, even after moving.'],
];
// Keep the name, effect, timing and flavor together when a Path moves.
const paths = [
  [
    'The Beacon',
    'While a traveler keeps watch here, anyone deeper in Darkness may come here on a Light win. On a Light win here, you may stay.',
    'While occupied',
    'Perhaps this will light the way for others.',
    'A traveler unaffected by the Fool keeps the fire lit. From deeper in Darkness, you may come here on a Light win, even on an Abyss Roll. On a Light win here, you may stay.',
  ],
  [
    'Echoing Depths',
    'If the faces differ, you may reroll the Dark die once.',
    'After rolling',
    'You call into the darkness. Something answers.',
  ],
  [
    'Dawn’s Passage',
    'On a Light win, you may add 1 step toward Light.',
    'Light win',
    'You see the first light of dawn.',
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
    'If your last required step lands here during a fall, this Path catches you even without a Guide.',
    'On landing',
    'There’s just enough room to catch your breath.',
  ],
  [
    'The Weeping Willow',
    'While Lost, ignore the +1 to Dark and add +1 to Light.',
    'While Lost',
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
    'While a traveler watches here, anyone revealing a Celestial looks at two and awakens one. On a Light win here, you may stay.',
    'While occupied',
    'You wonder if someone, somewhere, is looking back.',
    'While a traveler unaffected by the Fool is here, anyone revealing a Celestial looks at two and awakens one. Reveal the last card normally. On a Light win here, you may stay to watch the stars.',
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
    'There’s barely enough room for one.',
  ],
  [
    'The Lost Woods',
    'While alone here, roll as though you were Lost.',
    'While alone',
    'You’re certain you’ve passed this tree before.',
  ],
  [
    'The Oathstone',
    'Neither die can be rerolled or flipped.',
    'During the roll',
    'You wonder if you chose your words carefully enough.',
    'Neither die can be rerolled or flipped, even by Celestials.',
  ],
  [
    'Twilight Terrace',
    'Ignore all Light Celestials this turn.',
    'Throughout turn',
    'You wait for morning… It never comes.',
  ],
  [
    'Abandoned Monastery',
    'You cannot invoke Guides here.',
    'While here',
    'You call into the light. Nothing answers.',
    'You cannot invoke Guides here, even through Transcendence.',
  ],
];
const summitLines = ['After an arduous climb,', 'you find silence.', 'Only one more step…'];
const landmarkFlavor = {
  origin: 'You take a deep breath. It’s time.',
  precipice: 'Those who stare into the abyss rarely find their way back.',
  summit: summitLines.join(' '),
};
const pathName = (k) => paths[k][0];
const skies = [
  ['Radiance', 'On a Light win, you may quiet Radiance to take one extra step toward Light.'],
  [
    'Harmony',
    'On Balance, you may stay or move one step either way. At a threshold, step toward Light.',
    'On Balance, you may stay or move one step in either direction. At a threshold, take one step toward Light. Neither die wins.',
  ],
  ['Benevolence', 'When a Light Path hinders you, you may quiet Benevolence to ignore it for this turn.'],
  ['Providence', 'You may quiet Providence to reroll the Light die, even on matching faces.'],
  ['Undertow', 'Add 1 required step to a Fall or Hard Fall.'],
  ['Eclipse', 'Dark Path effects are dormant.', 'Dark Path effects are dormant. Waiting Guides still catch you.'],
  ['Isolation', 'Travelers cannot share Guides.', 'Players cannot give or request Guides or offer the Martyr.'],
  ['Oppression', 'If your initial Light die shows 6, you must reroll it once.'],
  ['Duality', 'On a Light win, you may take one extra step toward Light. On a Fall or Hard Fall, you must fall one extra step.'],
  ['Reversal', 'The lower total wins.', 'The lower total wins. Pairs and Balance resolve as usual.'],
  [
    'Transcendence',
    'The Guide watching your location accompanies you without counting toward your Guide total.',
    'The Guide watching your location accompanies you, even at a threshold. They do not count toward your Guide total.',
  ],
  ['Communion', 'Instead of awakening a Celestial, you may quiet another active Celestial.'],
];
// The sky and individual readings share these lines. Keep the rules in the collection.
const skyFlavor = {
  [Sky.Eclipse]: 'Even the shadows disappear.',
  [Sky.Isolation]: 'You hear only your own footsteps.',
  [Sky.Oppression]: 'You feel your steps getting heavier.',
  [Sky.Undertow]: 'You feel the pull before you hear the water.',
  [Sky.Communion]: 'You can hear the stars whisper.',
  [Sky.Duality]: 'You reach for the light. Your shadow reaches too.',
  [Sky.Harmony]: 'Two voices find the same note.',
  [Sky.Reversal]: 'The faintest star outshines them all.',
  [Sky.Benevolence]: 'The thorns draw back as you pass.',
  [Sky.Providence]: 'There’s still an ember in the ashes.',
  [Sky.Radiance]: 'Light begins to illuminate your path.',
  [Sky.Transcendence]: 'You hear footsteps beside you. No one has moved.',
};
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
