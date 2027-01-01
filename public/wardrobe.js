// Save privately in this browser. Applying to an online seat shares only that look.
window.CelestialWardrobe=(()=>{
  'use strict';
  const sample={"version":1,"name":"Aster","hairStyle":"long","cloak":["#141D4F","#243B79","#2A71A3","#50C4C8","#B6FFF1"],"scarf":["#681F4F","#B93465","#FF6B67","#FFC27C"],"hair":["#312249","#5E4A85","#9379C8","#D8C4FF","#FFF5FF"],"skin":["#803B40","#BB5D4B","#ED975E","#FFD79B"],"accessory":{"anchor":"temple","colors":["#3B2349","#B85D3C","#FFB83C","#FFF7AE"],"rows":["....1....","...141...","...131...",".1133311.","143343341",".1123211.","...131...","...121...","....1...."]}};
  const promptText=`I’m attaching an image of a character I created or have permission to adapt. Create a traveler for Celestial. Reply with only one JSON object that I can paste directly into the game. Skip Markdown, explanations and downloadable files.

Study the image first. Pick the most recognizable hair shape, clothing colors and one small detail, such as a ribbon, a hairpin, a flower or a crown. Adapt them to a little 48 × 48 pixel traveler with a cloak, scarf and lantern. The preview already supplies the animated body, face, boots, movement and expressions. Preserve the character’s personality within that silhouette.

Use the exact fields in the example below. Replace the example name, colors, hair style and ornament with your own choices.

• Keep version at 1. Choose a short, original traveler name, 1–8 characters. Use letters, numbers, spaces, apostrophes and hyphens only. Omit identifying details from the source image.
• Choose one exact hairStyle value from "windswept" (short, swept to one side), "bun" (high knot), "long" (loose, flowing hair), "tousled" (shaggy spikes), "curls" (rounded coils), "ponytail" (high, tied back), "bob" (chin length with straight bangs) or "braids" (two plaits). Match the outline of the hair in the image.
• All colors must be opaque six-digit hex strings starting with #. Order each palette from deep shadow to bright highlight. Make the shades distinct so they read at small sizes.
• Use exactly 5 cloak colors, 4 scarf colors, 5 hair colors and 4 skin colors. Put the strongest contrasting accent in the scarf.
• For the accessory, choose "temple" for a pin, "crown" for a centered ornament or "fringe" for a detail over the other side of the hair. Draw a single bold shape in exactly 9 rows of 9 characters. A period is transparent. Digits 1 through 4 select the four accessory colors in order. Use 1 for a dark outline and 4 for glints. If the design needs no ornament, set accessory to null.
• Include only these fields. Leave out code, links, external assets, comments and the original image.
• Before replying, parse the JSON and check every array length, row width, allowed character and color. Keep the finished JSON under 4 KB.

Example of a valid traveler

${JSON.stringify(sample,null,2)}`;
  const {validate,hairstyles}=window.CelestialDesign;
  const label=key=>key[0].toUpperCase()+key.slice(1);
  function restore(value,fallback){
    if(Number.isInteger(value) && value>=0 && value<4)return value;
    if(value && typeof value==='object'){
      try{return validate(JSON.stringify(value),{stored:true})}catch{}
    }
    return fallback;
  }
  // A legacy design may have a longer name. Shorten only the shared copy.
  function shareable(design){
    if(typeof design==='number')return design;
    const name=[...design.name.normalize('NFC')].slice(0,8).join('').trim();
    return validate(identity({...design,name}));
  }
  // Only explicit saves enter the private collection. Room looks never do.
  const savedKey='celestial-my-travelers';
  const identity=d=>JSON.stringify(d);
  function readCollection(){
    const records=JSON.parse(localStorage.getItem(savedKey)??'[]');
    if(!Array.isArray(records))throw Error('Invalid collection');
    return records.map(d=>restore(d,null)).filter(d=>d && typeof d==='object');
  }
  const poses=[['','At rest'],['hop','Jump'],['fall','Fall'],['hard','Hard fall'],['thanks','Thank you!'],
    ['cheer','Well played!'],['ohno','Oh no!'],['phew','That was close!'],['help','A little help?'],
    ['withyou','I’m with you.']];
  function animate(canvas,getDesign){
    let index=0, start=performance.now();
    const ctx=canvas.getContext('2d'),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const alive=()=>m.open && $('outfitPortrait')===canvas;
    function frame(now){
      if(!alive())return;
      const [kind]=poses[index],t=(now-start)/1000;
      const falling=kind==='fall'||kind==='hard',hard=kind==='hard';
      const u=still?(falling?.38:kind==='hop'?.2:.41):Math.max(0,t/2.2)%1;
      const walk=falling||kind==='hop'?Math.min(u/.41,1):0;
      const lift=Math.sin(walk*Math.PI)*(falling?14:42);
      const recovery=Math.min(1,Math.max(0,(u-.41)/.33)),lean=Math.min(1,u/.24)*(1-recovery);
      const pose=falling?{angle:(hard?1.3:-.73)*lean,brace:lean,compression:Math.sin(recovery*Math.PI),backward:!hard,hard}:null;
      const reaction=index>=4&&index<=9?{kind,u:Math.min(1,u*1.24)}:null;
      ctx.clearRect(0,0,300,210);
      drawTraveler(ctx,150,178-lift,138,still?1:t,walk,1,getDesign(),pose,false,reaction);
      if(!still)requestAnimationFrame(frame);
    }
    function step(delta){
      index=(index+delta+poses.length)%poses.length;
      $('outfitPose').textContent=poses[index][1];
      start=performance.now();
      if(still)frame(start);
    }
    $('outfitPrev').onclick=()=>step(-1);
    $('outfitNext').onclick=()=>step(1);
    modalStepKeys(step);
    frame(start);
    return ()=>{if(still)frame(start)};
  }
  const limit=4;
  // A draft belongs to this page, never a seat, room or saved slot. Keep it
  // through Back, Escape, backdrop clicks and automatic room transitions.
  let unsaved=null;
  const same=(a,b)=>identity(a)===identity(b);
  const button=(id,text,primary=false)=>'<button type="button" id="'+id+'"'+(primary?' class="primary"':'')+'>'+text+'</button>';
  const portrait='<section class="outfitScene">'+
    '<div class="outfitStage"><canvas id="outfitPortrait" width="300" height="210" aria-label="Animated traveler"></canvas></div>'+
    '<div class="outfitPoses"><button aria-label="Previous animation" id="outfitPrev">‹</button>'+
    '<span id="outfitPose" aria-live="polite">At rest</span><button aria-label="Next animation" id="outfitNext">›</button></div></section>';
  function open(names,styles,originalLooks,originalName,apply,initial,mode){
    const lineup=mode==='lineup';
    const room=session;
    let owned=names.flatMap((_,i)=>controls(i)?[i]:[]);
    let seat=owned.includes(initial)?initial:owned[0],selection=styles[seat],saved=[],pending=false;
    const title=d=>typeof d==='number'?originalName(d):d.name;
    const seatName=i=>lineup?title(styles[i]):mode==='room'?names[i]:styles[i]?.name||names[i];
    const status=text=>{$('outfitStatus').textContent=text};
    function page(heading,body){
      pop(heading,'<div id="outfitWindow">'+body+'<p role="status" id="outfitStatus"></p></div>');
      const root=$('outfitWindow');
      // In a waiting room a reshuffle moves each owner's first, second, etc.
      // traveler. An in-progress game keeps its physical seat numbers.
      root.updateSeats=next=>{
        const ordinal=owned.indexOf(seat);
        names=next;
        owned=names.flatMap((_,i)=>controls(i)?[i]:[]);
        seat=online.match?(owned.includes(seat)?seat:null):owned[ordinal]??null;
        if($('outfitGallery'))gallery(selection);
      };
      return ()=>m.open && $('outfitWindow')===root && room===session;
    }
    function loadSaved(){
      try{saved=readCollection()}catch{status('Could not read saved travelers in this browser.')}
    }
    function tile(d,attribute,i){
      const text=esc(title(d));
      return '<button class="outfitTile" type="button" data-'+attribute+'="'+i+'" aria-pressed="false">'+
        '<canvas width="88" height="84" aria-hidden="true"></canvas><span>'+text+'</span></button>';
    }
    function drawTile(b,look){
      drawTraveler(b.querySelector('canvas').getContext('2d'),44,81,82,1,1,1,look);
    }
    function resumeDraft(){
      if(unsaved)editor(unsaved.design,unsaved.prior,unsaved.baseline);
    }
    function discardDraft(next){
      if(!unsaved)return next();
      confirmChange('Discard draft?','Your unsaved changes will be lost. Your saved travelers will stay as they are.',
        'Discard',()=>{unsaved=null;next()},()=>gallery());
    }
    function gallery(chosen=selection,notice=''){
      selection=chosen;
      const alive=page('My travelers','<div id="outfitGallery">'+
        '<div id="outfitSeats" role="group" aria-label="Your travelers"></div>'+
        (unsaved?'<div class="outfitCaption">Draft · '+esc([...unsaved.design.name.trim()].slice(0,8).join('')||'Unnamed')+
          '<div class="outfitRow">'+button('outfitDiscard','Discard')+button('outfitResume','Resume',true)+'</div></div>':'')+
        '<div class="outfitLayout"><div class="outfitModel"><h3 id="outfitTitle"></h3>'+portrait+
        button('outfitUse','Use',true)+'</div>'+
        '<div class="outfitChoices"><div class="outfitCaption">Originals</div>'+
        '<div class="outfitGrid">'+originalLooks.map(look=>tile(look,'look',look)).join('')+'</div>'+
        '<div class="outfitCaption">Saved <span id="outfitCount"></span></div><div id="outfitList" class="outfitGrid"></div>'+
        '<div class="outfitRow">'+button('outfitCreate','＋ Create traveler')+button('outfitImportJSON','Import')+button('outfitExportJSON','Export')+'</div>'+
        '</div></div><div class="outfitFooter"><span id="outfitContext"></span><div class="outfitRow">'+
        button('outfitEdit','Edit')+button('outfitDelete','Delete')+'</div></div></div>');
      loadSaved();
      const seats=$('outfitSeats'),use=$('outfitUse'),remove=$('outfitDelete');
      if(owned.length===1 && seat!=null){
        seats.textContent='Playing as '+seatName(seat);
        seats.className='soloSeat';
      }else{
        seats.innerHTML=owned.map(i=>'<button type="button" data-seat="'+i+'" style="--seat:'+colors[i]+
          '" aria-pressed="'+(seat===i)+'"><canvas width="88" height="84" aria-hidden="true"></canvas>'+
          '<span>'+esc(seatName(i))+'</span></button>').join('');
        for(const b of seats.querySelectorAll('[data-seat]')){
          const i=+b.dataset.seat;
          drawTile(b,styles[i]);
          b.onclick=()=>{
            if(pending || !controls(i) || seat===i)return;
            const picking=seat==null || !same(selection,styles[seat]);
            seat=i;
            gallery(picking?selection:styles[i]);
          };
        }
      }
      const list=$('outfitList');
      $('outfitCount').textContent=saved.length+' / '+limit+(saved.length>=limit?' · New saves replace one':'');
      if(unsaved){
        $('outfitResume').onclick=resumeDraft;
        $('outfitDiscard').onclick=()=>discardDraft(()=>gallery());
      }
      list.innerHTML=saved.map((d,i)=>tile(d,'outfit',i)).join('')+
        Array.from({length:Math.max(0,limit-saved.length)},(_,i)=>
          '<button type="button" class="outfitEmpty" data-empty="'+i+'" aria-label="Create a traveler">＋</button>').join('');
      const repaint=animate($('outfitPortrait'),()=>selection);
      const tiles=m.querySelectorAll('.outfitTile');
      function select(d){
        if(pending)return;
        selection=d;
        for(const b of tiles)b.setAttribute('aria-pressed',String(same(b.design,d)));
        $('outfitTitle').textContent=title(d);
        const worn=seat!=null && same(d,styles[seat]);
        use.disabled=worn || seat==null;
        use.textContent=seat==null?'Choose a traveler':worn?'Equipped':'Use for '+seatName(seat);
        remove.hidden=!saved.some(row=>same(row,d));
        $('outfitEdit').textContent=remove.hidden?'Customize':'Edit';
        $('outfitContext').textContent=seat==null?'Your seats changed. Choose who to dress.':
          lineup?'Used on the title screen, in tutorials and in rooms you create.':
          mode==='room'?'Only the equipped look is shared with your room.':'Saved in this browser';
        repaint();
      }
      for(const b of tiles){
        b.design=b.dataset.look!=null?Number(b.dataset.look):saved[+b.dataset.outfit];
        drawTile(b,b.design);
        b.onclick=()=>{status('');select(b.design)};
      }
      select(selection);
      if(notice)status(notice);
      $('outfitCreate').onclick=()=>discardDraft(()=>editor(sample));
      for(const b of list.querySelectorAll('[data-empty]'))b.onclick=$('outfitCreate').onclick;
      $('outfitImportJSON').onclick=()=>discardDraft(importDesign);
      const selectedDesign=()=>typeof selection==='number'?drawTraveler.asDesign(selection,title(selection)):selection;
      $('outfitExportJSON').onclick=()=>exportDesign(selectedDesign());
      $('outfitEdit').onclick=()=>{
        const prior=saved.find(row=>same(row,selection));
        if(prior && same(unsaved?.prior,prior))resumeDraft();
        else discardDraft(()=>editor(selectedDesign(),prior));
      };
      remove.onclick=()=>{
        const prior=saved.find(row=>same(row,selection));
        if(!prior || pending)return;
        confirmChange('Delete '+esc(prior.name)+'?', 'This removes the saved copy from this browser. Equipped looks stay in place.',
          'Delete', ()=>commit(null,prior), ()=>gallery());
      };
      use.onclick=async()=>{
        if(!alive() || use.disabled || pending || seat==null || !owned.includes(seat) || !controls(seat))return;
        pending=use.disabled=true;
        const chosen=selection,i=seat;
        try{
          await apply(i,chosen);
          pending=false;
          if(alive())gallery(chosen);
        }catch(error){
          pending=false;
          if(alive()){select(chosen);status(error.message)}
        }
      };
    }
    function confirmChange(heading,desc,verb,confirm,cancel){
      page(heading,'<div class="outfitConfirm"><p>'+desc+'</p><div class="outfitRow">'+
        button('outfitCancel'+verb,'Cancel')+button('outfitConfirm'+verb,verb,true)+'</div></div>');
      $('outfitCancel'+verb).onclick=cancel;
      $('outfitConfirm'+verb).onclick=confirm;
      window.CelestialControls.focusEntry($('outfitCancel'+verb));
    }
    function savedTraveler(record,message){
      unsaved=null;
      // Changing the personal lineup is local. In a room, only Use sends a look.
      if(lineup){
        try{apply(seat,record)}
        catch(error){gallery(record,error.message);return}
      }
      gallery(record,message);
    }
    // Read again on every write. A stale tab must never overwrite a new occupant.
    function commit(record,prior){
      try{
        const latest=readCollection();
        const index=prior?latest.findIndex(d=>same(d,prior)):-1;
        if(prior && index<0){
          if(record)editor(record,undefined,null);
          else gallery();
          status('That saved traveler changed in another tab.'+(record?' Save again to choose a new slot.':''));
          return;
        }
        if(record && latest.some(d=>same(d,record))){
          savedTraveler(record,lineup?record.name+' equipped.':'Already saved.');
          return;
        }
        if(!prior && latest.length>=limit){
          replace(record,latest);
          return;
        }
        if(!record)latest.splice(index,1);
        else if(prior)latest[index]=record;
        else latest.unshift(record);
        localStorage.setItem(savedKey,JSON.stringify(latest));
        saved=latest;
      }catch{
        if(record && !$('outfitEditor'))resumeDraft();
        status('Could not save changes in this browser. Check site storage or free up some space.');
        return;
      }
      if(record)savedTraveler(record,record.name+' saved.');
      else gallery(styles[seat]??0,'Saved copy removed.');
    }
    function replace(record,choices){
      unsaved??={design:record,baseline:null};
      page('Choose a slot','<div class="outfitConfirm"><p>All four slots are full. Which traveler should '+esc(record.name)+
        ' replace?</p><div class="outfitGrid">'+choices.map((d,i)=>tile(d,'replace',i)).join('')+
        '</div>'+button('outfitCancelReplace','Back to editing')+'</div>');
      $('outfitCancelReplace').onclick=resumeDraft;
      for(const b of m.querySelectorAll('[data-replace]')){
        const prior=choices[+b.dataset.replace];
        drawTile(b,prior);
        b.onclick=()=>confirmChange('Replace '+esc(prior.name)+'?','Save '+esc(record.name)+' in this slot? The previous saved copy will be removed.',
          'Replace',()=>commit(record,prior),()=>replace(record,choices));
      }
    }
    function exportDesign(design){
      const alive=page('Export '+esc(design.name),'<section class="outfitImport">'+
        '<label for="outfitText">Paste this JSON into Import in your other browser.</label>'+
        '<textarea id="outfitText" readonly rows="7" spellcheck="false"></textarea>'+
        '<div class="outfitFooter">'+button('outfitBack','Back')+button('outfitCopy','Copy JSON',true)+'</div></section>');
      const text=$('outfitText');
      const copy=shareable(design);
      text.value=identity(copy);
      if(copy.name!==design.name)status('The exported name is '+copy.name+'. Your saved traveler is unchanged.');
      $('outfitBack').onclick=()=>{gallery();window.CelestialControls.focusEntry($('outfitExportJSON'))};
      $('outfitCopy').onclick=async()=>{
        try{
          await navigator.clipboard.writeText(text.value);
          if(alive())status('Traveler JSON copied.');
        }catch{
          if(!alive())return;
          text.focus();text.select?.();
          status('Use Copy to copy the selected JSON.');
        }
      };
      window.CelestialControls.focusEntry($('outfitCopy'));
    }
    function importDesign(){
      const alive=page('Import traveler','<section class="outfitImport"><div class="outfitRow">'+
        '<p>Send this prompt with a character image to ChatGPT.</p>'+button('outfitCopy','Copy prompt')+'</div>'+
        '<label for="outfitText" id="outfitPromptLabel">Paste the JSON reply</label>'+
        '<textarea id="outfitText" rows="7" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>'+
        '<div class="outfitFooter">'+button('outfitBack','Back')+button('outfitCancel','Done')+
        button('outfitPreviewText','Preview',true)+'</div></section>');
      const text=$('outfitText'),done=$('outfitCancel'),preview=$('outfitPreviewText');
      let draft='';
      done.hidden=true;
      $('outfitBack').onclick=()=>gallery();
      $('outfitCopy').onclick=async()=>{
        try{
          await navigator.clipboard.writeText(promptText);
          if(alive())status('Prompt copied.');
        }catch{
          if(!alive() || text.readOnly)return;
          draft=text.value;
          text.value=promptText;
          text.readOnly=true;
          preview.hidden=true;
          done.hidden=false;
          $('outfitPromptLabel').textContent='Copy the selected prompt';
          text.focus();text.select?.();
        }
      };
      done.onclick=()=>{
        text.readOnly=false;
        text.value=draft;
        done.hidden=true;
        preview.hidden=false;
        $('outfitPromptLabel').textContent='Paste the JSON reply';
        text.focus();
      };
      preview.onclick=()=>{
        if(!alive() || text.readOnly)return;
        try{
          const input=text.value.trim().replace(/^```(?:json)?\s*([\s\S]*?)\s*```$/i,'$1');
          editor(validate(input),undefined,null);
        }catch(error){status(error.message);text.focus()}
      };
      text.focus();
    }
    function editor(initial,prior,baseline=initial){
      const alive=page(prior?'Edit traveler':'Create traveler','<div id="outfitEditor">'+
        '<div class="outfitLayout"><div class="outfitModel"><label for="outfitName">Name <span id="outfitLength"></span></label>'+
        '<input id="outfitName" autocomplete="off" spellcheck="false" placeholder="Traveler name">'+portrait+
        '</div><div class="outfitTools"><div id="outfitTabs" role="group" aria-label="Character features">'+
        '<button data-tab="hair">Hair &amp; skin</button><button data-tab="outfit">Outfit</button>'+
        '<button data-tab="accessory">Accessory</button></div><div id="outfitPanel"></div></div></div>'+
        '<div class="outfitFooter">'+button('outfitBack','Back')+'<div class="outfitRow">'+
        button('outfitRandom','Randomize')+button('outfitSave',lineup?'Save for '+esc(seatName(seat)):'Save',true)+'</div></div></div>');
      let design=initial;
      const name=$('outfitName');
      name.value=design.name;
      const repaint=animate($('outfitPortrait'),()=>design);
      // Keep raw names while typing. Validate the finished design on Save,
      // so a temporary blank or overlong name never costs the drawing.
      function remember(){
        if(!alive())return;
        const current={...design,name:name.value};
        unsaved=same(current,baseline)?null:{design:current,prior,baseline};
      }
      const features=window.TravelerEditor(initial,next=>{design=next;remember();repaint()});
      name.oninput=()=>{
        const length=[...name.value.trim().normalize('NFC')].length;
        $('outfitLength').textContent=length+' / 8';
        $('outfitLength').classList.toggle('over',length>8);
        remember();
        status('');
      };
      name.oninput();
      if(!prior && saved.length>=limit)status('All four slots are full. Choose a traveler to replace when you save.');
      $('outfitBack').onclick=()=>gallery(selection,unsaved?'Your draft stays here until you reload or close this tab.':'');
      $('outfitRandom').onclick=features.shuffle;
      $('outfitSave').onclick=()=>{
        if(!alive())return;
        try{
          const record=validate(identity({...design,name:name.value}));
          commit(record,prior);
        }catch(error){status(error.message);name.focus()}
      };
    }
    gallery();
  }
  return {open,restore,shareable};
})();
