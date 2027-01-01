'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { Script } = require('node:vm');

const scripts = ['cards', 'engine', 'controls', 'table'].map(name =>
  readFileSync(join(__dirname, '../public', name + '.js'), 'utf8')).join('\n');

// Exercise the actual die markup and menu. The canvas only draws the star field.
function check(run) {
  const modal = {
    classList: { remove() {} },
    querySelector(selector) {
      assert.equal(selector, 'button.choice:enabled');
      return this.innerHTML.includes('class="actionButton choice"') ? {} : null;
    },
    style: {},
    focus() { this.headingFocused = true; },
    showModal() { this.open = true; },
    insertAdjacentHTML(_, html) { this.innerHTML += html; },
  };
  new Script(scripts + `
    function position(tile, hand, revealed, faces) {
      fresh(['Jade', 'Pearl', 'Iris', 'Ember']);
      const x = tile === null ? 0 : tile < 8 ? -1 : 1;
      s.map[x] = tile;
      s.slot = {};
      arrive(me(), x);
      me().h = hand;
      s.revealed = revealed;
      begin();
      roll(faces);
    }
    (${run})();
  `).runInNewContext({
    assert, innerWidth: 1280, innerHeight: 720, online: null, lesson: null,
    mayPlay: () => true,
    window: { addEventListener() {}, CelestialWorld: { isSkyward: () => true } },
    document: {
      getElementById: () => modal,
      querySelector: () => ({ getContext: () => ({ fillRect() {} }) }),
    },
  });
}

test('Twilight Terrace explains Providence on Light 1 alongside a playable Weaver', () =>
  check(() => {
    position(Path.SunlessCourt, [Guide.Weaver], [Sky.Providence], [1, 5]);
    const before = JSON.stringify(s);
    assert.match(cube(0), /aria-label="Change Light die, showing 1"/);
    assert.doesNotMatch(cube(0), /blockedOnly/);
    dieMenu(0);
    assert.equal(m.headingFocused, true);
    assert.match(m.innerHTML, /The Weaver · Reroll Light/);
    assert.match(m.innerHTML, /blockedEffect" disabled>Providence<span>Twilight Terrace blocks Providence/);
    assert.equal(dlgActions.length, 2);
    assert.equal(JSON.stringify(s), before);
    const fromLight = m.innerHTML;
    dieMenu(1);
    assert.equal(m.innerHTML, fromLight);
    assert.doesNotMatch(m.innerHTML.split('</section>')[0], /Providence/);
    keep([2, 5]);
    dieMenu(0);
    assert.match(m.innerHTML, /Twilight Terrace blocks Providence/);
  }));

test('Either die offers the same two groups and dispatches to the chosen face', () =>
  check(() => {
    position(Path.EchoCave, [Guide.Weaver], [Sky.Providence], [1, 5]);
    dieMenu(1);
    const html = m.innerHTML;
    const [dark, light] = html.split('</section>');
    assert.match(dark, /Dark die · 5/);
    assert.match(dark, /Echoing Depths · Reroll Dark/);
    assert.doesNotMatch(dark, /Reroll Light/);
    assert.match(light, /Light die · 1/);
    assert.match(light, /Providence · Reroll Light/);
    assert.doesNotMatch(light, /Reroll Dark/);
    const calls = [];
    play = (...args) => calls.push(args);
    dlgActions.forEach(fn => fn());
    assert.deepEqual(calls, [
      ['change', Guide.Weaver, 1], ['change', 'Echoing Depths', 1],
      ['change', Guide.Weaver, 0], ['change', 'Providence', 0],
    ]);
    dieMenu(0);
    assert.equal(m.innerHTML, html);
    assert.equal(dlgActions.length, 4);
  }));

test('Either tutorial die opens the same Dark and Light panels for the Seer', () =>
  check(() => {
    position(null, [Guide.Seer], [Sky.Communion], [2, 5]);
    lesson = {};
    for (const index of [0, 1]) {
      dieMenu(index);
      assert.match(m.innerHTML, /diePanels.*Dark die · 5.*The Seer · Reroll both.*Light die · 2.*The Seer · Reroll both/);
      assert.equal(dlgActions.length, 2);
    }
  }));

test('Shared powers repeat, Duality leaves targets alone, and single choices stay compact', () =>
  check(() => {
    position(null, [Guide.Seer], [], [2, 5]);
    dieMenu(0);
    assert.equal(m.innerHTML.split('The Seer · Reroll both').length, 3);
    position(null, [Guide.Weaver], [Sky.Duality], [1, 5]);
    dieMenu(1);
    assert.match(m.innerHTML, /diePanels.*The Weaver · Reroll Dark.*The Weaver · Reroll Light/);
    assert.doesNotMatch(m.innerHTML, /pairedFaces|Reroll both/);
    assert.equal(dlgActions.length, 2);
    position(null, [Guide.Alchemist], [], [2, 5]);
    dieMenu(1);
    assert.match(m.innerHTML, />Dark die · 5<.*The Alchemist · Flip Dark/);
    assert.doesNotMatch(m.innerHTML, /diePanels|pairedFaces/);
  }));

test('Locked effects can be inspected without creating a legal action or revealing face-down stars', () =>
  check(() => {
    position(Path.SunlessCourt, [], [Sky.Providence], [1, 5]);
    assert.match(cube(0), /Inspect blocked effects for Light die, showing 1/);
    assert.match(cube(0), /blockedOnly/);
    assert.doesNotMatch(cube(1), /dieMenu/);
    dieMenu(0);
    assert.match(m.innerHTML, /Twilight Terrace blocks Providence/);
    assert.equal(dlgActions.length, 0);
    assert.equal(diceActions().length, 0);
    s.revealed = [];
    assert.doesNotMatch(cube(0), /Providence|dieMenu/);
  }));

test('Matching faces lock Guide and path powers together, including under Duality', () =>
  check(() => {
    position(Path.ShrineOfVows, [Guide.Weaver], [Sky.Providence], [1, 4]);
    dieMenu(0);
    assert.match(m.innerHTML, /The Oathstone prevents/);
    assert.equal(dlgActions.length, 0);
    position(Path.TempleOfSilence, [Guide.Seer], [Sky.Transcendence], [2, 4]);
    s.slot[here()] = Guide.Alchemist;
    dieMenu(1);
    assert.match(m.innerHTML, /The Alchemist/);
    assert.match(m.innerHTML, /The Seer/);
    assert.match(m.innerHTML, /Abandoned Monastery blocks/);
    assert.doesNotMatch(cube(0), /Alchemist/);
    position(null, [Guide.Alchemist], [], [4, 4]);
    assert.match(cube(1), /Matching faces.*Guides and Paths cannot change this roll/);
    s.revealed = [Sky.Duality];
    dieMenu(1);
    assert.match(m.innerHTML, /Matching faces.*Guides and Paths cannot change this roll/);
    assert.equal(dlgActions.length, 0);
    position(Path.EchoCave, [Guide.Seer, Guide.Weaver], [Sky.Providence], [3, 3]);
    dieMenu(1);
    assert.equal(dlgActions.length, 0);
    assert.equal(m.innerHTML.split('blockedEffect').length, 2);
    dieMenu(0);
    assert.equal(dlgActions.length, 1);
    assert.match(m.innerHTML, /Quiet Providence · Reroll Light/);
    assert.doesNotMatch(m.innerHTML, /blockedEffect/);
    position(null, [Guide.Alchemist], [], [2, 4]);
    change(Guide.Alchemist, 1);
    dieMenu(1);
    assert.match(m.innerHTML, /already used/);
    assert.equal(dlgActions.length, 0);
  }));

test('The Dark die explains a suppressed Echoing Depths only on its own Path', () =>
  check(() => {
    position(Path.EchoCave, [], [Sky.Eclipse], [1, 4]);
    assert.match(cube(1), /Echoing Depths · Eclipse suppresses/);
    assert.doesNotMatch(cube(0), /Echoing Depths/);
    me().h = [Guide.Fool];
    assert.match(cube(1), /Fool silences this Path/);
    position(null, [], [Sky.Eclipse], [1, 4]);
    s.map[-1] = Path.EchoCave;
    assert.doesNotMatch(cube(1), /Echoing Depths/);
  }));

test('Table, lessons, spectators and resolved rolls keep their existing dice behavior', () =>
  check(() => {
    position(Path.SunlessCourt, [], [Sky.Providence], [1, 5]);
    window.CelestialWorld.isSkyward = () => false;
    assert.doesNotMatch(cube(0), /dieMenu/);
    me().h = [Guide.Weaver];
    dieMenu(0);
    assert.match(m.innerHTML, /The Weaver · Reroll Light/);
    assert.doesNotMatch(m.innerHTML, /Providence/);
    window.CelestialWorld.isSkyward = () => true;
    lesson = {};
    assert.doesNotMatch(cube(0), /Providence/);
    lesson = null;
    mayPlay = () => false;
    assert.doesNotMatch(cube(0), /dieMenu/);
    mayPlay = () => true;
    for (const phase of ['offer', 'discover', 'catch', 'done', 'end']) {
      s.phase = phase;
      assert.doesNotMatch(cube(0), /dieMenu/);
    }
  }));

test('A blocked off-turn intervention explains the helper’s Monastery until the Fool can help', () =>
  check(() => {
    position(null, [Guide.Seer], [], [4, 2]);
    s.map[1] = Path.TempleOfSilence;
    s.slot[1] = Guide.Fool;
    arrive(s.p[1], 1);
    s.p[1].h = [Guide.Guardian, Guide.Martyr];
    for (const ability of s.p[1].h)
      assert.match(guideReason(ability, 1), /Abandoned Monastery/);
    s.revealed.push(Sky.Transcendence);
    for (const ability of s.p[1].h)
      assert.doesNotMatch(guideReason(ability, 1), /Abandoned Monastery/);
  }));
