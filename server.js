const { createServer } = require('node:http');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');
const { createRooms, RoomError } = require('./rooms');
const { attachRealtime } = require('./realtime');

const bodyLimit = 8 * 1024;
function send(res, status, body) {
  if (res.destroyed || res.writableEnded) return;
  if (status === 503) res.setHeader('Connection', 'close');
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': 'no-store',
  }).end(JSON.stringify(body));
}
function readJSON(req, res, limit, consume) {
  if (req.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    req.resume();
    return send(res, 415, { error: 'Send JSON to this endpoint.' });
  }
  let size = 0;
  const parts = [];
  const disconnected = new AbortController();
  res.once('close', () => disconnected.abort());
  req.on('error', () => disconnected.abort());
  req.on('data', (part) => {
    size += part.length;
    if (size > limit) {
      if (!res.headersSent) {
        res.setHeader('Connection', 'close');
        send(res, 413, { error: 'Request too large.' });
      }
    } else parts.push(part);
  });
  req.on('end', () => {
    if (size > limit || disconnected.signal.aborted) return;
    consume(Buffer.concat(parts).toString('utf8'), disconnected.signal);
  });
}
function roomRequest(rooms, command, req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'Use POST for room requests.' });
  }
  readJSON(req, res, bodyLimit, async (text, signal) => {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      return send(res, 400, { error: 'Invalid JSON.' });
    }
    try {
      const body = await rooms.request(command, data, signal);
      send(res, 200, body);
    } catch (err) {
      if (err instanceof RoomError) return send(res, err.status, { error: err.message });
      console.error('Room request failed', err);
      send(res, 500, { error: 'Unable to update the room. Try again.' });
    }
  });
}

function createApp({ localPlay = false, databasePath = null, ...options } = {}) {
  // Only these flat, bundled assets are served. No repository files are public.
  const root = path.join(__dirname, 'public');
  const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.mp3': 'audio/mpeg' };
  const resources = new Map();
  for (const name of readdirSync(root)) {
    const type = mime[path.extname(name)];
    if (!type || (!localPlay && (name === 'practice.js' || name.startsWith('showcase')))) continue;
    let data = readFileSync(path.join(root, name));
    if (name === 'index.html') {
      let html = data.toString().replace('<!-- room transport -->',
        '<script src="/socket.io/socket.io.min.js"></script>');
      if (localPlay) {
        const preview = readFileSync(path.join(root, 'dev', 'soundtrack.html'), 'utf8');
        html = html.replace('<body>', '<body data-local-play>')
          .replace('<!-- development soundtrack -->', preview);
      } else {
        // The offline export reads the original template and keeps its test tools.
        html = html.replace(/<!-- local only -->[\s\S]*?<!-- \/local only -->/g, '');
      }
      data = Buffer.from(html);
    }
    resources.set('/' + name, { type, data });
  }
  resources.set('/', resources.get('/index.html'));
  resources.set('/health', { type: 'text/plain', data: Buffer.from('ok') });
  if (databasePath) options.store = require('./room-store').openRoomStore(databasePath);
  const rooms = createRooms(options);
  const server = createServer((req, res) => {
    const route = req.url.split('?')[0];
    if (route.startsWith('/api/')) return roomRequest(rooms, route.slice(5), req, res);
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const entry = resources.get(route);
    if (!entry) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': entry.type.startsWith('audio/') ? entry.type : entry.type + '; charset=utf-8',
      'Content-Length': entry.data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : entry.data);
  });
  const stopRealtime = attachRealtime(server, rooms, bodyLimit);
  // Close both upgraded connections and outstanding HTTP waits on shutdown.
  const close = server.close.bind(server);
  server.close = (callback) => {
    stopRealtime();
    rooms.shutdown();
    return close(callback);
  };
  return server;
}
module.exports = { createApp };
if (require.main === module) {
  // A deployment without branch metadata defaults to the public lobby.
  const branch = process.env.RAILWAY_GIT_BRANCH;
  const localPlay = branch ? branch === 'development'
    : !process.env.RAILWAY_ENVIRONMENT_ID && process.env.NODE_ENV !== 'production';
  const mount = process.env.RAILWAY_VOLUME_MOUNT_PATH;
  const databasePath = process.env.CELESTIAL_DB_PATH || (mount && path.join(mount, 'rooms.sqlite'));
  const app = createApp({ localPlay, databasePath });
  console.log(databasePath ? 'Persistent room storage enabled.' : 'Room storage is in memory only.');
  app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
    console.log('Celestial listening on port ' + app.address().port);
  });
  process.on('SIGTERM', () => app.close());
}
