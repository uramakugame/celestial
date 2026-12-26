// A short journey on the real table. Only the deal and the dice are scripted.
// Local play, practice and their undo histories stay untouched while learning.
let lesson = null;

function startTutorial() {
  if (lesson) return;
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
  [Guide.Seer, Guide.Architect, Guide.Wanderer, Guide.Guardian].forEach((g, i) => {
    s.p[i].h = [g];
  });
  s.slot = {
    '-1': Guide.Weaver, '-2': Guide.Shepherd, '-3': Guide.Fool,
    '-4': Guide.Martyr, '-5': Guide.Alchemist,
  };
  s.map = {
    '-4': Path.BeaconHill, '-3': Path.EchoCave, '-2': Path.MercysWell, '-1': Path.SunrisePass,
    1: Path.NarrowGate, 2: Path.ShrineOfVows, 3: Path.TempleOfReturn, 4: Path.GlassRidge,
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

const lessonChapters = ['The table', 'First steps', 'Helping hands', 'Matching dice', 'The Summit'];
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
    text: 'Take the Weaver. You can carry two Guides. An empty Dark space can no longer catch a fall.',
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
      text: 'Communion lets you give Guides across any distance. Roll the gold Light die and the purple Dark die. The higher die usually wins.',
      target: lessonPrimary, dice: [2, 5],
    },
  ],
  [
    {
      title: 'Dark leads, 5 to 2',
      text: 'The roll is still open. Tap Ari’s Seer to reroll both dice once. You keep the new pair. You can use a Guide without giving it up.',
      target: '.seat.active .gCard.use, button.die', dice: [5, 2],
    },
    {
      title: 'Light wins. Which way will you go?',
      text: 'Choose either glowing Path. One step left finds a Guide. One step right leaves a Guide behind. The size of the win adds no steps.',
      target: '.tile.reachable',
    },
    lessonLanding,
    lessonArrival,
    {
      title: 'Now it’s Sol’s turn',
      text: 'Each traveler has a numbered token and their own Guides. The bright outline marks the active traveler. Roll for Sol.',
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
    () => {
      const lost = s.p.find(p => p.x === 1);
      return {
        title: 'Send a Guide to ' + lost.name,
        text: 'Normally travelers give on the same space. Communion reaches farther. Use Give Guide to send Kai’s Wanderer to ' + lost.name + ' at Light I.',
        target: '.stage .controls.extra button:first-child',
        check: () => s.p.find(p => p.x === 1).h.includes(Guide.Wanderer),
      };
    },
    {
      title: 'Kai is now Lost',
      text: 'Give before rolling or after resolving the roll. In between, you can still swap or use eligible Guides. Roll for Kai.',
      target: lessonPrimary, dice: [2, 5],
    },
    {
      title: 'A fall through an empty space',
      text: 'Dark wins with 5 plus 1 while Lost. Kai would fall past empty Dark I. As Luz, place the Guardian there to catch Kai.',
      target: lessonMain + ', .seat.i3 .gCard.use',
    },
    {
      title: 'Leave a handhold',
      text: 'A winning 6 on the Dark die ends the turn on landing. This 5 with a bonus gives you a choice. Select Leave here to protect others.',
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
      title: 'Luz gave up the Guardian',
      text: 'Luz is Lost at Origin. Roll the dice. Watch how the extra point for Dark changes the totals.',
      target: lessonPrimary, dice: [3, 2],
    },
    {
      title: 'Balance keeps you here',
      text: 'Light 3 and Dark 2 plus 1 make equal totals. The faces differ, so the sky stays as it is. Choose Stay here.',
      target: lessonMain,
    },
    {
      title: 'One round together',
      text: 'All four travelers have acted. End Luz’s turn to return to Ari. One person can control several travelers at a shared table.',
      target: lessonPrimary,
    },
    () => ({
      title: 'The Path beneath your feet',
      text: (here() === 1
        ? 'At the Narrow Gate, a Light 6 must be rerolled once.'
        : 'Sunrise Pass can add a step toward Light on a Light win.') +
        ' Ari has a Guide this time. Roll again.',
      target: lessonPrimary, dice: [3, 3],
    }),
    {
      title: 'Matching faces change the sky',
      text: 'Matching faces come before bonuses, even when Lost. Stay here and select the marked star. Double ones clear the sky instead.',
      target: '.spread .back:nth-child(7)',
    },
    {
      title: 'Two Celestials now shine',
      text: 'Radiance offers an extra step toward Light. Communion still applies. Skip ahead to see how the group can finish the journey.',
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
      text: 'Light wins for everyone. Dark sends Ari back one step. Matching faces still change the sky. Balance keeps Ari here. Roll again.',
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
    // A different recipient is legal in a normal game, but this handoff
    // sets up the two different kinds of tie in the next chapter.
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
