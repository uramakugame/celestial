// Editing always works on a draft. Replace the design on each change so the
// animated sprite cache never reuses frames from an earlier palette.
window.TravelerEditor=(initial,onChange)=>{
  'use strict';
  const {palettes,ornaments,tint}=window.TravelerOptions;
  const {hairstyles,anchors}=window.CelestialDesign;
  const panel=$('outfitPanel'),tabs=$('outfitTabs').querySelectorAll('[data-tab]');
  const label=s=>s[0].toUpperCase()+s.slice(1);
  const pick=items=>items[Math.floor(Math.random()*items.length)];
  const pressed=(b,value)=>b.setAttribute('aria-pressed',String(value));
  const custom={},names={skin:'Skin tone',hair:'Hair color',cloak:'Cloak',scarf:'Scarf',accent:'Accessory color'};
  let tab='hair',d=initial,accessory=d.accessory;
  function change(fields){
    d={...d,...fields};
    if(d.accessory)accessory=d.accessory;
    onChange(d);
  }
  const shades=key=>key==='accent'?d.accessory.colors:d[key];
  function palette(key){
    return '<div class="outfitPalette" data-palette="'+key+'"><div class="outfitCaption">'+names[key]+'<span></span></div>'+
      '<div class="outfitSwatches">'+palettes[key].map((p,i)=>
      '<button type="button" data-swatch="'+i+'" aria-label="'+names[key]+' · '+p.name+'" title="'+p.name+
      '" style="--paint:'+p.colors[2]+';--light:'+p.colors.at(-1)+';--dark:'+p.colors[0]+'"></button>').join('')+
      '<label class="pickColor" title="Custom color"><input type="color" aria-label="Custom '+names[key].toLowerCase()+'"></label></div></div>';
  }
  function setupPalette(row){
    const key=row.dataset.palette,swatches=row.querySelectorAll('[data-swatch]'),picker=row.querySelector('input');
    function mark(){
      const colors=shades(key),i=palettes[key].findIndex(p=>p.colors.join()===colors.join());
      row.querySelector('span').textContent=i<0?'Custom':palettes[key][i].name;
      for(const b of swatches)pressed(b,+b.dataset.swatch===i);
      row.querySelector('label').classList.toggle('selected',i===-1);
    }
    function set(colors){
      change(key==='accent'?{accessory:{...d.accessory,colors}}:{[key]:colors});
      mark();
      if(tab==='hair')hairTiles();
      if(tab==='accessory')ornamentTiles();
    }
    for(const b of swatches)b.onclick=()=>{
      const colors=palettes[key][+b.dataset.swatch].colors;
      delete custom[key];
      picker.value=colors[2];
      set(colors);
    };
    picker.value=custom[key]??shades(key)[2];
    picker.oninput=()=>{
      custom[key]=picker.value;
      set(tint(key,picker.value));
    };
    mark();
  }
  function hairTiles(){
    $('outfitHairName').textContent=label(d.hairStyle);
    for(const b of $('outfitHair').querySelectorAll('[data-hair]')){
      const hairStyle=b.dataset.hair,ctx=b.firstChild.getContext('2d');
      ctx.clearRect(0,0,86,62);
      drawTraveler(ctx,44,100,96,1,1,1,{...d,hairStyle,accessory:null});
      pressed(b,hairStyle===d.hairStyle);
    }
  }
  function hairPanel(){
    panel.innerHTML='<div class="outfitCaption">Hairstyle<span id="outfitHairName"></span></div>'+
      '<div id="outfitHair">'+hairstyles.map(s=>'<button type="button" data-hair="'+s+'" aria-label="'+
        label(s)+'" title="'+label(s)+'"><canvas width="86" height="62" aria-hidden="true"></canvas></button>').join('')+
      '</div>'+palette('hair')+palette('skin');
    for(const b of panel.querySelectorAll('[data-hair]'))b.onclick=()=>{
      change({hairStyle:b.dataset.hair});
      hairTiles();
    };
    hairTiles();
  }
  function ornamentTiles(){
    const a=d.accessory;
    const idx=a?ornaments.findIndex(o=>o.rows.join()===a.rows.join()):-1;
    $('outfitOrnamentName').textContent=!a?'None':ornaments[idx]?.name??'Custom';
    for(const b of panel.querySelectorAll('[data-ornament]')){
      const i=+b.dataset.ornament;
      pressed(b,i===idx && (!a || i>=0));
      if(i<0)continue;
      const colors=accessory?.colors??palettes.accent[0].colors;
      const pen=b.firstChild.getContext('2d');
      pen.clearRect(0,0,36,36);
      ornaments[i].rows.forEach((row,y)=>[...row].forEach((pixel,x)=>{
        if(pixel!=='.'){pen.fillStyle=colors[+pixel-1];pen.fillRect(x*4,y*4,4,4)}
      }));
    }
  }
  function accessoryPanel(){
    const a=d.accessory;
    panel.innerHTML='<div class="outfitCaption">Design<span id="outfitOrnamentName"></span></div>'+
      '<div class="outfitOrnaments"><button data-ornament="-1" title="None" aria-label="No accessory">∅</button>'+
      ornaments.map((o,i)=>'<button data-ornament="'+i+'" title="'+o.name+'" aria-label="'+o.name+
        '"><canvas width="36" height="36" aria-hidden="true"></canvas></button>').join('')+'</div>'+
      (a?palette('accent')+'<div class="outfitCaption">Position</div><div class="outfitAnchors">'+
      Object.keys(anchors).map(s=>'<button data-anchor="'+s+'" aria-pressed="'+(a.anchor===s)+'">'+label(s)+'</button>').join('')+'</div>':'')+
      '<button id="outfitDraw">Draw accessory</button>';
    for(const b of panel.querySelectorAll('[data-ornament]'))b.onclick=()=>{
      const o=ornaments[+b.dataset.ornament];
      change({accessory:o?{anchor:o.anchor,colors:accessory?.colors??palettes.accent[0].colors,rows:o.rows}:null});
      render();
    };
    for(const b of panel.querySelectorAll('[data-anchor]'))b.onclick=()=>{
      change({accessory:{...d.accessory,anchor:b.dataset.anchor}});
      for(const other of panel.querySelectorAll('[data-anchor]'))pressed(other,b===other);
    };
    $('outfitDraw').onclick=drawAccessory;
    ornamentTiles();
  }
  function drawAccessory(){
    const a=d.accessory,colors=a?.colors??palettes.accent[0].colors;
    const rows=a?[...a.rows]:Array(9).fill('.........');
    let brush='3';
    panel.innerHTML='<div class="outfitPainter"><div id="outfitPixels" role="group" aria-label="9 by 9 accessory. Use arrow keys to move and Space to paint.">'+
      Array.from({length:81},(_,i)=>'<button data-pixel="'+i+'" aria-label="Row '+(1+Math.floor(i/9))+', column '+(1+i%9)+'"></button>').join('')+
      '</div><div class="outfitBrush"><div class="outfitCaption">Ink</div><div>'+
      colors.map((c,i)=>'<button type="button" data-ink="'+(i+1)+'" style="--ink:'+c+'" aria-label="Shade '+(i+1)+'"></button>').join('')+
      '</div><button data-ink=".">Erase</button><button id="outfitClear">Clear</button>'+
      '<button class="primary" id="outfitFinish">Done</button></div></div>';
    const cells=$('outfitPixels').querySelectorAll('[data-pixel]'),tools=panel.querySelectorAll('[data-ink]');
    function ink(value){
      brush=value;
      for(const b of tools)pressed(b,b.dataset.ink===brush);
    }
    for(const b of tools)b.onclick=()=>ink(b.dataset.ink);
    ink(brush);
    function update(){
      for(const b of cells){
        const i=+b.dataset.pixel,p=rows[Math.floor(i/9)][i%9];
        b.style.setProperty('--ink',colors[+p-1]??'transparent');
        b.setAttribute('aria-label','Row '+(1+Math.floor(i/9))+', column '+(1+i%9)+', '+(p==='.'?'empty':'shade '+p));
      }
    }
    function publish(){
      change({accessory:rows.some(r=>/[1-4]/.test(r))?{colors,rows:rows.slice(),anchor:a?.anchor??'temple'}:null});
      update();
    }
    const grid=$('outfitPixels');
    let cursor=0, pointer=null, last=null;
    function select(index){
      cells[cursor].tabIndex=-1;
      cursor=index;
      cells[cursor].tabIndex=0;
    }
    function put(x,y){
      if(rows[y][x]===brush)return false;
      rows[y]=rows[y].slice(0,x)+brush+rows[y].slice(x+1);
      return true;
    }
    for(const b of cells){
      const i=+b.dataset.pixel,x=i%9,y=Math.floor(i/9);
      b.tabIndex=i===0?0:-1;
      b.onfocus=()=>select(i);
      b.onclick=()=>{select(i);if(put(x,y))publish()};
      b.onkeydown=e=>{
        if(e.ctrlKey||e.altKey||e.metaKey)return;
        const delta={ArrowUp:y?-9:0,ArrowDown:y<8?9:0,ArrowLeft:x?-1:0,ArrowRight:x<8?1:0}[e.key];
        if(delta==null)return;
        e.preventDefault();
        e.stopPropagation();
        select(i+delta);
        cells[cursor].focus({preventScroll:true});
      };
      b.onpointerdown=e=>{
        if(e.button!==0 || pointer!==null)return;
        e.preventDefault();
        pointer=e.pointerId;
        grid.setPointerCapture(pointer);
        b.focus({preventScroll:true});
        last={x,y};
        if(put(x,y))publish();
      };
    }
    grid.onpointermove=e=>{
      if(e.pointerId!==pointer)return;
      const rect=grid.getBoundingClientRect();
      const x=Math.floor((e.clientX-rect.left)*9/rect.width),y=Math.floor((e.clientY-rect.top)*9/rect.height);
      if(x<0 || x>8 || y<0 || y>8){last=null;return}
      // Interpolate fast strokes, but do not bridge a trip outside the canvas.
      const dx=x-(last?.x??x),dy=y-(last?.y??y),steps=Math.max(1,Math.abs(dx),Math.abs(dy));
      let changed=false;
      for(let j=0;j<steps;j++)if(put(Math.round(x-dx*j/steps),Math.round(y-dy*j/steps)))changed=true;
      last={x,y};
      if(changed)publish();
    };
    grid.onlostpointercapture=grid.onpointerup=grid.onpointercancel=e=>{
      if(e.pointerId===pointer){pointer=null;last=null}
    };
    $('outfitClear').onclick=()=>{rows.fill('.........');publish()};
    $('outfitFinish').onclick=render;
    update();
  }
  function render(){
    for(const b of tabs)pressed(b,b.dataset.tab===tab);
    if(tab==='hair')hairPanel();
    else if(tab==='outfit')panel.innerHTML=palette('cloak')+palette('scarf');
    else accessoryPanel();
    for(const row of panel.querySelectorAll('[data-palette]'))setupPalette(row);
  }
  for(const b of tabs)b.onclick=()=>{tab=b.dataset.tab;render()};
  function shuffle(){
    const o=pick([...ornaments,null]);
    for(const key of Object.keys(custom))delete custom[key];
    change({hairStyle:pick(hairstyles),skin:pick(palettes.skin).colors,hair:pick(palettes.hair).colors,
      cloak:pick(palettes.cloak).colors,scarf:pick(palettes.scarf).colors,
      accessory:o?{anchor:o.anchor,colors:pick(palettes.accent).colors,rows:o.rows}:null});
    render();
  }
  render();
  return {shuffle};
};
