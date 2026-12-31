const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const game = new vm.Script(['cards.js', 'engine.js', 'storage.js']
  .map(file => readFileSync(join(__dirname, '../public', file), 'utf8')).join('\n') + `
  function defaults() { return ['A','B','C','D']; }
  function freshLocal() { fresh(defaults()); }
  function render() { return saveGame(); }
  function bootTable() {}
  load();
`);
function storage() {
  const entries = new Map();
  return {
    writes: 0,
    getItem(key) { return entries.get(key) ?? null; },
    setItem(key, value) { this.writes++; entries.set(key, value); },
    removeItem(key) { entries.delete(key); },
  };
}
// Each execution owns its own engine, UI and history, sharing only localStorage.
function tab(localStorage, { locks, preview = false, enabled = true } = {}) {
  const alerts = [], status = {};
  const ctx = vm.createContext({
    localStorage, sessionStorage: storage(), navigator: { locks }, journeyPreview: preview,
    location: { search: preview ? '?preview=1' : '', reload() { alerts.push('reload'); } },
    localPlayEnabled: enabled, localGame: () => enabled, online: null, lesson: null,
    tutorialFromHome: false, openingPending: false, openingVisible: false, historyStack: [],
    m: { open: false }, mainTable: { hidden: false }, $: () => status,
    choose: (...args) => alerts.push(args), closeDialog() {}, focusDecision() {},
  });
  game.runInContext(ctx);
  return { run: source => vm.runInContext(source, ctx), alerts, status };
}

test('A stale tab can rerender, but cannot overwrite a newer turn, even after restarting', async () => {
  const store = storage(), first = tab(store);
  const key = first.run('saveKey');
  assert.equal(first.run('render()'), 'Saved locally');
  const old = tab(store);
  old.run('render();render()');
  assert.equal(store.writes, 1);
  first.run('reveal(0);roll([4,2]);render()');
  const latest = store.getItem(key);
  old.run('render()');
  assert.equal(store.writes, 2);
  assert.match(old.run('reveal(1);render()'), /another tab/);
  await Promise.resolve();
  assert.equal(old.alerts.length, 1);
  assert.equal(old.run('s.revealed[0] === s.spread[1]'), true);
  old.run('freshLocal();render()');
  assert.equal(store.getItem(key), latest);
  old.alerts[0][2][0][1]();
  assert.equal(old.alerts.at(-1), 'reload');
  const reloaded = tab(store);
  assert.equal(reloaded.run('s.dice.join(",")'), '4,2');
  reloaded.run('render()');
  assert.equal(store.getItem(key), latest);
  reloaded.run('freshLocal();render()');
  assert.equal(JSON.parse(store.getItem(key)).saveRevision, 3);
});

test('Overlapping writes serialize immutable turns and detect conflicts inside the lock', async () => {
  const store = storage(), queue = [], locks = {
    request(key, write) { queue.push(write); return Promise.resolve(); },
  };
  const key = tab(store).run('render();saveKey');
  const a = tab(store, { locks }), b = tab(store, { locks });
  a.run('reveal(0);render();render()');
  b.run('reveal(1);render()');
  a.run('roll([4,2]);render()');
  assert.equal(queue.length, 3);
  queue.shift()();
  assert.equal(JSON.parse(store.getItem(key)).phase, 'before');
  queue.shift()();
  assert.equal(store.writes, 2);
  queue.shift()();
  await Promise.resolve();
  assert.match(b.status.textContent, /another tab/);
  assert.equal(a.status.textContent, 'Saved locally');
  assert.equal(store.writes, 3);
  assert.deepEqual(JSON.parse(store.getItem(key)).dice, [4, 2]);
});

test('Undo and replays advance the save revision even when the board becomes identical', () => {
  const store = storage(), a = tab(store), key = a.run('render();saveKey');
  const b = tab(store);
  a.run('const original = JSON.stringify(s); reveal(0);render();s = JSON.parse(original);render()');
  assert.equal(JSON.parse(store.getItem(key)).saveRevision, 3);
  assert.match(b.run('reveal(0);render()'), /another tab/);
  assert.equal(store.writes, 3);
});

test('Practice, tutorial, online, preview and public rooms leave the local turn intact', () => {
  const store = storage(), a = tab(store);
  a.run('render();enterPractice();reveal(0);render();render()');
  assert.equal(a.run('sessionStorage.writes'), 1);
  a.run('returnToJourney();lesson={};render();lesson=null;online={code:"ROOM"};render()');
  assert.equal(tab(store, { preview: true }).run('reveal(0);render()'), 'Preview · not saved');
  assert.equal(tab(store, { enabled: false }).run('render()'), '');
  assert.equal(store.writes, 1);
});

test('Failed saves can retry, and an invalid save is backed up before replacement', () => {
  const store = storage(), key = tab(store).run('saveKey');
  store.setItem(key, 'broken');
  const a = tab(store);
  assert.equal(a.run('render()'), 'Unsaved · Recovery');
  assert.equal(store.getItem(key), 'broken');
  a.run('archiveSave();freshLocal()');
  const write = store.setItem;
  store.setItem = () => { throw Error('Full'); };
  assert.equal(a.run('render()'), 'Session only');
  store.setItem = write;
  assert.equal(a.run('render()'), 'Saved locally');
  assert.equal(store.writes, 3);
  assert.equal(JSON.parse(store.getItem(key)).phase, 'spread');
});
