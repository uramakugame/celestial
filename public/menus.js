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
        : '<p>This Path is revealed when someone lands here.</p>'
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
    'Opposite faces are 1 and 6, 2 and 5, or 3 and 4. Under Duality, flip both dice together, even on doubles.',
    'Keep the new result. Under Duality, the Weaver rerolls both dice together.',
    'The Guardian leaves your hand and catches another player at the first empty Dark landing.',
    'The traveler you ask chooses which Guide to send. If they decline, you can ask again. Use Give Guide to pass the Shepherd itself.',
    'When another player enters an unguarded Light location, its owner can volunteer the Martyr. It stays until replaced.',
    'The Fool also silences helpful effects. Movement, offerings and threshold rules still apply.',
    'A destination marked ✦ adds one step on top of all other bonuses. You can skip a gap. Every ordinary Light Path needs a Guide before you enter the Summit.',
    'Select a revealed Path on the board, then a second on the same side. Select the first again to change your choice. Players and Guides stay in place.',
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
  const closeCard = !lesson && mayPlay() && canQuiet() && s.revealed.includes(k);
  pop(
    skyname(k),
    '<p>' +
      (skies[k]?.[1] || 'No Celestial is active.') +
      '</p>' +
      diceDetail(skyname(k), skyStatus(k)) +
      (closeCard ? button('Quiet ' + skyname(k), () => play('quiet', s.spread.indexOf(k)), 'choice', true) : '') +
      '<p>Pairs of 2–6 reveal a card. Communion lets you quiet a revealed card instead. Double ones turn all Celestials face down in place, even at a threshold.</p><h3>Revealed · ' +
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
      'Use each active ability once per turn. The Shepherd can send or request a Guide even while deciding a roll. The Fool is passive. The same timing applies at thresholds.';
  } else if (index === 3) {
    headers = ['Celestial', 'Alignment', 'Duration', 'Effect'];
    rows = Object.values(alignments).flat().map((i) => [
      skyname(i), alignment(i), 'Persistent', skies[i][1],
    ]);
    note =
      'Celestials apply across the entire journey, including Origin and both thresholds. When effects conflict, active Paths take precedence over Celestials.';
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
<p><b>Matching faces</b> · Stay where you are. Double ones turn all Celestials face down in place. For any other pair, reveal a Celestial. Communion lets you quiet one instead. Matching faces come before bonuses for everyone, even at a threshold.</p>
<p><b>Different faces</b> · Count the Guides in your hand. Lost (none) adds 1 to Dark. Guided (one) gives no bonus. Attuned (two) adds 1 to Light. Higher wins unless Reversal is active.</p>
<p><b>Balance</b> · Different die faces with equal totals usually mean you stay in place. Mercy’s Well and Harmony each give a Light win. The Fault Line gives a Dark win.</p>
<p><b>Card effects</b> · Apply compatible effects together. When effects conflict, active Paths take precedence over Celestials.</p>
<p><b>Light wins</b> · Choose one step in either direction. If the Light die shows 6, you may add a step either way. Movement bonuses stack. A voluntary descent can stop on an empty Dark space.</p>
<p><b>Fall</b> · A Dark win forces one step toward Dark. You can still use eligible abilities. Select the highlighted destination to commit, even when there’s only one.</p>
<p><b>Hard Fall</b> · If Dark wins outright with a 6 showing on the Dark die, fall two steps. Use the final faces after all rerolls and flips. A 5 with a bonus, double sixes and threshold tests don’t qualify. After either fall, you may manage Guides and use available abilities before ending your turn.</p></details>
<details><summary>Starting the journey</summary>
<p>In Departure and Awakening, each traveler starts with one Guide. In Transcendence, everyone starts Lost and all nine Guides wait in Darkness.</p>
<p>Everyone starts at Origin. Only Origin, the Summit and the Precipice are face up. Land on a Path to reveal it and any waiting Guide. Skipped Paths stay hidden. Once revealed, a Path stays visible to everyone.</p>
<p>Anyone can enter Origin without a Guide. Celestials apply here from the first roll.</p></details>
<details><summary>Guides and cooperation</summary>
<p>Carry up to two Guides per traveler. Swap a companion with the Guide watching your space as often as you like. Every occupied Light space must stay guarded. In Darkness you can pick up a waiting Guide if you have room, or leave one at an empty location to catch a fall.</p>
<p><b>Give Guide</b> · On your turn, give a Guide to a willing traveler on your space, including Origin. They need room in hand. You may give before rolling, while deciding a roll or after landing. Changing your hand can change the result. Isolation blocks giving, requesting and offering the Martyr.</p>
<p><b>The Shepherd</b> · At those same times, send another Guide or request one across any distance. The traveler you ask chooses which Guide to send or declines. Once a Guide changes hands through the Shepherd, its ability is spent for the turn. With Transcendence, even a Lost traveler can ask through a watching Shepherd.</p>
<p><b>The Hidden Valley</b> · You cannot receive Guides here, even through the Shepherd. You may swap with the watching Guide. The Martyr can still watch the Valley as you enter or another Light Path as you leave.</p>
<p><b>Using Guides</b> · Each active ability works once per turn, even if you exchange Guides. You can give the Shepherd itself through Give Guide.</p>
<p><b>Helping someone</b> · The Guardian can catch a traveler at the first empty Dark landing after counting forced steps. The Martyr can volunteer to watch a Light destination. Their owner decides whether to help.</p>
<p><b>Transcendence</b> · Use the Guide watching your space without taking it. Your status stays the same. While at the Temple of Silence, you cannot invoke carried or watching Guides. The Guardian and Martyr must leave someone’s hand to intervene.</p>
<p><b>The Fool</b> · Ignore helpful and harmful Path and Celestial effects while traveling with the Fool. A watching Fool does the same while Transcendence reaches you. Hand bonuses and the need for a Guide on a Light landing still apply.</p></details>
<details><summary>Travel and discovery</summary>
<p><b>Light win</b> · The Wanderer and a Light 6 can each add one step either way. Sunrise Pass and Radiance can each add one toward Light. Choose your total distance from your starting space. A star marks the Wanderer. You may cross empty Light spaces, but you must offer a Guide if you land on one. If blocked you may stay.</p>
<p><b>Retrace</b> · On a Light win, you may travel toward Dark along a continuous stretch of discovered spaces, even through Origin. If the Light space directly behind you has no Guide, you can return across the gap to the nearest lower guided Light space or Origin. That return uses the whole move.</p>
<p><b>Temple of Return</b> · On a Light win from Origin or Light, you can go directly to a revealed, guided Temple, even across gaps. This takes your entire move and unlocks only that destination.</p>
<p><b>Beacon Hill</b> · Once per turn while standing here, even on arrival, call a willing traveler from deeper in Darkness, including the Precipice. They bring their companions. You keep your move. The Fool and Eclipse block the call.</p>
<p><b>Falls</b> · Glass Ridge and Undertow each add one required step to a Fall or Hard Fall. Count all required steps first. From Origin, a Hard Fall with Undertow reaches Dark III. If it’s empty, the Guardian can catch you there.</p>
<p>Empty Light spaces drop you to the next Guide or Origin. Empty Dark spaces drop you to the next waiting Guide or the Precipice. The Ledge lets you stop after the required steps.</p>
<p><b>The Architect</b> · Once per turn, even after arrival, select two revealed Paths on the same side of the board to swap them. Ongoing effects change immediately. Completed rolls stand. Travelers and watching Guides stay in place.</p></details>
<details><summary>Thresholds</summary>
<p>Every ordinary Light Path must have a Guide before anyone enters the Summit. You can place the final Guide on the Summit as you enter. End your turn. On your next turn, Light brings Enlightenment to everyone. Dark sends you back one space.</p>
<p>At the Precipice, you can swap, take or leave a Guide. Face the Abyss Roll on the turn after arrival. Dark brings the Abyss. Light returns you one space toward Origin.</p>
<p>At either threshold, matching faces change the sky and keep you here until your next turn. On Balance, you stay here unless Harmony gives you a Light win. Celestials, Guides and hand bonuses still apply. Movement bonuses cannot extend a test. You may manage Guides after stepping back.</p></details>
<details><summary>Celestials and dice timing</summary>
<p>Shuffle the Celestials once at setup and reveal one to begin. Each revealed card stays in effect until quieted. Double ones bring Quiet Skies. Turn all Celestials face down in place. Remember their positions to awaken them again. Hallowed Grove blocks Dark Celestials, including Eclipse. Sunless Court blocks Light Celestials.</p>
<p><b>Benevolence</b> · ${skies[Sky.Benevolence][1]} Sunless Court blocks Benevolence.</p>
<p><b>Harmony</b> · ${skies[Sky.Harmony][1]}</p>
<p><b>Communion</b> · When you could reveal a card, you may quiet a face-up Celestial instead, including Communion itself. Select the card and choose Quiet. It turns face down in place. You can do this even if all twelve are revealed.</p>
<p><b>Duality</b> · Rerolls and flips affect both dice. Providence still requires a Light 1. Under Duality the Alchemist can flip double sixes to double ones for Quiet Skies, or double ones to reveal a Celestial.</p>
<p><b>The Observatory</b> · While someone stands here, any traveler revealing a Celestial selects two face-down cards. Awaken one and return the other face down. If only one remains, reveal it as usual. Decide whether to use Communion before looking.</p>
<p><b>Oppression</b> · If your first roll shows a Light 6, even on double sixes, press Reroll Light before taking any other action. Under Duality, reroll both dice. Oppression only triggers once.</p>
<p><b>Shrine of Vows</b> · Neither die can be rerolled or flipped here, including by Oppression. Hand bonuses, Reversal and abilities unrelated to changing dice still work.</p>
<p><b>The Weeping Willow</b> · With different faces, add 1 to Light. This stacks with Attuned for a total of +2. Only a 6 showing on the die grants extra movement.</p>
<p><b>The Rampart</b> · Stay on a Dark win if either die shows 6. Under Reversal, Light 6 and Dark 2 can give you that choice.</p>
<p><b>The Alchemist</b> · Without Duality, flip only the higher face before bonuses, even under Reversal. Matching faces prevent a flip.</p>
<p>Tap a highlighted die to see every applicable effect. The Weaver can reroll either die. Echo Cave lets you reroll Dark. Each optional reroll works once per turn. A reroll can give the same face.</p></details>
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
  // Focus the first Celestial before opening the dialog so dismissal
  // restores keyboard control without bringing up the music early.
  if (!practice) openingPending = true;
  render();
  journeyAudio.play(turnCues(null, s));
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
