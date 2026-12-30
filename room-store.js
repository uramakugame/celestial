// Single writer, one current checkpoint per room. No action history, credentials
// or individual identities are written to the separate statistics table.
const { realpathSync, openSync, closeSync, fchmodSync, fstatSync, constants } = require('node:fs');
const path = require('node:path');
const { restoreMatch } = require('./match');

function openRoomStore(file) {
  if (!path.isAbsolute(file)) throw Error('CELESTIAL_DB_PATH must be an absolute path.');
  const dir = realpathSync(path.dirname(file));
  const publicRoot = realpathSync(path.join(__dirname, 'public'));
  if (dir === publicRoot || dir.startsWith(publicRoot + path.sep)) {
    throw Error('Keep the room database outside the public directory.');
  }
  // Create with private permissions before SQLite creates any journal files.
  const fd = openSync(file, constants.O_RDWR | constants.O_CREAT | constants.O_NOFOLLOW, 0o600);
  try {
    const info = fstatSync(fd);
    if (!info.isFile() || info.nlink !== 1) throw Error('Expected a private room database file.');
    fchmodSync(fd, 0o600);
  } finally { closeSync(fd); }
  const { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA locking_mode = EXCLUSIVE; PRAGMA synchronous = FULL; PRAGMA secure_delete = ON; BEGIN EXCLUSIVE;');
    const version = db.prepare('PRAGMA user_version').get().user_version;
    if (version === 0) db.exec(`
      CREATE TABLE rooms (code TEXT PRIMARY KEY, updated INTEGER NOT NULL, checkpoint TEXT NOT NULL);
      CREATE TABLE journey_totals (
        mode TEXT PRIMARY KEY, started INTEGER, enlightened INTEGER, abyss INTEGER,
        abandoned INTEGER, completed_turns INTEGER, completed_ms INTEGER
      );
      PRAGMA user_version = 1;
    `);
    else if (version !== 1) throw Error('Unsupported Celestial room database version.');
    db.exec('COMMIT');
    return journal(db);
  } catch (error) {
    db.close();
    throw error;
  }
}

function journal(db) {
  const saved = new WeakMap();
  const write = db.prepare('INSERT OR REPLACE INTO rooms (code, updated, checkpoint) VALUES (?, ?, ?)');
  const touch = db.prepare('UPDATE rooms SET updated = ? WHERE code = ?');
  const remove = db.prepare('DELETE FROM rooms WHERE code = ?');
  const count = db.prepare(`
    INSERT INTO journey_totals VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(mode) DO UPDATE SET
      started = started + excluded.started,
      enlightened = enlightened + excluded.enlightened,
      abyss = abyss + excluded.abyss,
      abandoned = abandoned + excluded.abandoned,
      completed_turns = completed_turns + excluded.completed_turns,
      completed_ms = completed_ms + excluded.completed_ms
  `);
  function transaction(update) {
    db.exec('BEGIN IMMEDIATE');
    try {
      update();
      db.exec('COMMIT');
    } catch (error) {
      // SQLite may already have rolled back on an I/O failure.
      try { db.exec('ROLLBACK'); } catch {}
      throw error;
    }
  }
  function remember(room, data, startedAt) {
    saved.set(room, { data, players: [...room.players], updated: room.updated,
      startedAt, ended: room.match?.ended() });
  }
  function save(room) {
    const prior = saved.get(room);
    const entering = !!room.match && prior?.startedAt == null;
    const startedAt = !room.match ? null : entering ? room.updated : prior.startedAt;
    try {
      const { waiting, listeners, store, match, ...record } = room;
      const state = match?.checkpoint() ?? null;
      const data = JSON.stringify({ ...record, match: state, startedAt });
      const finished = !!match?.ended() && !prior?.ended;
      transaction(() => {
        write.run(room.code, room.updated, data);
        if (entering || finished) {
          const win = finished && state.game.end === 'Enlightenment';
          count.run(room.journey, Number(entering), Number(win), Number(finished && !win), 0,
            finished ? state.game.turn : 0, finished ? Math.max(0, room.updated - startedAt) : 0);
        }
      });
      remember(room, data, startedAt);
    } catch (error) {
      // No listener may observe a move the server failed to save. Keep player
      // object identity because sockets and long polls still own those objects.
      if (prior) {
        const { match, startedAt, players, ...record } = JSON.parse(prior.data);
        for (const key of Object.keys(room))
          if (!['waiting', 'listeners', 'store'].includes(key)) delete room[key];
        Object.assign(room, record, { updated: prior.updated, match: match && restoreMatch(match) });
        room.players = prior.players.map((player, i) => {
          for (const key of Object.keys(player)) delete player[key];
          return Object.assign(player, players[i]);
        });
      }
      throw error;
    }
  }
  function drop(room) {
    transaction(() => {
      remove.run(room.code);
      if (room.match && !room.match.ended()) count.run(room.journey, 0, 0, 0, 1, 0, 0);
    });
    saved.delete(room);
  }
  function load(now, idleMs) {
    const active = [];
    for (const row of db.prepare('SELECT * FROM rooms').all()) {
      const { match, startedAt, ...room } = JSON.parse(row.checkpoint);
      if (row.code !== room.code || !room.players?.length || !room.players.every(p => p.tokenHash))
        throw Error('Invalid saved room.');
      room.updated = row.updated;
      room.match = match && restoreMatch(match);
      if (now - room.updated >= idleMs) {
        drop(room);
        continue;
      }
      // Do not advertise an empty room or count deployment time as indecision.
      room.decisionSince = now;
      room.idle = null;
      for (const player of room.players) {
        Object.assign(player, { lastSeen: now, awaitingReconnect: true, online: false, absent: false });
      }
      room.version++;
      // A failed first reconnect must not roll back to pre-restart presence.
      remember(room, JSON.stringify({ ...room, match, startedAt }), startedAt);
      active.push(room);
    }
    return active;
  }
  function contact(room, interval) {
    const prior = saved.get(room);
    if (room.updated > prior.updated && room.updated - prior.updated >= interval) {
      touch.run(room.updated, room.code);
      prior.updated = room.updated;
    }
  }
  return { save, load, drop, contact, close: () => db.close(),
    totals: () => db.prepare('SELECT * FROM journey_totals ORDER BY mode').all() };
}
module.exports = { openRoomStore };
