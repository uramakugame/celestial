function defaults(n) {
  return arr(n, (i) => ['Jade','Pearl','Iris','Ember'][i] || 'Traveler ' + (i + 1));
}
function diceDetail(name, status) {
  const options = mayPlay() ? diceActions().filter((a) => a.source === name) : [];
  dlgActions = [];
  return (
    (status ? '<p class="aqua">' + status + '</p>' : '') +
    join(chooseDie(options).map(([label, fn]) => button(label, fn, 'choice', true)))
  );
}
function travelerBack(i) {
  if (!Number.isInteger(i) || !s.p[i] || !window.Skyward?.guideBook) return '';
  return '<button type="button" class="travelerBack" onclick="Skyward.guideBook(' + i + ')">Back to ' +
    esc(who(i)) + '</button>';
}
// pop() clears this handler when the dialog changes. Board panning stays
// suspended while browsing Paths and travelers.
function modalStepKeys(move, axes = 'horizontal') {
  const steps = new Map([['a',-1], ['arrowleft',-1], ['d',1], ['arrowright',1]]);
  if (axes === 'both') {
    steps.set('w',-1).set('arrowup',-1).set('s',1).set('arrowdown',1);
  }
  m.onkeydown = (e) => {
    if (!m.open || e.defaultPrevented || e.isComposing || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey ||
        e.target?.isContentEditable || e.target?.matches?.('input,select,textarea,[role=textbox]')) return;
    const step = steps.get(e.key.toLowerCase());
    if (!step) return;
    e.preventDefault();
    if (!e.repeat) move(step);
  };
}
// The board's reachable tile is the sole movement control. The inspector
// can forward a deliberate click to it, but never plays a command itself.
function landingTile(x) {
  if (!window.Skyward || lesson || mainTable.hidden || !document.body.classList.contains('is-world') ||
      document.body.classList.contains('editing')) return null;
  const tile = document.querySelector('.board .tile.reachable[data-x="' + x + '"]');
  return tile && !tile.disabled && !tile.closest('[inert]') ? tile : null;
}
function landingPreview(route) {
  if (route.stay) return { label:'Stay here', detail:route.stay === 'Blocked'
    ? routes().find(r => r.block)?.block || 'The way ahead is blocked.' : route.stay };
  const { x, travel, effects, fall, catchAt, soft } = route;
  const distance = Math.abs(x - here());
  const detail = [
    distance + (distance === 1 ? ' step' : ' steps'), travel,
    ...effects.map(name => name === 'Light 6' ? 'Light 6 win' :
      (name === gname(Guide.Wanderer) ? 'The ' : '') + name + ' +1'),
    soft && pathName(Path.Ledge),
    fall && 'Through empty spaces',
    x > 0 && !slot(x) && (hand().length ? 'Offer a Guide' : 'Needs the Martyr'),
    catchAt !== null && 'The Guardian can catch you at ' + loc(catchAt),
  ].filter(Boolean).join(' · ');
  return { label:(result() === 'Dark' ? 'Fall to ' : 'Move to ') + loc(x), detail };
}
function inspectWatcher(x) {
  inspect(x, undefined, 0, true);
}
function inspect(x, owner, direction = 0, watching = false) {
  const places = boardNums();
  if (!places.includes(x)) return;
  const stepButton = (step) => {
    const back = step < 0;
    const next = places.includes(x + step) ? loc(x + step) : '';
    const hint = (back ? 'Previous Path' : 'Next Path') + (next ? ' · ' + next : '');
    return '<button type="button" data-step="' + step + '" title="' + hint +
      '" aria-keyshortcuts="' + (back ? 'W ArrowUp A ArrowLeft' : 'S ArrowDown D ArrowRight') + '"' + (next ? '' : ' disabled') + '>' +
      (back ? 'Back' : 'Next up') + '</button>';
  };
  const pager = '<div class="pathPager" role="navigation" aria-label="Browse Paths">' + stepButton(-1) +
    '<button type="button" id="allPaths">Path atlas</button>' + stepButton(1) + '</div>';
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
  const option = !watching && pathChoices().find((r) => r.x === x);
  const tile = option && landingTile(x);
  const preview = tile && landingPreview(option);
  const back = travelerBack(owner);
  const footer = preview
    ? '<div class="pathActions">' + back + '<button type="button" class="primary" id="commitPath" aria-describedby="pathCost">' +
      esc(preview.label) + '</button></div>' : back;
  const t = x === lightLimit() ? 'The Summit' : x === -darkLimit() ? 'The Precipice' : loc(x);
  const players = s.p.flatMap((p, i) => (p.x === x ? [esc(who(i))] : [])).join(', ');
  pop(
    t,
    '<div class="pathReading">' +
    (preview ? '<p class="aqua" id="pathCost">' + esc(who()) + ' · ' + esc(preview.detail) + '</p>' : '') +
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
      (!lesson && !watching && reveal && x === s.origin && isPath(x) ? diceDetail(paths[k][0], pathStatus(x)) : '') +
      (option && !preview ? '<p class="aqua">' + routeDescription(option) + '</p>' : '') +
      '<p>' +
      status +
      '</p>' +
      (slot(x) && (x>0 || s.known[x])
        ? '<h3>The '+gname(s.slot[x])+'</h3><p>'+guides[s.slot[x]][1]+' · '+guides[s.slot[x]][2]+'</p>' : '') +
      (players ? '<p class="aqua">' + players + '</p>' : '') + '</div>' + footer + pager,
  );
  if (preview) {
    const confirm = $('commitPath'), turn = s.turn, actor = s.a;
    confirm.onclick = () => {
      if (!m.open || confirm !== $('commitPath')) return;
      const choice = pathChoices().find(r => r.x === x);
      const current = choice && landingPreview(choice);
      if (turn !== s.turn || actor !== s.a || tile !== landingTile(x) ||
          current?.label !== preview.label || current?.detail !== preview.detail) {
        confirm.disabled = true;
        $('pathCost').textContent = 'This move is no longer available.';
        return;
      }
      closeDialog();
      tile.click();
    };
  }
  $('allPaths').onclick = () => window.Skyward.atlas(x, owner);
  for (const b of m.querySelectorAll('[data-step]')) {
    const step = +b.dataset.step;
    b.onclick = () => inspect(x + step, owner, step);
  }
  // Only restore a pager button after activating it directly. Shortcuts
  // always land on the new reading, including at either end of the board.
  modalStepKeys(step => inspect(x + step, owner), 'both');
  const heading = $('modalHeading');
  heading.tabIndex = -1;
  const button = m.querySelector('[data-step="' + direction + '"]');
  (button && !button.disabled ? button : heading).focus({preventScroll:true});
}
const guideNotes = [
  'The new faces replace the original roll, even if the result is worse.',
  'Opposite faces are 1 and 6, 2 and 5, or 3 and 4. Under Duality, flip both dice together, even on doubles.',
  'Keep the new result. Under Duality, the Weaver rerolls both dice together.',
  'The Guardian leaves your hand and stays on the Path where the traveler lands.',
  'If they decline, you can ask again. To pass the Shepherd itself, choose Give Guide.',
  'Volunteer the Martyr when another traveler reaches an unguarded Light space. It stays there until replaced.',
  'Movement, offerings and threshold rules still apply.',
  'You can skip a gap, but every ordinary Light Path needs a Guide before you enter the Summit.',
  'Choose two Paths on the same side. Select the first again to change your choice. Travelers and Guides stay in place.',
];
function guideInfo(k, owner) {
  pop(
    'The ' + gname(k),
    '<p class="aqua">' +
      guideReason(k, owner) +
      '</p><p><b>' +
      guides[k][1] +
      '</b> · ' +
      guides[k][2] +
      '</p><p class="muted">' +
      guideNotes[k] +
      '</p>' + travelerBack(owner),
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
      'Leave the ' + gname(g) + ' · Take the ' + gname(watcher),
      () => play('replaceWatcher', g),
    ]),
  );
}

let currentTab = 0;
function reference() {
  pop('Card collection', '<div id="catalog"></div>');
  m.classList.add('reference');
  showCards(currentTab, false);
}
function showCards(index, focus = true) {
  currentTab = index;
  if (m.open) m.scrollTop = 0;
  const tabs = ['Guides', 'Dark Paths', 'Light Paths', 'Celestials'];
  const sides = [null, 'Dark', 'Light', null];
  const side = sides[index];
  let headers, rows, note;
  if (index === 0) {
    headers = ['Guide', 'Group', 'Timing', 'Ability'];
    rows = guides.map(([name, time, effect], i) => [
      'The ' + name,
      ['Wisdom', 'Compassion', 'Will'][Math.floor(i / 3)],
      time,
      effect,
    ]);
    note =
      'Use each active ability once per turn. The Shepherd can send or request a Guide even while deciding a roll. The Fool is passive. The same timing applies at thresholds.';
  } else if (index === 3) {
    headers = ['Celestial', 'Alignment', 'Effect'];
    rows = Object.values(alignments).flat().map((i) => [
      skyname(i), alignment(i), skies[i][1],
    ]);
    note =
      'Celestials apply across the entire journey, including Origin and both thresholds. When effects conflict, active Paths take precedence over Celestials.';
  } else {
    const dark = side === 'Dark';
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
          (sides[i] ? '" data-family="' + sides[i] : '') +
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
          // Guides and Celestials have a group or alignment in their first data cell.
          '<tr data-family="' + (side || cells[0]) + '"><th scope="row">' +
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
  const skyward = window.CelestialWorld?.isSkyward?.() ?? false;
  const boardHelp = skyward ? `
<p>Choose a star above the islands to awaken a Celestial. Select a revealed symbol to read its effect. A burning star is active and a faded one is blocked.</p>
<p>Select a traveler’s row or press 1 through 4 to open their Guide book. Switch travelers with the portraits, A and D, or the left and right arrow keys. Select a highlighted Guide card to use its ability. The camera stays with the traveler you last viewed. Select the pin to choose which hand G opens.</p>
<p>Use the layout button beside Travelers to switch between one row, a grid and a stack. On desktop, drag the heading to move the panel. Double-click the heading to reset its position.</p>
<p>Each light above a traveler is one Guide they carry. Lost travelers have none, Guided travelers have one and Attuned travelers have two. A jewel over a Path marks a waiting Guide. Violet jewels watch Dark Paths and gold jewels watch Light Paths. Select the jewel or its name to inspect the Path without moving.</p>
<p>Click the journey name at the upper left to open the Path atlas. W or A moves back, and S or D moves forward. The arrow keys work too. Press Enter to open the selected Path. Use the same keys or the buttons below the card to browse. Select Path atlas to return to the list. If you came from a Guide book, the button at the bottom takes you back to that traveler.</p>
<p>Available actions appear above the main turn button. The camera widens to show your options. Select a highlighted island or its ring to move. A numbered label like Light I moves you directly to an undiscovered Path. To preview a known Path, select its name below the island or press I while the destination has keyboard focus. The preview shows how far you’ll travel and any required offering. Choose the move button to proceed or close the preview to keep deciding.</p>
<p>Press M to see the whole journey. Origin, the Summit and the Precipice start face up. Faint circles mark undiscovered Paths. Landing reveals a Path and any Guide waiting there. Leaping over one leaves it face down.</p>
<p>Drag to turn and scroll to zoom. Right-drag, Shift-drag or use WASD to pan. Select the moon or sun to view a threshold. Double-click the board or press F to focus the active traveler. V opens cinematic view. J opens the journal and Escape opens the menu.</p>` : `
<p>Choose a face-down Celestial above the Paths to begin. Select a revealed card to read its effect.</p>
<p>Each numbered token marks a traveler. Check their Guides beside their name. Select a highlighted Guide or die to use an ability.</p>
<p>Choose a highlighted Path card to move. The arrow shows the distance and a star marks a move that uses the Wanderer. Select the <b>i</b> on a revealed destination to inspect it. You can also use the left and right arrow keys to browse destinations and Enter to move.</p>`;
  pop(
    'How to play',
    `
<p>Leave a Guide at every Light Path, offer the last one at the Summit and win the Enlightenment Roll. One to four people lead four travelers in token order. Any one traveler can win or lose for the entire group.</p>
<details open><summary>Reading the board</summary>${boardHelp}</details>
<details open><summary>On your turn</summary>
<p>Roll both dice. Tap a glowing die to see which Guide, Path or Celestial can change it. Choose an effect to use it. You may pick up, leave or swap Guides while deciding the roll. The result updates as your hand changes. Select a highlighted Path to move. Finish your landing choices, then choose End turn.</p>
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
<p><b>Light win</b> · The Wanderer and a Light 6 can each add one step either way. Choose a longer route directly on the board to use the Wanderer. Sunrise Pass and Radiance can each add one toward Light. Choose your total distance from your starting space. A star marks the Wanderer. You may cross empty Light spaces, but you must offer a Guide if you land on one. If blocked you may stay.</p>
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
<p class="muted">${online
    ? 'Open the room menu to change your view. Other players keep their own view.'
    : 'Local games support Undo. Use ' + (skyward ? 'Practice' : 'Playtest') +
      ' to try a separate game. Choose Return to journey to resume your game.'}</p>`,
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
function localSeats(count, extra) {
  return travelerSeats(arr(count, i => i), extra);
}
function setup() {
  if (online || lesson) return;
  const count = s.localPlayers?.length ?? s.p.length;
  const extra = s.localExtra ?? 0;
  pop(
    'New journey',
    '<p>Name the four travelers in turn order.</p>' +
      journeyField('localJourney', s.journey) + viewPicker() + '<label>Players ' +
      select(
        'count',
        [
          [1, '1 player'],
          [2, '2 players'],
          [3, '3 players'],
          [4, '4 players'],
        ],
        count,
      ) +
      '</label>' +
      '<label id="extraRow">Who leads two? ' +
      select('localExtra', arr(3, (i) => [i, 'Player ' + (i + 1)]), extra) +
      '</label><div id="travelerFields">' +
      join(
        defaults(4).map(
          (name, i) =>
            '<label id="row' + i + '" style="--traveler:' + colors[i] + '">' +
            '<span><span id="owner' + i + '"></span><small id="ordinal' + i + '"></small></span>' +
            '<input maxlength="18" id="name' + i + '" placeholder="' + name +
            '" value="' + esc(s.p[i]?.name ?? name) + '"></label>',
        ),
      ) +
      '</div><p class="muted">' +
      (practice
        ? 'This replaces only your practice table.'
        : recovery
          ? 'The old save will be backed up first.'
          : 'This replaces your current journey.') +
      '</p><button class="primary" onclick="newJourney()">' +
      (practice ? 'Start practice' : 'Start journey') +
      '</button>',
  );
  // Keep the four names in turn order. Only the people controlling them change.
  $('count').value = String(count);
  $('localExtra').value = String(extra);
  $('count').onchange = $('localExtra').onchange = () => {
    const people = +$('count').value;
    $('extraRow').hidden = people !== 3;
    const led = Array(people).fill(0);
    localSeats(people, +$('localExtra').value).forEach((id, i) => {
      $('owner' + i).textContent = 'Player ' + (id + 1);
      $('ordinal' + i).textContent = people === 4 ? '' : 'Traveler ' + (++led[id]);
    });
  };
  $('count').onchange();
}
function newJourney() {
  if (online || lesson) return;
  const names = defaults(4).map((fallback, i) => $('name' + i).value.trim() || fallback);
  const players = arr(+$('count').value, i => 'Player ' + (i + 1));
  closeDialog();
  if (recovery && !practice) archiveSave();
  historyStack = [];
  window.Skyward?.unpin();
  const extra = +$('localExtra').value;
  fresh(names, $('localJourney').value);
  s.localPlayers = players;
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
