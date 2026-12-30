function lab() {
  const r = arr(6, (i) => [i + 1, i + 1]),
    before = s.phase === 'before',
    after = s.phase === 'after';
  pop(
    'Playtest',
    (journeyPreview?'<p>Preview mode. Reloading resets this practice turn.</p>':'<p>Practice saves separately in this tab. Return to your journey at any time.</p>') +
      (before || after
        ? '<h3>Dice</h3><div class="flex wrap">Light ' +
          select('ld', r, 5) +
          ' Dark ' +
          select('dd', r, 2) +
          '<button onclick="forceRoll()">' +
          (after ? 'Replace dice' : 'Roll this pair') +
          '</button></div>'
        : '<p class="muted">Set dice before a roll or before accepting it.</p>') +
      (before
        ? '<h3>Stage a card</h3><label>Celestial ' +
          select('event', [[-1, 'Quiet Skies'], ...skies.map(([n], i) => [i, n])], s.sky) +
          '</label><button onclick="setSky()">Add / clear sky</button><label>Guide ' +
          select(
            'guide',
            guides.map(([n], i) => [i, n]),
            1,
          ) +
          '</label><button onclick="placeGuide()">Swap into first slot</button><p class="muted">A swap exchanges your first companion with the selected Guide wherever it is. Requires a companion.</p>'
        : '') +
      '<h3>Jump to a situation</h3><p class="muted">Try the final roll of any journey. Your saved journey stays untouched.</p><div class="controls">' +
      '<button onclick="preset(50)">Departure · final roll</button>' +
      '<button onclick="preset(49)">Awakening · final roll</button>' +
      '<button onclick="preset(48)">Transcendence · final roll</button></div>' +
      '<h3>Keeping watch and falling · Departure</h3><div class="controls">' +
      '<button onclick="preset(32)">The Watchfire · Shepherd rescue</button>' +
      '<button onclick="preset(51)">Follow the Watchfire · Abyss Roll</button>' +
      '<button onclick="preset(52)">Stargazer’s Point · passing through</button>' +
      '<button onclick="preset(23)">Fool + Reversal</button>' +
      '<button onclick="preset(53)">Stargazer’s Point · the Fool</button>' +
      '<button onclick="preset(54)">Hard Fall + Undertow</button>' +
      '<button onclick="preset(55)">Willow + Reversal</button>' +
      '<button onclick="preset(46)">The Old Fortress · Shepherd</button></div>' +
      '<h3>Other situations · Departure</h3><div class="controls">' +
      '<button onclick="preset(42)">Summit and Precipice · both thresholds</button>' +
      '<button onclick="preset(43)">Natural 6 · five steps toward Light</button>' +
      '<button onclick="preset(1)">Fall · two platforms</button>' +
      '<button onclick="preset(47)">Hard Fall · three platforms</button>' +
      '<button onclick="preset(44)">Echoing Depths · die choices</button>' +
      '<button onclick="preset(45)">The Watchfire · six actions</button>' +
      join(
        [
          'Light IV · final climb',
          null, // Fall is listed with Hard Fall above.
          'Wanderer · gap',
          'Martyr · rescue',
          'Guardian · rescue',
          'Architect · swap',
          'Guided tie',
          'Lost tie',
          'Leave a Guide',
          'Full hand · swap',
          'Stack up to four steps',
          pathName(10) + ' + Undertow',
          'Light and Dark rerolls',
          'Oppression · Light 6',
          pathName(14) + ' · blocked sky',
          pathName(7) + ' · Lost',
          'Stacked skies',
          pathName(Path.Observatory) + ' · choose a star',
          pathName(5) + ' + Reversal',
          'Meet on Light I',
          'Undertow + Duality · fall',
          'Summit · Transcendence',
          'Shepherd · send once',
          null, // Grouped with the other watch positions above.
          'Seer · catch a fall',
          'Duality · optional rerolls',
          'Duality + Oppression',
          'Duality · double sixes',
          'Origin · Undertow',
          'Transcendence · Mercy’s Well',
          'Harmony + Communion · Balance',
          'Guardian · Hard Fall',
          null, // The Watchfire is grouped with the other watch positions above.
          'The Waystone · shortcut',
          'The Oathstone · fixed dice',
          'Light 6 · extra step',
          'Return across a gap',
          'Abandoned Monastery + Transcendence',
          pathName(Path.HiddenValley) + ' · Martyr',
          'Stargazer’s Point · Communion',
          'Shepherd · request',
          'Narrow Crossing + Harmony',
        ].map((v, i) => !v ? '' : '<button onclick="preset(' + i + ')">' + v + '</button>'),
      ) +
      '</div>',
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
function preset(i) {
  practiceAction(() => {
    if (i === 48) return practiceFinalRoll('9/9', [9, 0, 5, -3]);
    if (i === 49) return practiceFinalRoll('5/9', [9, 3, -2, 6]);
    if (i === 50) return practiceFinalRoll('5/5', [5, -1, 3, 0]);
    fresh(s.p.map((p) => p.name));
    s.log = [];
    overrideSky(-1);
    s.stats.draws = 0;
    s.p.forEach((p) => (p.h = []));
    s.slot = {};
    s.map = { 1: 8, 2: 9, 3: 11, 4: 10, '-1': 1, '-2': 2, '-3': 6, '-4': 0 };
    let giveTo = (j, ...ks) => (s.p[j].h = ks);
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
        s.revealed = [Sky.Undertow, Sky.Duality];
        s.sky = Sky.Duality;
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
    if (i === 11) {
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
      // Leave the Fool on the empty Watchfire. Reversal returns and the Watchfire lights.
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
      s.revealed = [Sky.Providence, Sky.Duality];
      s.sky = Sky.Duality;
    }
    if (i === 26) {
      me().x = 2;
      giveTo(0, Guide.Weaver);
      Object.assign(s.slot, { 1: Guide.Guardian, 2: Guide.Seer });
      s.revealed = [Sky.Oppression, Sky.Duality];
      s.sky = Sky.Duality;
    }
    if (i === 27) {
      me().x = -2;
      giveTo(0, Guide.Alchemist);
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
    if (i === 30) {
      giveTo(0, Guide.Weaver, Guide.Wanderer);
      for (const p of s.p.slice(1)) p.x = 1;
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Seer, '-1': Guide.Architect });
      s.revealed = [Sky.Isolation, Sky.Harmony, Sky.Communion];
      s.sky = Sky.Communion;
    }
    if (i === 32 || i === 51) {
      // The same two travelers before and after the Shepherd shares the Seer.
      s.p[0].x = -1;
      s.p[1].x = -5;
      [s.map[-1], s.map[-4]] = [Path.BeaconHill, Path.EchoCave];
      giveTo(0, Guide.Shepherd);
      giveTo(1, Guide.Guardian);
      s.p[i === 32 ? 0 : 1].h.push(Guide.Seer);
      Object.assign(s.slot, { 1: Guide.Martyr, 2: Guide.Weaver, 3: Guide.Fool, 4: Guide.Wanderer,
        '-2': Guide.Architect, '-3': Guide.Alchemist });
      if (i === 51) { s.a = 1; s.turn = 2; }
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
      giveTo(1, Guide.Guardian, Guide.Wanderer);
      Object.assign(s.slot, { 1: Guide.Weaver, 2: Guide.Shepherd });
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
    if ([16, 21, 22, 40].includes(i)) return;
    if ([32, 51, 52, 53].includes(i)) return roll([5, 2]);
    if (i === 43) return roll([6, 2]);
    if (i === 45) return roll([5, 2]);
    if (i === 46 || i === 55) return roll([5, 6]);
    if (i === 47 || i === 54) return roll([2, 6]);
    if (i === 15 || i === 30 || i === 41) return roll([4, 5]);
    if (i === 39) return roll([4, 4]);
    if (i === 37 || i === 38) return roll([4, 2]);
    if (i === 33 || i === 36) return roll([5, 2]);
    if (i === 34 || i === 35) return roll([6, 2]);
    if (i === 23) return roll([2, 6]);
    if (i === 24) return roll([4, 2]);
    if (i === 25) return roll([1, 5]);
    if (i === 26) return roll([6, 4, 3, 5]);
    if (i === 27) return roll([6, 6]);
    if (i === 28) return roll([4, 5]);
    if (i === 29) return roll([4, 3]);
    if (i === 31) return roll([2, 6]);
    if (i === 20) return roll([2, 5]);
    if (i === 17) return roll([3, 3]);
    if (i === 18) return roll([6, 2]);
    if (i === 19) return roll([5, 2]);
    if (i >= 12) roll(i === 13 ? [6, 2] : [1, 5]);
    else if (i !== 5 && i !== 8)
      roll([6, 7].includes(i) ? [3, 3] : [1, 4, 9, 11].includes(i) ? [2, 5] : [5, 2]);
  });
}
