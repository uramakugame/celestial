// The active room credential belongs to this tab. Never put it in an invitation
// or in the local journey. The server is the only writer of a room's game state.
let online = null, session = null, localTable = null;
let tutorialFromHome = false, tutorialFromEntry = false, sending = null, feedbackTimer;
const skywardEdition = document.body.hasAttribute('data-standalone');
const offlineFile = location.protocol === 'file:' || skywardEdition;
const localPlayEnabled = offlineFile || document.body.hasAttribute('data-local-play');
// Only a playtest can opt out of saving. Public room links always use the
// normal journey labels, room status and Skyward view.
const journeyPreview = localPlayEnabled && location.search === '?preview=1';
const roomBrowserEnabled = localPlayEnabled && !offlineFile;
const mainTable = document.querySelector('main');
const tabKey = skywardEdition ? 'celestial-skyward-tab' : 'celestial-tab';
function readTab() {
  try { return JSON.parse(sessionStorage.getItem(tabKey)); } catch { return null; }
}
function writeTab(value) {
  try {
    if (value) sessionStorage.setItem(tabKey, JSON.stringify(value));
    else sessionStorage.removeItem(tabKey);
  } catch { /* The table still works for the lifetime of this page. */ }
}
function controls(i) {
  return !online || online.seats[i] === online.you;
}
// Reactions are transient. Never enqueue them with decisions or replay
// them when reconnecting. The sending tab immediately draws its own choice.
function sendRoomReaction(i, kind) {
  if (!session?.ready || !session.socket?.connected || !online?.match ||
      online.match.game.phase === 'end' || !Number.isInteger(i) || !controls(i)) return false;
  const time = performance.now();
  if (time < session.nextReaction) return false;
  session.nextReaction = time + 750;
  session.socket.emit('reaction', i, kind);
  return true;
}
function controllerName(i) {
  return online.players.find(p => p.id === online.seats[i]).name;
}
function mayPlay() {
  return !online || (online.match && !online.match.prompt && controls(online.match.decision));
}
function tableNavigation() {
  const local = localGame();
  $('returnJourney').hidden = !lesson && !(local && practice);
  $('returnJourney').textContent = lesson ? 'Exit tutorial' : 'Return to journey';
  for (const id of ['playtest', 'setup', 'goHome', 'learnGame']) {
    const control = $(id);
    if (control) control.hidden = !local;
  }
  $('roomButton').hidden = !online;
  if (online) $('roomButton').textContent = 'Room · ' + online.code;
}
function showTable() {
  $('foyer').hidden = true;
  mainTable.hidden = false;
}
function showEntry(open) {
  $('titleActions').hidden = open;
  $('entry').hidden = !open;
}
function showHome(message = '') {
  if (online || lesson) return;
  window.Skyward?.release();
  journeyAudio.setJourney(null);
  closeDialog();
  mainTable.hidden = true;
  $('foyer').hidden = $('home').hidden = false;
  $('lobby').hidden = true;
  $('lobby').innerHTML = '';
  showEntry(!offlineFile && !!(message || $('roomCode').value));
  $('entryError').textContent = message;
  if (localPlayEnabled) {
    $('localPlay').textContent = practice ? 'Resume practice'
      : s.rolled || s.turn > 1 || s.revealed.length ? 'Resume local game' : 'Play on this device';
    if ($('homePreview')) $('homePreview').hidden = !!(recovery || practice);
  }
  writeTab(null);
}
function playLocal() {
  if (!localPlayEnabled || online || session || lesson) return;
  writeTab({local: true});
  showTable();
  render();
  if (recovery) recoveryPrompt();
}
function launchTutorial() {
  if (online || session || lesson) return;
  tutorialFromHome = mainTable.hidden;
  tutorialFromEntry = tutorialFromHome && $('titleActions').hidden;
  showTable();
  startTutorial();
}
function tutorialReturnHome() {
  if (tutorialFromHome) {
    showHome();
    showEntry(tutorialFromEntry);
    $(tutorialFromEntry ? 'learnEntry' : 'learnHome').focus();
  } else focusDecision();
  tutorialFromHome = false;
}
function feedback(message, persistent = false) {
  clearTimeout(feedbackTimer);
  const node = $('networkMessage');
  node.textContent = message;
  node.hidden = !message;
  if (message && !persistent) feedbackTimer = setTimeout(() => { node.hidden = true; }, 4300);
}
function invitation(code) {
  const url = new URL(location.pathname, location.origin);
  url.searchParams.set('room', code);
  return url.href;
}
async function copyInvite(kind = 'link') {
  const codeOnly = kind === 'code';
  const value = codeOnly ? online.code : invitation(online.code);
  const field = $('manualInvite');
  field.hidden = true;
  try {
    await navigator.clipboard.writeText(value);
    if (field.isConnected) feedback(codeOnly ? 'Code copied' : 'Link copied');
  } catch {
    if (!field.isConnected) return;
    field.setAttribute('aria-label', codeOnly ? 'Room code' : 'Invitation link');
    field.value = value;
    field.hidden = false;
    field.focus();
    field.select();
  }
}
function peopleList() {
  const host = online.you === online.host;
  const trio = online.players.length === 3 && !online.match;
  return '<div class="members">' + join(online.players.map((p) => {
    const owner = p.id === online.you;
    const tags = [owner && 'You', p.id === online.host && 'Host', !p.online && 'Offline'].filter(Boolean);
    const showReady = !online.match && online.players.length > 1 && p.online;
    const ready = p.id === online.host || p.ready;
    if (showReady) tags.push(ready ? '<span class="playerReady">Ready</span>' : 'Not ready');
    const tokens = online.seats.flatMap((id, i) => id === p.id ? [token(i)] : []);
    return '<div class="member"><span class="presence ' + (p.online ? 'online' : '') +
      '"></span><div><b>' + esc(p.name) + '</b> <small>' + tags.join(' · ') + '</small></div>' +
      '<div class="stones">' + join(tokens) + '</div>' +
      (p.canRemove ? '<button class="remove" aria-label="Remove ' + esc(p.name) +
        '" onclick="confirmRemoval(\'' + p.id + '\')">Remove</button>' : '') + '</div>';
  })) + '</div>' + (trio && host
    ? '<label>Leads two travelers<select id="extraTraveler" onchange="roomUpdate(\'assign\',{id:this.value})">' +
      join(online.players.map(p => '<option value="' + p.id + '"' +
        (online.seats[0] === p.id ? ' selected' : '') + '>' + esc(p.name) + '</option>')) + '</select></label>' : '');
}
function journeyField(id, journey, editable = true) {
  if (!editable)
    return '<small>Journey</small><strong id="roomJourneyName">' + esc(journeyNames[journey]) + '</strong>';
  return '<label>Choose your journey ' + select(id, Object.entries(journeyNames), journey) + '</label>';
}
// Each player chooses how to see the same board, including guests in a room.
function viewPicker() {
  if (!localPlayEnabled) return '';
  const skyward = window.CelestialWorld?.isSkyward?.() ?? false;
  return '<div class="viewPicker" role="group" aria-label="Your view">' +
    '<small aria-hidden="true">Your view</small><div>' +
    '<button type="button" data-view="table" aria-pressed="' + !skyward +
    '" onclick="window.CelestialWorld.setView(false)">Table</button>' +
    '<button type="button" data-view="skyward" aria-pressed="' + skyward +
    '" onclick="window.CelestialWorld.setView(true)">Skyward</button></div></div>';
}
function lobbyPanel() {
  const host = online.you === online.host;
  const allOnline = online.players.every(p => p.online);
  const allReady = online.players.every(p => p.id === online.host || p.ready);
  const myReady = online.players.find(p => p.id === online.you)?.ready === true;
  const hint = !allOnline ? 'Waiting for a player to reconnect.'
    : online.players.length === 1 ? 'Start solo or share the link to invite friends.'
    : host ? (allReady ? 'Everyone is ready.' : 'Waiting for everyone to mark ready.')
    : myReady ? 'Good tidings, traveler.' : 'Mark ready when you’re set to begin.';
  const canList = roomBrowserEnabled && host && typeof online.listed === 'boolean';
  $('lobby').innerHTML =
    '<div class="between"><h2 id="roomHeading">' + (online.listed ? 'Listed room' : 'Private room') +
    '</h2><small>' + online.players.length + ' / 4 players</small></div>' +
    (canList ? '<label class="roomListing"><input type="checkbox" id="listRoom"' + (online.listed ? ' checked' : '') +
      '><span>List in Browse rooms<small>Anyone can see your name and room code.</small></span></label>' : '') +
    '<div class="invite"><button type="button" id="copyCode" title="Copy room code" ' +
    'aria-label="Copy room code ' + esc(online.code) + '" onclick="copyInvite(\'code\')">' +
    '<strong id="inviteCode">' + esc(online.code) + '</strong>' +
    '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">' +
    '<rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg></button>' +
    '<button id="copyInvite" onclick="copyInvite()">Copy invite link</button></div>' +
    '<input id="manualInvite" aria-label="Invitation link" readonly hidden>' +
    peopleList() + journeyField('roomJourney', online.journey, host) + viewPicker() +
    '<div class="allocation" aria-label="Turn order"><div class="between"><small>Turn order</small>' +
    '<button type="button" id="lobbyLooks">My travelers</button></div>' +
    join(online.seats.map((id, i) => {
      const editable = controls(i);
      const name = esc(controllerName(i));
      return (editable ? '<button type="button" data-dress="'+i+'" aria-label="Change look for '+name+', seat '+(i+1)+'"' : '<span') +
        ' data-traveler="' + i + '" style="--c:' + colors[i] + '">' +
        '<canvas width="88" height="84" data-lobbyface="' + i + '" aria-hidden="true"></canvas>' +
        (i + 1) + ' · ' + name + (editable ? '</button>' : '</span>');
    })) + '</div>' +
    '<p role="status">' + hint + '</p><div class="roomActions">' +
    '<button id="leaveRoom" onclick="confirmLeave()">Leave room</button>' +
    (host ? '<button id="startRoom" class="primary" onclick="roomUpdate(\'start\')"' +
      (allOnline && allReady ? '' : ' disabled') + '>Begin journey</button>'
      : '<button type="button" id="readyRoom"' + (myReady
        ? ' title="Mark yourself as not ready" aria-label="Wait, mark me as not ready">Wait'
        : ' class="primary">Mark ready') + '</button>') +
    '</div>';
  if (!host) {
    const button = $('readyRoom');
    const version = online.version;
    button.onclick = async () => {
      button.disabled = true;
      try { await roomUpdate('ready', { ready: !myReady, version }); }
      finally { button.disabled = false; }
    };
  }
  const names = travelerNames(online.players, online.seats);
  $('lobbyLooks').onclick = () => window.CelestialWorld.chooseStyle(names);
  for (const b of $('lobby').querySelectorAll('[data-dress]')) {
    b.onclick = () => window.CelestialWorld.chooseStyle(names, +b.dataset.dress);
  }
  window.CelestialWorld.refreshLooks();
  if (canList) $('listRoom').onchange = async ({ target }) => {
    target.disabled = true;
    await roomUpdate('listing', { listed: target.checked });
    if (target.isConnected && online) {
      target.checked = online.listed;
      target.disabled = false;
    }
  };
  if (host) $('roomJourney').onchange = async (event) => {
    $('startRoom').disabled = event.target.disabled = true;
    await roomUpdate('journey', { journey: event.target.value });
    if (online && !online.match && event.target.isConnected) lobbyPanel();
  };
}
function roomDetails() {
  pop('Room · ' + online.code,
    '<p>Numbers show the travelers each person controls.</p>' + peopleList() + viewPicker() +
    '<p class="muted">A disconnected player can return in the same tab. After a minute you can remove them and share control of their travelers.</p>' +
    '<button id="leaveRoom" onclick="confirmLeave()">Leave room</button>');
}
function confirmLeave() {
  const consequence = online.players.length === 1 ? 'Leaving closes this room.'
    : online.match ? 'Your travelers will pass to the remaining players. You cannot rejoin this journey.'
      : 'You can rejoin with the code until the journey starts.';
  pop('Leave this room?', '<p>' + consequence + '</p><div class="controls">' +
    '<button onclick="closeDialog()">Stay</button><button id="confirmLeave" onclick="roomUpdate(\'leave\')">Leave room</button></div>');
}
function confirmRemoval(id) {
  const player = online.players.find(p => p.id === id);
  if (!player?.canRemove) return;
  pop('Remove ' + esc(player.name) + '?', '<p>' + (online.match
    ? 'Their travelers will pass to the remaining players. They will lose access to this game.'
    : 'They can still join again before the game starts.') + '</p><div class="controls">' +
    '<button onclick="closeDialog()">Cancel</button><button onclick="roomUpdate(\'remove\',{id:\'' + id + '\'})">Remove player</button></div>');
}
async function requestRoom(path, body) {
  const { socket } = session;
  // Only opening a room may wait for its initial connection. Never enqueue
  // a game decision to replay against a different board after reconnecting.
  if (!socket.connected && path !== 'create' && path !== 'join') throw Error('Offline');
  const reply = await socket.timeout(12000).emitWithAck('room', path, body);
  if (reply.error) throw Object.assign(Error(reply.error), { status: reply.status });
  return reply;
}
// Begin the gesture on click. Only the server supplies faces and destinations.
function signalAction({name, args}, request) {
  const stage = document.querySelector('.stage');
  stage.setAttribute('aria-busy', 'true');
  const cast = castFor(name, args);
  request.cue = journeyAudio.input(name, args, cast);
  if (cast !== null) {
    stage.dataset.casting = cast;
    window.CelestialReactions?.sync();
  }
  const target = name === 'move' ? document.querySelector('.tile[data-x="' + args[0] + '"]')
    : ['reveal', 'quiet'].includes(name) ? document.querySelector('.spread').children[args[0]]
    : document.activeElement;
  if (target?.matches('#table button')) target.classList.add('submitted');
  return () => {
    stage.removeAttribute('aria-busy');
    delete stage.dataset.casting;
    if (cast !== null) window.CelestialReactions?.sync();
    target?.classList.remove('submitted');
  };
}
function finishUpdate(request) {
  if (sending !== request) return;
  sending = null;
  request.clear?.();
}
// Keep the last confirmed board in online.match for log patches and rollback.
// Only replay choices the current player can resolve from visible information.
function previewAction({name, args}) {
  if (online.match.prompt || online.match.decision !== s.a || s.slot[here()] === -1) return null;
  const flip = name === 'change' && args[0] === Guide.Alchemist;
  if (!flip && !['pickUp', 'leaveGuide', 'replaceWatcher', 'discover', 'swap'].includes(name))
    return null;
  const before = s;
  try {
    s = structuredClone(before);
    commands[name](...args);
    return JSON.stringify(s) !== JSON.stringify(before) ? s : null;
  } finally {
    s = before;
  }
}
function submitAction(item) {
  return roomUpdate('act', {revision: online.revision, action: item.action}, item);
}
function discardPending() {
  for (const item of session.outbox.splice(0)) item.clear?.();
  session.offering = null;
}
function restoreTable() {
  discardPending();
  if (!online?.match || s === online.match.game) return;
  s = online.match.game;
  closeDialog();
  render();
  focusDecision();
}
function receiveRoom(next, resuming = false) {
  if (online && online.version >= next.version) return;
  const startedHere = sending?.path === 'start';
  const localCue = sending?.cue;
  const request = sending;
  // The room publishes the committed move before its receipt.
  // Only a new game revision unlocks the next action. Presence changes don't.
  if (sending && next.revision > sending.revision &&
      ['act', 'start', 'reset'].includes(sending.path)) finishUpdate(sending);
  // A length change updates the lobby version, not the game revision. Allow
  // Begin as soon as the room confirms the host's selection.
  if (sending?.path === 'journey' && next.journey === sending.journey) finishUpdate(sending);
  const old = online;
  online = next;
  if (!old || next.looks !== old.looks) window.CelestialWorld.syncLooks(next);
  if (old && m.open && next.seats.some((id,i)=>old.seats[i]!==id)) {
    const names = travelerNames(next.players, next.seats);
    $('outfitWindow')?.updateSeats(names);
  }
  if (request?.after && next.revision > request.revision) {
    // A successful prediction is already on screen. Keep later gestures,
    // dialogs and animations intact, and advance only on an exact match.
    if (!resuming && next.revision === request.revision + 1 &&
        next.match?.decision === request.after.a && controls(request.after.a) && !next.match.prompt &&
        JSON.stringify(next.match.game) === JSON.stringify(request.after)) {
      if (s === request.after) s = next.match.game;
      const following = session.outbox.shift();
      if (following) submitAction(following);
      return;
    }
    discardPending();
    feedback('The table changed. Pending actions were canceled.');
    resuming = true;
  }
  if (old?.revision !== next.revision) session.offering = null;
  if (!next.match) {
    if (sending?.path !== 'start') journeyAudio.setJourney(null);
    if (old?.match) {
      closeDialog();
      m.replaceChildren();
    }
    mainTable.hidden = true;
    $('home').hidden = true;
    $('foyer').hidden = $('lobby').hidden = false;
    lobbyPanel();
    return;
  }
  if (old?.revision === next.revision) {
    if (m.open && m.querySelector('#leaveRoom')) roomDetails();
    if (next.players.some(p => !p.online)) feedback('A player disconnected. Open Room for details.');
    return;
  }
  const prev = old?.match?.game;
  if (!prev) {
    $('lobby').replaceChildren();
    closeDialog();
    m.replaceChildren();
  }
  if (m.open && !m.classList.contains('reference') && !$('outfitWindow')) closeDialog();
  s = next.match.game;
  showTable();
  const takeover = old && old.players.length !== next.players.length;
  // A reconnect restores state silently, even if only one roll was missed.
  const live = !resuming && old && !takeover && (!prev || next.revision === old.revision + 1);
  let appliedCues;
  if (live) {
    const seats = next.seats.flatMap((id, i) => id === next.you ? [i] : []);
    const handoff = turnCues(prev, s, seats);
    const cues = handoff.length ? handoff : journeyCues(prev, s, next.match.castIndex);
    appliedCues=cues.filter(cue => cue !== localCue);
  }
  if (live && !startedHere && !prev && !old.match && s.phase === 'spread') showOpening();
  render(live && prev ? next.match.castIndex : null, null, !!localCue);
  if (live) presentAction(prev,appliedCues);
  if (takeover) feedback('Control has changed. Open Room to see who leads each traveler.');
  if (!m.open && !$('opening').open) focusDecision();
}
function clearRoom(message = '') {
  const last = session;
  if (last) discardPending();
  if (sending) finishUpdate(sending);
  session = online = null;
  window.CelestialWorld.syncLooks(null);
  last?.socket.disconnect();
  if (localTable) s = localTable;
  closeDialog();
  m.replaceChildren();
  localTable = null;
  if ($('opening').open) $('opening').close();
  feedback('');
  writeTab(null);
  $('roomCode').value = '';
  entryMode();
  showHome(message);
}
function lostRoom(e) {
  if (e.status !== 401 && e.status !== 404) return false;
  clearRoom(e.message);
  return true;
}
function hideInvitation() {
  // Invitations prefill the code. From here the tab owns the session.
  const url = new URL(location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    history.replaceState(history.state, '', url);
  }
}
function resetOffer() {
  if (session?.offering == null) return;
  session.offering = null;
  s = session.outbox.at(-1)?.after ?? sending?.after ?? online.match.game;
  render();
  focusDecision();
}
function acceptSnapshot(client, current, resuming) {
  hideInvitation();
  receiveRoom(current, resuming);
  client.ready = true;
  // A fallback polling packet can carry the join receipt and a host's
  // immediate Start together, before the receipt's promise has resolved.
  for (const next of client.pending.splice(0)) acceptUpdate(client, next);
}
function acceptUpdate(client, next) {
  if (client !== session) return;
  if (!client.ready) {
    client.pending.push(next);
    return;
  }
  if (next.version <= online.version) return;
  if (next.base !== undefined) {
    // Reconnect with a full snapshot if we ever miss the base for a patch.
    if (next.base !== online.version || !online.match) return client.socket.io.engine.close();
    next.looks ??= online.looks;
    if (!next.match) next.match = online.match;
    else {
      const game = next.match.game;
      game.log = game.log.concat(online.match.game.log).slice(0, next.logLength);
    }
  }
  receiveRoom(next);
}
function connectRoom(auth = null) {
  const socket = io({
    transports: ['websocket', 'polling'], tryAllTransports: true,
    timeout: 8000, reconnectionDelayMax: 5000,
  });
  const client = session = { auth, socket, ready: false, offering: null, pending: [], outbox: [] };
  localTable = s;
  socket.on('connect', async () => {
    if (client !== session || !client.auth) return;
    const connection = socket.id;
    try {
      const current = await requestRoom('state', client.auth);
      if (client !== session || connection !== socket.id) return;
      feedback(online ? 'Reconnected' : '');
      acceptSnapshot(client, current, true);
    } catch (e) {
      if (client !== session || connection !== socket.id || lostRoom(e)) return;
      if (e.status === 429) {
        clearRoom(e.message);
        return;
      }
      socket.io.engine.close();
    }
  });
  socket.on('connect_error', () => {
    if (client !== session || !client.auth) return;
    if (!online) {
      clearRoom('Could not reconnect. Reload to try again.');
      writeTab(client.auth);
    } else feedback('Reconnecting to your room…', true);
  });
  socket.on('disconnect', () => {
    if (client !== session || !client.auth) return;
    client.ready = false;
    client.pending.length = 0;
    if (sending?.path === 'start' && !online?.match) {
      $('opening').close();
      journeyAudio.setJourney(null);
    }
    if (sending) finishUpdate(sending);
    restoreTable();
    feedback('Reconnecting to your room…', true);
    if (!socket.active) socket.connect();
  });
  socket.on('evicted', e => {
    if (client === session) clearRoom(e.error);
  });
  socket.on('reaction', (i, kind) => {
    if (client === session && client.ready && online?.match && online.match.game.phase !== 'end' &&
        !document.hidden && !controls(i)) window.CelestialReactions?.receive(i, kind);
  });
  socket.on('state', next => acceptUpdate(client, next));
}
async function roomUpdate(path, data = {}, item = null) {
  if (sending) return feedback('Waiting for the current action to finish.');
  if (!session?.ready || !online) return;
  const client = session;
  const request = { path, revision: online.revision, journey: data.journey, ...item };
  sending = request;
  if (!item) closeDialog();
  // Start the host's opening on the click, independently of room latency.
  if (path === 'start') showOpening();
  try {
    await requestRoom(path, data);
    if (client !== session || sending !== request) return;
    if (path === 'leave') clearRoom();
  } catch (e) {
    if (client !== session || sending !== request || lostRoom(e)) return;
    request.after = null;
    restoreTable();
    feedback(e.status ? e.message : 'Connection interrupted. Checking the table…');
    // Fetch the latest state instead of replaying an action that might have landed.
    try {
      const current = await requestRoom('state', client.auth);
      if (client === session && sending === request) receiveRoom(current, true);
    } catch (refreshError) {
      if (client === session && sending === request && !lostRoom(refreshError)) client.socket.io.engine.close();
    }
  } finally {
    // If the server declined the start, restore the lobby theme.
    if (path === 'start' && sending === request && !online?.match) {
      $('opening').close();
      journeyAudio.setJourney(null);
    }
    finishUpdate(request);
  }
}
function roomAction(name, args) {
  if (!session?.ready || !online.match || !controls(online.match.decision)) return;
  // Allow immediate follow-ups until a decision needs the server (e.g. Roll
  // or End turn). Never replay a click against a result the player hasn't seen.
  const last = session.outbox.at(-1) ?? sending;
  if (last && !last.after) {
    if (last.action?.name !== name || JSON.stringify(last.action.args) !== JSON.stringify(args))
      feedback('Waiting for the current action to finish.');
    return;
  }
  if (session.outbox.length >= 16) return feedback('Waiting for the table to catch up.');
  // Choosing which of your Guides to leave and backing out are local.
  // If another traveler can offer the Martyr, keep the shared decision.
  if (session.offering !== null) {
    if (name === 'cancelMove') return resetOffer();
    if (name !== 'offer') return;
    args = [session.offering, ...args];
    name = 'moveOffer';
  } else if (name === 'move' && s.phase === 'after' && args[0] > 0 &&
      !slot(args[0]) && offers().every(([owner]) => owner === s.a)) {
    const before = s;
    s = structuredClone(before);
    commands.move(args[0]);
    if (s.phase === 'offer') {
      session.offering = args[0];
      closeDialog();
      render();
      focusDecision();
      return;
    }
    s = before;
  }
  const action = {name, args};
  const item = {action, after: previewAction(action)};
  if (item.after) {
    const previous = s;
    const cast = castFor(name, args);
    const cues = journeyCues(s, item.after, cast);
    if (!cues.length) journeyAudio.input(name, args, cast);
    s = item.after;
    closeDialog();
    render(cast);
    // A matching server receipt skips rendering, so play the exchange here.
    presentAction(previous,cues);
    focusDecision();
  } else {
    item.clear = signalAction(action, item);
    closeDialog();
  }
  if (sending) session.outbox.push(item);
  else return submitAction(item);
}
function browseRooms() {
  if (!roomBrowserEnabled || session || online) return;
  pop('Browse rooms', '<div class="roomListBar"><span id="roomListStatus" role="status"></span>' +
    '<button type="button" id="refreshRooms">Refresh</button></div><div id="roomList"></div>');
  const refresh = $('refreshRooms'), status = $('roomListStatus'), list = $('roomList');
  async function loadRooms() {
    refresh.disabled = true;
    status.textContent = 'Looking for rooms…';
    list.replaceChildren();
    try {
      const response = await fetch('/api/browse', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}',
        signal: AbortSignal.timeout?.(8000),
      });
      if (!response.ok) throw Error();
      const { rooms } = await response.json();
      if (!m.open || list !== $('roomList')) return;
      status.textContent = rooms.length ? 'Choose a room to fill in its code.' : 'No rooms are listed right now.';
      for (const room of rooms) {
        const button = document.createElement('button');
        button.type = 'button';
        button.innerHTML = '<span><strong>' + esc(room.hostName) + '</strong><span>' +
          esc(journeyNames[room.journey]) + ' · ' + esc(room.count) + ' / 4 players</span></span><b>' + esc(room.code) + '</b>';
        button.onclick = () => {
          closeDialog();
          $('roomCode').value = room.code;
          $('entryError').textContent = '';
          entryMode();
          $($('displayName').value.trim() ? 'joinRoom' : 'displayName').focus();
        };
        list.append(button);
      }
    } catch {
      status.textContent = 'Couldn’t load rooms. Refresh to try again.';
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.onclick = loadRooms;
  return loadRooms();
}
function entryMode() {
  const joining = $('roomCode').value.trim().length > 0;
  $('entryTitle').textContent = joining ? 'Join your companions' : 'Gather your companions';
  $('entryHint').textContent = joining
    ? 'Enter your name and confirm the room code.'
    : 'Play alone or invite up to three friends.';
  $('joinRoom').classList.toggle('primary', joining);
  $('createRoom').classList.toggle('primary', !joining);
}
function pasteInvitation(event) {
  // Read the complete invite before maxlength would turn the URL into "http".
  const text = event.clipboardData?.getData('text/plain');
  const field = $('roomCode');
  if (!text || text.length < field.maxLength) return;
  event.preventDefault();
  let code = text.trim();
  if (code.length > field.maxLength) {
    try {
      const url = new URL(code);
      code = url.origin === location.origin ? url.searchParams.get('room') || '' : '';
    } catch { code = ''; }
  }
  code = code.trim().toUpperCase();
  const valid = code.length === field.maxLength;
  field.value = valid ? code : '';
  $('entryError').textContent = valid ? '' : 'Paste a four-character code or an invite link for this site.';
  entryMode();
}
let entering = false;
async function enterLobby(joining) {
  if (entering || session || offlineFile) return;
  const name = $('displayName').value.trim();
  const code = $('roomCode').value.trim().toUpperCase();
  const error = $('entryError');
  if (!name || (joining && code.length !== $('roomCode').maxLength)) {
    error.textContent = !name ? 'Enter a name to play online.' : 'Enter the four-character room code.';
    $(!name ? 'displayName' : 'roomCode').focus();
    return;
  }
  error.textContent = '';
  entering = true;
  $('home').inert = true;
  try {
    connectRoom();
    const {token, ...initial} = await requestRoom(joining ? 'join' : 'create', {name, code});
    try { localStorage.setItem('celestial-name', name); } catch {}
    session.auth = { code: initial.code, token };
    writeTab(session.auth);
    acceptSnapshot(session, initial, false);
  } catch (e) {
    clearRoom();
    $('roomCode').value = code;
    entryMode();
    showEntry(true);
    error.textContent = e.status ? e.message : 'Could not reach the game server. Please try again.';
  } finally {
    entering = false;
    $('home').inert = false;
  }
}
// Reloading this tab preserves the credential needed to rejoin a live room.
function skywardUnavailable() {
  const prompt = $('skywardFailure');
  mainTable.hidden = true;
  if (prompt.open) return;
  if ($('opening').open) $('opening').close();
  prompt.oncancel = event => event.preventDefault();
  $('retrySkyward').onclick = () => location.reload();
  prompt.showModal();
}
function bootTable() {
  if (!localPlayEnabled && (!window.CelestialWorld || !window.Skyward ||
      !document.querySelector('canvas').getContext('2d'))) return skywardUnavailable();
  $('openLobby').hidden = offlineFile;
  $('openLobby').onclick = () => {
    showEntry(true);
    $('displayName').focus();
  };
  $('learnEntry').onclick = launchTutorial;
  if (localPlayEnabled) {
    const local = document.createElement('button');
    local.id = 'localPlay';
    local.onclick = playLocal;
    if (offlineFile) {
      local.className = 'primary';
      $('learnHome').before(local);
    } else {
      $('learnEntry').after(local);
    }
    if (skywardEdition) {
      const custom = document.createElement('button');
      custom.id = 'homeSetup';
      custom.textContent = 'Set up players';
      custom.onclick = () => { playLocal(); if (!recovery) setup(); };
      $('learnHome').before(custom);
      const preview = document.createElement('button');
      preview.id = 'homePreview';
      preview.textContent = 'Preview the Summit';
      preview.onclick = () => {
        if (recovery || practice) return;
        playLocal();
        if (!document.body.classList.contains('is-world')) $('changeView').click();
        preset(42);
      };
      $('learnHome').after(preview);
    }
  }
  $('learnHome').onclick = launchTutorial;
  if (roomBrowserEnabled && !$('browseRooms')) {
    const browse = document.createElement('button');
    browse.id = 'browseRooms';
    browse.type = 'button';
    browse.textContent = 'Browse rooms';
    browse.setAttribute('aria-haspopup', 'dialog');
    browse.onclick = browseRooms;
    $('createRoom').after(browse);
  }
  $('createRoom').onclick = () => enterLobby(false);
  $('joinRoom').onclick = () => enterLobby(true);
  $('roomCode').oninput = entryMode;
  $('roomCode').onpaste = pasteInvitation;
  $('entry').onkeydown = e => {
    if (e.key === 'Enter' && e.target.tagName === 'INPUT')
      enterLobby(e.target.id === 'roomCode' || !!$('roomCode').value);
  };
  try { $('displayName').value = localStorage.getItem('celestial-name') || ''; } catch {}
  const invite = offlineFile ? '' : (new URL(location.href).searchParams.get('room') || '').trim().toUpperCase();
  // Never shorten an old invitation into a different room's code.
  const invalidInvite = invite && invite.length !== $('roomCode').maxLength;
  $('roomCode').value = invalidInvite ? '' : invite;
  entryMode();
  const saved = readTab();
  if (saved?.token && !offlineFile && (!invite || invite === saved.code)) {
    feedback('Rejoining your room…');
    connectRoom(saved);
  } else if (skywardEdition || (localPlayEnabled && !invite && saved?.local)) playLocal();
  else showHome(invalidInvite ? 'This invitation is invalid. Ask the host for a new link.' : '');
}
