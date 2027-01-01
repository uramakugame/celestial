// Audio belongs to this browser. Never delay a roll for a download, or attach
// playback state to a saved journey or a room message.
const journeyAudio = (() => {
  if (globalThis.window?.CelestialShowcase?.isStage) {
    const silent = () => {};
    return {input:silent, play:silent, setJourney:silent, beginOpening:silent, cueAscent:silent, prepareEffects:silent};
  }
  // Audible start and duration in effects.mp3, then optional rate and level.
  // The original clips have 55 ms of lead-in trimmed here. Guide transfers
  // start in a separate section so their soft attacks play in full.
  const transfer = (offset, duration) => [38.348 + offset, duration];
  // Four soft stone contacts, alternating feet. Auditioning a sound never
  // advances the stride on the board.
  const footfalls = [57.660, 58.210, 58.760, 59.310].map(start => [start, .365]);
  let nextFoot = 0, previewFoot = 0;
  const clips = {
    roll: [.080, .638], reroll: [.895, .895], flip: [1.99, .621],
    tap: [2.79, .225, 1.45, .26],
    fall: [3.455, .936], hardFall: [4.555, 1.375],
    // Short cuts from the same two falls. The fifth field is the time
    // from the cut to its audible strike, used to align it with contact.
    fallAir: [3.455, .355, 1, .83],
    fallStep: [4.099, .238, 1, .90, .028],
    fallImpact: [3.767, .335, 1, 1, .083],
    hardFallStep: [4.795, .302, 1, .70, .040],
    hardFallImpact: [5.045, .885, 1, 1, .088],
    guardian: [6.055, 2.817],
    // A shorter, lighter echo of the Guardian's rescue for a watching jewel.
    guideCatch: [6.058, 1.70, 1.34, .53],
    give: transfer(0, 1.8), martyr: transfer(2, 2.7), place: transfer(4.9, 1.9),
    swap: transfer(7, 1.75), take: transfer(8.95, 1.6), leave: transfer(10.75, 1.72),
    shepherdSend: transfer(12.6, 2.48), shepherdReceive: transfer(15.3, 2.66),
    // Two damped stone contacts. Swapping Paths keeps its original clip.
    architectSelect: [56.553, .310], architectDeselect: [57.113, .250],
    architect: [17.855, 1.009], beacon: [18.955, 2.358],
    // Only the air at the head of Quiet Skies and the tail after a Hard Fall.
    // The keeper's horn belongs to Keep watch, never to a change of flame.
    ignite: [26.405, .960, 1.14, .77], extinguish: [5.335, .540, .71, .60],
    awaken: [21.455, 2.225], quiet: [23.855, 2.115], clear: [26.055, 2.788],
    enlightenment: [28.955, 4.575], abyss: [33.655, 4.535],
    // The handoff uses the table's wood tap, paper brush and bell, respectively.
    turnEnd: [2.755, .564, .74, .74],
    turnPass: [16.955, .744, 1.27, .5],
    turnStart: [9.305, 1.02, .94, .64],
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
  const effectPicker = byId('effectPicker'), effectPlay = byId('effectPlay'), effectStop = byId('effectStop');
  const effectPrevious = byId('effectPrevious'), effectNext = byId('effectNext');
  // The last five entries are the paired cues heard in a single game action.
  // Preview keys point to the same slices, levels and delays as live play.
  const samples = [
    ['roll', 'Roll dice', 'The first roll of a turn.'],
    ['reroll', 'Reroll', 'Roll one die or both again.'],
    ['flip', 'Flip', 'The Alchemist turns a die over.'],
    ['tap', 'Table tap', 'Acknowledge an action in a room.'],
    ['move', 'Move', 'A traveler sets out for another Path.'],
    ['fall', 'Fall', 'Dark wins and a traveler falls.'],
    ['hardFall', 'Hard Fall', 'A natural Dark six forces a longer fall.'],
    ['guardian', 'The Guardian', 'A traveler sends the Guardian to break a fall.'],
    ['guideCatch', 'Guide catch', 'A waiting Guide breaks a fall in Darkness.'],
    ['give', 'Give a Guide', 'Pass a Guide to another traveler on your Path.'],
    ['martyr', 'The Martyr', 'Another traveler offers the Martyr.'],
    ['place', 'Offer a Guide', 'A Guide begins watching a Light Path.'],
    ['swap', 'Swap Guides', 'Exchange a companion for a watching Guide.'],
    ['take', 'Take a Guide', 'A waiting Guide joins a traveler.'],
    ['leave', 'Leave a Guide', 'A companion stays on a Dark Path.'],
    ['shepherdSend', 'Shepherd · Send', 'The Shepherd sends a companion to another traveler.'],
    ['shepherdReceive', 'Shepherd · Receive', 'A Guide answers the Shepherd’s call.'],
    ['architectSelect', 'Architect · Select Path', 'The Architect selects the first Path.'],
    ['architectDeselect', 'Architect · Deselect Path', 'The Architect releases the selected Path.'],
    ['architect', 'The Architect', 'Two revealed Paths trade places.'],
    ['beacon', 'Keep watch', 'Stay at the Beacon to keep the fire lit.'],
    ['ignite', 'The Beacon · Light', 'The first traveler able to keep watch lights the flame.'],
    ['extinguish', 'The Beacon · Extinguish', 'The flame goes out when no one can keep watch.'],
    ['awaken', 'Awaken a Celestial', 'A new star lights up in the sky.'],
    ['quiet', 'Quiet a Celestial', 'A revealed star fades.'],
    ['clear', 'Quiet Skies', 'Double ones turn all Celestials face down.'],
    ['enlightenment', 'Enlightenment', 'A traveler rises from the Summit.'],
    ['abyss', 'The Abyss', 'A traveler falls from the Precipice.'],
    ['turnEnd', 'End turn', 'Your turn closes.'],
    ['turnPass', 'Pass the turn', 'The next traveler takes over.'],
    ['turnStart', 'Start turn', 'The bell marks your turn.'],
    ['fall+guardian', 'Fall + Guardian', 'Hear the fall and rescue together.'],
    ['hardFall+guardian', 'Hard Fall + Guardian', 'Hear the longer fall and rescue together.'],
    ['move+place', 'Move + offer', 'Two steps. The Guide is offered on the second landing.'],
    ['move+martyr', 'Move + Martyr', 'Two steps. The Martyr arrives on the second landing.'],
    ['turnEnd+turnStart', 'Turn handoff', 'The end of one turn and the next bell.'],
  ];
  // Keep the original mix for browsers with only the two channel settings.
  const volumes = ['master', 'music', 'effects'];
  const prefs = { master: 100, music: 32, effects: 65, muted: false };
  const storageKey = 'celestial-sound';
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    for (const name of volumes) {
      if (Number.isInteger(saved?.[name]) && saved[name] >= 0 && saved[name] <= 100)
        prefs[name] = saved[name];
    }
    prefs.muted = saved?.muted === true;
  } catch { /* Settings still work without storage. */ }

  let context, musicGain, effectsGain, music, score = null, originBellAt = null;
  let preview = null, progressTimer, scrubbing = false;
  let audition = null, effectGeneration = 0;
  let ascentCue = null;
  const buffers = new Map();
  const offsets = new Map();
  const voices = new Set();
  const level = name => prefs.muted ? 0 : (prefs.master / 100) * (prefs[name] / 100);
  const silentHint = channel => prefs.muted ? 'Unmute to listen'
    : 'Raise ' + (prefs.master ? channel : 'Master') + ' to listen';
  const theme = () => preview?.name ?? score ?? 'journey';
  const unavailable = new Set();
  function audioStatus(name, failed) {
    if (failed) unavailable.add(name);
    else if (!unavailable.delete(name)) return;
    const notice = byId('soundNotice');
    notice.hidden = !unavailable.size;
    notice.textContent = notice.hidden ? '' : 'Some audio is unavailable. Play can continue.';
  }
  async function decode(name) {
    const embedded = byId('embedded-' + name);
    const response = await fetch(embedded ? 'data:audio/mpeg;base64,' + embedded.textContent : name + '.mp3');
    if (!response.ok) throw Error('Audio unavailable');
    return context.decodeAudioData(await response.arrayBuffer());
  }
  function buffer(name) {
    let next = buffers.get(name);
    if (!next) {
      next = decode(name).then(track => {
        audioStatus(name, false);
        return track;
      }, () => {
        // Drop the missed cues. The next action or preview can try again.
        if (buffers.get(name) === next) buffers.delete(name);
        audioStatus(name, true);
        return null;
      });
    }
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
    fade(musicGain, audition ? 0 : level('music') * (score || preview ? 1 : .6), audition ? .008 : transition);
    // Ending a failed audition restores the mix without immediately retrying.
    if (score && !unavailable.has('effects')) prepareEffects();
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
    } else if (!request && name === 'enlightenment' && ascentCue) {
      // First clear attack in enlightenment.mp3. Seek past the quiet lead-in
      // and any decode delay, measured on this viewer's running animation.
      const elapsed = ascentCue.elapsed();
      if (elapsed !== null) offset = Math.max(0, 2.42 + (elapsed - ascentCue.liftAt) / 1000) % track.duration;
      ascentCue = null;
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
  function cueAscent(liftAt, elapsed) {
    if (score !== 'enlightenment' || preview) return;
    if (music?.name === score) release(.25);
    offsets.delete(score);
    ascentCue = { liftAt, elapsed };
    mix();
  }
  function beginOpening(revealAt) {
    ascentCue = null;
    release(.42);
    offsets.clear();
    originBellAt = revealAt;
    score = 'journey';
    if (preview) endPreview();
    else mix();
  }
  function setJourney(name) {
    if (name === score) return;
    ascentCue = null;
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
    byId('previewDetail').textContent = silent ? silentHint('Music')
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
    endAudition();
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
    if (error.name !== 'NotAllowedError') audioStatus('context', true);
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
      if (context.state === 'running') audioStatus('context', false);
      else context.resume().then(() => {
        if (context.state === 'running') audioStatus('context', false);
      }).catch(audioError);
    } catch (error) { audioError(error); }
  }
  function input(name, args, castIndex) {
    const cue = castCue(name, args, castIndex);
    if (cue) journeyAudio.play([cue]);
    else play(['tap']);
    // Only a dice cue replaces the sound of the confirmed action.
    return cue;
  }
  async function play(cues,impactAt=null) {
    if (audition || !cues.length || !context || document.hidden || !level('effects')) return;
    const generation = effectGeneration;
    const requested = performance.now();
    const fx = await buffer('effects');
    const maxDelay = cues[0] === 'tap' ? 100 : 800;
    if (generation !== effectGeneration || !fx || !level('effects') || document.hidden ||
        performance.now() - requested > maxDelay) return;
    if(impactAt!==null && performance.now()>impactAt+170)return;
    playClips(cues, fx, null, impactAt);
  }
  function playClips(cues, fx, sample = null, impactAt = null) {
    const now = context.currentTime;
    for (const [i, key] of cues.entries()) {
      const clip = key === 'move'
        ? footfalls[(sample ? previewFoot++ : nextFoot++) % footfalls.length]
        : clips[key];
      if (!clip) continue;
      // Origin supplies the opening bell. Keep the normal turn cue when
      // music is off and on every subsequent handoff.
      if (key === 'turnStart' && byId('opening').open && level('music')) continue;
      const [start, duration, rate = 1, volume = 1, attack = 0] = clip;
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
        if (sample && sample === audition && --sample.remaining === 0) showEffect();
      };
      // Paired offer previews use the default two-hop interval. Live steps
      // are triggered individually by each landing on the board.
      const delay = impactAt!==null ? Math.max(0,(impactAt-performance.now())/1000-attack)
        : i === 0 ? 0 : key === 'guardian' || key === 'turnStart' ? .38 : .545;
      if (attack || key==='fallAir') {
        const at=now+delay;
        gain.gain.setValueAtTime(0,at);
        const finalImpact = key === 'fallImpact' || key === 'hardFallImpact';
        gain.gain.linearRampToValueAtTime(volume, at + (finalImpact ? .060 : .012));
        gain.gain.setValueAtTime(volume,at+duration-.108);
        gain.gain.linearRampToValueAtTime(0,at+duration-.005);
      } else if (key === 'guideCatch') {
        const at=now+delay;
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(volume,at+.022);
        gain.gain.setValueAtTime(volume,at+.46);
        gain.gain.linearRampToValueAtTime(0,at+duration/rate-.005);
      } else if (key === 'ignite' || key === 'extinguish') {
        const at=now+delay, length=duration/rate;
        gain.gain.setValueAtTime(0,at);
        gain.gain.linearRampToValueAtTime(volume,at+(key==='ignite'?.035:.055));
        gain.gain.setValueAtTime(volume,at+length*.48);
        gain.gain.linearRampToValueAtTime(0,at+length-.005);
      } else if (key === 'architectSelect' || key === 'architectDeselect') {
        // Taper the last traces of the impact before the next selection.
        const at = now + delay, length = duration / rate;
        gain.gain.setValueAtTime(0, at);
        gain.gain.linearRampToValueAtTime(volume, at + .008);
        gain.gain.setValueAtTime(volume, at + .04);
        gain.gain.linearRampToValueAtTime(0, at + length - .004);
      } else if (key === 'turnStart') {
        gain.gain.setValueAtTime(0, now + delay);
        gain.gain.linearRampToValueAtTime(volume, now + delay + .023);
      }
      voice.start(now + delay, start, duration);
    }
  }
  function stopVoices() {
    for (const voice of voices) voice.stop();
    voices.clear();
  }
  function showEffect() {
    if (!effectPicker) return;
    const i = effectPicker.selectedIndex;
    const silent = !level('effects');
    byId('effectCount').textContent = (i + 1) + ' / ' + samples.length;
    byId('effectDetail').textContent = silent ? silentHint('Effects') + '.'
      : audition?.loading ? 'Loading…' : samples[i][2];
    effectPlay.textContent = audition ? 'Replay' : 'Play';
    effectPlay.disabled = effectPrevious.disabled = effectNext.disabled = effectPicker.disabled = silent;
    effectPlay.classList.toggle('playing', !!audition?.remaining && !audition.loading);
    effectStop.hidden = !audition;
  }
  async function listen(index) {
    if (document.hidden || byId('opening').open || !level('effects')) return;
    unlock();
    if (!context) return;
    const cues = samples[index][0].split('+');
    effectPicker.selectedIndex = index;
    const sample = audition = { loading: true, remaining: cues.length };
    effectGeneration++;
    stopVoices();
    if (preview) endPreview();
    else mix();
    showEffect();
    positionPanel();
    const fx = await buffer('effects');
    // Another choice, closing the panel, or muting supersedes a pending decode.
    if (audition !== sample) return;
    if (!fx || !level('effects') || document.hidden) return endAudition();
    sample.loading = false;
    showEffect();
    playClips(cues, fx, sample);
  }
  function endAudition() {
    if (!audition) return;
    audition = null;
    stopVoices();
    showEffect();
    mix(.08);
  }
  if (effectPicker) {
    for (const [key, title] of samples) effectPicker.append(new Option(title, key));
    effectPicker.selectedIndex = 0;
    effectPicker.onchange = effectPlay.onclick = () => listen(effectPicker.selectedIndex);
    effectPrevious.onclick = () => listen((effectPicker.selectedIndex + samples.length - 1) % samples.length);
    effectNext.onclick = () => listen((effectPicker.selectedIndex + 1) % samples.length);
    effectStop.onclick = endAudition;
  }
  document.addEventListener('pointerdown', unlock, true);
  document.addEventListener('click', unlock, true);
  document.addEventListener('keydown', e => {
    if (!e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) unlock();
  }, true);
  function retryTheme() {
    if (!document.hidden && context && unavailable.has(theme()) && !buffers.has(theme())) mix();
  }
  window.addEventListener('online', retryTheme);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (!context) return;
      endAudition();
      stopVoices();
      context.suspend().catch(() => audioStatus('context', true));
    } else if (context || level('music')) {
      unlock();
      retryTheme();
    }
  });

  function refresh() {
    if (audition && !level('effects')) endAudition();
    else showEffect();
    if (preview && !preview.paused && !level('music')) pausePreview();
    else showPreview();
    document.body.classList.toggle('silent', !level('music') && !level('effects'));
    mute.setAttribute('aria-pressed', prefs.muted);
    mute.textContent = prefs.muted ? 'Unmute' : 'Mute all';
    for (const channel of volumes) {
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
  for (const channel of volumes) {
    const slider = byId(channel + 'Volume');
    slider.oninput = () => {
      prefs[channel] = slider.valueAsNumber;
      update();
    };
  }
  byId('effectsVolume').onchange = () => audition ? listen(effectPicker.selectedIndex) : play(['move']);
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
    } else {
      endAudition();
      endPreview();
    }
  });
  window.addEventListener('resize', positionPanel);
  refresh();
  if (level('music')) unlock();
  return { input, play, setJourney, beginOpening, cueAscent, prepareEffects };
})();
