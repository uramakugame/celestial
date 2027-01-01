const { test } = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createMatch } = require('../match');

function client() {
  const source = ['cards','engine','actions','cues','moments','practice']
    .map(file => readFileSync(join(__dirname, '../public', file + '.js'), 'utf8')).join('\n');
  return vm.runInNewContext(source + `
    ({
      Guide, Sky, Path, select: CelestialMoments.select, lines: CelestialMoments.lines,
      stage(id, override = {}) {
        const row=momentScenes().find(scene=>scene.views.some(v=>v[0]===id));
        stageMoment({...row.setup, ...override}, ['Jade','Pearl','Iris','Ember']);
        return structuredClone(s);
      }
    })
  `, {structuredClone});
}

// Use the room's masked snapshots and its real decision owner. The preview
// may stage the position, but cannot substitute an invented outcome.
function room(c, id, overrides) {
  const match = createMatch(null, c.stage(id, overrides));
  return (seat, name, ...args) => {
    const before = match.view();
    match.act([seat], {name, args});
    const after = match.view();
    const moments = [0,1,2,3].map(n=>c.select(before.game, after.game, i=>n===i));
    const seats = moments.map(m=>m.id || null), guideCatches = moments.map(m=>!!m.guideCatch);
    const solo = c.select(before.game, after.game).id || null;
    const sparrows = moments.map(m=>!!m.sparrow), catchers = moments.map(m=>m.catcher ?? null);
    return {seats, guideCatches, sparrows, catchers, solo, decision:after.decision, game:after.game};
  };
}
test('Confirmed handoffs tell each owner their side and leave witnesses in silence', () => {
  const c = client();
  for (const remote of [false,true]) {
    const act = room(c, 'attunedLostGive', {other:remote?-2:0,
      hand:[c.Guide.Shepherd,c.Guide.Seer]});
    const silent = [null,null,null,null];
    assert.deepEqual(act(0,'give',1,c.Guide.Seer,remote).seats,silent);
    assert.deepEqual(act(1,'respond',false).seats,silent);
    assert.deepEqual(act(0,'give',1,c.Guide.Seer,remote).seats,silent);
    const yes = act(1,'respond',true);
    assert.deepEqual(yes.seats,['attunedLostGive','attunedLostGet',null,null]);
    assert.equal(yes.solo,'attunedLostGive');
  }
  const lines = new Set();
  for (const key of ['attunedLost','attunedGuided','guidedLost','guidedGuided']) {
    const act = room(c,key+'Answer');
    assert.equal(act(0,'requestGuide',1).solo,null);
    assert.deepEqual(act(1,'respond',false).seats,[null,null,null,null]);
    assert.equal(act(0,'requestGuide',1).solo,null);
    const answer = act(1,'respond',true,c.Guide.Seer);
    assert.deepEqual(answer.seats,[key+'Get',key+'Answer',null,null]);
    assert.equal(answer.solo,key+'Get');
    lines.add(c.lines[key+'Answer'][1]);
  }
  assert.equal(lines.size,4);
});
test('Guardian, Martyr and a catching traveler have distinct giver and receiver perspectives', () => {
  const c = client();
  const guard = room(c,'guardianGet');
  assert.deepEqual(guard(1,'catchFall').seats,['guardianGet','guardianGive',null,null]);
  const refuse = room(c,'guardianGet');
  assert.equal(refuse(1,'fall').solo,'empty');
  const martyr = room(c,'martyrGet');
  assert.equal(martyr(0,'offer',1,c.Guide.Martyr).solo,null);
  // Bystanders get the ordinary discovery, never a personal sacrifice.
  const discovery = 'path'+c.Path.ShrineOfVows;
  assert.deepEqual(martyr(1,'respond',true).seats,['martyrGet','martyrGive',discovery,discovery]);
  const rescue = room(c,'catchGet');
  assert.deepEqual(rescue(0,'move',-1).seats,['catchGet','catchGive',null,null]);
});
test('Discovery respects the shared score and traveler history without repeating on an ordinary revisit', () => {
  const c = client();
  const first = room(c,'midDark',{discovery:true});
  assert.deepEqual(first(0,'move',-3).seats,Array(4).fill('midDark'));
  const already = room(c,'midDark',{other:-4,discovery:true,destination:c.Path.Rampart});
  assert.deepEqual(already(0,'move',-3).seats,Array(4).fill('path'+c.Path.Rampart));
  const silent = room(c,'midDark',{other:-4});
  assert.equal(silent(0,'move',-3).solo,null);
  const watched = room(c,'stargaze3',{memory:{stargaze:3}});
  assert.equal(watched(0,'stay').solo,null);
  const once = room(c,'four',{story:{four:true}});
  assert.notEqual(once(0,'move',-5).solo,'four');
});
test('Each traveler remembers their own Precipice visits and departures, including Harmony escapes', () => {
  const c = client();
  for (const visits of [1,2,3,4,9]) {
    const n = Math.min(4,visits);
    const entry = room(c,'precipice',{memory:{precipice:visits-1}});
    const arrived = entry(0,'move',-5);
    assert.equal(arrived.game.p[0].memory.precipice,visits);
    assert.equal(arrived.solo,n===1?'precipice':'precipice'+n);
    for (const roll of [{}, {sky:c.Sky.Harmony,hand:[c.Guide.Seer,c.Guide.Weaver],dice:[4,5]}]) {
      const leave = room(c,'escape1',{memory:{precipice:visits}, ...roll});
      const result = leave(0,'resolveTest');
      assert.equal(result.game.p[0].x,-4);
      assert.equal(result.solo,'escape'+n);
      assert.deepEqual(result.seats,['escape'+n,null,null,null]);
    }
  }
  const pair = room(c,'escapePair')(0,'resolveTest');
  assert.equal(pair.solo,'escapePair');
  assert.equal(room(c,'descend')(0,'resolveTest').solo,'descend');
  assert.equal(room(c,'descend',{dice:[5,2]})(0,'resolveTest').solo,null);
  assert.equal(room(c,'escape1',{dice:[2,5]})(0,'resolveTest').solo,null);
});
test('A direct Beacon rescue speaks to the escaping traveler and the watcher separately', () => {
  const c = client();
  const rescue = room(c,'beaconEscape')(0,'move',-1);
  assert.equal(rescue.solo,'beaconEscape');
  assert.deepEqual(rescue.seats,['beaconEscape','beaconReturn',null,null]);
  const ordinary = room(c,'followBeacon')(0,'move',-1);
  assert.deepEqual(ordinary.seats,['followBeacon','beaconArrival',null,null]);
  const nearby = room(c,'beaconEscape',{to:-4,other:-4})(0,'resolveTest');
  assert.deepEqual(nearby.seats,['escape1',null,null,null]);
  const walk = room(c,'beaconEscape')(0,'resolveTest');
  assert.deepEqual(walk.seats,['escape1',null,null,null]);
  const newPath = room(c,'escape1',{discovery:true,destination:c.Path.Rampart})(0,'resolveTest');
  const path = 'path'+c.Path.Rampart;
  assert.deepEqual(newPath.seats,['escape1',path,path,path]);
});
test('First Dark landings share the discovery line instead of describing the fall', () => {
  const c=client(), destination=c.Path.SunrisePass;
  for (const [id, to] of [['fall',-1],['hardFall',-2],['undertow',-2]]) {
    const arrive=room(c,id,{other:0,destination,discovery:true});
    const {seats,guideCatches,solo,game}=arrive(0,'move',to);
    assert.deepEqual(seats,Array(4).fill('path'+destination),id);
    assert.deepEqual(guideCatches,Array(4).fill(true),id);
    assert.equal(c.lines[solo][1],'You see the first light of dawn.');
    assert.equal(game.known[to],true);
    const repeat=room(c,id,{other:0,destination})(0,'move',to);
    assert.equal(repeat.solo,id);
    assert.deepEqual(repeat.guideCatches,Array(4).fill(true),id);
  }
});
test('Only a Guide already watching the required Dark landing catches the traveler', () => {
  const c=client();
  // A companion helps before the jewel even on the extra step.
  const shared=room(c,'fall',{other:-1})(0,'move',-1);
  assert.deepEqual(shared.seats,['catchGet','catchGive',null,null]);
  assert.deepEqual(shared.catchers,Array(4).fill(1));
  assert.deepEqual(shared.guideCatches,Array(4).fill(false));
  assert.equal(shared.game.phase,'discover');
  assert.equal(shared.game.story.catches,0);
  const extraCompany=room(c,'company')(0,'move',-2);
  assert.deepEqual(extraCompany.seats,['catchGet','catchGive','company','company']);
  assert.deepEqual(extraCompany.catchers,Array(4).fill(1));
  assert.deepEqual(extraCompany.guideCatches,Array(4).fill(false));
  assert.equal(extraCompany.solo,'catchGet');
  assert.equal(extraCompany.game.caughtBy,null);
  assert.equal(extraCompany.game.story.catches,0);
  assert.equal(extraCompany.game.stats.falls,1);
  const extra=room(c,'empty')(0,'move',-2);
  assert.equal(extra.solo,'empty');
  assert.ok(extra.game.slot[-2]!=null, 'the extra step ends at a Guide but is not a catch');
  for (const result of [
    extra, room(c,'guardianGet')(1,'catchFall'), room(c,'catchGet')(0,'move',-1),
    room(c,'sparrow')(0,'move',-1), room(c,'together')(0,'move',-1),
    room(c,'precipice')(0,'move',-5),
  ]) assert.deepEqual(result.guideCatches,Array(4).fill(false),result.solo);
});
test('Every fall onto the nest startles the bird independently of the catch and the caption', () => {
  const c=client(), destination=c.Path.Ledge;
  const arrive=(to,setup={})=>room(c,'fall',{destination,other:0,to,...setup})(0,'move',to);
  const all=value=>Array(4).fill(value);
  for (const guided of [false,true]) for (const companion of [false,true]) {
    const result=arrive(-1,{empty:guided?undefined:-1,other:companion?-1:0});
    assert.deepEqual(result.sparrows,all(true));
    assert.deepEqual(result.catchers,all(companion?1:null));
    assert.deepEqual(result.guideCatches,all(guided && !companion));
    assert.deepEqual(result.seats,companion?['catchGet','catchGive',null,null]:['sparrow',null,null,null]);
    assert.equal(result.game.phase,guided?'discover':'done');
    assert.equal(result.game.p[0].x,-1);
  }
  const first=arrive(-1,{discovery:true});
  assert.deepEqual(first.seats,all('path'+destination));
  assert.deepEqual(first.sparrows,all(true));
  assert.deepEqual(first.guideCatches,all(true));
  const mid=arrive(-3,{from:-2,discovery:true});
  assert.deepEqual(mid.seats,all('midDark'));
  assert.deepEqual(mid.sparrows,all(true));
  const hard=arrive(-2,{dice:[2,6],other:-2});
  assert.deepEqual(hard.sparrows,all(true));
  assert.deepEqual(hard.catchers,all(1));
  assert.deepEqual(hard.guideCatches,all(false));
  const guard=room(c,'guardianGet',{destination,sky:c.Sky.Eclipse});
  const saved=guard(1,'catchFall');
  assert.deepEqual(saved.seats,['guardianGet','guardianGive',null,null]);
  assert.deepEqual(saved.sparrows,all(true));
  assert.deepEqual(saved.guideCatches,all(false));
  for(const setup of [{}, {sky:c.Sky.Eclipse}, {hand:[c.Guide.Fool]}]) {
    const extra=arrive(-2,{empty:[-1,-2],guided:[1],...setup});
    assert.deepEqual(extra.sparrows,all(true));
    assert.deepEqual(extra.catchers,all(null));
    assert.deepEqual(extra.guideCatches,all(false));
    assert.equal(extra.solo,'empty');
    assert.equal(extra.game.stats.falls,1);
  }
  const walk=arrive(-1,{dice:[5,2]});
  assert.deepEqual(walk.sparrows,all(false));
  const passing=arrive(-2,{dice:[2,6],pathAt:-1});
  assert.deepEqual(passing.sparrows,all(false));
  assert.deepEqual(passing.guideCatches,all(true));
});
test('Harmony speaks for a committed step in either direction or a stay, never a tentative result', () => {
  const c=client();
  for(const action of [['move',-1],['move',1],['stay']]){
    const act=room(c,'harmony',{guided:[1]});
    const {solo,seats}=act(0,...action);
    assert.equal(solo,'harmony');
    assert.deepEqual(seats,['harmony',null,null,null]);
  }
  const rolled=c.stage('harmony');
  assert.ok(!c.select({...rolled,dice:null,phase:'before'},rolled).id);
  assert.equal(room(c,'harmony',{dice:[5,2]})(0,'move',-1).solo,null);
  assert.equal(room(c,'harmony',{from:1,path:c.Path.FaultLine})(0,'move',0).solo,'crossing');
  assert.equal(room(c,'harmony',{from:-1,path:c.Path.MercysWell})(0,'move',0).solo,'mercy');
  const unseen=room(c,'harmony',{to:-1,discovery:true,destination:c.Path.Ledge});
  assert.deepEqual(unseen(0,'move',-1).seats,Array(4).fill('path'+c.Path.Ledge));
});
test('Harmony stays use the active watch path’s own sequence, but steps still use Harmony', () => {
  const c = client();
  for (const [from, path, key, lines] of [
    [1, c.Path.Observatory, 'stargaze', ['stargaze','stargaze2','stargaze3',null]],
    [-1, c.Path.BeaconHill, 'beacon', ['beacon','beacon2']],
  ]) {
    for (const [count, id] of lines.entries()) {
      const {solo, seats, game} = room(c, 'harmony', {from, path, memory:{[key]:count}})(0,'stay');
      assert.equal(solo, id);
      assert.deepEqual(seats, [id,null,null,null]);
      assert.equal(game.p[0].memory[key], Math.min(count + 1, 3));
    }
    assert.equal(room(c, 'harmony', {from, path})(0,'move',0).solo, 'harmony');
  }
  const beacon = {from:-1, path:c.Path.BeaconHill, other:0};
  assert.equal(room(c,'harmony',beacon)(0,'stay').solo, 'beaconAlone');
  const dormant = c.stage('harmony', beacon);
  dormant.revealed.push(c.Sky.Eclipse);
  const match = createMatch(null, dormant);
  const before = match.view().game;
  match.act([0], {name:'stay', args:[]});
  const after = match.view().game;
  assert.ok(!after.keptWatch);
  assert.equal(c.select(before,after).id, 'harmony');
});
test('The Fool only calls out an actual prevention', () => {
  const c=client();
  const fall=room(c,'fool',{sky:c.Sky.Eclipse});
  assert.equal(fall(0,'move',-1).solo,'fall');
  const s=c.stage('fool',{sky:c.Sky.Oppression,dice:null});
  const after={...s,dice:[6,3],phase:'after'};
  assert.ok(!c.select(s,after).id, 'a protected opening six never narrates Oppression');
  assert.ok(!c.select(s,{...after,dice:[5,3]}).id);
  assert.ok(!c.select(after,after).id);
});

test('A Dark-to-Dark Guide catch has a ripple for everyone and no caption of its own', () => {
  const c=client();
  assert.equal(c.lines.guideCatch,undefined);
  const {game,solo,seats,guideCatches}=room(c,'fall',{from:-1,other:0})(0,'move',-2);
  assert.equal(game.slot[-2],c.Guide.Weaver);
  assert.equal(solo,'fall');
  assert.deepEqual(seats,['fall',null,null,null]);
  assert.deepEqual(guideCatches,Array(4).fill(true));
});
test('Overlapping fall moments choose a single line before any caption is scheduled', () => {
  const c=client();
  const play=(to,setup)=>room(c,'hardFall',{other:-4,to,...setup})(0,'move',to);
  const tide={sky:c.Sky.Undertow};
  const cliff={...tide,from:1,path:c.Path.GlassRidge};
  const first={...cliff,discovery:true}; // Dark III is Dawn’s Passage in this layout.
  assert.equal(play(-2,{}).solo,'hardFall');
  assert.equal(play(-3,{empty:-2}).solo,'empty');
  assert.equal(play(-4,{...tide,empty:-3,other:-5}).solo,'undertow');
  const assisted=play(-4,{...tide,empty:-3});
  assert.deepEqual(assisted.catchers,Array(4).fill(1));
  assert.deepEqual(assisted.seats,['catchGet','catchGive',null,null]);
  assert.equal(assisted.game.stats.falls,1);
  assert.equal(assisted.game.caughtBy,null);
  const brink=play(-5,{from:-3,other:-5});
  assert.deepEqual(brink.catchers,Array(4).fill(1));
  assert.equal(brink.solo,'precipice');
  assert.equal(play(-3,cliff).solo,'cloud');
  assert.equal(play(-3,first).solo,'path'+c.Path.SunrisePass);
  assert.equal(play(-3,{...first,other:0}).solo,'midDark');
  assert.equal(play(-3,{...tide,other:0,empty:-3,destination:c.Path.Ledge}).solo,'midDark');
  assert.equal(play(-3,{...tide,empty:-3,destination:c.Path.Ledge}).solo,'sparrow');
  assert.equal(play(-5,{from:-3}).solo,'precipice');
  const guard=room(c,'hardFall',{other:1,otherHand:[c.Guide.Guardian],empty:-2});
  assert.equal(guard(0,'move',-3).solo,null);
  assert.deepEqual(guard(1,'catchFall').seats,['guardianGet','guardianGive',null,null]);
  assert.deepEqual(play(-2,{other:-2,empty:-2}).seats,['catchGet','catchGive',null,null]);
});
test('A Fool at Narrow Crossing only speaks on staying, a Fool on Cloud’s Edge only on commitment', () => {
  const c=client();
  const stay=room(c,'fool',{from:1,path:c.Path.FaultLine,hand:[c.Guide.Fool,c.Guide.Seer],dice:[4,5],sky:-1});
  assert.equal(stay(0,'settleTie').solo,'fool');
  const safe=room(c,'fool',{from:1,path:c.Path.GlassRidge,hand:[c.Guide.Fool,c.Guide.Seer],dice:[4,5],sky:-1});
  assert.equal(safe(0,'settleTie').solo,'balance');
  const fall=room(c,'fool',{from:2,path:c.Path.GlassRidge,guided:[1],sky:-1});
  assert.equal(fall(0,'move',1).solo,'fool');
});
test('Only travelers farther into Darkness count for a watch, even after the first watch',()=>{
  const c=client();
  for(const other of [-2,-1,0]){
    const act=room(c,'beacon2',{other});
    assert.equal(act(0,'stay').solo,other < -1?'beacon2':'beaconAlone2');
  }
});
