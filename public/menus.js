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
  if (route.stay === 'Keep watch') return { label:'Keep watch', detail:'Stay here instead of moving' };
  if (route.escape) return { label:'Step to ' + loc(route.x), detail:'Leave the Precipice · 1 step' };
  if (route.stay) return { label:'Stay here', detail:route.stay === 'Blocked'
    ? routes().find(r => r.block)?.block || 'The way ahead is blocked.' : route.stay };
  const { x, travel, effects, fall, catchAt, soft } = route;
  const distance = Math.abs(x - here());
  const detail = [
    distance + (distance === 1 ? ' step' : ' steps'), travel,
    ...effects.map(name => name === 'Light 6' ? 'Light 6 win' :
      (name === gname(Guide.Wanderer) ? 'The ' : '') + name + ' +1'),
    soft && pathName(Path.Ledge),
    fall && (x < 0 ? 'Empty landing +1' : 'Through empty spaces'),
    x > 0 && !slot(x) && (hand().length ? 'Offer a Guide' : 'Needs the Martyr'),
    catchAt !== null && 'The Guardian can catch you at ' + loc(catchAt),
  ].filter(Boolean).join(' · ');
  if (travel === pathName(Path.BeaconHill)) return { label:'Follow the Watchfire', detail };
  return { label:(result() === 'Dark' ? 'Fall to ' : 'Move to ') + loc(x), detail };
}
function inspectWatcher(x) {
  inspect(x, undefined, 0, true);
}
function pathFlavor(line) {
  return '<em class="pathFlavor">' + esc(line) + '</em>';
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
      (back ? 'Back' : 'Next') + '</button>';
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
              : isThreshold(x) ? 'No Guide waits here.'
              : 'A fall landing here carries you one extra step, then stops.');
  const option = !watching && pathChoices().find((r) => r.x === x);
  const tile = option && landingTile(x);
  const preview = tile && landingPreview(option);
  const back = travelerBack(owner);
  const footer = preview
    ? '<div class="pathActions">' + back + '<button type="button" class="primary" id="commitPath" aria-describedby="pathCost">' +
      esc(preview.label) + '</button></div>' : back;
  const t = x === lightLimit() ? 'The Summit' : x === -darkLimit() ? 'The Precipice' : loc(x);
  const players = s.p.flatMap((p, i) => (p.x === x ? [esc(who(i))] : [])).join(', ');
  const noKeeper = reveal && players && (k === Path.BeaconHill || k === Path.Observatory) &&
    !s.p.some((p, i) => p.x === x && canWatch(i));
  pop(
    t,
    '<div class="pathReading">' +
    (preview ? '<p class="aqua" id="pathCost">' + esc(who()) + ' · ' + esc(preview.detail) + '</p>' : '') +
    (isPath(x)
      ? reveal
        ? '<h3>' + paths[k][0] + '</h3>' + pathFlavor(paths[k][3]) + '<p>' + paths[k][1] + '</p>'
        : '<p>This Path is revealed when someone lands here.</p>'
      : !x
        ? pathFlavor(landmarkFlavor.origin)
        : pathFlavor(x > 0 ? landmarkFlavor.summit : landmarkFlavor.precipice) + '<p>' +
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
      (noKeeper ? '<p class="aqua">' + (k === Path.Observatory
        ? 'The Fool prevents everyone here from reading the sky.'
        : 'No one here can keep watch while affected by the Fool.') + '</p>' : '') +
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
  'The Fool also affects you while watching your Path under Transcendence. You cannot light the Watchfire or read the sky at Stargazer’s Point. Movement, offerings and threshold rules still apply.',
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
  const discovering = s.phase === 'discover' && hand().length > 0;
  if (travelPending() || !mayPlay() || (!discovering && !canReplaceWatcher())) return;
  const watcher = s.slot[here()];
  choose(
    'Replace the ' + gname(watcher),
    loc(here()) + ' stays guarded. Choose a companion to leave in exchange.',
    hand().map((g) => [
      'Leave the ' + gname(g) + ' · Take the ' + gname(watcher),
      () => discovering ? play('discover', s.a, g) : play('replaceWatcher', g),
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
      'Use each active ability once per turn. During a Fall, you may change the dice, leave a Guide or give one to a traveler here. Other actions return after landing or if the outcome changes. Threshold rolls are exempt.';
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
      .map(([name, effect, timing, line]) => [
        name, timing, '<div>' + pathFlavor(line) + effect + '</div>',
      ]);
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
  const start = skyward ? 'Choose a star in the sky' : 'Choose a face-down Celestial above the Paths';
  const move = skyward
    ? 'Select a highlighted island to move. Select any Path name to preview it.'
    : 'Select a highlighted Path to move. Select the <b>i</b> on a known Path to read it first.';
  pop('How to play', `
<p>Work together to leave a Guide on every Light Path and reach the Summit. One traveler can win for everyone.</p>
<p><b>At Origin</b> · ${start} to begin.</p>
<p><b>Roll both dice</b> · A Light win lets you choose a direction. A Dark win sends you toward the Precipice. Tap a glowing die to see your options.</p>
<p><b>Matching faces</b> · Stay where you are. Double ones turn all Celestials face down in place. For any other pair, reveal a Celestial.</p>
<p><b>Move</b> · ${move} Landing reveals a hidden Path.</p>
<p><b>Guides</b> · Look for Guides in Darkness. Each traveler can carry two. Select a highlighted Guide to use its ability.</p>`);
}
function historyView() {
  if (globalThis.CelestialWorld?.isSkyward?.()) return;
  pop(
    'Journey log',
    '<div class="stats">' +
      s.turn +
      ' turns · ' +
      s.stats.draws +
      ' Celestials · ' +
      s.stats.falls +
      ' extended falls · ' +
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
  if (!localGame()) return;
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
  $('localJourney').onchange = event => {
    $('localJourneyLine').textContent = journeyLines[event.target.value];
  };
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
  if (!localGame()) return;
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
  // Focus the prompt before opening the dialog so dismissal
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
