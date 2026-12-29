'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {readFileSync}=require('node:fs');
const vm=require('node:vm');
const {validate,hairstyles}=require('../public/traveler-design');
const window={};
vm.runInNewContext(readFileSync(require.resolve('../public/traveler-options'),'utf8'),{window});
const {palettes,ornaments,tint}=window.TravelerOptions;
const counts={skin:4,hair:5,cloak:5,scarf:4,accent:4};

function checkRamp(key,colors){
  assert.equal(colors.length,counts[key]);
  let previous=-Infinity;
  for(const c of colors){
    assert.match(c,/^#[\dA-F]{6}$/);
    const [r,g,b]=c.slice(1).match(/../g).map(h=>parseInt(h,16));
    const light=.299*r+.587*g+.114*b;
    assert.ok(light-previous>12, key+' needs distinct levels in '+colors.join(', '));
    previous=light;
  }
}

test('Every preset and ornament produces a valid room traveler',()=>{
  for(const [key,group] of Object.entries(palettes)){
    assert.equal(group.length,8);
    assert.equal(new Set(group.map(s=>s.name)).size,8);
    for(const {colors} of group)checkRamp(key,colors);
  }
  assert.equal(new Set(ornaments.map(o=>o.rows.join(''))).size,7);
  for(const {anchor,rows} of ornaments){
    for(const digit of '1234')assert.ok(rows.join('').includes(digit));
    for(const [i,hairStyle] of hairstyles.entries()){
      const {skin,hair,cloak,scarf,accent}=palettes;
      const design={version:1,name:'Aster',hairStyle,skin:skin[i].colors,hair:hair[i].colors,
        cloak:cloak[i].colors,scarf:scarf[i].colors,accessory:{rows,anchor,colors:accent[i].colors}};
      const encoded=JSON.stringify(design);
      assert.deepEqual(validate(encoded),JSON.parse(encoded));
    }
  }
});

test('Custom colors remain present even for black, white and saturated colors',()=>{
  for(const key of Object.keys(counts)){
    const choices=['#ff0000','#00ff00','#0000ff','#ffff00','#00ffff','#ff00ff','#EB9847','#a3c0ff'];
    for(let i=0;i<=255;i++)choices.push('#'+i.toString(16).padStart(2,'0').repeat(3));
    for(const hex of choices){
      const ramp=tint(key,hex);
      checkRamp(key,ramp);
      assert.ok(ramp.includes(hex.toUpperCase()));
    }
    assert.throws(()=>tint(key,'#aaa'));
  }
  assert.throws(()=>tint('unknown','#FFCC55'));
});
