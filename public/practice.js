// Group the situations by what the player wants to try. The numbers are the
// original preset IDs, also used by preview links and saved test positions.
function practiceTopics(preview = false) {
  const tours = typeof previewScenery === 'function';
  return [
    ['Stars & companionship', [
      [63, 'The Lost Woods · alone'],
      [64, 'The Lost Woods · together'],
      [65, 'Providence · double ones'],
      [66, 'Benevolence · Cloud’s Edge'],
      [67, 'Radiance · one more step'],
      [68, 'Communion · quiet another star'],
      [69, 'Duality · optional Light step'],
      [70, 'Duality · required Dark step'],
      [15, 'The Weeping Willow · Lost'],
    ]],
    ['Movement', [
      [19, 'Meet on Light I'],
      [35, 'Light 6 · extra step'],
      [10, 'Stack up to four steps'],
      [43, 'Natural 6 · five steps toward Light'],
      [2, 'Wanderer · gap'],
      [36, 'Return across a gap'],
      [33, 'The Waystone · shortcut'],
      ...(tours ? [["previewAllPaths('trail')", 'Retrace · long routes']] : []),
    ]],
    ['Guides & sharing', [
      [62, 'Give a Guide · two to choose from'],
      [8, 'Leave a Guide'],
      [9, 'Full hand · swap'],
      [5, 'Architect · swap'],
      [3, 'Martyr · rescue'],
      [38, pathName(Path.HiddenValley) + ' · Martyr'],
      [22, 'Shepherd · send once'],
      [61, 'Shepherd · send either Guide'],
      [40, 'Shepherd · request'],
      [46, 'The Old Fortress · Shepherd'],
    ]],
    ['Falls & rescues', [
      [1, 'Fall · two platforms'],
      [47, 'Hard Fall · three platforms'],
      [58, 'Fall · caught by a traveler'],
      [24, 'Seer · catch a fall'],
      [4, 'Guardian · rescue'],
      [31, 'Guardian · Hard Fall'],
      [28, 'Origin · Undertow'],
      [20, 'Undertow · longer fall'],
      [11, pathName(Path.GlassRidge) + ' + Undertow'],
      [54, 'Hard Fall + Undertow'],
      [59, 'Hard Fall · Undertow + Cloud’s Edge'],
    ]],
    ['Balance & Harmony', [
      [6, 'Guided tie'],
      [7, 'Lost tie'],
      [60, 'Balance · without Harmony'],
      [30, 'Harmony + Communion · Balance'],
      [41, 'Narrow Crossing + Harmony'],
      [29, 'Transcendence · Mercy’s Well'],
    ]],
    ['Dice & Celestials', [
      [12, 'Light and Dark rerolls'],
      [44, 'Echoing Depths · die choices'],
      [34, 'The Oathstone · fixed dice'],
      [13, 'Oppression · Light 6'],
      [25, 'Providence · reroll any Light face'],
      [27, 'Double sixes · Guides cannot reroll'],
      [26, 'Oppression · matching sixes'],
      [23, 'Fool + Reversal'],
      [16, 'Stacked skies'],
      [71, 'Quiet the Skies · all twelve stars'],
    ]],
    ['Beacon & Stargazer', [
      [57, 'The Beacon · light and extinguish'],
      [45, 'The Beacon · six actions'],
      ...(preview ? [["practicePreview('#clear-sky')()", 'The Beacon · quiet the skies']] : []),
      [32, 'The Beacon · Shepherd rescue'],
      [51, 'Follow the Beacon · Abyss Roll'],
      [17, pathName(Path.Observatory) + ' · choose a star'],
      [39, 'Stargazer’s Point · Communion'],
      [52, 'Stargazer’s Point · passing through'],
      [53, 'Stargazer’s Point · the Fool'],
    ]],
    ['Path effects', [
      [55, 'The Weeping Willow + Reversal'],
      [18, pathName(Path.Rampart) + ' + Reversal'],
      [14, pathName(Path.SunlessCourt) + ' · blocked sky'],
      [37, 'Abandoned Monastery + Transcendence'],
      ...(tours ? [
        ["previewAllPaths('sparrow')", 'Sparrow’s Rest · fall onto it'],
        ["previewAllPaths('sparrow-from')", 'Sparrow’s Rest · fall from it'],
        ["previewAllPaths('sparrow-fool')", 'Sparrow’s Rest · leave the Fool behind'],
      ] : []),
    ]],
    ['Thresholds & endings', [
      [0, 'Light IV · final climb'],
      [21, 'Summit · Transcendence'],
      [42, 'Summit and Precipice · both thresholds'],
      [50, 'Departure · final roll'],
      [49, 'Awakening · final roll'],
      [48, 'Transcendence · final roll'],
      [56, 'The Abyss · final roll'],
    ]],
    ['Board & animations', [
      ['previewAllPaths()', 'Transcendence · all paths'],
      ...(preview ? [["practicePreview('#reunion')()", 'A disconnected traveler · rejoin']] : []),
      ...(tours ? [
        ['previewScenery()', 'Eight new Paths'],
        ["previewScenery('motion')", 'Path animations'],
        ["previewScenery('revisions')", 'Platform designs'],
        ["previewScenery('thresholds')", 'Summit & Precipice · scenery'],
      ] : []),
      ...(typeof previewPaths === 'function' ? [
        ['previewPaths()', 'Four paths around Origin'],
        ['previewPaths(Path.WeepingWillow)', 'Discover the Weeping Willow'],
        ['previewPaths(Path.MercysWell)', 'Discover Mercy’s Well'],
        ['previewPaths(Path.SunlessCourt)', 'Discover Twilight Terrace'],
        ['previewPaths(Path.TempleOfSilence)', 'Discover Abandoned Monastery'],
      ] : []),
    ]],
  ];
}

// The preview is read-only with respect to the saved journey. Room recovery
// and pending invitations take priority over these links at startup.
function practicePreview(hash) {
  return {
    '#practice': lab,
    '#woods': () => preset(63),
    '#together': () => preset(64),
    '#providence': () => preset(65),
    '#rerolls': () => preset(25),
    '#oppression': () => preset(26),
    '#matching': () => preset(27),
    '#benevolence': () => preset(66),
    '#radiance': () => preset(67),
    '#communion': () => preset(68),
    '#duality-light': () => preset(69),
    '#duality-dark': () => preset(70),
    '#quiet-skies': () => preset(71),
    '#lost-willow': () => preset(15),
    '#summit': () => preset(0),
    '#swap': () => preset(0),
    '#architect': () => { preset(5); chooseArchitectPaths(); },
    '#leave': () => preset(8),
    '#give': () => preset(62),
    '#shepherd': () => preset(61),
    '#shepherd-ask': () => preset(40),
    '#beacon': () => preset(45),
    '#clear-sky': () => { preset(45); keep([1, 1]); render(); },
    '#offer': () => preset(3),
    '#precipice': () => preset(24),
    '#landmarks': () => preset(42),
    '#paths': () => previewPaths(),
    '#transcendence': () => previewAllPaths(),
    '#scenery': () => previewScenery(),
    '#motion': () => previewScenery('motion'),
    '#revisions': () => previewScenery('revisions'),
    '#thresholds': () => previewScenery('thresholds'),
    '#oathstone': () => previewScenery('revisions',4),
    '#moments': () => previewMoments(),
    '#traveler-catch': () => preset(58),
    '#sparrow': () => previewAllPaths('sparrow'),
    '#sparrow-fool': () => previewAllPaths('sparrow-fool'),
    '#sparrow-from': () => previewAllPaths('sparrow-from'),
    '#steady': () => previewAllPaths('sparrow-from'),
    '#trail': () => previewAllPaths('trail'),
    '#leap': () => preset(43),
    '#hard-fall': () => preset(59),
    '#departure-ending': () => preset(50),
    '#awakening-ending': () => preset(49),
    '#transcendence-ending': () => preset(48),
    '#willow': () => previewPaths(Path.WeepingWillow),
    '#balance': () => preset(60),
    '#harmony': () => preset(30),
    '#well': () => previewPaths(Path.MercysWell),
    '#reunion': () => { preset(45); window.JourneyPause.preview(s.p[2] ? 2 : 1); },
    '#terrace': () => previewPaths(Path.SunlessCourt),
    '#monastery': () => previewPaths(Path.TempleOfSilence),
  }[hash];
}

let practiceTopic = 0;
function filterPractice(changeTopic = false) {
  const picker = $('practiceTopic'), search = $('practiceSearch');
  if (changeTopic) {
    practiceTopic = +picker.value;
    search.value = '';
  }
  const normalize = value => value.toLowerCase().replace(/[’']/g, '');
  const words = normalize(search.value.trim()).split(/\s+/);
  const searching = !!words[0];
  picker.value = searching ? '-1' : String(practiceTopic);
  let count = 0;
  $('practiceList').querySelectorAll('section').forEach((section, index) => {
    const heading = section.querySelector('h3');
    const show = searching || practiceTopic === -1 || practiceTopic === index;
    heading.hidden = !searching && practiceTopic !== -1;
    let matches = 0;
    for (const button of section.querySelectorAll('button')) {
      const name = normalize(heading.textContent + ' ' + button.textContent);
      button.hidden = !show || !words.every(word => name.includes(word));
      if (!button.hidden) matches++;
    }
    section.hidden = !matches;
    count += matches;
  });
  $('practiceEmpty').hidden = count !== 0;
}

function lab() {
  const r = arr(6, (i) => [i + 1, i + 1]),
    before = s.phase === 'before',
    after = s.phase === 'after',
    canPreview = journeyPreview || (typeof localPlayEnabled !== 'undefined' && localPlayEnabled),
    topics = practiceTopics(journeyPreview),
    all = practiceTopic === -1;
  pop(
    'Practice',
    '<div class="practiceMenu"><div class="practiceIntro"><span class="muted">' +
      (journeyPreview ? 'Reloading resets this preview.' : 'Practice saves separately in this tab.') +
      '</span>' +
      (canPreview && window.CelestialShowcase ? '<button onclick="CelestialShowcase.open()">UI Showcase</button>' : '') +
      (canPreview && typeof previewMoments === 'function' ? '<button onclick="previewMoments()">Journey moments</button>' : '') +
      '</div><details><summary>Set dice' + (before ? ' & stage cards' : '') + '</summary>' +
      (before || after
        ? '<div class="practiceDice"><label>Light ' + select('ld', r, 5) +
          '</label><label>Dark ' + select('dd', r, 2) +
          '</label><button onclick="forceRoll()">' + (after ? 'Replace dice' : 'Roll this pair') +
          '</button></div>'
        : '<p class="muted">Set dice before a roll or before accepting it.</p>') +
      (before
        ? '<div class="practiceStage"><label>Celestial ' +
          select('event', [[-1, 'Quiet Skies'], ...skies.map(([n], i) => [i, n])], s.sky) +
          '</label><button onclick="setSky()">Add / clear sky</button><label>Guide ' +
          select('guide', guides.map(([n], i) => [i, n]), 1) +
          '</label><button onclick="placeGuide()">Swap into first slot</button></div>' +
          '<p class="muted">The chosen Guide trades places with your first companion. Requires a companion.</p>'
        : '') +
      '</details><div class="practiceFilters">' +
      '<select id="practiceTopic" aria-label="Practice topic" onchange="filterPractice(true)">' +
      '<option value="-1"' + (all ? ' selected' : '') + '>All situations</option>' +
      join(topics.map(([name], i) => '<option value="' + i + '"' + (i === practiceTopic ? ' selected' : '') +
        '>' + esc(name) + '</option>')) +
      '</select><input type="search" id="practiceSearch" placeholder="Search all situations" aria-label="Search all situations" oninput="filterPractice()"></div>' +
      '<div id="practiceList">' + join(topics.map(([name, items], index) =>
        '<section' + (all || practiceTopic === index ? '' : ' hidden') + '><h3' + (all ? '' : ' hidden') + '>' +
        esc(name) + '</h3><div class="practiceGrid">' +
        join(items.map(([id, label]) => '<button onclick="' + (typeof id === 'number' ? 'preset(' + id + ')' : id) +
          '">' + esc(label) + '</button>')) + '</div></section>')) +
      '<p id="practiceEmpty" class="muted" role="status" hidden>No situations found. Try a path, Guide or Celestial.</p>' +
      '</div></div>',
  );
}
function forceRoll() {
  let d = [+$('ld').value, +$('dd').value];
  practiceAction(() => {
    log('Playtest · selected dice ' + d.join(' / '));
    roll(d);
  }, BOTH_DICE);
}
function overrideSky(k) {
  resetSpread(k);
}
function setSky() {
  let k = +$('event').value;
  practiceAction(() => {
    if (k < 0) resetSpread();
    else if (!s.revealed.includes(k)) {
      s.revealed.push(k);
      s.sky = k;
    }
    log('Playtest · ' + skyname(k));
  });
}
function placeGuide() {
  const k = +$('guide').value;
  if (!hand().length) {
    pop('No companion', '<p>You need a Guide to exchange. Try the Guided tie preset first.</p>');
    return;
  }
  practiceAction(() => {
    const first = hand()[0];
    for (let p of s.p) if (p.h.includes(k)) p.h[p.h.indexOf(k)] = first;
    for (const x of boardNums()) if (s.slot[x] === k) s.slot[x] = first;
    hand()[0] = k;
    log('Playtest · ' + gname(k) + ' accompanies ' + who() + '.');
  });
}
function previewAllPaths(study = 'all') {
  const fallingIn = study === 'sparrow' || study === 'sparrow-fool', fallingOut = study === 'sparrow-from';
  const movement = study === 'trail' || fallingIn || fallingOut;
  practiceAction(() => {
    practice.pathStudy=movement?null:study;
    fresh(defaults(4).map((name,i) => s.p[i]?.name ?? name), '9/9');
    // Keep a stable layout for visual comparisons. All nine Guides have
    // made their way into the Light, leaving the Dark paths unguarded.
    const dark = [Path.WeepingWillow, Path.MercysWell, Path.Ledge, Path.BeaconHill,
      Path.EchoCave, Path.Rampart, Path.HallowedGrove, Path.SunrisePass];
    const light = [Path.SunlessCourt, Path.TempleOfSilence, Path.FaultLine, Path.GlassRidge,
      Path.Observatory, Path.ShrineOfVows, Path.HiddenValley, Path.TempleOfReturn];
    dark.forEach((kind,i) => { s.map[-1-i]=kind; s.map[1+i]=light[i]; });
    for (const n of boardNums()) {
      s.seen[n]=true;
      if (n<0) {
        s.known[n]=true;
        s.slot[-n]=s.slot[n];
        delete s.slot[n];
      }
    }
    if(study==='revisions'){
      s.p[1].x=5;  // Illuminate the star chart and the Beacon in the tour.
      s.p[2].x=-4;
    }
    // The same Hard Fall stops at Sparrow’s Rest on III, or starts there and falls through V.
    if(fallingIn || fallingOut) me().x=fallingIn?-1:-3;
    if(study==='sparrow-fool'){
      // Leave the Fool watching the Willow, with an empty nest two steps away.
      const source=boardNums().find(n=>s.slot[n]===Guide.Fool);
      s.slot[source]=s.slot[lightLimit()];
      delete s.slot[lightLimit()];
      s.slot[-1]=Guide.Fool;
      resetSpread(Sky.Transcendence);
      s.revealed.push(Sky.Reversal);
      s.sky=Sky.Reversal;
    }
    if (study === 'all') {
      s.revealed = s.spread.slice();
      s.sky = s.revealed.at(-1);
      s.stats.draws = s.revealed.length;
    }
    begin();
    if(study==='trail')roll([5,2]);
    if(fallingIn || fallingOut)roll([2,6]);
  });
  const world=window.CelestialWorld;
  if (world?.isSkyward() && !movement) world.showAllPaths();
}
// A local art tour. Change only the camera on the fully revealed practice board.
function previewScenery(tour='scenery', index=0) {
  if (!window.CelestialWorld.isSkyward()) window.CelestialWorld.setView(true);
  previewAllPaths(tour);
  const stops=tour==='thresholds'?['summit','precipice']:tour==='motion'?[
    Path.HiddenValley,Path.ShrineOfVows,Path.Ledge,Path.HallowedGrove,Path.Rampart,
    Path.GlassRidge,Path.FaultLine,Path.EchoCave,Path.SunrisePass,Path.TempleOfReturn,
  ]:tour==='revisions'?[
    Path.Observatory,Path.BeaconHill,Path.Ledge,Path.FaultLine,Path.ShrineOfVows,
    Path.HiddenValley,Path.TempleOfReturn,'summit','precipice',
  ]:[Path.SunrisePass,Path.HallowedGrove,Path.Rampart,Path.EchoCave,
    Path.Ledge,Path.GlassRidge,Path.HiddenValley,Path.TempleOfReturn];
  const visit=delta=>{
    index=(index+delta+stops.length)%stops.length;
    const stop=stops[index];
    const n=stop==='summit'?lightLimit():stop==='precipice'?-darkLimit():
      boardNums().find(n=>isPath(n) && at(n)===stop);
    $('tourCount').textContent=(index+1)+' / '+stops.length;
    window.CelestialWorld.studyPath(n);
  };
  $('sceneryTour').hidden=false;
  $('prevScenery').onclick=()=>visit(-1);
  $('nextScenery').onclick=()=>visit(1);
  visit(0);
}
function practiceFinalRoll(journey, positions) {
  const names = arr(journey === '9/9' ? 4 : s.p.length, j => s.p[j]?.name ?? 'Traveler ' + (j + 1));
  fresh(names, journey);
  // Keep the shuffled Paths. Only Departure leaves any Guides in Darkness.
  const watchers = [...Object.values(s.slot), ...s.p.flatMap(p => p.h)];
  s.slot = {};
  for (let n = 1; n <= lightLimit(); n++) s.slot[n] = watchers.shift();
  for (let n = -1; watchers.length; n--) s.slot[n] = watchers.shift();
  for (const n of boardNums()) {
    s.seen[n] = true;
    if (n < 0) s.known[n] = true;
  }
  s.p.forEach((p, j) => {
    p.x = positions[j];
    p.h = [];
  });
  s.turn = 1 + (lightLimit() === 5 ? 11 : 21) * s.p.length;
  s.revealed = [Sky.Radiance, Sky.Undertow, Sky.Communion, Sky.Eclipse, Sky.Providence];
  s.sky = s.revealed.at(-1);
  s.stats.draws = s.revealed.length;
  begin();
  roll([5, 2]);
}
// A first step from Origin clears the mist through the usual landing rules.
// Without a target all four Paths are visible for inspection at rest.
function previewPaths(hidden = null) {
  practiceAction(() => {
    practice.pathStudy=hidden==null?'four':'landing';
    fresh(s.p.map(p => p.name));
    const dark = [Path.WeepingWillow, Path.MercysWell];
    const light = [Path.SunlessCourt, Path.TempleOfSilence];
    for (const pair of [dark, light]) if (pair[1] === hidden) pair.reverse();
    Object.assign(s.map, {
      '-4': Path.BeaconHill, '-3': Path.Ledge, '-2': dark[1], '-1': dark[0],
      1: light[0], 2: light[1], 3: Path.FaultLine, 4: Path.GlassRidge,
    });
    for (const player of s.p) player.h = [];
    me().h = [Guide.Guardian];
    s.p[1].h = [Guide.Shepherd];
    s.slot = {
      '-5': Guide.Wanderer, '-4': Guide.Martyr, '-3': Guide.Fool,
      '-2': Guide.Weaver, '-1': Guide.Seer, 2: Guide.Architect,
    };
    if (hidden === light[0]) s.p[1].h.push(Guide.Alchemist);
    else s.slot[1] = Guide.Alchemist;
    for (const n of [-2, -1, 1, 2]) {
      if (at(n) === hidden) continue;
      s.seen[n] = true;
      if (n < 0) s.known[n] = true;
    }
    begin();
    if (hidden !== null) roll(hidden === dark[0] ? [2, 5] : [5, 2]);
  });
}
// Sender and recipient at the instant of the handoff. A Shepherd request
// reverses their seats, but uses the same four starting hands as a gift.
const guideHandoffs = ['Attuned','Guided'].flatMap(sender =>
  ['Lost','Guided'].map(recipient => ({
    id:sender.toLowerCase()+recipient, sender, recipient,
    giving:sender === 'Attuned' ? 2 : 1, receiving:recipient === 'Lost' ? 0 : 1,
  })));

function preset(i, hands = guideHandoffs[0]) {
  practiceAction(() => {
    delete practice?.pathStudy;
    if (i === 48) return practiceFinalRoll('9/9', [9, 0, 5, -3]);
    if (i === 49) return practiceFinalRoll('5/9', [9, 3, -2, 6]);
    if (i === 50) return practiceFinalRoll('5/5', [5, -1, 3, 0]);
    const count = i === 58 || i === 62 ? 4 : s.p.length;
    fresh(arr(count, j => s.p[j]?.name ?? 'Traveler ' + (j + 1)));
    s.log = [];
    overrideSky(-1);
    s.stats.draws = 0;
    s.p.forEach((p) => (p.h = []));
    s.slot = {};
    s.map = { 1: 8, 2: 9, 3: 11, 4: 10, '-1': 1, '-2': 2, '-3': 6, '-4': 0 };
    let giveTo = (j, ...ks) => (s.p[j].h = ks);
    if (i === 71) {
      s.revealed = s.spread.slice();
      s.sky = s.revealed.at(-1);
      giveTo(0, Guide.Seer);
      s.slot[1] = Guide.Wanderer;
    }
    if (i === 63 || i === 64) {
      me().x = 1;
      s.p[1].x = i === 64 ? 1 : 0;
      s.map[1] = Path.HiddenValley;
      s.slot[1] = Guide.Guardian;
      giveTo(0, Guide.Seer, Guide.Architect);
      giveTo(1, Guide.Shepherd);
    }
    if (i === 69 || i === 70) {
      giveTo(0, Guide.Weaver);
      giveTo(1, Guide.Shepherd);
      Object.assign(s.slot, { 1: Guide.Guardian, 2: Guide.Architect });
      overrideSky(Sky.Duality);
    }
    if (i === 65 || i === 68) {
      giveTo(0, Guide.Guardian, Guide.Martyr);
      giveTo(1, Guide.Shepherd, Guide.Architect);
      s.revealed = [Sky.Communion, Sky.Radiance, Sky.Providence];
      s.sky = Sky.Providence;
    }
    if (i === 66) {
      me().x = 1;
      [s.map[1], s.map[4]] = [s.map[4], s.map[1]];
      s.slot[1] = Guide.Architect;
      giveTo(0, Guide.Martyr);
      overrideSky(Sky.Benevolence);
    }
    if (i === 67) {
      giveTo(0, Guide.Guardian);
      Object.assign(s.slot, { 1: Guide.Weaver, 2: Guide.Seer });
      overrideSky(Sky.Radiance);
    }
    if (i === 0) {
      me().x = 4;
      giveTo(0, 1, 6);
      Object.assign(s.slot, { 1: 3, 2: 7, 3: 8, 4: 0 });
    }
    if (i === 1 || i === 47) {
      giveTo(0, 4);
      giveTo(1, 2);
      Object.assign(s.slot, { 1: 6, 2: 7, 3: 3, 4: 5, [i === 1 ? -2 : -3]: Guide.Alchemist });
      if (s.p.length > 2) giveTo(2, 0);
      else s.p[1].h.push(0);
      if (s.p.length === 2) s.p[0].h.push(8);
      else s.p[2].h.push(8);
    }
    if (i === 2) {
      me().x = 2;
      giveTo(0, 7, 3);
      Object.assign(s.slot, { 1: 2, 2: 6 });
      s.map[2] = 10;
      s.map[4] = 9;
    }
    if (i === 3) {
      giveTo(1, 5, 7);
      s.p[1].x = -2;
      Object.assign(s.slot, { 2: 6, 3: 0 });
    }
    if (i === 4 || i === 20 || i === 31) {
      giveTo(0, 1);
      giveTo(1, Guide.Guardian, Guide.Architect);
      s.slot[i === 20 ? -5 : -3] = Guide.Seer;
      Object.assign(s.slot, { 1: 6, 2: 4, 3: 7, 4: 2, 5: 5 });
      if (i === 20) {
        me().x = -1;
        overrideSky(Sky.Undertow);
      }
    }
    if (i === 5) {
      giveTo(0, 8);
      giveTo(1, 1);
      Object.assign(s.slot, { 1: 6, 2: 5 });
      s.seen[-2] = s.seen[-1] = true;
    }
    if (i === 6) {
      giveTo(0, 2);
      giveTo(1, 3);
      Object.assign(s.slot, { 1: 6, 2: 4 });
      overrideSky(3);
    }
    if (i === 7) {
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 2, 2: 1, 3: 7 });
    }
    if (i === 8) {
      me().x = -1;
      giveTo(0, 8, 6);
      giveTo(1, 1);
      Object.assign(s.slot, { 1: 3, 2: 4 });
    }
    if (i === 9) {
      giveTo(0, 3, 7);
      giveTo(1, 2);
      Object.assign(s.slot, { 1: 5, 2: 6, '-1': 1 });
    }
    if (i === 10 || i === 43) {
      me().x = -2;
      giveTo(0, 7, 4);
      giveTo(1, 6);
      Object.assign(s.slot, { 1: 8, '-1': 0 });
      overrideSky(Sky.Radiance);
    }
    if (i === 11 || i === 59) {
      me().x = 4;
      giveTo(0, 7);
      giveTo(1, 3);
      Object.assign(s.slot, { 1: 2, 2: 6, 3: 1, 4: 4 });
      overrideSky(4);
    }
    if (i === 12 || i === 44) {
      me().x = -1;
      giveTo(0, 2);
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 6, 2: 1 });
      overrideSky(Sky.Providence);
      if (i === 44) {
        s.p[1].x = me().x;
        s.revealed.push(Sky.Transcendence);
        s.sky = Sky.Transcendence;
      }
    }
    if (i === 45) {
      // Try a transfer or keep watch. Transcendence also lends the Architect.
      me().x = s.p[1].x = -1;
      if (s.p[2]) s.p[2].x = -2;
      giveTo(0, Guide.Shepherd);
      giveTo(1, Guide.Seer);
      [s.map[-1], s.map[-4]] = [Path.BeaconHill, Path.EchoCave];
      Object.assign(s.slot, { '-1': Guide.Architect, 1: Guide.Fool, 2: Guide.Martyr });
      overrideSky(Sky.Transcendence);
    }
    if (i === 46) {
      // The Old Fortress can stop this Hard Fall. Then the Shepherd can ask for help.
      me().x = -3;
      s.map[-3] = Path.Rampart;
      s.p[1].x = 3;
      giveTo(0, Guide.Shepherd);
      giveTo(1, Guide.Weaver, Guide.Guardian);
      Object.assign(s.slot, {
        1: Guide.Fool, 2: Guide.Wanderer, 3: Guide.Architect,
        '-5': Guide.Seer, '-4': Guide.Alchemist, '-2': Guide.Martyr,
      });
      overrideSky(Sky.Duality);
    }
    if (i === 13 || i === 14 || i === 17) {
      me().x = i === 17 ? 2 : 1;
      giveTo(0, 2);
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 6, 2: 1 });
      s.map[1] = i === 14 ? 14 : 8;
      overrideSky(i === 14 ? 3 : 7);
    }
    if (i === 15) {
      me().x = -1;
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 6, 2: 1, 3: 8 });
      s.map[-1] = Path.WeepingWillow;
      overrideSky(3);
    }
    if (i === 16) {
      me().x = 1;
      s.map[1] = 9;
      s.map[2] = 8;
      giveTo(0, 7);
      giveTo(1, 4);
      s.slot[1] = 0;
      s.revealed = [0, 8, 11, 6, 10];
      s.sky = 10;
    }
    if (i === 18) {
      me().x = -1;
      s.map[-1] = 5;
      giveTo(0, 1);
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 6, 2: 2 });
      overrideSky(9);
    }
    if (i === 19) {
      giveTo(0, 4);
      giveTo(1, 0);
      s.p[1].x = 1;
      Object.assign(s.slot, { 1: 2, 2: 1 });
    }
    if (i === 21) {
      me().x = 5;
      giveTo(0, Guide.Alchemist);
      giveTo(1, Guide.Seer);
      Object.assign(s.slot, { 1: 5, 2: 6, 3: 7, 4: 2, 5: Guide.Architect });
      s.map[4] = Path.ShrineOfVows;
      s.seen[-1] = s.seen[-2] = true;
      overrideSky(Sky.Transcendence);
    }
    if (i === 22) {
      me().x = -1;
      giveTo(0, Guide.Shepherd, Guide.Weaver);
      Object.assign(s.slot, {
        1: Guide.Martyr, 2: Guide.Wanderer, '-1': Guide.Seer, '-2': Guide.Architect,
      });
      for (const p of s.p.slice(1)) p.x = 1;
    }
    if (i === 23) {
      me().x = -1;
      giveTo(0, Guide.Fool);
      // Leave the Fool on the empty Beacon. Reversal returns and the Beacon lights.
      [s.map[-1], s.map[-4]] = [Path.BeaconHill, Path.EchoCave];
      Object.assign(s.slot, { 1: Guide.Wanderer, 2: Guide.Guardian, 3: Guide.Shepherd, 4: Guide.Martyr,
        '-2': Guide.Seer, '-3': Guide.Alchemist, '-4': Guide.Weaver, '-5': Guide.Architect });
      overrideSky(Sky.Reversal);
    }
    if (i === 24) {
      me().x = -4;
      giveTo(0, Guide.Seer);
      giveTo(1, Guide.Weaver);
      if (s.p.length > 2) giveTo(2, Guide.Shepherd);
      else s.p[1].h.push(Guide.Shepherd);
      Object.assign(s.slot, {
        1: Guide.Fool, 2: Guide.Martyr, 3: Guide.Alchemist, 4: Guide.Wanderer,
        5: Guide.Architect, '-5': Guide.Guardian,
      });
      s.seen[-1] = s.seen[-2] = s.seen[-3] = true;
    }
    if (i === 25) {
      me().x = -1;
      giveTo(0, Guide.Weaver, Guide.Alchemist);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Wanderer });
      overrideSky(Sky.Providence);
    }
    if (i === 26) {
      me().x = 2;
      giveTo(0, Guide.Weaver);
      Object.assign(s.slot, { 1: Guide.Guardian, 2: Guide.Seer });
      overrideSky(Sky.Oppression);
    }
    if (i === 27) {
      me().x = -2;
      giveTo(0, Guide.Alchemist, Guide.Weaver);
      giveTo(1, Guide.Shepherd);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Wanderer });
      overrideSky(Sky.Duality);
    }
    if (i === 28) {
      // A Lost traveler at Origin, with a Guide at Dark I and a gap beyond.
      giveTo(1, Guide.Guardian, Guide.Architect);
      Object.assign(s.slot, {
        1: Guide.Martyr, 2: Guide.Shepherd, 3: Guide.Alchemist, 4: Guide.Wanderer,
        '-1': Guide.Weaver, '-4': Guide.Seer, '-5': Guide.Fool,
      });
      s.seen[-1] = s.known[-1] = s.seen[-2] = s.seen[-3] = true;
      overrideSky(Sky.Undertow);
    }
    if (i === 29) {
      me().x = -1;
      s.map[-1] = Path.MercysWell;
      giveTo(1, Guide.Weaver);
      Object.assign(s.slot, {
        1: Guide.Martyr, 2: Guide.Shepherd, 3: Guide.Alchemist, '-1': Guide.Wanderer,
      });
      s.revealed = [Sky.Transcendence, Sky.Reversal];
      s.sky = Sky.Reversal;
    }
    if (i === 30 || i === 60) {
      giveTo(0, Guide.Weaver, Guide.Wanderer);
      for (const p of s.p.slice(1)) p.x = 1;
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Seer, '-1': Guide.Architect });
      s.revealed = i === 30 ? [Sky.Isolation, Sky.Harmony, Sky.Communion] : [Sky.Isolation, Sky.Communion];
      s.sky = Sky.Communion;
    }
    if (i === 57) {
      // Step onto the Beacon, take the Fool, then leave the Fool behind.
      [s.map[-1], s.map[-4]] = [Path.BeaconHill, Path.EchoCave];
      s.known[-1] = s.seen[-1] = true;
      s.slot[-1] = Guide.Fool;
      giveTo(1, Guide.Seer, Guide.Guardian);
      Object.assign(s.slot, { 1: Guide.Architect, 2: Guide.Shepherd });
    }
    if (i === 32 || i === 51 || i === 56) {
      // The same two travelers before and after the Shepherd shares the Seer.
      s.p[0].x = -1;
      s.p[1].x = -5;
      [s.map[-1], s.map[-4]] = [Path.BeaconHill, Path.EchoCave];
      giveTo(0, Guide.Shepherd);
      giveTo(1, Guide.Guardian);
      s.p[i === 32 ? 0 : 1].h.push(Guide.Seer);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Weaver, 3: Guide.Fool, 4: Guide.Wanderer,
        '-2': Guide.Architect, '-3': Guide.Alchemist });
      if (i === 51 || i === 56) { s.a = 1; s.turn = 2; }
    }
    if (i === 58) {
      // A companion at Dark I catches the traveler before anyone
      // needs to send the Guardian from Origin.
      s.p[1].x = s.p[2].x = -1;
      giveTo(0, Guide.Wanderer);
      giveTo(2, Guide.Seer);
      giveTo(3, Guide.Guardian);
      Object.assign(s.slot, { 1: Guide.Shepherd, 2: Guide.Architect });
    }
    if (i === 54) {
      // Three required steps from Origin. Only Dark II is empty.
      giveTo(0, Guide.Shepherd);
      giveTo(1, Guide.Guardian, Guide.Architect);
      Object.assign(s.slot, { '-1': Guide.Seer, '-3': Guide.Alchemist, 1: Guide.Fool, 2: Guide.Weaver });
      overrideSky(Sky.Undertow);
    }
    if (i === 55) {
      me().x = -1;
      s.map[-1] = Path.WeepingWillow;
      giveTo(0, Guide.Seer, Guide.Wanderer);
      giveTo(1, Guide.Guardian);
      Object.assign(s.slot, { 1: Guide.Fool, 2: Guide.Shepherd });
      overrideSky(Sky.Reversal);
    }
    if (i === 53) {
      // Swap for the Fool. The other traveler can now watch the stars.
      s.p[0].x = s.p[1].x = 2;
      giveTo(0, Guide.Seer);
      giveTo(1, Guide.Shepherd);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Fool });
      overrideSky(Sky.Transcendence);
    }
    if (i === 52) {
      me().x = 2;
      giveTo(0, Guide.Seer);
      giveTo(1, Guide.Shepherd);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Architect });
    }
    if (i === 33) {
      // Only the Waystone has been explored. Its shortcut leaves the gap intact.
      s.map[1] = Path.FaultLine;
      s.map[3] = Path.TempleOfReturn;
      giveTo(0, Guide.Seer);
      giveTo(1, Guide.Guardian, Guide.Architect);
      s.slot[3] = Guide.Wanderer;
    }
    if (i === 34) {
      me().x = 2;
      s.map[2] = Path.ShrineOfVows;
      giveTo(0, Guide.Weaver, Guide.Alchemist);
      Object.assign(s.slot, { 1: Guide.Wanderer, 2: Guide.Guardian });
      overrideSky(Sky.Oppression);
    }
    if (i === 35) {
      giveTo(0, Guide.Architect);
      giveTo(1, Guide.Weaver, Guide.Shepherd);
      s.slot[3] = Guide.Seer;
      s.map[1] = Path.SunlessCourt;
    }
    if (i === 36) {
      me().x = 3;
      giveTo(1, Guide.Guardian, Guide.Architect);
      Object.assign(s.slot, { 1: Guide.Shepherd, 3: Guide.Wanderer });
    }
    if (i === 37) {
      me().x = 1;
      s.map[1] = Path.TempleOfSilence;
      giveTo(0, Guide.Alchemist, Guide.Seer);
      giveTo(1, Guide.Fool);
      s.slot[1] = Guide.Weaver;
      overrideSky(Sky.Transcendence);
    }
    if (i === 38) {
      s.map[1] = Path.HiddenValley;
      giveTo(0, Guide.Weaver);
      giveTo(1, Guide.Martyr, Guide.Shepherd);
      s.p[1].x = -1;
      s.slot[2] = Guide.Seer;
    }
    if (i === 39) {
      me().x = -1;
      s.map[-1] = Path.MercysWell;
      s.p[1].x = 2;
      giveTo(0, Guide.Weaver, Guide.Wanderer);
      giveTo(1, Guide.Shepherd);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Seer });
      s.revealed = [Sky.Isolation, Sky.Harmony, Sky.Communion];
      s.sky = Sky.Communion;
    }
    if (i === 40) {
      // The watcher can help a Lost traveler without leaving the Light Path.
      me().x = 2;
      s.p[1].x = -2;
      giveTo(1, ...[Guide.Guardian, Guide.Wanderer].slice(0, hands.giving));
      if (hands.receiving) giveTo(0, Guide.Seer);
      Object.assign(s.slot, { 1: Guide.Weaver, 2: Guide.Shepherd });
      // Keep the donor’s chosen hand intact when the remaining cards are dealt.
      if (hands.giving + hands.receiving === 1) giveTo(2, Guide.Wanderer);
      overrideSky(Sky.Transcendence);
    }
    if (i === 62) {
      // Share the same four-traveler position across local and room offers.
      s.localPlayers = arr(4, j => 'Player ' + (j + 1));
      giveTo(0, ...[Guide.Seer, Guide.Guardian].slice(0, hands.giving));
      if (hands.receiving) giveTo(1, Guide.Weaver);
      giveTo(2, Guide.Wanderer);
      if (hands.giving + hands.receiving < 3) giveTo(3, Guide.Architect);
      if (hands.giving === 1 && !hands.receiving) s.p[2].h.push(Guide.Guardian);
    }
    if (i === 61) {
      // A watching Shepherd can send either companion across the board.
      me().x = 2;
      giveTo(0, Guide.Seer, Guide.Weaver);
      s.p[1].x = -2;
      giveTo(1, Guide.Guardian);
      if (s.p[3]) s.p[3].x = 1;
      Object.assign(s.slot, { 1: Guide.Architect, 2: Guide.Shepherd });
      overrideSky(Sky.Transcendence);
    }
    if (i === 41) {
      me().x = 1;
      [s.map[1], s.map[3]] = [Path.FaultLine, Path.TempleOfReturn];
      giveTo(0, Guide.Weaver, Guide.Wanderer);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Seer });
      overrideSky(Sky.Harmony);
    }
    if (i === 42) {
      // An optional practice position. Use every Guide once and leave one dark space empty.
      for (const n of boardNums()) s.seen[n] = true;
      s.p.forEach((p,j)=>{p.x=[5,-5,4,-1][j]});
      s.map[4]=Path.ShrineOfVows;
      Object.assign(s.slot,{1:Guide.Guardian,2:Guide.Martyr,3:Guide.Seer,4:Guide.Architect,5:Guide.Fool,
        '-1':Guide.Alchemist,'-2':Guide.Shepherd,'-3':Guide.Wanderer,'-4':Guide.Weaver});
      for(let x=-5;x<0;x++) s.known[x]=true;
      s.turn=1+11*s.p.length;
    }
    for (const n of boardNums()) {
      const occupied = s.p.some((p) => p.x === n);
      if ((n > 0 && slot(n)) || occupied) s.seen[n] = true;
      if (occupied && n < 0) s.known[n] = true;
    }
    let rest = arr(9, (j) => j).filter(
      (g) => !s.p.some((p) => p.h.includes(g)) && !Object.values(s.slot).includes(g),
    );
    for (let x = -5; x < 0 && rest.length; x++) if (!slot(x)) s.slot[x] = rest.shift();
    for (let p of s.p.slice(1)) while (rest.length && p.h.length < 2) p.h.push(rest.shift());
    begin();
    if (i === 42) {
      log('Summit preview. Use the map to see both thresholds, or roll to face the Summit test.');
      return;
    }
    log('Practice position.');
    if (i === 63 || i === 64) return roll([4, 3]);
    if (i === 65 || i === 71) return roll([1, 1]);
    if (i === 66) return roll([2, 5]);
    if (i === 67) return roll([5, 2]);
    if (i === 68) return roll([3, 3]);
    if (i === 69 || i === 70) return roll(i === 69 ? [5, 2] : [2, 5]);
    if ([16, 21, 22, 40, 61, 62].includes(i)) return;
    if ([32, 51, 52, 53, 57].includes(i)) return roll([5, 2]);
    if (i === 43) return roll([6, 2]);
    if (i === 45) return roll([5, 2]);
    if (i === 46 || i === 55) return roll([5, 6]);
    if (i === 47 || i === 54 || i === 56 || i === 59) return roll([2, 6]);
    if (i === 15 || i === 30 || i === 41 || i === 60) return roll([4, 5]);
    if (i === 39) return roll([4, 4]);
    if (i === 37 || i === 38) return roll([4, 2]);
    if (i === 33 || i === 36) return roll([5, 2]);
    if (i === 34 || i === 35) return roll([6, 2]);
    if (i === 23) return roll([2, 6]);
    if (i === 24) return roll([4, 2]);
    if (i === 25) return roll([3, 5]);
    if (i === 26) return roll([6, 6, 3]);
    if (i === 27) return roll([6, 6]);
    if (i === 28) return roll([4, 5]);
    if (i === 29) return roll([4, 3]);
    if (i === 31) return roll([2, 6]);
    if (i === 20 || i === 58) return roll([2, 5]);
    if (i === 17) return roll([3, 3]);
    if (i === 18) return roll([6, 2]);
    if (i === 19) return roll([5, 2]);
    if (i >= 12) roll(i === 13 ? [6, 2] : [1, 5]);
    else if (i !== 5 && i !== 8)
      roll([6, 7].includes(i) ? [3, 3] : [1, 4, 9, 11].includes(i) ? [2, 5] : [5, 2]);
  });
}

// Local playback uses real commands. The catalog describes what happens and
// who sees it. Words and timing come from the same captions as a live room.
function momentScenes() {
  const scenes = [];
  // Declaration order gives each rehearsal its stable number. The menu groups
  // these by topic, including scenes added later to an existing sequence.
  let group = 'Falls and catches';
  const add = (title, views, setup) => scenes.push({
    group, title, views: typeof views === 'string' ? [[views, 0]] : views, setup,
  });
  const pair = (give, get, giver = 1, giving = 'Giving', getting = 'Receiving') =>
    [[give, giver, giving], [get, 1 - giver, getting]];
  const down = [2, 5], hard = [2, 6], light = [5, 2];
  const balance = { hand: [Guide.Seer, Guide.Weaver], dice: [4, 5] };
  const fall = { dice: down, to: -1 };
  const vacant = { ...fall, empty: -1 };
  const upward = { dice: light, to: 1 };
  add('A fall', 'fall', fall);
  add('A hard fall', 'hardFall', { dice: hard, to: -2, other: 0 });
  add('An empty landing', 'empty', { ...vacant, to: -2, other: 0 });
  add('Undertow', 'undertow', { dice: down, to: -2, other: 0, sky: Sky.Undertow });
  const cloud = { dice: down, from: 1, path: Path.GlassRidge, to: -1 };
  add('Cloud’s Edge', 'cloud', cloud);
  add('Cloud’s Edge + Undertow', 'cloud', { ...cloud, sky: Sky.Undertow, to: -2, other: 0 });
  add('Narrow Crossing · balance', 'crossing', { ...balance, from: 1, path: Path.FaultLine, to: 0 });
  group = 'Sparrow’s Rest';
  add('Landing without a Guide', 'sparrow', { ...vacant, destination: Path.Ledge });
  group = 'Falls and catches';
  add('The Old Fortress · stay', 'fortress', { from: -1, path: Path.Rampart, dice: hard, act: commands.stay });
  add('The Guardian intervenes', pair('guardianGive', 'guardianGet', 1, 'Intervening', 'Falling'), {
    ...vacant, otherHand: [Guide.Guardian], other: 1, prepare: () => commands.move(-2), act: commands.catchFall,
  });
  for (const n of [0, 1]) {
    const suffix = n ? '2' : '';
    add(n ? 'Caught again' : 'Caught by a traveler',
      pair('catchGive' + suffix, 'catchGet' + suffix, 1, 'Catching', 'Falling'),
      { ...vacant, other: -1, story: { catches: n } });
  }

  group = 'Walking together';
  add('A helping hand after an extra step', [
    ['catchGet', 0, 'Falling'], ['catchGive', 1, 'Helping'], ['company', 2, 'Watching'],
  ], { ...vacant, to: -2, other: -2, party: -2 });
  add('Descending to join a traveler', [['together', 1]], { other: -1, dice: light, to: -1 });
  add('Leaving a Guide behind', 'leave', { from: -1, empty: -1, act: () => commands.leaveGuide(Guide.Seer) });
  add('Two escapes in succession', 'escapePair', {
    from: -5, other: -4, to: -4, dice: light, story: { escapes: 1, lastEscape: 8 }, act: commands.resolveTest,
  });
  add('Four at the brink', 'four', { ...fall, from: -4, to: -5, other: -5, party: -5 });

  group = 'Sharing Guides';
  for (const {id,sender,recipient,giving,receiving} of guideHandoffs) {
    add(sender + ' to ' + recipient, pair(id + 'Give', id + 'Get', 0), {
      hand:[Guide.Seer, Guide.Weaver].slice(0,giving), otherHand:receiving ? [Guide.Alchemist] : [],
      other: 0, party: -1, act: () => commands.give(1, Guide.Seer),
    });
  }
  add('Shepherd · send a Guide', pair('attunedLostGive', 'attunedLostGet', 0, 'Sending', 'Receiving'), {
    other: -2, otherHand: [], hand: [Guide.Shepherd, Guide.Seer], act: () => commands.give(1, Guide.Seer, true),
  });
  add('The Martyr · offer a Guide', pair('martyrGive', 'martyrGet', 1, 'Offering', 'Stepping'), {
    ...upward, other: -1, otherHand: [Guide.Martyr], prepare: () => commands.move(1), act: () => commands.offer(1, Guide.Martyr),
  });

  group = 'Guide abilities';
  const swap = { hand: [Guide.Architect], from: -1, act: () => commands.swap(-2, -1) };
  add('Architect · first swap', 'architect', swap);
  add('Architect · swap again', 'architect2', { ...swap, story: { architect: 1 } });
  add('Wanderer · extra step', 'wanderer', { dice: light, hand: [Guide.Wanderer], to: 2, guided: [1, 2] });
  add('Fool · Undertow', 'fool', { ...fall, hand: [Guide.Fool], sky: Sky.Undertow });
  add('Fool · Cloud’s Edge', 'fool', {
    from: 2, to: 1, path: Path.GlassRidge, guided: [1], hand: [Guide.Fool], dice: down,
  });
  add('Fool · Narrow Crossing', 'fool', {
    ...balance, from: 1, path: Path.FaultLine, hand: [Guide.Fool,Guide.Seer], act: commands.settleTie,
  });
  add('Fool · Transcendence', 'fool', {
    from: 2, to: 1, path: Path.GlassRidge, guided: [1], sky: Sky.Transcendence, dice: down,
    prepare: () => {
      const x = boardNums().find(n => s.slot[n] === Guide.Fool);
      [s.slot[x],s.slot[2]] = [s.slot[2],s.slot[x]];
    },
  });

  group = 'The Beacon';
  const watch = { from: -1, path: Path.BeaconHill, dice: light, act: commands.stay };
  add('Keeping watch', 'beacon', { ...watch, other: -2 });
  add('Still watching', 'beacon2', { ...watch, other: -2, memory: { beacon: 1 } });
  add('Quiet watch', 'beaconAlone', { ...watch, other: 0 });
  add('Still quiet', 'beaconAlone2', { ...watch, other: 0, memory: { beacon: 1 } });
  add('Following the Beacon', [['followBeacon', 0, 'Following'], ['beaconArrival', 1, 'Watching']],
    { from: -4, other: -1, destination: Path.BeaconHill, dice: light, to: -1 });

  group = 'Stargazer’s Point';
  for (const [n, title] of ['First watch', 'Second watch', 'Third watch'].entries())
    add(title, ['stargaze', 'stargaze2', 'stargaze3'][n],
      { from: 1, path: Path.Observatory, memory: { stargaze: n }, dice: light, act: commands.stay });

  group = 'Balance and Harmony';
  add('Balance · stay', 'balance', { ...balance, act: commands.settleTie });
  add('Harmony · stay', 'harmony', { ...balance, sky: Sky.Harmony, act: commands.stay });
  add('Harmony · move', 'harmony', { ...balance, sky: Sky.Harmony, to: -1 });
  add('Mercy’s Well · balance', 'mercy', { ...balance, from: -1, path: Path.MercysWell, to: 0 });

  group = 'The journey';
  add('The Waystone · shortcut', 'waystone', { dice: light, to: 2, destination: Path.TempleOfReturn, guided: [2] });
  add('Deeper into Darkness', 'midDark', { from: -2, other: 0, to: -3, dice: light });
  add('Farther into Light', 'midLight', { from: 2, other: 0, to: 3, dice: light, guided: [1, 2] });

  group = 'The Summit';
  for (const [visit, title] of ['First ascent', 'Return to the Summit'].entries())
    add(title, visit ? 'summit2' : 'summit', {
      from: 4, to: 5, dice: light, guided: visit ? [1, 2, 3, 4, 5] : [1, 2, 3, 4], memory: { summit: visit },
    });

  group = 'The Precipice';
  for (const [visit, title] of ['First visit', 'Second visit', 'Third visit'].entries())
    add(title, visit ? 'precipice' + (visit + 1) : 'precipice',
      { from: -4, to: -5, dice: down, memory: { precipice: visit } });

  group = 'The journey';
  add('Origin · a short trip', 'origin', { from: -1, to: 0, dice: light });
  add('Origin · from the Light', 'originLight', { from: 1, to: 0, dice: light, memory: { excursion: 1 } });
  add('Origin · from the Dark', 'originDark', { from: -1, to: 0, dice: light, memory: { excursion: -1 } });

  for (const [id, [title]] of paths.entries()) {
    group = id < 8 ? 'Discovery · Dark' : 'Discovery · Light';
    // Show how the jewel catches a Hard Fall while the first discovery speaks.
    const trip = id === Path.SunrisePass ? { dice: hard, to: -2, other: 0 } :
      { dice: light, to: id < 8 ? -1 : 1 };
    add(title, 'path' + id, { ...trip, destination: id, discovery: true });
  }

  group = 'Sparrow’s Rest';
  const nest = { ...fall, destination: Path.Ledge, other: 0 };
  add('Darkness thickens', 'midDark', { ...nest, from: -2, to: -3, discovery: true });
  add('First landing · discovery', 'path' + Path.Ledge, { ...nest, discovery: true });
  add('A traveler and a Guide', pair('catchGive', 'catchGet', 1, 'Catching', 'Falling'),
    { ...nest, other: -1 });
  add('A Guide on watch', 'sparrow', nest);
  add('Guardian under Eclipse', pair('guardianGive', 'guardianGet', 1, 'Intervening', 'Falling'), {
    ...nest, empty: -1, sky: Sky.Eclipse, otherHand: [Guide.Guardian], other: 1,
    prepare: () => commands.move(-2), act: commands.catchFall,
  });
  add('An extra step into the nest', 'empty', { ...nest, to: -2, empty: [-1, -2], guided: [1] });

  group = 'The Precipice';
  add('Fourth visit', 'precipice4', { from: -4, to: -5, dice: down, memory: { precipice: 3 } });
  for (const [i, title] of ['First', 'Second', 'Third', 'Fourth'].entries())
    add(title + ' escape', 'escape' + (i + 1), {
      from: -5, to: -4, dice: light, memory: { precipice: i + 1 }, act: commands.resolveTest,
    });
  add('Escape to the Beacon', [['beaconEscape', 0, 'Following'], ['beaconReturn', 1, 'Watching']],
    { from: -5, other: -1, destination: Path.BeaconHill, dice: light, to: -1 });

  group = 'The Summit';
  add('Descend', 'descend', {
    from: 5, to: 4, guided: [1, 2, 3, 4, 5], dice: down, act: commands.resolveTest,
  });
  // Append the new scenes to preserve the existing rehearsal numbers.
  group = 'Sharing Guides';
  for (const {id,sender,recipient,giving,receiving} of guideHandoffs) {
    add('Shepherd request · ' + sender + ' to ' + recipient,
      pair(id + 'Answer', id + 'Get', 1, 'Donor', 'Requester'), {
        from:1, other:-2, watcher:Guide.Shepherd, sky:Sky.Transcendence,
        hand:receiving ? [Guide.Alchemist] : [], otherHand:[Guide.Seer, Guide.Weaver].slice(0,giving),
        act: () => commands.requestGuide(1, Guide.Seer),
      });
  }
  return scenes;
}

// Keep each position reproducible, including which Guide is found in the
// dark. Never duplicate a card just to stage a particular decision.
function stageMoment(setup, names) {
  const { from = 0, other = -2, party = 0, to, dice, guided = [], hand = [Guide.Seer],
    otherHand = [], memory, story, sky = -1, empty, discovery, prepare, act } = setup;
  fresh(names);
  s.turn = 9;
  s.spread = arr(skies.length, i => i);
  resetSpread(sky);
  Object.assign(s.story, story);
  const positions = [from, other, party, party];
  const cards = [Guide.Guardian, Guide.Alchemist, Guide.Wanderer, Guide.Weaver, Guide.Fool,
    Guide.Shepherd, Guide.Martyr, Guide.Architect, Guide.Seer].filter(g => !hand.includes(g) && !otherHand.includes(g));
  s.p[0].h = [...hand];
  s.p[1].h = [...otherHand];
  s.slot = {};
  if (setup.watcher != null) {
    cards.splice(cards.indexOf(setup.watcher), 1);
    s.slot[from] = setup.watcher;
  }
  for (const x of new Set([...guided, ...positions.filter(x => x > 0)])) s.slot[x] ??= cards.shift();
  const vacancies = Array.isArray(empty) ? empty : [empty];
  for (let x = -darkLimit(); x < 0; x++) {
    if (!vacancies.includes(x) && cards.length) s.slot[x] = cards.shift();
    if (x !== -darkLimit() || from === x || party === x || memory?.precipice) s.known[x] = true;
  }
  s.p[2].h = cards.splice(0, 2);
  s.p[3].h = cards;
  // Select distinct cards on each side. Keep passive dice modifiers out of
  // the starting space unless they are the interaction being rehearsed.
  for (const [side, deck] of [[-1, [1, 5, 2, 3]], [1, [13, 9, 14, 12]]]) {
    const fixed = setup.path ?? setup.destination;
    const position = setup.pathAt ?? (setup.path != null ? from : to);
    const replaces = fixed != null && Math.sign(position) === side;
    const available = deck.filter(id => !replaces || id !== fixed);
    for (let i = 1; i <= 4; i++) {
      const x = i * side;
      s.map[x] = replaces && x === position ? fixed : available.shift();
      if (x < 0 || slot(x)) s.seen[x] = true;
    }
  }
  if (discovery) {
    delete s.seen[to];
    delete s.known[to];
  }
  positions.forEach((x, i) => arrive(s.p[i], x));
  Object.assign(me().memory, memory);
  begin();
  if (dice) roll(dice);
  prepare?.();
  return act ?? (() => {
    commands.move(to);
    if (s.phase === 'offer') commands.offer(0, hand[0]);
  });
}

// Installed before the reaction wheel so R and the scene shortcuts cannot
// also perform a game action while the preview has the board.
globalThis.window?.addEventListener?.('keydown', event => {
  if (practice?.moments) practice.keys(event);
}, true);

function previewMoments() {
  if (!localPlayEnabled || online || lesson || practice?.moments) return;
  const world = window.CelestialWorld;
  const previous = { game: s, historyStack, practice, openingPending, skyward: world.isSkyward() };
  const names = defaults(4).map((name, i) => s.p[i]?.name ?? name);
  const scenes = momentScenes();
  const board = $('table');
  const wasInert = board.inert;
  closeDialog();
  openingPending = false;
  historyStack = [];
  practice = { moments: true, keys };
  world.setView(true);
  board.inert = true;
  document.body.classList.add('momentTour');

  const panel = document.createElement('section');
  panel.id = 'momentTour';
  panel.setAttribute('aria-label', 'Journey moments');
  panel.innerHTML =
    '<div class="momentLibrary"><label for="momentGroup">Moments</label>' +
    '<select id="momentGroup" aria-label="Choose a topic"></select>' +
    '<button id="momentExit" aria-label="Exit preview (Esc)">Exit</button>' +
    '<span id="momentNumber"></span><select id="momentScene" aria-label="Choose a moment"></select></div>' +
    '<div id="momentViews" role="group" aria-label="Traveler’s perspective"></div>' +
    '<div class="momentButtons"><button id="momentBack" aria-label="Previous moment (Left)">Back</button>' +
    '<button id="momentPlay" aria-label="Replay (R)">Replay</button>' +
    '<button id="momentNext" aria-label="Next moment (Right)">Next</button></div>';
  document.body.append(panel);
  const topic = $('momentGroup'), picker = $('momentScene'), views = $('momentViews');
  const groups = new Map();
  scenes.forEach(({ group }, i) => {
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group).push(i);
  });
  for (const [group, entries] of groups) {
    if (group.startsWith('Discovery')) entries.sort((a, b) => scenes[a].title.localeCompare(scenes[b].title));
    topic.append(new Option(group, group));
  }
  const order = [...groups.values()].flat();
  const lastPlayed = new Map();
  function step(delta) {
    playScene(order[(order.indexOf(index) + delta + order.length) % order.length]);
  }

  let index = 0, viewer = 0, timer;
  function playScene(i, v = 0) {
    clearTimeout(timer);
    world.resetRehearsal();
    index = i;
    viewer = v;
    const row = scenes[index], seat = row.views[viewer][1];
    practice.momentViewer = seat;
    const entries = groups.get(row.group);
    if (picker.dataset.group !== row.group) {
      picker.dataset.group = row.group;
      topic.value = row.group;
      picker.replaceChildren(...entries.map(n => new Option(scenes[n].title, n)));
    }
    lastPlayed.set(row.group, {index, viewer});
    picker.value = index;
    $('momentNumber').textContent = '#' + (index + 1);
    const act = stageMoment(row.setup, names);
    const refocus = views.contains(document.activeElement);
    views.replaceChildren();
    if (row.views.length > 1) {
      row.views.forEach(([, player, role], n) => {
        const choice = document.createElement('button');
        choice.textContent = who(player) + ' · ' + role;
        choice.setAttribute('aria-pressed', String(n === viewer));
        choice.onclick = () => playScene(index, n);
        views.append(choice);
      });
    } else {
      const name = document.createElement('span');
      name.textContent = 'As ' + who(seat);
      name.className = 'momentSeat';
      views.append(name);
      if (s.dice) {
        const dice = document.createElement('div');
        dice.className = 'momentDice';
        dice.innerHTML = cube(1, null, true) + cube(0, null, true);
        name.append(dice);
      }
    }
    render();
    world.focus();
    if (refocus) (views.querySelector('[aria-pressed=true]') || $('momentPlay')).focus({preventScroll:true});
    // Wait for the camera to settle. Switching scenes cancels this command,
    // including a switch to the other side of the very same handoff.
    timer = setTimeout(() => changeState(act, null, true), 625);
  }
  function exit() {
    clearTimeout(timer);
    world.resetRehearsal();
    panel.remove();
    document.body.classList.remove('momentTour');
    board.inert = wasInert;
    ({ game: s, historyStack, practice, openingPending } = previous);
    if (previous.skyward) render();
    else world.setView(false);
    focusDecision();
  }
  function keys(event) {
    if (event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
    event.stopImmediatePropagation();
    const sound = $('soundPanel');
    if (event.target.closest?.('#soundPanel') || (sound?.showPopover && sound.matches(':popover-open'))) return;
    const key = event.key.toLowerCase();
    if ((event.target === picker || event.target === topic) && key !== 'escape') return;
    const jump = {a:-1, arrowleft:-1, d:1, arrowright:1}[key];
    if (key === 'escape') exit();
    else if (jump) step(jump);
    else if (key === 'r') playScene(index, viewer);
    else if (key === 'f' && event.target.matches?.('button')) event.target.click();
    else if (['1','2'].includes(key) && scenes[index].views.length === 2) playScene(index, Number(key) - 1);
    else return;
    event.preventDefault();
  }
  topic.onchange = () => {
    const last = lastPlayed.get(topic.value);
    playScene(last?.index ?? groups.get(topic.value)[0], last?.viewer);
    window.CelestialControls.focusEntry($('momentPlay'), {preventScroll:true});
  };
  picker.onchange = () => {
    playScene(Number(picker.value));
    window.CelestialControls.focusEntry($('momentPlay'), {preventScroll:true});
  };
  $('momentExit').onclick = exit;
  $('momentBack').onclick = () => step(-1);
  $('momentPlay').onclick = () => playScene(index, viewer);
  $('momentNext').onclick = () => step(1);
  playScene(0);
  window.CelestialControls.focusEntry($('momentPlay'), {preventScroll:true});
}
