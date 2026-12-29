const { randomBytes, randomInt } = require('node:crypto');
const { travelerSeats, travelerNames } = require('./public/seats');
const { journeys } = require('./public/engine');
const { validate: validateTraveler } = require('./public/traveler-design');

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const randomCode = () => Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('');
const secret = (size) => randomBytes(size).toString('base64url');
const offlineAfter = 30_000;
const takeoverAfter = 60_000;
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

function makePlayer(value) {
  const name = typeof value === 'string' ? value.normalize('NFC').trim().replace(/ +/g, ' ') : '';
  requireRoom(name && [...name].length <= 16 && !/[<>\p{Cc}\p{Cs}\u202A-\u202E\u2066-\u2069]/u.test(name),
    400, 'Enter a name of up to 16 characters.');
  return { id: secret(8), name, token: secret(24), lastSeen: 0, online: true, absent: false, ready: false };
}

function canRemove(room, caller, player) {
  return player !== caller && ((!room.match && room.host === caller.id) || player.absent);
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

function snapshot(room, caller) {
  return {
    code: room.code,
    you: caller.id,
    host: room.host,
    players: room.players.map((p) => ({
      id: p.id, name: p.name, online: p.online, canRemove: canRemove(room, caller, p),
      ready: !room.match && (p.id === room.host || p.ready),
    })),
    seats: [...room.seats],
    looks: [...room.looks],
    journey: room.journey,
    ...(room.listed === undefined ? {} : { listed: room.listed }),
    version: room.version,
    revision: room.revision,
    match: room.match?.view() ?? null,
  };
}

// A presence update wakes listeners but must not invalidate a player's move.
function publish(room) {
  room.version++;
  for (const wake of room.waiting) wake();
  for (const listener of room.listeners) listener();
}
function refreshPresence(room, time) {
  let changed = false;
  for (const p of room.players) {
    const age = time - p.lastSeen;
    const online = age < offlineAfter, absent = age >= takeoverAfter;
    if (p.online !== online || p.absent !== absent) changed = true;
    p.online = online;
    p.absent = absent;
  }
  if (changed) publish(room);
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
  localPlay = false,
  createMatch = (names, journey) => require('./match').createMatch(names, null, journey),
  now = Date.now,
  waitMs = 12_000,
  idleMs = 6 * 60 * 60 * 1000,
  capacity = 512,
} = {}) {
  const rooms = new Map();
  let stopped = false;
  function expire(room) {
    rooms.delete(room.code);
    publish(room);
  }
  function clean(time) {
    for (const room of rooms.values()) if (time - room.updated >= idleMs) expire(room);
  }
  const sweep = setInterval(() => clean(now()), 60_000).unref();

  function depart(room, player) {
    room.players.splice(room.players.indexOf(player), 1);
    if (!room.players.length) return expire(room);
    if (player.id === room.host) {
      room.host = (room.players.find((p) => p.online) ?? room.players[0]).id;
      // The departing host's decision to be listed cannot carry over.
      if (localPlay) room.listed = false;
    }
    if (room.match) {
      reassign(room, player.id);
      room.revision++;
    } else reseat(room);
    publish(room);
  }

  // Socket heartbeats keep a seat present, even on a quiet table. A closed
  // connection leaves its seat available to resume with the same credential.
  function subscribe({ code, token }, onState, onError, onReaction) {
    const room = rooms.get(code);
    requireRoom(room, 404, 'That room is no longer available.');
    const player = room.players.find(p => p.token === token);
    requireRoom(player, 401, 'This seat is no longer yours. Join the room again.');
    requireRoom([...room.listeners].filter(fn => fn.player === player).length < 4,
      429, 'Too many connections. Close another tab and try again.');
    function detach() {
      room.listeners.delete(update);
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
      if (time - room.updated >= idleMs) return expire(room);
      player.lastSeen = room.updated = time;
      refreshPresence(room, time);
    }
    // The authenticated player may speak for any traveler they lead, even
    // off-turn. Keep one cooldown across their tabs and no history to replay.
    function react(i, kind) {
      if (!room.listeners.has(update) || !room.match || room.match.ended() ||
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
    if (command === 'browse' || command === 'listing')
      requireRoom(localPlay, 404, 'Unknown room request.');
    if (command === 'browse') {
      // A read must neither refresh presence nor disclose private room data.
      const entries = [];
      for (const room of rooms.values()) {
        if (!room.listed || room.match || room.players.length >= 4 || time - room.updated >= idleMs) continue;
        const host = room.players.find(p => p.id === room.host);
        if (time - host.lastSeen >= offlineAfter) continue;
        entries.push({ code: room.code, hostName: host.name, journey: room.journey, count: room.players.length });
      }
      return { rooms: entries };
    }
    if (command === 'create') {
      const caller = makePlayer(data.name);
      if (rooms.size >= capacity) clean(time);
      requireRoom(rooms.size < capacity, 503, 'All tables are busy. Try again later.');
      let code;
      do code = randomCode(); while (rooms.has(code));
      caller.lastSeen = time;
      const room = {
        code, host: caller.id, players: [caller], seats: travelerSeats([caller.id]), journey: '5/5',
        listed: localPlay ? false : undefined,
        looks: Array(4).fill(null),
        version: 1, readySince: 1, revision: 0, updated: time, waiting: new Set(), listeners: new Set(), match: null,
      };
      rooms.set(code, room);
      return { ...snapshot(room, caller), token: caller.token };
    }

    const code = typeof data.code === 'string' ? data.code.trim().toUpperCase() : '';
    const room = rooms.get(code);
    if (room && time - room.updated >= idleMs) expire(room);
    requireRoom(rooms.has(code), 404, 'Room not found. Check your invitation or create a new room.');
    if (command === 'join') {
      requireRoom(!room.match, 409, 'This journey has already started.');
      requireRoom(room.players.length < 4, 409, 'This room is full.');
      const caller = makePlayer(data.name);
      requireRoom(!room.players.some((p) => p.name.toLowerCase() === caller.name.toLowerCase()),
        409, 'That name is already in use. Choose another name.');
      caller.lastSeen = room.updated = time;
      room.players.push(caller);
      reseat(room);
      refreshPresence(room, time);
      publish(room);
      return { ...snapshot(room, caller), token: caller.token };
    }

    const caller = room.players.find((p) => p.token === data.token);
    requireRoom(caller, 401, 'This seat is no longer yours. Join the room again.');
    caller.lastSeen = room.updated = time;
    refreshPresence(room, time);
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
      depart(room, player);
      return receiptOnly ? { version: room.version } : snapshot(room, caller);
    }
    if (command === 'ready') {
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
      if (JSON.stringify(room.looks[seat]) === JSON.stringify(look))
        return receiptOnly ? { version: room.version } : snapshot(room, caller);
      room.looks[seat] = look;
    } else if (command === 'act') {
      requireRoom(room.match, 409, 'The journey has not started.');
      requireRoom(data.revision === room.revision, 409, 'The table has changed. Check the current turn.');
      const seats = room.seats.flatMap((id, i) => id === caller.id ? [i] : []);
      requireRoom(seats.includes(room.match.view().decision), 403, 'Another player is deciding.');
      const action = data.action;
      requireRoom(action && typeof action.name === 'string' && Array.isArray(action.args),
        400, 'Invalid action.');
      try {
        room.match.act(seats, action);
      } catch {
        throw new RoomError(409, 'That action is unavailable. Check the current turn.');
      }
      room.revision++;
    } else {
      requireRoom(['assign', 'journey', 'listing', 'start', 'reset'].includes(command), 404, 'Unknown room request.');
      requireRoom(room.host === caller.id, 403, 'Only the host can do that.');
      if (command === 'reset') {
        requireRoom(room.match?.ended(), 409, 'Finish this journey first.');
        room.match = null;
        reseat(room);
        room.revision++;
      } else {
        requireRoom(!room.match, 409, 'This journey has already started.');
        if (command === 'listing') {
          requireRoom(typeof data.listed === 'boolean', 400, 'Choose whether to list this room.');
          room.listed = data.listed;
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
          clearReady(room);
          if (localPlay) room.listed = false;
          room.revision++;
        }
      }
    }
    publish(room);
    return receiptOnly ? { version: room.version } : snapshot(room, caller);
  }

  function shutdown() {
    stopped = true;
    clearInterval(sweep);
    for (const room of rooms.values()) expire(room);
  }
  return { request, subscribe, shutdown };
}
module.exports = { createRooms, RoomError };
