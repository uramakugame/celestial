// Audio belongs to this browser. Never delay a roll for a download, or attach
// playback state to a saved journey or a room message.
const journeyAudio = (() => {
  // Start and duration in effects.mp3, plus optional playback rate and level.
  const clips = {
    // Trim the lead-in before each dice impact. The quieter, shorter wood
    // tap acknowledges other inputs while waiting for the actual outcome.
    roll: [.025, .693], reroll: [.84, .95], flip: [1.935, .676],
    tap: [2.735, .28, 1.45, .26],
    move: [2.7, .619], fall: [3.4, .991], hardFall: [4.5, 1.43],
    guardian: [6, 2.872], give: [8.9, 1.439], martyr: [10.4, 3.787],
    place: [14.3, 1.355], swap: [15.7, .67], take: [16.4, .475],
    leave: [16.9, .799], architect: [17.8, 1.064], beacon: [18.9, 2.413],
    awaken: [21.4, 2.28], quiet: [23.8, 2.17], clear: [26, 2.843],
    enlightenment: [28.9, 4.63], abyss: [33.6, 4.59],
    // The handoff uses the table's wood tap, paper brush and bell, respectively.
    turnEnd: [2.7, .619, .74, .74],
    turnPass: [16.9, .799, 1.27, .5],
    turnStart: [9.25, 1.075, .94, .64],
  };
  const byId = id => document.getElementById(id);
  const controls = document.querySelectorAll('.soundControl');
  const panel = byId('soundPanel');
  const mute = byId('muteSound');
  // Listen in an arc from the climb, through both thresholds, to the endings.
  const tracks = [
    ['journey', 'Origin', 'The journey begins'],
    ['light', 'Light', 'Light midpoint'],
    ['summit', 'Summit', 'At the Summit'],
    ['tension', 'Tension', 'Summit + Dark midpoint'],
    ['thresholds', 'Thresholds', 'Summit + Precipice'],
    ['undertone', 'Undertone', 'Light midpoint + Precipice'],
    ['balance', 'Balance', 'Light midpoint + Dark midpoint'],
    ['dark', 'Darkness', 'Dark midpoint'],
    ['precipice', 'Precipice', 'At the Precipice'],
    ['abyss', 'The Abyss', 'Falling into the Abyss'],
    ['enlightenment', 'Enlightenment', 'Reaching Enlightenment'],
  ];
  const picker = byId('previewTrack'), toggle = byId('previewToggle'), seek = byId('previewSeek');
  const previous = byId('previewPrevious'), next = byId('previewNext'), stop = byId('previewStop');
  const prefs = { music: 32, effects: 65, muted: false };
  const storageKey = 'celestial-sound';
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const name of ['music', 'effects']) {
      if (Number.isInteger(saved?.[name]) && saved[name] >= 0 && saved[name] <= 100)
        prefs[name] = saved[name];
    }
    prefs.muted = saved?.muted === true;
  } catch { /* Settings still work without storage. */ }

  let context, musicGain, effectsGain, music, score = null, originBellAt = null;
  let preview = null, progressTimer, scrubbing = false;
  const buffers = new Map();
  const offsets = new Map();
  const voices = new Set();
  const level = name => prefs.muted ? 0 : prefs[name] / 100;
  const theme = () => preview?.name ?? score ?? 'journey';
  function unavailable() {
    const notice = byId('soundNotice');
    notice.textContent = 'Some audio is unavailable. Play can continue.';
    notice.hidden = false;
  }
  async function decode(name) {
    try {
      const embedded = byId('embedded-' + name);
      const response = await fetch(embedded ? 'data:audio/mpeg;base64,' + embedded.textContent : name + '.mp3');
      if (!response.ok) throw Error('Audio unavailable');
      return await context.decodeAudioData(await response.arrayBuffer());
    } catch {
      unavailable();
      return null;
    }
  }
  function buffer(name) {
    const next = buffers.get(name) ?? decode(name);
    // A full-length decoded cue is much larger than its MP3. Keep the two
    // most recent themes for quick returns, plus the short effects.
    buffers.delete(name);
    buffers.set(name, next);
    const themes = [...buffers.keys()].filter(key => key !== 'effects');
    if (themes.length > 2) buffers.delete(themes[0]);
    return next;
  }
  function fade(node, value, seconds) {
    node.gain.setTargetAtTime(value, context.currentTime, seconds);
  }
  function prepareEffects() {
    if (context && level('effects')) buffer('effects');
  }
  function release(seconds) {
    if (!music) return;
    const { name, source, gain, started } = music;
    if (!music.preview && (score || preview))
      offsets.set(name, (context.currentTime - started) % source.buffer.duration);
    fade(gain, 0, seconds / 6);
    source.stop(context.currentTime + seconds);
    music = null;
  }
  async function mix(transition = .03) {
    if (!context) return;
    fade(effectsGain, level('effects'), .012);
    fade(musicGain, level('music') * (score || preview ? 1 : .6), transition);
    if (score) prepareEffects();
    const name = theme();
    const request = preview;
    const current = () => level('music') && !request?.paused && request === preview &&
      theme() === name && !(music?.name === name && music.preview === request);
    if (!current()) return;
    // Keep the old theme audible while loading. A newer move can supersede
    // this request before the decoder finishes.
    const track = await buffer(name);
    if (!current()) return;
    if (!track) {
      if (request) endPreview();
      return;
    }
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = track;
    source.loop = !request;
    gain.gain.value = 0;
    source.connect(gain).connect(musicGain);
    source.onended = () => {
      gain.disconnect();
      // A skipped, paused or superseded source may finish its fade later.
      if (request && music?.source === source && preview === request) advancePreview();
    };
    const jumping = request && music?.name === name;
    release(jumping ? .12 : 1.9);
    // Origin's first clear note starts 5.51 seconds into journey.mp3.
    // Skip just the quiet lead-in needed to meet the board reveal, including
    // any time spent fetching or decoding the track on a cold start.
    const freshStart = !request && originBellAt !== null;
    let offset = request ? request.offset : offsets.get(name) ?? 0;
    if (freshStart) {
      offset = (5.51 + (performance.now() - originBellAt) / 1000) % track.duration;
      originBellAt = null;
    }
    const now = context.currentTime;
    source.start(now, offset);
    fade(gain, 1, jumping || freshStart ? .035 : .42);
    music = { name, source, gain, started: now - offset, preview: request };
    if (request) {
      request.duration = track.duration;
      showPreview();
    }
  }
  function beginOpening(revealAt) {
    release(.42);
    offsets.clear();
    originBellAt = revealAt;
    score = 'journey';
    if (preview) endPreview();
    else mix();
  }
  function setJourney(name) {
    if (name === score) return;
    originBellAt = null;
    const changingScene = !name || !score;
    score = name;
    if (!score) offsets.clear();
    if (!preview) mix(changingScene ? .38 : .03);
  }

  // The player temporarily owns the music channel. Keep following the board
  // in setJourney, without changing any of its playback offsets while seeking.
  function elapsed() {
    return music?.preview === preview ? context.currentTime - music.started : preview.offset;
  }
  function clock(seconds) {
    return Math.floor(seconds / 60) + ':' + String(Math.floor(seconds % 60)).padStart(2, '0');
  }
  function showTime(time) {
    if (!scrubbing) seek.value = time;
    byId('previewElapsed').textContent = clock(time);
    seek.setAttribute('aria-valuetext', clock(time) + ' of ' + clock(preview?.duration || 0));
  }
  function progress() {
    if (!preview?.duration) return;
    const time = scrubbing ? seek.valueAsNumber : Math.min(elapsed(), preview.duration);
    showTime(time);
    if (scrubbing || preview.paused || music?.preview !== preview) return;
    const remaining = preview.duration - time;
    const upcoming = tracks[picker.selectedIndex + 1];
    if (remaining < 6 && upcoming && !buffers.has(upcoming[0])) buffer(upcoming[0]);
    if (remaining < 1.8) advancePreview();
  }
  function showPreview() {
    if (!picker) return;
    const i = picker.selectedIndex, silent = !level('music');
    byId('previewCount').textContent = (i + 1) + ' / ' + tracks.length;
    byId('previewDetail').textContent = silent ? (prefs.muted ? 'Unmute to listen' : 'Raise Music to listen')
      : preview && !preview.duration && !preview.paused ? 'Loading…' : tracks[i][2];
    toggle.textContent = !preview ? 'Play all' : preview.paused ? 'Resume' : 'Pause';
    toggle.disabled = picker.disabled = previous.disabled = next.disabled = silent;
    stop.hidden = byId('previewTimeline').hidden = !preview;
    seek.disabled = !preview?.duration;
    seek.max = preview?.duration || 1;
    byId('previewDuration').textContent = preview?.duration ? clock(preview.duration) : '–:––';
    showTime(preview ? elapsed() : 0);
    if (preview) positionPanel();
  }
  function startPreview(index, offset = 0, paused = false) {
    if (byId('opening').open || !context || !level('music')) return;
    clearInterval(progressTimer);
    scrubbing = false;
    picker.selectedIndex = index;
    const name = picker.value;
    preview = { name, offset, paused, duration: preview?.name === name ? preview.duration : 0 };
    showPreview();
    if (!paused) {
      mix(.25);
      progressTimer = setInterval(progress, 150);
    }
  }
  function pausePreview() {
    clearInterval(progressTimer);
    scrubbing = false;
    preview.offset = elapsed();
    preview.paused = true;
    release(.1);
    showPreview();
  }
  function endPreview() {
    if (!preview) return;
    clearInterval(progressTimer);
    preview = null;
    scrubbing = false;
    picker.selectedIndex = 0;
    showPreview();
    mix(.25);
  }
  function advancePreview() {
    if (picker.selectedIndex + 1 < tracks.length) startPreview(picker.selectedIndex + 1);
    else endPreview();
  }
  if (picker) {
    for (const [key, title] of tracks) picker.add(new Option(title, key));
    toggle.onclick = () => {
      if (preview && !preview.paused) pausePreview();
      else startPreview(picker.selectedIndex, preview?.offset);
    };
    previous.onclick = () => startPreview((picker.selectedIndex + tracks.length - 1) % tracks.length);
    next.onclick = () => startPreview((picker.selectedIndex + 1) % tracks.length);
    picker.onchange = () => startPreview(picker.selectedIndex);
    stop.onclick = endPreview;
    seek.oninput = () => {
      scrubbing = true;
      progress();
    };
    seek.onchange = () => {
      if (!preview) return;
      startPreview(picker.selectedIndex, Math.min(seek.valueAsNumber, preview.duration), preview.paused);
    };
  }
  // Try autoplay on arrival. If the browser requires a gesture, resume
  // the same context from that gesture without scheduling a second loop.
  function audioError(error) {
    if (error.name !== 'NotAllowedError') unavailable();
  }
  function unlock() {
    if (document.hidden) return;
    try {
      if (!context) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        context = new Audio();
        musicGain = context.createGain();
        effectsGain = context.createGain();
        musicGain.gain.value = 0;
        effectsGain.gain.value = level('effects');
        musicGain.connect(context.destination);
        effectsGain.connect(context.destination);
        mix();
      }
      if (context.state !== 'running') context.resume().catch(audioError);
    } catch (error) { audioError(error); }
  }
  function input(name, args, castIndex) {
    const cue = castCue(name, args, castIndex);
    if (cue) journeyAudio.play([cue]);
    else play(['tap']);
    // Only a dice cue replaces the sound of the confirmed action.
    return cue;
  }
  async function play(cues) {
    if (!cues.length || !context || document.hidden || !level('effects')) return;
    const requested = performance.now();
    const fx = await buffer('effects');
    const maxDelay = cues[0] === 'tap' ? 100 : 800;
    if (!fx || !level('effects') || document.hidden || performance.now() - requested > maxDelay) return;
    const now = context.currentTime;
    for (const [i, key] of cues.entries()) {
      if (!clips[key]) continue;
      // Origin supplies the opening bell. Keep the normal turn cue when
      // music is off and on every subsequent handoff.
      if (key === 'turnStart' && byId('opening').open && level('music')) continue;
      const [start, duration, rate = 1, volume = 1] = clips[key];
      const voice = context.createBufferSource();
      voice.buffer = fx;
      voice.playbackRate.value = rate;
      const gain = context.createGain();
      gain.gain.value = volume;
      voice.connect(gain).connect(effectsGain);
      voices.add(voice);
      voice.onended = () => {
        voices.delete(voice);
        gain.disconnect();
      };
      // Let a step or a fall land before the offering or rescue rings out.
      const delay = i === 0 ? 0 : key === 'guardian' || key === 'turnStart' ? .38 : .19;
      if (key === 'turnStart') {
        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(volume, now + delay + .023);
      }
      voice.start(now + delay, start + .055, duration - .055);
    }
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', e => {
    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) unlock();
  }, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!context) return;
      for (const voice of voices) voice.stop();
      context.suspend().catch(unavailable);
    } else if (context || level('music')) unlock();
  });

  function refresh() {
    if (preview && !preview.paused && !level('music')) pausePreview();
    else showPreview();
    document.body.classList.toggle('silent', !level('music') && !level('effects'));
    mute.setAttribute('aria-pressed', prefs.muted);
    mute.textContent = prefs.muted ? 'Unmute' : 'Mute all';
    for (const channel of ['music', 'effects']) {
      const slider = byId(channel + 'Volume');
      slider.value = prefs[channel];
      slider.setAttribute('aria-valuetext', prefs[channel] + '%');
      slider.labels[0].querySelector('output').textContent = prefs[channel] + '%';
    }
  }
  function update() {
    refresh();
    mix();
    try { localStorage.setItem(storageKey, JSON.stringify(prefs)); } catch {}
  }
  for (const channel of ['music', 'effects']) {
    const slider = byId(channel + 'Volume');
    slider.oninput = () => {
      prefs[channel] = slider.valueAsNumber;
      update();
    };
  }
  byId('effectsVolume').onchange = () => play(['move']);
  mute.onclick = () => {
    prefs.muted = !prefs.muted;
    update();
  };
  for (const button of controls) {
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M3 9h4l5-4v14l-5-4H3Z"/><path class="on" d="M16 8.5a5 5 0 0 1 0 7M19 5.5a9.2 9.2 0 0 1 0 13"/>' +
      '<path class="off" d="m16 9 6 6m-6 0 6-6"/></svg>';
  }
  function positionPanel() {
    if (!panel.matches(':popover-open')) return;
    const trigger = [...controls].find(b => b.getClientRects().length);
    if (!trigger) return;
    const { right, bottom } = trigger.getBoundingClientRect();
    panel.style.left = Math.max(12, Math.min(right, innerWidth - 12) - panel.offsetWidth) + 'px';
    panel.style.top = Math.max(8, Math.min(bottom + 6, innerHeight - panel.offsetHeight - 8)) + 'px';
  }
  panel.addEventListener('beforetoggle', event => {
    // Hidden popovers measure zero. Start inside the viewport, then anchor
    // to the visible speaker before the first paint with real dimensions.
    if (event.newState === 'open') {
      panel.style.left = panel.style.top = '';
      requestAnimationFrame(positionPanel);
    } else endPreview();
  });
  window.addEventListener('resize', positionPanel);
  refresh();
  if (level('music')) unlock();
  return { input, play, setJourney, beginOpening, prepareEffects };
})();
