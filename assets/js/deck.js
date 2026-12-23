// Tactile 4-track deck controller: Web Audio FX, fallback simulation, transport, VU meters, and rotary knobs.
const DEFAULTS = { blur: 18, fuzz: 14, echo: 12 };

function makeDistortionCurve(amount) {
  const n = 256;
  const curve = new Float32Array(n);
  const k = amount * 28;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = k === 0 ? x : ((1 + k) * x) / (1 + k * Math.abs(x));
  }
  return curve;
}

function fmtTime(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createDeck({ tracks, audioEl, onTrackChange, onFxChange, onOverloadTrigger, onToast }) {
  const deckEl = document.getElementById('deck');
  const lcdState = document.getElementById('lcd-state');
  const lcdTime = document.getElementById('lcd-time');
  const lcdTrack = document.getElementById('lcd-track');
  const mobileTrackName = document.getElementById('mobile-track-name');
  const mobileTrackState = document.getElementById('mobile-track-state');
  const cassetteTitle = document.getElementById('cassette-title');
  const tapeNote = document.getElementById('tape-note');
  const btnPlay = document.getElementById('btn-play');
  const btnPlayText = document.getElementById('btn-play-text');
  const mobilePlayBtn = document.getElementById('mobile-play-btn');
  const btnPrev = document.getElementById('btn-prev');
  const btnNext = document.getElementById('btn-next');
  const btnMute = document.getElementById('btn-mute');
  const deckToggleBtn = document.getElementById('deck-toggle-btn');
  const trackSlotsEl = document.getElementById('track-slots');
  const cassetteBtn = document.getElementById('cassette-btn');
  const tapeScrew = document.getElementById('tape-screw');
  const vuLeft = document.getElementById('vu-left');
  const vuRight = document.getElementById('vu-right');

  const fx = { ...DEFAULTS };
  let currentIndex = 0;
  let playing = false;
  let simMode = false;
  let warped = false;
  let muted = false;
  let simTime = 0;
  let lastTick = performance.now();
  let overloadArmed = false;

  // Web Audio nodes (initialized lazily on user play gesture)
  let audioCtx = null;
  let analyser = null;
  let filterNode = null;
  let fuzzNode = null;
  let delayNode = null;
  let delayFeedback = null;
  let delayWet = null;
  let freqData = new Uint8Array(64);
  let timeData = new Uint8Array(128);
  const waveform = new Float32Array(128);

  const metrics = { bass: 0, mid: 0, high: 0, waveform, playing: false };

  function initAudioGraph() {
    if (audioCtx) return;
    const AudioContextCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextCtor) return;
    try {
      audioCtx = new AudioContextCtor();
      const source = audioCtx.createMediaElementSource(audioEl);
      filterNode = audioCtx.createBiquadFilter();
      filterNode.type = 'lowpass';
      filterNode.Q.value = 1.4;

      fuzzNode = audioCtx.createWaveShaper();
      fuzzNode.oversample = '2x';

      delayNode = audioCtx.createDelay(0.6);
      delayNode.delayTime.value = 0.24;
      delayFeedback = audioCtx.createGain();
      delayWet = audioCtx.createGain();

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      timeData = new Uint8Array(analyser.fftSize);

      source.connect(filterNode);
      filterNode.connect(fuzzNode);

      // Dry path
      fuzzNode.connect(analyser);
      // Wet echo loop
      fuzzNode.connect(delayNode);
      delayNode.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayNode.connect(delayWet);
      delayWet.connect(analyser);

      analyser.connect(audioCtx.destination);
      applyAudioFx();
    } catch {
      audioCtx = null;
    }
  }

  function applyAudioFx() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const echoNorm = fx.echo / 100;
    const fuzzNorm = fx.fuzz / 100;
    // Echo knob sweeps warm lowpass + stereo-feeling slapback echo
    const cutoff = 18000 - echoNorm * 15800;
    filterNode.frequency.setTargetAtTime(Math.max(1200, cutoff), now, 0.04);
    fuzzNode.curve = makeDistortionCurve(fuzzNorm > 0.16 ? (fuzzNorm - 0.16) * 0.9 : 0);
    delayFeedback.gain.setTargetAtTime(Math.min(0.58, echoNorm * 0.56), now, 0.05);
    delayWet.gain.setTargetAtTime(echoNorm * 0.45, now, 0.05);
  }

  function applyPlaybackRate() {
    const rate = warped ? 0.72 : 1;
    audioEl.playbackRate = rate;
    if ('preservesPitch' in audioEl) audioEl.preservesPitch = !warped;
    deckEl.classList.toggle('is-warped', warped);
    tapeNote.textContent = warped ? 'tape 04 · seattle bedroom' : '';
  }

  function updateStatusText() {
    let label = simMode ? 'NO TAPE · SIM READY' : 'STOPPED';
    if (playing) {
      if (simMode) label = warped ? 'NO TAPE · SIM 0.72×' : 'NO TAPE · SIM';
      else label = warped ? 'PLAYING · WARP 0.72×' : 'PLAYING';
    }
    lcdState.textContent = label;
    mobileTrackState.textContent = label;
    deckEl.classList.toggle('is-playing', playing);
    btnPlay.setAttribute('aria-pressed', String(playing));
    btnPlay.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    btnPlayText.textContent = playing ? 'PAUSE' : 'PLAY';
    mobilePlayBtn.classList.toggle('is-playing', playing);
    mobilePlayBtn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
    metrics.playing = playing;
  }

  function renderTrackSlots() {
    trackSlotsEl.innerHTML = '';
    tracks.forEach((tr, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'track-slot';
      btn.setAttribute('aria-pressed', String(idx === currentIndex));
      btn.textContent = `${tr.slot} ${tr.title}`;
      btn.addEventListener('click', () => loadTrack(idx, playing));
      trackSlotsEl.appendChild(btn);
    });
  }

  function loadTrack(index, autoPlay = false) {
    currentIndex = (index + tracks.length) % tracks.length;
    const tr = tracks[currentIndex];
    simMode = false;
    simTime = 0;

    if (audioEl.getAttribute('src') !== tr.audio) {
      audioEl.setAttribute('src', tr.audio);
      audioEl.load();
    }
    applyPlaybackRate();

    cassetteTitle.textContent = tr.title;
    mobileTrackName.textContent = tr.title;
    lcdTrack.textContent = `${tr.slot} · ${tr.title} — ${tr.type} (${tr.year})`;
    lcdTime.textContent = `00:00 / 00:30`;

    const slots = trackSlotsEl.querySelectorAll('.track-slot');
    slots.forEach((el, i) => el.setAttribute('aria-pressed', String(i === currentIndex)));

    onTrackChange(tr);

    if (autoPlay) {
      play();
    } else {
      updateStatusText();
    }
  }

  function activateSimFallback() {
    simMode = true;
    playing = true;
    updateStatusText();
    onToast('Audio file unavailable. Running visual tape simulation.');
  }

  async function play() {
    initAudioGraph();
    if (audioCtx && audioCtx.state === 'suspended') {
      try {
        await audioCtx.resume();
      } catch {
        // Ignore autoplay restrictions and fall back cleanly.
      }
    }

    const tr = tracks[currentIndex];
    if (!audioEl.getAttribute('src')) {
      audioEl.setAttribute('src', tr.audio);
    }
    applyPlaybackRate();

    try {
      await audioEl.play();
      simMode = false;
      playing = true;
      updateStatusText();
    } catch {
      activateSimFallback();
    }
  }

  function pause() {
    audioEl.pause();
    playing = false;
    updateStatusText();
  }

  function togglePlay() {
    if (playing) pause();
    else play();
  }

  function toggleMute() {
    muted = !muted;
    audioEl.muted = muted;
    btnMute.setAttribute('aria-pressed', String(muted));
    btnMute.textContent = muted ? 'MUTED' : 'MUTE';
  }

  function toggleWarp() {
    warped = !warped;
    applyPlaybackRate();
    updateStatusText();
    onToast(warped ? 'Warp mode on: 0.72× pitch-dropped tape.' : 'Warp mode off: normal tape speed.');
  }

  // Missing audio file gracefully triggers sim mode without throwing console errors
  audioEl.addEventListener('error', () => {
    if (playing) activateSimFallback();
    else {
      simMode = true;
      updateStatusText();
    }
  });

  audioEl.addEventListener('ended', () => {
    loadTrack(currentIndex + 1, true);
  });

  audioEl.addEventListener('timeupdate', () => {
    if (!simMode && Number.isFinite(audioEl.duration) && audioEl.duration > 0) {
      lcdTime.textContent = `${fmtTime(audioEl.currentTime)} / ${fmtTime(audioEl.duration)}`;
    }
  });

  // Wire buttons
  btnPlay.addEventListener('click', togglePlay);
  mobilePlayBtn.addEventListener('click', togglePlay);
  btnPrev.addEventListener('click', () => loadTrack(currentIndex - 1, playing));
  btnNext.addEventListener('click', () => loadTrack(currentIndex + 1, playing));
  btnMute.addEventListener('click', toggleMute);
  cassetteBtn.addEventListener('click', toggleWarp);
  tapeScrew.addEventListener('click', toggleWarp);

  deckToggleBtn.addEventListener('click', () => {
    const expanded = deckEl.classList.toggle('is-expanded');
    deckToggleBtn.setAttribute('aria-expanded', String(expanded));
  });

  // Rotary knobs: drag up/down, wheel, keyboard arrows, double-click reset
  function setKnobValue(name, rawVal) {
    const val = Math.max(0, Math.min(100, Math.round(rawVal)));
    fx[name] = val;
    const knob = document.getElementById(`knob-${name}`);
    const out = document.getElementById(`val-${name}`);
    if (knob) {
      knob.setAttribute('aria-valuenow', String(val));
      const deg = -135 + (val / 100) * 270;
      knob.style.setProperty('--knob-deg', `${deg}deg`);
    }
    if (out) out.textContent = `${val}%`;
    document.documentElement.style.setProperty(`--${name}-amt`, (val / 100).toFixed(2));

    applyAudioFx();
    onFxChange({ ...fx });

    // Easter egg trigger: maxing both BLUR and FUZZ activates signal overload
    if (fx.blur >= 95 && fx.fuzz >= 95 && !overloadArmed) {
      overloadArmed = true;
      onOverloadTrigger(true);
    } else if ((fx.blur < 80 || fx.fuzz < 80) && overloadArmed) {
      overloadArmed = false;
      onOverloadTrigger(false);
    }
  }

  ['blur', 'fuzz', 'echo'].forEach((name) => {
    const knob = document.getElementById(`knob-${name}`);
    if (!knob) return;
    let dragging = false;
    let startY = 0;
    let startVal = fx[name];

    knob.addEventListener('pointerdown', (e) => {
      dragging = true;
      startY = e.clientY;
      startVal = fx[name];
      knob.setPointerCapture(e.pointerId);
      e.preventDefault();
    });

    knob.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const delta = (startY - e.clientY) * 0.7;
      setKnobValue(name, startVal + delta);
    });

    const endDrag = () => {
      dragging = false;
    };
    knob.addEventListener('pointerup', endDrag);
    knob.addEventListener('pointercancel', endDrag);

    knob.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        setKnobValue(name, fx[name] + (e.deltaY < 0 ? 4 : -4));
      },
      { passive: false }
    );

    knob.addEventListener('dblclick', () => setKnobValue(name, DEFAULTS[name]));

    knob.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        setKnobValue(name, fx[name] + 5);
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        setKnobValue(name, fx[name] - 5);
      } else if (e.key === 'Home') {
        e.preventDefault();
        setKnobValue(name, 0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setKnobValue(name, 100);
      }
    });

    setKnobValue(name, DEFAULTS[name]);
  });

  // Sample real audio spectrum or simulated fallback each frame for canvas + VU meters
  function sampleMetrics() {
    const now = performance.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;

    if (playing && !simMode && analyser) {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);

      let b = 0;
      let m = 0;
      let h = 0;
      for (let i = 0; i < 8; i++) b += freqData[i];
      for (let i = 8; i < 28; i++) m += freqData[i];
      for (let i = 28; i < 56; i++) h += freqData[i];
      metrics.bass = b / (8 * 255);
      metrics.mid = m / (20 * 255);
      metrics.high = h / (28 * 255);

      for (let i = 0; i < waveform.length; i++) {
        waveform[i] = (timeData[i] - 128) / 128;
      }
    } else if (playing && simMode) {
      simTime += dt * (warped ? 0.72 : 1);
      if (simTime >= 30) simTime = 0;
      lcdTime.textContent = `${fmtTime(simTime)} / 00:30`;
      const pulse = Math.abs(Math.sin(simTime * 3.1));
      metrics.bass = 0.25 + pulse * 0.42;
      metrics.mid = 0.2 + Math.abs(Math.sin(simTime * 2.1 + 1)) * 0.34;
      metrics.high = 0.14 + Math.abs(Math.sin(simTime * 4.4 + 2)) * 0.26;
      for (let i = 0; i < waveform.length; i++) {
        waveform[i] =
          Math.sin(i * 0.14 + simTime * 9) * metrics.bass * 0.65 +
          Math.sin(i * 0.31 - simTime * 13) * metrics.high * 0.35;
      }
    } else {
      metrics.bass *= 0.88;
      metrics.mid *= 0.88;
      metrics.high *= 0.88;
      for (let i = 0; i < waveform.length; i++) {
        waveform[i] *= 0.86;
      }
    }

    const levelL = Math.min(100, (metrics.bass * 0.65 + metrics.mid * 0.45) * 115);
    const levelR = Math.min(100, (metrics.bass * 0.55 + metrics.high * 0.55 + metrics.mid * 0.2) * 115);
    vuLeft.style.width = `${levelL.toFixed(1)}%`;
    vuRight.style.width = `${levelR.toFixed(1)}%`;

    return metrics;
  }

  renderTrackSlots();
  loadTrack(0, false);

  return {
    getMetrics: sampleMetrics,
    getFx: () => ({ ...fx }),
    togglePlay,
    loadTrackById(id, autoPlay = true) {
      const idx = tracks.findIndex((t) => t.id === id);
      if (idx >= 0) loadTrack(idx, autoPlay);
    },
  };
}
