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
        ? 'Everyone can enter Equilibrium without a Guide. Celestials apply here, including on the first roll.'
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
  const t = !x ? 'Equilibrium' : x === 5 ? 'The Summit' : x === -5 ? 'The Precipice' : loc(x);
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
            ? 'All five Light locations must be guarded. Win the Enlightenment Roll here to win together.'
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
    'Give before rolling or after resolving the roll. You can send a Guide you just picked up. Give the Shepherd itself only through Give Guide.',
    'When another player enters an unguarded Light location, its owner can volunteer the Martyr. It stays until replaced.',
    'The Fool also silences helpful effects. Movement, offerings and threshold rules still apply.',
    'A destination marked ✦ adds one step on top of all other bonuses. You can skip a gap, but all five positions must be guarded to face Enlightenment.',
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
      '<p>Guided doubles of 2–6 reveal another card. Double ones reshuffle all twelve. Neither applies at a threshold.</p><h3>Revealed · ' +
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
      'Use each Guide once per turn. The Shepherd can send repeatedly before rolling or after resolving the roll. The Fool is passive. The same timing applies at thresholds.';
  } else if (index === 3) {
    headers = ['Celestial', 'Alignment', 'Duration', 'Effect'];
    rows = Object.values(alignments).flat().map((i) => [
      skyname(i), alignment(i), 'Persistent', skies[i][1],
    ]);
    note =
      'Celestials apply across the entire journey, including Equilibrium and both thresholds. Threshold ties never change the sky.';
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
<p>Guide all five Light spaces and win the roll at the Summit. One to four people control four travelers. Take turns in token order. Two people alternate. With three people, one leads the first and third travelers. A single player’s victory or defeat ends the journey for everyone.</p>
<details open><summary>On your turn</summary>
<p>Roll both dice. Tap a marked Guide or die to use its ability. Select a highlighted Path to move, or its information icon to inspect it. On a Guided tie, select a face-down Celestial directly. Finish any landing choices, then choose End turn.</p>
<p>Pick up, leave or swap Guides where allowed, even while deciding the roll. Changing companions can change a pending result. Completed moves and automatic rerolls stand.</p>
<p><b>Light wins</b> · Choose one step in either direction. Only a Light win lets the Wanderer add a step, even if you choose to head toward Dark. A voluntary descent can stop on an empty space.</p>
<p><b>Dark wins</b> · Descend automatically when no decisions remain. If you still have options, tap the highlighted Path to accept the result. The Rampart and the Ledge can give you a choice. In Darkness, fall through empty locations until a Guide catches you or you reach the Precipice.</p>
<p><b>Hard Fall</b> · Finish any dice changes first. If Dark wins outright with a 6 showing on the Dark die and you descend, your turn ends on landing. The Guardian can still catch you. You cannot pick up, leave, swap, use or give Guides on arrival. A 6 with a bonus counts. A 5 with a bonus, double sixes and threshold tests are exempt.</p>
<p><b>Matching dice</b> · If Guided, stay here. Double ones clear the sky and other doubles draw a Celestial. If Lost, resolve a Dark win. Some cards override these outcomes.</p></details>
<details><summary>Guides and cooperation</summary>
<p>Each of the four travelers starts with one unique Guide. Five more await in Darkness. When you lead several travelers, each keeps a separate hand.</p>
<p>In a private lobby, the person who controls the recipient responds to a gift. The owners of the Martyr and Guardian decide whether to help. If you control both travelers, you make both decisions.</p>
<p>Carry up to two. Zero means Lost, one means Guided, and two means Attuned. Both Guided and Attuned players can awaken Celestials.</p>
<p><b>When to give</b> · Give before rolling or after resolving the roll, including after an ordinary fall or rescue. Giving pauses while you decide the roll. A Hard Fall ends your turn on landing.</p>
<p><b>Give Guide</b> · Only the active player gives. Both players must agree and the recipient needs room. Give on the same space, including Equilibrium. Communion extends your reach to any distance. Isolation blocks gifts and the Martyr.</p>
<p><b>The Shepherd</b> · During those same times, repeatedly send another Guide you carry to any player with room. You may send a Guide you just picked up. To give the Shepherd itself, choose Give Guide.</p>
<p><b>Using Guides</b> · Active abilities work once per turn, except the Shepherd. Picking a Guide back up never refreshes an ability you used. The Guardian can catch someone else at the first empty Dark landing after counting their steps. The Martyr can volunteer to watch another player’s Light destination.</p>
<p><b>Transcendence</b> · Use a Guide watching your location without taking it. You stay Lost if your hand is empty. The Guardian and Martyr need to leave someone’s hand to intervene.</p>
<p><b>The Fool</b> · While the Fool accompanies you, ignore helpful and harmful Path and Celestial effects, including the Hermitage and the Temple of Silence. A watching Fool does the same while Transcendence reaches you. You still need a Guide to enter an unguarded Light location.</p></details>
<details><summary>Travel and discovery</summary>
<p>Swap a companion with a Guide watching your space as often as you like. Every occupied Light space must stay guarded. The Hermitage prevents receiving a Guide.</p>
<p>In Darkness you can also pick up a waiting Guide if you have room, or leave a companion at an empty location to catch another traveler. You may leave your last Guide and become Lost. You can climb through empty Dark spaces.</p>
<p>Everyone can enter Equilibrium without a Guide. It has no Path effect of its own. Celestials apply here from the first roll, and Guided ties can change the sky.</p>
<p>On a Dark win, fall through empty Light locations to the next watching Guide or Equilibrium. On a Light win, you may step either way and must place a Guide if you land on an empty Light location. If blocked you may stay. Longer moves can skip gaps, but you must fill every gap before the final test.</p><p><b>Movement bonuses stack.</b> Start with one step. Glass Ridge and Undertow each force one extra step on a Dark win. Other bonuses are optional. For example, on a Light win with Duality and the Wanderer, choose one, two or three steps. Sunrise Pass can add a fourth toward Light. You stop at a threshold. Select the glowing Path to move. The arrow shows the distance and a star marks the Wanderer.</p>
<p><b>Falls</b> · Count required steps first. If you reach a gap, fall to the next waiting Guide or the end of that side. Duality only applies on a Light win, even when you choose to descend. From Dark I with Undertow, you must reach Dark III. If III is empty and you fall, the Guardian can catch you only at III. If III has a Guide, stop there.</p>
<p>Each side uses four of its eight Paths. Arriving reveals the card. The Architect can swap two revealed Paths on one side once per turn, even after arrival. Ongoing effects change immediately. The swap never repeats a roll or changes a vow already made. Players and Guides stay in place.</p></details>
<details><summary>Thresholds</summary>
<p>Reach Light V with a Guide on all five Light locations. You may place the last one when entering. End your turn. Roll for Enlightenment on your next turn. A Light win brings Enlightenment. Dark returns you to Light IV.</p>
<p>At Dark V, you may swap, take or leave a Guide. After a Hard Fall, wait until your next turn to do so. Face the Abyss Roll on the turn after arrival. Dark brings the Abyss. Light returns you to Dark IV.</p>
<p>All Celestials and Guides keep their usual conditions. A threshold tests the dice without a movement choice, so movement bonuses cannot extend it. The Shepherd can send Guides, and Transcendence lets you call on the watching Guide.</p>
<p>Guided ties count as Light. Lost ties count as Dark. This includes double ones. A threshold tie never changes the sky. Returning to IV reveals the location and its watcher. You can still manage Guides before ending your turn.</p></details>
<details><summary>Celestials and dice timing</summary>
<p>Choose a face-down Celestial to start. Reveal subsequent cards in place. All effects stack until Quiet Skies reshuffles the full spread. If all are revealed, further draws leave the sky unchanged. No automatic changes each round. A Path that changes a tie takes priority over the sky. Hallowed Grove blocks Dark Celestials, including Eclipse. Sunless Court blocks Light Celestials.</p>
<p><b>Harmony</b> · Rerolls and flips affect both dice. Providence still requires a Light 1 and rerolls both dice. The Alchemist flips both dice to their opposite faces, even on doubles. If Guided, you can turn double sixes into double ones for Quiet Skies, or flip double ones to reveal a Celestial. Path bonuses and threshold tie rules still apply.</p>
<p>The Narrow Gate and Oppression each reroll a Light 6 once. If both apply, the Gate goes first. If Light is still 6, Oppression rerolls it again. Keep the third result, even a 6. Under Harmony, Dark rolls again each time too. You can then use the Seer or other optional dice abilities without triggering these rerolls again.</p>
<p>At the Rampart, you may stay on a Dark win if either die shows 6. Under Reversal, for example, Light 6 and Dark 2 give you that choice.</p>
<p>Without Harmony, the Alchemist may flip only the higher die, even under Reversal. Compare the faces showing before bonuses. Matching faces leave the Alchemist unable to act. If another effect rerolls a die, compare the new faces.</p>
<p>Tap a highlighted die to see every applicable effect. The Weaver can reroll either die. Providence lets you reroll a Light 1. Echo Cave lets you reroll Dark. The Crossroads lets a Lost player reroll both. Each optional Path or Celestial reroll works once per turn, independently of your Guide. A reroll can give the same face. Add numerical bonuses last and compare totals. Use the final result to check for a tie. Reversal makes the lower total win.</p></details>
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
    '<p>Four travelers start with one Guide each. Pass this device between turns or play all four yourself.</p><label>Players ' +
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
  fresh(travelerNames(players, travelerSeats(players.map((p) => p.id), extra)));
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
