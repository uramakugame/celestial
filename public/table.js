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
  saveKey = 'celestial-playtest-0.7',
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
    end = Math.abs(x) === 5,
    k = at(x) ?? 8,
    i = x + 5,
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
    '<svg class="art" viewBox="0 0 100 138" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="' +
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
    '" style="--c:' +
    colors[i] +
    '" title="' +
    esc(who(i)) +
    '">' +
    (i + 1) +
    '</span>'
  );
}
function tile(x) {
  const found = s.seen[x],
    n = !x
      ? 'Equilibrium'
      : isPath(x)
        ? found
          ? paths[at(x)][0]
          : '✧'
        : x > 0
          ? 'The Summit'
          : 'The Precipice';
  const status = !x
    ? 'Always open'
    : slot(x)
      ? x > 0 || s.known[x]
        ? gname(s.slot[x])
        : '✧ Waiting'
      : x < 0
        ? 'Empty'
        : 'Unguarded';
  return (
    '<button class="tile ' +
    (x === 0 ? 'zero' : x > 0 ? 'light' : '') +
    (here() === x ? ' here' : '') +
    '" onclick="inspect(' +
    x +
    ')" aria-label="' +
    loc(x) +
    ' ' +
    n +
    ' ' +
    status +
    '"><div class="scene">' +
    scene(x) +
    '<span class="position">' +
    (!x ? '0' : (x < 0 ? '−' : '+') + Math.abs(x)) +
    '</span><span class="trail">' +
    join(s.p.map((p, i) => (p.x === x ? token(i) : ''))) +
    '</span><span class="caption ' +
    (found ? '' : 'hide') +
    '">' +
    n +
    '</span></div><span class="watch ' +
    (slot(x) ? 'on' : 'empty') +
    '">' +
    status +
    '</span></button>'
  );
}
function cube(i) {
  let n = s.dice?.[i],
    color = i ? '#f2defe' : '#593613',
    spots = [[4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];
  const clickable = diceActions().some((a) => a.index === i || a.index === 2);
  const tag = clickable ? 'button' : 'div';
  const attrs = clickable
    ? ' onclick="dieMenu(' +
      i +
      ')" aria-label="Change ' +
      (i ? 'Dark' : 'Light') +
      ' die, showing ' +
      n +
      '"'
    : '';
  return (
    '<' +
    tag +
    attrs +
    ' class="die ' +
    (i ? 'dark' : '') +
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
    (n ? ' ' + n + (s.phase === 'after' && scores()[i] !== n ? ' + 1' : '') : '') +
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
  m.classList.remove('reference');
  m.innerHTML =
    '<div class="between"><h2 id="modalHeading">' +
    title +
    '</h2><button class="x" aria-label="Close" onclick="closeDialog()">×</button></div>' +
    html;
  if (!m.open) m.showModal();
  m.scrollTop = 0;
}
function choose(t, desc, items) {
  dlgActions = [];
  pop(t, '<p>' + desc + '</p>' + join(items.map(([label, fn]) => button(label, fn, 'choice', true))));
}
function changeState(fn, animate = false) {
  closeDialog();
  historyStack.push(JSON.stringify(s));
  if (historyStack.length > 70) historyStack.shift();
  fn();
  render(animate);
}
function undo() {
  if (!historyStack.length) return;
  closeDialog();
  s = JSON.parse(historyStack.pop());
  render();
}
function act(label, fn, cls = '', anim = false) {
  return button(label, () => changeState(fn, anim), cls);
}
function use(k, owner = s.a) {
  if (!canUse(k, owner)) return guideInfo(k, owner);
  if (k === 5)
    return choose(
      'Offer the Martyr',
      esc(who(owner)) + ' can relinquish the Martyr at ' + loc(s.to) + ' for ' + esc(who()) + '.',
      [[esc(who(owner)) + ' offers Martyr', () => changeState(() => offer(owner, 5))]],
    );
  if (k === 3) return changeState(catchFall);
  if (k === 0) return changeState(() => change(0, 2), true);
  if (k === 1 || k === 2)
    choose('The ' + gname(k), guides[k][2], chooseDie(diceActions().filter((a) => a.source === k)));
  if (k === 4) share(true);
  if (k === 6)
    changeState(() => {
      spend(k);
      s.hermit = true;
      s.ignored = true;
    });
  if (k === 8)
    choose(
      'The Architect',
      'Positions and watching Guides stay in place.',
      swaps().map(([x, y]) => [
        loc(x) + ' · ' + paths[at(x)][0] + ' ↔ ' + loc(y) + ' · ' + paths[at(y)][0],
        () => changeState(() => swap(x, y)),
      ]),
    );
  if (k === 7)
    choose(
      'The Wanderer',
      'Add one step beyond the other available bonuses.',
      routes()
        .filter((r) => r.w && !r.block)
        .map((r) => [r.text, () => changeState(() => move(r.x, true, 1 + r.effects.length))]),
    );
}
function dieLabel({ source, index }) {
  let n = s.dice[index],
    name = ['Light', 'Dark', 'both dice'][index];
  if (source === 0) return 'Seer · reroll both';
  if (source === 1) return 'Flip ' + name + ' · ' + n + ' → ' + (7 - n);
  if (source === 2) return 'Reroll ' + name + ' · ' + n;
  return source + ' · reroll ' + ['Light', 'Dark', 'both'][index];
}
function chooseDie(options) {
  return options.map((a) => [dieLabel(a), () => changeState(() => change(a.source, a.index), true)]);
}
function dieMenu(index) {
  const available = diceActions().filter((a) => a.index === index || a.index === 2);
  if (!available.length) return;
  choose(
    (index ? 'Dark' : 'Light') + ' die',
    'Choose one effect. A reroll can land on the same face.',
    chooseDie(available),
  );
}
function spreadRow() {
  const pick = s.phase === 'spread';
  return (
    '<section class="spread ' +
    (pick ? 'picking' : '') +
    '" aria-label="Celestial spread">' +
    join(
      s.spread.map((k, i) => {
        if (!s.revealed.includes(k))
          return (
            '<button class="back" aria-label="Reveal Celestial ' +
            (i + 1) +
            '" ' +
            (pick ? 'onclick="changeState(()=>reveal(' + i + '))"' : 'disabled') +
            '>✧</button>'
          );
        return (
          '<button class="face ' +
          alignment(k) +
          (active(k) ? '' : ' mutedSky') +
          '" onclick="skyDetails(' +
          k +
          ')" title="' +
          skies[k][1] +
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
  if (k < 0 || ['done', 'end'].includes(s.phase)) return '';
  if (s.test) return 'Threshold rolls ignore Celestials.';
  if (s.origin === 0) return 'Equilibrium · Celestial effects suspended this turn.';
  if (s.hermit) return 'The Hermit shields you this turn.';
  if (k === 11 && active(6)) return 'Isolation blocks Communion.';
  if (!active(k)) return paths[path()][0] + ' blocks ' + skyname(k) + ' this turn.';
  if (s.phase === 'after' && k === 3) {
    if (s.rerolled.includes('Providence')) return 'Providence already used this turn.';
    if (s.dice[0] !== 1) return 'Requires a Light face of 1.';
    return 'Ready · Reroll Light';
  }
  if (s.phase === 'after' && k === 7)
    return s.rollNotes.some((t) => t.includes('Oppression'))
      ? 'Automatic reroll applied.'
      : 'Triggers only on an initial Light 6.';
  return '';
}
function pathStatus(x) {
  if (x !== s.origin || !isPath(x) || !['before', 'choose', 'after'].includes(s.phase)) return '';
  if (s.ignored) return 'You are ignoring this Path.';
  if (at(x) !== path()) return 'Eclipse suppresses this Path.';
  if (s.phase === 'after') {
    let name = paths[path()][0];
    if (s.rerolled.includes(name)) return name + ' already used this turn.';
    if (path() === 7 && hand().length) return name + ' requires you to be Lost.';
    if (path() === 9)
      return s.rollNotes.some((t) => t.includes(name))
        ? 'Automatic reroll applied.'
        : 'Requires an initial Light 6.';
  }
  return '';
}
function guideReason(k, owner) {
  if (s.phase === 'end') return 'The journey is over.';
  if (k === 5) {
    if (owner === s.a) return 'Only another player can receive your Martyr.';
    if (active(6)) return 'Isolation blocks the Martyr.';
    return 'Wait for another player to enter an unguarded Light location.';
  }
  if (owner !== s.a) return 'Available only on ' + esc(who(owner)) + '’s turn.';
  if (s.test && k > 2) return 'Only dice Guides can help with a threshold roll.';
  if (usedGuide(k)) return gname(k) + ' already used this ' + (s.test ? 'test.' : 'turn.');
  if (path() === 15) return 'The ' + pathName(15) + ' blocks your Guide abilities.';
  if (path() === 13 && s.declared !== k)
    return s.declared === null
      ? 'Declare one Guide at the ' + pathName(13) + ' before rolling.'
      : 'Only your declared Guide can act at the ' + pathName(13) + '.';
  if (k === 3) return 'Catch another player falling through an empty Dark location.';
  if (k === 4 && s.phase === 'before')
    return active(6)
      ? 'Isolation prevents transfers.'
      : 'No one else has room or permission to receive a Guide.';
  if (k === 8 && s.phase === 'before') return 'Reveal two ordinary Paths on the same side first.';
  if (k === 7 && s.phase === 'after')
    return 'The extra step offers no new legal destination on this roll.';
  return guides[k][1] + ' only.';
}
function share(shepherd = false) {
  dlgActions = [];
  const giveButtons = [],
    takeButtons = [],
    swaps = [];
  for (const [i, g, h] of transfers(shepherd)) {
    const player = esc(who(i));
    const option = (label) =>
      button(label, () => changeState(() => give(i, g, h, shepherd)), 'choice', true);
    if (h === null) giveButtons.push(option('Give ' + gname(g) + ' to ' + player));
    else if (g === null) takeButtons.push(option('Take ' + gname(h) + ' from ' + player));
    else swaps.push(option('Swap your ' + gname(g) + ' for ' + player + '’s ' + gname(h)));
  }
  const group = (name, buttons) =>
    buttons.length
      ? '<section aria-label="' + name + '"><h3>' + name + '</h3>' + join(buttons) + '</section>'
      : '';
  const choices = group('Give', giveButtons) + group('Take', takeButtons);
  const exchange = swaps.length
    ? '<details' +
      (choices ? '' : ' open') +
      '><summary>Swap Guides</summary>' +
      join(swaps) +
      '</details>'
    : '';
  pop(
    shepherd ? 'The Shepherd' : 'Share Guides',
    '<p><b>' +
      esc(who()) +
      '</b> · ' +
      (shepherd
        ? 'Give one of your Guides to another player anywhere on the Path.'
        : 'Both players must agree. Each player can carry two Guides.') +
      '</p><div class="share-options">' +
      choices +
      '</div>' +
      exchange,
  );
}
function seat(p, i) {
  let active = i === s.a;
  return (
    '<section class="seat panel i' +
    i +
    (active ? ' active' : '') +
    '"><div class="playerHead"><div class="title">' +
    token(i) +
    '<h3>' +
    esc(p.name) +
    '</h3><small style="color:' +
    colors[i] +
    '">' +
    ['Lost', 'Guided', 'Attuned'][p.h.length] +
    '</small></div><button class="pos" onclick="inspect(' +
    p.x +
    ')">' +
    loc(p.x) +
    ' ›</button></div><div class="hand ' +
    (p.h.length === 2 ? 'pair' : '') +
    '">' +
    (join(
      p.h.map((k) => {
        let usable = canUse(k, i);
        return button(
          sigil(k) +
            '<div><div class="name">' +
            gname(k) +
            '</div><small class="' +
            (usable ? 'gold' : '') +
            '">' +
            (usable ? '✦ Use ability' : guides[k][1]) +
            '</small><p class="sub">' +
            guides[k][2] +
            '</p></div>',
          () => use(k, i),
          'gCard ' + (usable ? 'use' : ''),
        ).replace(
          'class="gCard',
          'style="--tint:' + ['#cfb6ff', '#92e0d7', '#f4cb83'][Math.floor(k / 3)] + '" class="gCard',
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
    'Choose a companion to wait here. A future traveler can take them on a descent. Leaving your last Guide makes you Lost.',
    hand().map((k) => ['Leave the ' + gname(k), () => changeState(() => leaveGuide(k))]),
  );
}
function stage(animate) {
  let main = [],
    extra = [],
    desc = '',
    subtitle = '',
    title = esc(who()) + '’s turn',
    test = s.test;
  const phase = s.phase;
  let directions = '';
  let titleTop = 'Turn ' + s.turn + '  ·  ' + loc(here());
  if (test) {
    title = testName();
    titleTop = esc(who()) + '  ·  ' + loc(here());
  }
  if (phase === 'spread') {
    title = 'Choose a Celestial';
    desc = esc(who()) + ', reveal any face-down card above the Paths.';
    main.push(button('View spread', () => document.querySelector('.spread .back').focus()));
  } else if (phase === 'catch') {
    title = 'The Guardian can intervene';
    desc = esc(who(guardianOwner())) + ' may catch ' + esc(who()) + ' at ' + loc(s.catchAt) + '.';
    main.push(act('Place Guardian', catchFall, 'primary'), act('Fall to ' + loc(s.to), land));
  } else if (phase === 'before') {
    if (test)
      desc =
        here() > 0
          ? 'Light wins the game. Dark returns you to Light IV.'
          : 'Light returns you to Dark IV. Dark ends the journey.';
    else
      desc =
        path() >= 0
          ? '<b>' + paths[path()][0] + '</b> · ' + paths[path()][1]
          : s.ignored
            ? 'Path effect ignored.'
            : here() === 0
              ? 'Light lets you choose your direction. Dark pulls you toward the Abyss.'
              : 'No Path effect applies this turn.';
    if (s.hermit) desc += ' The Hermit shields you from all Celestials.';
    if (!test && transfers().length) extra.push(button('Share Guides', () => share()));
    if (path() === 13 && companions().length && s.declared === null) {
      for (let k of companions())
        main.push(
          act('Declare ' + gname(k), () => {
            s.declared = k;
            log(who() + ' chose the ' + gname(k) + ' at the ' + pathName(13) + '.');
          }),
        );
      main.push(act('No Guide', () => (s.declared = -1)));
    } else
      main.push(
        act(
          test ? 'Roll for ' + (here() > 0 ? 'Enlightenment' : 'survival') : 'Roll dice',
          () => roll(),
          'primary',
          true,
        ),
      );
    if (s.declared !== null)
      subtitle = s.declared < 0 ? 'No Guide declared.' : 'Declared the ' + gname(s.declared) + '.';
    if (path() >= 8 && active(2) && hand().length)
      extra.push(
        act('Ignore Path · Benevolence', () => {
          s.ignored = true;
          log('Benevolence shields ' + who() + '.');
        }),
      );
    for (const k of companions()) if (canUse(k)) extra.push(button('Use ' + gname(k), () => use(k)));
  } else if (phase === 'after') {
    let r = result();
    if (test && (r === 'Light' || r === 'Dark')) {
      title =
        r === 'Light'
          ? here() > 0
            ? 'Enlightenment awaits'
            : 'You can escape'
          : here() > 0
            ? 'One step back'
            : 'The Abyss awaits';
      desc =
        testName() +
        ' · ' +
        (scores()[0] === scores()[1]
          ? hand().length
            ? 'Guided tie. Light wins.'
            : 'Lost on a tie. Dark wins.'
          : r + ' wins.');
      main.push(act('Confirm ' + r, resolveTest, 'primary'));
    } else if (r === 'Quiet' || r === 'Celestial') {
      title = r === 'Quiet' ? 'Quiet Skies' : 'Matching dice';
      desc =
        r === 'Quiet'
          ? 'Guided double ones clear the sky. Stay here.'
          : 'Your Guide awakens a new Celestial. Stay here.';
      if (r === 'Celestial' && s.revealed.length === 12) desc = 'All twelve are active. Stay here.';
      main.push(
        act(
          r === 'Quiet' ? 'Clear the sky' : s.revealed.length === 12 ? 'Stay here' : 'Choose Celestial',
          settleTie,
          'primary',
        ),
      );
    } else {
      const rs = routes(),
        legal = rs.filter((v) => !v.block);
      title = r === 'Light' ? 'Choose your direction' : 'Darkness calls';
      const tied = scores()[0] === scores()[1];
      desc = tied
        ? path() === 11
          ? pathName(11) + ' turns ties toward Dark.'
          : r === 'Dark'
            ? 'Lost players fall on a tie.'
            : 'This tie counts as Light.'
        : (active(9) ? 'Reversal · The lower die wins. ' : '') +
          r +
          ' wins' +
          (scores().some((n, i) => n !== s.dice[i])
            ? ' · Light ' + scores()[0] + ' / Dark ' + scores()[1]
            : '.');
      const bonusesHere = [...new Set(legal.flatMap((v) => v.effects))];
      if (bonusesHere.length)
        desc += ' <span class="gold">' + bonusesHere.map((v) => v + ' +1').join(' · ') + '</span>';
      if (legal.length)
        directions =
          '<div class="directions">' +
          join(
            [-1, 1].map(
              (d) =>
                '<div>' +
                join(
                  legal
                    .filter((v) => v.d === d)
                    .map((v) =>
                      act(
                        v.text,
                        () => move(v.x, v.w, 1 + v.effects.length),
                        d === 1 ? 'primary' : 'purple',
                      ),
                    ),
                ) +
                '</div>',
            ),
          ) +
          '</div>';
      if (legal.some((v) => v.x > 0 && !slot(v.x)))
        subtitle = 'Entering an unguarded Light location requires a Guide.';
      if (rs.some((v) => v.block))
        subtitle = [...new Set(rs.map((v) => v.block).filter(Boolean))].join(' ');
      if (
        !legal.length ||
        (rs.some((v) => v.block && v.d === 1 && !v.w) && !legal.some((v) => v.d === 1))
      )
        main.push(
          act('Stay · blocked', () => done(who() + ' could not enter an unprotected location.')),
        );
      if (r === 'Dark' && path() === 5 && s.dice[1] === 6)
        main.push(
          act('Stay · ' + pathName(5), () => done(who() + ' stands firm at ' + pathName(5) + '.')),
        );
    }
    for (let k of [0, 1, 2, 4]) if (canUse(k)) extra.push(button('Use ' + gname(k), () => use(k)));
    for (const a of diceActions())
      if (typeof a.source === 'string')
        extra.push(act(dieLabel(a), () => change(a.source, a.index), 'ready', true));
  } else if (phase === 'offer') {
    title = 'Relinquish a Guide';
    desc = 'Leave a Guide at ' + loc(s.to) + ' to watch over this location for everyone.';
    for (let [i, g] of offers(s.to))
      main.push(
        act(i === s.a ? gname(g) : esc(who(i)) + ' offers Martyr', () => offer(i, g), 'outline'),
      );
  } else if (phase === 'discover') {
    let k = s.slot[here()];
    title = 'The ' + gname(k) + ' awaits';
    desc = guides[k][2];
    if (hand().length < 2) main.push(act('Take ' + gname(k), () => discover(s.a), 'primary'));
    if (hand().length === 2)
      subtitle = 'Both slots are full. Swap a companion or leave the waiting Guide here.';
    for (let g of hand())
      main.push(act('Swap ' + gname(g) + ' for ' + gname(k), () => discover(s.a, g), 'outline'));
    main.push(act('Leave here', () => discover(-1)));
  } else if (phase === 'done') {
    title = 'Ready to end your turn?';
    desc = esc(s.done);
    main.push(
      act(
        'End turn · Next up: ' + esc(who((s.a + 1) % s.p.length)) + ' →',
        () => {
          s.turn++;
          s.a = (s.a + 1) % s.p.length;
          begin();
        },
        'primary',
      ),
    );
  } else if (phase === 'end') {
    title = s.end;
    titleTop = 'Journey complete · ' + s.turn + ' turns';
    desc = esc(s.log[0][1]);
    main.push(button('New journey', setup, 'primary'), button('Journey log', historyView));
  }
  if (canReplaceWatcher())
    extra.push(button('Replace ' + gname(s.slot[here()]), watcherMenu, 'outline'));
  if (canLeave()) extra.push(button('Leave a Guide here', leavePrompt, 'outline'));
  if (s.used !== null && ['before', 'after'].includes(phase)) subtitle += ' ' + gname(s.used) + ' used.';
  const feedback =
    phase === 'after' || phase === 'choose'
      ? join(s.rollNotes.map((t) => '<div class="roll-note">' + esc(t) + '</div>'))
      : '';
  const pathNote = pathStatus(here());
  return (
    '<section class="stage panel" aria-live="polite"><small class="turn">' +
    titleTop +
    '</small><h2>' +
    title +
    '</h2><div class="dice ' +
    (animate ? 'cast' : '') +
    '">' +
    cube(0) +
    '<span class="gold">✧</span>' +
    cube(1) +
    '</div>' +
    feedback +
    (pathNote ? '<div class="muted sub">' + pathNote + '</div>' : '') +
    '<div class="sub">' +
    desc +
    '</div><div class="controls">' +
    directions +
    join(main) +
    '</div><div class="controls extra">' +
    join(extra) +
    '</div>' +
    (subtitle ? '<div class="hint">' + subtitle + '</div>' : '') +
    '</section>'
  );
}
function render(anim = false) {
  actions = [];
  let board = document.querySelector('.board'),
    prev = board?.scrollLeft,
    was = board?.dataset.here;
  document.documentElement.style.setProperty('--active', colors[s.a]);
  const status = skyStatus(),
    ready = diceActions().some((a) => a.source === 'Providence');
  let n = [1, 2, 3, 4, 5].filter(slot).length,
    k = s.sky,
    tone = k < 0 ? '#b8c6de' : k < 4 ? '#f6d498' : k < 8 ? '#d5b4ff' : '#9fe4df';
  $('table').innerHTML =
    spreadRow() +
    '<div class="route between"><div class="side violet">☾ &nbsp;Dark</div><div class="progress">' +
    join(arr(5, (i) => '<i class="pip ' + (slot(i + 1) ? 'filled' : '') + '"></i>')) +
    '<small>' +
    n +
    ' / 5 Light locations guided</small></div><div class="side gold">Light &nbsp;☀</div></div><div class="board" data-here="' +
    here() +
    '">' +
    join(nums.map(tile)) +
    '</div><div class="band"><button class="sky ' +
    (ready ? 'ready' : '') +
    '" style="--tone:' +
    tone +
    '" onclick="skyDetails()">' +
    sigil(9 + k + 1) +
    '<div><div class="flex wrap"><span class="name">' +
    skyname(k) +
    '</span><small>' +
    alignment(k) +
    ' · ' +
    s.revealed.length +
    ' / 12 active</small></div><div class="sub">' +
    (skies[k]?.[1] || 'Select any face-up card to inspect it. Guided doubles of 2–6 reveal another.') +
    '</div>' +
    (status ? '<div class="effect-status">' + status + '</div>' : '') +
    '</div></button><button class="entry" onclick="historyView()"><div><small>Journey log · Turn ' +
    s.turn +
    '</small><div class="sub">' +
    join(s.log.slice(0, 2).map((l) => esc(l[1]) + ' ')) +
    '</div></div><span class="gold">›</span></button></div><div class="table n' +
    s.p.length +
    '">' +
    stage(anim) +
    join(s.p.map(seat)) +
    '</div><footer class="between"><div>Round ' +
    (1 + Math.floor((s.turn - 1) / s.p.length)) +
    ' &nbsp; · &nbsp; ' +
    s.p.length +
    ' players &nbsp; · &nbsp; ' +
    nums.filter((x) => x < 0 && slot(x)).length +
    ' Guides in Darkness</div><div class="flex"><span id="saved"></span><button onclick="undo()" ' +
    (historyStack.length ? '' : 'disabled') +
    '>↶ Undo</button></div></footer>';
  board = document.querySelector('.board');
  board.scrollLeft =
    was === String(here())
      ? prev
      : board.querySelector('.here').offsetLeft -
        board.clientWidth / 2 +
        board.querySelector('.here').offsetWidth / 2;
  try {
    localStorage.setItem(saveKey, JSON.stringify(s));
    $('saved').textContent = 'Saved locally';
  } catch (e) {
    $('saved').textContent = 'Session only';
  }
}
