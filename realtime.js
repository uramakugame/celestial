const { Server } = require('socket.io');
const { RoomError } = require('./rooms');

// The journey log is newest first, capped at 200. Reuse only a verified
// overlap, including when several identical entries occur on the same turn.
function roomUpdate(previous, next) {
  if (!previous.match || !next.match) return next;
  const delta = { ...next, base: previous.version };
  // Validated looks are replaced as a whole. Reuse the previous four
  // designs only when the client has the matching base snapshot.
  if (next.looks?.every((look, i) => look === previous.looks?.[i])) delete delta.looks;
  if (previous.revision === next.revision) {
    delete delta.match;
    return delta;
  }
  const prior = previous.match.game.log;
  const { game } = next.match;
  if (!prior.length || game.log.length < prior.length) return next;
  const same = ([turn, text], i) => turn === prior[i][0] && text === prior[i][1];
  const first = game.log.findIndex((entry, i) => i >= game.log.length - prior.length && same(entry, 0));
  if (first < 0 || !game.log.slice(first).every(same)) return next;
  const log = game.log.slice(0, first);
  return { ...delta, logLength: game.log.length, match: { ...next.match, game: { ...game, log } } };
}

function failure(error) {
  if (error instanceof RoomError) return { status: error.status, error: error.message };
  console.error('Room update failed', error);
  return { status: 500, error: 'Unable to update the room. Try again.' };
}

function attachRealtime(server, rooms, bodyLimit) {
  const io = new Server(server, {
    maxHttpBufferSize: bodyLimit,
    pingInterval: 12000,
    allowRequest(req, accept) {
      const origin = req.headers.origin;
      const host = req.headers.host;
      accept(null, !origin || origin === 'https://' + host || origin === 'http://' + host);
    },
  });
  io.on('connection', socket => {
    let auth, subscription, previous, busy = false;
    function detach(disconnected = false) {
      subscription?.detach(disconnected);
      auth = subscription = previous = null;
    }
    function update(next) {
      socket.emit('state', roomUpdate(previous, next));
      previous = next;
    }
    function removed(error) {
      detach();
      socket.emit('evicted', failure(error));
    }
    socket.conn.on('heartbeat', () => subscription?.heartbeat());
    socket.on('disconnect', () => detach(true));
    socket.on('reaction', (i, kind) => subscription?.react(i, kind));
    socket.on('room', async (command, data, ack) => {
      if (typeof ack !== 'function') return;
      if (busy) return ack({ status: 409, error: 'A room update is in progress.' });
      busy = true;
      try {
        if (!auth) {
          if (!['create', 'join', 'state'].includes(command))
            throw new RoomError(401, 'Join the room first.');
          const initial = await rooms.request(command, data);
          if (!socket.connected) return;
          const { token = data.token, ...view } = initial;
          const seat = { code: view.code, token };
          subscription = rooms.subscribe(seat, update, removed, (i, kind) => socket.emit('reaction', i, kind));
          auth = seat;
          previous = view;
          ack(initial);
        } else if (command === 'state') {
          previous = await rooms.request('state', auth);
          ack(previous);
        } else {
          if (['create', 'join', 'wait'].includes(command))
            throw new RoomError(400, 'Already connected to a room.');
          const input = { ...data, ...auth };
          if (command === 'leave') detach();
          // publish() has already sent the personalized state before this
          // receipt. Never send the board a second time to the acting tab.
          ack(await rooms.request(command, input, undefined, true));
        }
      } catch (error) {
        ack(failure(error));
      } finally {
        busy = false;
      }
    });
  });
  return () => {
    io.disconnectSockets(true);
    io.engine.close();
  };
}
module.exports = { attachRealtime, roomUpdate };
