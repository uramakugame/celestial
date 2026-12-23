const { createServer } = require('node:http');
const { readFileSync, readdirSync } = require('node:fs');
const path = require('node:path');

// Only these flat, bundled assets are served. No repository files are public.
function createApp() {
  const root = path.join(__dirname, 'public');
  const mime = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript' };
  const resources = new Map();
  for (const name of readdirSync(root)) {
    const type = mime[path.extname(name)];
    if (type) resources.set('/' + name, { type, data: readFileSync(path.join(root, name)) });
  }
  resources.set('/', resources.get('/index.html'));
  resources.set('/health', { type: 'text/plain', data: Buffer.from('ok') });
  return createServer((req, res) => {
    if (!['GET', 'HEAD'].includes(req.method)) {
      res.writeHead(405, { Allow: 'GET, HEAD' }).end();
      return;
    }
    const entry = resources.get(req.url.split('?')[0]);
    if (!entry) {
      res.writeHead(404).end('Not found');
      return;
    }
    res.writeHead(200, {
      'Content-Type': entry.type + '; charset=utf-8',
      'Content-Length': entry.data.length,
      'Cache-Control': 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    });
    res.end(req.method === 'HEAD' ? undefined : entry.data);
  });
}
module.exports = { createApp };
if (require.main === module) {
  const app = createApp();
  app.listen(Number(process.env.PORT || 3000), '0.0.0.0', () => {
    console.log('Celestial listening on port ' + app.address().port);
  });
  process.on('SIGTERM', () => app.close());
}
