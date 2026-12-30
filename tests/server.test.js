const { test } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../server');

// The lobby, Table and Skyward share playback settings regardless of the view.
function checkSharedSound(html) {
  for (const id of ['soundPanel', 'muteSound', 'masterVolume', 'musicVolume', 'effectsVolume'])
    assert.equal(html.split('id="' + id + '"').length - 1, 1, id);
  const speakers = html.match(/<button\b[^>]*\bclass="[^"]*\bsoundControl\b[^"]*"[^>]*>/g) || [];
  assert.equal(speakers.length, 3);
  for (const speaker of speakers) assert.match(speaker, /popovertarget="soundPanel"/);
}

test('Railway health, home and linked assets work without serving private source files', async (t) => {
  const app = createApp();
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const get = (path) => fetch('http://127.0.0.1:' + app.address().port + '/' + path);
  assert.equal(await (await get('health')).text(), 'ok');
  // No anonymous catalog or public submission endpoint.
  const catalog=await get('api/travelers');
  assert.equal(catalog.status,405);
  const submit=await fetch('http://127.0.0.1:' + app.address().port + '/api/travelers', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}',
  });
  assert.equal(submit.status,404);
  const html = await (await get('')).text();
  checkSharedSound(html);
  assert.match(html, /CELESTIAL/);
  assert.match(html, /id="musicVolume"/);
  assert.doesNotMatch(html, /data-local-play|id="changeView"|practice\.js|id="playtest"|onclick="lab\(\)"/);
  assert.doesNotMatch(html, /soundLibrary|effectPreview|effectPicker|Animation sounds|soundtrack|previewTrack/);
  assert.equal(await (await get('index.html?preview=1')).text(), html);
  const files = [...html.matchAll(/(?:href|src)="([\w.-]+)"/g)].map((m) => m[1]);
  for (const name of ['engine.js', 'actions.js', 'lobby.js', 'seats.js', 'tutorial.js', 'tutorial.css', 'lobby.css',
    'sound.js', 'cues.js', 'sound.css'])
    assert.ok(files.includes(name));
  for (const name of ['sound.js', 'cues.js', 'sound.css'])
    assert.equal(files.filter(file => file === name).length, 1, name);
  for (let file of files) assert.equal((await get(file)).status, 200);
  for (const name of ['journey.mp3', 'effects.mp3', 'light.mp3', 'dark.mp3', 'balance.mp3',
    'tension.mp3', 'undertone.mp3', 'thresholds.mp3', 'summit.mp3', 'precipice.mp3',
    'enlightenment.mp3', 'abyss.mp3']) {
    const response = await get(name);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'audio/mpeg');
    const size = (await response.arrayBuffer()).byteLength;
    assert.ok(size > 0);
    assert.equal(size, Number(response.headers.get('content-length')));
  }
  for (let file of ['.git/config', 'server.js', 'package.json', '.env', 'dev/soundtrack.html', 'practice.js', 'practice.js?preview=1'])
    assert.equal((await get(file)).status, 404);
});

test('Both hosted environments keep the directory private until the host opts in', async t => {
  for (const localPlay of [false, true]) {
    const app = createApp({ localPlay });
    await new Promise(resolve => app.listen(0, '127.0.0.1', resolve));
    t.after(() => app.close());
    const post = (route, data) => fetch('http://127.0.0.1:' + app.address().port + '/api/' + route, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
    });
    const host = await (await post('create', { name: 'Luz' })).json();
    assert.equal(host.listed, false);
    assert.equal(host.roomName, 'Luz’s Room');
    const renamed = await post('rename', { code: host.code, token: host.token, roomName: '  Dawn  ' });
    assert.equal((await renamed.json()).roomName, 'Dawn');
    assert.deepEqual(await (await post('browse', {})).json(), { rooms: [] });
    const listing = await post('listing', { code: host.code, token: host.token, listed: true });
    const browse = await post('browse', {});
    assert.equal(listing.status, 200);
    assert.equal(browse.status, 200);
    assert.equal(browse.headers.get('cache-control'), 'no-store');
    assert.deepEqual(await browse.json(), { rooms: [{ code: host.code, roomName: 'Dawn', journey: '5/5', count: 1 }] });
    assert.equal((await post('join', { code: host.code, name: 'Ari' })).status, 200);
  }
});

test('Development keeps both sound previews in the same panel alongside room transport', async (t) => {
  const app = createApp({ localPlay: true });
  await new Promise((resolve) => app.listen(0, '127.0.0.1', resolve));
  t.after(() => app.close());
  const base = 'http://127.0.0.1:' + app.address().port + '/';
  const html = await (await fetch(base)).text();
  checkSharedSound(html);
  assert.match(html, /<body data-local-play>/);
  assert.match(html, /id="changeView"/);
  assert.match(html, /src="\/socket\.io\/socket\.io\.min\.js"/);
  assert.match(html, /id="playtest"/);
  assert.match(html, /src="practice\.js"/);
  assert.equal((await fetch(base + 'practice.js')).status, 200);
  assert.equal(html.split('id="effectPicker"').length - 1, 1);
  assert.equal(html.split('id="previewTrack"').length - 1, 1);
});

test('The offline filename, browser title, version badge and script order match the release', () => {
  const { execFileSync } = require('node:child_process');
  const { readFileSync } = require('node:fs');
  const { resolve } = require('node:path');
  const { version } = require('../package.json');
  const read = (path) => readFileSync(resolve(__dirname, '..', path), 'utf8');
  execFileSync(process.execPath, [resolve(__dirname, '../scripts/offline.js')]);
  const online = read('public/index.html');
  const offline = read('dist/Celestial-v' + version + '.html');
  for (const html of [online, offline]) {
    checkSharedSound(html);
    assert.match(html, /id="playtest"/);
    assert.equal(html.split('id="effectPicker"').length - 1, 1);
    assert.ok(html.match(/<title>(.*?)<\/title>/)[1].endsWith(version));
    assert.ok(html.includes('<span class="version">V' + version + '</span>'));
  }
  assert.doesNotMatch(offline, /<script src=|<link rel="stylesheet"/);
  const effects = readFileSync(resolve(__dirname, '../public/effects.mp3')).toString('base64');
  assert.ok(offline.includes('id="embedded-effects">' + effects + '</script>'));
  let previous = 0;
  for (const [, name] of online.matchAll(/<script src="(.+?)">/g)) {
    const offset = offline.indexOf(read('public/' + name));
    assert.ok(offset > previous, 'Inline asset ' + name);
    previous = offset;
  }
});
