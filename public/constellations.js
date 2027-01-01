// Draw only what the ordinary spread already tells this traveler. The twelve
// buttons, in their original order, still own all selection and reveal actions.
(() => {
  'use strict';
  const inscribed = new WeakMap();
  let inSky = null;
  // Artwork is keyed by the printed name, not by the shuffled deck index.
  const emblems = {
    Radiance: '<circle r="5"/><path d="M0-11v3 M0 8v3 M-11 0h3 M8 0h3 M-8-8l2.5 2.5 M5.5 5.5L8 8 M-8 8l2.5-2.5 M5.5-5.5L8-8"/>',
    Harmony: '<path d="M0 0C-11-14-15 9-5 5Q-2 4 0 0C11-14 15 9 5 5Q2 4 0 0Z M0-6v-4 M0 6v4"/>',
    Benevolence: '<path d="M0 10V-1 M0 6Q-9 7-10-3Q-2-3 0 6 M0 6Q9 7 10-3Q2-3 0 6 M0-1L-3-6L0-11L3-6Z"/>',
    Providence: '<path d="M-11 0Q0-13 11 0Q0 13-11 0Z M0-8v-3 M0 8v3"/><circle r="3.2"/>',
    Undertow: '<path d="M-11 5Q-7 5-5-1C-3-10 6-11 10-4C4-7 1-2 3 2Q5 5 10 4 M-8 9Q-4 9-1 6Q3 10 8 8"/>',
    Eclipse: '<path d="M3-9A9.5 9.5 0 1 0 8 6A9 9 0 0 1 3-9Z M7-7v6 M4-4h6"/>',
    Isolation: '<path d="M-5-9Q-15 0-5 9 M5-9Q15 0 5 9 M0-6L-3 0L0 6L3 0Z"/>',
    Oppression: '<path d="M-9-9L0-2L9-9 M-9-2L0 5L9-2 M0 5v6 M-6 11H6"/>',
    Duality: '<circle r="9.5"/><path d="M0-9.5C9-5 4-2 0 0C-4 2-9 5 0 9.5"/><circle cx="-3.7" cy="-3" r=".95"/><circle cx="3.7" cy="3" r=".95"/>',
    Reversal: '<path d="M-9 2A9 9 0 0 1 6-7L6-11 M6-7H1 M9-2A9 9 0 0 1-6 7V11 M-6 7H-1"/>',
    Transcendence: '<path d="M-9 9L0-5L9 9 M-4 9L0 3L4 9 M0-9v-4 M-2-11h4"/>',
    Communion: '<circle cx="-4.5" r="6"/><circle cx="4.5" r="6"/><path d="M0-7v-4 M0 7v4"/>'
  };
  const jewel='<path d="M0-17L2-4L11-9L5-2L17 0L5 2L11 9L2 4L0 17L-2 4L-11 9L-5 2L-17 0L-5-2L-11-9L-2-4Z" fill="currentColor" opacity=".56"/>'+
    '<path d="M0-16L2-2L12 0L2 2L0 16L-2 2L-12 0L-2-2Z" fill="#fffbde"/>';
  const sigil = name => '<svg viewBox="-27 -27 54 54" fill="none" stroke="none" aria-hidden="true" class="firmamentSeal">'+
    '<g class="firmamentOrbit" stroke="currentColor"><circle r="21.5" stroke-width=".8" stroke-dasharray=".9 3.32"/>'+
    '<circle r="18.8" stroke-width=".7" stroke-dasharray="20 9.53" transform="rotate(15)"/></g>'+
    '<path fill="currentColor" d="M0-26L2-21L0-17L-2-21Z M0 26L2 21L0 17L-2 21Z M-26 0L-21 2L-17 0L-21-2Z M26 0L21 2L17 0L21-2Z"/>'+
    (name ? '<circle r="16" fill="#111931" fill-opacity=".93" stroke="currentColor"/><g stroke-linejoin="round" stroke-linecap="round" stroke-width="1.5" stroke="currentColor">'+
      (emblems[name]||jewel)+'</g>' : jewel) + '</svg>';

  // A single parabola and its compact two-row counterpart. The buttons and
  // the SVG share the same source coordinates in every screen orientation.
  function onArc(t,start,span,edge,rise) {
    return [start+t*span,edge+rise*(2*t-1)**2];
  }
  const full = [0,100,0,100], upper = [0,100,0,21], lower = [4,92,79,21];
  function arc(path) {
    const [left,span,y,h]=path;
    const d='M'+left+' '+(y+h)+' Q'+(left+span*.5)+' '+(y-h)+' '+(left+span)+' '+(y+h);
    return '<path d="'+d+'" class="thread"/><path d="'+d+'" class="threadLight" pathLength="400"/>';
  }
  const curve='<svg class="firmamentLines" style="display:none" aria-hidden="true" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none">'+
    '<g class="oneArc">'+arc(full)+'</g><g class="twoArcs">'+arc(upper)+arc(lower)+'</g></svg>';
  function hoverLabel(button,info) {
    if (!info.name) {
      // The controls retain distinct numbered accessible names.
      if (button.disabled) return 'Star';
      if (button.classList.contains('marked')) return 'Deselect star';
      return info.label?.startsWith('Inspect') ? 'Inspect star' : 'Reveal star';
    }
    const alignment=button.classList.contains('Light')?'Light':button.classList.contains('Dark')?'Dark':'Neutral';
    const cue = button.classList.contains('preview')?'Awaken':button.classList.contains('ready')?'Ready':
      button.classList.contains('canQuiet')?'Can quiet':button.classList.contains('mutedSky')?'Blocked':'';
    return [info.name,alignment,cue].filter(Boolean).join(' · ');
  }

  function adorn(button,i) {
    if (inscribed.has(button)) return;
    const info = {
      name:button.classList.contains('face') ? (button.textContent || "").trim() : '',
      label:button.getAttribute?.('aria-label') ?? button['aria-label'],
      help:button.getAttribute?.('aria-description') || button['aria-description'] || ''
    };
    const [x,y,mx,my]=starCoords(i);
    const css=button.style;
    css.setProperty('--starX',x+'%'); css.setProperty('--starY',y+'%');
    css.setProperty('--narrowX',mx+'%'); css.setProperty('--narrowY',my+'%');
    css.setProperty('--sparkTime',-(i*1.63%4.45)+'s');
    const title=hoverLabel(button,info);
    // Keep the original text in place. Decorations disappear automatically
    // outside the immersive view, even if a tutorial reuses these same buttons.
    button.insertAdjacentHTML('beforeend',
      '<span aria-hidden="true" style="display:none" class="firmamentBody">'+sigil(info.name)+
      (info.name?'<span class="starName">'+esc(info.name)+'</span>':'')+
      '<span class="starHint"><strong>'+esc(info.name || title)+'</strong>'+
      (info.help?'<span>'+esc(info.help)+'</span>':'')+'</span></span>');
    button.removeAttribute?.('aria-description');
    if (info.name) button.setAttribute('aria-label',[title,info.help].filter(Boolean).join('. '));
    inscribed.set(button,info);
  }
  // Replay only a seal visible in the previous spread. A room already
  // masks the spent card in the new one, including its shuffled position.
  function lastLight(id,i,delay=0){
    const motes=Array.from({length:6},(_,j)=>{
      const drift=Math.round(Math.sin(3*i+7*j)*29);
      const fall=9+((i+5*j)%10);
      return '<i style="--drift:'+drift+'px;--fall:'+fall+'svh;--lag:'+(j*53)+'ms"></i>';
    }).join('');
    return '<div class="lastLight '+alignment(id)+'" style="'+position(i)+';--hush:'+delay+'ms">'+
      sigil(skyname(id))+motes+'</div>';
  }
  let fading=null;
  function finishQuiet(){
    if(!fading)return;
    clearTimeout(fading.timer);
    if(fading.row.contains(fading.layer))fading.layer.remove();
    fading.row.classList.remove('quieting');
    fading=null;
  }
  function quiet(previous){
    if(!inSky || !previous || !previous.revealed.length || s.revealed.length ||
       previous.dice?.[0]!==1 || previous.dice[1]!==1 || s.phase!=='done')return;
    finishQuiet();
    spent.forEach(finishSpend);
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const layer=document.createElement('div');
    layer.className='quietSky';
    layer.setAttribute('aria-hidden','true');
    // The outer lights go first. The last embers fall from the center.
    if(!reduced)layer.innerHTML=previous.spread.map((id,i)=>previous.revealed.includes(id)
      ? lastLight(id,i,Math.round((5.5-Math.abs(i-5.5))*93)) : '').join('');
    inSky.append(layer);
    inSky.classList.add('quieting');
    fading={row:inSky,layer,turn:s.turn,timer:setTimeout(finishQuiet,reduced?450:2780)};
  }
  // The spread itself is replaced whenever another star is spent. Keep
  // falling embers alongside it so a second spend doesn't snuff them out.
  const spent=new Map();
  function finishSpend(effect){
    clearTimeout(effect.timer);
    effect.layer.remove();
    effect.button.classList.remove('spentStar');
    spent.delete(effect.id);
  }
  function spend(previous,id){
    if(!inSky || !previous?.revealed.includes(id) || s.revealed.includes(id) ||
       spent.has(id) || matchMedia('(prefers-reduced-motion: reduce)').matches)return;
    const i=previous.spread.indexOf(id);
    const button=inSky.querySelectorAll('.spread button')[i];
    if(!button?.classList.contains('back'))return;
    const layer=document.createElement('div');
    layer.className='quietSky spentSky';
    layer.setAttribute('aria-hidden','true');
    layer.innerHTML=lastLight(id,i);
    inSky.after(layer);
    button.classList.add('spentStar');
    const effect={id,i,layer,button,turn:s.turn};
    spent.set(id,effect);
    // Pulse at 620ms, 265ms stagger, then 1280ms for the final mote.
    effect.timer=setTimeout(()=>finishSpend(effect),2180);
  }
  // The cinematic camera replaces the buttons with a single painted arc.
  // Follow that arc's exact projection even on phones and panoramic screens.
  function cinema(view,sx,sy,size){
    for(const effect of spent.values()){
      const {layer,i}=effect, x=sx(i)/view.width, y=sy(i)/view.height;
      if(effect.x===x && effect.y===y && effect.size===size)continue;
      effect.x=x;effect.y=y;effect.size=size;
      layer.style.setProperty('--cinemaX',x*100+'%');
      layer.style.setProperty('--cinemaY',y*100+'%');
      layer.style.setProperty('--cinemaSize',size*2.6/view.pixel+'px');
    }
  }
  function starCoords(i){
    return [...onArc(i/11,...full),...onArc((i%6)/5,...(i<6?upper:lower))];
  }
  function position(i){
    const [x,y,mx,my]=starCoords(i);
    return '--starX:'+x+'%;--starY:'+y+'%;--narrowX:'+mx+'%;--narrowY:'+my+'%';
  }
  function close() {
    finishQuiet();
    spent.forEach(finishSpend);
    if (!inSky) return;
    inSky.querySelector('.firmamentLines')?.remove();
    for (const button of inSky.querySelectorAll('.spread button')) {
      const info=inscribed.get(button);
      if (!info) continue;
      button.querySelector('.firmamentBody')?.remove();
      if(info.help)button.setAttribute('aria-description',info.help);
      if (info.label) button.setAttribute('aria-label',info.label);
      else button.removeAttribute?.('aria-label');
      inscribed.delete(button);
    }
    inSky=null;
  }
  function sync() {
    if (!document.body.classList.contains('is-world')) return close();
    const row=document.querySelector('#table .skyRow');
    const spread=row?.querySelector('.spread');
    if (!spread) return;
    if(fading && (fading.turn!==s.turn || s.phase!=='done' || s.revealed.length ||
       !row.contains(fading.layer)))finishQuiet();
    for(const effect of spent.values()){
      if(effect.turn!==s.turn || s.revealed.includes(effect.id) ||
         (s.spread[effect.i]!==effect.id && s.spread[effect.i]!==-1))finishSpend(effect);
    }
    inSky=row;
    if (!row.querySelector('.firmamentLines')) spread.insertAdjacentHTML('beforebegin',curve);
    [...spread.querySelectorAll('button')].forEach(adorn);
  }
  window.CelestialStars={sync,close,sigil,quiet,spend,cinema,quieting:()=>!!fading || spent.size>0};
})();
