// A short journey on the real table. Only the deal and the dice are scripted.
// Local play, practice and their undo histories stay untouched while learning.
let lesson = null;

function startTutorial() {
  if (lesson) return;
  // The tutorial keeps the lobby score, so preload its cues separately.
  journeyAudio.prepareEffects();
  closeDialog();
  lesson = {
    previous: { game: s, historyStack, openingPending, practice },
    names: defaults(4).map((base, i) => window.CelestialWorld?.styleName?.(i) || base),
    steps: [],
  };
  historyStack = [];
  practice = null;
  openingPending = false;
  restartTutorial();
}
function exitTutorial() {
  if (!lesson) return;
  closeDialog();
  lessonClearMarks();
  $('lessonStrip').remove();
  $('table').classList.remove('learning');
  ({ game: s, historyStack, openingPending, practice } = lesson.previous);
  lesson = null;
  render();
  tutorialReturnHome();
}

function restartTutorial() {
  fresh(lesson.names, '5/5');
  // A legal Departure deal. The empty landing later in the lesson must
  // come from the players taking a Guide and then moving away.
  [Guide.Seer, Guide.Architect, Guide.Shepherd, Guide.Fool].forEach((g,i) => { s.p[i].h = [g]; });
  s.slot = {
    '-1': Guide.Wanderer, '-2': Guide.Weaver, '-3': Guide.Alchemist,
    '-4': Guide.Martyr, '-5': Guide.Guardian,
  };
  s.map = {
    '-4': Path.BeaconHill, '-3': Path.EchoCave, '-2': Path.SunrisePass, '-1': Path.HallowedGrove,
    1: Path.ShrineOfVows, 2: Path.Observatory, 3: Path.TempleOfReturn, 4: Path.GlassRidge,
  };
  s.spread = Object.values(Sky).filter(k => k !== Sky.Communion && k !== Sky.Radiance);
  s.spread.splice(5, 0, Sky.Communion, Sky.Radiance);
  lesson.steps = [];
  tutorialChanged();
  render();
  tutorialFocus();
}

const lessonChapters = ['First steps', 'Helping hands', 'A Hard Fall', 'A helping Guide'];
const lessonMain = '.stage .controls:not(.extra) button:first-child';
const lessonPrimary = '.stage .controls .primary, .stage button.rollPair';

// Both routes use the same turns. Read the board at each checkpoint so
// going Back and choosing the other direction also changes the lesson.
function firstLanding() {
  return s.phase === 'offer' ? {
    title: 'Open Light I for everyone',
    text: 'To enter a Light Path without a Guide, you must offer one. Select the ' + gname(hand()[0]) + ' to stay here.',
    target: lessonMain,
  } : {
    title: 'A Guide waits in Darkness',
    text: 'Each Dark Path starts with a Guide. You can carry two. Take the Weaver from Dark II.',
    target: lessonMain,
  };
}
function firstArrival() {
  return here() === 1 ? {
    title: who() + ' is Lost',
    text: 'With no Guides, add 1 to Dark when the faces differ. Your Guide now guards Light I for everyone. End the turn.',
    target: lessonPrimary,
  } : {
    title: who() + ' is Attuned',
    text: 'Two Guides add 1 to Light when the faces differ. The Weaver travels with you now, leaving Dark II without a Guide. End the turn.',
    target: lessonPrimary,
  };
}

// On the next round the Light traveler falls, and the Dark traveler
// leaves the path they emptied. The opening choice decides who goes first.
function lessonPlace(x) {
  return s.seen[x] ? pathName(at(x)) + ' (' + loc(x) + ')' : loc(x);
}
const returnTurns = [
  () => here() === 1 ? {
    title: who() + ' rolls on Light I',
    text: 'You offered your only Guide here, so Dark gets +1. Roll both dice.',
    target: lessonPrimary, dice: [2, 6],
  } : {
    title: who() + ' rolls on Dark II',
    text: 'With two Guides you get +1 to Light. Roll to see how far you can go from Dawn’s Passage.',
    target: lessonPrimary, dice: [4, 2],
  },
  () => here() === 1 ? {
    title: 'A Hard Fall takes two steps',
    text: 'A Fall is one step. Dark wins with a 6, so you fall two. Pass Origin and select ' + lessonPlace(-1) + '.',
    target: '.tile[data-x="-1"]',
  } : {
    title: 'Three steps toward Light',
    text: 'One step for the Light win, one for Dawn’s Passage and one for Radiance. Select ' + lessonPlace(1) + '.',
    target: '.tile[data-x="1"]',
  },
  () => here() === -1 ? {
    title: who(s.caughtBy) + ' catches ' + who(),
    text: 'A Guide or traveler on your landing Path stops the fall automatically. You’re safe on Dark I. End the turn.',
    target: lessonPrimary,
  } : {
    title: 'Light I is already open',
    text: 'A Guide watches over Light I, so you keep both of yours. You’ve left Dark II empty. End the turn.',
    target: lessonPrimary,
  },
];

const lessonPlan = [
  [
    {
      title: 'Four travelers, one journey',
      text: 'You control all four travelers. Work together to leave a Guide on every Light Path and reach the Summit. The deal and rolls are preset.',
      next: 'Begin',
    },
    {
      title: 'Touch a star in the sky to begin.', invitation: true,
      target: '.spread .back:nth-child(6)',
    },
    () => ({
      title: who(0) + ' goes first', star: Sky.Communion,
      text: (globalThis.window?.CelestialWorld?.isSkyward?.()
        ? 'Tap either die to roll both. Gold is Light and purple is Dark. '
        : 'Roll the gold Light die and the purple Dark die. ') +
        'With one Guide, neither die gets a bonus. The higher number wins.',
      target: lessonPrimary, dice: [2, 5],
    }),
    {
      title: 'Dark leads, 5 to 2',
      text: 'A Dark win would make you fall. Tap either glowing die, then choose the Seer in either panel. Both dice reroll once.',
      target: '.seat.active .gCard.use, button.die', dice: [6, 2],
    },
    {
      title: 'Light wins. Which way will you go?',
      text: 'Light lets you move one step either way. A 6 lets you take a second step. Choose Light I to offer a Guide or Dark II to find one.',
      target: '.tile[data-x="1"], .tile[data-x="-2"]',
    },
    firstLanding,
    firstArrival,
    () => ({
      title: 'Now it’s ' + who(1) + '’s turn',
      text: 'The highlighted traveler takes the turn. Look under their name to see their Guide. Roll for ' + who(1) + '.',
      target: lessonPrimary, dice: s.p[0].x === 1 ? [6, 2] : [4, 2],
    }),
    () => s.p[0].x === 1 ? {
      title: 'Explore the other direction',
      text: who(0) + ' opened Light I. Use the winning Light 6 to go two steps into Darkness. Select Dark II.',
      target: '.tile[data-x="-2"]',
    } : {
      title: 'Explore the other direction',
      text: who(0) + ' found a Guide in Darkness. Light wins, 4 to 2. Go one step toward Light this time. Select Light I.',
      target: '.tile[data-x="1"]',
    },
    firstLanding,
    firstArrival,
  ],
  [
    () => ({
      title: who(2) + ' starts at Origin',
      text: 'You can help someone who falls by waiting on a Dark Path. Roll for ' + who(2) + '.',
      target: lessonPrimary, dice: [4, 2],
    }),
    {
      title: 'Choose to descend',
      text: 'Light wins, 4 to 2. You choose the direction. Move one step to Dark I.',
      target: '.tile[data-x="-1"]',
    },
    {
      title: 'Take the Wanderer',
      text: 'Take the Wanderer from Dark I to travel alongside the Shepherd.',
      target: lessonMain,
    },
    () => ({
      title: who(2) + ' waits on Dark I',
      text: 'The Wanderer no longer guards this Path, but ' + who(2) + ' can still catch a traveler here. End the turn.',
      target: lessonPrimary,
    }),
    () => ({
      title: who(3) + ' rolls next',
      text: 'Matching faces are special. Check the numbers on the dice before adding any bonuses. Roll for ' + who(3) + '.',
      target: lessonPrimary, dice: [3, 3],
    }),
    {
      title: 'Matching faces change the sky',
      text: 'Two 3s match. Stay at Origin and reveal the highlighted star. Double ones would turn all Celestials face down instead.',
      target: '.spread .back:nth-child(7)',
    },
    {
      title: 'Radiance lights the way', star: Sky.Radiance,
      text: 'Radiance lets travelers take an extra step toward Light on a Light win. End the turn.',
      target: lessonPrimary,
    },
  ],
  [...returnTurns, ...returnTurns],
  [
    () => ({
      title: who(2) + ' has two Guides',
      text: 'The Shepherd and the Wanderer give you +1 to Light. Roll both dice.',
      target: lessonPrimary, dice: [4, 5],
    }),
    {
      title: 'Balance · Light 4 + 1 ties Dark 5',
      text: 'Different faces with equal totals let you stay. Use the Shepherd to send the Wanderer to a traveler of your choice. You’ll lose the +1.',
      prompt: 'Choose who gets the Wanderer. The Shepherd can reach travelers on other Paths, too.',
      target: '.seat.active .gCard.use',
    },
    {
      title: 'A Fall takes one step',
      text: 'Giving up the Wanderer removes your +1. Light drops to 4, so Dark 5 wins. Dark II is empty. Take one extra step and select Dark III.',
      target: '.tile[data-x="-3"]',
    },
    {
      title: 'Why you landed on Dark III',
      text: 'A Guide or traveler on Dark II would have caught you. An empty Dark landing adds only one step. The rest of the climb is yours.',
      next: 'Finish tutorial',
    },
  ],
].flatMap((pages, chapter) => pages.map(page => ({ page, chapter })));

function tutorialDie() {
  return lesson.current.dice[lesson.die++];
}
function tutorialChanged() {
  lesson.steps.push(structuredClone(s));
  lesson.die = 0;
}
function lessonNext() {
  if (lesson.steps.length === lessonPlan.length) return exitTutorial();
  tutorialChanged();
  render();
  tutorialFocus();
}
function previousLessonStep() {
  if (lesson.steps.length <= 1) return;
  lesson.steps.pop();
  s = structuredClone(lesson.steps.at(-1));
  lesson.die = 0;
  render();
  tutorialFocus();
}
function lessonClearMarks() {
  for (const el of document.querySelectorAll('#table .lessonTarget')) el.classList.remove('lessonTarget');
  for (const el of document.querySelectorAll('#table [data-lesson-lock]')) {
    el.disabled = false;
    delete el.dataset.lessonLock;
  }
}

function tutorialPaint() {
  if (!$('lessonStrip')) {
    $('table').classList.add('learning');
    $('table').querySelector('.band').insertAdjacentHTML('beforebegin',
      '<section id="lessonStrip" aria-label="Tutorial">' +
        '<div id="lessonProgress"></div>' +
        '<div id="lessonCopy" role="status" aria-atomic="true"></div>' +
        '<div id="lessonControls"></div></section>');
  }
  lessonClearMarks();
  const index = lesson.steps.length - 1;
  const { page, chapter } = lessonPlan[index];
  const current = typeof page === 'function' ? page() : page;
  lesson.current = current;
  const last = index === lessonPlan.length - 1;
  $('lessonProgress').innerHTML =
    '<small>Tutorial · ' + (chapter + 1) + ' / ' + lessonChapters.length + '</small>' +
    '<span>' + lessonChapters[chapter] + '</span>' +
    '<div aria-hidden="true">' +
    lessonChapters.map((_, i) => '<i class="' + (i <= chapter ? 'lit' : '') + '"></i>').join('') +
    '</div>';
  $('lessonControls').innerHTML =
    (last ? '<button onclick="restartTutorial()">Replay</button>'
      : index ? '<button aria-label="Previous tutorial step" onclick="previousLessonStep()">Back</button>' : '') +
    (current.next ? '<button class="primary" onclick="lessonNext()">' + current.next + '</button>' : '');

  // Leave inspections, the collection and the rulebook available throughout.
  // Only game-changing controls outside this exercise are disabled.
  const targets = current.target ? [...$('table').querySelectorAll(current.target)] : [];
  for (const el of $('table').querySelectorAll(
    '.stage .controls button, .stage button.rollPair, .picking .back, .tile.reachable, .gCard.use, button.die',
  )) {
    if (targets.includes(el)) el.classList.add('lessonTarget');
    else if (!el.disabled) {
      el.disabled = true;
      el.dataset.lessonLock = '';
    }
  }
  if (current.next) $('lessonControls').querySelector('.primary').classList.add('lessonTarget');
}
// The targets must be ready before scene sync. The new instructions can
// name a waiting Guide, so publish them only once the traveler reaches it.
function tutorialNarration() {
  const current = lesson.current;
  const waiting = window.CelestialWorld?.arrivingAt?.(here());
  // The lesson occupies the same sky as the live announcement. Use one
  // heading here so the next action stays visible throughout the flight.
  let heading = '<h3>' + esc(current.title) + '</h3>';
  let text = current.text;
  if (current.invitation) {
    heading = '<h3 class="starInvitation">' + esc(current.title) + '</h3>';
  } else if (current.star != null) {
    heading = starPrelude + '<h3 class="' + alignment(current.star) + '">' + esc(skyname(current.star)) + '</h3>';
    if (current.star === Sky.Communion) text = current.title + '. ' + text;
  }
  $('lessonCopy').innerHTML = waiting ? '' : heading + (text ? '<p>' + esc(text) + '</p>' : '');
  if (current.next) $('lessonControls').querySelector('.primary').disabled = !!waiting;
}
function tutorialFocus() {
  if (document.body.classList.contains('is-world') && window.Skyward) return window.Skyward.focus();
  const el = $('table').querySelector('.seat.active .gCard.lessonTarget') ||
    $('table').querySelector('.lessonTarget');
  if (!el) return;
  el.focus({ preventScroll: true });
  const target = el.getBoundingClientRect(), cue = $('lessonStrip').getBoundingClientRect();
  const top = Math.min(target.top, cue.top), bottom = Math.max(target.bottom, cue.bottom);
  if (top < 0 || bottom > innerHeight) {
    const y = bottom - top < innerHeight ? (top + bottom - innerHeight) / 2
      : target.top - (innerHeight - target.height) / 2;
    window.scrollBy({ top: y });
  }
}
