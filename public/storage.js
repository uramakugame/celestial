// This local 3D edition keeps the original game's save separate. Practice
// belongs to this tab and never writes to the saved journey.
const saveKey = typeof document!=='undefined' && !document.body.hasAttribute?.('data-standalone')
  ? 'celestial-playtest-0.7' : 'celestial-skyward-journey';
const practiceKey = saveKey + '-practice';
const saveSchema = 5;
let practice = null;
let recovery = false;

function decodeSave(raw) {
  const state = JSON.parse(raw);
  if (!state || (state.schema != null && ![1, 2, 3, 4, saveSchema].includes(state.schema)))
    throw Error('Unknown save');
  // Saves from the original board have no length. Resolve dimensions from the
  // incoming game, even when resuming practice over a different sized table.
  const originalBoard = state.journey === undefined;
  if (originalBoard) state.journey = '5/5';
  if (!journeys.includes(state.journey)) throw Error('Unknown journey length');
  const nums = boardNums(state);
  const [precipice, summit] = [nums[0], nums.at(-1)];
  const ordinary = nums.filter((x) => x && x !== precipice && x !== summit);
  const { p, a, slot, seen, known, map, phase, stats, spread, revealed, dice } = state;
  const ids = (xs, size) =>
    Array.isArray(xs) &&
    new Set(xs).size === xs.length &&
    xs.every((i) => Number.isInteger(i) && i >= 0 && i < size);
  const record = (obj) => obj && typeof obj === 'object' && !Array.isArray(obj);
  const strings = (xs) => Array.isArray(xs) && xs.every((v) => typeof v === 'string');
  if (
    !Array.isArray(p) ||
    p.length < 2 ||
    p.length > 4 ||
    !Number.isInteger(a) ||
    !p[a] ||
    !p.every(
      (v) => typeof v.name === 'string' && nums.includes(v.x) && ids(v.h, 9) && v.h.length <= 2,
    ) ||
    !record(slot) ||
    !record(map) ||
    !record(known) ||
    !record(seen) ||
    !nums.includes(state.origin) ||
    Object.keys(map).length !== ordinary.length ||
    !ordinary.every((x) => Number.isInteger(map[x]) && paths[map[x]] && map[x] < 8 === x < 0) ||
    !ids(spread, 12) ||
    spread.length !== 12 ||
    !ids(revealed, 12) ||
    (state.pastSkies !== undefined && !ids(state.pastSkies, 12)) ||
    !record(stats) ||
    ![stats.falls, stats.tests, stats.draws, state.turn].every(Number.isInteger) ||
    !Array.isArray(state.log) ||
    !state.log.every(
      (v) => Array.isArray(v) && Number.isInteger(v[0]) && typeof v[1] === 'string',
    ) ||
    !strings(state.rerolled) ||
    !strings(state.rollNotes ?? []) ||
    !['spread', 'before', 'oppression', 'after', 'offer', 'catch', 'discover', 'done', 'end'].includes(phase)
  ) {
    throw Error('Incomplete save');
  }
  if (
    p.some((v) => v.x > 0 && slot[v.x] == null) ||
    ((p.some((v) => v.x === summit) || (state.end === 'Enlightenment' && phase === 'end')) &&
      nums.some((x) => x > 0 && slot[x] == null)) ||
    (state.test && !['done', 'end'].includes(phase) && ![precipice, summit].includes(p[a].x))
  )
    throw Error('Invalid journey');
  const all = [...p.flatMap((v) => v.h), ...Object.values(slot)];
  if (
    !ids(all, 9) ||
    all.length !== 9 ||
    Object.keys(slot).some((k) => !nums.includes(+k) || +k === 0) ||
    (state.landingFall != null && !['Fall', 'Hard Fall'].includes(state.landingFall)) ||
    (state.caughtBy != null && (phase !== 'done' || !state.landingFall || !Number.isInteger(state.caughtBy) ||
      state.caughtBy === a || p[state.caughtBy]?.x !== p[a].x || p[a].x >= 0 || p[a].x === precipice)) ||
    (state.used != null && !ids([state.used], 9)) ||
    !ids(state.usedGuides ?? [], 9) ||
    (phase === 'oppression' && (!state.rolled || dice?.[0] !== 6 ||
      !revealed.includes(Sky.Oppression))) ||
    (state.practiceReroll != null && (phase !== 'oppression' ||
      !Array.isArray(state.practiceReroll) || state.practiceReroll.length > 2 ||
      !state.practiceReroll.every((v) => Number.isInteger(v) && v >= 1 && v <= 6))) ||
    (state.preview != null && (!ids(state.preview, 12) || state.preview.length > 2 ||
      (state.preview.length && (phase !== 'spread' || !state.rolled || !dice ||
        revealed.length > 10 || state.preview.some((i) => revealed.includes(spread[i])))))) ||
    (phase === 'spread' && revealed.length === 12 && (!state.rolled || !revealed.includes(Sky.Communion))) ||
    (phase === 'offer' && (!nums.includes(state.to) || state.to <= 0 || slot[state.to] != null)) ||
    (phase === 'catch' &&
      (!nums.includes(state.catchAt) ||
        state.catchAt >= 0 ||
        !nums.includes(state.to) ||
        !p.some((v, i) => i !== a && v.h.includes(3)))) ||
    (phase === 'discover' && (p[a].x >= 0 || slot[p[a].x] == null)) ||
    (phase === 'end' && (!state.log.length || !['the Abyss', 'Enlightenment'].includes(state.end)))
  ) {
    throw Error('Invalid game position');
  }
  if (dice != null || (phase === 'spread' && state.rolled) || ['after', 'catch', 'offer', 'end'].includes(phase)) {
    if (
      !Array.isArray(dice) ||
      dice.length !== 2 ||
      !dice.every((v) => Number.isInteger(v) && v >= 1 && v <= 6)
    )
      throw Error('Invalid roll');
  }

  // Older Harmony turns could pause mid-preview on unequal dice. Return to
  // the original roll, leaving completed sky changes and true pairs intact.
  if (phase === 'spread' && state.rolled && dice[0] !== dice[1]) {
    if (state.schema === saveSchema) throw Error('Invalid sky choice');
    state.phase = 'after';
    state.preview = [];
  }
  delete state.balanceWin;
  delete state.ignored; // Obsolete, pre-consumable Benevolence flag.
  if (state.blessedAt != null && (state.blessedAt !== state.origin || state.origin <= 0 ||
      state.origin === summit || !state.pastSkies?.includes(Sky.Benevolence)))
    throw Error('Invalid Benevolence position');

  // Update location references in saved messages without renaming travelers.
  const originText = (line) => line
    .replace(/ moves from Equilibrium to /, ' moves from ' + loc(0) + ' to ')
    .replace(/ (reached|moves from (?:Light|Dark) [IV]+ to|begins at|stays at|ends the turn at) Equilibrium\.$/,
      ' $1 ' + loc(0) + '.');
  for (const entry of state.log) entry[1] = originText(entry[1]);
  if (typeof state.done === 'string') state.done = originText(state.done);

  // Preserve old usage limits and any Hermit protection already invoked.
  const formerNames = {
    Refuge: pathName(Path.EchoCave), 'Echo Cave': pathName(Path.EchoCave), Solace: 'path:7', 'The Crossroads': 'path:7',
  };
  state.rerolled = state.rerolled.map((name) => rerollId(formerNames[name] ?? name));
  state.rollNotes = (state.rollNotes ?? []).map((note) => note.replace(/^Trial\b/, 'The Narrow Gate'));
  state.shieldedLegacy ??= !!state.hermit;
  delete state.hermit;
  state.sky = revealed.at(-1) ?? -1;
  delete state.declared;
  delete state.templeUsed; // Retired Temple call in local playtest saves.
  state.used ??= null;
  // An older Guardian prompt used a one-step landing for a Dark 6.
  // Keep the original roll and recalculate the rescue before commitment.
  const oldHardFall = phase === 'catch' && dice[1] === 6 &&
    (state.schema != null ? state.schema < 3 : 'lastFallDice' in state);
  delete state.lastFallDice;
  state.landingFall ??= null;
  if (phase === 'done' && [precipice + 1, summit - 1].includes(p[a].x)) state.test = false;
  // A move from Origin chosen under the old sky exemption may now
  // have a different winner, rescue point or eligible Guide. Keep the roll.
  const oldCenterMove =
    (state.schema ?? 1) < 2 && state.origin === 0 &&
    (phase === 'offer' || phase === 'catch') &&
    !p[a].h.includes(Guide.Fool) && !state.shieldedLegacy &&
    (revealed.includes(Sky.Reversal) ||
      (phase === 'catch' && revealed.includes(Sky.Undertow)) ||
      (phase === 'offer' && !p[a].h.length && revealed.includes(Sky.Isolation)));
  // Older saves could extend moves with Duality or reroll on the Crossroads.
  // Recheck uncommitted offers and rescues that used those old rules.
  const changedMove = (phase === 'offer' || phase === 'catch') &&
    ((phase === 'catch' && state.pending?.w) ||
      ((state.schema ?? saveSchema) < 4 && state.pending?.effects?.includes(skyname(Sky.Duality))) ||
      ((state.schema ?? 1) < 4 && map[state.origin] === Path.WeepingWillow));
  // The new Lost / Attuned modifiers may change an unfinished move. Preserve
  // the dice and let the player confirm any offer or catch against the new result.
  const oldPending = originalBoard && (phase === 'offer' || phase === 'catch');
  upgradeWatchRules(state);
  if (oldCenterMove || changedMove || oldPending || oldHardFall) {
    state.phase = 'after';
    state.to = state.catchAt = state.pending = null;
  }
  for (const player of p) {
    seen[player.x] = true;
    if (player.x < 0 && slot[player.x] != null) known[player.x] = true;
  }
  return state;
}

// Keep the exact record read from storage separate from the playable position.
// Loading an older schema can normalize fields, and rendering alone must never
// promote that normalization (or another tab's stale turn) to a new save.
const localSave = { raw: null, position: null, revision: 0, conflict: false, status: 'Saved locally' };
function localSaveVisible() {
  return !online && !lesson && !practice && !tutorialFromHome && !mainTable.hidden;
}
function warnLocalConflict() {
  if (!localSaveVisible()) return;
  const message = 'Another tab changed this journey. This tab is no longer saving.';
  if (m.open || openingVisible || s.phase === 'end') {
    feedback(message + ' Reload to use the latest save.');
    return;
  }
  choose('Journey changed', message + ' Reloading discards unsaved moves in this tab.', [
    ['Reload latest save', () => location.reload()],
    ['Continue without saving', closeDialog],
  ]);
}
function saveLocalPosition(position) {
  if (localSave.conflict || localSave.position === position) return localSave.status;
  const revision = ++localSave.revision;
  const record = JSON.stringify({ ...s, schema: saveSchema, saveRevision: revision });
  localSave.position = position;
  localSave.status = 'Saving…';
  function report(status) {
    // A second move may already be waiting for the lock.
    if (revision !== localSave.revision && !localSave.conflict) return;
    localSave.status = status;
    if (localSaveVisible() && $('saved')) $('saved').textContent = status;
  }
  function failed() {
    if (localSave.conflict) return;
    if (revision === localSave.revision) localSave.position = null;
    report('Session only');
  }
  function write() {
    if (localSave.conflict) return;
    if (localStorage.getItem(saveKey) !== localSave.raw) {
      localSave.conflict = true;
      report('Unsaved · Journey changed in another tab');
      // Finish the current render and focus update before showing the choice.
      Promise.resolve().then(warnLocalConflict);
      return;
    }
    localStorage.setItem(saveKey, record);
    localSave.raw = record;
    report('Saved locally');
  }
  try {
    // Serialize the read/check/write across tabs on secure origins. Standalone
    // files without Web Locks still reject writes based on a different record.
    const locks = globalThis.navigator?.locks;
    if (locks) locks.request(saveKey, write).catch(failed);
    else write();
  } catch { failed(); }
  return localSave.status;
}
function saveGame() {
  if (journeyPreview || practice?.moments) return 'Preview · not saved';
  if (online) return 'Room ' + online.code;
  if (lesson || tutorialFromHome) return 'Tutorial';
  if (!localPlayEnabled) return '';
  if (!practice && recovery) return 'Unsaved · Recovery';
  try {
    const position = JSON.stringify({ ...s, schema: saveSchema });
    if (!practice) return saveLocalPosition(position);
    if (sessionStorage.getItem(practiceKey) !== position) sessionStorage.setItem(practiceKey, position);
    return 'Practice';
  } catch {
    return 'Session only';
  }
}
function load() {
  // The public table uses only the tutorial and server-owned rooms. Leave
  // development saves untouched, even when returning with an old tab.
  if (!localPlayEnabled) {
    fresh(defaults(4));
    bootTable();
    return;
  }
  let raw;
  try {
    raw = localStorage.getItem(saveKey);
    localSave.raw = raw;
  } catch {}
  if (raw != null) {
    try {
      s = decodeSave(raw);
      if (Number.isSafeInteger(s.saveRevision) && s.saveRevision > 0) localSave.revision = s.saveRevision;
      delete s.saveRevision;
      localSave.position = JSON.stringify({ ...s, schema: saveSchema });
    } catch {
      recovery = true;
    }
  }
  // Keep the local journey in memory while visiting a room or the tutorial.
  openingPending = !s && !recovery;
  if (!s) freshLocal();
  if (!recovery && !journeyPreview) {
    try {
      const data = sessionStorage.getItem(practiceKey);
      if (data) {
        const sandbox = decodeSave(data);
        enterPractice();
        s = sandbox;
      }
    } catch {
      // A broken practice table must never prevent returning to the journey.
      try {
        sessionStorage.removeItem(practiceKey);
      } catch {}
    }
  }
  bootTable();
}
function recoveryPrompt() {
  pop(
    'Saved journey unavailable',
    '<p>Your old save is untouched. Play this table without saving, or start a new journey and keep a backup of the old save.</p>' +
      '<div class="controls"><button onclick="closeDialog()">Play without saving</button>' +
      '<button onclick="setup()">New journey</button></div>',
  );
}
function archiveSave() {
  if(journeyPreview){ recovery=false;return }
  try {
    const raw = localStorage.getItem(saveKey);
    if (raw != null) localStorage.setItem(saveKey + '-backup-' + Date.now(), raw);
    recovery = false;
  } catch {
    // Keep the original untouched if there is no space for a backup.
  }
}
function enterPractice() {
  if (!localGame() || practice) return;
  practice = { game: JSON.stringify(s), history: historyStack };
  historyStack = [];
}
function practiceAction(fn, castIndex = null) {
  if (!localGame()) return;
  enterPractice();
  // A selected test roll still casts dice. Editing a preset is silent.
  changeState(fn, castIndex, castIndex !== null);
}
function returnToJourney() {
  if (!localGame() || !practice) return;
  closeDialog();
  s = JSON.parse(practice.game);
  historyStack = practice.history;
  practice = null;
  try {
    if(!journeyPreview)sessionStorage.removeItem(practiceKey);
  } catch {}
  render();
  focusDecision();
}
