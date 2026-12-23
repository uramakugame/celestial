const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');
test('Railway health, home and linked assets work without serving private source files', async (t) => {
  const app = createApp();
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const get = (path) => fetch('http://127.0.0.1:' + app.address().port + '/' + path);
  assert.equal(await (await get('health')).text(), 'ok');
  const html = await (await get('')).text();
  assert.match(html, /CELESTIAL/);
  const files = [...html.matchAll(/(?:href|src)="([\w.-]+)"/g)].map((m) => m[1]);
  assert.equal(files.length, 5);
  for (let file of files) assert.equal((await get(file)).status, 200);
  for (let file of ['.git/config', 'server.js', 'package.json', '.env'])
    assert.equal((await get(file)).status, 404);
});
