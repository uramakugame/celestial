// Audio belongs to this browser. Never delay a roll for a download, or attach
// playback state to a saved journey or a room message.
const journeyAudio = (() => {
  // Start and duration in effects.mp3, plus optional playback rate and level.
  const clips = {
    roll: [0, .718], reroll: [.8, .99], flip: [1.9, .711],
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

  let context, musicGain, effectsGain, music, score = null;
  const buffers = new Map();
  const offsets = new Map();
  const voices = new Set();
  const level = name => prefs.muted ? 0 : prefs[name] / 100;
  const theme = () => score ?? 'journey';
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
  function release(seconds) {
    if (!music) return;
    const { name, source, gain, started } = music;
    if (score) offsets.set(name, (context.currentTime - started) % source.buffer.duration);
    fade(gain, 0, seconds / 6);
    source.stop(context.currentTime + seconds);
    music = null;
  }
  async function mix(transition = .03) {
    if (!context) return;
    fade(effectsGain, level('effects'), .012);
    // Home, the lobby and the opening share the board's Origin loop. Lift
    // the music in place so the first phrase continues across the reveal.
    fade(musicGain, level('music') * (score ? 1 : .6), transition);
    if (score && level('effects')) buffer('effects');
    const name = theme();
    if (!level('music') || music?.name === name) return;
    // Keep the old theme audible while loading. A newer move can supersede
    // this request before the decoder finishes.
    const track = await buffer(name);
    if (!track || theme() !== name || music?.name === name || !level('music')) return;
    const source = context.createBufferSource(), gain = context.createGain();
    source.buffer = track;
    source.loop = true;
    gain.gain.value = 0;
    source.connect(gain).connect(musicGain);
    source.onended = () => gain.disconnect();
    release(1.9);
    const offset = offsets.get(name) ?? 0;
    const now = context.currentTime;
    source.start(now, offset);
    fade(gain, 1, .42);
    music = { name, source, gain, started: now - offset };
  }
  function setJourney(name) {
    if (name === score) return;
    const changingScene = !name || !score;
    score = name;
    if (!score) offsets.clear();
    mix(changingScene ? .38 : .03);
  }
  // An invitation can open before the first gesture. Unlock in the gesture
  // itself, including keyboard play, never by waiting for a room reply.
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
      if (context.state !== 'running') context.resume().catch(unavailable);
    } catch { unavailable(); }
  }
  async function play(cues) {
    if (!cues.length || !context || document.hidden || !level('effects')) return;
    const requested = performance.now();
    const fx = await buffer('effects');
    if (!fx || !level('effects') || document.hidden || performance.now() - requested > 800) return;
    const now = context.currentTime;
    for (const [i, key] of cues.entries()) {
      if (!clips[key]) continue;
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
    if (!context) return;
    if (document.hidden) {
      for (const voice of voices) voice.stop();
      context.suspend().catch(unavailable);
    } else unlock();
  });

  function refresh() {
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
    }
  });
  window.addEventListener('resize', positionPanel);
  refresh();
  return { play, setJourney };
})();
