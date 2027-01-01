// Each sample goes through a real menu or turn renderer. Selectors here are
// for opening controls whose only entry point is on the board itself.
window.showcaseCases = (() => {
  const cases = [];
  let group;
  function add(id, title, run) {
    cases.push({id, title, group, views:[{id:'local', label:'Local', run}]});
  }
  function board(id, title, presetId, open) {
    add(id, title, hands => { preset(presetId,hands); open?.(); });
  }
  function full(id, title, open) {
    add(id, title, () => { previewAllPaths(); open?.(); });
  }
  function move(x) { play('move',x); }
  function click(id) { $(id).click(); }

  group = 'Turn controls';
  board('beacon', 'Six actions at the Beacon', 45);
  board('actions', 'Button states', 45, () => {
    pop('Action buttons', '<div id="buttonSamples"></div>');
    const grid = $('buttonSamples');
    for (const state of ['Default', 'Selected', 'Disabled']) {
      const heading = document.createElement('h3');
      heading.textContent = state;
      grid.append(heading);
      for (const theme of ['Dark', 'Neutral', 'Light']) {
        const button = window.CelestialControls.turnOption({
          label:theme, className:theme === 'Neutral' ? 'architectBack' : 'architectSide ' + theme,
          onSelect:() => button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true')),
        });
        if (state === 'Selected') button.setAttribute('aria-pressed','true');
        button.disabled = state === 'Disabled';
        grid.append(button);
      }
    }
  });
  board('roll', 'Ready to roll', 62);
  board('end-turn', 'End turn', 45, () => { commands.stay(); render(); });
  board('balance', 'Balance · Stay', 60);
  board('harmony', 'Balance + Harmony', 30);
  board('fall', 'Hard Fall · modifiers', 59);
  board('radiance', 'Quiet Radiance', 43, () => selectPath(3));
  cases.push({id:'benevolence', title:'Benevolence', group,
    viewLabel:'Benevolence situation', views:window.showcaseBenevolence});
  board('architect', 'Architect · select a path', 5, () => {
    // The two sides should visibly reframe when switching the camera.
    for (const n of [-4,-3]) s.known[n] = s.seen[n] = true;
    chooseArchitectPaths();
  });

  group = 'Guides';
  board('give', 'Give a Guide', 62, () => share(false));
  board('give-reply', 'Gift · accept or decline', 62, () => {
    share(false);
    $('shepherdActions').querySelector('button').click();
  });
  board('discover','Waiting Guide · full hand',9, () => move(-1));
  board('leave', 'Leave a Guide', 8, leavePrompt);
  board('swap', 'Swap a Guide', 0, () => watcherMenu());
  board('offer', 'Offer a Guide', 0, () => move(5));
  board('shepherd-send', 'Shepherd · send', 61, () => share(true));
  board('shepherd-ask', 'Shepherd · ask', 40, () => share(true));
  board('shepherd-reply', 'Shepherd · accept or decline', 40, () => askForGuide(1));
  board('shepherd-choice', 'Shepherd · choose a Guide', 40, () => answerShepherd(1,false,true));
  board('guardian', 'Guardian · intervene', 4, () => move(-2));
  board('martyr', 'Martyr · request', 3, () => move(1));
  board('martyr-reply', 'Martyr · accept or decline', 3, () => {
    move(1);
    $('quickActions').querySelector('[data-option="offer-5"]').click();
  });

  group = 'Multiplayer';
  function room(kind, title, presetId, roles) {
    const views = Object.entries(roles).map(([id, label]) => ({
      id, label, run(hands) { preset(presetId,hands); window.showcaseRoom(kind,id); }
    }));
    cases.push({id:'room-'+kind, title, group, views});
  }
  room('gift','Gift',62,{actor:'Sender',owner:'Recipient'});
  room('send','Shepherd · send',22,{actor:'Shepherd',owner:'Recipient'});
  room('request','Shepherd · request',40,{actor:'Requester',owner:'Donor',pick:'Choose Guide'});
  room('martyr','Martyr',3,{actor:'Requester',owner:'Martyr holder'});
  room('guardian','Guardian',4,{actor:'Falling traveler',owner:'Guardian holder'});

  group = 'Dice';
  for (const [id,title] of Object.entries({
    'dice-crowded':'All reroll sources', 'dice-both':'Both dice · Weaver',
    'dice-dark':'Dark only', 'dice-light':'Light only', 'dice-locked':'Oathstone · locked',
    'dice-oppression':'Oppression · Light six', 'dice-providence':'Providence · any face',
    'dice-ones':'Double ones · Providence', 'dice-sixes':'Double sixes · Guides locked',
    'dice-quiet':'Quiet the Skies', 'dice-none':'No die actions',
    'abyss-dark':'Abyss · Confirm Dark', 'abyss-escape':'Abyss · Escape',
    'abyss-harmony':'Abyss · Harmony', 'summit-light':'Summit · Confirm Light',
    'summit-harmony':'Summit · Harmony', 'summit-balance':'Summit · Stay', 'summit-dark':'Summit · Descend',
  })) {
    if (id === 'abyss-dark') group = 'Thresholds';
    add(id,title,window.showcaseDice[id]);
  }

  group = 'Sky';
  add('opening-sky','First Celestial', () => render());
  board('stargazer','Stargazer’s Point · two stars',17, () => {
    const choices = s.spread.map((k,i) => s.revealed.includes(k) ? -1 : i).filter(i => i >= 0);
    for (const index of choices.slice(0,2)) commands.reveal(index);
    render();
    window.Skyward.compareStars();
  });
  board('communion','Communion · choose a star',68);

  group = 'Travelers & board';
  board('portraits','Travelers',62, () => window.Skyward.party());
  board('guidebook','Guidebook',62, () => window.Skyward.guideBook(0,false));
  board('follow','Follow with camera',62, () => click('pinGuide'));
  board('cinematic','Cinematic view',45, () => click('hud-view'));
  board('path','Path with a Guide',45, () => inspect(-1));
  board('jewel','Watcher jewel',45, () => inspectWatcher(-1));
  board('unknown','Undiscovered path',3, () => inspect(1));
  full('map','Full map');
  board('rejoin','Reconnect a traveler',45, () => window.JourneyPause.preview(2));
  group = 'Reference';
  board('menu','Journey menu',45, () => window.Skyward.menu());
  board('atlas','Atlas · partial',45, () => window.Skyward.atlas());
  full('atlas-full','Atlas · complete', () => window.Skyward.atlas());
  full('stars','Celestials', () => window.Skyward.heavens());
  full('star','Single Celestial', () => skyDetails(Sky.Benevolence));
  ['Guides','Dark Paths','Light Paths','Celestials'].forEach((tab, i) =>
    full('cards-'+i,'Collection · '+tab, () => { reference(); showCards(i,false); }));
  board('keys','Keyboard shortcuts',45, () => window.Skyward.shortcuts());
  return cases;
})();
