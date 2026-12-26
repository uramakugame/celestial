function defaults(n) {
  return arr(n, (i) => 'Player ' + (i + 1));
}
function diceDetail(name, status) {
  const options = mayPlay() ? diceActions().filter((a) => a.source === name) : [];
  dlgActions = [];
  return (
    (status ? '<p class="aqua">' + status + '</p>' : '') +
    join(chooseDie(options).map(([label, fn]) => button(label, fn, 'choice', true)))
  );
}
function inspect(x) {
  const k = at(x),
    reveal = s.seen[x],
    status =
      x === 0
        ? 'Everyone can enter Origin without a Guide. Celestials apply here, including on the first roll.'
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
  const option = pathChoices().find((r) => r.x === x);
  const t = x === lightLimit() ? 'The Summit' : x === -darkLimit() ? 'The Precipice' : loc(x);
  const players = s.p.flatMap((p, i) => (p.x === x ? [esc(who(i))] : [])).join(', ');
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
            ? 'Every Light Path needs a Guide before you enter. Offer a Guide here if needed. Win the Enlightenment Roll on a later turn.'
            : 'You must face an Abyss Roll here, even when no Guide remains. A Dark win ends the game for everyone.') +
          '</p>') +
      (x === s.origin && isPath(x) ? diceDetail(paths[k][0], pathStatus(x)) : '') +
      (option ? '<p class="aqua">' + routeDescription(option) + '</p>' : '') +
      '<p>' +
      status +
      '</p>' +
      (players ? '<p class="aqua">' + players + '</p>' : ''),
  );
}
function guideInfo(k, owner) {
  const notes = [
    'Use the Seer after rolling. You must keep the new pair.',
    'Opposite faces are 1 and 6, 2 and 5, or 3 and 4. Under Harmony, flip both dice together, even on doubles.',
    'Keep the new result. Under Harmony, the Weaver rerolls both dice together.',
    'The Guardian leaves your hand and catches another player at the first empty Dark landing.',
    'Send one Guide per turn, before rolling or after resolving the roll. You can send a Guide you just picked up. Give the Shepherd itself only through Give Guide.',
    'When another player enters an unguarded Light location, its owner can volunteer the Martyr. It stays until replaced.',
    'The Fool also silences helpful effects. Movement, offerings and threshold rules still apply.',
    'A destination marked ✦ adds one step on top of all other bonuses. You can skip a gap. Every ordinary Light Path needs a Guide before you enter the Summit.',
    'Swap two revealed ordinary Paths on one side at any time on your turn, including after arrival or at a threshold. Players and Guides stay in place.',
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
      '<p>Matching faces of 2–6 reveal another card. Double ones reshuffle all twelve. This applies to every traveler, even at a threshold.</p><h3>Revealed · ' +
      s.revealed.length +
      ' / 12</h3>' +
      join(
        s.revealed.map(
          (i) =>
            '<p><b>' +
            skyname(i) +
            '</b> · ' +
            skies[i][1] +
            ' <small>' +
            skyStatus(i) +
            '</small></p>',
        ),
      ),
  );
}
function watcherMenu() {
  if (!mayPlay() || !canReplaceWatcher()) return;
  const watcher = s.slot[here()];
  choose(
    'Replace the ' + gname(watcher),
    loc(here()) + ' stays guarded. Choose a companion to leave in exchange.',
    hand().map((g) => [
      'Leave ' + gname(g) + ' · Take ' + gname(watcher),
      () => play('replaceWatcher', g),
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
  if (m.open) m.scrollTop = 0;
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
      'Use each active ability once per turn. The Shepherd can send one companion before rolling or after resolving the roll. The Fool is passive. The same timing applies at thresholds.';
  } else if (index === 3) {
    headers = ['Celestial', 'Alignment', 'Duration', 'Effect'];
    rows = Object.values(alignments).flat().map((i) => [
      skyname(i), alignment(i), 'Persistent', skies[i][1],
    ]);
    note =
      'Celestials apply across the entire journey, including Origin and both thresholds. Matching faces can change the sky anywhere.';
  } else {
    const dark = index === 1;
    headers = ['Path', 'Timing', 'Effect'];
    rows = paths
      .slice(dark ? 0 : 8, dark ? 8 : 16)
      .map(([name, effect, timing]) => [name, timing, effect]);
    note =
      ((dark ? darkLimit() : lightLimit()) === 9 ? 'All eight Paths are dealt. ' : 'Four of eight Paths are dealt. ') +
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
          join(cells.map((c, i) => '<td data-label="' + headers[i + 1] + '">' + c + '</td>')) +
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
<p>Leave a Guide at every Light Path, offer the last one at the Summit and win the Enlightenment Roll. One to four people lead four travelers in token order. Any one traveler can win or lose for the entire group.</p>
<details open><summary>On your turn</summary>
<p>Roll both dice. Tap a marked Guide or die to use an ability. You may pick up, leave or swap Guides while deciding the roll. The result updates as your hand changes. Select a highlighted Path to move. Finish your landing choices, then choose End turn.</p>
<p><b>Matching faces</b> · Stay where you are. Double ones clear the sky. For any other pair, select a face-down Celestial. Matching faces come before bonuses for everyone, even at a threshold.</p>
<p><b>Different faces</b> · Count the Guides in your hand. Lost (none) adds 1 to Dark. Guided (one) gives no bonus. Attuned (two) adds 1 to Light. Higher wins unless Reversal is active.</p>
<p><b>Balance</b> · When different faces reach equal totals, stay here and keep the sky. Mercy’s Well turns Balance into a Light win. The Fault Line turns it into a Dark win.</p>
<p><b>Light wins</b> · Choose one step in either direction. If the Light die shows 6, you may add a step either way. Movement bonuses stack. A voluntary descent can stop on an empty Dark space.</p>
<p><b>Dark wins</b> · Descend automatically when no choices remain. To accept a pending fall, tap the highlighted Path. Count forced steps first, then fall through gaps. The Rampart and the Ledge can give you a choice.</p>
<p><b>Hard Fall</b> · If Dark wins outright with a 6 showing on the Dark die and you descend, your turn ends on landing. The Guardian can still catch you. A 6 with a bonus counts. A 5 with a bonus, double sixes and threshold tests are exempt.</p></details>
<details><summary>Journey length</summary>
<p>Lengths count Dark spaces first and Light spaces second, including both thresholds. At 5/5 or 5/9, each traveler starts with one Guide. Five more wait in Darkness. At 9/9, everyone starts Lost and all nine Guides wait in Darkness.</p>
<p>Each side uses four or eight shuffled Paths, revealed as you arrive. All travelers start at Origin, which anyone can enter without a Guide. Celestials apply here from the first roll.</p></details>
<details><summary>Guides and cooperation</summary>
<p>Carry up to two Guides per traveler. Swap a companion with the Guide watching your space as often as you like. Every occupied Light space must stay guarded. In Darkness you can pick up a waiting Guide if you have room, or leave one at an empty location to catch a fall.</p>
<p><b>Give Guide</b> · Only the active player gives. Give before rolling or after resolving the roll, including after an ordinary fall or rescue. The recipient must agree and have room. Give on the same space, including Origin. Communion extends your reach to any distance. Isolation blocks gifts and the Martyr. The Hermitage prevents receiving a Guide.</p>
<p><b>Using Guides</b> · Each active ability works once per turn, even if you exchange Guides. The Shepherd may send one other companion any distance when gifts are allowed. You can give the Shepherd itself through Give Guide.</p>
<p><b>Helping someone</b> · The Guardian can catch a traveler at the first empty Dark landing after counting forced steps. The Martyr can volunteer to watch a Light destination. Their owner decides whether to help.</p>
<p><b>Transcendence</b> · Use the Guide watching your space without taking it. Your status stays the same. The Guardian and Martyr must leave someone’s hand to intervene.</p>
<p><b>The Fool</b> · Ignore helpful and harmful Path and Celestial effects while traveling with the Fool. A watching Fool does the same while Transcendence reaches you. Hand bonuses and the need for a Guide on a Light landing still apply.</p></details>
<details><summary>Travel and discovery</summary>
<p><b>Light win</b> · The Wanderer, Duality and a Light 6 can each add one step either way. Sunrise Pass and Radiance can each add one toward Light. Choose your total distance from your starting space. A star marks the Wanderer. You may cross empty Light spaces, but you must offer a Guide if you land on one. If blocked you may stay.</p>
<p><b>Retrace</b> · On a Light win, you may travel toward Dark along a continuous stretch of discovered spaces, even through Origin. If the Light space directly behind you has no Guide, you can return across the gap to the nearest lower guided Light space or Origin. That return uses the whole move.</p>
<p><b>Temple of Return</b> · On a Light win from Origin or Light, you can go directly to a revealed, guided Temple, even across gaps. This takes your entire move and unlocks only that destination.</p>
<p><b>Beacon Hill</b> · Once per turn while standing here, even after arriving, you may call one willing traveler from anywhere in Darkness, including the Precipice. Their companions travel with them. The Guides on the board stay in place.</p>
<p><b>Falls</b> · Glass Ridge and Undertow each force an extra step. On landing, fall through empty Light locations to the next Guide or Origin. In Darkness, fall to the next waiting Guide or the Precipice. From Dark I with Undertow, the required landing is Dark III. If it’s empty the Guardian can catch you there.</p>
<p><b>The Architect</b> · Swap two revealed Paths on one side once per turn, even after arrival. Ongoing effects change immediately. Completed rolls stand. Travelers and watching Guides stay in place.</p></details>
<details><summary>Thresholds</summary>
<p>Every ordinary Light Path must have a Guide before anyone enters the Summit. You can place the final Guide on the Summit as you enter. End your turn. On your next turn, Light brings Enlightenment to everyone. Dark sends you back one space.</p>
<p>At the Precipice, you can swap, take or leave a Guide. After a Hard Fall, wait until your next turn. Face the Abyss Roll on the turn after arrival. Dark brings the Abyss. Light returns you one space toward Origin.</p>
<p>At either threshold, matching faces change the sky as usual. Balance leaves the sky unchanged. In both cases, stay here and try again on your next turn. Celestials, Guides and hand bonuses still apply. Movement bonuses cannot extend a test. You may manage Guides after stepping back.</p></details>
<details><summary>Celestials and dice timing</summary>
<p>Choose a face-down Celestial to begin. All revealed cards stay active until Quiet Skies reshuffles the spread. If all twelve are revealed, further draws leave the sky unchanged. Hallowed Grove blocks Dark Celestials, including Eclipse. Sunless Court blocks Light Celestials.</p>
<p><b>Harmony</b> · Rerolls and flips affect both dice. Providence still requires a Light 1. Under Harmony the Alchemist can flip double sixes to double ones for Quiet Skies, or double ones to reveal a Celestial.</p>
<p><b>The Narrow Gate and Oppression</b> · Each rerolls a Light 6 once. If both apply, the Gate goes first. If Light is still 6, Oppression rerolls it again. Keep the third result. Under Harmony, reroll Dark each time too. Optional changes come afterward.</p>
<p><b>Shrine of Vows</b> · Neither die can be rerolled or flipped here, including by Oppression. Hand bonuses, Reversal and abilities unrelated to changing dice still work.</p>
<p><b>The Rampart</b> · Stay on a Dark win if either die shows 6. Under Reversal, Light 6 and Dark 2 can give you that choice.</p>
<p><b>The Alchemist</b> · Without Harmony, flip only the higher face before bonuses, even under Reversal. Matching faces prevent a flip.</p>
<p>Tap a highlighted die to see every applicable effect. The Weaver can reroll either die. Echo Cave lets you reroll Dark. The Crossroads lets a Lost traveler reroll both. Each optional reroll works once per turn. A reroll can give the same face.</p></details>
<p class="muted">Use the information icon on a highlighted Path to inspect it. Local games support Undo and a separate Playtest table. A private lobby keeps the group synchronized. Refresh in the same tab to reconnect.</p>`,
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
          '<option value="' +
          key +
          '" ' +
          (key === v ? 'selected' : '') +
          '>' +
          esc(name) +
          '</option>',
      ),
    ) +
    '</select>'
  );
}
function setup() {
  if (online || lesson) return;
  pop(
    'New journey',
    '<p>Pass this device between turns or play all four travelers yourself.</p>' +
      journeyField('localJourney', s.journey) + '<label>Players ' +
      select(
        'count',
        [
          [1, '1 player · all four travelers'],
          [2, '2 players · two each'],
          [3, '3 players · one leads two'],
          [4, '4 players'],
        ],
        s.localPlayers?.length ?? s.p.length,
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
            esc(s.localPlayers ? s.localPlayers[i] ?? name : s.p[i]?.name ?? name) +
            '"></label>',
        ),
      ) +
      '<label id="extraRow">Who leads two? ' +
      select('localExtra', arr(3, (i) => [i, 'Player ' + (i + 1)]), s.localExtra ?? 0) +
      '</label><p class="muted">' +
      (practice
        ? 'This replaces only your practice table.'
        : recovery
          ? 'The old save will be backed up first.'
          : 'This replaces your current journey.') +
      '</p><button class="primary" onclick="newJourney()">' +
      (practice ? 'Start practice' : 'Start journey') +
      '</button>',
  );
  $('localJourney').onchange = (event) => {
    $('localJourneyHint').textContent = journeyHint(event.target.value);
  };
  $('count').onchange = () => {
    $('extraRow').hidden = +$('count').value !== 3;
    for (let i = 0; i < 4; i++) $('row' + i).hidden = i >= +$('count').value;
  };
  $('count').onchange();
}
function tokenForSetup(i) {
  return '<span style="color:' + colors[i] + '">Player ' + (i + 1) + '</span>';
}
function newJourney() {
  if (online || lesson) return;
  const names = arr(+$('count').value, (i) => $('name' + i).value.trim() || 'Player ' + (i + 1));
  closeDialog();
  if (recovery && !practice) archiveSave();
  historyStack = [];
  const players = names.map((name, id) => ({ name, id }));
  const extra = +$('localExtra').value;
  fresh(travelerNames(players, travelerSeats(players.map((p) => p.id), extra)), $('localJourney').value);
  s.localPlayers = names;
  s.localExtra = extra;
  render();
  focusDecision();
  if (!practice) showOpening();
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
