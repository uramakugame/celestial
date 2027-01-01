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
  if (route.thresholdReturn === 'Descend') return { label:routeDescription(route), detail:route.thresholdReturn };
  if (route.thresholdReturn === 'Escape') return { label:'Step to ' + loc(route.x), detail:'Escape' };
  if (s.test && route.travel === pathName(Path.BeaconHill)) return { label:'Follow the Beacon', detail:'Escape' };
  if (route.stay) return { label:'Stay here', detail:route.stay === 'Blocked'
    ? blockedPathHint() : route.stay };
  const { x, travel, effects, catchAt } = route;
  const distance = Math.abs(x - here());
  // The last empty step is already in the destination. Show the same
  // breakdown as the turn tray instead of adding it to the total twice.
  const steps = result() === 'Dark' ? [fallSummary(effects, route)] : [
    distance + (distance === 1 ? ' step' : ' steps'), travel,
    ...effects.map(name => name === 'Light 6' ? 'Light 6 win' :
      name === skyname(Sky.Radiance) ? 'Quiet Radiance +1' :
      (name === gname(Guide.Wanderer) ? 'The ' : '') + name + ' +1'),
  ];
  const detail = [
    ...steps,
    x > 0 && !slot(x) && hand().length > 0 && 'Offer a Guide',
    catchNotice(route),
    catchAt !== null && 'The Guardian can catch you at ' + loc(catchAt),
  ].filter(Boolean).join(' · ');
  if (travel === pathName(Path.BeaconHill)) return { label:'Follow the Beacon', detail };
  if (veiledThreshold(x)) return { label:result() === 'Dark' ? 'Fall here' : 'Move here', detail };
  return { label:(result() === 'Dark' ? 'Fall to ' : 'Move to ') + loc(x), detail };
}
function inspectWatcher(x) {
  if (!slot(x) || (lesson && isThreshold(x))) return;
  if (veiledThreshold(x) || (x < 0 && !s.known[x]) || window.CelestialWorld?.arrivingAt?.(x)) return;
  const k = s.slot[x];
  pop('The ' + gname(k), guideReading(k));
}
function pathFlavor(line) {
  return '<em class="pathFlavor">' + esc(line) + '</em>';
}
// The rules commit a move before Skyward animates it. Only a first visit
// is veiled, and only until the traveler's final footfall.
function pathDiscovered(x) {
  return isPath(x) ? !!s.seen[x] && !window.CelestialWorld?.arrivingAt?.(x) : !veiledThreshold(x);
}
function pathHeading(x) {
  if (veiledThreshold(x)) return '???';
  if (x === lightLimit()) return 'The Summit';
  if (x === -darkLimit()) return 'The Precipice';
  if (!isPath(x) || !pathDiscovered(x)) return loc(x);
  return pathName(at(x));
}
function unseenEndLabel(x) {
  return x < 0 ? 'Unseen Dark destination' : 'Unseen Light destination';
}
function pathGuideDetails(k) {
  return '<h3>The ' + gname(k) + '</h3><p>' + guides[k][1] + ' · ' + guides[k][2] + '</p>';
}
function watchingGuide(x) {
  if (!x || !slot(x) || (x < 0 && !s.known[x]) || window.CelestialWorld?.arrivingAt?.(x)) return '';
  const k = s.slot[x];
  return '<p>The ' + gname(k) + ' watches over this Path.</p>' + pathGuideDetails(k);
}
const unseenPathText = x => x > 0 ? 'A guide must be offered to step here.' : 'This Path is revealed when a traveler lands here.';
const unseenPrecipiceText = 'There’s something ominous about this place…';
function pathReadingMarkup(x, cost) {
  // Keep legal movement available without exposing the destination before landing.
  if (veiledThreshold(x)) {
    const hint = x < 0 ? unseenPrecipiceText : 'The mist clears when a traveler arrives.';
    return '<p>' + hint + '</p>' + cost;
  }
  const skyward = window.CelestialWorld?.isSkyward?.();
  if (skyward && isThreshold(x)) {
    return pathFlavor(x > 0 ? landmarkFlavor.summit : landmarkFlavor.precipice) + watchingGuide(x);
  }
  const k = at(x),
    reveal = isPath(x) ? pathDiscovered(x) : s.seen[x],
    status =
      x === 0
        ? 'No Guide can watch over this Path.'
        : slot(x)
          ? x > 0
            ? 'The ' + gname(s.slot[x]) + ' watches here until another Guide replaces it.'
            : s.known[x]
              ? 'The ' + gname(s.slot[x]) + ' can catch the next fall.'
              : 'A hidden Guide can catch you here.'
          : 'No Guide watches over this Path.';
  const players = window.CelestialWorld?.arrivingAt?.(x) ? '' : s.p.flatMap((p, i) => (p.x === x ? [esc(who(i))] : [])).join(', ');
  const noKeeper = reveal && players && (k === Path.BeaconHill || k === Path.Observatory) &&
    !s.p.some((p, i) => p.x === x && canWatch(i));
  return (
    (isPath(x)
      ? reveal
        ? pathFlavor(paths[k][3]) + '<p>' + paths[k][1] + '</p>'
        : '<p>' + unseenPathText(x) + '</p>'
      : !x
        ? pathFlavor(landmarkFlavor.origin)
        : pathFlavor(x > 0 ? landmarkFlavor.summit : landmarkFlavor.precipice) + '<p>' +
          (x > 0
            ? 'Every Light Path needs a Guide before you enter. Offer a Guide here if needed. Win the Enlightenment Roll on a later turn.'
            : 'You must face an Abyss Roll here, even when no Guide remains. A Dark win ends the game for everyone.') +
          '</p>') +
      (!lesson && !architectPick && reveal && x === s.origin && isPath(x) ? diceDetail(paths[k][0], pathStatus(x)) : '') +
      cost +
      (!skyward || !x || (reveal && !slot(x)) ? '<p>' + status + '</p>' : '') +
      (skyward && reveal ? watchingGuide(x) : '') +
      (!skyward && slot(x) && (x>0 || s.known[x])
        ? pathGuideDetails(s.slot[x]) : '') +
      (noKeeper ? '<p class="aqua">' + (k === Path.Observatory
        ? 'No one here is watching the stars.'
        : 'No one here can keep watch.') + '</p>' : '') +
      (players ? '<p class="aqua">' + players + '</p>' : '')
  );
}
function inspect(x, owner, direction = 0) {
  const places = visibleBoardNums();
  if (!places.includes(x)) return;
  const stepButton = (step) => {
    const back = step < 0;
    const dest = x + step;
    const next = !places.includes(dest) ? '' : veiledThreshold(dest) ? unseenEndLabel(dest) : loc(dest);
    const hint = (back ? 'Previous Path' : 'Next Path') + (next ? ' · ' + next : '');
    return '<button type="button" data-step="' + step + '" aria-label="' + hint +
      '" aria-keyshortcuts="' + (back ? 'W ArrowUp A ArrowLeft' : 'S ArrowDown D ArrowRight') + '"' + (next ? '' : ' disabled') + '>' +
      (back ? 'Back' : 'Next') + '</button>';
  };
  const pager = '<div class="pathPager" role="navigation" aria-label="Browse Paths">' + stepButton(-1) +
    '<button type="button" id="allPaths">Atlas</button>' + stepButton(1) + '</div>';
  const option = pathChoices().find((r) => r.x === x);
  const tile = option && landingTile(x);
  const preview = tile && landingPreview(option);
  const back = travelerBack(owner);
  const cost = preview ? '<p class="aqua" id="pathCost">' + esc(who()) + ' · ' + esc(preview.detail) + '</p>'
    : option ? '<p class="aqua">' + (veiledThreshold(x) ? landingPreview(option).detail : routeDescription(option)) + '</p>' : '';
  const footer = preview
    ? '<div class="pathActions">' + back + '<button type="button" class="primary" id="commitPath">' +
      esc(preview.label) + '</button></div>' : back;
  pop(pathHeading(x), '<div class="pathReading">' + pathReadingMarkup(x, cost) + '</div>' + footer + pager);
  if (preview) {
    const confirm = $('commitPath'), turn = s.turn, actor = s.a;
    if ($('pathCost')) confirm.setAttribute('aria-describedby', 'pathCost');
    confirm.onclick = () => {
      if (!m.open || confirm !== $('commitPath')) return;
      const choice = pathChoices().find(r => r.x === x);
      const current = choice && landingPreview(choice);
      if (turn !== s.turn || actor !== s.a || tile !== landingTile(x) ||
          current?.label !== preview.label || current?.detail !== preview.detail) {
        confirm.disabled = true;
        ($('pathCost') || confirm).textContent = 'This move is no longer available.';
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
  heading.dataset.reading = String(x);
  if (veiledThreshold(x)) {
    heading.setAttribute('aria-label', unseenEndLabel(x));
    heading.style.color = x < 0 ? 'var(--lilac)' : 'var(--gold)';
  }
  heading.tabIndex = -1;
  const button = m.querySelector('[data-step="' + direction + '"]');
  (button && !button.disabled ? button : heading).focus({preventScroll:true});
}
const guideNotes = [
  'The new faces replace the original roll, even if the result is worse.',
  'Opposite faces are 1 and 6, 2 and 5, or 3 and 4.',
  'Keep the new result.',
  'The Guardian leaves your hand and stays on the Path where the traveler lands.',
  'If they decline, you can ask again. To pass the Shepherd itself, choose Give Guide.',
  'Volunteer the Martyr when another traveler reaches an unguarded Light space. It stays there until replaced.',
  'You still move and offer Guides as usual.',
  'You may pass over an unguarded space.',
  'Choose two Paths on the same side. Select the first again to change your choice. Travelers and Guides stay in place.',
];
function guideReading(k) {
  return '<p><b>' + guides[k][1] + '</b> · ' + guides[k][2] + '</p><p class="muted">' + guideNotes[k] + '</p>';
}
function guideInfo(k, owner) {
  pop('The ' + gname(k),
    '<p class="aqua">' + guideReason(k, owner) + '</p>' + guideReading(k) + travelerBack(owner));
}
function skyDetails(k = s.sky) {
  const closeCard = !lesson && mayPlay() && canQuiet(k) && s.revealed.includes(k);
  pop(
    skyname(k),
    (skyFlavor[k] ? pathFlavor(skyFlavor[k]) : '') + '<p>' +
      (skies[k]?.[1] || 'No Celestial is active.') +
      '</p>' +
      diceDetail(skyname(k), skyStatus(k)) +
      (k === Sky.Benevolence && !closeCard && benevolencePrompt()
        ? button('Benevolence', askBenevolence, 'choice', true) : '') +
      (closeCard ? button('Quiet ' + skyname(k), () => play('quiet', s.spread.indexOf(k)), 'choice', true) : ''),
  );
}
// A Guide picker borrows the camera until its dialog closes, including
// native Escape. Each new hand or recipient replaces the previous choices.
function openGuideDialog(title, content) {
  pop(title, content);
  m.addEventListener('close', window.CelestialWorld.layout, {once: true});
}
function renderGuideChoices(row, choices, {guard, navigate = true} = {}) {
  const buttons = choices.map(({label, guide, icon, spoken, onSelect}, i) => {
    const button = window.CelestialControls.choice({
      label, spoken: spoken || label,
      icon: guide == null ? icon : sigil(guide),
      onSelect() {
        // A remote answer or a different portrait can replace a row mid-click.
        if (m.open && m.contains(button) && (!guard || guard())) onSelect();
      },
    });
    if (navigate) button.dataset.way = String(i);
    return button;
  });
  row.replaceChildren(...buttons);
  window.CelestialWorld.layout();
  // The portrait picker owns A/D and moves focus to the selected traveler.
  if (navigate) focusChoiceHeading();
}
function chooseGuideToLeave(label, commit) {
  openGuideDialog('Which guide will you leave?',
    '<div id="watcherChoice" class="wayChoices" role="group" aria-label="' + esc(label) + '"></div>');
  renderGuideChoices($('watcherChoice'), hand().map(guide => ({
    label: 'The ' + gname(guide), guide, onSelect: () => commit(guide),
  })));
}
function watcherMenu() {
  const discovering = s.phase === 'discover' && hand().length > 0;
  if (travelPending() || !mayPlay() || (!discovering && !canReplaceWatcher())) return;
  const watcher = s.slot[here()];
  const exchange = g => discovering ? play('discover', s.a, g) : play('replaceWatcher', g);
  if (hand().length === 1) return exchange(hand()[0]);
  if (window.CelestialWorld?.isSkyward?.())
    return chooseGuideToLeave('Swap with the ' + gname(watcher), exchange);
  choose(
    'Replace the ' + gname(watcher),
    loc(here()) + ' stays guarded. Choose a companion to leave in exchange.',
    hand().map((g) => [
      'Leave the ' + gname(g) + ' · Take the ' + gname(watcher),
      () => exchange(g),
    ]),
  );
}

let currentTab = 0;
const selectedCardTab = () => lesson ? lesson.cardTab ?? 0 : currentTab;
const collectionSides = ['Neutral', 'Dark', 'Light', null];
function reference() {
  pop('Card collection', '<div id="catalog"></div>');
  m.classList.add('reference');
  showCards(selectedCardTab(), false);
}
// Alphabetize the displayed rows without changing the deal or saved card IDs.
const byCardName = ([a], [b]) => a.replace(/^The /, '').localeCompare(b.replace(/^The /, ''), 'en');
function collectionTable(index) {
  // All hands and identified watchers are public. Paths stay revealed, even
  // after a swap. Do not read the hidden deal from a local game.
  const companions = new Set(s.p.flatMap(p => p.h));
  const places = new Set();
  const stars = collectedSkies();
  for (const x of boardNums()) {
    const arriving = window.CelestialWorld?.arrivingAt?.(x);
    if (isPath(x) && pathDiscovered(x)) places.add(at(x));
    if (slot(x) && (x > 0 || (s.known[x] && !arriving))) companions.add(s.slot[x]);
  }

  // Use the ordinary effect until every other card named by the longer
  // wording is also in this journey's collection.
  const side = collectionSides[index];
  let headers, rows;
  if (index === 0) {
    headers = ['Guide', 'Timing', 'Ability'];
    rows = [guideFamilies.Wisdom, guideFamilies.Will, guideFamilies.Compassion].flatMap(group =>
      group.filter(id => companions.has(id))
        .map(id => ['The ' + gname(id), side, guides[id][1], guides[id][3] ?? guides[id][2]])
        .sort(byCardName),
    );
  } else if (index === 3) {
    headers = ['Celestial', 'Effect'];
    const complete = {
      [Sky.Isolation]: companions.has(Guide.Martyr),
    };
    rows = [alignments.Dark, alignments.Neutral, alignments.Light].flatMap(group =>
      group.filter(id => stars.has(id))
        .map(id => {
          const [name, effect, detail] = skies[id];
          return [name, alignment(id), complete[id] === false ? effect : detail ?? effect];
        })
        .sort(byCardName),
    );
  } else {
    headers = ['Path', 'Timing', 'Effect'];
    const complete = {
      [Path.BeaconHill]: companions.has(Guide.Fool),
      [Path.Observatory]: companions.has(Guide.Fool),
      [Path.TempleOfSilence]: stars.has(Sky.Transcendence),
    };
    rows = paths.flatMap(([name, effect, timing, , detail], id) =>
      places.has(id) && (id < 8) === (side === 'Dark')
        ? [[name, side, timing, complete[id] === false ? effect : detail ?? effect]] : [],
    ).sort(byCardName);
  }
  return '<thead><tr>' +
    join(headers.map((h) => '<th scope="col">' + h + '</th>')) +
    '</tr></thead><tbody>' +
    join(
      rows.map(
        // Keep alignment as row metadata, outside the visible columns.
        ([name, family, ...cells]) =>
          '<tr data-family="' + family + '"><th scope="row">' +
          name +
          '</th>' +
          join(cells.map((c, i) => '<td data-label="' + headers[i + 1] + '">' + c + '</td>')) +
          '</tr>',
      ),
    ) +
    '</tbody>';
}
// Other players can discover cards while this dialog is open. Keep its
// tabs, keyboard focus and scroll container in place during room updates.
function refreshCollection() {
  if (!m.classList.contains('reference')) return;
  const table = $('catalog').querySelector('table');
  const html = collectionTable(selectedCardTab());
  if (table.innerHTML !== html) table.innerHTML = html;
}
function showCards(index, focus = true) {
  if (lesson) lesson.cardTab = index;
  else currentTab = index;
  if (m.open) m.scrollTop = 0;
  const tabs = ['Guides', 'Dark Paths', 'Light Paths', 'Celestials'];
  const sides = collectionSides;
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
    '"><div class="cardScroll"><table>' + collectionTable(index) + '</table></div></div>';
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
    ? 'Select a highlighted island to move. Hover over an island or select its name on the map to preview it.'
    : 'Select a highlighted Path to move. Select the <b>i</b> on a known Path to read it first.';
  pop('How to play', `
<p>Work together to leave a Guide on every Light Path and reach the Summit. One traveler can win for everyone.</p>
<p><b>At Origin</b> · ${start} to begin.</p>
<p><b>Roll both dice</b> · A Light win lets you choose a direction. A Dark win sends you toward the Precipice. Tap a glowing die to see your options.</p>
<p><b>Matching faces</b> · Guides and Paths can’t change a pair. Stay where you are. Double ones turn all Celestials face down in place. For any other pair, reveal a Celestial.</p>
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
function localLookName(i, base) {
  const name = window.CelestialWorld?.styleName?.(i);
  return name && name !== base ? name : null;
}
function freshLocal(names, journey) {
  const base = defaults(4);
  const looks = base.map((name, i) => localLookName(i, name));
  fresh(base.map((fallback, i) => names?.[i] || looks[i] || fallback), journey);
  if (looks.some(Boolean)) s.localLookNames = looks;
}
// The first deal already exists while the player is choosing the lineup.
// Keep its cards and dice intact, and never rename a journey in progress.
function syncStartingNames() {
  if (practice || recovery || s.localPlayers || s.turn !== 1 || s.rolled || s.revealed.length) return;
  const base = defaults(4);
  const looks = base.map((name, i) => localLookName(i, name));
  s.p.forEach((p, i) => {
    if (p.name === (s.localLookNames?.[i] || base[i])) p.name = looks[i] || base[i];
  });
  if (looks.some(Boolean)) s.localLookNames = looks;
  else delete s.localLookNames;
}
function setup() {
  if (!localGame()) return;
  // Keep a manual name while the same traveler is equipped. A newly
  // selected design supplies its own name for the next journey.
  const names = defaults(4).map((base, i) => {
    const look = localLookName(i, base);
    return look === (s.localLookNames?.[i] ?? null) ? s.p[i]?.name ?? base : look || base;
  });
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
            '" value="' + esc(names[i]) + '"></label>',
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
  const names = arr(4, i => $('name' + i).value.trim());
  const players = arr(+$('count').value, i => 'Player ' + (i + 1));
  closeDialog();
  if (recovery && !practice) archiveSave();
  historyStack = [];
  window.Skyward?.unpin();
  const extra = +$('localExtra').value;
  freshLocal(names, $('localJourney').value);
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
if (!window.CelestialShowcase?.start()) load();
