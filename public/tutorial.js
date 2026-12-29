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
  fresh(['Ari', 'Sol', 'Kai', 'Luz']);
  [Guide.Seer, Guide.Architect, Guide.Wanderer, Guide.Shepherd].forEach((g, i) => {
    s.p[i].h = [g];
  });
  s.slot = {
    '-1': Guide.Guardian, '-2': Guide.Weaver, '-3': Guide.Fool,
    '-4': Guide.Martyr, '-5': Guide.Alchemist,
  };
  s.map = {
    '-4': Path.BeaconHill, '-3': Path.EchoCave, '-2': Path.MercysWell, '-1': Path.SunrisePass,
    1: Path.ShrineOfVows, 2: Path.Observatory, 3: Path.TempleOfReturn, 4: Path.GlassRidge,
  };
  s.spread = Object.values(Sky).filter(k => k !== Sky.Communion && k !== Sky.Radiance);
  s.spread.splice(5, 0, Sky.Communion, Sky.Radiance);
  lesson.steps = [];
  lesson.retry = false;
  lessonCheckpoint();
  render();
  tutorialFocus();
}

// Skip the middle of the journey, retaining the two Celestials and the Guide
// the player actually chose for Light I. Each of the nine Guides occurs once.
function lessonFinalClimb() {
  s.turn = 29;
  s.a = 0;
  s.p[0] = { name: 'Ari', x: 3, h: [Guide.Shepherd] };
  s.p[1] = { name: 'Sol', x: 2, h: [Guide.Guardian] };
  s.p[2] = { name: 'Kai', x: 0, h: [Guide.Alchemist] };
  s.p[3] = { name: 'Luz', x: -1, h: [] };
  s.slot = {
    '-4': Guide.Martyr, '-3': Guide.Fool,
    1: s.slot[1], 2: s.slot[1] === Guide.Seer ? Guide.Architect : Guide.Seer,
    3: Guide.Weaver, 4: Guide.Wanderer,
  };
  for (const x of boardNums()) s.seen[x] = s.known[x] = true;
  begin();
}
function lessonSummit() {
  s.turn += s.p.length - 1; // Ending Ari’s turn already advanced once.
  s.a = 0;
  begin();
}

const lessonChapters = ['The stars', 'First steps', 'Helping hands', 'Matching dice', 'The Summit'];
const lessonMain = '.stage .controls:not(.extra) button:first-child';
const lessonPrimary = '.stage .controls .primary';
function lessonLanding() {
  if (s.phase === 'offer') {
    const guide = gname(hand()[0]);
    return {
      title: 'Light needs a Guide',
      text: 'Select the ' + guide + ' to watch over Light I. One Guide opens that space for everyone.',
      target: lessonMain,
    };
  }
  return {
    title: 'A Guide waits in Darkness',
    text: 'Take the Guardian. You can carry two Guides. An empty Dark space can no longer catch a fall.',
    target: lessonMain,
  };
}
function lessonArrival() {
  return here() === 1
    ? {
        title: 'Traveling without a Guide',
        text: who() + ' is Lost. With no Guide in hand, add 1 to Dark on unequal rolls. Light I stays guarded for everyone. End the turn.',
        target: lessonPrimary,
      }
    : {
        title: 'Two Guides travel with you',
        text: who() + ' is Attuned. With two Guides, add 1 to Light on unequal rolls. Carrying one gives no bonus. End the turn.',
        target: lessonPrimary,
      };
}

// Targets are ordinary game controls. The table still handles the action,
// including its timing, cost, rerolls and any forced movement.
const lessonPlan = [
  [
    {
      title: 'Four travelers, one journey',
      text: 'You control all four travelers here. Start at Origin, leave a Guide at each Light space and win at the Summit. Tutorial rolls are fixed.',
      next: 'Begin',
    },
    {
      title: 'Look to the sky',
      text: 'The twelve stars are Celestials. Each revealed card changes the rules for everyone. Choose the marked star above the Paths.',
      target: '.spread .back:nth-child(6)',
    },
    {
      title: 'Ari goes first',
      text: 'Communion gives you a choice on matching 2s through 6s. Roll the gold Light die and the purple Dark die. The higher die usually wins.',
      target: lessonPrimary, dice: [2, 5],
    },
  ],
  [
    {
      title: 'Dark leads, 5 to 2',
      text: 'Tap either glowing die and choose The Seer to reroll both. You keep the new pair and the Guide stays with Ari.',
      target: '.seat.active .gCard.use, button.die', dice: [5, 2],
    },
    {
      title: 'Light wins. Which way will you go?',
      text: 'Choose Dark I to find a Guide or Light I to leave one. Select a highlighted Path to move.',
      target: '.tile.reachable',
    },
    lessonLanding,
    lessonArrival,
    {
      title: 'Now it’s Sol’s turn',
      text: 'The bright outline shows whose turn it is. Look for Sol’s Guides under Sol’s name. Roll for Sol.',
      target: lessonPrimary, dice: [4, 2],
    },
    () => s.p[0].x === 1
      ? {
          title: 'Explore the other direction',
          text: 'Light wins again. You can choose to descend safely, even onto an empty Dark space. Select Dark I for Sol.',
          target: '.tile[data-x="-1"]',
        }
      : {
          title: 'Explore the other direction',
          text: 'Light wins again. Take one step toward the Summit this time. Select Light I for Sol.',
          target: '.tile[data-x="1"]',
        },
    lessonLanding,
    lessonArrival,
  ],
  [
    {
      title: 'Give a Guide to Luz',
      text: 'Kai and Luz are both at Origin. Travelers on the same space can give each other Guides. Use Give Guide to give Luz the Wanderer.',
      target: '.stage .controls.extra button.give',
    },
    {
      title: 'Kai is now Lost',
      text: 'You can also give a Guide while deciding a roll. Giving away your last Guide makes you Lost and adds 1 to Dark. Roll for Kai.',
      target: lessonPrimary, dice: [2, 5],
    },
    {
      title: 'Follow the Fall',
      text: 'Dark shows 5. The Lost bonus makes 6, but this is a one-step Fall. Dark I is empty, so tap Dark II to follow the fall.',
      target: '.tile[data-x="-2"]',
    },
    () => ({
      title: 'Catch Kai at Dark I',
      text: 'A fall continues through empty spaces until a Guide catches you. As ' + who(guardianOwner()) + ', place the Guardian at Dark I to catch Kai sooner.',
      target: lessonMain + ', .seat .gCard.use',
    }),
    {
      title: 'Leave a handhold',
      text: 'A winning Dark die showing 6 causes a two-step Hard Fall. You can still take or leave Guides after either fall. Choose Leave here.',
      target: '.stage .controls:not(.extra) button:last-child',
    },
    {
      title: 'What if no one catches you?',
      text: 'A fall can reach the Precipice. A Dark win there on your next turn takes everyone into the Abyss. Light brings you back to Dark IV. End Kai’s turn.',
      target: lessonPrimary,
    },
  ],
  [
    {
      title: 'Luz is Attuned',
      text: 'Kai gave Luz the Wanderer. She now carries two Guides. Roll the dice and watch how the extra point for Light changes the totals.',
      target: lessonPrimary, dice: [2, 3],
    },
    {
      title: 'Balance keeps you here',
      text: 'Light 2 plus 1 equals Dark 3. That’s Balance. Giving now would cost Luz her bonus and cause a Fall. Choose Stay here first.',
      target: lessonMain,
    },
    () => {
      const lost = s.p.find(p => p.x === 1);
      return {
        title: 'Send the Wanderer to ' + lost.name,
        text: 'Once a turn, the Shepherd can send a Guide or ask for one at any distance. Use the Shepherd to send the Wanderer to ' + lost.name + ' at Light I.',
        target: '.seat.active .gCard.use',
        check: () => s.p.find(p => p.x === 1).h.includes(Guide.Wanderer),
      };
    },
    {
      title: 'One round together',
      text: 'All four travelers have acted. End Luz’s turn to return to Ari. One person can control several travelers at a shared table.',
      target: lessonPrimary,
    },
    () => ({
      title: 'The Path beneath your feet',
      text: (here() === 1
        ? 'At the Shrine of Vows, neither die can be flipped or rerolled.'
        : 'Sunrise Pass can add a step toward Light on a Light win.') +
        ' Ari has a Guide this time. Roll again.',
      target: lessonPrimary, dice: [3, 3],
    }),
    {
      title: 'Matching faces change the sky',
      text: 'Matching faces take priority over bonuses. Communion lets you reveal a card or quiet a revealed one. Reveal the marked star.',
      target: '.spread .back:nth-child(7)',
    },
    {
      title: 'Two Celestials now shine',
      text: 'Radiance gives an extra step toward Light. Remember its position. Double ones turn every Celestial face down in place. Skip ahead to the final climb.',
      next: 'Skip to Light III', prepare: lessonFinalClimb,
    },
  ],
  [
    {
      title: 'Four Lights guarded, one to go',
      text: 'All four Light Paths need Guides before anyone can enter the Summit. Light IV already has one. Roll for Ari at Light III.',
      target: lessonPrimary, dice: [5, 2],
    },
    {
      title: 'The final climb',
      text: 'Light 5 beats Dark 2. Radiance offers one extra step toward Light. Select the Summit to move two spaces.',
      target: '.tile[data-x="5"]',
    },
    {
      title: 'A final offering',
      text: 'Let the Shepherd watch over the Summit. That fills the fifth diamond above the Paths.',
      target: lessonMain,
    },
    {
      title: 'The Summit is a threshold',
      text: 'End the turn. We’ll skip ahead to Ari’s next turn, when a single roll can bring everyone to Enlightenment.',
      target: lessonPrimary, prepare: lessonSummit,
    },
    {
      title: 'The Enlightenment Roll',
      text: 'Light wins for everyone. Dark sends Ari back one step. Matching faces still change the sky. Without Harmony, Balance keeps Ari here. Roll again.',
      target: lessonPrimary, dice: [5, 2],
    },
    {
      title: 'Light wins at the Summit',
      text: 'Even with the extra point for being Lost, Dark reaches only 3. Light 5 wins for everyone. Choose Confirm Light.',
      target: lessonPrimary,
    },
    {
      title: 'Look back along the Path',
      text: 'Five Guides stayed behind so one traveler could reach the Summit. Now you know enough to begin your own journey.',
      next: 'Finish tutorial',
    },
  ],
].flatMap((pages, chapter) => pages.map(page => ({ page, chapter })));

function tutorialDie() {
  return lesson.current.dice[lesson.die++];
}
function lessonCheckpoint() {
  lesson.steps.push(structuredClone(s));
  lesson.die = 0;
}
function tutorialChanged() {
  const current = lesson.current;
  if (current.check && !current.check()) {
    // The Shepherd can reach anyone. This handoff helps the Lost traveler at Light I.
    s = structuredClone(lesson.steps.at(-1));
    lesson.retry = true;
    return;
  }
  lesson.retry = false;
  if (current.prepare) current.prepare();
  lessonCheckpoint();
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
  lesson.retry = false;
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
  $('lessonCopy').innerHTML =
    '<h3>' + (lesson.retry ? 'Try again · ' : '') + current.title + '</h3><p>' + current.text + '</p>';
  $('lessonControls').innerHTML =
    (last ? '<button onclick="restartTutorial()">Replay</button>'
      : index ? '<button aria-label="Previous tutorial step" onclick="previousLessonStep()">← Back</button>' : '') +
    (current.next ? '<button class="primary" onclick="lessonNext()">' + current.next + '</button>' : '');

  // Leave inspections, the reference and the rulebook available throughout.
  // Only game-changing controls outside this exercise are disabled.
  const targets = current.target ? [...$('table').querySelectorAll(current.target)] : [];
  for (const el of $('table').querySelectorAll(
    '.stage .controls button, .picking .back, .tile.reachable, .gCard.use, button.die',
  )) {
    if (targets.includes(el)) el.classList.add('lessonTarget');
    else if (!el.disabled) {
      el.disabled = true;
      el.dataset.lessonLock = '';
    }
  }
  if (current.next) $('lessonControls').querySelector('.primary').classList.add('lessonTarget');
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
