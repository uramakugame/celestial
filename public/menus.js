function defaults(n) {
  return arr(n, (i) => 'Player ' + (i + 1));
}
function load() {
  try {
    s = JSON.parse(localStorage.getItem(saveKey));
  } catch (e) {}
  if (!s) fresh(defaults(4));
  s.rollNotes ??= [];
  // A saved 0.7 turn may already have spent a reroll under the old location name.
  const formerNames = { Refuge: pathName(1), Solace: pathName(7) };
  s.rerolled = s.rerolled.map((name) => formerNames[name] ?? name);
  s.rollNotes = s.rollNotes.map((note) => note.replace(/^Trial\b/, pathName(9)));
  render();
}
function diceDetail(name, status) {
  const options = diceActions().filter((a) => a.source === name);
  dlgActions = [];
  return (
    (status ? '<p class="aqua">' + status + '</p>' : '') +
    join(chooseDie(options).map(([label, fn]) => button(label, fn, 'primary', true)))
  );
}
function inspect(x) {
  const k = at(x),
    reveal = s.seen[x],
    status =
      x === 0
        ? 'Everyone can enter Equilibrium. Turns starting here ignore Celestial effects. Guided ties can still change the sky.'
        : slot(x)
          ? x > 0
            ? 'The ' + gname(s.slot[x]) + ' watches here until another Guide replaces it.'
            : s.known[x]
              ? 'The ' + gname(s.slot[x]) + ' can catch the next fall.'
              : 'A hidden Guide can catch you here.'
          : 'This space is empty. ' +
            (x > 0
              ? 'Someone must relinquish a Guide to enter.'
              : 'Forced falls continue through it unless you reach the threshold.');
  const t = !x ? 'Equilibrium' : x === 5 ? 'The Summit' : x === -5 ? 'The Precipice' : loc(x);
  const players = s.p
    .filter((p) => p.x === x)
    .map((p) => esc(p.name))
    .join(', ');
  pop(
    t,
    (isPath(x)
      ? reveal
        ? '<h3>' + paths[k][0] + '</h3><p>' + paths[k][1] + '</p>'
        : '<p>The Path is revealed on arrival.</p>'
      : !x
        ? ''
        : '<p>' +
          (x > 0
            ? 'All five Light locations must be guarded. Win the Enlightenment Roll here to win together.'
            : 'You must face an Abyss Roll here, even when no Guide remains. A Dark win ends the game for everyone.') +
          '</p>') +
      (x === s.origin && isPath(x) ? diceDetail(paths[k][0], pathStatus(x)) : '') +
      '<p>' +
      status +
      '</p>' +
      (players ? '<p class="aqua">' + players + '</p>' : ''),
  );
}
function guideInfo(k, owner) {
  const notes = [
    'Use the Seer after rolling. You must keep the new pair.',
    'Compare the faces showing before bonuses or Reversal. Opposite faces are 1 and 6, 2 and 5, or 3 and 4.',
    'The new face replaces the old face.',
    'The Guardian leaves your hand and catches another player at the first empty Dark landing.',
    'This ability cannot send the Shepherd itself. You can still give the Shepherd through Share Guides.',
    'When another player enters an unguarded Light location, its owner can volunteer the Martyr. It stays until replaced.',
    'Invoke the Hermit before rolling. The Temple of Silence blocks this ability unless you ignore the Path with Benevolence first.',
    'A destination marked Wanderer adds one step on top of all other bonuses. You can skip a gap, but all five positions must be guarded to face Enlightenment.',
    'You need two revealed ordinary Paths on one side. Players and Guides stay in place.',
  ];
  pop(
    'The ' + gname(k),
    '<p class="aqua">' +
      guideReason(k, owner) +
      '</p><p><b>' +
      guides[k][1] +
      '</b> · ' +
      guides[k][2] +
      '</p><p class="muted">' +
      notes[k] +
      '</p>',
  );
}
function skyDetails(k = s.sky) {
  pop(
    skyname(k),
    '<p>' +
      (skies[k]?.[1] || 'No Celestial is active.') +
      '</p>' +
      diceDetail(skyname(k), skyStatus(k)) +
      '<p>Guided doubles of 2–6 reveal another card. Double ones reshuffle all twelve. Neither applies at a threshold.</p><h3>Revealed · ' +
      s.revealed.length +
      ' / 12</h3>' +
      join(
        s.revealed.map(
          (i) =>
            '<p><b>' + skyname(i) + '</b> · ' + skies[i][1] + ' <small>' + skyStatus(i) + '</small></p>',
        ),
      ),
  );
}
function watcherMenu() {
  if (!canReplaceWatcher()) return;
  const watcher = s.slot[here()];
  choose(
    'Replace the ' + gname(watcher),
    loc(here()) + ' stays guarded. Choose a companion to leave in exchange.',
    hand().map((g) => [
      'Leave ' + gname(g) + ' · Take ' + gname(watcher),
      () => changeState(() => replaceWatcher(g)),
    ]),
  );
}

let currentTab = 0;
function reference() {
  pop('Card reference', '<div id="catalog"></div>');
  m.classList.add('reference');
  showCards(currentTab, false);
}
function showCards(index, focus = true) {
  currentTab = index;
  const tabs = ['Guides', 'Dark Paths', 'Light Paths', 'Celestials'];
  let headers, rows, note;
  if (index === 0) {
    headers = ['Guide', 'Group', 'Timing', 'Ability'];
    rows = guides.map(([name, time, effect], i) => [
      name,
      ['Wisdom', 'Compassion', 'Will'][Math.floor(i / 3)],
      time,
      effect,
    ]);
    note =
      'One of each Guide. Use each eligible Guide once per turn. Threshold tests allow dice abilities.';
  } else if (index === 3) {
    headers = ['Celestial', 'Alignment', 'Duration', 'Effect'];
    rows = skies.map(([name, effect], i) => [name, alignment(i), 'Persistent', effect]);
    note =
      'Guided doubles change the sky. Double ones clear it. Equilibrium and threshold rolls ignore its effects.';
  } else {
    const dark = index === 1;
    headers = ['Path', 'Timing', 'Effect'];
    rows = paths
      .slice(dark ? 0 : 8, dark ? 8 : 16)
      .map(([name, effect, timing]) => [name, timing, effect]);
    note =
      'Four of eight Paths are dealt. ' +
      (dark ? 'The Precipice is the Dark threshold.' : 'The Summit is the Light threshold.');
  }
  $('catalog').innerHTML =
    '<div role="tablist" aria-label="Card types">' +
    join(
      tabs.map(
        (t, i) =>
          '<button role="tab" id="tab' +
          i +
          '" aria-selected="' +
          (i === index) +
          '" tabindex="' +
          (i === index ? 0 : -1) +
          '" aria-controls="cardPanel" onclick="showCards(' +
          i +
          ')">' +
          t +
          '</button>',
      ),
    ) +
    '</div><div id="cardPanel" role="tabpanel" aria-labelledby="tab' +
    index +
    '"><p class="muted">' +
    note +
    '</p><div class="cardScroll"><table><thead><tr>' +
    join(headers.map((h) => '<th scope="col">' + h + '</th>')) +
    '</tr></thead><tbody>' +
    join(
      rows.map(
        ([name, ...cells]) =>
          '<tr><th scope="row">' +
          name +
          '</th>' +
          join(cells.map((c) => '<td>' + c + '</td>')) +
          '</tr>',
      ),
    ) +
    '</tbody></table></div></div>';
  $('catalog').querySelector('[role=tablist]').onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    showCards(
      e.key === 'Home' ? 0 : e.key === 'End' ? 3 : (index + (e.key === 'ArrowLeft' ? 3 : 1)) % 4,
    );
  };
  if (focus) $('tab' + index).focus();
}
function rules() {
  pop(
    'How to play',
    `
<p>Build a shared route to Enlightenment. You each move your own token. A single player’s victory or defeat ends the journey for everyone.</p>
<details open><summary>On your turn</summary>
<p>On your turn, you may give a Guide you carry to another player on your space, including Equilibrium. Both players must agree and the recipient needs a free slot. Choose Share Guides before rolling or after resolving your turn, before pressing End turn.</p>
<p><b>Light wins</b> · Choose one step in either direction. A voluntary descent can stop on an empty space.</p>
<p><b>Dark wins</b> · Move toward Dark. If you land in Darkness, fall through empty locations until a waiting Guide catches you or you reach the Precipice.</p>
<p><b>Matching dice</b> · If Guided, stay here. Double ones clear the sky and other doubles draw a Celestial. If Lost, resolve a Dark win. Some cards override these outcomes.</p></details>
<details><summary>Guides and cooperation</summary>
<p>Four unique Guides start with the players. Two players get two each. With three players, one randomly receives a second. With four, everyone gets one. Five more await in Darkness.</p>
<p>Carry up to two. Zero means Lost, one means Guided, and two means Attuned. Both Guided and Attuned players can awaken Celestials.</p>
<p>Communion lets you give Guides across any distance before rolling. The Shepherd can send another Guide anywhere before or after rolling. You may give the Shepherd through Share Guides. Isolation blocks sharing and the Martyr. Equilibrium ignores Celestials. You cannot share during a threshold roll.</p>
<p>Use each Guide once per turn at its stated time. Your companion stays with you. The Guardian and Martyr can intervene on another turn. The Guardian may catch another traveler on the first empty Dark landing after counting movement bonuses. Transfers and the Martyr require the owner’s consent. Transcendence lets you use the Guide here without taking it or changing Lost status. Abilities that require giving away the watching Guide cannot be used. The Hermit’s protection lasts all turn even when borrowed. Before rolling or at turn end, you may swap a companion with the Guide on your Light or Dark location as often as you like. This keeps the location guarded and uses no ability. The Hermitage prevents receiving a Guide.</p></details>
<details><summary>Travel and discovery</summary>
<p>On arrival at any Dark location, take the waiting Guide, leave it, or swap one companion for it, even with a full hand. You can climb out through empty Dark locations. Everyone can enter Equilibrium. Turns starting here ignore Celestial effects. Guided ties can still change the sky.</p>
<p><b>Leave a Guide here</b> · Before your roll or at turn end, you may leave a companion face up on your current empty Dark location. That Guide can catch a future fall and rejoin a player. You can leave your last Guide and become Lost. Placing and swapping do not use your Guide ability.</p>
<p>On a Dark win, fall through empty Light locations to the next watching Guide or Equilibrium. On a Light win, you may step either way and must place a Guide if you land on an empty Light location. If blocked you may stay. Longer moves can skip gaps, but you must fill every gap before the final test.</p><p><b>Movement bonuses stack.</b> Start with one step. Glass Ridge and Undertow each force one extra step on a Dark win. Other bonuses are optional. For example, on a Light win with Duality and the Wanderer, choose one, two or three steps. Sunrise Pass can add a fourth toward Light. You stop at a threshold. A forced fall through empty spaces happens after counting steps. If several routes reach the same location, the game saves the Wanderer whenever possible.</p>
<p>Each side uses four of its eight Paths. Arriving reveals the card. Its effect governs turns that start there. The Architect swaps the cards alone.</p></details>
<details><summary>Thresholds</summary>
<p>Reach Light V with a Guide on all five Light locations. You may place the last one when entering. End your turn. Roll for Enlightenment on your next turn. A Light win brings Enlightenment. Dark returns you to Light IV.</p>
<p>At Dark V, you may swap, take or leave a waiting Guide. End your turn and roll for survival on your next turn. If the location is empty, you may leave a Guide before the first survival roll. Dark brings the Abyss. Light returns you to Dark IV.</p>
<p>Both tests ignore Paths and Celestials. Use each dice Guide once per attempt. A Lost tie counts as Dark. A Guided tie counts as Light, even double ones. Neither changes the sky. A return to IV never triggers a landing effect.</p></details>
<details><summary>Celestials and dice timing</summary>
<p>Choose a face-down Celestial to start. Reveal subsequent cards in place. All effects stack until Quiet Skies reshuffles the full spread. If all are revealed, further draws leave the sky unchanged. No automatic changes each round. A Path that changes a tie takes priority over the sky. Hallowed Grove blocks Dark Celestials, including Eclipse. Sunless Court blocks Light Celestials.</p>
<p>The Narrow Gate and Oppression each reroll a Light 6 once. If both apply, the Gate goes first. If Light is still 6, Oppression rerolls it again. Keep the third result, even a 6. Dark stays the same. You can then use the Seer or other optional dice abilities without triggering these rerolls again.</p>
<p>At the Rampart, you may stay on a Dark win if either die shows 6. Under Reversal, for example, Light 6 and Dark 2 give you that choice.</p>
<p>The Alchemist may flip only the higher die, even under Reversal. Compare the faces showing before bonuses. Matching faces leave the Alchemist unable to act. If another effect rerolls a die, compare the new faces.</p>
<p>Tap a highlighted die to see every applicable effect. The Weaver can reroll either die. Providence lets you reroll a Light 1. Echo Cave lets you reroll Dark. The Crossroads lets a Lost player reroll both. Each optional Path or Celestial reroll works once per turn, independently of your Guide. A reroll can give the same face. Add numerical bonuses last and compare totals. Use the final result to check for a tie. Reversal makes the lower total win.</p></details>
<p class="muted">Click a Path to inspect it. Undo steps back one choice. Playtest offers fixed rolls and practice situations. This table saves on this device when the browser permits it.</p>`,
  );
}
function historyView() {
  pop(
    'Journey log',
    '<div class="stats">' +
      s.turn +
      ' turns · ' +
      s.stats.draws +
      ' Celestials · ' +
      s.stats.falls +
      ' long falls · ' +
      s.stats.tests +
      ' thresholds</div>' +
      join(s.log.map(([i, t]) => '<p><b>' + i + '</b> &nbsp; ' + esc(t) + '</p>')),
  );
}
function select(id, a, v) {
  return (
    '<select id="' +
    id +
    '">' +
    join(
      a.map(
        ([key, name]) =>
          '<option value="' + key + '" ' + (key === v ? 'selected' : '') + '>' + esc(name) + '</option>',
      ),
    ) +
    '</select>'
  );
}
function setup() {
  pop(
    'New journey',
    '<p>Play together at this table. Four Guides start with the group and five wait in Darkness.</p><label>Players ' +
      select(
        'count',
        [
          [2, '2 players'],
          [3, '3 players'],
          [4, '4 players'],
        ],
        s.p.length,
      ) +
      '</label>' +
      join(
        defaults(4).map(
          (name, i) =>
            '<label id="row' +
            i +
            '">' +
            tokenForSetup(i) +
            '<input maxlength="18" id="name' +
            i +
            '" value="' +
            esc(s.p[i]?.name || name) +
            '"></label>',
        ),
      ) +
      '<p class="muted">Starting a new journey replaces this game.</p><button class="primary" onclick="newJourney()">Start journey</button>',
  );
  $('count').onchange = () => {
    for (let i = 0; i < 4; i++) $('row' + i).hidden = i >= +$('count').value;
  };
  $('count').onchange();
}
function tokenForSetup(i) {
  return '<span style="color:' + colors[i] + '">Player ' + (i + 1) + '</span>';
}
function newJourney() {
  const names = arr(+$('count').value, (i) => $('name' + i).value.trim() || 'Player ' + (i + 1));
  closeDialog();
  historyStack = [];
  fresh(names);
  render();
}
function lab() {
  const r = arr(6, (i) => [i + 1, i + 1]),
    before = s.phase === 'before',
    after = s.phase === 'after';
  pop(
    'Playtest',
    '<p>Try a decision, then use Undo to return to your game.</p>' +
      (before || after
        ? '<h3>Dice</h3><div class="flex wrap">Light ' +
          select('ld', r, 5) +
          ' Dark ' +
          select('dd', r, 2) +
          '<button onclick="forceRoll()">' +
          (after ? 'Replace dice' : 'Roll this pair') +
          '</button></div>'
        : '<p class="muted">Set dice before a roll or before accepting it.</p>') +
      (before && !s.test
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
      '<h3>Jump to a situation</h3><p class="muted">Each preset stages a new position with the same players and all nine unique Guides. Undo restores your previous turn.</p><div class="controls">' +
      join(
        [
          'Light IV · final climb',
          'Dark fall · survival',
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
          pathName(9) + ' + Oppression',
          pathName(5) + ' + Reversal',
          'Meet on Light I',
        ].map((v, i) => '<button onclick="preset(' + i + ')">' + v + '</button>'),
      ) +
      '</div>',
  );
}
function forceRoll() {
  let d = [+$('ld').value, +$('dd').value];
  changeState(() => {
    log('Playtest · selected dice ' + d.join(' / '));
    if (path() === 13 && s.declared === null) s.declared = -1;
    roll(d);
  }, true);
}
function overrideSky(k) {
  resetSpread(k);
}
function setSky() {
  let k = +$('event').value;
  changeState(() => {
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
  changeState(() => {
    const first = hand()[0];
    for (let p of s.p) if (p.h.includes(k)) p.h[p.h.indexOf(k)] = first;
    for (let x of nums) if (s.slot[x] === k) s.slot[x] = first;
    hand()[0] = k;
    s.declared = null;
    log('Playtest · ' + gname(k) + ' accompanies ' + who() + '.');
  });
}
function preset(i) {
  changeState(() => {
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
    if (i === 1) {
      giveTo(0, 4);
      giveTo(1, 2);
      Object.assign(s.slot, { 1: 6, 2: 7, 3: 3, 4: 5, '-5': 1 });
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
    if (i === 4) {
      giveTo(0, 1);
      giveTo(1, 3);
      s.slot[-3] = 0;
      Object.assign(s.slot, { 1: 6, 2: 4, 3: 7, 4: 2, 5: 5 });
      s.p[1].h.push(8);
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
    if (i === 10) {
      me().x = -2;
      giveTo(0, 7, 4);
      giveTo(1, 6);
      Object.assign(s.slot, { 1: 8, '-1': 0 });
      overrideSky(8);
    }
    if (i === 11) {
      me().x = 4;
      giveTo(0, 7);
      giveTo(1, 3);
      Object.assign(s.slot, { 1: 2, 2: 6, 3: 1, 4: 4 });
      overrideSky(4);
    }
    if (i === 12) {
      me().x = -1;
      giveTo(0, 2);
      giveTo(1, 4);
      Object.assign(s.slot, { 1: 6, 2: 1 });
      overrideSky(3);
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
      s.map[-1] = 7;
      overrideSky(3);
    }
    if (i === 16) {
      me().x = 1;
      s.map[1] = 9;
      giveTo(0, 7);
      giveTo(1, 4);
      s.slot[1] = 6;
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
    for (let n of nums) if ((n > 0 && slot(n)) || s.p.some((p) => p.x === n)) s.seen[n] = true;
    let rest = arr(9, (j) => j).filter(
      (g) => !s.p.some((p) => p.h.includes(g)) && !Object.values(s.slot).includes(g),
    );
    for (let x = -5; x < 0 && rest.length; x++) if (!slot(x)) s.slot[x] = rest.shift();
    for (let p of s.p.slice(1)) while (rest.length && p.h.length < 2) p.h.push(rest.shift());
    begin();
    log('Playtest position · Undo to return.');
    if (i === 16) return;
    if (i === 17) return roll([6, 4, 6, 2]);
    if (i === 18) return roll([6, 2]);
    if (i === 19) return roll([5, 2]);
    if (i >= 12) roll(i === 13 ? [6, 2] : [1, 5]);
    else if (i !== 5 && i !== 8)
      roll([6, 7].includes(i) ? [3, 3] : [1, 4, 9, 11].includes(i) ? [2, 5] : [5, 2]);
  });
}
m.addEventListener('click', (e) => {
  const r = m.getBoundingClientRect();
  if (
    e.target === m &&
    (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
  )
    closeDialog();
});
load();
