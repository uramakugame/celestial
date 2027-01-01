const $ = (id) => document.getElementById(id),
  m = $('modal');
let c = document.querySelector('canvas'),
  ctx = c.getContext('2d');
function stars() {
  c.width = innerWidth;
  c.height = innerHeight;
  for (let i = 0; i < 550; i++) {
    ctx.fillStyle = 'rgba(255,234,191,' + Math.random() * 0.55 + ')';
    ctx.fillRect(rand(c.width), rand(c.height), 1.4, 1.4);
  }
}
stars();
onresize = stars;
const join = (a) => a.join(''),
  esc = (t) =>
    String(t).replace(
      /[&<>"']/g,
      (k) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[k],
    );
let historyStack = [],
  dlgActions = [],
  actions = [];
// Display order only. Rules and saves still address each Guide by its original ID.
const guideFamilies = {
  Will: [Guide.Fool, Guide.Wanderer, Guide.Architect],
  Wisdom: [Guide.Seer, Guide.Alchemist, Guide.Weaver],
  Compassion: [Guide.Guardian, Guide.Shepherd, Guide.Martyr],
};
const guideInk = Object.fromEntries(
  Object.entries(guideFamilies).flatMap(([family, ids]) =>
    ids.map(id => [id, 'var(--' + family.toLowerCase() + '-ink)']),
  ),
);
function sigil(k) {
  let glyphs = [
    'M24 50Q50 23 76 50Q50 77 24 50ZM41 50a9 9 0 1 0 18 0a9 9 0 1 0-18 0',
    'M50 25L73 64H27ZM50 75L27 36H73Z',
    'M26 50Q49 14 50 50T74 50Q51 86 50 50T26 50ZM50 26Q14 49 50 50T50 74Q86 51 50 50T50 26',
    'M50 73Q20 54 27 38Q38 24 50 42Q62 24 73 38Q80 54 50 73ZM39 53H61M50 42V64',
    'M40 74L52 34Q56 22 67 32Q76 46 59 46M33 66L57 72',
    'M50 26Q36 46 47 53Q36 51 35 44Q25 70 50 74Q75 70 65 44Q61 37 50 26Z',
    'M50 25L72 34Q72 62 50 75Q28 62 28 34ZM50 31V68M34 39L50 48L66 39',
    'M68 29L55 56L32 71L44 44ZM44 44L55 56M50 24V31M50 69V76M24 50H31M69 50H76',
    'M50 25L72 38V62L50 75L28 62V38ZM28 38L50 51L72 38M50 51V75M28 62L50 49L72 62M50 49V25',
  ];
  return (
    '<svg class="orb" viewBox="0 0 100 100" fill="none" stroke="currentColor" aria-hidden="true"><circle cx="50" cy="50" r="46" stroke-dasharray="1 4"/>' +
    join(
      arr(
        9 + (k % 4),
        (n) =>
          '<ellipse cx="50" cy="50" rx="19" ry="45" opacity=".53" transform="rotate(' +
          (180 * n) / (9 + (k % 4)) +
          ' 50 50)"/>',
      ),
    ) +
    '<circle cx="50" cy="50" r="31" fill="#141d30"/><path stroke-width="2.6" stroke-linejoin="round" d="' +
    (glyphs[k] || 'M50 24L55 44L76 50L55 56L50 76L45 56L24 50L45 44ZM31 31L69 69M69 31L31 69') +
    '"/></svg>'
  );
}
function scene(x) {
  const d = x < 0,
    z = x === 0,
    end = isThreshold(x),
    k = at(x) ?? 8,
    i = x + darkLimit(),
    id = 'sc' + i,
    hidden = !s.seen[x];
  let ink = d ? '#dfc4ff' : z ? '#a2f4db' : '#ffe1a5',
    base = d ? '#15162e' : z ? '#0d222e' : '#322432',
    pale = d ? '#8561b0' : z ? '#498486' : '#d6894e',
    seed = hidden ? 1 : k + 3;
  let stars = join(
    arr(
      35,
      (j) =>
        '<circle cx="' +
        (5 + ((j * 37 + i * 11) % 90)) +
        '" cy="' +
        (6 + ((j * j * 7 + i * 17) % 71)) +
        '" r="' +
        (j % 7 === 1 ? 0.77 : 0.4) +
        '" fill="' +
        ink +
        '" opacity=".76"/>',
    ),
  );
  let rays = join(
    arr(
      24,
      (j) =>
        '<path d="M50 17V' +
        (j % 2 ? 22 : 19) +
        '" transform="rotate(' +
        j * 15 +
        ' 50 51)" opacity=".63"/>',
    ),
  );
  let mountain = join(
    arr(4, (n) => {
      let v = arr(12, (j) => [
        j * 10 - 5,
        74 +
          n * 10 +
          Math.sin(j * 1.2 + seed + n * 7) * 7 +
          Math.sin(j * 20 + n * 2) * 4 -
          (j === (seed % 9) + 1 ? 8 : 0),
      ]);
      return (
        '<path d="M' +
        v.map((e) => e.join(' ')).join('L') +
        'V148H-5Z" fill="' +
        [
          d ? '#574376' : z ? '#305f69' : '#925241',
          d ? '#322952' : z ? '#224153' : '#60363b',
          d ? '#231e3a' : z ? '#142d3d' : '#422a32',
          base,
        ][n] +
        '" stroke="' +
        ink +
        '" stroke-opacity=".35" stroke-width=".45"/>'
      );
    }),
  );
  let portal = end
    ? '<path d="M21 100V58Q21 33 50 19Q79 33 79 58V100H72V58Q72 35 50 25Q28 35 28 58V100Z" stroke="' +
      ink +
      '" fill="' +
      base +
      '"/>' +
      join(
        arr(
          7,
          (j) =>
            '<path d="M' +
            (39 - j * 2) +
            ' ' +
            (77 + 4 * j) +
            'h' +
            (22 + 4 * j) +
            '" stroke="' +
            ink +
            '" opacity=".8"/>',
        ),
      )
    : '';
  return (
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 138" preserveAspectRatio="none"><defs><linearGradient id="' +
    id +
    '" x2="0" y2="1"><stop stop-color="' +
    base +
    '"/><stop offset=".55" stop-color="' +
    pale +
    '"/><stop offset="1" stop-color="' +
    base +
    '"/></linearGradient><radialGradient id="h' +
    id +
    '"><stop stop-color="' +
    ink +
    '" stop-opacity=".66"/><stop offset="1" stop-color="' +
    ink +
    '" stop-opacity="0"/></radialGradient></defs><rect width="100" height="138" fill="url(#' +
    id +
    ')"/>' +
    stars +
    '<g stroke="' +
    ink +
    '" stroke-width=".55" fill="none"><path d="M5 120V33Q5 5 33 5H67Q95 5 95 33V120" opacity=".44"/><circle cx="50" cy="51" r="35" fill="url(#h' +
    id +
    ')" stroke="none"/>' +
    rays +
    '<circle cx="50" cy="51" r="28" opacity=".72"/><circle cx="50" cy="51" r="24" stroke-dasharray="1 2"/>' +
    (hidden
      ? '<path d="M50 22L73 51L50 80L27 51ZM50 31L66 51L50 71L34 51Z" fill="' +
        base +
        '" fill-opacity=".7"/><path d="M50 38L53 48L62 51L53 54L50 64L47 54L38 51L47 48Z" fill="' +
        ink +
        '"/>'
      : z
        ? '<circle cx="50" cy="51" r="17" fill="' +
          ink +
          '"/><circle cx="50" cy="51" r="14" fill="' +
          base +
          '"/><path d="M50 25L52 49L62 51L52 53L50 77L48 53L38 51L48 49Z" fill="' +
          ink +
          '"/>'
        : '<circle cx="50" cy="51" r="15" fill="' +
          ink +
          '"/>' +
          (d ? '<circle cx="57" cy="46" r="14" stroke="none" fill="#493660"/>' : '')) +
    '</g>' +
    mountain +
    portal +
    '<path d="M47 83Q63 87 47 92T58 101Q40 106 23 119L57 118Q43 111 69 102Q29 98 52 92Q66 87 47 83" fill="' +
    ink +
    '" opacity=".46"/></svg>'
  );
}
function token(i) {
  return (
    '<span class="token ' +
    (s.a === i ? 'current' : '') +
    '" data-traveler="' + i +
    '" style="--c:' +
    colors[i] +
    '" aria-label="' +
    esc(who(i)) +
    '">' +
    (i + 1) +
    '</span>'
  );
}
// Only the completed swap is a game action. The first pick stays on this tab.
let architectPick = null;
function chooseArchitectPaths(first = null, direction = architectPick?.side) {
  if (!mayPlay() || !canUse(Guide.Architect)) return;
  // The tabletop shows both sides at once. Skyward borrows the camera for
  // one side, preferring the traveler’s side if there is a legal pair there.
  const pairs = swaps();
  const sides = new Set(pairs.map(([x]) => Math.sign(x)));
  const prefer = direction || Math.sign(here());
  const side = globalThis.CelestialWorld?.isSkyward?.()
    ? (sides.has(prefer) ? prefer : sides.has(-1) ? -1 : 1) : 0;
  const targets = new Set(pairs.filter(([x]) => !side || x * side > 0).flat());
  if (first !== null && !targets.has(first)) return;
  if (first !== null && !side) {
    for (const x of targets) if (x * first < 0) targets.delete(x);
  }
  targets.delete(first);
  if (!targets.size) return;
  if (first !== (architectPick?.first ?? null))
    journeyAudio.play([first === null ? 'architectDeselect' : 'architectSelect']);
  render(null, { first, targets, side, sides });
  focusDecision();
}
function architectSide(side, label) {
  const { sides, side: current } = architectPick;
  const selected = current === side;
  const pick = () => {
    if (!selected) chooseArchitectPaths(null, side);
  };
  return '<button type="button" class="actionButton architectSide ' + label + '" aria-pressed="' + selected +
    '"' + (sides.has(side) ? '' : ' disabled') + ' onclick="actions[' + (actions.push(pick) - 1) + ']()">' +
    label + '</button>';
}
function cancelArchitect() {
  if (architectPick?.first != null) journeyAudio.play(['architectDeselect']);
  render();
  focusDecision();
}
// Each highlighted destination resolves to one move or fall.
function pathChoices() {
  if (architectPick || !mayPlay()) return [];
  // Balance confirms the roll on the occupied island, even at a threshold.
  // The Shepherd lesson changes the totals before the traveler can commit.
  if (!lesson && s.phase === 'after' && result() === 'Balance')
    return [{ x: here(), stay: 'Balance' }];
  const all = routes(),
    open = all.filter((r) => !r.block),
    reason = stayReason(all);
  // A descent uses the same board controls as a move, but resolves the
  // threshold roll directly. Neither return can cause a Fall or Guide offer.
  if (s.test && s.phase === 'after') {
    const descend = here() > 0 && result() === 'Dark';
    if (descend || open.some(r => r.travel === pathName(Path.BeaconHill)))
      open.unshift({ x: here() - Math.sign(here()), thresholdReturn: descend ? 'Descend' : 'Escape',
        effects: [], steps: 1, catchAt: null });
  }
  if (reason) open.push({ x: here(), stay: reason });
  return open;
}
function catchNotice(route) {
  if (!route || route.fall || route.stay || !isPendingFall()) return '';
  const helper = route.x < 0 && isPath(route.x) ? companionAtLanding(route.x) : null;
  return helper == null ? '' : who(helper) + ' will catch you';
}
function fallSummary(forced, route) {
  return [
    hardFall() ? 'Hard Fall · 2 steps' : 'Fall · 1 step',
    ...forced.filter((b) => b !== 'Hard Fall').map((b) => b + ' +1 required'),
    ...(route?.fall ? [route.x < 0 ? 'Empty landing +1' : 'Through empty spaces'] : []),
  ].join(' · ');
}
// The dice describe one legal movement, never the union of two directions.
// Shortcuts are separate destinations. Viewers have no clickable pathChoices.
function movementReadout(outcome, choices) {
  if (outcome === 'Balance') return 'Balance · No steps';
  const falling = outcome === 'Dark';
  const name = falling ? (hardFall() ? 'Hard Fall' : 'Fall')
    : outcome === 'Harmony' ? 'Balance + Harmony' : s.dice[0] === 6 ? 'Leap' : 'Stride';
  const moves = choices.filter(r => !r.block && !r.stay && !r.travel);
  const distance = r => Math.abs(r.x - here());
  const farthest = moves.reduce((best, r) => !best || distance(r) > distance(best) ? r : best, null);
  if (!farthest) return name;
  const count = distance(farthest);
  // Natural sixes already have their own name. Read outward from the
  // traveler (Guide, Celestial, Path) without reordering the route itself.
  const parts = farthest.effects.filter(b => b !== 'Hard Fall' && b !== 'Light 6').reverse();
  if (farthest.fall) parts.push(farthest.x < 0 ? 'Empty landing' : 'Empty paths');
  const optional = !falling && moves.some(r => distance(r) < count);
  return [name, ...parts].join(' + ') + ' · ' + (optional ? 'up to ' : '') +
    count + (count === 1 ? ' step' : ' steps');
}
// Movement controls are shared by Table and Skyward. Only the latter
// conceals the two ends, even when a move or a Guide offer is pending.
function veiledThreshold(x) {
  const world = globalThis.CelestialWorld;
  return isThreshold(x) && world?.isSkyward?.() &&
    (!thresholdReached(x) || world.arrivingAt?.(x));
}
// The lesson ends on Dark III. Keep both thresholds out of the board
// and the inspection controls without changing the underlying Departure deal.
function visibleBoardNums() {
  const positions = boardNums();
  return lesson ? positions.filter(x => !isThreshold(x)) : positions;
}
function boardLoc(x) {
  return veiledThreshold(x) ? '???' : loc(x);
}
function blockedPathHint() {
  const route = routes().find(r => r.block);
  if (!route) return 'The way ahead is blocked.';
  return veiledThreshold(route.x) ? route.block.replace(loc(route.x), 'this destination') : route.block;
}
function routeDescription(r) {
  if (r.stay === 'Keep watch') return r.stay;
  if (r.stay) return 'Stay here · ' + r.stay;
  if (r.thresholdReturn) return r.thresholdReturn + ' to ' + loc(r.x);
  if (r.travel === pathName(Path.BeaconHill)) return 'Follow the Beacon to ' + loc(r.x);
  const cost = r.x > 0 && !slot(r.x);
  const falling = result() === 'Dark';
  return [
    (falling ? (hardFall() ? 'Hard Fall to ' : 'Fall to ') : 'Move to ') + boardLoc(r.x),
    r.travel,
    ...r.effects.filter((b) => b !== 'Hard Fall').map(b=>b==='Light 6'?'Light 6 win':b),
    r.fall && r.x < 0 && 'Empty landing +1',
    cost && hand().length > 0 && 'Offer a Guide',
    r.catchAt !== null && 'Guardian can catch at ' + boardLoc(r.catchAt),
  ]
    .filter(Boolean)
    .join(' · ');
}
function selectPath(x) {
  if (blessingPause || document.querySelector('.stage')?.classList?.contains('confirmingHere')) return;
  if (architectPick) {
    const { first, targets } = architectPick;
    if (x === first) return chooseArchitectPaths();
    if (!targets.has(x)) return;
    if (first === null) return chooseArchitectPaths(x);
    return play('swap', Math.min(first, x), Math.max(first, x));
  }
  const route = pathChoices().find((r) => r.x === x);
  if (!route) return inspect(x);
  if (route.thresholdReturn) play('resolveTest');
  else if (route.stay === 'Balance') play('settleTie');
  else if (route.stay) play('stay');
  else if (!lesson && route.effects.includes(skyname(Sky.Radiance))) {
    askToQuiet(Sky.Radiance, x);
  } else play('move', x);
}
const landscape = new Map();
function tile(x, options) {
  const found = s.seen[x],
    route = options.find((r) => r.x === x);
  const veiled = veiledThreshold(x);
  const n = veiled ? '???' : !x
    ? loc(x)
    : isPath(x)
      ? found
        ? paths[at(x)][0]
        : '✧'
      : x > 0
        ? 'The Summit'
        : 'The Precipice';
  // Give longer names natural line breaks on the longer journeys.
  const caption = n.replace(/(Cross|Preci|Hallow|Watch|Way|Star|Oath|Monas|Aban|Twi|Echo|Spar|Fort)/, '$1<wbr>');
  const key = darkLimit() + '/' + x + '/' + (found ? at(x) : 'hidden');
  // Keep the scenery as one cached image per Path. Highlighting a move or
  // changing a token should not rebuild dozens of SVG elements on every tab.
  if (!landscape.has(key)) landscape.set(key, 'data:image/svg+xml,' + encodeURIComponent(scene(x)));
  const status = !x
    ? 'Always open'
    : slot(x)
      ? x > 0 || s.known[x]
        ? 'The ' + gname(s.slot[x])
        : '✧ Waiting'
      : x < 0
        ? 'Empty'
        : 'Unguarded';
  const cost = route && !route.stay && !route.thresholdReturn && x > 0 && !slot(x);
  const watcher = status.replace(/^(The (?:Archi|Alche|Wand|Shep|Guar|Mart|Weav))/, '$1<wbr>');
  const summary = cost
    ? 'Offer'
    : x === 0
      ? 'Open'
      : !slot(x)
        ? '—'
        : x < 0 && !s.known[x]
          ? '✧'
          : watcher;
  const detail = esc(catchNotice(route)) ||
    (status === 'Empty' && found && at(x) === Path.BeaconHill ? 'No Guide' : status);
  const info = (isPath(x) && found ? n + ' · ' : '') + detail;
  const first = architectPick?.first === x;
  const target = architectPick?.targets.has(x);
  const action = first ? 'Deselect ' + loc(x)
    : target ? (architectPick.first === null ? 'Select ' : 'Swap with ') + loc(x)
    : route ? routeDescription(route) : 'Inspect ' + boardLoc(x);
  const label = veiled ? action : action + ' · ' + info;
  const classes = [
    'tile',
    !x ? 'zero' : x > 0 ? 'light' : 'dark',
    x === here() && 'here',
    target && 'architect-option',
    first && 'architect-first',
    route && 'reachable',
    route?.w && 'wanderer',
    (s.phase === 'offer' || s.phase === 'catch') && s.to === x && 'pending',
  ];
  const distance = Math.abs(x - here());
  const badge =
    route &&
    (route.stay
      ? 'Stay'
      : route.thresholdReturn === 'Descend' ? '↙'
      : route.travel
        ? '↶ ' + distance
        : (route.w ? '✦ ' : '') +
          (x < here() ? (result() === 'Dark' ? '↙ ' : '← ') + distance : distance + ' →'));
  return `<button class="${classes.filter(Boolean).join(' ')}" data-x="${x}" onclick="selectPath(${x})"
    ${architectPick ? first ? 'aria-pressed="true"' : target ? 'aria-pressed="false"' : 'disabled' : ''}
    aria-label="${label}">
    <span class="scene"><img class="art" alt="" draggable="false" src="${landscape.get(key)}">
      <span class="position">${!x ? 0 : (x < 0 ? '−' : '+') + Math.abs(x)}</span>
      <span class="trail">${join(s.p.map((p, i) => (p.x === x ? token(i) : '')))}</span>
      ${route ? '<span class="distance">' + badge + '</span>' : ''}
      ${first || target ? '<span class="distance">' + (first ? '✓' : '↔') + '</span>' : ''}
      <span class="caption ${found ? '' : 'hide'}"><span class="full">${caption}</span>
        <span class="short">${x === 0 ? n : (x > 0 ? '+' : '−') + Math.abs(x)}</span></span>
    </span>
    <span class="watch ${cost ? 'cost' : slot(x) ? 'on' : 'empty'}"><span class="full">${cost ? 'Offer Guide' : watcher}</span><span class="short">${summary}</span></span>
  </button>${route && (found || !window.CelestialWorld?.isSkyward?.()) ? '<button class="inspect" aria-label="Inspect ' + boardLoc(x) + '" onclick="inspect(' + x + ')">i</button>' : ''}`;
}
function cube(i, castIndex, sample = false) {
  const face = (sample ? 'previewFace' : 'face') + i;
  let n = s.dice?.[i],
    color = i ? '#f2defe' : '#593613',
    spots = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const { available, blocked } = sample ? {available:[], blocked:[]} : dieChoices(i);
  const required = !sample && s.phase === 'oppression' && i === oppressionAction().index;
  const reroll = required && mayPlay();
  const clickable = reroll || available.length + blocked.length > 0;
  const locked = clickable && !reroll && !available.length;
  const bonus = n && s.phase === 'after' ? scores()[i] - n : 0;
  const tag = clickable ? 'button' : 'span';
  const spoken = (i ? 'Dark' : 'Light') + ' die' + (n ? ', showing ' + n : ', unrolled') +
    (bonus ? ', plus ' + bonus + ', total ' + (n + bonus) : '');
  const attrs = reroll
    ? ' onclick="play(\'rerollOppression\')" aria-label="Oppression · Reroll ' + spoken + '"'
    : clickable ? ' onclick="dieMenu(' +
      i +
      ')" aria-label="' + (locked ? 'Inspect blocked effects for ' : 'Change ') +
      spoken + '" aria-haspopup="dialog" aria-description="' +
      esc([...available.map(dieLabel), ...blocked.map(([name, reason]) => name + ' · ' + reason)].join('  /  ')) + '"'
    : ' role="img" aria-label="' + spoken + '"';
  return (
    '<' +
    tag +
    attrs +
    ' class="die ' +
    (i ? 'dark' : '') +
    (required ? ' oppressed' : '') +
    (locked ? ' blockedOnly' : '') +
    (castIndex === i ? ' cast' : '') +
    '"><svg viewBox="0 0 70 70" aria-hidden="true"><defs><linearGradient id="' +
    face +
    '" x2="1" y2="1"><stop stop-color="' +
    (i ? '#a988db' : '#fff2cf') +
    '"/><stop offset="1" stop-color="' +
    (i ? '#594388' : '#e9b56a') +
    '"/></linearGradient></defs><rect x=".6" y=".6" width="68.8" height="68.8" rx="14" stroke="' +
    (i ? '#cdb2f6' : '#fff0cd') +
    '" fill="url(#' +
    face +
    ')"/><g fill="' +
    color +
    '">' +
    (n
      ? join(
          spots[n - 1].map(
            (j) =>
              '<circle cx="' +
              (17 + 18 * (j % 3)) +
              '" cy="' +
              (17 + 18 * Math.floor(j / 3)) +
              '" r="5.2"/>',
          ),
        )
      : i
        ? '<path d="M46 14A23 23 0 1 0 56 47A21 21 0 0 1 46 14"/>'
        : '<circle cx="35" cy="35" r="12"/>' +
          join(
            arr(
              12,
              (j) =>
                '<path d="M35 11V19" transform="rotate(' +
                j * 30 +
                ' 35 35)" stroke="' +
                color +
                '" stroke-width="3"/>',
            ),
          )) +
    '</g></svg><small class="' +
    (i ? 'violet' : 'gold') +
    '">' +
    (i ? 'Dark' : 'Light') +
    (n ? ' ' + n + (bonus ? ' + ' + bonus : '') : '') +
    '</small></' +
    tag +
    '>'
  );
}
function button(label, fn, cls = '', dialog = false, spoken = '', option = '') {
  return registeredButton(label, fn, window.CelestialControls.classes(cls), dialog, spoken, option);
}
function registeredButton(label, fn, cls, dialog = false, spoken = '', option = '') {
  const list = dialog ? dlgActions : actions;
  return (
    '<button class="' +
    cls +
    (option ? '" data-option="' + esc(option) : '') +
    (spoken ? '" aria-label="' + esc(spoken) : '') +
    '" onclick="' +
    (dialog ? 'dlgActions' : 'actions') +
    '[' +
    (list.push(fn) - 1) +
    ']()">' +
    label +
    '</button>'
  );
}
function closeDialog() {
  if (m.open) m.close();
}
function pop(title, html) {
  m.onkeydown = null;
  m.classList.remove('reference','guideBook');
  m.innerHTML =
    '<div class="between"><h2 id="modalHeading">' +
    title +
    '</h2><button class="x" aria-label="Close" onclick="closeDialog()">×</button></div>' +
    html;
  if (!m.open) m.showModal();
  if (online?.idle?.id && online.idle.id === online.you) syncRecovery(online);
  m.scrollTop = 0;
  // Start each reading on its heading, never on a button the browser
  // happened to encounter first (usually Close).
  focusChoiceHeading();
}
function focusChoiceHeading() {
  const heading = $('modalHeading');
  heading.tabIndex = -1;
  heading.style.outline = 'none';
  heading.focus({preventScroll:true});
}
function choose(t, desc, items) {
  dlgActions = [];
  pop(
    t,
    '<p>' + desc + '</p>' + join(items.map(([label, fn]) => button(label, fn, 'choice', true))),
  );
}
function play(name, ...args) {
  if (travelPending()) return;
  if (online && practice?.showcase) return window.CelestialShowcase.respond(name, args);
  if (online) return roomAction(name, args);
  changeState(() => commands[name](...args), castFor(name, args), true);
}
function localGame() {
  return localPlayEnabled && !online && !lesson;
}
function changeState(fn, castIndex = null, appliedAction = false, automatic = false) {
  if (online) return;
  closeDialog();
  const before = JSON.stringify(s);
  if (localGame() && !automatic) historyStack.push(before);
  if (historyStack.length > 70) historyStack.shift();
  fn();
  if (lesson) tutorialChanged();
  const previous = appliedAction ? JSON.parse(before) : null;
  render(castIndex);
  if (previous) {
    const handoff = turnCues(previous, s);
    presentAction(previous,handoff.length ? handoff : journeyCues(previous, s, castIndex));
  }
  focusDecision();
}
function undo() {
  if (!localGame() || !historyStack.length) return;
  closeDialog();
  s = JSON.parse(historyStack.pop());
  render();
  focusDecision();
}
function act(label, name, cls = '', ...args) {
  return button(label, () => play(name, ...args), cls);
}
function guideEffect(k) {
  return guides[k][2];
}
function use(k, owner = s.a) {
  if (travelPending()) return;
  if (!mayPlay() || !canUse(k, owner)) return guideInfo(k, owner);
  if (k === Guide.Martyr && online && !controls(owner)) return play('offer', owner, k);
  if (k === Guide.Martyr && document.querySelector('.guideOffering')) {
    localMartyrRequests.add(s.pending);
    closeDialog();
    render();
    return focusDecision();
  }
  if (k === Guide.Martyr)
    return choose(
      'Offer the Martyr',
      esc(who(owner)) + ' can relinquish the Martyr at ' + boardLoc(s.to) + ' for ' + esc(who()) + '.',
      [
        [esc(who(owner)) + ' offers Martyr', () => play('offer', owner, 5)],
        ['Decline for this turn', () => play('cancelMove', true)],
      ],
    );
  if (k === 3) return play('catchFall');
  if (k === Guide.Seer) return play('change', k, BOTH_DICE);
  if (k === Guide.Alchemist || k === Guide.Weaver)
    choose('The ' + gname(k), guideEffect(k, owner), chooseDie(diceActions().filter((a) => a.source === k)));
  if (k === Guide.Shepherd) return share(true);
  if (k === Guide.Architect) chooseArchitectPaths();
  if (k === 7) {
    if (document.body.classList.contains('is-world') && window.Skyward) return window.Skyward.extraStep();
    const paths = document.querySelectorAll('.tile.wanderer');
    paths[0]?.focus();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
      for (const path of paths)
        window.CelestialReactions?.track(path.animate?.(
          [{ transform: 'none' }, { transform: 'translateY(-5px)' }, { transform: 'none' }],
          330,
        ));
  }
}
function dieChoices(index) {
  const blocked = [];
  if (architectPick || !mayPlay() || s.phase !== 'after' || !s.dice) return { available: [], blocked };
  const available = diceActions().filter(a => a.index === index || a.index === BOTH_DICE);
  if (lesson || !window.CelestialWorld?.isSkyward?.()) return { available, blocked };

  // Explain only sources already visible that could affect this face.
  // Never register a play callback for an explanation.
  const offered = source => available.some(a => a.source === source);
  const pair = matchingFaces();
  // A pair can block several powers at once. Explain it only once, and
  // leave a playable Providence uncluttered.
  if (pair && available.length) return { available, blocked };
  if (pair && (companions().some(k => [Guide.Alchemist, Guide.Weaver, Guide.Seer].includes(k)) ||
      (index && at(s.origin) === Path.EchoCave)))
    blocked.push(['Matching faces', 'Guides and Paths cannot change this roll.']);
  for (const k of pair ? [] : companions()) {
    if (![Guide.Alchemist, Guide.Weaver, Guide.Seer].includes(k) || offered(k)) continue;
    if (k === Guide.Alchemist && s.dice[index] < s.dice[1 - index]) continue;
    blocked.push(['The ' + gname(k), guideReason(k, s.a, true)]);
  }
  const providence = skyname(Sky.Providence);
  if (!index && s.revealed.includes(Sky.Providence) && !offered(providence))
    blocked.push([providence, skyStatus(Sky.Providence)]);
  const echo = pathName(Path.EchoCave);
  if (!pair && index && at(s.origin) === Path.EchoCave && !offered(echo))
    blocked.push([echo, pathStatus(s.origin)]);
  return { available, blocked };
}
function dieEffect({ source, index }) {
  const name = typeof source === 'number' ? 'The ' + gname(source)
    : source === skyname(Sky.Providence) ? 'Quiet Providence' : source;
  const target = index === BOTH_DICE ? 'both' : ['Light', 'Dark'][index];
  if (source !== Guide.Alchemist) return [name, 'Reroll ' + target];
  const face = s.dice[index];
  return [name, 'Flip ' + target, face + ' → ' + oppositeFace(face)];
}
function dieLabel(action) {
  return dieEffect(action).join(' · ');
}
function chooseDie(options) {
  return options.map((a) => [
    dieLabel(a),
    () => play('change', a.source, a.index),
  ]);
}
function dieEmblem(source) {
  if (typeof source === 'number') return sigil(source);
  if (source === skyname(Sky.Providence)) return window.CelestialStars?.sigil?.(source) || sigil(10);
  // The echo ripples on the Dark path.
  return '<svg class="echoSeal" viewBox="0 0 40 40" fill="none" stroke="currentColor" aria-hidden="true">' +
    '<circle cx="20" cy="20" r="17" stroke-dasharray="1 3"/><circle cx="20" cy="20" r="12"/>' +
    '<circle cx="20" cy="20" r="7"/><circle cx="20" cy="20" r="2" fill="currentColor"/></svg>';
}
function dieChoiceRows({ available, blocked }) {
  return join(available.map(action => {
    const [power, ...details] = dieEffect(action);
    const content = dieEmblem(action.source) + '<span class="diePower">' + esc(power) +
      '<small>' + esc(details.join(' · ')) + '</small></span>';
    return button(content, () => play('change', action.source, action.index), 'choice', true, dieLabel(action));
  })) + join(blocked.map(([name, reason]) =>
    '<button type="button" class="actionButton choice blockedEffect" disabled>' + esc(name) +
    '<span>' + esc(reason) + '</span></button>'));
}
function dieMenu(index) {
  if (travelPending()) return;
  const selected = dieChoices(index);
  if (!selected.available.length && !selected.blocked.length) return;
  dlgActions = [];
  const name = i => (i ? 'Dark' : 'Light') + ' die · ' + s.dice[i];
  const tone = i => i ? 'darkFace' : 'lightFace';
  const heading = i => '<h3 class="' + tone(i) + '"><span aria-hidden="true">' +
    cube(i, null, true) + '</span>' + name(i) + '</h3>';
  const other = dieChoices(1 - index);
  const pane = i => '<section class="diePane ' + tone(i) + '" aria-label="' + name(i) + '">' +
    heading(i) + dieChoiceRows(i === index ? selected : other) + '</section>';
  if (selected.available.length && other.available.length) {
    // Always match the board order, whichever die opened the menu.
    return pop('Choose an effect', '<div class="diePanels">' + pane(1) + pane(0) + '</div>');
  }
  pop(name(index), pane(index));
}
const starInvitation = 'Touch a star in the sky to begin.';
const starPrelude = '<div class="starPrelude">A star lights the sky.</div>';
function spreadRow(sky = s) {
  const pick = !architectPick && mayPlay() && pickingSky();
  const choosingQuiet = pick && !lesson && canQuiet();
  const preview = s.preview ?? [];
  return (
    '<section class="spread ' +
    (pick ? 'picking' : '') +
    '" aria-label="Celestial spread">' +
    join(
      // Online snapshots mask spent cards. Use the last visible slot until contact.
      sky.spread.map((k, i) => {
        if (preview.includes(i)) {
          if (preview.length === 1)
            return '<button class="marked" ' +
              (pick ? 'aria-label="Deselect Celestial ' + (i + 1) + '" onclick="drawSky(' + i + ')"'
                : 'disabled aria-label="First star selected"') + '>✦</button>';
          return '<button class="face preview ' + alignment(k) + '" ' +
            'aria-label="Awaken ' + skyname(k) + '" aria-description="' + esc(skies[k][1]) + '" ' +
            (pick ? 'onclick="drawSky(' + i + ')"' : 'disabled') + '>' + skyname(k) + '</button>';
        }
        if (sky !== s && k === Sky.Radiance)
          return '<button class="face Light" disabled>' + skyname(k) + '</button>';
        if (!sky.revealed.includes(k)) {
          const label = pick && observing() ? 'Inspect Celestial ' : 'Reveal Celestial ';
          return '<button class="back" aria-label="' + label + (i + 1) + '" ' +
            (pick && preview.length < 2 ? 'onclick="drawSky(' + i + ')"' : 'disabled') +
            '>✧</button>';
        }
        const closing = choosingQuiet && canQuiet(k);
        return (
          '<button class="face ' +
          alignment(k) +
          (active(k) ? '' : ' mutedSky') +
          (closing ? ' canQuiet' : '') +
          (k === 3 && providenceReady() ? ' ready' : '') +
          '" onclick="skyDetails(' +
          k +
          ')" aria-description="' +
          (closing ? 'Quiet ' + skyname(k) + ' or view its effect. ' : '') + skies[k][1] +
          '">' +
          skyname(k) +
          '</button>'
        );
      }),
    ) +
    '</section>'
  );
}
function skyStatus(k = s.sky) {
  if (k < 0 || s.phase === 'end') return '';
  if (protectedByFool()) return 'The Fool silences the sky for this traveler.';
  if (!active(k)) return pathName(path()) + ' blocks ' + skyname(k) + ' this turn.';
  if (k === Sky.Communion && canQuiet()) return 'Choose another face-up Celestial to quiet it.';
  if (path() === Path.ShrineOfVows && [Sky.Oppression, Sky.Providence].includes(k))
    return 'The Oathstone prevents rerolls and flips.';
  if (k === Sky.Transcendence) {
    if (!slot(here())) return 'No Guide watches here.';
    const watcher = s.slot[here()];
    if (canUse(watcher)) return 'You may use the ' + gname(watcher) + ' watching here.';
    if (watcher === Guide.Martyr || watcher === Guide.Guardian)
      return 'The ' + gname(watcher) + ' must leave a hand to intervene.';
    return gname(watcher) + ' · ' + guideReason(watcher, s.a);
  }
  if (s.phase === 'after' && k === Sky.Providence) {
    if (alreadyRerolled(skyname(Sky.Providence))) return 'Providence already used this turn.';
    return 'Ready · Reroll Light';
  }
  if (k === Sky.Oppression) {
    if (s.phase === 'oppression') return 'Required before any other action.';
    if (s.phase === 'after' && s.rollNotes.some((t) => t.startsWith(skyname(k))))
      return 'Reroll complete.';
  }
  return '';
}
function pathStatus(x) {
  if (x !== s.origin || !isPath(x) || !['before', 'after'].includes(s.phase)) return '';
  if (protectedByFool()) return 'The Fool silences this Path for this traveler.';
  if (at(x) !== path()) return (x > 0 ? 'Benevolence' : 'Eclipse') + ' suppresses this Path.';
  if (s.phase === 'after') {
    let name = paths[path()][0];
    if (alreadyRerolled(name)) return name + ' already used this turn.';
    if (path() === Path.EchoCave && matchingFaces()) return 'Matching faces cannot be changed by a Path.';
    if (path() === Path.WeepingWillow) {
      if (s.dice[0] === s.dice[1]) return 'Matching faces ignore bonuses.';
      if (!hand().length) return 'The Willow adds +1 to Light instead of Dark.';
      return '';
    }
    if (path() === Path.Observatory && pickingSky() && observing())
      return 'Choose two face-down cards, then awaken one.';
  }
  return '';
}
function guideReason(k, owner, onDie = false) {
  if (s.phase === 'end') return 'The journey is over.';
  if (s.phase === 'oppression') return 'Finish the required reroll first.';
  if (online && !mayPlay() && canUse(k, owner))
    return esc(controllerName(online.match.decision)) + ' is deciding.';
  if (k === 6) return 'Always in effect while the Fool accompanies you.';
  if ((k === Guide.Guardian || k === Guide.Martyr) && s.p[owner] && locationBlocks(Path.TempleOfSilence, owner))
    return 'Abandoned Monastery blocks Guides here.';
  if (k === 3) return 'Catch another player falling through an empty Dark landing.';
  if (k === 5) {
    if (s.martyrDeclined) return 'The Martyr declined this turn.';
    if (owner === s.a) return 'Only another player can receive your Martyr.';
    if (active(6)) return 'You cannot offer the Martyr right now.';
    return 'Wait for another player to enter an unguarded Light location.';
  }
  if (owner !== s.a) return 'Available only on ' + esc(who(owner)) + '’s turn.';
  if (usedGuide(k)) return gname(k) + ' already used this turn.';
  if (!canAct()) return 'Finish the current decision first.';
  if (locationBlocks(Path.TempleOfSilence))
    return onDie ? 'Abandoned Monastery blocks Guides here.' : 'You cannot invoke Guides here.';
  if (path() === Path.ShrineOfVows && [Guide.Seer, Guide.Weaver, Guide.Alchemist].includes(k))
    return onDie ? 'The Oathstone prevents rerolls and flips.' : 'Neither die can be changed here.';
  if (s.phase === 'after' && matchingFaces() && [Guide.Seer, Guide.Weaver, Guide.Alchemist].includes(k))
    return 'The dice match. Guides cannot change this roll.';
  if (isPendingFall() && (k === Guide.Shepherd || k === Guide.Architect))
    return 'Resolve the Fall or change the roll to use this Guide.';
  if (k === Guide.Shepherd) {
    if (active(Sky.Isolation)) return 'You cannot share Guides right now.';
    return shepherdRequestReason();
  }
  if (k === Guide.Architect) return 'Reveal two ordinary Paths on the same side first.';
  if (k === Guide.Wanderer && s.test) return 'The Wanderer cannot add steps to a threshold roll.';
  if (['done', 'discover'].includes(s.phase)) return 'This roll has already resolved.';
  if (k === Guide.Wanderer && s.phase === 'after') {
    if (!canChooseDirection(result())) return 'The Wanderer can only extend a voluntary step.';
    return 'The extra step offers no new legal destination on this roll.';
  }
  return 'Available after rolling.';
}
function shepherdRequestReason() {
  if (hand().length === 2) return 'Your hand is full. You need an open slot to ask for a Guide.';
  return 'No other traveler has a Guide to send.';
}
function seatMark(i) {
  return '<span class="giftMark" aria-hidden="true" style="--c:' + colors[i] +
    '" data-seat="' + (i + 1) + '"></span>';
}
function askForGuide(i) {
  if (!mayPlay() || !shepherdDonors().includes(i)) return;
  // Only the person leading the donor may choose which companion to send.
  if (!controls(i)) return play('requestGuide', i);
  answerShepherd(i, false);
}
// Accept only opens the donor's hand. A request can still be withdrawn while
// the donor decides. The final choice and consent travel to the room together.
function answerShepherd(donor, remote, accepted = false) {
  const actor = s.a, turn = s.turn, revision = online?.revision;
  const available = () => {
    if (travelPending() || s.a !== actor || s.turn !== turn || !controls(donor) ||
        online?.revision !== revision) return false;
    if (!remote) return mayPlay() && shepherdDonors().includes(donor);
    const match = online?.match;
    return match?.prompt?.kind === 'request' && match.decision === donor && match.prompt.to === donor;
  };
  if (!available()) return;
  if (!accepted) {
    const options = [
      ['Accept', () => { if (available()) answerShepherd(donor, remote, true); }],
      ['Decline', () => { if (available()) remote ? play('respond', false) : closeDialog(); }],
    ];
    if (window.CelestialWorld?.isSkyward?.())
      return window.Skyward.shepherdReply(actor, who(actor) + ' is asking you for a guide.', options);
    return choose('The Shepherd', esc(who(donor)) + ', would you send a Guide to ' + esc(who(actor)) + '?', options);
  }
  const choices = s.p[donor].h.map(g => ['Send the ' + gname(g), () => {
    if (!available() || !s.p[donor].h.includes(g)) return;
    if (remote) play('respond', true, g);
    else play('requestGuide', donor, g);
  }, g]);
  if (window.CelestialWorld?.isSkyward?.())
    return window.Skyward.shepherdReply(actor, 'Which guide will you send?', choices);
  choose('The Shepherd', 'Which Guide will you send to ' + esc(who(actor)) + '?', choices);
}
// Both views use the same legal recipients and distinguish the Shepherd’s
// send-only, request-only and combined prompts without duplicating the rules.
function guideTransferOptions(shepherd) {
  const gifts = transfers(shepherd), donors = shepherd ? shepherdDonors() : [];
  const title = shepherd ? 'The Shepherd' : 'Give Guide';
  let actionLabel;
  if (donors.length) actionLabel = gifts.length ? 'Send or ask' : 'Ask for a Guide';
  else if (gifts.length) actionLabel = shepherd ? 'Send a Guide' : title;
  return {title, gifts, donors, actionLabel};
}
function share(shepherd = false) {
  if (window.CelestialWorld?.isSkyward?.()) return window.Skyward.transferMenu(shepherd);
  const {title, gifts, donors} = guideTransferOptions(shepherd);
  const items = gifts.map(([i, g]) => [
    seatMark(i) + 'Give the ' + gname(g) + ' to ' + esc(who(i)),
    () => play('give', i, g, shepherd),
  ]);
  let prompt = 'Offer one of your Guides. Both players must agree.';
  if (shepherd) {
    prompt = donors.length
      ? (items.length ? guides[Guide.Shepherd][2] : 'Ask a traveler for a Guide. They can choose one to send or decline your request.')
      : shepherdRequestReason();
    if (lesson?.current?.prompt) prompt = esc(lesson.current.prompt);
    for (const i of donors) {
      items.push([seatMark(i) + 'Ask ' + esc(who(i)) + ' for a Guide', () => askForGuide(i)]);
    }
  }
  choose(
    title,
    '<b>' + esc(who()) + '</b> · ' + prompt,
    items,
  );
}
// Show the local die modifier separately from the traveler's actual hand.
const travelerStates = [
  {name:'Lost', label:'Lost · +1 Dark'},
  {name:'Guided', label:'Guided'},
  {name:'Attuned', label:'Attuned · +1 Light'},
];
function travelerLabel(i) {
  const p = s.p[i];
  const tile = pathFor(i, p.x);
  if (p.h.length === 0 && tile === Path.WeepingWillow) return 'Lost · +1 Light';
  if (aloneInWoods(i, p.x, tile)) return travelerStates[p.h.length].name + ' · +1 Dark';
  return travelerStates[p.h.length].label;
}
function travelerStatus(i, short=false) {
  const state=travelerStates[s.p[i].h.length];
  return '<span class="travelerStatus" data-status="'+state.name+'">'+(short ? state.name : travelerLabel(i))+'</span>';
}
function seat(p, i) {
  let active = i === s.a;
  return (
    '<section ' + (architectPick ? 'inert ' : '') + 'class="seat panel i' +
    i +
    (active ? ' active' : '') +
    (online && controls(i) ? ' mine' : '') +
    '"><div class="playerHead"><div class="title">' +
    token(i) +
    '<h3 style="color:' + colors[i] + '">' +
    esc(who(i)) +
    '</h3><small>' +
    travelerStatus(i) +
    '</small></div><button class="pos" onclick="inspect(' +
    p.x +
    ')">' +
    loc(p.x) +
    ' ›</button></div><div class="hand ' +
    (p.h.length === 2 ? 'pair' : '') +
    '">' +
    (join(
      p.h.map((k) => {
        const usable = !architectPick && mayPlay() && canUse(k, i);
        return registeredButton(
          sigil(k) +
            '<div><div class="name">' +
            'The ' + gname(k) +
            '</div><small class="' +
            (usable ? 'aqua' : '') +
            '">' +
            (usable ? '✦ ' : '') +
            guides[k][1] +
            '</small><p class="sub">' +
            guideEffect(k, i) +
            '</p></div>',
          () => use(k, i),
          'gCard ' + (usable ? 'use' : ''),
        ).replace(
          'class="gCard',
          'style="--tint:' +
            guideInk[k] +
            '" class="gCard',
        );
      }),
    ) ||
      '<div class="lost center">No Guide accompanies you.<br>Seek one in Darkness or receive one from a companion.</div>') +
    '</div></section>'
  );
}
function leavePrompt() {
  if (travelPending() || !mayPlay() || !canLeave()) return;
  if (hand().length === 2 && window.CelestialWorld?.isSkyward?.())
    return chooseGuideToLeave('Leave a Guide', g => play('leaveGuide', g));
  choose(
    'Leave a Guide at ' + loc(here()),
    'A Guide left here can catch another traveler. Leaving your last Guide makes you Lost.',
    hand().map((k) => ['Leave the ' + gname(k), () => play('leaveGuide', k)]),
  );
}
function pickingSky() {
  return skyOpportunity() && (s.revealed.length < s.spread.length || canQuiet());
}
let openingPending = false;
let openingVisible = false;
function syncScore() {
  if (openingVisible || sending?.path === 'start') return;
  const waitingToReveal = !online && !practice && openingPending;
  const lobbyMusic = mainTable.hidden || lesson || tutorialFromHome || waitingToReveal;
  journeyAudio.setJourney(lobbyMusic ? null : scoreFor(s));
}
function showOpening() {
  if (!online) openingPending = false;
  openingVisible = true;
  const revealAt = performance.now() + 5000;
  const opening = $('opening');
  opening.showModal();
  window.CelestialReactions?.sync();
  journeyAudio.beginOpening(revealAt);
  // Start the crossfade early enough for the board to be fully visible on
  // the first note. With reduced motion the board appears in one frame.
  const fade = matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 800;
  const timer = setTimeout(() => {
    opening.close();
    // Anchor both CSS transitions to the same deadline as the audio. The
    // browser may paint the first frame a little after the timer fires.
    for (const element of [opening, mainTable]) {
      for (const animation of element.getAnimations?.() ?? []) {
        if (animation.transitionProperty) {
          animation.startTime = revealAt - fade;
          window.CelestialReactions?.track(animation);
        }
      }
    }
  }, revealAt - performance.now() - fade);
  opening.onclose = () => {
    clearTimeout(timer);
    if (opening.open) return;
    openingVisible = false;
    window.CelestialReactions?.sync();
    syncScore();
    if (online?.match && !m.open) focusDecision();
  };
}
function drawSky(i) {
  if (!pickingSky() || s.revealed.includes(s.spread[i])) return;
  if (s.preview?.length === 2 && window.Skyward?.compareStars?.()) return;
  play('reveal', i);
  if (!online && !practice && !lesson && openingPending) {
    if (window.CelestialWorld?.isSkyward?.()) {
      openingPending = false;
      syncScore();
    } else showOpening();
  }
}
function providenceReady() {
  return diceActions().some((a) => a.source === skyname(Sky.Providence));
}

// Shared screens also ask the owner first. Attach that transient choice to
// the pending route only, so Back, Undo and a new attempt always start fresh.
const localMartyrRequests = new WeakSet();
function offeringPicker() {
  const remote = online?.match?.prompt;
  const answering = remote?.kind === 'martyr' && controls(remote.to);
  if (!answering && !mayPlay() && !(remote?.kind === 'martyr' && controls(s.a))) return '';
  const owner = remote?.to ?? eligibleMartyr();
  const local = !remote && owner >= 0 && localMartyrRequests.has(s.pending);
  const choices = [];
  const add = (label, fn, option, guide = null) =>
    choices.push({label,fn,option,guide});
  let prompt;
  if (answering || local) {
    prompt = (local ? who(owner) + ', ' : '') + who() + ' asks you to offer the Martyr.';
    add('Accept', () => local ? play('offer', owner, Guide.Martyr) : play('respond', true), 'accept');
    add('Decline', () => local ? play('cancelMove', true) : play('respond', false), 'decline');
  } else if (remote) {
    prompt = 'Waiting for ' + who(owner) + ' to answer…';
    add('Withdraw request', () => play('withdraw'), 'withdraw');
  } else {
    prompt = hand().length ? 'Who will watch over this Path?' : 'A Guide must watch over this Path.';
    for (const {label, onSelect, key, guide} of guideOfferOptions()) add(label, onSelect, key, guide);
    add('Back', () => play('cancelMove'), 'back');
  }
  return destinationPanel(s.to, remote || local ? 'The Martyr' : 'Offer a Guide', prompt, choices);
}
// The choice stays on this screen until confirmed. Radiance is spent on
// landing, so canceling a later Guide offering still preserves the star.
function askToQuiet(star, x, prompt) {
  render(null, {quietChoice:{star, x, prompt}});
  focusDecision();
}
// Project only the Path exemption. Use the same permissions as a live
// turn, including matching faces, borrowed Guides and the current hand.
function ignoringPath(x, read) {
  const current = s;
  try {
    s = {...current, blessedAt:x};
    return read();
  } finally {
    s = current;
  }
}
// Keep the explanation and the Benevolence choice tied to what this Path
// actually blocks, even if Benevolence isn't in the sky.
function pathRestriction() {
  if (lesson || architectPick || !mayPlay() || !canAct()) return null;
  const monastery = locationBlocks(Path.TempleOfSilence);
  if (!monastery && !(s.phase === 'after' && path() === Path.ShrineOfVows)) return null;
  const blocked = companions().filter(k => !canUse(k));
  return ignoringPath(monastery ? here() : s.origin, () => {
    const powers = new Map();
    for (const k of blocked) if (canUse(k)) powers.set(k,guideActions[k]?.() || blockedPower[k]);
    if (!powers.size && (monastery || !diceActions().length)) return null;
    return monastery ? {
      powers,
      hint:'The Abandoned Monastery prevents you from invoking Guides this turn.',
      prompt:'Allow Guide abilities at Abandoned Monastery?',
    } : {
      powers,
      hint:'The Oathstone prevents you from rerolling or flipping dice.',
      prompt:'Allow changes to the dice at the Oathstone?',
    };
  });
}
function benevolencePrompt(restriction = pathRestriction()) {
  if (lesson || !mayPlay() || !canBless()) return '';
  if (restriction) return restriction.prompt;
  const tile = path();
  if (s.phase !== 'after') return '';
  if (tile === Path.GlassRidge && !isPendingFall()) return '';
  if (tile === Path.FaultLine) {
    if (rollDecision().rule !== pathName(tile)) return '';
    return active(Sky.Harmony) ? 'Restore Harmony at Narrow Crossing?' : 'Restore Balance at Narrow Crossing?';
  }

  if (tile !== Path.GlassRidge && tile !== Path.HiddenValley) return '';
  const fall = tile === Path.GlassRidge ? routes()[0] : null;
  const outcome = tile === Path.HiddenValley ? result() : null;
  const harmonyMoves = outcome === 'Harmony' ? pathChoices() : null;
  return ignoringPath(s.origin, () => {
    if (fall) {
      // Skipping an empty landing can put both Falls on the same island.
      const shorter = routes()[0];
      return shorter.x !== fall.x || shorter.catchAt !== fall.catchAt
        ? 'Ignore the extra step from Cloud’s Edge?' : '';
    }
    if (tile === Path.HiddenValley) {
      const restored = result();
      if (restored === 'Light' && outcome !== 'Light') {
        // Harmony already allows movement. Only offer a Light win when it
        // unlocks a destination or saves the Wanderer on an existing route.
        if (harmonyMoves && !pathChoices().some(move =>
          !harmonyMoves.some(old => old.x === move.x && (!old.w || move.w)))) return '';
        return hand().length === 1 ? 'Let your Guide lead you to a Light win?' : 'Let your Guides lead you to a Light win?';
      }
      if (outcome === 'Dark' && ['Balance','Harmony'].includes(restored))
        return 'Let your Guides break the fall with ' + restored + '?';
    }
    return '';
  });
}
function askBenevolence() {
  const prompt = benevolencePrompt();
  if (!prompt) return;
  closeDialog();
  askToQuiet(Sky.Benevolence, s.origin, prompt);
}
function quietOptions({star, x}) {
  const name = skyname(star);
  return [
    {label:'Quiet ' + name, option:'quiet', fn:() => star === Sky.Radiance ? play('move', x) : play('bless')},
    {label:'Keep ' + name, option:'keep', fn:() => { render(); focusDecision(); }},
  ];
}
// Decisions about the selected island share framing, controls and concealment.
function destinationPanel(x, title, prompt, options, skyward = true) {
  const location = s.seen[x] && isPath(x) ? pathName(at(x)) : boardLoc(x);
  const choices = options.map(({label,fn,option,guide}) =>
    button(window.CelestialControls.content({label, icon:guide == null ? '' : sigil(guide)}), fn,
      'turnOption' + (option === 'withdraw' ? ' withdraw' : ''), false, label, option));
  if (!skyward) return '<h2 tabindex="-1">' + title + ' · ' + esc(location) + '</h2><div class="sub">' +
    esc(prompt) + '</div><div class="controls">' + join(choices) + '</div>';
  return '<section id="turnTools" class="guideOffering" data-destination="' + x + '">' +
    '<div><h2 tabindex="-1">' + title + '</h2>' +
    '<strong>' + esc(location) + '</strong></div>' +
    '<div><div class="offerPrompt">' + esc(prompt) + '</div>' +
    '<div id="quickActions">' + join(choices) + '</div></div></section>';
}

// The Table and Skyward tray share a list of decisions. A held power already
// has a Table button on its card. Rerolls and the Wanderer belong on the dice
// and the board, so they do not get a second entry in the action tray.
const guideActions = {
  [Guide.Architect]: () => 'Swap Paths',
  [Guide.Shepherd]: () => guideTransferOptions(true).actionLabel,
};
// Dice and movement powers normally live on the dice and the board.
// If a Path suppresses them, give the blocked action a visible place.
const blockedPower = {
  [Guide.Seer]:'Reroll both', [Guide.Weaver]:'Reroll a die',
  [Guide.Alchemist]:'Flip a die', [Guide.Wanderer]:'Extra step',
};
function turnChoices(options = [], restriction = pathRestriction()) {
  if (architectPick || !mayPlay()) return [];
  const rows = [];
  const watcher = s.slot[here()];
  const landingActions = !lesson && globalThis.CelestialWorld?.isSkyward?.();
  if (landingActions && s.phase === 'offer' && practice?.moments) return guideOfferOptions();
  function power(guide, cardIndex) {
    const describe = guideActions[guide];
    const blockedTitle = restriction?.powers.get(guide);
    const disabled = !canUse(guide);
    if (disabled) {
      // Retain carried action buttons on ordinary turns. Off-turn rescues
      // and passive Guides have no persistent button to disable.
      const carriedAction = cardIndex != null && describe && canManageGuides();
      if (!landingActions || !(blockedTitle || carriedAction)) return;
    } else if (cardIndex != null && !describe) return;
    const title = blockedTitle || describe?.() ||
      (guide === Guide.Shepherd ? (recipient(s.a) ? 'Ask for a Guide' : 'Send a Guide') : undefined);
    rows.push({
      key: cardIndex == null ? 'borrow' : 'guide-' + guide,
      cardIndex, guide, title, disabled, caption: 'The ' + gname(guide),
      label: 'Use the ' + gname(guide), onSelect: () => use(guide),
    });
  }
  hand().forEach(power);
  if (active(Sky.Transcendence) && slot(here())) power(watcher);
  if (options.some(v => v.stay === 'Keep watch'))
    rows.push({key:'keepWatch', title:'Keep watch', caption:pathName(Path.BeaconHill), icon:'sun', onSelect:() => play('stay')});
  else if (options.some(v => v.stay === 'Stargaze'))
    rows.push({key:'stargaze', title:'Stargaze', caption:pathName(Path.Observatory), icon:'sky', onSelect:() => play('stay')});
  if (benevolencePrompt(restriction))
    rows.push({key:'bless', title:'Benevolence', icon:'sky', onSelect:askBenevolence});

  const discovering = landingActions && s.phase === 'discover';
  function transfer(key, title, icon, onSelect, guide) {
    const caption = guide == null ? '' : 'The ' + gname(guide);
    const label = caption ? title + ' the ' + gname(guide) : title;
    rows.push({key, title, caption, label, icon, onSelect, transfer:true});
  }
  const gift = guideTransferOptions(false);
  if (gift.actionLabel) transfer('give', gift.actionLabel, 'send', () => share());
  if (canPickUp()) transfer('take', 'Take', 'pick', () => play('pickUp'), watcher);
  else if (discovering && recipient(s.a)) transfer('take', 'Take', 'pick', () => play('discover', s.a), watcher);
  if (canReplaceWatcher() || (discovering && hand().length))
    transfer('swap', 'Swap with', 'swap', watcherMenu, watcher);
  if (canLeave()) transfer('leave', 'Leave Guide', 'leave', leavePrompt);
  return rows;
}

function guideOfferOptions() {
  return offers().map(([owner, guide]) => {
    const mine = owner === s.a;
    const caption = 'The ' + gname(guide);
    return {
      key:'offer-' + guide, group:'offering', title:mine ? 'Offer' : 'Request', caption, guide,
      label:mine ? caption : 'Request Martyr',
      onSelect:mine ? () => play('offer', owner, guide) : () => use(Guide.Martyr, owner),
    };
  });
}

function stage(castIndex, options, choices = turnChoices(options), quietChoice, pathHint) {
  const phase = s.phase,
    main = [],
    extra = [];
  const skyward = globalThis.CelestialWorld?.isSkyward?.();
  if (quietChoice?.star === Sky.Radiance)
    return destinationPanel(quietChoice.x, skyname(quietChoice.star), 'Take one more step?', quietOptions(quietChoice), skyward);
  if (skyward && phase === 'offer' && !lesson && !practice?.moments) {
    const picker = offeringPicker();
    if (picker) return picker;
  }
  // Keep tutorial targets and other players' consent prompts on their original controls.
  const landingActions = skyward && !lesson && !architectPick && mayPlay();
  const discovering = landingActions && phase === 'discover';
  let rollPair = false;
  let title = esc(who()) + '’s turn',
    outcome = '',
    desc = '',
    note = '';
  const player = token(s.a) + '<b>' + esc(who()) + '</b> · ' + loc(here());
  if (quietChoice) {
    title = skyward ? '' : skyname(quietChoice.star);
    desc = esc(quietChoice.prompt);
    for (const {label, fn, option} of quietOptions(quietChoice))
      main.push(button(label, fn, 'turnDecision starChoice', false, label, option));
  } else if (architectPick) {
    const { first } = architectPick;
    title = 'The Architect';
    desc = first === null ? (skyward ? 'Choose a platform to swap.' : 'Select a revealed Path on the board.')
      : 'Swap ' + pathName(at(first)) + ' with…';
    if (architectPick.side) {
      main.push(architectSide(-1, 'Dark'), button('Back', cancelArchitect, 'architectBack'), architectSide(1, 'Light'));
      note = 'Select a name to inspect the Path.';
    } else {
      main.push(button('Back', cancelArchitect));
      note = 'Travelers and Guides stay in place.';
    }
  } else if (pickingSky()) {
    const full = s.revealed.length === s.spread.length;
    title = s.rolled ? 'Choose a Celestial' : starInvitation;
    if (!s.rolled) {
      if (localGame()) extra.push(button('Set up players', setup));
    } else {
      if (observing()) {
        const n = s.preview?.length ?? 0;
        title = n === 2 ? 'Awaken one Celestial' : 'Stargazer’s Point';
        desc = n === 2 ? 'Choose one highlighted star. The other returns face down.'
          : n === 1 ? 'Choose a second star or select the first again to deselect it.'
          : 'Select two stars to inspect.' + (canQuiet() ? ' Or quiet another Celestial.' : '');
      } else {
        desc = full ? 'All twelve are revealed. Choose another Celestial to quiet it.'
          : canQuiet() && !lesson ? 'Reveal a star or quiet another Celestial.'
          : 'Stay here and reveal one card above the Paths.';
      }
      if (full) main.push(act('Keep the sky', 'stay'));
    }
  } else if (phase === 'before') {
    title = s.test ? testName() : 'Your turn';
    if (!skyward) {
      if (s.test)
        desc = here() > 0
          ? 'Light wins the game. Dark returns you to ' + loc(here() - 1) + '.'
          : beaconDestination() !== null
            ? 'Light leads to ' + loc(here() + 1) + ' or the Beacon. Dark ends the journey.'
            : 'Light returns you to ' + loc(here() + 1) + '. Dark ends the journey.';
      else if (protectedByFool()) desc = 'The Fool silences Path and sky for this traveler.';
      else if (path() >= 0) desc = '<b>' + pathName(path()) + '</b> · ' + paths[path()][1];
      else if (!here()) desc = 'Light lets you choose. Dark pulls you left.';
      else desc = pathStatus(here());
      if (s.turn === 1 && s.p.length === 2 && s.p.every((p) => p.h.length === 2))
        note = 'Both hands are full. Giving needs a free slot.';
      main.push(act('Roll dice', 'roll', 'primary turnAction'));
    } else rollPair = mayPlay();
  } else if (phase === 'oppression') {
    title = 'Oppression';
    desc = 'Reroll the Light die.';
  } else if (phase === 'after') {
    const { outcome: r, rule } = rollDecision();
    if (skyward && !online?.match?.prompt && ['Light', 'Dark', 'Balance', 'Harmony'].includes(r))
      outcome = ' data-outcome="' + r + '"';
    if (r === 'Balance') {
      title = skyward ? '' : 'Balance';
      desc = skyward ? movementReadout(r, options)
        : mayPlay() && !lesson ? 'No steps · Select your current Path to stay.' : 'No steps';
    } else if (r === 'Quiet' || r === 'Celestial') {
      title = r === 'Quiet' ? 'Quiet Skies' : 'Matching dice';
      desc =
        r === 'Quiet'
          ? 'Double ones · Turn all Celestials face down in place.'
          : 'All twelve Celestials are revealed.';
      main.push(act(r === 'Quiet' ? 'Quiet the Skies' : 'Stay here', 'settleTie',
        skyward && r === 'Quiet' ? 'clearSky' : 'primary'));
    } else if (s.test) {
      const summit = here() > 0;
      // Spectators see the same result even though only the active seat
      // receives the selectable landings.
      if (summit && r === 'Dark') {
        title = skyward ? '' : 'Select the previous Path';
        desc = 'Descend';
      } else if (!summit && canChooseDirection(r)) {
        title = skyward ? '' : testName();
        desc = r === 'Harmony' ? 'Balance + Harmony · Escape' : 'Escape';
      } else {
        title = summit ? 'Enlightenment awaits' : 'The Abyss awaits';
        desc = r === 'Harmony' ? 'Balance + Harmony · Take the final step.'
          : (rule || testName()) + ' · ' + r + ' wins';
      }
      if (!options.some(option => option.thresholdReturn))
        main.push(act('Confirm ' + r, 'resolveTest', 'primary thresholdConfirm ' + r));
    } else if (skyward) {
      title = 'Choose a Path';
      desc = esc(movementReadout(r, mayPlay() ? options : routes()));
    } else {
      title = r === 'Harmony' ? 'Balance' :
        options.length === 1 && !options[0].stay
          ? (r === 'Dark' ? 'Tap ' + boardLoc(options[0].x) + ' to fall' : 'Move to ' + boardLoc(options[0].x))
          : 'Choose a Path';
      const { forced } = bonuses(-1, r);
      const effects = [...new Set(options.flatMap((v) => v.effects ?? []))];
      const optional = effects
        .filter((b) => b !== 'Light 6' && !forced.includes(b))
        .map((b) => (b === gname(Guide.Wanderer) ? '✦ ' : '') + b + ' +1');
      desc = [
        rule,
        r === 'Harmony' ? 'Move one step or stay' :
          r === 'Dark' ? fallSummary(forced, options.find(v => v.fall)) : s.dice[0] === 6 ? 'Light 6 win' : 'Light wins',
        optional.length && 'Optional ' + optional.join(', '),
      ]
        .filter(Boolean)
        .join(' · ');
      const notice = options.length === 1 && catchNotice(options[0]);
      if (options.some(v => v.stay === 'Keep watch')) {
        note = 'Move or keep watch at the Beacon.';
      } else if (options.some(v => v.stay === 'Stargaze')) {
        note = 'Move or stay to watch the stars.';
      } else if (options.some(v => v.stay === 'Harmony')) {
        if (options.length === 1) note = blockedPathHint();
      } else if (options.some((v) => v.stay)) {
        note = canStayAtRampart()
          ? 'The Old Fortress lets you stay.'
          : blockedPathHint() + ' You may stay.';
      } else if (notice) {
        note = esc(notice) + '.';
      } else if (r === 'Dark' && options.some(v => !v.fall && restCatches(v.x))) {
        note = pathName(Path.Ledge) + ' breaks your fall.';
      } else if (options.length === 1 && options[0].fall) {
        const gap = loc(here() - options[0].steps);
        const distance = Math.abs(here() - options[0].x);
        note = gap + ' is empty.' + (options[0].catchAt !== null
          ? ' The Guardian can catch you there.'
          : options[0].x < 0 ? ' One extra step to ' + boardLoc(options[0].x) + '.'
          : ' ' + distance + ' platforms to ' + boardLoc(options[0].x) + '.');
      } else {
        const shortcuts = options.map(v => v.travel).filter(Boolean);
        if (shortcuts.length) note = '↶ ' + [...new Set(shortcuts)].join(' · ');
      }
    }
  } else if (phase === 'catch') {
    title = 'The Guardian';
    desc = (online ? 'Place' : esc(who(guardianOwner())) + ', place') + ' the Guardian at ' + loc(s.catchAt) +
      ' to catch ' + esc(who()) + '?';
    note = skyward && s.pending ? esc(movementReadout('Dark', [s.pending]))
      : fallSummary(bonuses(-1, 'Dark').forced, {fall: true, x: s.to});
    main.push(
      act('Place Guardian', 'catchFall', 'turnDecision catchChoice'),
      act(online ? 'Keep Guardian' : 'Fall to ' + boardLoc(s.to), 'fall', 'turnDecision catchChoice'),
    );
    if (!online && !lesson) main.push(act('Back', 'cancelMove', 'turnAction'));
  } else if (phase === 'offer') {
    title = 'Relinquish a Guide';
    desc = veiledThreshold(s.to) ? 'Who will watch over this place?' : 'Who will watch over ' + loc(s.to) + '?';
    if (!landingActions) {
      for (const offer of guideOfferOptions()) main.push(button(offer.label, offer.onSelect, 'offering'));
    }
    main.push(act('Back', 'cancelMove', 'turnAction'));
  } else if (discovering) {
    const k = s.slot[here()];
    title = 'The ' + gname(k) + ' awaits';
    main.push(act('End turn', 'endDiscovery', 'primary turnAction'));
  } else if (phase === 'discover') {
    const k = s.slot[here()];
    title = 'The ' + gname(k) + ' awaits';
    desc = (s.landingFall ? esc(s.landingFall) + ' · ' : '') + guides[k][2];
    if (recipient(s.a)) main.push(act('Take the ' + gname(k), 'discover', '', s.a));
    for (const g of hand()) main.push(act('Swap the ' + gname(g), 'discover', '', s.a, g));
    main.push(act('Leave here', 'discover', '', -1));
  } else if (phase === 'done') {
    title = s.landingFall ? esc(s.landingFall) : here() === s.origin ? 'Roll resolved' : 'Arrival';
    // Movement and discoveries have already played on the board. A quieted
    // star has no sky caption, so keep its confirmation for a matching pair.
    if (!skyward || (s.dice && s.dice[0] === s.dice[1] &&
        (!skies[s.sky] || s.done !== skyAnnouncement(s.sky)))) desc = esc(s.done);
    main.push(act(skyward ? 'End turn' : 'End turn →', 'nextTurn', 'primary turnAction'));
    if (!skyward) note = 'Next · ' + esc(who((s.a + 1) % s.p.length));
  } else if (phase === 'end') {
    title = s.end;
    desc = esc(s.log[0][1]);
    if (s.end === 'Enlightenment')
      note = 'Along the way · ' + arr(lightLimit(), (i) => gname(s.slot[i + 1])).join(' · ');
    if (localGame()) main.push(button('New journey', setup, 'primary'));
    else if (online && online.host === online.you)
      main.push(button('Return to room', () => roomUpdate('reset'), 'primary'));
    else if (online) desc += ' ' + endingHostHint();
    if (!skyward) main.push(button('Journey log', historyView));
  }

  for (const choice of choices) {
    if (choice.disabled || choice.cardIndex != null) continue;
    const cls = choice.group ? choice.group + ' ' + choice.key : choice.key;
    extra.push(button(esc(choice.label || choice.title), choice.onSelect, cls));
  }
  if (online && phase !== 'end' && !mayPlay()) {
    const request = online.match.prompt;
    const deciding = online.match.decision;
    main.length = extra.length = 0;
    note = '';
    if (request && controls(deciding)) {
      if (request.kind === 'request') {
        title = 'The Shepherd';
        desc = esc(who()) + ' asks ' + esc(who(deciding)) + ' for a Guide.';
        main.push(button('Accept', () => answerShepherd(deciding, true, true), 'acceptRequest'));
      } else if (request.kind === 'martyr') {
        title = 'Offer the Martyr?';
        desc = esc(who()) + ' asks you to watch over ' + boardLoc(s.to) + '.';
        main.push(act('Offer Martyr', 'respond', 'primary', true));
      } else {
        title = 'Accept the ' + gname(request.guide) + '?';
        desc = esc(who()) + ' offers the ' + esc(gname(request.guide)) + ' to ' + esc(who(deciding)) + '.';
        main.push(act('Accept Guide', 'respond', 'primary', true));
      }
      main.push(act('Decline', 'respond', '', false));
    } else {
      if (pickingSky()) {
        title = 'Choosing a Celestial';
        if (!s.rolled) desc = '';
      } else if (phase === 'oppression') desc = 'Light shows 6. ' + esc(who()) +
        ' must reroll the Light die.';
      else if (phase === 'before') title = s.test ? testName() : 'Preparing to roll';
      else if (phase === 'after' && !s.test && !(skyward && result() === 'Balance')) title = 'Resolving the roll';
      else if (phase === 'catch') {
        title = 'Guardian’s choice';
        desc = esc(who(deciding)) + ' can place the Guardian at ' + loc(s.catchAt) + '.';
      }
      else if (phase === 'offer') title = 'Choosing a Guide';
      if (request) {
        title = request.kind === 'martyr' ? 'Martyr requested'
          : request.kind === 'request' ? 'Guide requested' : 'Guide offered';
        desc = esc(who(deciding)) + ' is deciding.';
      }
      note = 'Waiting for ' + esc(controllerName(deciding));
    }
    if (request && controls(s.a))
      main.push(act(request.kind === 'gift' ? 'Withdraw offer' : 'Withdraw request', 'withdraw', 'withdraw'));
  }
  const rolls = !quietChoice && !architectPick && (phase === 'after' || castIndex !== null) ? s.rollNotes : [];
  // Only the unrolled pair shares a target. After a roll, each die owns its effects.
  const face = i => cube(i, castIndex);
  const faces = face(1) + (skyward ? '' : '<span class="gold">✧</span>') + face(0);
  const dice = rollPair
    ? `<button type="button" class="dice rollPair primary turnAction" aria-label="Roll both dice" onclick="play('roll')">${faces}</button>`
    : `<div${quietChoice ? ' inert' : ''} class="dice ${castIndex === BOTH_DICE ? 'cast' : ''}">${faces}</div>`;
  return `<small class="turn">${player}</small>
    <h2 tabindex="-1">${title}</h2>
    ${dice}
    <div class="sub"${outcome}>${desc}</div>
    ${join(rolls.slice(-2).map((t) => '<div class="roll-note">' + esc(t) + '</div>'))}
    <div class="controls">${join(main)}</div><div class="controls extra">${join(extra)}</div>
    ${pathHint ? '<div class="hint pathRestriction">' + esc(pathHint) + '</div>' :
      note ? '<div class="hint">' + note + '</div>' : ''}
  `;
}

function displayedStarActive(k, sky) {
  return (sky !== s && k === Sky.Radiance) || active(k);
}
function band(sky = s) {
  const ready = providenceReady(),
    k = s.phase === 'oppression' ? Sky.Oppression : ready ? Sky.Providence : sky.sky;
  const status = sky === s ? skyStatus(k) : '';
  const tone = { Clear: '#b8c6de', Light: '#f6d498', Dark: '#d5b4ff', Neutral: '#9fe4df' }[alignment(k)];
  const count = sky.revealed.filter(id => displayedStarActive(id,sky)).length;
  const entry = globalThis.CelestialWorld?.isSkyward?.() ? '' :
    `<button class="entry" onclick="historyView()"><div><small>Journey log · Turn ${s.turn}</small>
    <div class="sub">${join(s.log.slice(0, 2).map((l) => esc(l[1]) + ' '))}</div></div><span class="gold">›</span></button>`;
  return `<button class="sky ${ready ? 'ready' : ''}" style="--tone:${tone}" onclick="skyDetails(${k})">
    ${sigil(10 + k)}
    <div><div class="flex wrap"><span class="name">${skyname(k)}</span>
    <small>${sky.revealed.length} revealed · ${count} in effect</small></div>
    <div class="sub">${skies[k]?.[1] || 'No Celestial is active.'}</div>
    ${status ? '<div class="effect-status">' + status + '</div>' : ''}</div></button>${entry}`;
}

// The move is already authoritative. Hold only this client's next decision
// until its own animation ends. Undo, menus and camera controls remain live.
let waitingForTravel = false;
// The room commits a whole move at once. Keep the spent seal visible, but
// inert, through the last hop. A view switch, Undo or cancellation settles it.
let travelSky = false;
function paintTravelSky(sky) {
  const table = $('table');
  paint(table.querySelector('.skyRow'), spreadRow(sky));
  paint(table.querySelector('.band'), band(sky));
  table.querySelector('.band .sky').inert = sky !== s && sky.sky === Sky.Radiance;
  window.CelestialStars?.sync();
  window.Skyward?.syncLights?.(sky);
}
function holdTravelSky(previous) {
  travelSky = true;
  paintTravelSky(previous);
}
function finishTravelSky() {
  if (!travelSky) return;
  travelSky = false;
  paintTravelSky(s);
}
// A confirmed turn update, locally or from the room. Communion may also
// put a star away, but only these actions consume its power.
let blessingPause = null;
function presentStarSpend(previous) {
  if (previous.blessedAt == null && s.blessedAt != null) {
    globalThis.CelestialStars?.spend?.(previous, Sky.Benevolence);
    const duration = globalThis.CelestialWorld?.blessPath?.(s.blessedAt);
    if (duration > 0) {
      blessingPause = {turn:s.turn, actor:s.a, x:s.blessedAt,
        timer:setTimeout(() => finishBlessing(true), duration)};
      syncDecisionPause();
    }
  } else if (previous.phase === 'after' && s.phase === 'after' &&
      previous.revealed.includes(Sky.Providence) && !s.revealed.includes(Sky.Providence)) {
    globalThis.CelestialStars?.spend?.(previous, Sky.Providence);
  }
  // Radiance waits for the final contact in travel().
}
function finishBlessing(restoreFocus = false) {
  if (!blessingPause) return;
  clearTimeout(blessingPause.timer);
  blessingPause = null;
  syncDecisionPause(restoreFocus);
}
function travelPending() { return waitingForTravel || !!blessingPause }
function setTravelPending(pending, restoreFocus = false) {
  if (waitingForTravel === pending) return;
  waitingForTravel = pending;
  if (!pending) finishTravelSky();
  syncDecisionPause(restoreFocus);
}
function syncDecisionPause(restoreFocus = false) {
  const pending = travelPending();
  if (m.open && !pending && restoreFocus) refreshCollection();
  if (!pending && restoreFocus && online?.match?.prompt?.kind === 'request')
    window.Skyward?.checkShepherdRequest?.();
  window.CelestialReactions?.sync();
  const table = $('table');
  const stage = table.querySelector('.stage');
  if (stage?.style) {
    stage.style.visibility = waitingForTravel ? 'hidden' : '';
    stage.classList?.toggle('blessing', !!blessingPause);
    stage.setAttribute('aria-busy', String(pending));
  }
  for (const el of table.querySelectorAll('.table, .board')) el.inert = pending;
  const roster = $('companions');
  if (roster) roster.inert = pending || !!architectPick;
  if (restoreFocus && !pending && !mainTable.hidden && !m.open && !$('opening').open &&
      (!document.activeElement || document.activeElement === document.body)) focusDecision();
}

// Animate a visual copy so the real token is already at the legal destination.
function travel(from, player = s.a, steps = null, previous = null) {
  const spent = previous?.revealed.includes(Sky.Radiance) && !s.revealed.includes(Sky.Radiance);
  const fall=steps && ['fall','hardFall'].includes(steps[0]);
  const settled = () => { if(steps)journeyAudio.play(fall?steps:[steps.at(-1)]) };
  if (document.body.classList.contains('is-world')) {
    window.CelestialWorld?.beginTravel?.(player, spent ? () => {
      if (!travelSky) return;
      finishTravelSky();
      globalThis.CelestialStars?.spend?.(previous, Sky.Radiance);
    } : null);
    if (spent && travelPending()) holdTravelSky(previous);
    if (steps && !window.CelestialWorld?.stepSounds?.(steps)) settled();
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return settled();
  const board = document.querySelector('.board');
  const token = board.querySelector('.trail [data-traveler="' + player + '"]');
  if (!token?.animate) return settled();
  const first = visibleBoardNums()[0];
  const start = board.children[from - first].getBoundingClientRect();
  const end = token.getBoundingClientRect();
  const area = board.getBoundingClientRect();
  const ghost = token.cloneNode(true);
  ghost.className = 'token flight';
  ghost.setAttribute('aria-hidden', 'true');
  ghost.style.left = end.left - area.left + board.scrollLeft + 'px';
  ghost.style.top = end.top - area.top + 'px';
  board.append(ghost);
  const offset = start.left + start.width / 2 - end.left - end.width / 2;
  const count=steps?Math.abs(s.p[player].x-from):1;
  const stride=count===1?280:count<=3?395:340;
  const duration=count*stride, pause=65;
  const frames=[{transform:'translateX('+offset+'px)',offset:0}];
  let x=offset;
  for(let i=1;i<=count;i++){
    const n=from+i*Math.sign(s.p[player].x-from);
    const rect=board.children[n-first].getBoundingClientRect();
    const dest=i===count?0:rect.left+rect.width/2-end.left-end.width/2;
    frames.push({transform:'translate('+(x+dest)/2+'px,-12px)',offset:((i-.5)*stride-pause/2)/duration},
      {transform:'translateX('+dest+'px)',offset:(i*stride-pause)/duration},
      {transform:'translateX('+dest+'px)',offset:i/count});
    x=dest;
  }
  const trip=ghost.animate(frames,{duration});
  token.animate([{opacity:0},{opacity:0,offset:1}],duration);
  if(fall && count===1)settled();
  else if(steps){
    if(!fall && steps.at(-1)!=='move'){
      token.closest('.tile')?.querySelector('.watch')?.animate(
        [{opacity:0},{opacity:0,offset:1-pause/duration},{opacity:1}],duration);
    }
    if (spent) holdTravelSky(previous);
    const journey={count,stride,pause,fall};
    beginFootfalls(journey,steps);
    function onFrame(){
      if(!ghost.isConnected || trip.currentTime===null)return;
      const now=performance.now();
      journey.start=now-trip.currentTime;
      if (spent && trip.currentTime >= duration - pause) finishTravelSky();
      soundFootfalls(journey,now);
      if(journey.cues)requestAnimationFrame(onFrame);
    }
    requestAnimationFrame(onFrame);
  }
  setTravelPending(true);
  trip.onfinish = trip.oncancel = () => {
    // A new board, a view change or Undo may already have removed this trip.
    if (!ghost.isConnected) return;
    ghost.remove();
    setTravelPending(false, true);
  };
}
function centerPaths() {
  if (document.body.classList.contains('is-world')) return;
  const board = document.querySelector('.board');
  if (!board || architectPick || board.clientWidth >= board.scrollWidth) return;
  const targets = board.querySelectorAll('.here,.reachable,.pending');
  if (!targets.length) return;
  const left = targets[0].parentElement.offsetLeft;
  const right =
    targets[targets.length - 1].parentElement.offsetLeft + targets[targets.length - 1].offsetWidth;
  const current = board.querySelector('.here').parentElement;
  const center =
    right - left <= board.clientWidth
      ? (left + right) / 2
      : current.offsetLeft + current.clientWidth / 2;
  // Keep a player's deliberate pan while the same decision still fits.
  const key = [board.clientWidth, here(), targets.length, left, right].join('/');
  if (
    board.viewKey !== key ||
    left < board.scrollLeft ||
    right > board.scrollLeft + board.clientWidth
  )
    board.scrollLeft = center - board.clientWidth / 2;
  board.viewKey = key;
}
window.addEventListener('resize', centerPaths);
function focusDecision() {
  if (travelPending() || window.CelestialReactions?.isOpen()) return;
  if (document.body.classList.contains('is-world') && window.Skyward) return window.Skyward.focus();
  if (lesson) return tutorialFocus();
  if (online && (m.open || !(controls(online.match.decision) || (online.match.prompt && controls(s.a))))) return;
  focusDecisionHeading();
}
function focusDecisionHeading() {
  const stage = $('table').querySelector('.stage');
  if (!stage) return;
  const heading = stage.querySelector('h2');
  heading.focus({preventScroll:true});
  // Compact dice and action layouts hide their heading. Give the group
  // neutral focus instead of preselecting a Guide, die or primary action.
  if (document.activeElement !== heading) {
    stage.tabIndex = -1;
    stage.style.outline = 'none';
    stage.focus({preventScroll:true});
  }
}
function firstDecisionOption(stage, skyward) {
  if (stage.classList.contains('playingFinale')) return null;
  const table = $('table');
  if (stage.classList.contains('confirmingHere')) return stage.querySelector('.starChoice:enabled');
  const star = table.querySelector('.picking .back:enabled, .picking .preview:enabled') ||
    table.querySelector('.picking .canQuiet:enabled');
  if (star) return star;
  const path = skyward ? stage.querySelector('.landingRow button:enabled') :
    table.querySelector('.tile.architect-option:enabled, .tile.reachable:enabled');
  if (path) return path;
  const roll = skyward && stage.querySelector('button.rollPair:enabled');
  if (roll) return roll;
  // Quiet Skies remains the primary decision even with transfers above it.
  const clearSky = skyward && stage.querySelector('#quickActions .clearSky:enabled');
  if (clearSky) return clearSky;
  const actions = skyward && stage.querySelector('#quickActions button:enabled');
  // Choose the offered Guide or the first action at a newly discovered
  // Path before the secondary Back / End turn controls.
  if (actions && (s.phase === 'offer' || s.phase === 'discover')) return actions;
  const main = stage.querySelector('.controls');
  return main?.querySelector('button:enabled') || actions ||
    stage.querySelector('button.die:enabled') || (!skyward && stage.querySelector('.controls.extra button:enabled'));
}
// Forward Tab enters a fresh decision. Once a real control has focus,
// native Tab order and the existing arrow-key handlers take over.
function enterDecision(e) {
  if (e.key !== 'Tab' || e.shiftKey || e.altKey || e.ctrlKey || e.metaKey || e.isComposing ||
      e.defaultPrevented || mainTable.hidden || $('opening').open || travelPending() ||
      window.CelestialReactions?.isOpen()) return;
  const skyward = document.body.classList.contains('is-world');
  let first;
  if (m.open) {
    if (e.target !== $('modalHeading')) return;
    first = m.querySelector('button.choice:enabled, #commitPath, .wayChoices button:enabled');
  } else {
    if (lesson || document.body.classList.contains('cleanSky') || document.body.classList.contains('editing') ||
        (online && s.phase !== 'end' && !controls(online.match?.decision) && !(online.match.prompt && controls(s.a)))) return;
    const stage = $('table').querySelector('.stage');
    if (!stage || ![document.body,stage,stage.querySelector('h2'),stage.querySelector('.landingRow')].includes(e.target))return;
    first = firstDecisionOption(stage, skyward);
  }
  if (!first || first.disabled || first.closest('[inert]')) return;
  e.preventDefault();
  first.focus({preventScroll:skyward && !m.open});
}
window.addEventListener('keydown', enterDecision, true);
function moveFocus(e) {
  if (!['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  const destinations = [...document.querySelectorAll('.tile.reachable, .tile.architect-option, .tile.architect-first')];
  const i = destinations.indexOf(e.target);
  if (i < 0) return;
  e.preventDefault();
  destinations[
    (i + (e.key === 'ArrowLeft' ? -1 : 1) + destinations.length) % destinations.length
  ].focus();
}
function paint(node, html) {
  if (node._html !== html) {
    node.innerHTML = html;
    node._html = html;
  }
}
// A handoff is still the traveler's own nextTurn command. Other room
// clients must not send it, and Undo should reverse the last real decision.
let handoffTimer;
function onlyEndTurnLeft() {
  return s?.phase === 'done' && !lesson && !practice?.moments && !practice?.showcase && !architectPick &&
    mayPlay() && controls(s.a) && !turnChoices().some(choice => !choice.disabled);
}
function scheduleHandoff(panel) {
  clearTimeout(handoffTimer);
  if (!onlyEndTurnLeft()) return;
  const button = panel.querySelector('.turnAction');
  if (button) {
    button.hidden = true;
    button.disabled = true;
    const tools = panel.querySelector('#turnTools');
    if (tools) tools.hidden = true;
  }
  const room = session, turn = s.turn, actor = s.a;
  function advance() {
    // Camera changes can rebuild the action buttons without changing the turn.
    if (mainTable.hidden || session !== room || turn !== s?.turn || actor !== s.a ||
        !onlyEndTurnLeft()) return;
    // Wait for the final footstep, gift, or sky effect, and for the room
    // to acknowledge any predicted action before sending a new command.
    if (travelPending() || window.CelestialWorld?.scriptedAnimation?.() ||
        window.CelestialStars?.quieting?.() || m.open || $('opening').open ||
        (online && (!session?.ready || sending || session.outbox.length || pausedTraveler()))) {
      handoffTimer = setTimeout(advance, 140);
      return;
    }
    if (online) roomAction('nextTurn', []);
    else changeState(commands.nextTurn, null, true, true);
  }
  handoffTimer = setTimeout(advance, 720);
}
function render(castIndex = null, selection = null, localCast = false) {
  setTravelPending(false);
  if (blessingPause && (s.turn !== blessingPause.turn || s.a !== blessingPause.actor ||
      s.blessedAt !== blessingPause.x || !globalThis.CelestialWorld?.isSkyward?.())) finishBlessing();
  const quietChoice = selection?.quietChoice;
  const confirmingHere = quietChoice?.star === Sky.Benevolence;
  architectPick = quietChoice ? null : selection;
  actions = [];
  document.documentElement.style.setProperty('--active', colors[s.a]);
  const table = $('table'),
    positions = visibleBoardNums(),
    lights = positions.filter((x) => x > 0),
    options = quietChoice && !confirmingHere ? [] : pathChoices();
  if (!table.firstChild) {
    table.innerHTML =
      '<div class="skyRow"></div><div class="route between"></div>' +
      '<div class="board" role="group" aria-label="Journey Paths"></div>' +
      '<div class="band"></div><div class="table"><section class="stage panel" aria-live="polite" aria-atomic="true"></section></div><footer class="between"></footer>';
    table.querySelector('.board').addEventListener('keydown', moveFocus);
    table.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && architectPick) {
        e.preventDefault();
        cancelArchitect();
      }
    });
  }
  paint(table.querySelector('.skyRow'), spreadRow());
  table.querySelector('.skyRow').inert = !!architectPick || confirmingHere;
  paint(
    table.querySelector('.route'),
    `<div class="side violet">☾ &nbsp;Dark</div>
    ${architectPick
      ? '<small class="aqua">' + (architectPick.first === null ? 'Select first Path' : 'Swap ' + loc(architectPick.first) + ' with…') + '</small>'
      : '<div class="progress">' + join(lights.map((x) => '<i class="pip ' + (slot(x) ? 'filled' : '') + '"></i>')) +
        '<small>' + lights.filter(slot).length + ' / ' + lights.length + ' Light locations guided</small></div>'}
    <div class="side gold">Light &nbsp;☀</div>`,
  );
  const board = table.querySelector('.board');
  board.querySelector('.flight')?.remove();
  if (board.children.length !== positions.length) {
    board.style.setProperty('--places', positions.length);
    board.classList.toggle('long', positions.length > 11);
    board.innerHTML = join(positions.map(() => '<div class="pathSlot"></div>'));
  }
  const span = [here(), ...options.map((r) => r.x)];
  const visible = Math.max(4, Math.max(...span) - Math.min(...span) + 1);
  board.style.setProperty('--visible', visible);
  board.classList.toggle('compact', visible > 5);
  board.classList.toggle('choosing', !!options.length);
  // Keep the same arrows, trails and framing. The decision owns input only.
  board.inert = confirmingHere || travelPending();
  positions.forEach((x, i) => paint(board.children[i], tile(x, options)));
  paint(table.querySelector('.band'), band());
  table.querySelector('.band .sky').inert = !!architectPick || confirmingHere;
  const players = table.querySelector('.table');
  players.className = 'table n' + s.p.length;
  const turnPanel = players.firstElementChild;
  turnPanel.classList.toggle('landed-cast', localCast);
  turnPanel.classList.toggle('confirmingHere', confirmingHere);
  const restriction = quietChoice ? null : pathRestriction();
  turnPanel.turnChoices = quietChoice ? [] : turnChoices(options, restriction);
  turnPanel.innerHTML = stage(castIndex, options, turnPanel.turnChoices, quietChoice, restriction?.hint);
  while (players.lastElementChild !== turnPanel) players.lastElementChild.remove();
  players.insertAdjacentHTML('beforeend', join(s.p.map(seat)));
  if (confirmingHere) for (const panel of players.querySelectorAll('.seat')) panel.inert = true;
  const undoButton = localGame() ? `<button onclick="undo()" ${historyStack.length ? '' : 'disabled'}>↶ Undo</button>` : '';
  table.querySelector('footer').innerHTML = `<div>Round ${1 + Math.floor((s.turn - 1) / s.p.length)}
    · ${s.p.length} travelers · ${positions.filter((x) => x < 0 && slot(x)).length} Guides in Darkness</div>
    <div class="flex"><span id="saved"></span>${undoButton}</div>`;
  tableNavigation();
  $('saved').textContent = saveGame();
  syncScore();
  if (lesson) tutorialPaint();
  window.CelestialWorld?.sync(options);
  if (blessingPause) syncDecisionPause();
  scheduleHandoff(turnPanel);
  if (lesson) tutorialNarration();
  if (m.open) refreshCollection();
  // Table view and reduced motion see a still frame. The shared room
  // still protects everyone else's first viewing for the same interval.
  if (s.phase==='end' && online && online.host===online.you) {
    const wait = (session?.endReadyAt ?? 0)-performance.now();
    const back = turnPanel.querySelector('.controls .primary');
    if (back && wait>0) {
      back.disabled=true;
      setTimeout(()=>{back.disabled=false},Math.ceil(wait));
    }
  }
  if(castIndex!==null){
    const dice=turnPanel.querySelector('.dice');
    for(const effect of dice?.getAnimations?.({subtree:true})??[])window.CelestialReactions?.track(effect);
  }
  window.CelestialReactions?.sync();
  centerPaths();
}
