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
    '" title="' +
    esc(who(i)) +
    '">' +
    (i + 1) +
    '</span>'
  );
}
// Only the completed swap is a game action. The first pick stays on this tab.
let architectPick = null;
function chooseArchitectPaths(first = null) {
  if (!mayPlay() || !canUse(Guide.Architect)) return;
  const pairs = swaps().filter((pair) => first === null || pair.includes(first));
  const targets = new Set(pairs.flat());
  targets.delete(first);
  if (!targets.size) return;
  if (first !== (architectPick?.first ?? null))
    journeyAudio.play([first === null ? 'architectDeselect' : 'architectSelect']);
  render(null, { first, targets });
  focusDecision();
}
function cancelArchitect() {
  if (architectPick?.first != null) journeyAudio.play(['architectDeselect']);
  render();
  focusDecision();
}
// Each highlighted destination resolves to one move or fall.
function pathChoices() {
  if (architectPick || !mayPlay()) return [];
  const all = routes(),
    open = all.filter((r) => !r.block),
    reason = stayReason(all);
  // A successful Abyss Roll still offers the usual step back. Only show
  // it as a second landing when there is a real choice of destinations.
  if (s.test && open.some(r => r.travel === pathName(Path.BeaconHill)))
    open.unshift({ x: here() + 1, escape: true, effects: [], steps: 1, catchAt: null });
  if (reason) open.push({ x: here(), stay: reason });
  return open;
}
function fallSummary(forced) {
  return [
    hardFall() ? 'Hard Fall · 2 steps' : 'Fall · 1 step',
    ...forced.filter((b) => b !== 'Hard Fall').map((b) => b + ' +1 required'),
  ].join(' · ');
}
function routeDescription(r) {
  if (r.stay === 'Keep watch') return r.stay;
  if (r.stay) return 'Stay here · ' + r.stay;
  if (r.escape) return 'Step back to ' + loc(r.x);
  if (r.travel === pathName(Path.BeaconHill)) return 'Follow the Watchfire to ' + loc(r.x);
  const cost = r.x > 0 && !slot(r.x);
  const falling = result() === 'Dark';
  return [
    (falling ? (hardFall() ? 'Hard Fall to ' : 'Fall to ') : 'Move to ') + loc(r.x),
    r.travel,
    ...r.effects.filter((b) => b !== 'Hard Fall').map(b=>b==='Light 6'?'Light 6 win':b),
    r.fall && r.x < 0 && 'Empty landing +1',
    cost && (hand().length ? 'Offer a Guide' : 'Needs the Martyr'),
    r.catchAt !== null && 'Guardian can catch at ' + loc(r.catchAt),
  ]
    .filter(Boolean)
    .join(' · ');
}
function selectPath(x) {
  if (architectPick) {
    const { first, targets } = architectPick;
    if (x === first) return chooseArchitectPaths();
    if (!targets.has(x)) return;
    if (first === null) return chooseArchitectPaths(x);
    return play('swap', Math.min(first, x), Math.max(first, x));
  }
  const route = pathChoices().find((r) => r.x === x);
  if (!route) return inspect(x);
  if (route.escape) play('resolveTest');
  else if (route.stay) play('stay');
  else play('move', x);
}
const landscape = new Map();
function tile(x, options) {
  const found = s.seen[x],
    route = options.find((r) => r.x === x);
  const n = !x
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
  const cost = route && !route.stay && x > 0 && !slot(x);
  const watcher = status.replace(/^(The (?:Archi|Alche|Wand|Shep|Guar|Mart|Weav))/, '$1<wbr>');
  const summary = cost
    ? hand().length
      ? 'Offer'
      : 'Martyr'
    : x === 0
      ? 'Open'
      : !slot(x)
        ? '—'
        : x < 0 && !s.known[x]
          ? '✧'
          : watcher;
  const info = (isPath(x) && found ? n + ' · ' : '') +
    (status === 'Empty' && found && at(x) === Path.BeaconHill ? 'No Guide' : status);
  const first = architectPick?.first === x;
  const target = architectPick?.targets.has(x);
  const action = first ? 'Deselect ' + loc(x)
    : target ? (architectPick.first === null ? 'Select ' : 'Swap with ') + loc(x)
    : route ? routeDescription(route) : 'Inspect ' + loc(x);
  const label = action + ' · ' + info;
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
      : route.travel
        ? '↶ ' + distance
        : (route.w ? '✦ ' : '') +
          (x < here() ? (result() === 'Dark' ? '↙ ' : '← ') + distance : distance + ' →'));
  return `<button class="${classes.filter(Boolean).join(' ')}" data-x="${x}" onclick="selectPath(${x})"
    ${architectPick ? first ? 'aria-pressed="true"' : target ? 'aria-pressed="false"' : 'disabled' : ''}
    title="${label}" aria-label="${label}">
    <span class="scene"><img class="art" alt="" draggable="false" src="${landscape.get(key)}">
      <span class="position">${!x ? 0 : (x < 0 ? '−' : '+') + Math.abs(x)}</span>
      <span class="trail">${join(s.p.map((p, i) => (p.x === x ? token(i) : '')))}</span>
      ${route ? '<span class="distance">' + badge + '</span>' : ''}
      ${first || target ? '<span class="distance">' + (first ? '✓' : '↔') + '</span>' : ''}
      <span class="caption ${found ? '' : 'hide'}"><span class="full">${caption}</span>
        <span class="short">${x === 0 ? n : (x > 0 ? '+' : '−') + Math.abs(x)}</span></span>
    </span>
    <span class="watch ${cost ? 'cost' : slot(x) ? 'on' : 'empty'}"><span class="full">${cost ? (hand().length ? 'Offer Guide' : 'Martyr') : watcher}</span><span class="short">${summary}</span></span>
  </button>${route && (found || !window.CelestialWorld?.isSkyward?.()) ? '<button class="inspect" aria-label="Inspect ' + loc(x) + '" onclick="inspect(' + x + ')">i</button>' : ''}`;
}
function cube(i, castIndex) {
  let n = s.dice?.[i],
    color = i ? '#f2defe' : '#593613',
    spots = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const { available, blocked } = dieChoices(i);
  const clickable = available.length + blocked.length > 0;
  const locked = clickable && !available.length;
  const bonus = n && s.phase === 'after' ? scores()[i] - n : 0;
  const tag = clickable ? 'button' : 'div';
  const spoken = (i ? 'Dark' : 'Light') + ' die' + (n ? ', showing ' + n : ', unrolled') +
    (bonus ? ', plus ' + bonus + ', total ' + (n + bonus) : '');
  const attrs = clickable
    ? ' onclick="dieMenu(' +
      i +
      ')" aria-label="' + (locked ? 'Inspect blocked effects for ' : 'Change ') +
      spoken + '" aria-haspopup="dialog" title="' +
      esc([...available.map(dieLabel), ...blocked.map(([name, reason]) => name + ' · ' + reason)].join('  /  ')) + '"'
    : ' role="img" aria-label="' + spoken + '"';
  return (
    '<' +
    tag +
    attrs +
    ' class="die ' +
    (i ? 'dark' : '') +
    (locked ? ' blockedOnly' : '') +
    (castIndex === i ? ' cast' : '') +
    '"><svg viewBox="0 0 70 70" aria-hidden="true"><defs><linearGradient id="face' +
    i +
    '" x2="1" y2="1"><stop stop-color="' +
    (i ? '#a988db' : '#fff2cf') +
    '"/><stop offset="1" stop-color="' +
    (i ? '#594388' : '#e9b56a') +
    '"/></linearGradient></defs><rect x=".6" y=".6" width="68.8" height="68.8" rx="14" stroke="' +
    (i ? '#cdb2f6' : '#fff0cd') +
    '" fill="url(#face' +
    i +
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
    (n ? ' ' + n + (bonus ? ' + ' + bonus + ' = ' + (n + bonus) : '') : '') +
    '</small></' +
    tag +
    '>'
  );
}
function button(label, fn, cls = '', dialog = false) {
  const list = dialog ? dlgActions : actions;
  return (
    '<button class="' +
    cls +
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
  if (m.querySelector('button.choice:enabled')) focusChoiceHeading();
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
  if (online) return roomAction(name, args);
  changeState(() => commands[name](...args), castFor(name, args), true);
}
function localGame() {
  return localPlayEnabled && !online && !lesson;
}
function changeState(fn, castIndex = null, appliedAction = false) {
  if (online) return;
  closeDialog();
  const before = JSON.stringify(s);
  if (localGame()) historyStack.push(before);
  if (historyStack.length > 70) historyStack.shift();
  fn();
  if (lesson) tutorialChanged();
  const previous = appliedAction && !lesson?.retry ? JSON.parse(before) : null;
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
function guideEffect(k, owner) {
  if (owner === s.a && active(Sky.Duality)) {
    if (k === Guide.Weaver) return 'Duality · Reroll both dice once.';
    if (k === Guide.Alchemist) return 'Duality · Flip both dice, even doubles.';
  }
  return guides[k][2];
}
function use(k, owner = s.a) {
  if (travelPending()) return;
  if (!mayPlay() || !canUse(k, owner)) return guideInfo(k, owner);
  if (k === Guide.Martyr && online && !controls(owner)) return play('offer', owner, k);
  if (k === 5)
    return choose(
      'Offer the Martyr',
      esc(who(owner)) + ' can relinquish the Martyr at ' + loc(s.to) + ' for ' + esc(who()) + '.',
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
  const paired = active(Sky.Duality);
  for (const k of companions()) {
    if (![Guide.Alchemist, Guide.Weaver, Guide.Seer].includes(k) || offered(k)) continue;
    if (k === Guide.Alchemist && !paired && s.dice[index] < s.dice[1 - index]) continue;
    blocked.push(['The ' + gname(k), guideReason(k, s.a)]);
  }
  const providence = skyname(Sky.Providence);
  if ((!index || paired) && s.dice[0] === 1 && s.revealed.includes(Sky.Providence) && !offered(providence))
    blocked.push([providence, skyStatus(Sky.Providence)]);
  const echo = pathName(Path.EchoCave);
  if ((index || paired) && at(s.origin) === Path.EchoCave && !offered(echo))
    blocked.push([echo, pathStatus(s.origin)]);
  return { available, blocked };
}
function dieLabel({ source, index }) {
  const prefix = (typeof source === 'number' ? 'The ' + gname(source) : source) + ' · ';
  if (source === Guide.Alchemist && index === BOTH_DICE) {
    const [light, dark] = s.dice;
    return prefix + 'Flip both · Light ' + light + ' → ' + oppositeFace(light) +
      ' · Dark ' + dark + ' → ' + oppositeFace(dark);
  }
  if (index === BOTH_DICE) return prefix + 'Reroll both';
  const n = s.dice[index], name = ['Light', 'Dark'][index];
  if (source === Guide.Alchemist) return prefix + 'Flip ' + name + ' · ' + n + ' → ' + oppositeFace(n);
  return prefix + 'Reroll ' + name;
}
function chooseDie(options) {
  return options.map((a) => [
    dieLabel(a),
    () => play('change', a.source, a.index),
  ]);
}
function dieMenu(index) {
  if (travelPending()) return;
  const { available, blocked } = dieChoices(index);
  if (!available.length && !blocked.length) return;
  choose(
    (index ? 'Dark' : 'Light') + ' die · ' + s.dice[index],
    !available.length ? 'No changes available for this die.' : available.some((a) => a.duality)
      ? 'Duality · Rerolls and flips affect both dice.'
      : 'Choose one effect. A reroll can land on the same face.',
    chooseDie(available),
  );
  if (blocked.length) m.insertAdjacentHTML('beforeend', join(blocked.map(([name, reason]) =>
    '<button type="button" class="choice blockedEffect" disabled>' + esc(name) +
    '<span>' + esc(reason) + '</span></button>')));
}
function spreadRow() {
  const pick = !architectPick && mayPlay() && pickingSky();
  const closing = pick && !lesson && canQuiet();
  const preview = s.preview ?? [];
  return (
    '<section class="spread ' +
    (pick ? 'picking' : '') +
    '" aria-label="Celestial spread">' +
    join(
      s.spread.map((k, i) => {
        if (preview.includes(i)) {
          if (preview.length === 1)
            return '<button class="marked" disabled aria-label="First star selected">✦</button>';
          return '<button class="face preview ' + alignment(k) + '" ' +
            'aria-label="Awaken ' + skyname(k) + '" title="' + esc(skies[k][1]) + '" ' +
            (pick ? 'onclick="drawSky(' + i + ')"' : 'disabled') + '>' + skyname(k) + '</button>';
        }
        if (!s.revealed.includes(k)) {
          const label = pick && observing() ? 'Inspect Celestial ' : 'Reveal Celestial ';
          return '<button class="back" aria-label="' + label + (i + 1) + '" ' +
            (pick && preview.length < 2 ? 'onclick="drawSky(' + i + ')"' : 'disabled') +
            '>✧</button>';
        }
        return (
          '<button class="face ' +
          alignment(k) +
          (active(k) ? '' : ' mutedSky') +
          (closing ? ' canQuiet' : '') +
          (k === 3 && providenceReady() ? ' ready' : '') +
          '" onclick="skyDetails(' +
          k +
          ')" title="' +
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
  if (k === Sky.Communion && canQuiet()) return 'Choose a face-up Celestial to quiet it.';
  if (path() === Path.ShrineOfVows && [Sky.Oppression, Sky.Providence, Sky.Duality].includes(k))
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
    if (s.dice[0] !== 1) return 'Requires a Light face of 1.';
    return active(Sky.Duality) ? 'Ready · Reroll both with Duality' : 'Ready · Reroll Light';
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
    if (path() === Path.EchoCave && active(Sky.Duality)) return 'Duality · Reroll both dice.';
    if (path() === Path.WeepingWillow) {
      if (s.dice[0] === s.dice[1]) return 'Matching faces ignore bonuses.';
      if (!hand().length) return 'The Willow shelters you. Dark gains no bonus.';
      if (hand().length === 1) return 'The Willow adds 1 to Light.';
      return 'You keep the usual Attuned bonus of +1 to Light.';
    }
    if (path() === Path.Observatory && pickingSky() && observing())
      return 'Choose two face-down cards, then awaken one.';
  }
  return '';
}
function guideReason(k, owner) {
  if (s.phase === 'end') return 'The journey is over.';
  if (s.phase === 'oppression') return 'Resolve Oppression before using Guides.';
  if (online && !mayPlay() && canUse(k, owner))
    return esc(controllerName(online.match.decision)) + ' is deciding.';
  if (k === 6) return 'Always in effect while the Fool accompanies you.';
  if (k === 3) return 'Catch another player falling through an empty Dark landing.';
  if (k === 5) {
    if (s.martyrDeclined) return 'The Martyr declined this turn.';
    if (owner === s.a) return 'Only another player can receive your Martyr.';
    if (active(6)) return 'Isolation blocks the Martyr.';
    return 'Wait for another player to enter an unguarded Light location.';
  }
  if (owner !== s.a) return 'Available only on ' + esc(who(owner)) + '’s turn.';
  if (usedGuide(k)) return gname(k) + ' already used this turn.';
  if (!canAct()) return 'Finish the current decision first.';
  if (locationBlocks(Path.TempleOfSilence))
    return 'Abandoned Monastery blocks carried and watching Guides while you’re here.';
  if (path() === Path.ShrineOfVows && [Guide.Seer, Guide.Weaver, Guide.Alchemist].includes(k))
    return 'The Oathstone prevents rerolls and flips.';
  if (k === Guide.Alchemist && s.phase === 'after' && s.dice[0] === s.dice[1] && !active(Sky.Duality))
    return 'The dice match. The Alchemist leaves them in balance.';
  if (isPendingFall() && (k === Guide.Shepherd || k === Guide.Architect))
    return 'Resolve the Fall or change the roll to use this Guide.';
  if (k === Guide.Shepherd) {
    if (active(Sky.Isolation)) return 'Isolation prevents sharing.';
    return shepherdRequestReason();
  }
  if (k === Guide.Architect) return 'Reveal two ordinary Paths on the same side first.';
  if (k === Guide.Wanderer && s.test) return 'The Wanderer cannot add steps to a threshold roll.';
  if (['done', 'discover'].includes(s.phase)) return 'This roll has already resolved.';
  if (k === Guide.Wanderer && s.phase === 'after') {
    if (result() !== 'Light') return 'The Wanderer needs a Light win.';
    return 'The extra step offers no new legal destination on this roll.';
  }
  return 'Available after rolling.';
}
function shepherdRequestReason() {
  if (!allowsReceiving(s.a)) return 'Veiled Valley prevents receiving a Guide here.';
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
  choose(
    'The Shepherd',
    esc(who(i)) + ', would you send a Guide to ' + esc(who()) + '?',
    [
      ...s.p[i].h.map(g => ['Give the ' + gname(g), () => play('requestGuide', i, g)]),
      ['Decline', closeDialog],
    ],
  );
}
function share(shepherd = false) {
  const items = transfers(shepherd).map(([i, g]) => [
    seatMark(i) + 'Give the ' + gname(g) + ' to ' + esc(who(i)),
    () => play('give', i, g, shepherd),
  ]);
  let prompt = 'Offer one of your Guides. Both players must agree.';
  if (shepherd) {
    const donors = shepherdDonors();
    prompt = donors.length
      ? (items.length ? guides[Guide.Shepherd][2] : 'Ask a traveler for a Guide. They can choose one to send or decline your request.')
      : shepherdRequestReason();
    for (const i of donors) {
      items.push([seatMark(i) + 'Ask ' + esc(who(i)) + ' for a Guide', () => askForGuide(i)]);
    }
  }
  choose(
    shepherd ? 'The Shepherd' : 'Give Guide',
    '<b>' + esc(who()) + '</b> · ' + prompt,
    items,
  );
}
// The Willow changes roll bonuses without changing the traveler's status.
const travelerStates = [
  {name:'Lost', label:'Lost · +1 Dark'},
  {name:'Guided', label:'Guided'},
  {name:'Attuned', label:'Attuned · +1 Light'},
];
function travelerLabel(i) {
  const p = s.p[i];
  if (p.h.length < 2 && pathFor(i, p.x) === Path.WeepingWillow)
    return p.h.length ? 'Guided · +1 Light' : 'Lost · Sheltered';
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
        return button(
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
            ['#cfb6ff', '#92e0d7', '#f4cb83'][Math.floor(k / 3)] +
            '" class="gCard',
        );
      }),
    ) ||
      '<div class="lost center">No Guide accompanies you.<br>Seek one in Darkness or receive one from a companion.</div>') +
    '</div></section>'
  );
}
function leavePrompt() {
  if (!canLeave()) return;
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

function stage(castIndex, options) {
  const phase = s.phase,
    main = [],
    extra = [];
  const skyward = globalThis.CelestialWorld?.isSkyward?.();
  // Keep tutorial targets and other players' consent prompts on their original controls.
  const landingActions = skyward && !lesson && !architectPick && mayPlay();
  const discovering = landingActions && phase === 'discover';
  let title = esc(who()) + '’s turn',
    desc = '',
    note = '';
  const player = token(s.a) + '<b>' + esc(who()) + '</b> · ' + loc(here());
  if (architectPick) {
    const { first } = architectPick;
    title = 'The Architect';
    desc = first === null ? 'Select a revealed Path on the board.'
      : 'Swap ' + pathName(at(first)) + ' with…';
    main.push(button('Cancel', cancelArchitect));
    note = 'Travelers and Guides stay in place.';
  } else if (pickingSky()) {
    const full = s.revealed.length === s.spread.length;
    title = 'Choose a Celestial';
    if (!s.rolled) {
      desc = 'Choose a star above the board. Guide all ' + lightLimit() + ' Light locations and win the roll at the Summit.';
      if (localGame()) extra.push(button('Set up players', setup));
    } else {
      if (observing()) {
        const n = s.preview?.length ?? 0;
        title = n === 2 ? 'Awaken one Celestial' : 'Stargazer’s Point';
        desc = n === 2 ? 'Choose one highlighted star. The other returns face down.'
          : n === 1 ? 'Select a second face-down star to see both.'
          : 'Select two stars to inspect.' + (canQuiet() ? ' Or quiet a face-up card.' : '');
      } else {
        desc = full ? 'All twelve are revealed. Choose a card to quiet it.'
          : canQuiet() && !lesson ? 'Reveal a star or select a face-up card to quiet it.'
          : 'Stay here and reveal one card above the Paths.';
      }
      if (full) main.push(act('Keep the sky', 'stay'));
    }
  } else if (phase === 'before') {
    title = s.test ? testName() : 'Your turn';
    if (s.test)
      desc =
        here() > 0
          ? 'Light wins the game. Dark returns you to ' + loc(here() - 1) + '.'
          : beaconDestination() !== null
            ? 'Light leads to ' + loc(here() + 1) + ' or the Watchfire. Dark ends the journey.'
            : 'Light returns you to ' + loc(here() + 1) + '. Dark ends the journey.';
    else if (protectedByFool()) desc = 'The Fool silences Path and sky for this traveler.';
    else if (skyward && path() === Path.BeaconHill) desc = 'On a Light win, you may stay to keep the Watchfire lit.';
    else if (skyward && path() === Path.Observatory) desc = 'While you’re here, travelers revealing a Celestial can look at two and awaken one.';
    else if (path() >= 0) desc = '<b>' + pathName(path()) + '</b> · ' + paths[path()][1];
    else if (!here()) desc = 'Light lets you choose. Dark pulls you left.';
    else desc = pathStatus(here());
    main.push(act(skyward ? 'Roll' : 'Roll dice', 'roll', 'primary'));
    if (s.turn === 1 && s.p.length === 2 && s.p.every((p) => p.h.length === 2))
      note = 'Both hands are full. Giving needs a free slot.';
  } else if (phase === 'oppression') {
    const both = oppressionAction().index === BOTH_DICE;
    title = both ? 'Oppression + Duality' : 'Oppression';
    desc = both ? 'Light shows 6. Both dice must be rerolled once.'
      : 'Light shows 6. You must reroll the Light die once.';
    main.push(act(both ? 'Reroll both dice' : 'Reroll Light', 'rerollOppression', 'primary'));
  } else if (phase === 'after') {
    const { outcome: r, rule } = rollDecision();
    if (r === 'Balance') {
      title = 'Balance';
      desc = 'Equal totals · Stay here. The sky remains unchanged.';
      main.push(act('Stay here', 'settleTie', 'primary'));
    } else if (r === 'Quiet' || r === 'Celestial') {
      title = r === 'Quiet' ? 'Quiet Skies' : 'Matching dice';
      desc =
        r === 'Quiet'
          ? 'Double ones · Turn all Celestials face down in place.'
          : 'All twelve Celestials are revealed.';
      main.push(act(r === 'Quiet' ? 'Clear the sky' : 'Stay here', 'settleTie', 'primary'));
    } else if (s.test) {
      title =
        r === 'Light'
          ? here() > 0
            ? 'Enlightenment awaits'
            : 'You can escape'
          : here() > 0
            ? 'One step back'
            : 'The Abyss awaits';
      desc = (rule || testName()) + ' · ' + r + ' wins';
      if (options.some(option => option.escape)) {
        title = 'Choose your way back';
        desc = 'Abyss Roll · Step to ' + loc(here() + 1) + ' or follow the Watchfire.';
      } else main.push(act('Confirm ' + r, 'resolveTest', 'primary'));
    } else {
      title =
        options.length === 1 && !options[0].stay
          ? (r === 'Dark' ? 'Tap ' + loc(options[0].x) + ' to fall' : 'Move to ' + loc(options[0].x))
          : 'Choose a Path';
      const { forced } = bonuses(-1, r);
      const effects = [...new Set(options.flatMap((v) => v.effects ?? []))];
      const optional = effects
        .filter((b) => b !== 'Light 6' && !forced.includes(b))
        .map((b) => (b === gname(Guide.Wanderer) ? '✦ ' : '') + b + ' +1');
      desc = [
        rule,
        r === 'Dark' ? fallSummary(forced) : s.dice[0] === 6 ? 'Light 6 win' : 'Light wins',
        optional.length && 'Optional ' + optional.join(', '),
      ]
        .filter(Boolean)
        .join(' · ');
      if (options.some(v => v.stay === 'Keep watch')) {
        note = 'Move or keep watch at the Watchfire.';
      } else if (options.some((v) => v.stay)) {
        note = canStayAtRampart()
          ? 'The Old Fortress lets you stay.'
          : routes().find((v) => v.block)?.block + ' You may stay.';
      } else if (options.length === 1 && options[0].fall) {
        const gap = loc(here() - options[0].steps);
        const distance = Math.abs(here() - options[0].x);
        note = gap + ' is empty.' + (options[0].catchAt !== null
          ? ' The Guardian can catch you there.'
          : options[0].x < 0 ? ' One extra step to ' + loc(options[0].x) + '.'
          : ' ' + distance + ' platforms to ' + loc(options[0].x) + '.');
      } else if (options.some((v) => v.travel)) {
        note = '↶ ' + [...new Set(options.map((v) => v.travel).filter(Boolean))].join(' · ');
      }
    }
  } else if (phase === 'catch') {
    title = 'Catch the fall?';
    desc = esc(who(guardianOwner())) + ' can place the Guardian at ' + loc(s.catchAt) + '.';
    note = fallSummary(bonuses(-1, 'Dark').forced);
    main.push(
      act('Place Guardian', 'catchFall'),
      act('Fall to ' + loc(s.to), 'fall'),
    );
    if (!online) main.push(act('Back', 'cancelMove'));
  } else if (phase === 'offer') {
    title = 'Relinquish a Guide';
    desc = 'Who will watch over ' + loc(s.to) + '?';
    const choices = landingActions ? extra : main;
    for (const [i, g] of offers())
      choices.push(
        i === s.a
          ? act('The ' + gname(g), 'offer', 'offering', i, g)
          : button('Ask ' + esc(who(i)) + ' · Martyr', () => use(Guide.Martyr, i), 'offering'),
      );
    main.push(act('Back', 'cancelMove'));
  } else if (discovering) {
    const k = s.slot[here()];
    title = 'The ' + gname(k) + ' awaits';
    desc = '<b>The ' + gname(k) + '</b> · ' + guides[k][2];
    if (isThreshold(here())) desc += ' ' + testName() + ' on your next turn.';
    main.push(act('End turn', 'endDiscovery', 'primary'));
  } else if (phase === 'discover') {
    const k = s.slot[here()];
    title = 'The ' + gname(k) + ' awaits';
    desc = (s.landingFall ? esc(s.landingFall) + ' · ' : '') + guides[k][2];
    if (recipient(s.a)) main.push(act('Take the ' + gname(k), 'discover', '', s.a));
    for (const g of hand()) main.push(act('Swap the ' + gname(g), 'discover', '', s.a, g));
    main.push(act('Leave here', 'discover', '', -1));
  } else if (phase === 'done') {
    title = s.landingFall ? esc(s.landingFall) : here() === s.origin ? 'Roll resolved' : 'Arrival';
    desc = esc(s.done);
    main.push(act(skyward ? 'End turn' : 'End turn →', 'nextTurn', 'primary'));
    note = 'Next · ' + esc(who((s.a + 1) % s.p.length));
    if (isThreshold(here()) && !desc.includes(testName()))
      desc += ' ' + testName() + ' on your next turn.';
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

  if (!architectPick) {
    // Skyward mirrors these in order after held abilities. Keep borrowed
    // powers with the other Guides, followed by transfers and Path actions.
    if (active(Sky.Transcendence) && slot(here()) && canUse(s.slot[here()])) {
      const k = s.slot[here()];
      extra.push(button('Use the ' + gname(k), () => use(k), 'borrow'));
    }
    if (transfers().length) extra.push(button('Give Guide', () => share(), 'give'));
    if (canPickUp()) extra.push(act('Take the ' + gname(s.slot[here()]), 'pickUp', 'take'));
    if (discovering && recipient(s.a)) extra.push(act('Take the ' + gname(s.slot[here()]), 'discover', 'take', s.a));
    if (canReplaceWatcher() || (discovering && hand().length))
      extra.push(button('Swap with the ' + gname(s.slot[here()]), watcherMenu, 'swap'));
    if (canLeave()) extra.push(button('Leave Guide', leavePrompt, 'leave'));
    if (options.some(v => v.stay === 'Keep watch'))
      extra.push(act('Keep watch', 'stay', 'keepWatch'));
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
        for (const g of s.p[deciding].h) main.push(act('Give the ' + gname(g), 'respond', '', true, g));
      } else if (request.kind === 'martyr') {
        title = 'Offer the Martyr?';
        desc = esc(who()) + ' asks you to watch over ' + loc(s.to) + '.';
        main.push(act('Offer Martyr', 'respond', 'primary', true));
      } else {
        title = 'Accept the ' + gname(request.guide) + '?';
        desc = esc(who()) + ' offers this Guide to ' + esc(who(deciding)) + '.';
        main.push(act('Accept Guide', 'respond', 'primary', true));
      }
      main.push(act('Decline', 'respond', '', false));
    } else {
      if (pickingSky()) {
        title = 'Choosing a Celestial';
        if (!s.rolled) desc = '';
      } else if (phase === 'oppression') desc = 'Light shows 6. ' + esc(who()) +
        ' must reroll ' + (oppressionAction().index === BOTH_DICE ? 'both dice.' : 'the Light die.');
      else if (phase === 'before') title = s.test ? testName() : 'Preparing to roll';
      else if (phase === 'after' && !s.test) title = 'Resolving the roll';
      else if (phase === 'catch') title = 'Guardian’s choice';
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
  const rolls = !architectPick && (phase === 'after' || castIndex !== null) ? s.rollNotes : [];
  return `<small class="turn">${player}</small>
    <h2 tabindex="-1">${title}</h2>
    <div class="dice ${castIndex === BOTH_DICE ? 'cast' : ''}">
      ${cube(1, castIndex)}${skyward ? '' : '<span class="gold">✧</span>'}${cube(0, castIndex)}
    </div>
    <div class="sub">${desc}</div>
    ${join(rolls.slice(-2).map((t) => '<div class="roll-note">' + esc(t) + '</div>'))}
    <div class="controls">${join(main)}</div><div class="controls extra">${join(extra)}</div>
    ${note ? '<div class="hint">' + note + '</div>' : ''}
  `;
}

function band() {
  const ready = providenceReady(),
    k = s.phase === 'oppression' ? Sky.Oppression : ready ? Sky.Providence : s.sky;
  const status = skyStatus(k);
  const tone = { Clear: '#b8c6de', Light: '#f6d498', Dark: '#d5b4ff', Neutral: '#9fe4df' }[alignment(k)];
  const count = s.revealed.filter(active).length;
  const entry = globalThis.CelestialWorld?.isSkyward?.() ? '' :
    `<button class="entry" onclick="historyView()"><div><small>Journey log · Turn ${s.turn}</small>
    <div class="sub">${join(s.log.slice(0, 2).map((l) => esc(l[1]) + ' '))}</div></div><span class="gold">›</span></button>`;
  return `<button class="sky ${ready ? 'ready' : ''}" style="--tone:${tone}" onclick="skyDetails(${k})">
    ${sigil(10 + k)}
    <div><div class="flex wrap"><span class="name">${skyname(k)}</span>
    <small>${s.revealed.length} revealed · ${count} in effect</small></div>
    <div class="sub">${skies[k]?.[1] || 'No Celestial is active.'}</div>
    ${status ? '<div class="effect-status">' + status + '</div>' : ''}</div></button>${entry}`;
}

// The move is already authoritative. Hold only this client's next decision
// until its own animation ends. Undo, menus and camera controls remain live.
let waitingForTravel = false;
function travelPending() { return waitingForTravel }
function setTravelPending(pending, restoreFocus = false) {
  if (waitingForTravel === pending) return;
  waitingForTravel = pending;
  window.CelestialReactions?.sync();
  const table = $('table');
  const stage = table.querySelector('.stage');
  if (stage) {
    stage.style.visibility = pending ? 'hidden' : '';
    stage.setAttribute('aria-busy', String(pending));
  }
  for (const el of table.querySelectorAll('.table, .board')) el.inert = pending;
  const roster = $('companions');
  if (roster) roster.inert = pending || !!architectPick;
  if (restoreFocus && !pending && !mainTable.hidden && !m.open && !$('opening').open &&
      (!document.activeElement || document.activeElement === document.body)) focusDecision();
}

// Animate a visual copy so the real token is already at the legal destination.
function travel(from, player = s.a, steps = null) {
  const fall=steps && ['fall','hardFall'].includes(steps[0]);
  const settled = () => { if(steps)journeyAudio.play(fall?steps:[steps.at(-1)]) };
  if (document.body.classList.contains('is-world')) {
    window.CelestialWorld?.beginTravel?.(player);
    if (steps && !window.CelestialWorld?.stepSounds?.(steps)) settled();
    return;
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return settled();
  const board = document.querySelector('.board');
  const token = board.querySelector('.trail [data-traveler="' + player + '"]');
  if (!token?.animate) return settled();
  const start = board.children[from + darkLimit()].getBoundingClientRect();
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
    const rect=board.children[n+darkLimit()].getBoundingClientRect();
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
    const journey={count,stride,pause,fall};
    beginFootfalls(journey,steps);
    function onFrame(){
      if(!ghost.isConnected || trip.currentTime===null)return;
      const now=performance.now();
      journey.start=now-trip.currentTime;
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
  const star = table.querySelector('.picking .back:enabled, .picking .preview:enabled') ||
    table.querySelector('.picking .canQuiet:enabled');
  if (star) return star;
  const path = skyward ? stage.querySelector('.landingRow button:enabled') :
    table.querySelector('.tile.architect-option:enabled, .tile.reachable:enabled');
  if (path) return path;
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
function render(castIndex = null, selection = null, localCast = false) {
  setTravelPending(false);
  architectPick = selection;
  actions = [];
  document.documentElement.style.setProperty('--active', colors[s.a]);
  const table = $('table'),
    positions = boardNums(),
    lights = positions.filter((x) => x > 0),
    options = pathChoices();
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
  table.querySelector('.skyRow').inert = !!architectPick;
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
  positions.forEach((x, i) => paint(board.children[i], tile(x, options)));
  paint(table.querySelector('.band'), band());
  table.querySelector('.band .sky').inert = !!architectPick;
  const players = table.querySelector('.table');
  players.className = 'table n' + s.p.length;
  const turnPanel = players.firstElementChild;
  turnPanel.classList.toggle('landed-cast', localCast);
  turnPanel.innerHTML = stage(castIndex, options);
  while (players.lastElementChild !== turnPanel) players.lastElementChild.remove();
  players.insertAdjacentHTML('beforeend', join(s.p.map(seat)));
  const undoButton = localGame() ? `<button onclick="undo()" ${historyStack.length ? '' : 'disabled'}>↶ Undo</button>` : '';
  table.querySelector('footer').innerHTML = `<div>Round ${1 + Math.floor((s.turn - 1) / s.p.length)}
    · ${s.p.length} travelers · ${positions.filter((x) => x < 0 && slot(x)).length} Guides in Darkness</div>
    <div class="flex"><span id="saved"></span>${undoButton}</div>`;
  tableNavigation();
  $('saved').textContent = saveGame();
  syncScore();
  if (lesson) tutorialPaint();
  window.CelestialWorld?.sync(options);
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
