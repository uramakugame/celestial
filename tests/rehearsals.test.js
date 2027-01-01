const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const vm = require('node:vm');

const game = ['cards','engine','storage','actions','cues','moments','practice']
  .map(file => readFileSync(join(__dirname, '../public', file + '.js'), 'utf8')).join('\n');

// The local gallery previews the actual game. If a card changes, a scene
// that no longer plays its advertised action should fail the same day.
test('Every Journey moment is reachable with its actual participant, cards and turn', () => {
  vm.runInNewContext(game + `
    const played = new Set(), names = ['Jade','Pearl','Iris','Ember'];
    for (const {title, views, setup} of momentScenes()) {
      const act = stageMoment(setup, names);
      const raw = JSON.stringify(s);
      const previous = decodeSave(raw);
      act();
      assert.notEqual(JSON.stringify(s), raw, title);
      decodeSave(JSON.stringify(s));
      assert.equal(here(), setup.to ?? setup.from ?? 0, title);
      assert.equal(new Set(Object.values(s.map)).size, 8, title);
      if (setup.discovery) {
        assert.ok(!previous.seen[here()] && s.seen[here()], title);
        assert.equal(s.map[here()], setup.destination, title);
      }
      for (const [id, seat] of views) {
        const selected = CelestialMoments.select(previous, s, i => i === seat);
        assert.equal(selected.id, id, title + ' · ' + names[seat]);
        assert.ok(CelestialMoments.lines[id]?.[1], id);
        played.add(id);
      }
      // Replay, including the other perspective, starts from identical cards.
      stageMoment(setup, names);
      assert.equal(JSON.stringify(s), raw, title);
    }
    assert.deepEqual([...played].sort(), Object.keys(CelestialMoments.lines).sort());
  `, {assert});
});

test('Stargazer’s Point keeps the Celestial reveal free of extra captions, even from Origin', () => {
  vm.runInNewContext(game + `
    for (const seats of [{from:1}, {from:0, other:1, party:-1}]) {
      stageMoment({...seats, path:Path.Observatory, pathAt:1, dice:[3,3]}, ['A','B','C','D']);
      commands.reveal(1);
      commands.reveal(2);
      assert.deepEqual(s.preview,[1,2]);
      const previous = JSON.parse(JSON.stringify(s));
      commands.reveal(1);
      assert.equal(s.sky, s.spread[1]);
      assert.equal(s.done, skyname(s.sky) + ' · ' + skies[s.sky][1]);
      assert.deepEqual(journeyCues(previous,s), ['awaken']);
      for (const viewer of [0,1]) assert.equal(CelestialMoments.select(previous,s,i=>i===viewer).id, undefined);
    }
  `, {assert});
});

test('Shepherd requests show each donor handoff and keep the original receiving cue', () => {
  vm.runInNewContext(game + `
    const scenes = momentScenes();
    const send = scenes.find(row=>row.title.startsWith('Shepherd · send'));
    assert.deepEqual(send.views.map(([,seat,role])=>[seat,role]),[[0,'Sending'],[1,'Receiving']]);
    for (const {id,giving,receiving} of guideHandoffs) {
      const {views,setup} = scenes.find(row=>row.views[0][0]===id+'Answer');
      assert.deepEqual(views,[[id+'Answer',1,'Donor'],[id+'Get',0,'Requester']]);
      const act = stageMoment(setup, ['A','B','C','D']);
      assert.deepEqual([s.p[1].h.length,s.p[0].h.length],[giving,receiving]);
      const previous = JSON.parse(JSON.stringify(s));
      act();
      assert.deepEqual(journeyCues(previous,s), ['shepherdReceive']);
    }
  `, {assert});
});

test('Showcase gifts and Shepherd requests keep their selected hands and all nine Guides', () => {
  vm.runInNewContext(game + `
    function localGame() { return true; }
    function changeState(act) { act(); }
    practice = {showcase:true};
    fresh(['Jade','Pearl','Iris','Ember']);
    for (const hands of guideHandoffs) {
      for (const request of [false,true]) {
        preset(request ? 40 : 62, hands);
        const before = decodeSave(JSON.stringify(s));
        const donor = request ? 1 : 0, recipient = 1-donor;
        assert.equal(s.p[donor].h.length, hands.giving);
        assert.equal(s.p[recipient].h.length, hands.receiving);
        assert.equal(new Set([...Object.values(s.slot),...s.p.flatMap(p=>p.h)]).size, 9);
        if (request) commands.requestGuide(1, Guide.Guardian);
        else commands.give(1, Guide.Seer);
        assert.equal(CelestialMoments.select(before,s,i=>i===donor).id, hands.id+(request?'Answer':'Give'));
        assert.equal(CelestialMoments.select(before,s,i=>i===recipient).id, hands.id+'Get');
      }
    }
  `, {assert});
});

test('Playback uses ordinary movement, gifts, rescues and score cues', () => {
  vm.runInNewContext(game + `
    const heard = new Set();
    for (const {title, views, setup} of momentScenes()) {
      const act = stageMoment(setup, ['A','B','C','D']);
      const previous = JSON.parse(JSON.stringify(s));
      act();
      const cues = journeyCues(previous, s);
      for (const cue of cues) heard.add(cue);
      const [id] = views[0];
      if (id === 'guardianGive') assert.deepEqual(cues, ['fall','guardian']);
      if (id === 'martyrGive') assert.deepEqual(cues, ['martyr']);
      if (id === 'wanderer') assert.deepEqual(cues, ['move','move']);
      if (id === 'midDark' || id === 'midLight') {
        assert.equal(scoreFor(previous), 'journey', title);
        assert.equal(scoreFor(s), id === 'midDark' ? 'dark' : 'light', title);
      }
    }
    for (const cue of ['fall','hardFall','give','leave','shepherdSend','place','architect','beacon'])
      assert.ok(heard.has(cue), cue);
  `, {assert});
});

test('Overlapping effects and quiet watches are real board situations', () => {
  vm.runInNewContext(game + `
    const states = new Set();
    for (const {title, views, setup} of momentScenes()) {
      const id = views[0][0];
      const act = stageMoment(setup, ['A','B','C','D']);
      if (id === 'cloud' && active(Sky.Undertow)) {
        const route = routes().find(r => r.x === setup.to);
        assert.deepEqual(route.effects, [pathName(Path.GlassRidge), skyname(Sky.Undertow)]);
        assert.equal(route.steps, 3);
        act();
        assert.equal(here(), -2);
        states.add('combined');
      } else if (['beacon','beacon2','beaconAlone','beaconAlone2'].includes(id)) {
        assert.equal(s.p.some(p => p.x < here()), !id.includes('Alone'), title);
        assert.equal(me().memory.beacon, id.endsWith('2') ? 1 : 0, title);
        states.add(id);
      }
    }
    assert.deepEqual(states, new Set(['combined', 'beacon', 'beacon2', 'beaconAlone', 'beaconAlone2']));
  `, {assert});
});

test('The two preview menus cover every situation and keep preview links distinct from invitations', () => {
  vm.runInNewContext(game + `
    assert.equal(practicePreview('#practice'), lab);
    assert.equal(practicePreview('#room'), undefined);
    const topics = practiceTopics(true);
    const all = topics.flatMap(([,items]) => items);
    assert.ok(topics.every(([name, items]) => name && items.length));
    assert.equal(new Set(all.map(([id])=>id)).size, all.length);
    assert.equal(new Set(all.map(([,name])=>name)).size, all.length);
    const calls = [];
    preset = i => calls.push(i);
    for (const hash of ['#give','#offer','#shepherd-ask','#beacon','#hard-fall','#balance']) {
      practicePreview(hash)();
    }
    assert.deepEqual(calls,[62,3,40,45,59,60]);
    const topicsByName = new Map();
    for (const {group, title} of momentScenes()) {
      if (!topicsByName.has(group)) topicsByName.set(group,new Set());
      assert.ok(!topicsByName.get(group).has(title), group + ': ' + title);
      topicsByName.get(group).add(title);
    }
    assert.equal(topicsByName.get('The Precipice').size, 9);
  `, {assert});
});

test('Moment playback leaves both local progress and a practice position untouched', () => {
  const writes = [];
  vm.runInNewContext(game + `
    const journeyPreview=false;
    practice={moments:true};
    for (const {setup} of momentScenes()) {
      stageMoment(setup, ['A','B','C','D'])();
      assert.equal(saveGame(),'Preview · not saved');
    }
  `, {assert,localStorage:{setItem:()=>writes.push('local')},sessionStorage:{setItem:()=>writes.push('practice')}});
  assert.deepEqual(writes, []);
});
