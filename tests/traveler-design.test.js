'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const CelestialDesign=require('../public/traveler-design');
const {validate}=CelestialDesign;

const sample={
  version:1,name:'Aster',hairStyle:'long',
  cloak:['#141D4F','#243B79','#2A71A3','#50C4C8','#B6FFF1'],
  scarf:['#681F4F','#B93465','#FF6B67','#FFC27C'],
  hair:['#312249','#5E4A85','#9379C8','#D8C4FF','#FFF5FF'],
  skin:['#803B40','#BB5D4B','#ED975E','#FFD79B'],
  accessory:{anchor:'temple',colors:['#3B2349','#B85D3C','#FFB83C','#FFF7AE'],
    rows:['....1....','...141...','...131...','.1133311.','143343341','.1123211.','...131...','...121...','....1....']}
};
const design=changes=>validate(JSON.stringify({...sample,...changes}));

test('Traveler files normalize names and colors and enforce the UTF-8 byte limit',()=>{
  const lower=colors=>colors.map(c=>c.toLowerCase());
  assert.deepEqual(design({name:'Aster ',cloak:lower(sample.cloak),
    accessory:{...sample.accessory,colors:lower(sample.accessory.colors)}}),sample);
  assert.equal(design({accessory:null}).accessory,null);
  const name='É'.repeat(8),json=JSON.stringify({...sample,name});
  const boundary=json.padEnd(json.length+4096-Buffer.byteLength(json));
  assert.equal(validate(boundary).name,name);
  assert.throws(()=>validate(boundary+' '));
});

test('New names have one to eight characters after trimming and normalization',()=>{
  assert.equal(design({name:'  Étoile  '}).name,'Étoile');
  assert.equal(design({name:'7'}).name,'7');
  assert.equal(design({name:'E\u0301'.repeat(8)}).name,'É'.repeat(8));
  assert.equal(design({name:'𐐀'.repeat(8)}).name,'𐐀'.repeat(8));
  for(const name of ['','   ','Astronaut','𐐀'.repeat(9),42])assert.throws(()=>design({name}),/1 to 8/);
  for(const name of ['Astronaut','E\u0301'.repeat(12)]){
    const json=JSON.stringify({...sample,name});
    assert.equal(validate(json,{stored:true}).name,name);
    assert.throws(()=>validate(json),/1 to 8/);
  }
  for(const name of ['a'.repeat(25),'<invalid>']){
    assert.throws(()=>validate(JSON.stringify({...sample,name}),{stored:true}));
  }
});

test('Traveler files reject unknown fields, invalid palettes and malformed accessories',()=>{
  assert.throws(()=>validate('not JSON'));
  for(const bad of [{version:2},{url:'art.png'},{name:'<b>'},{name:'a'.repeat(25)},{hairStyle:'other'},
    {skin:['#FFCCAA']},{hair:[...sample.hair,'#FF0000']},{scarf:[...sample.scarf.slice(1),'red']},
    {accessory:undefined}])assert.throws(()=>design(bad));
  const {rows}=sample.accessory;
  for(const bad of [{anchor:'constructor'},{svg:'art'},{colors:[]},{rows:rows.slice(1)},
    {rows:['...1...',...rows.slice(1)]},{rows:['....5....',...rows.slice(1)]}]){
    assert.throws(()=>design({accessory:{...sample.accessory,...bad}}));
  }
});

// Capture the sprite's pixel runs before the camera scales or rotates them.
function renderer(){
  const source=readFileSync(require.resolve('../public/travelers.js'),'utf8');
  const draw=vm.runInNewContext('globalThis.window=globalThis;\n'+source+'\ndrawTraveler',
    {CelestialDesign,CelestialProfile:{data:{idle:6}}});
  return (style,{walk=0,pose=null,kind}={})=>{
    const pixels=[];
    const ctx={save(){},restore(){},translate(){},scale(){},rotate(){},globalAlpha:1,
      createRadialGradient(){return {addColorStop(){}}},fillRect(x,y,w){
        if(typeof this.fillStyle!=='string')return;
        for(let i=0;i<w;i++)pixels[(y+48)*48+x+24+i]=this.fillStyle.toUpperCase();
      }};
    draw(ctx,24,48,48,1,walk,1,style,pose,false,kind?{kind,u:.45}:null);
    return pixels;
  };
}

test('All four original traveler silhouettes and palettes survive custom rendering',()=>{
  const render=renderer();
  const originals=[0,1,2,3].map(i=>render(i));
  assert.deepEqual(originals.map(p=>[p.filter(Boolean).length,p[35*48+15],p[7*48+22]]),[
    [1125,'#CA253B','#3B1F34'],[1155,'#0A827B','#25304A'],
    [1122,'#8449C0','#9C5F79'],[1157,'#BDABA4','#912E34']]);
  for(const hairStyle of ['windswept','bun','long','tousled']){
    const pixels=render(design({hairStyle}));
    assert.ok(pixels.includes(sample.cloak[2]));
    assert.ok(pixels.includes(sample.accessory.colors[3]));
  }
  assert.deepEqual([0,1,2,3].map(i=>render(i)),originals);
});

test('All eight hairstyles have distinct silhouettes and support ornaments and motion',()=>{
  const render=renderer();
  assert.deepEqual(CelestialDesign.hairstyles,['windswept','bun','long','tousled','curls','ponytail','bob','braids']);
  const outlines=new Set();
  for(const hairStyle of CelestialDesign.hairstyles){
    const bare=design({hairStyle,accessory:null});
    // Ignore the windblown scarf and all non-hair colors when comparing shapes.
    const pixels=render(bare,{walk:.5});
    outlines.add(Array.from(pixels,color=>sample.hair.includes(color)?'#':'.').join(''));
    for(const anchor of Object.keys(CelestialDesign.anchors)){
      const styled=design({hairStyle,accessory:{...sample.accessory,anchor}});
      for(const pose of [{},{walk:.5},{kind:'cheer'}]){
        const pixels=render(styled,pose);
        assert.ok(pixels.includes(sample.accessory.colors[3]),hairStyle+' '+anchor);
        assert.ok(pixels.includes(sample.hair[1]));
      }
    }
  }
  assert.equal(outlines.size,8);
});

test('Custom colors and ornaments stay separate in the movement and reaction caches',()=>{
  const render=renderer(),one=design(),two=design({cloak:Array(5).fill('#012345'),accessory:null});
  const falls=[true,false].map(backward=>({pose:{brace:1,backward,hard:backward,angle:backward?-1:.8,compression:.6}}));
  const reactions=['thanks','cheer','ohno','phew','help','withyou'].map(kind=>({kind}));
  const idle=render(one);
  for(const pose of [{},{walk:.5},...falls,...reactions]){
    const first=render(one,pose),second=render(two,pose);
    if(pose.walk||pose.pose||pose.kind)assert.notDeepEqual(first,idle);
    assert.ok(first.includes(sample.accessory.colors[3]));
    assert.ok(!first.includes('#012345'));
    assert.ok(second.includes('#012345'));
    assert.ok(!second.includes(sample.accessory.colors[3]));
    assert.deepEqual(render(one,pose),first);
  }
});
