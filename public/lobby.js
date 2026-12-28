// The active room credential belongs to this tab. Never put it in an invitation
// or in the local journey. The server is the only writer of a room's game state.
let online = null, session = null, localTable = null;
let tutorialFromHome = false, sending = null, feedbackTimer;
const offlineFile = location.protocol === 'file:';
const localPlayEnabled = offlineFile || document.body.hasAttribute('data-local-play');
const mainTable = document.querySelector('main');
const tabKey = 'celestial-tab';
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
function controllerName(i) {
  return online.players.find(p => p.id === online.seats[i]).name;
}
function mayPlay() {
  return !online || (online.match && !online.match.prompt && controls(online.match.decision));
}
function tableNavigation() {
  $('returnJourney').hidden = !lesson && (!practice || !!online);
  $('returnJourney').textContent = lesson ? 'Exit tutorial' : 'Return to journey';
  for (const id of ['playtest', 'setup', 'goHome', 'learnGame']) $(id).hidden = !!(online || lesson);
  $('roomButton').hidden = !online;
  if (online) $('roomButton').textContent = 'Room · ' + online.code;
}
function showTable() {
  $('foyer').hidden = true;
  mainTable.hidden = false;
}
function showHome(message = '') {
  if (online || lesson) return;
  journeyAudio.setJourney(null);
  closeDialog();
  mainTable.hidden = true;
  $('foyer').hidden = $('home').hidden = false;
  $('lobby').hidden = true;
  $('lobby').innerHTML = '';
  $('entryError').textContent = message;
  if (localPlayEnabled) {
    $('localPlay').textContent = practice ? 'Resume practice'
      : s.rolled || s.turn > 1 || s.revealed.length ? 'Resume local game' : 'Play on this device';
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
  showTable();
  startTutorial();
}
function tutorialReturnHome() {
  if (tutorialFromHome) showHome();
  else focusDecision();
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
async function copyInvite() {
  const url = invitation(online.code);
  try {
    await navigator.clipboard.writeText(url);
    if ($('copyInvite')) $('copyInvite').textContent = 'Link copied';
  } catch {
    const field = $('manualInvite');
    field.value = url;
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
function lobbyPanel() {
  const host = online.you === online.host;
  const allOnline = online.players.every(p => p.online);
  $('lobby').innerHTML =
    '<div class="between"><h2>Private lobby</h2><small>' + online.players.length + ' / 4 players</small></div>' +
    '<div class="invite"><div><small>Lobby code</small><strong id="inviteCode">' + online.code +
    '</strong></div><button id="copyInvite" onclick="copyInvite()">Copy invite link</button></div>' +
    '<input id="manualInvite" aria-label="Invitation link" readonly hidden>' +
    peopleList() + journeyField('roomJourney', online.journey, host) +
    '<div class="allocation" aria-label="Turn order"><small>Turn order</small>' +
    join(online.seats.map((id, i) => '<span data-traveler="' + i + '" style="--c:' + colors[i] +
      '">' + (i + 1) + ' · ' + esc(controllerName(i)) + '</span>')) + '</div>' +
    '<p>' + (!allOnline ? 'Waiting for a player to reconnect.'
      : host ? (online.players.length === 1 ? 'Start solo or share the link to invite friends.' :
        'Once you start, only these players can return.') : 'The host will start the journey.') +
    '</p><div class="roomActions"><button id="leaveRoom" onclick="confirmLeave()">Leave lobby</button>' +
    (host ? '<button id="startRoom" class="primary" onclick="roomUpdate(\'start\')"' +
      (allOnline ? '' : ' disabled') + '>Begin journey</button>' : '') + '</div>';
  if (host) $('roomJourney').onchange = async (event) => {
    $('startRoom').disabled = event.target.disabled = true;
    await roomUpdate('journey', { journey: event.target.value });
    if (online && !online.match && event.target.isConnected) lobbyPanel();
  };
}
function roomDetails() {
  pop('Room · ' + online.code,
    '<p>Numbers show the travelers each person controls.</p>' + peopleList() +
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
async function requestRoom(path, body, signal) {
  const response = await fetch('/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: signal || AbortSignal.timeout(16000),
  });
  const data = await response.json();
  if (!response.ok) throw Object.assign(Error(data.error), { status: response.status });
  return data;
}
// Begin the gesture on click. Only the server supplies faces and destinations.
function signalAction({name, args}) {
  const stage = document.querySelector('.stage');
  stage.setAttribute('aria-busy', 'true');
  const cast = castFor(name, args);
  if (cast !== null) stage.dataset.casting = cast;
  const target = name === 'move' ? document.querySelector('.tile[data-x="' + args[0] + '"]')
    : ['reveal', 'quiet'].includes(name) ? document.querySelector('.spread').children[args[0]]
    : document.activeElement;
  if (target?.matches('#table button')) target.classList.add('submitted');
  return () => {
    stage.removeAttribute('aria-busy');
    delete stage.dataset.casting;
    target?.classList.remove('submitted');
  };
}
function finishUpdate(request) {
  if (sending !== request) return;
  sending = null;
  request.clear?.();
}
function receiveRoom(next) {
  if (online && online.version >= next.version) return;
  const startedHere = sending?.path === 'start';
  // The watch request can deliver a committed move before its direct reply.
  // Only a new game revision unlocks the next action. Presence changes don't.
  if (sending && next.revision > sending.revision &&
      ['act', 'start', 'reset'].includes(sending.path)) finishUpdate(sending);
  // A length change updates the lobby version, not the game revision. Allow
  // Begin as soon as the watch response confirms the host's selection.
  if (sending?.path === 'journey' && next.journey === sending.journey) finishUpdate(sending);
  const old = online;
  online = next;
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
    if (m.open && $('leaveRoom')) roomDetails();
    if (next.players.some(p => !p.online)) feedback('A player disconnected. Open Room for details.');
    return;
  }
  const prev = old?.match?.game;
  if (!prev) {
    $('lobby').replaceChildren();
    closeDialog();
    m.replaceChildren();
  }
  const wasMoving = prev && prev.a === next.match.game.a && prev.turn === next.match.game.turn;
  if (m.open && !m.classList.contains('reference')) closeDialog();
  s = next.match.game;
  showTable();
  const takeover = old && old.players.length !== next.players.length;
  // Watch and POST may deliver the same action. Only play new consecutive
  // revisions, never an old cast on reconnect or a partial catch-up.
  if (old && !takeover && (!prev || next.revision === old.revision + 1)) {
    const seats = next.seats.flatMap((id, i) => id === next.you ? [i] : []);
    const handoff = turnCues(prev, s, seats);
    journeyAudio.play(handoff.length ? handoff : journeyCues(prev, s, next.match.castIndex));
  }
  if (!startedHere && !prev && old && !old.match && s.phase === 'spread') showOpening();
  render(takeover || !prev ? null : next.match.castIndex);
  if (wasMoving) {
    // A Beacon call moves the invited traveler while the caller keeps the turn.
    const moved = prev.p.findIndex((p, i) => p.x !== s.p[i].x);
    if (moved >= 0) travel(prev.p[moved].x, moved);
  }
  if (takeover) feedback('Control has changed. Open Room to see who leads each traveler.');
  if (!m.open && !$('opening').open) focusDecision();
}
function clearRoom(message = '') {
  const last = session;
  if (sending) finishUpdate(sending);
  session = online = null;
  last?.poll?.abort();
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
async function followRoom(client) {
  let retries = 0;
  while (session === client) {
    client.poll = new AbortController();
    const timeout = setTimeout(() => client.poll.abort(), 23000);
    try {
      const next = await requestRoom(online ? 'wait' : 'state',
        { ...client.auth, version: online?.version }, client.poll.signal);
      if (client !== session) return;
      if (retries) feedback('Reconnected');
      retries = 0;
      receiveRoom(next);
    } catch (e) {
      if (client !== session || lostRoom(e)) return;
      if (!online) {
        clearRoom('Could not reconnect. Reload to try again.');
        writeTab(client.auth);
        return;
      }
      feedback('Reconnecting to your room…', true);
      await new Promise(resolve => setTimeout(resolve, Math.min(8000, 800 * ++retries)));
    } finally {
      clearTimeout(timeout);
    }
  }
}
function connectRoom(auth, initial) {
  localTable = s;
  writeTab(auth);
  // Invitations prefill the code. From here the tab owns the session.
  const url = new URL(location.href);
  if (url.searchParams.has('room')) {
    url.searchParams.delete('room');
    history.replaceState(history.state, '', url);
  }
  session = { auth };
  if (initial) receiveRoom(initial);
  followRoom(session);
}
async function roomUpdate(path, data = {}) {
  if (sending || !session || !online) return;
  const client = session;
  const request = { path, revision: online.revision, journey: data.journey };
  sending = request;
  if (path === 'act') request.clear = signalAction(data.action);
  closeDialog();
  // Start the host's opening on the click, independently of room latency.
  if (path === 'start') showOpening();
  try {
    const next = await requestRoom(path, { ...client.auth, ...data });
    if (client !== session || sending !== request) return;
    if (path === 'leave') clearRoom();
    else receiveRoom(next);
  } catch (e) {
    if (client !== session || sending !== request || lostRoom(e)) return;
    feedback(e.status ? e.message : 'Connection interrupted. Checking the table…');
    // Fetch the latest state instead of replaying an action that might have landed.
    try {
      const current = await requestRoom('state', client.auth);
      if (client === session && sending === request) receiveRoom(current);
    } catch (refreshError) {
      if (client === session && sending === request) lostRoom(refreshError);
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
  if (online.match && controls(online.match.decision))
    return roomUpdate('act', { revision: online.revision, action: {name, args} });
}
function entryMode() {
  const joining = $('roomCode').value.trim().length > 0;
  $('entryTitle').textContent = joining ? 'Join your companions' : 'Gather your companions';
  $('entryHint').textContent = joining
    ? 'Enter your name and confirm the lobby code.'
    : 'Play alone or invite up to three friends.';
  $('joinRoom').classList.toggle('primary', joining);
  $('createRoom').classList.toggle('primary', !joining);
}
let entering = false;
async function enterLobby(joining) {
  if (entering || session || offlineFile) return;
  const name = $('displayName').value.trim();
  const code = $('roomCode').value.trim().toUpperCase();
  const error = $('entryError');
  if (!name || (joining && code.length !== $('roomCode').maxLength)) {
    error.textContent = !name ? 'Enter a name to play online.' : 'Enter the four-character lobby code.';
    $(!name ? 'displayName' : 'roomCode').focus();
    return;
  }
  error.textContent = '';
  entering = true;
  $('home').inert = true;
  try {
    const {token, ...initial} = await requestRoom(joining ? 'join' : 'create', {name, code});
    try { localStorage.setItem('celestial-name', name); } catch {}
    connectRoom({code: initial.code, token}, initial);
  } catch (e) {
    error.textContent = e.status ? e.message : 'Could not reach the game server. Please try again.';
  } finally {
    entering = false;
    $('home').inert = false;
  }
}
function bootTable() {
  $('entry').hidden = offlineFile;
  $('offlineIntro').hidden = !offlineFile;
  if (localPlayEnabled) {
    const local = document.createElement('button');
    local.id = 'localPlay';
    local.onclick = playLocal;
    $('learnHome').before(local);
  }
  $('learnHome').onclick = launchTutorial;
  $('createRoom').onclick = () => enterLobby(false);
  $('joinRoom').onclick = () => enterLobby(true);
  $('roomCode').oninput = entryMode;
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
  } else if (localPlayEnabled && !invite && saved?.local) playLocal();
  else showHome(invalidInvite ? 'This invitation is invalid. Ask the host for a new link.' : '');
}
