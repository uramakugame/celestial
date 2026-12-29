// Only data crosses the boundary. Shared by the browser and the Node server.
(() => {
'use strict';
const hairstyles=['windswept','bun','long','tousled','curls','ponytail','bob','braids'];
const anchors={temple:[10,6],crown:[19,0],fringe:[26,6]};
function validate(input,{stored=false}={}){
  if(typeof input!=='string'||input.length>4096||new TextEncoder().encode(input).length>4096)throw Error('Keep the traveler JSON at 4 KB or less.');
  let p;
  try{p=JSON.parse(input)}catch{throw Error('Paste only the JSON object, from the first { to the last }.')}
  function exact(o,fields,where){
    if(!o||typeof o!=='object'||Array.isArray(o)||Object.keys(o).length!==fields.length||fields.some(f=>!Object.hasOwn(o,f)))throw Error('Check the fields in '+where+'. Expected '+fields.join(', ')+'.');
  }
  function palette(v,n,k){
    if(!Array.isArray(v)||v.length!==n||!v.every(c=>typeof c==='string'&&/^#[0-9a-fA-F]{6}$/.test(c)))throw Error('Use '+n+' hex colors for '+k+', such as #599CC9.');
  }
  exact(p,['version','name','hairStyle','cloak','scarf','hair','skin','accessory'],'the traveler');
  if(p.version!==1)throw Error('Set version to 1.');
  // Preserve the spelling and longer names of existing browser saves.
  const rawName=typeof p.name==='string'?p.name.trim():'';
  const name=stored?rawName:rawName.normalize('NFC');
  const limit=stored?24:8;
  if([...name].length>limit||!/^[\p{L}\p{N}][\p{L}\p{N}\p{M} '’-]*$/u.test(name))throw Error('Use 1 to '+limit+' characters for the traveler name. Start with a letter or number and use only letters, numbers, spaces, apostrophes or hyphens.');
  if(!hairstyles.includes(p.hairStyle))throw Error('Choose a hairStyle from '+hairstyles.join(', ')+'.');
  for(const [key,n] of Object.entries({cloak:5,scarf:4,hair:5,skin:4}))palette(p[key],n,key);
  if(p.accessory!==null){
    const a=p.accessory;
    exact(a,['anchor','colors','rows'],'the accessory');
    if(typeof a.anchor!=='string'||!Object.hasOwn(anchors,a.anchor))throw Error('Place the accessory on the temple, crown or fringe.');
    palette(a.colors,4,'the accessory');
    if(!Array.isArray(a.rows)||a.rows.length!==9||!a.rows.every(r=>typeof r==='string'&&/^[.1234]{9}$/.test(r)))throw Error('Draw the accessory in 9 rows of 9 characters using . and digits 1–4.');
  }
  const colors=a=>a.map(c=>c.toUpperCase());
  const a=p.accessory;
  return {version:1,name,hairStyle:p.hairStyle,cloak:colors(p.cloak),
    scarf:colors(p.scarf),hair:colors(p.hair),skin:colors(p.skin),
    accessory:a && {anchor:a.anchor,colors:colors(a.colors),rows:a.rows}};

}

const api={validate,hairstyles,anchors};
if(typeof module!=='undefined' && module.exports)module.exports=api;
else window.CelestialDesign=api;
})();
