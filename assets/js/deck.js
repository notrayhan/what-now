// Dual-deck 200ms crossfading Web Audio preview player with FX sliders, Warp mode, and silent sim fallback.
const DEFAULTS = { blur: 18, fuzz: 14, echo: 22 };
const CROSSFADE_SEC = 0.2;

function makeDistortionCurve(amount) {
  const n = 256;
  const curve = new Float32Array(n);
  const k = amount * 26;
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

export function createDeck({ tracks, audioA, audioB, onTrackChange, onFxChange, onOverloadTrigger, onWarpChange }) {
  const coverEl = document.getElementById('player-cover');
  const titleEl = document.getElementById('player-title');
  const stateEl = document.getElementById('player-state');
  const timeEl = document.getElementById('player-time');
  const trackNumEl = document.getElementById('player-track-num');
  const seekInput = document.getElementById('player-seek');
  const ledEl = document.getElementById('player-led');
  const btnPrev = document.getElementById('btn-prev');
  const btnPlay = document.getElementById('btn-play');
  const btnPause = document.getElementById('btn-pause');
  const btnNext = document.getElementById('btn-next');
  const btnMute = document.getElementById('btn-mute');
  const btnWarp = document.getElementById('btn-warp');
  const badgeWarp = document.getElementById('badge-warp');
  const badgeListen = document.getElementById('badge-listen');
  const volInput = document.getElementById('player-vol');
  const volOut = document.getElementById('val-vol');

  const fx = { ...DEFAULTS };
  const decks = [
    { el: audioA, gainNode: null },
    { el: audioB, gainNode: null },
  ];
  let activeSlot = 0;
  let currentIndex = 0;
  let playing = false;
  let simMode = false;
  let warped = false;
  let isSeeking = false;
  let muted = false;
  let volume = 0.85;
  let simTime = 0;
  let lastTick = performance.now();
  let overloadArmed = false;
  let fadeTimer = 0;

  let audioCtx = null;
  let preMix = null;
  let fuzzNode = null;
  let toneFilter = null;
  let delayNode = null;
  let delayFeedback = null;
  let delayWet = null;
  let masterGain = null;
  let analyser = null;
  let freqData = null;
  let timeData = null;
  const waveform = new Float32Array(128);

  const metrics = { bass: 0, mid: 0, high: 0, waveform, playing: false, warped: false };

  function initAudioGraph() {
    if (audioCtx) return;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return;
    try {
      audioCtx = new Ctor();
      preMix = audioCtx.createGain();

      decks.forEach((d, idx) => {
        d.el.loop = true;
        const src = audioCtx.createMediaElementSource(d.el);
        d.gainNode = audioCtx.createGain();
        d.gainNode.gain.value = idx === activeSlot ? 1 : 0;
        src.connect(d.gainNode);
        d.gainNode.connect(preMix);
      });

      toneFilter = audioCtx.createBiquadFilter();
      toneFilter.type = 'lowpass';
      toneFilter.Q.value = 1.0;

      fuzzNode = audioCtx.createWaveShaper();
      fuzzNode.oversample = '2x';

      delayNode = audioCtx.createDelay(0.6);
      delayNode.delayTime.value = 0.24;
      delayFeedback = audioCtx.createGain();
      delayWet = audioCtx.createGain();

      masterGain = audioCtx.createGain();
      masterGain.gain.value = muted ? 0 : volume;

      analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      freqData = new Uint8Array(analyser.frequencyBinCount);
      timeData = new Uint8Array(analyser.fftSize);

      preMix.connect(toneFilter);
      toneFilter.connect(fuzzNode);
      fuzzNode.connect(masterGain);

      // Slapback echo return
      fuzzNode.connect(delayNode);
      delayNode.connect(delayFeedback);
      delayFeedback.connect(delayNode);
      delayNode.connect(delayWet);
      delayWet.connect(masterGain);

      masterGain.connect(analyser);
      analyser.connect(audioCtx.destination);
      applyAudioFx();
    } catch {
      audioCtx = null;
    }
  }

  function applyAudioFx() {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const blurNorm = fx.blur / 100;
    const fuzzNorm = fx.fuzz / 100;
    const echoNorm = fx.echo / 100;
    toneFilter.frequency.setTargetAtTime(Math.max(2200, 18500 - blurNorm * 12000), now, 0.04);
    fuzzNode.curve = makeDistortionCurve(fuzzNorm > 0.16 ? (fuzzNorm - 0.16) * 0.85 : 0);
    delayNode.delayTime.setTargetAtTime(0.18 + echoNorm * 0.18, now, 0.05);
    delayFeedback.gain.setTargetAtTime(Math.min(0.58, echoNorm * 0.56), now, 0.05);
    delayWet.gain.setTargetAtTime(echoNorm * 0.45, now, 0.05);
  }

  function applyPlaybackRate() {
    const rate = warped ? 0.72 : 1;
    decks.forEach((d) => {
      if (!d.el.getAttribute('src')) return;
      try {
        if (!warped) {
          if (d.el.playbackRate !== 1) d.el.playbackRate = 1;
          if ('preservesPitch' in d.el && d.el.preservesPitch !== true) d.el.preservesPitch = true;
          if ('webkitPreservesPitch' in d.el && d.el.webkitPreservesPitch !== true) d.el.webkitPreservesPitch = true;
          if ('mozPreservesPitch' in d.el && d.el.mozPreservesPitch !== true) d.el.mozPreservesPitch = true;
        } else {
          if ('preservesPitch' in d.el && d.el.preservesPitch !== false) d.el.preservesPitch = false;
          if ('webkitPreservesPitch' in d.el && d.el.webkitPreservesPitch !== false) d.el.webkitPreservesPitch = false;
          if ('mozPreservesPitch' in d.el && d.el.mozPreservesPitch !== false) d.el.mozPreservesPitch = false;
          if (d.el.playbackRate !== 0.72) d.el.playbackRate = 0.72;
        }
      } catch {
        // Ignore rate changes if browser rejects
      }
    });
    document.body.classList.toggle('is-warped', warped);
    btnWarp.setAttribute('aria-pressed', String(warped));
    if (badgeWarp) badgeWarp.setAttribute('aria-pressed', String(warped));
    btnWarp.textContent = 'WARP';
    metrics.warped = warped;
    if (onWarpChange) onWarpChange(warped);

    if (playing && !simMode) {
      const activeEl = decks[activeSlot].el;
      if (activeEl && activeEl.paused) {
        activeEl.play().catch(() => {});
      }
    }
  }

  function updateUi() {
    const tr = tracks[currentIndex];
    coverEl.src = tr.cover;
    coverEl.alt = `${tr.title} cover art`;
    titleEl.textContent = tr.title;
    trackNumEl.textContent = `TRACK ${currentIndex + 1} / ${tracks.length}`;
    let msg = simMode ? 'No audio loaded, sim mode' : 'Ready';
    if (playing) {
      if (simMode) msg = warped ? 'Simulating at 0.72x' : 'Simulating';
      else msg = warped ? 'Playing at 0.72x' : 'Playing preview';
    }
    stateEl.textContent = msg;
    ledEl.classList.toggle('is-playing', playing);
    ledEl.classList.toggle('is-sim', simMode);
    btnPlay.setAttribute('aria-pressed', String(playing));
    if (badgeListen) badgeListen.setAttribute('aria-pressed', String(playing));
    if (badgeWarp) badgeWarp.setAttribute('aria-pressed', String(warped));
    metrics.playing = playing;
  }

  async function loadTrack(index, autoPlay = true) {
    const nextIdx = (index + tracks.length) % tracks.length;
    const tr = tracks[nextIdx];
    const wasPlaying = playing;
    currentIndex = nextIdx;
    simTime = 0;
    if (seekInput) seekInput.value = '0';
    onTrackChange(tr);

    if (!autoPlay) {
      const slot = decks[activeSlot];
      if (slot.el.getAttribute('src') !== tr.audio) {
        slot.el.setAttribute('src', tr.audio);
        slot.el.load();
      }
      timeEl.textContent = '00:00 / 00:30';
      updateUi();
      return;
    }

    initAudioGraph();
    if (audioCtx && audioCtx.state !== 'running') {
      audioCtx.resume().catch(() => {});
    }

    if (wasPlaying && !simMode && audioCtx) {
      const oldIdx = activeSlot;
      const newIdx = 1 - activeSlot;
      const oldDeck = decks[oldIdx];
      const newDeck = decks[newIdx];
      clearTimeout(fadeTimer);
      newDeck.el.setAttribute('src', tr.audio);
      newDeck.el.currentTime = 0;
      applyPlaybackRate();
      const now = audioCtx.currentTime;
      newDeck.gainNode.gain.cancelScheduledValues(now);
      oldDeck.gainNode.gain.cancelScheduledValues(now);
      newDeck.gainNode.gain.setValueAtTime(0, now);
      try {
        await newDeck.el.play();
        activeSlot = newIdx;
        oldDeck.gainNode.gain.setValueAtTime(oldDeck.gainNode.gain.value, now);
        oldDeck.gainNode.gain.linearRampToValueAtTime(0, now + CROSSFADE_SEC);
        newDeck.gainNode.gain.linearRampToValueAtTime(1, now + CROSSFADE_SEC);
        fadeTimer = window.setTimeout(() => oldDeck.el.pause(), CROSSFADE_SEC * 1000 + 30);
        simMode = false;
        playing = true;
      } catch (err) {
        if (err.name === 'AbortError') return;
        oldDeck.el.pause();
        simMode = true;
        playing = true;
      }
    } else {
      const slot = decks[activeSlot];
      if (slot.el.getAttribute('src') !== tr.audio) {
        slot.el.setAttribute('src', tr.audio);
        slot.el.currentTime = 0;
      }
      applyPlaybackRate();
      if (audioCtx) {
        const now = audioCtx.currentTime;
        slot.gainNode.gain.cancelScheduledValues(now);
        slot.gainNode.gain.setValueAtTime(1, now);
        decks[1 - activeSlot].gainNode.gain.cancelScheduledValues(now);
        decks[1 - activeSlot].gainNode.gain.setValueAtTime(0, now);
      }
      try {
        await slot.el.play();
        simMode = false;
        playing = true;
      } catch (err) {
        if (err.name === 'AbortError') return;
        simMode = true;
        playing = true;
      }
    }
    updateUi();
  }

  function pause() {
    clearTimeout(fadeTimer);
    decks.forEach((d) => d.el.pause());
    playing = false;
    updateUi();
  }

  async function resume() {
    if (playing) return;
    initAudioGraph();
    if (audioCtx && audioCtx.state !== 'running') {
      audioCtx.resume().catch(() => {});
    }
    const slot = decks[activeSlot];
    const tr = tracks[currentIndex];
    if (slot.el.getAttribute('src') !== tr.audio) {
      return loadTrack(currentIndex, true);
    }
    applyPlaybackRate();
    if (audioCtx) {
      const now = audioCtx.currentTime;
      slot.gainNode.gain.cancelScheduledValues(now);
      slot.gainNode.gain.setValueAtTime(1, now);
      decks[1 - activeSlot].gainNode.gain.cancelScheduledValues(now);
      decks[1 - activeSlot].gainNode.gain.setValueAtTime(0, now);
    }
    try {
      await slot.el.play();
      simMode = false;
      playing = true;
    } catch (err) {
      if (err.name === 'AbortError') return;
      simMode = true;
      playing = true;
    }
    updateUi();
  }

  function togglePlay() {
    if (playing) pause();
    else resume();
  }

  function applyVolume() {
    const level = muted ? 0 : volume;
    if (masterGain && audioCtx) {
      try {
        masterGain.gain.setTargetAtTime(level, audioCtx.currentTime, 0.02);
      } catch {}
    }
    decks.forEach((d) => {
      try {
        d.el.muted = muted;
        d.el.volume = volume;
      } catch {}
    });
  }

  function toggleMute() {
    muted = !muted;
    applyVolume();
    btnMute.setAttribute('aria-pressed', String(muted));
    btnMute.textContent = muted ? 'MUTED' : 'MUTE';
  }

  if (volInput) {
    const syncVol = () => {
      const pct = Math.max(0, Math.min(100, Number(volInput.value)));
      volume = pct / 100;
      if (volOut) volOut.textContent = `${pct}%`;
      if (pct > 0 && muted) {
        muted = false;
        btnMute.setAttribute('aria-pressed', 'false');
        btnMute.textContent = 'MUTE';
      }
      applyVolume();
    };

    const updateVolFromPointer = (e) => {
      const rect = volInput.getBoundingClientRect();
      if (!rect.width) return;
      const clientX = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : null);
      if (clientX == null) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      volInput.value = String(Math.round(ratio * 100));
      syncVol();
    };

    volInput.addEventListener('pointerdown', updateVolFromPointer);
    volInput.addEventListener('touchstart', updateVolFromPointer, { passive: true });
    volInput.addEventListener('input', syncVol);
    volInput.addEventListener('change', syncVol);
    volInput.addEventListener('dblclick', () => {
      volInput.value = '85';
      syncVol();
    });
    syncVol();
  }

  let lastWarpToggle = 0;
  function toggleWarp() {
    const now = performance.now();
    if (now - lastWarpToggle < 160) return;
    lastWarpToggle = now;

    initAudioGraph();
    if (audioCtx && audioCtx.state !== 'running') {
      audioCtx.resume().catch(() => {});
    }

    warped = !warped;
    applyPlaybackRate();
    updateUi();
  }

  decks.forEach((d, idx) => {
    d.el.addEventListener('error', () => {
      if (idx !== activeSlot) return;
      if (!d.el.currentSrc || d.el.networkState === HTMLMediaElement.NETWORK_NO_SOURCE) {
        simMode = true;
        updateUi();
      }
    });
    d.el.addEventListener('timeupdate', () => {
      if (idx !== activeSlot || simMode) return;
      const duration = Number.isFinite(d.el.duration) && d.el.duration > 0 ? d.el.duration : 30;
      timeEl.textContent = `${fmtTime(d.el.currentTime)} / ${fmtTime(duration)}`;
      if (!isSeeking && seekInput) {
        seekInput.value = String((d.el.currentTime / duration) * 100);
      }
    });
  });

  if (seekInput) {
    let seekGraceTimer = 0;

    const updateSeekFromPointer = (e) => {
      const rect = seekInput.getBoundingClientRect();
      if (!rect.width) return;
      const clientX = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : null);
      if (clientX == null) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      seekInput.value = String(ratio * 100);
      const slot = decks[activeSlot];
      const duration = !simMode && Number.isFinite(slot.el.duration) && slot.el.duration > 0 ? slot.el.duration : 30;
      const targetSec = ratio * duration;
      timeEl.textContent = `${fmtTime(targetSec)} / ${fmtTime(duration)}`;
      return targetSec;
    };

    const startSeek = (e) => {
      isSeeking = true;
      clearTimeout(seekGraceTimer);
      updateSeekFromPointer(e);
    };

    seekInput.addEventListener('pointerdown', startSeek);
    seekInput.addEventListener('touchstart', startSeek, { passive: true });

    seekInput.addEventListener('input', () => {
      isSeeking = true;
      const slot = decks[activeSlot];
      const duration = !simMode && Number.isFinite(slot.el.duration) && slot.el.duration > 0 ? slot.el.duration : 30;
      const targetSec = (Number(seekInput.value) / 100) * duration;
      timeEl.textContent = `${fmtTime(targetSec)} / ${fmtTime(duration)}`;
    });

    const commitSeek = (e) => {
      clearTimeout(seekGraceTimer);
      if (e && e.type !== 'change') updateSeekFromPointer(e);
      const slot = decks[activeSlot];
      const duration = !simMode && Number.isFinite(slot.el.duration) && slot.el.duration > 0 ? slot.el.duration : 30;
      const targetSec = (Number(seekInput.value) / 100) * duration;
      if (!simMode) {
        slot.el.currentTime = targetSec;
        const onSeeked = () => {
          slot.el.removeEventListener('seeked', onSeeked);
          isSeeking = false;
        };
        slot.el.addEventListener('seeked', onSeeked, { once: true });
        seekGraceTimer = window.setTimeout(() => {
          isSeeking = false;
        }, 350);
      } else {
        simTime = targetSec;
        isSeeking = false;
      }
    };

    seekInput.addEventListener('change', commitSeek);
    seekInput.addEventListener('pointerup', commitSeek);
    seekInput.addEventListener('touchend', commitSeek);
  }

  btnPrev.addEventListener('click', () => loadTrack(currentIndex - 1, playing));
  btnPlay.addEventListener('click', togglePlay);
  btnPause.addEventListener('click', pause);
  btnNext.addEventListener('click', () => loadTrack(currentIndex + 1, playing));
  btnMute.addEventListener('click', toggleMute);
  btnWarp.addEventListener('click', toggleWarp);
  if (badgeWarp) badgeWarp.addEventListener('click', toggleWarp);

  ['blur', 'fuzz', 'echo'].forEach((name) => {
    const input = document.getElementById(`fx-${name}`);
    const out = document.getElementById(`val-${name}`);
    if (!input) return;
    const sync = () => {
      const val = Number(input.value);
      fx[name] = val;
      if (out) out.textContent = `${val}%`;
      applyAudioFx();
      onFxChange({ ...fx });
      if (fx.blur >= 95 && fx.fuzz >= 95 && !overloadArmed) {
        overloadArmed = true;
        onOverloadTrigger(true);
      } else if ((fx.blur < 80 || fx.fuzz < 80) && overloadArmed) {
        overloadArmed = false;
        onOverloadTrigger(false);
      }
    };

    const updateFxFromPointer = (e) => {
      const rect = input.getBoundingClientRect();
      if (!rect.width) return;
      const clientX = e.clientX ?? (e.touches && e.touches[0] ? e.touches[0].clientX : null);
      if (clientX == null) return;
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      input.value = String(Math.round(ratio * 100));
      sync();
    };

    input.addEventListener('pointerdown', updateFxFromPointer);
    input.addEventListener('touchstart', updateFxFromPointer, { passive: true });
    input.addEventListener('input', sync);
    input.addEventListener('change', sync);
    input.addEventListener('dblclick', () => {
      input.value = String(DEFAULTS[name]);
      sync();
    });
    sync();
  });

  function sampleMetrics() {
    const now = performance.now();
    const dt = (now - lastTick) / 1000;
    lastTick = now;

    if (playing && !simMode && analyser && freqData && timeData) {
      analyser.getByteFrequencyData(freqData);
      analyser.getByteTimeDomainData(timeData);
      let b = 0, m = 0, h = 0;
      for (let i = 0; i < 8; i++) b += freqData[i];
      for (let i = 8; i < 28; i++) m += freqData[i];
      for (let i = 28; i < 56; i++) h += freqData[i];
      metrics.bass = b / (8 * 255);
      metrics.mid = m / (20 * 255);
      metrics.high = h / (28 * 255);
      for (let i = 0; i < waveform.length; i++) waveform[i] = (timeData[i] - 128) / 128;
    } else if (playing && simMode) {
      simTime = (simTime + dt * (warped ? 0.72 : 1)) % 30;
      timeEl.textContent = `${fmtTime(simTime)} / 00:30`;
      if (!isSeeking && seekInput) {
        seekInput.value = String((simTime / 30) * 100);
      }
      metrics.bass = 0.3 + Math.abs(Math.sin(simTime * 3.1)) * 0.45;
      metrics.mid = 0.24 + Math.abs(Math.sin(simTime * 2.2 + 1)) * 0.38;
      metrics.high = 0.16 + Math.abs(Math.sin(simTime * 4.5 + 2)) * 0.3;
      for (let i = 0; i < waveform.length; i++) {
        waveform[i] =
          Math.sin(i * 0.14 + simTime * 9) * metrics.bass * 0.7 +
          Math.sin(i * 0.3 - simTime * 13) * metrics.mid * 0.4;
      }
    } else {
      metrics.bass *= 0.86;
      metrics.mid *= 0.86;
      metrics.high *= 0.86;
      for (let i = 0; i < waveform.length; i++) waveform[i] *= 0.85;
    }
    return metrics;
  }

  loadTrack(0, false);

  return {
    getMetrics: sampleMetrics,
    getFx: () => ({ ...fx }),
    togglePlay,
    playById(id) {
      const idx = tracks.findIndex((t) => t.id === id);
      if (idx >= 0) loadTrack(idx, true);
    },
  };
}
