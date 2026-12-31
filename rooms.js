const { createHash, randomBytes, randomInt } = require('node:crypto');
const { travelerSeats, travelerNames } = require('./public/seats');
const { journeys, endingDuration, endingReadMs } = require('./public/engine');
const { validate: validateTraveler } = require('./public/traveler-design');

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('');
const secret = (size) => randomBytes(size).toString('base64url');
// Only the browser keeps the actual seat credential, even when a room is saved.
const hashToken = token => typeof token === 'string' ? createHash('sha256').update(token).digest('hex') : '';
const offlineAfter = 30_000;
const takeoverAfter = 60_000;
const warnDecisionAfter = 120_000;
const decisionGrace = 60_000;
const reactions = new Set(['thanks', 'cheer', 'ohno', 'phew', 'help', 'withyou']);

class RoomError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
function requireRoom(condition, status, message) {
  if (!condition) throw new RoomError(status, message);
}

function makePlayer(value, token, id = secret(8)) {
  const name = typeof value === 'string' ? value.normalize('NFC').trim().replace(/ +/g, ' ') : '';
  requireRoom(/[^\s\p{Default_Ignorable_Code_Point}\u2800]/u.test(name) && [...name].length <= 16 &&
    !/[<>\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(name),
    400, 'Enter a name of up to 16 characters.');
  return { id, name, tokenHash: hashToken(token), lastSeen: 0, online: true, absent: false, ready: false };
}

// A default name follows the host. An explicitly chosen name stays with the room.
function roomName(room) {
  return room.customName ?? (room.players.find(p => p.id === room.host).name + '’s Room');
}

function validateRoomName(value) {
  const name = typeof value === 'string' ? value.normalize('NFC').trim().replace(/\p{Zs}+/gu, ' ') : '';
  requireRoom([...name].length <= 40 && /[^\s\p{Default_Ignorable_Code_Point}\u2800]/u.test(name) &&
    !/[<>\p{Cc}\p{Cs}\p{Zl}\p{Zp}\p{Bidi_Control}]/u.test(name),
    400, 'Enter a room name of up to 40 characters.');
  return name;
}

function canRemove(room, caller, player) {
  if (player === caller) return false;
  if (!room.match) return room.host === caller.id || (player.id === room.host && player.absent);
  // Only the host retires a guest. If the host is the one who vanishes,
  // another traveler must still be able to restore the room after grace.
  return player.absent && (room.host === caller.id || room.host === player.id);
}
function journeyPaused(room) {
  return !!room.match && !room.match.ended() && room.players.some(p => !p.online);
}

function clearReady(room) {
  // The next publication is the first snapshot of the changed setup.
  // Later cosmetic updates and other guests' confirmations stay compatible.
  room.readySince = room.version + 1;
  for (const player of room.players) player.ready = false;
}

// Room seats move as people join. Follow each player's first, second, etc.
// traveler and leave any newly acquired seats at their own default.
function reseat(room, doubleId = room.host) {
  const byOwner = new Map(room.players.map(({ id }) => [id,
    room.looks.filter((_, i) => room.seats[i] === id),
  ]));
  const seats = travelerSeats(room.players.map((p) => p.id), doubleId);
  if (seats.some((id, i) => id !== room.seats[i])) clearReady(room);
  room.seats = seats;
  room.looks = room.seats.map(id => byOwner.get(id).shift() ?? null);
}

// The host supplies one default per physical seat. Only explicit changes
// follow the owner when seats move. Older rooms have no saved lineup.
function seatLook(room, seat) {
  return room.looks[seat] ?? room.lineup?.[seat] ?? null;
}

function validateLineup(looks) {
  if (looks === undefined) return null;
  requireRoom(Array.isArray(looks) && looks.length === 4, 400, 'Choose four travelers.');
  return Array.from(looks, validateLook);
}

function validateLook(value) {
  if (Number.isInteger(value) && value >= 0 && value < 4) return value;
  requireRoom(value && typeof value === 'object' && !Array.isArray(value), 400, 'Choose a valid traveler.');
  try {
    return validateTraveler(JSON.stringify(value));
  } catch (error) {
    throw new RoomError(400, error.message);
  }
}

// Only the departing player's travelers change hands. Prioritize the smallest
// hands, breaking ties in favor of whoever sits across from the vacated seat.
function reassign(room, leaving) {
  const counts = new Map(room.players.map(({ id }) => [id, room.seats.filter((s) => s === id).length]));
  room.seats = room.seats.map((id, i) => {
    if (id !== leaving) return id;
    room.looks[i] = null;
    const min = Math.min(...counts.values());
    const opposite = room.seats[(i + 2) % 4];
    const next = counts.get(opposite) === min
      ? opposite
      : room.players.find((p) => counts.get(p.id) === min).id;
    counts.set(next, min + 1);
    return next;
  });
}

function setEndingDeadline(room, time) {
  if (!room.match.ended() || room.resetAt != null) return;
  const { game } = room.match.view();
  room.resetAt = time + endingDuration(game.journey, game.end) + endingReadMs;
}

// Heartbeats only tell us the device is connected. Measure the time a
// particular decision has been waiting, never another player's inactivity.
function startDecision(room, time) {
  room.decisionSince = time;
  room.idle = null;
  delete room.hostCheck;
}
function refreshDecision(room, time) {
  if (!room.match || room.match.ended() || room.players.length < 2 ||
      time - room.decisionSince < warnDecisionAfter) return false;
  if (!room.idle) {
    const { decision, prompt } = room.match.view();
    const id = room.seats[decision];
    if (!room.players.some(p => p.id === id && p.online)) return false;
    // Give the full grace period from the warning, even after an interruption.
    room.idle = { id, optional: !!prompt, stage: 'warning', warnedAt: time };
    return true;
  }
  if (!room.players.some(p => p.id === room.idle.id && p.online)) {
    startDecision(room, time);
    return true;
  }
  if (room.idle.stage === 'warning' && time - room.idle.warnedAt >= decisionGrace) {
    room.idle.stage = 'claimable';
    return true;
  }
  return false;
}
// A guest cannot replace a connected host just because the room is quiet.
// Someone else must have exhausted a mandatory decision timer or be absent.
// A waiting third player must ask, then allow a full minute for a reply.
function hostCheckTarget(room) {
  if (!room.match || room.match.ended() || room.players.length < 3 ||
      !room.players.some(p => p.id === room.host && p.online)) return;
  const id = room.players.find(p => p.absent)?.id ??
    (room.idle?.stage === 'claimable' && !room.idle.optional ? room.idle.id : undefined);
  return id === room.host ? undefined : id;
}
function refreshHostCheck(room, time) {
  const check = room.hostCheck;
  if (!check) return false;
  if (check.id !== hostCheckTarget(room) ||
      !room.players.some(p => p.id === check.by && p.online) ||
      (check.answered && time >= check.deadline)) {
    delete room.hostCheck;
    return true;
  }
  if (!check.expired && time >= check.deadline) {
    check.expired = true;
    return true;
  }
  return false;
}
function canRecover(room, caller) {
  const pending = room.idle;
  return pending?.stage === 'claimable' && caller.id !== pending.id &&
    (room.host === caller.id || room.host === pending.id || pending.optional);
}
function roomSnapshot(room, caller) {
  return {
    code: room.code,
    roomName: roomName(room),
    you: caller.id,
    host: room.host,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, online: p.online, canRemove: canRemove(room, caller, p),
      ready: !room.match && (p.id === room.host || p.ready),
    })),
    seats: [...room.seats],
    looks: room.seats.map((_, i) => seatLook(room, i)),
    journey: room.journey,
    listed: room.listed,
    version: room.version,
    revision: room.revision,
    idle: room.idle ? { id: room.idle.id, optional: room.idle.optional, stage: room.idle.stage,
      canRecover: canRecover(room, caller) } : null,
    match: room.match?.view() ?? null,
  };
}

// A presence update wakes listeners but must not invalidate a player's move.
function publish(room) {
  room.version++;
  // Commit before any client can see or acknowledge the new revision.
  room.store?.save(room);
  notify(room);
}
function notify(room) {
  for (const wake of room.waiting) wake();
  for (const listener of room.listeners) listener();
}
function refreshPresence(room, time, publishing = false) {
  const paused = journeyPaused(room);
  let changed = false;
  for (const p of room.players) {
    const age = time - p.lastSeen;
    const online = !p.awaitingReconnect && age < offlineAfter, absent = age >= takeoverAfter;
    if (p.online !== online || p.absent !== absent) changed = true;
    p.online = online;
    p.absent = absent;
  }
  // Never count time spent waiting for a connection against a decision.
  const waiting = journeyPaused(room);
  if (waiting !== paused) startDecision(room, time);
  if (!waiting && refreshDecision(room, time)) changed = true;
  if (refreshHostCheck(room, time)) changed = true;
  if (changed && !publishing) publish(room);
}

function waitForUpdate(room, caller, duration, signal) {
  requireRoom([...room.waiting].filter((wake) => wake.player === caller).length < 4,
    429, 'Too many connections. Close another tab and try again.');
  return new Promise((resolve) => {
    const timeout = setTimeout(wake, duration);
    function wake() {
      clearTimeout(timeout);
      room.waiting.delete(wake);
      signal?.removeEventListener('abort', wake);
      resolve();
    }
    wake.player = caller;
    room.waiting.add(wake);
    if (signal?.aborted) wake();
    else signal?.addEventListener('abort', wake, { once: true });
  });
}

// One registry per HTTP server. The room code is an invitation. Only an
// individual session token grants control over an existing player's seats.
function createRooms({
  createMatch = (names, journey) => require('./match').createMatch(names, null, journey),
  now = Date.now,
  waitMs = 12_000,
  idleMs = 6 * 60 * 60 * 1000,
  capacity = 512,
  store = null,
} = {}) {
  function snapshot(room, caller) {
    const view = roomSnapshot(room, caller);
    const id = hostCheckTarget(room), check = room.hostCheck;
    if (id && !check && caller.id !== id && caller.id !== room.host)
      view.hostCheck = {id, action:'askHost'};
    if (check && !check.answered && (caller.id === room.host || caller.id === check.by))
      view.hostCheck = {id, action:caller.id === room.host ? 'keepHost' : check.expired ? 'takeHost' : 'wait',
        remaining:Math.max(0, check.deadline - now())};
    if (room.resetAt != null) view.endingWait = Math.max(0, room.resetAt - now());
    return view;
  }
  const rooms = new Map();
  let stopped = false;
  const touchInterval = Math.min(60_000, idleMs / 4);
  if (store) {
    try {
      for (const room of store.load(now(), idleMs)) {
        delete room.hostCheck;
        Object.assign(room, { store, waiting: new Set(), listeners: new Set() });
        rooms.set(room.code, room);
      }
    } catch (error) {
      store.close();
      throw error;
    }
  }
  function expire(room) {
    store?.drop(room);
    rooms.delete(room.code);
    notify(room);
  }
  function clean(time) {
    for (const room of rooms.values()) if (time - room.updated >= idleMs) expire(room);
  }
  const sweep = setInterval(() => {
    try { clean(now()); } catch (error) { console.error('Unable to expire rooms', error); }
  }, 60_000).unref();

  function depart(room, player) {
    if (room.players.length === 1) return expire(room);
    room.players.splice(room.players.indexOf(player), 1);
    if (player.id === room.host) {
      room.host = (room.players.find((p) => p.online) ?? room.players[0]).id;
      // The departing host's decision to be listed cannot carry over.
      room.listed = false;
    }
    if (room.match) {
      reassign(room, player.id);
      startDecision(room, now());
      room.revision++;
    } else reseat(room);
    publish(room);
  }

  // Socket heartbeats keep a seat present, even on a quiet table. A closed
  // connection leaves its seat available to resume with the same credential.
  function subscribe({ code, token }, onState, onError, onReaction) {
    const room = rooms.get(code);
    requireRoom(room, 404, 'That room is no longer available.');
    const tokenHash = hashToken(token);
    const player = room.players.find(p => p.tokenHash === tokenHash);
    requireRoom(player, 401, 'This seat is no longer yours. Join the room again.');
    requireRoom([...room.listeners].filter(fn => fn.player === player).length < 4,
      429, 'Too many connections. Close another tab and try again.');
    function detach(disconnected = false) {
      if (!room.listeners.delete(update) || !disconnected || stopped || rooms.get(code) !== room ||
          !room.players.includes(player) || [...room.listeners].some(fn => fn.player === player)) return;
      // A real socket close is stronger evidence than a missed heartbeat.
      // Keep the seat reserved. Reloading this tab can still recover it.
      const at = now();
      player.awaitingReconnect = true;
      player.lastSeen = at;
      try { refreshPresence(room, at); }
      catch (error) { console.error('Unable to save room presence', error); }
    }
    function update() {
      if (rooms.get(code) !== room || !room.players.includes(player)) {
        detach();
        onError(rooms.get(code) !== room
          ? new RoomError(404, 'That room is no longer available.')
          : new RoomError(401, 'You have left this room.'));
        return;
      }
      onState(snapshot(room, player));
    }
    function heartbeat() {
      if (!room.listeners.has(update)) return;
      const time = now();
      try {
        if (time - room.updated >= idleMs) return expire(room);
        delete player.awaitingReconnect;
        player.lastSeen = room.updated = time;
        refreshPresence(room, time);
        store?.contact(room, touchInterval);
      } catch (error) { console.error('Unable to save room presence', error); }
    }
    // The authenticated player may speak for any traveler they lead, even
    // off-turn. Keep one cooldown across their tabs and no history to replay.
    function react(i, kind) {
      if (!room.listeners.has(update) || !room.match || room.match.ended() || journeyPaused(room) ||
          !Number.isInteger(i) || room.seats[i] !== player.id || !reactions.has(kind)) return;
      const time = now();
      if (time < player.nextReaction || time - room.updated >= idleMs) return;
      player.nextReaction = time + 750;
      for (const listener of room.listeners) {
        if (listener.player !== player) listener.onReaction?.(i, kind);
      }
    }
    update.player = player;
    update.onReaction = onReaction;
    room.listeners.add(update);
    return { detach, heartbeat, react };
  }

  async function request(command, data, signal, receiptOnly = false) {
    requireRoom(!stopped, 503, 'Server restarting. Please reconnect.');
    requireRoom(data && typeof data === 'object' && !Array.isArray(data), 400, 'Invalid request.');
    const time = now();
    if (command === 'browse') {
      // A read must neither refresh presence nor disclose private room data.
      const entries = [];
      for (const room of rooms.values()) {
        if (!room.listed || room.match || room.players.length >= 4 || time - room.updated >= idleMs) continue;
        const host = room.players.find(p => p.id === room.host);
        if (host.awaitingReconnect || time - host.lastSeen >= offlineAfter) continue;
        entries.push({ code: room.code, roomName: roomName(room), journey: room.journey, count: room.players.length });
      }
      return { rooms: entries };
    }
    if (command === 'create') {
      const token = secret(24);
      const caller = makePlayer(data.name, token);
      if (rooms.size >= capacity) clean(time);
      requireRoom(rooms.size < capacity, 503, 'All tables are busy. Try again later.');
      let code;
      do code = randomCode(); while (rooms.has(code));
      caller.lastSeen = time;
      const room = {
        code, host: caller.id, players: [caller], seats: travelerSeats([caller.id]), journey: '5/5',
        listed: false, customName: null,
        lineup: validateLineup(data.looks), looks: Array(4).fill(null),
        version: 1, readySince: 1, revision: 0, updated: time, waiting: new Set(), listeners: new Set(), match: null,
      };
      room.store = store;
      store?.save(room);
      rooms.set(code, room);
      return { ...snapshot(room, caller), token };
    }

    const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (room && time - room.updated >= idleMs) expire(room);
    requireRoom(rooms.has(code), 404, 'Room not found. Check your invitation or create a new room.');
    if (command === 'join') {
      // The room might already have accepted this tab's join when the reply
      // was lost. Bind retries to the seat's random ID so a removed seat's
      // credentials stay invalid even if the same player joins again.
      const retry = data.joinRetry;
      requireRoom(retry === undefined || (typeof retry === 'string' && /^[0-9a-f]{64}$/.test(retry)),
        400, 'Invalid join request.');
      const tokenFor = id => createHash('sha256').update(code + ':' + id + ':' + retry).digest('base64url');
      const previous = retry && room.players.find(p => p.tokenHash === hashToken(tokenFor(p.id)));
      if (!previous) {
        requireRoom(!room.match, 409, 'This journey has already started.');
        requireRoom(room.players.length < 4, 409, 'This room is full.');
      }
      const id = previous ? previous.id : secret(8);
      const token = retry ? tokenFor(id) : secret(24);
      const caller = makePlayer(data.name, token, id);
      if (previous) {
        requireRoom(previous.name === caller.name, 409, 'Retry with the same name.');
        delete previous.awaitingReconnect;
        previous.lastSeen = room.updated = time;
        refreshPresence(room, time);
        store?.contact(room, touchInterval);
        return { ...snapshot(room, previous), token };
      }
      requireRoom(!room.players.some((p) => p.name.toLowerCase() === caller.name.toLowerCase()),
        409, 'That name is already in use. Choose another name.');
      caller.lastSeen = room.updated = time;
      room.players.push(caller);
      reseat(room);
      refreshPresence(room, time, true);
      publish(room);
      return { ...snapshot(room, caller), token };
    }

    const tokenHash = hashToken(data.token);
    const caller = room.players.find((p) => p.tokenHash === tokenHash);
    requireRoom(caller, 401, 'This seat is no longer yours. Join the room again.');
    delete caller.awaitingReconnect;
    caller.lastSeen = room.updated = time;
    refreshPresence(room, time);
    if (command === 'state' || command === 'wait') store?.contact(room, touchInterval);
    if (command === 'state') return snapshot(room, caller);
    if (command === 'wait') {
      requireRoom(Number.isSafeInteger(data.version), 400, 'Missing room version.');
      if (data.version === room.version) {
        await waitForUpdate(room, caller, waitMs, signal);
        requireRoom(!stopped, 503, 'Server restarting. Please reconnect.');
        requireRoom(rooms.get(code) === room, 404, 'That room is no longer available.');
        requireRoom(room.players.includes(caller), 401, 'You have left this room.');
        refreshPresence(room, now());
        // An idle poll needs only a heartbeat. The client already has this board.
        if (data.version === room.version) return { version: room.version };
      }
      return snapshot(room, caller);
    }
    if (command === 'leave') {
      depart(room, caller);
      return { left: true };
    }
    if (command === 'remove') {
      const player = room.players.find((p) => p.id === data.id);
      requireRoom(player, 409, 'That player has already left.');
      requireRoom(canRemove(room, caller, player), 403, 'This player cannot be removed.');
      if (data.version !== undefined) requireRoom(data.version === room.version, 409, 'Check the current room.');
      depart(room, player);
      return receiptOnly ? { version: room.version } : snapshot(room, caller);
    }
    if (['askHost', 'keepHost', 'takeHost'].includes(command)) {
      const id = hostCheckTarget(room), check = room.hostCheck;
      // A host answering during the final second may race the expiry
      // publication. Their reply is still valid for that original check.
      const sameCheck = command === 'keepHost' && Number.isInteger(data.version) &&
        data.version >= check?.version && data.version <= room.version;
      requireRoom(id && id === data.id && (data.version === room.version || sameCheck) && data.revision === room.revision,
        409, 'That decision has changed.');
      if (command === 'askHost') {
        requireRoom(!check && caller.id !== room.host && caller.id !== id, 403, 'Please wait for the host.');
        room.hostCheck = {id, by:caller.id, version:room.version + 1, deadline:time + decisionGrace};
      } else if (command === 'keepHost') {
        requireRoom(check && !check.answered && room.host === caller.id, 403, 'Only the host can respond.');
        // Give a responsive host time to manage the room without repeated prompts.
        room.hostCheck = {...check, answered:true, deadline:time + warnDecisionAfter};
      } else {
        requireRoom(check?.expired && !check.answered && caller.id === check.by, 403, 'Please wait for the host.');
        const oldHost = room.host;
        room.host = caller.id;
        room.listed = false;
        room.hostCheck = {id, by:oldHost, answered:true, deadline:time + warnDecisionAfter};
      }
    } else if (command === 'stillHere' || command === 'claimIdle') {
      requireRoom(room.idle && room.match && !room.match.ended() && data.revision === room.revision,
        409, 'That decision has changed.');
      if (command === 'stillHere') {
        requireRoom(room.idle.id === caller.id, 403, 'Another player is deciding.');
      } else {
        // A prior confirmation cannot apply to a later grace period or player.
        requireRoom(data.id === room.idle.id && data.version === room.version, 409, 'Check the current room.');
        requireRoom(canRecover(room, caller), 403, 'Please wait for the current player.');
        if (!room.idle.optional) {
          depart(room, room.players.find(p => p.id === data.id));
          return receiptOnly ? { version: room.version } : snapshot(room, caller);
        }
        // Two people may both go idle during a request. A third person can
        // clear it after the warning, never accept it or take either seat.
        room.match.withdraw();
        room.revision++;
      }
      startDecision(room, time);
    } else if (command === 'ready') {
      requireRoom(!room.match, 409, 'This journey has already started.');
      requireRoom(caller.id !== room.host, 403, 'The host confirms by starting the journey.');
      requireRoom(typeof data.ready === 'boolean', 400, 'Choose whether you are ready.');
      if (data.ready && data.version !== undefined) {
        requireRoom(Number.isSafeInteger(data.version) && data.version >= room.readySince && data.version <= room.version,
          409, 'The room setup changed. Review it and mark ready again.');
      }
      if (caller.ready === data.ready)
        return receiptOnly ? { version: room.version } : snapshot(room, caller);
      caller.ready = data.ready;
    } else if (command === 'appearance') {
      const { seat } = data;
      requireRoom(Number.isInteger(seat) && seat >= 0 && seat < room.seats.length, 400, 'Choose a traveler.');
      requireRoom(room.seats[seat] === caller.id, 403, 'Choose a traveler you lead.');
      const look = validateLook(data.look);
      // Cosmetic changes belong to this room. Pending decisions keep their revision.
      if (JSON.stringify(seatLook(room, seat)) === JSON.stringify(look))
        return receiptOnly ? { version: room.version } : snapshot(room, caller);
      room.looks[seat] = look;
    } else if (command === 'act') {
      requireRoom(room.match, 409, 'The journey has not started.');
      requireRoom(data.revision === room.revision, 409, 'The table has changed. Check the current turn.');
      const seats = room.seats.flatMap((id, i) => id === caller.id ? [i] : []);
      const view = room.match.view();
      const actor = data.action?.name === 'withdraw' && view.prompt ? view.game.a : view.decision;
      requireRoom(seats.includes(actor), 403, 'Another player is deciding.');
      requireRoom(!journeyPaused(room), 409, 'Wait for all travelers to return.');
      const action = data.action;
      requireRoom(action && typeof action.name === 'string' && Array.isArray(action.args),
        400, 'Invalid action.');
      try {
        room.match.act(seats, action);
      } catch {
        throw new RoomError(409, 'That action is unavailable. Check the current turn.');
      }
      room.revision++;
      setEndingDeadline(room, now());
      startDecision(room, time);
    } else {
      requireRoom(['assign', 'journey', 'listing', 'rename', 'start', 'reset'].includes(command), 404, 'Unknown room request.');
      requireRoom(room.host === caller.id, 403, 'Only the host can do that.');
      if (command === 'reset') {
        requireRoom(room.match?.ended(), 409, 'Finish this journey first.');
        requireRoom(!room.resetAt || now() >= room.resetAt, 409, 'The ending is still playing.');
        delete room.resetAt;
        room.match = null;
        startDecision(room, time);
        reseat(room);
        room.revision++;
      } else {
        requireRoom(!room.match, 409, 'This journey has already started.');
        if (command === 'listing') {
          requireRoom(typeof data.listed === 'boolean', 400, 'Choose whether to list this room.');
          room.listed = data.listed;
        } else if (command === 'rename') {
          room.customName = validateRoomName(data.roomName);
        } else if (command === 'journey') {
          requireRoom(journeys.includes(data.journey), 400, 'Choose a journey.');
          if (room.journey !== data.journey) clearReady(room);
          room.journey = data.journey;
        } else if (command === 'assign') {
          requireRoom(room.players.length === 3 && room.players.some((p) => p.id === data.id),
            409, 'Select one of three players to guide two travelers.');
          reseat(room, data.id);
        } else {
          requireRoom(room.players.every((p) => p.online), 409, 'Wait for everyone to reconnect or remove offline players.');
          requireRoom(room.players.every((p) => p.id === room.host || p.ready), 409, 'Wait for everyone to be ready.');
          room.match = createMatch(travelerNames(room.players, room.seats), room.journey);
          startDecision(room, time);
          clearReady(room);
          room.listed = false;
          room.revision++;
        }
      }
    }
    publish(room);
    return receiptOnly ? { version: room.version } : snapshot(room, caller);
  }

  function shutdown() {
    if (stopped) return;
    stopped = true;
    clearInterval(sweep);
    // A server restart is not a collective decision to leave the room.
    try {
      for (const room of rooms.values()) {
        if (store) {
          try { store.contact(room, 0); } catch (error) { console.error('Unable to save last contact', error); }
        }
        rooms.delete(room.code);
        notify(room);
      }
    } finally { store?.close(); }
  }
  return { request, subscribe, shutdown };
}
module.exports = { createRooms, RoomError };
