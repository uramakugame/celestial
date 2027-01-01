// Render real controls at the requested CSS viewport. The stage is its own
// copy of the game, with no storage access, lobby boot, audio, or transport.
window.CelestialShowcase = (() => {
  const channel = 'celestial-ui';
  const isStage = typeof location !== 'undefined' && location.search === '?preview=1' &&
    location.hash === '#showcase-stage' && !!window.parent && window.parent !== window;
  const longNames = ['Alexandria Winters','Christopher Brooks','Wilhelmina Meadows','Maximilian Bridges'];
  let shell;
  const handoffScenes = new Set(['give','give-reply','room-gift','shepherd-ask',
    'shepherd-reply','shepherd-choice','room-request']);
  function present(id, role, long = false, hands) {
    if (!journeyPreview || !localPlayEnabled) return;
    const sample = window.showcaseCases.find(item => item.id === id);
    const view = sample?.views.find(item => !role || item.id === role);
    if (!view) throw Error('Unknown showcase scene');
    closeDialog();
    if (window.JourneyPause.active()) $('wayRoom').click();
    clearTimeout(handoffTimer);
    document.body.classList.toggle('roomSample',sample.group === 'Multiplayer');
    online = session = sending = null;
    // On first load the stage has no board or caption elements to clear.
    if (!mainTable.hidden) {
      window.Skyward.release();
      window.CelestialWorld.resetRehearsal();
    }
    practice = {showcase:true};
    historyStack = [];
    openingPending = false;
    architectPick = null;
    fresh(long ? longNames : defaults(4));
    window.CelestialWorld.setView(true);
    showTable();
    view.run(handoffScenes.has(id) ? guideHandoffs.find(pair => pair.id === hands) : undefined);
    historyStack = [];
  }

  // A sample decision settles on the isolated board, using the game rules.
  // A new perspective always starts back at the same pending decision.
  function respond(name, args) {
    const prompt = online.match.prompt;
    let settle;
    if (!prompt && ['catchFall','fall'].includes(name)) settle = () => commands[name](...args);
    else if (prompt && ['respond','withdraw'].includes(name)) {
      const {kind,to,guide,shepherd} = prompt;
      if (name === 'respond' && args[0]) {
        if (kind === 'gift') settle = () => commands.give(to, guide, shepherd);
        if (kind === 'request') settle = () => commands.requestGuide(to, args[1]);
        if (kind === 'martyr') settle = () => commands.offer(to, guide);
      } else if (kind === 'martyr') settle = () => commands.cancelMove(name === 'respond');
    } else return;
    closeDialog();
    online = session = sending = null;
    if (settle) changeState(settle,null,true);
    else render();
  }

  const shortcuts = {'[':'previous',']':'next',r:'reset',Escape:'exit'};
  function bootStage() {
    document.body.classList.add('showcaseStage');
    const send = (type, detail) => window.parent.postMessage({channel,type,detail},'*');
    window.addEventListener('keydown', e => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input,select,textarea')) return;
      const key = shortcuts[e.key];
      if (!key || (key === 'exit' && (m.open || architectPick))) return;
      e.stopImmediatePropagation();
      e.preventDefault();
      send('shortcut',key);
    },true);
    window.addEventListener('message',e => {
      if (e.source !== window.parent || e.data?.channel !== channel || e.data.type !== 'show') return;
      const {id, role, long, hands, serial} = e.data;
      try {
        present(id,role,long,hands);
        send('shown',serial);
      } catch (error) {
        console.error('Cannot preview',id,role,error);
        send('error',serial);
      }
    });
    send('ready');
  }

  const devices = [
    ['Fit panel',0,0], ['Small phone',375,667], ['iPhone 14',390,844],
    ['Landscape',844,390], ['Tablet',768,1024], ['Laptop',1440,900], ['Desktop',1920,1080],
  ];
  const symbols = {
    menu:'M3 5h18M3 12h18M3 19h18',previous:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',
    reset:'M4 10a8 8 0 1 1 1 7M4 4v6h6',exit:'m6 6 12 12M6 18 18 6',
    search:'M16 16l5 5M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0',
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
    restore:'M4 9h5V4m6 0v5h5M9 20v-5H4m16 0h-5v5',
  };
  const icon = name => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+symbols[name]+'"/></svg>';
  const tool = (id,label,text='') => '<button type="button" data-tool="'+id+'" aria-label="'+label+'">'+
    icon(id)+text+'</button>';
  function open(initial, viewpoint, initialHands) {
    if (shell || isStage || !localPlayEnabled || session || online || lesson) return;
    const samples = window.showcaseCases;
    const initialScene = samples.find(item => item.id === initial) || samples[0];
    let current = initialScene, view, ready = false, serial = 0, filtered = samples;
    const direct = journeyPreview && /^#showcase(?:\/|$)/.test(location.hash);
    const previousFocus = document.activeElement;
    const boardVisible = !mainTable.hidden;
    const panel = shell = document.createElement('dialog');
    panel.id = 'uiShowcase';
    panel.setAttribute('aria-label','UI Showcase');
    panel.innerHTML = `
      <div class="scShade"></div>
      <aside>
        <div class="scBrand"><svg aria-hidden="true" viewBox="0 0 50 50"><use href="#compass"/></svg>UI Showcase</div>
        <label class="scSearch">${icon('search')}<input type="search" placeholder="Search scenes" aria-label="Search scenes" autocomplete="off"></label>
        <nav aria-label="Scenes"></nav>
        <div class="scHints"><kbd>[</kbd><kbd>]</kbd> Browse <kbd>R</kbd> Reset</div>
      </aside>
      <div class="scMain">
        <div class="scTop">
          ${tool('menu','Toggle scene list')}${tool('previous','Previous scene')}${tool('next','Next scene')}
          <div class="scTitle" aria-live="polite"><small></small><strong></strong></div>
          ${tool('reset','Reset scene','<span>Reset</span>')}${tool('expand','Expand preview')}${tool('exit','Exit showcase')}
        </div>
        <div class="scViewport"><iframe title="Interactive game preview" sandbox="allow-scripts"></iframe><div class="scStatus" role="status">Preparing the board…</div></div>
        <div class="scBar">
          <div class="scRoles" role="group" aria-label="Player perspective"></div>
          <select class="scSituation" hidden></select>
          <select class="scHands" aria-label="Guide hands · sender to recipient" hidden>${guideHandoffs.map(pair =>
            '<option value="'+pair.id+'">'+pair.sender+' → '+pair.recipient+'</option>').join('')}</select>
          <div class="scSettings">
            <label class="scNames"><input type="checkbox"> Long names</label>
            <select aria-label="Preview size">${devices.map(([title,w,h],i) => '<option value="'+i+'">'+title+(w?' · '+w+' × '+h:'')+'</option>').join('')}</select>
            <output></output>
          </div>
        </div>
      </div>${tool('restore','Show controls')}`;
    const $s = sel => panel.querySelector(sel);
    const frame = $s('iframe'), viewport = $s('.scViewport'), status = $s('.scStatus');
    const names = $s('.scNames input'), size = $s('.scSettings select'), nav = $s('nav'), search = $s('input[type=search]');
    const hands = $s('.scHands');
    const situation = $s('.scSituation');
    if (guideHandoffs.some(pair => pair.id === initialHands)) hands.value = initialHands;
    const compact = matchMedia('(max-width: 940px), (max-height: 500px)');
    const listeners = new AbortController();
    const events = {signal:listeners.signal};
    function drawer(visible) {
      panel.classList.toggle('scBrowse',visible);
      $s('aside').inert = !visible;
      $s('[data-tool="menu"]').setAttribute('aria-expanded',String(visible));
      $s('.scMain').inert = visible && compact.matches;
      if (visible) nav.querySelector('[aria-current]')?.scrollIntoView({block:'nearest'});
    }
    function resize() {
      const [,w,h] = devices[size.value];
      const x = viewport.clientWidth, y = viewport.clientHeight;
      if (!x || !y) return;
      const scale = w ? Math.min(1,x/w,y/h) : 1;
      frame.style.width = (w || x)+'px';
      frame.style.height = (h || y)+'px';
      frame.style.transform = 'translate(-50%,-50%) scale('+scale+')';
      $s('output').textContent = w ? Math.round(100*scale)+'%' : x+' × '+y;
    }
    const observer = new ResizeObserver(resize);
    function sendScene() {
      if (!ready) return;
      frame.contentWindow.postMessage({channel,type:'show',id:current.id,role:view.id,long:names.checked,
        hands:hands.hidden ? undefined : hands.value,serial:++serial},'*');
    }
    function list() {
      const query = search.value.trim().toLowerCase();
      filtered = samples.filter(item => [item.title,item.group,item.id,...item.views.map(v=>v.label)].join(' ').toLowerCase().includes(query));
      nav.replaceChildren();
      let group;
      for (const item of filtered) {
        if (group !== item.group) {
          const header = document.createElement('h3');
          header.textContent = group = item.group;
          nav.append(header);
        }
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = item.title;
        button.dataset.id = item.id;
        button.onclick = () => select(item);
        if (item === current) button.setAttribute('aria-current','true');
        nav.append(button);
      }
      if (!filtered.length) nav.innerHTML='<p>No matching scenes</p>';
    }
    function select(item, role) {
      current = item;
      view = item.views.find(v => v.id === role) || item.views[0];
      $s('.scTitle small').textContent = item.group === 'Multiplayer' ? 'Multiplayer preview' : item.group;
      $s('.scTitle strong').textContent = item.title;
      nav.querySelector('[aria-current]')?.removeAttribute('aria-current');
      const active = nav.querySelector('[data-id="'+item.id+'"]');
      active?.setAttribute('aria-current','true');
      active?.scrollIntoView({block:'nearest'});
      if (compact.matches) drawer(false);
      const roles = $s('.scRoles');
      roles.replaceChildren();
      situation.hidden = !item.viewLabel;
      if (item.viewLabel) {
        if (situation.dataset.scene !== item.id) {
          situation.dataset.scene = item.id;
          situation.setAttribute('aria-label', item.viewLabel);
          situation.replaceChildren(...item.views.map(v => new Option(v.label,v.id)));
        }
        situation.value = view.id;
      }
      roles.hidden = !!item.viewLabel || item.views.length === 1;
      for (const v of roles.hidden ? [] : item.views) {
        const button = document.createElement('button');
        button.textContent = v.label;
        button.type = 'button';
        button.setAttribute('aria-pressed',String(v === view));
        button.onclick = () => select(item,v.id);
        roles.append(button);
      }
      hands.hidden = !handoffScenes.has(item.id);
      if (direct) {
        const handPath = !hands.hidden && hands.selectedIndex > 0 ? '/'+hands.value : '';
        const rolePath = roles.hidden && !handPath && view === item.views[0] ? '' : '/'+view.id;
        history.replaceState(null,'','#showcase/'+item.id+rolePath+handPath);
      }
      sendScene();
    }
    function expand(expanded) {
      panel.classList.toggle('scExpanded',expanded);
      if (expanded) frame.focus();
      else window.CelestialControls.focusEntry($s('[data-tool="expand"]'));
    }
    function action(key) {
      if (key === 'exit') {
        if (panel.classList.contains('scExpanded')) return expand(false);
        if (compact.matches && panel.classList.contains('scBrowse')) return drawer(false);
        observer.disconnect();
        listeners.abort();
        panel.close();
        panel.remove();
        shell = null;
        if (direct) {
          history.replaceState(null,'',location.pathname+location.search);
          load();
        } else {
          mainTable.hidden = !boardVisible;
          window.CelestialWorld.layout();
          previousFocus?.focus?.({preventScroll:true});
        }
      } else if (key === 'reset') sendScene();
      else if (key === 'expand' || key === 'restore') expand(key==='expand');
      else if (key === 'menu') {
        const visible = !panel.classList.contains('scBrowse');
        drawer(visible);
        if (visible) search.focus();
      } else if (key === 'next' || key === 'previous') {
        const i = filtered.indexOf(current), n = filtered.length;
        if (n) select(filtered[key === 'next' ? (i+1)%n : (i<=0 ? n : i)-1],view.id);
      }
    }
    for (const b of panel.querySelectorAll('[data-tool]')) b.onclick = () => action(b.dataset.tool);
    panel.oncancel = e => {e.preventDefault(); action('exit');};
    $s('.scShade').onclick = () => drawer(false);
    search.oninput = list;
    names.onchange = sendScene;
    situation.onchange = () => select(current,situation.value);
    hands.onchange = () => select(current,view.id);
    size.onchange = resize;
    compact.addEventListener('change',()=>drawer(!compact.matches),events);
    window.addEventListener('keydown',e=>{
      e.stopImmediatePropagation();
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target === search) {
        if (e.key === 'Enter' && filtered.length) { e.preventDefault(); select(filtered[0]); frame.focus(); }
        if (e.key !== 'Escape' || search.value) return;
      }
      if (Object.hasOwn(shortcuts,e.key)) { e.preventDefault(); action(shortcuts[e.key]); }
    },{...events,capture:true});
    window.addEventListener('message',e=>{
      if (e.source !== frame.contentWindow || e.data?.channel !== channel) return;
      const {type,detail} = e.data;
      if (type === 'ready') { ready=true; sendScene(); }
      else if (type === 'shortcut' && Object.values(shortcuts).includes(detail)) action(detail);
      else if (detail === serial && type === 'shown') status.hidden = true;
      else if (detail === serial && type === 'error') {
        status.hidden = false;
        status.textContent = 'This scene couldn’t load. Reset it or choose another.';
      }
    },events);
    const url = new URL(location.href);
    url.search = '?preview=1';
    url.hash = 'showcase-stage';
    frame.src = url.href;
    // Pause painting the original board while keeping its open menu and state.
    mainTable.hidden = true;
    document.body.append(panel);
    list();
    drawer(!compact.matches);
    panel.showModal();
    select(current,viewpoint);
    observer.observe(viewport);
    resize();
    window.CelestialControls.focusEntry($s('[data-tool="menu"]'));
  }
  function start() {
    if (isStage) bootStage();
    else if (journeyPreview && localPlayEnabled && /^#showcase(?:\/|$)/.test(location.hash)) {
      // A direct link must never boot a saved room under the viewer.
      const [, id, role, hands] = location.hash.split('/');
      open(id,role,hands);
    } else return false;
    return true;
  }
  return {open,isStage,start,present,respond};
})();
