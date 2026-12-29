// The picker produces the same version 1 palettes and 9 × 9 stamps as imported travelers.
window.TravelerOptions=(()=>{
  'use strict';
  const swatch=(name,hex)=>({name,colors:hex.split(' ').map(c=>'#'+c)});
  const palettes={
    skin:[
      swatch('Umber',    '321F32 58323B 824D42 B77858'),
      swatch('Chestnut', '422336 73393A 9F5A42 CD8659'),
      swatch('Bronze',   '5C2E3C 90463C C47149 EFAB68'),
      swatch('Copper',   '70343C AD4F3C E38250 FFB578'),
      swatch('Honey',    '803B40 BB5D4B ED975E FFD79B'),
      swatch('Sand',     '84484B BE7151 F1AB72 FFDC9B'),
      swatch('Peach',    '995055 D47663 FFB48A FFE0B2'),
      swatch('Rose',     'A35969 D5857A FBC2AA FFEAD2')
    ],
    hair:[
      swatch('Raven',    '131328 24213D 383758 58628C 8A9BC2'),
      swatch('Walnut',   '26182E 4D2932 7B4235 B87547 EFAA66'),
      swatch('Auburn',   '471832 842735 C8442D FA7E3F FFC864'),
      swatch('Wheat',    '5E2D40 9F523A DC8E44 FFCE72 FFF3B3'),
      swatch('Pearl',    '3B3153 756E94 A69FC2 E3DFF0 FFFFF4'),
      swatch('Rosewood', '461D42 913453 DE6480 FF9F9C FFE3BF'),
      swatch('Lilac',    '312249 5E4A85 9379C8 D8C4FF FFF5FF'),
      swatch('Seafoam',  '112239 15455B 157B85 5ACAC2 BFFFE0')
    ],
    cloak:[
      swatch('Midnight', '141732 262953 424A8D 677DCE B0CDFF'),
      swatch('Lagoon',   '141D4F 243B79 2A71A3 50C4C8 B6FFF1'),
      swatch('Jade',     '122940 115363 0A827B 24C194 6FF4BB'),
      swatch('Fern',     '18273A 294744 517F53 9BBE61 E1F998'),
      swatch('Saffron',  '572139 92382C D47329 FFB645 FFE98D'),
      swatch('Crimson',  '541534 912142 CA253B F64741 FF8060'),
      swatch('Violet',   '352046 513086 8449C0 AC73F9 F9ACFF'),
      swatch('Ivory',    '4A3C62 846F84 BDABA4 F6DEAB FFF7DE')
    ],
    scarf:[
      swatch('Coral',    '681F4F B93465 FF6B67 FFC27C'),
      swatch('Poppy',    '521739 B01F40 F64C30 FFA143'),
      swatch('Marigold', '753544 C2632E FFAB2C FFE276'),
      swatch('Lime',     '234657 417453 A6DA45 FCFFB0'),
      swatch('Tide',     '1A4669 147D94 32E0D3 A3FFDA'),
      swatch('Sky',      '292954 3C57AB 51B6FE A6F3FF'),
      swatch('Orchid',   '422052 823597 E17BCD FFC1E6'),
      swatch('Frost',    '443867 8276A1 C8CBE9 FFF9EA')
    ],
    accent:[
      swatch('Gold',     '3B2349 B85D3C FFB83C FFF7AE'),
      swatch('Silver',   '252244 6579A2 B7D9F8 FFFFFF'),
      swatch('Ruby',     '351636 991032 FF354B FFDBA3'),
      swatch('Petal',    '431541 B93572 FF80A7 FFF0D6'),
      swatch('Amethyst', '2C1948 7436A6 C896FF FFE5FF'),
      swatch('Sapphire', '121D43 224EA1 4AAEFF C4FCFF'),
      swatch('Opal',     '172143 126C86 4AE3DA D8FFE9'),
      swatch('Peridot',  '1A2A37 327556 A8E34F FEFFBE')
    ]
  };
  // Each stamp has its own outline so it can sit on light or dark hair.
  const ornaments=[
    {name:'Star',anchor:'temple',rows:[
      '....1....',
      '...141...',
      '...131...',
      '.1133311.',
      '143343341',
      '.1123211.',
      '...131...',
      '...121...',
      '....1....'
    ]},
    {name:'Bow',anchor:'temple',rows:[
      '.........',
      '.11...11.',
      '1431.1341',
      '134313431',
      '122343221',
      '.1132311.',
      '..13131..',
      '.121.121.',
      '.11...11.'
    ]},
    {name:'Blossom',anchor:'fringe',rows:[
      '...111...',
      '..14331..',
      '.1123211.',
      '143313431',
      '133141331',
      '122313221',
      '.1431321.',
      '.1321231.',
      '..11.11..'
    ]},
    {name:'Crescent',anchor:'temple',rows:[
      '...1111..',
      '..14331..',
      '.14311...',
      '1431.....',
      '1331.....',
      '12331...1',
      '.12331131',
      '..122331.',
      '...1111..'
    ]},
    {name:'Tiara',anchor:'crown',rows:[
      '....1....',
      '...141...',
      '1..131..1',
      '141343141',
      '133313331',
      '.1214121.',
      '.1333331.',
      '.1222221.',
      '..11111..'
    ]},
    {name:'Leaf',anchor:'fringe',rows:[
      '.......11',
      '....11131',
      '..1144431',
      '.1433321.',
      '.1334231.',
      '.134231..',
      '.13211...',
      '1311.....',
      '11.......'
    ]},
    {name:'Feather',anchor:'temple',rows:[
      '.111.....',
      '.1431....',
      '.13431...',
      '..14331..',
      '.132431..',
      '..133431.',
      '...11231.',
      '......131',
      '.......11'
    ]}
  ];

  // Place the chosen color on a visible part of the sprite. When near black or
  // white, shift it to an end of the ramp so neighboring shades remain distinct.
  function tint(key,hex){
    if(!Object.hasOwn(palettes,key) || typeof hex!=='string' || !/^#[\da-f]{6}$/i.test(hex))
      throw Error('Choose a traveler palette and a six-digit color.');
    const rgb=hex.slice(1).match(/../g).map(s=>parseInt(s,16));
    const last=palettes[key][0].colors.length-1;
    const light=.299*rgb[0]+.587*rgb[1]+.114*rgb[2];
    let base=2;
    if(light<72)base=light<38?0:1;
    else if(light>195)base=light>228?last:3;
    // Cool, inky folds and warm lantern glints. Skin has a warmer reflection.
    const skin=key==='skin';
    const shadow=skin?(light<72?[25,7,18]:[65,13,24]):[14,10,37];
    const shine=light<72?(skin?[197,121,101]:[175,185,244]):
      light>195?[255,254,244]:(skin?[255,237,189]:[255,248,227]);
    // Deep hair still needs a few bright strands, but avoid lifting all of it.
    const shade=[[],[.74],[.77,.42],[.82,.54,.26],[.85,.59,.34,.13]][base];
    const gleam=[[],[.78],[.44,.87],[.27,.54,.88],[.17,.36,.58,.88]][last-base];
    const mix=(target,weight)=>'#'+rgb.map((v,i)=>
      Math.round(v+(target[i]-v)*weight).toString(16).padStart(2,'0')).join('').toUpperCase();
    return [...shade.map(w=>mix(shadow,w)),hex.toUpperCase(),...gleam.map(w=>mix(shine,w))];
  }
  return {palettes,ornaments,tint};
})();
