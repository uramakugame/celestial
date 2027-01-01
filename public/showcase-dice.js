// Preview the regular board and die menus. The game stores Light first,
// even though the two-pane menu displays Dark on the left.
window.showcaseDice = (() => {
  const LIGHT = 0, DARK = 1;

  function crowded() {
    preset(25);
    // Lend the Seer from the board alongside the Weaver and Alchemist.
    // Keep all nine Guides in play, including the displaced watcher.
    const source = boardNums().find(n => s.slot[n] === Guide.Seer);
    const target = here();
    [s.slot[source], s.slot[target]] = [s.slot[target], s.slot[source]];
    s.revealed.push(Sky.Transcendence);
    s.sky = Sky.Transcendence;
    render();
    dieMenu(DARK);
  }

  function alchemist(index) {
    preset(27);
    // Give the Weaver to the other traveler so only the higher die can flip.
    s.p[1].h.push(hand().pop());
    keep(index === DARK ? [2, 5] : [5, 2]);
    render();
    dieMenu(index);
  }

  function thresholdTie(id, harmony) {
    preset(id);
    if (harmony) resetSpread(Sky.Harmony);
    // Attuned at the Precipice, Lost at the Summit. Each scores 5 against 5
    // without matching the natural faces and opening a Celestial instead.
    keep(here() < 0 ? [4, 5] : [5, 4]);
    render();
  }

  return {
    'dice-crowded': crowded,
    'dice-both': () => { preset(69); dieMenu(LIGHT); },
    'dice-dark': () => alchemist(DARK),
    'dice-light': () => alchemist(LIGHT),
    'dice-locked': () => { preset(34); dieMenu(LIGHT); },
    'dice-oppression': () => preset(26),
    'dice-providence': () => { preset(65); keep([6, 4]); render(); dieMenu(LIGHT); },
    'dice-ones': () => { preset(65); dieMenu(LIGHT); },
    'dice-sixes': () => { preset(27); dieMenu(DARK); },
    'dice-quiet': () => preset(71),
    'dice-none': () => preset(67),
    'abyss-dark': () => preset(56),
    'abyss-escape': () => preset(51),
    'abyss-harmony': () => thresholdTie(51, true),
    'summit-light': () => preset(50),
    'summit-harmony': () => thresholdTie(50, true),
    'summit-balance': () => thresholdTie(50, false),
    'summit-dark': () => { preset(50); keep([2, 6]); render(); },
  };
})();

// Use actual rolls and Guide hands so Keep and Quiet can be played through.
// The last set demonstrates why the action sometimes stays out of sight.
window.showcaseBenevolence = (() => {
  const views = [{id:'local', label:'Cloud’s Edge · Fall', run:() => preset(66)}];
  function add(id, label, tile, dice, hand = [], {stars = [], together, position = 1, watcher = Guide.Martyr} = {}) {
    views.push({id, label, run:() => practiceAction(() => {
      const other = boardNums().find(n => s.map[n] === tile);
      if (other != null) s.map[other] = s.map[position];
      s.map[position] = tile;
      me().x = position;
      me().h = [...hand];
      for (let n = 1; n <= position; n++) s.seen[n] = true;
      if (together) s.p[1].x = position;
      if (hand.includes(Guide.Architect)) {
        for (const n of [-1,-2]) s.known[n] = s.seen[n] = true;
      }
      const rest = Object.values(Guide).filter(k => k !== watcher && !hand.includes(k));
      s.slot[position] = watcher;
      for (let i = 1; i <= darkLimit(); i++) s.slot[-i] = rest.shift();
      for (const player of s.p.slice(1)) player.h = rest.splice(0,1);
      resetSpread(Sky.Benevolence);
      s.revealed.push(...stars);
      s.sky = s.revealed.at(-1);
      begin();
      if (dice) roll([...dice]);
    })});
  }
  const {GlassRidge:edge, FaultLine:crossing, HiddenValley:woods,
    ShrineOfVows:oath, TempleOfSilence:monastery} = Path;
  const {Weaver, Wanderer, Seer, Shepherd, Architect} = Guide;
  add('hard-fall','Cloud’s Edge · Hard Fall',edge,[2,6],[Seer]);
  add('crossing','Narrow Crossing · Restore Balance',crossing,[4,3]);
  add('crossing-harmony','Narrow Crossing · Restore Harmony',crossing,[4,3],[],{stars:[Sky.Harmony]});
  add('woods-balance','Lost Woods · Balance to Light',woods,[4,3],[Weaver]);
  add('woods-fall','Lost Woods · Fall to Balance',woods,[3,4],[Weaver,Wanderer]);
  add('woods-harmony','Lost Woods · Fall to Harmony',woods,[3,4],[Weaver,Wanderer],{stars:[Sky.Harmony]});
  add('woods-leap','Lost Woods · Harmony to Leap',woods,[6,5],[Weaver],{stars:[Sky.Harmony]});
  add('oathstone','Oathstone · Reroll or flip',oath,[2,5],[Weaver,Guide.Alchemist]);
  // The Guardian can be offered on the next Light path without adding a die action.
  add('oathstone-pair','Oathstone · Double ones with Providence',oath,[1,1],[Guide.Guardian],{stars:[Sky.Radiance,Sky.Providence]});
  add('monastery-shepherd','Monastery · Send before rolling',monastery,null,[Shepherd,Seer]);
  add('monastery-ask','Monastery · Ask before rolling',monastery,null,[Shepherd]);
  add('monastery-architect','Monastery · Swap before rolling',monastery,null,[Architect]);
  add('monastery-roll','Monastery · Change the dice',monastery,[2,5],[Seer]);
  add('monastery-wanderer','Monastery · Extra step',monastery,[5,2],[Wanderer]);
  add('monastery-watch','Monastery · Borrow a Guide',monastery,[2,5],[],{stars:[Sky.Transcendence],watcher:Weaver});
  add('edge-gap','No action · Same landing at Origin',edge,[2,5],[Seer],{position:2});
  add('woods-together','No action · Together in the Woods',woods,[4,3],[Weaver],{together:true});
  add('woods-lost','No action · Already Lost',woods,[4,3]);
  add('woods-free','No action · Same moves with Harmony',woods,[4,3],[Weaver],{stars:[Sky.Harmony]});
  add('woods-unchanged','No action · Fall either way',woods,[2,5],[Weaver]);
  add('woods-reversal','No action · Reversal favors the Woods',woods,[4,3],[Weaver],{stars:[Sky.Reversal]});
  add('oathstone-locked','No action · Pair without Providence',oath,[1,1],[Weaver]);
  add('monastery-idle','No action · No usable Guide',monastery,null,[Weaver]);
  add('terrace','No action · Twilight Terrace',Path.SunlessCourt,[2,5],[Weaver]);
  add('stargazer','No action · Stargazer’s Point',Path.Observatory,[5,2],[Seer]);
  add('waystone','No action · The Waystone',Path.TempleOfReturn,[5,2],[Seer]);
  return views;
})();
