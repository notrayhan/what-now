// Lightweight 3D perspective CRT phosphor canvas with zero external dependencies.
export function createCrtCanvas(canvas, getState) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = 160;
  grainCanvas.height = 160;
  const gCtx = grainCanvas.getContext('2d');

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let t = 0;
  let grainFrame = 0;

  // Precompute floating orbital ring vertices and ambient 3D dust motes
  const ringPts = [];
  const ringCount = 24;
  for (let i = 0; i < ringCount; i++) {
    const a = (i / ringCount) * Math.PI * 2;
    ringPts.push({ x: Math.cos(a), y: Math.sin(a) * 0.28, z: Math.sin(a) });
  }
  const dustPts = [];
  for (let i = 0; i < 36; i++) {
    dustPts.push({
      x: (Math.sin(i * 12.9898) * 43758.5453) % 1 * 5.2,
      y: ((Math.sin(i * 78.233) * 19283.12) % 1) * 2.8 - 0.3,
      z: (i / 36) * 6.5 - 1.5,
    });
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = canvas.clientWidth || window.innerWidth;
    height = canvas.clientHeight || window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function refreshGrain() {
    const img = gCtx.createImageData(grainCanvas.width, grainCanvas.height);
    const data = img.data;
    for (let i = 0; i < data.length; i += 4) {
      const v = (Math.random() * 255) | 0;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 28;
    }
    gCtx.putImageData(img, 0, 0);
  }

  function project(x, y, z, yaw, pitch, fov, cx, cy) {
    const cosY = Math.cos(yaw);
    const sinY = Math.sin(yaw);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    const cosP = Math.cos(pitch);
    const sinP = Math.sin(pitch);
    const y2 = y * cosP - z1 * sinP;
    const z2 = y * sinP + z1 * cosP + 4.8;

    if (z2 <= 0.15) return null;
    const scale = fov / z2;
    return { x: cx + x1 * scale, y: cy + y2 * scale, s: scale, z: z2 };
  }

  function drawFrame() {
    const state = getState();
    const { bass, mid, high, waveform, blur, fuzz, echo, overload, pointerX, pointerY, playing } = state;

    if (!reducedMotion.matches) {
      t += playing ? 0.022 + bass * 0.018 : 0.011;
    }

    ctx.clearRect(0, 0, width, height);

    const cx = width * 0.5 + pointerX * 26;
    const cy = height * 0.46 + pointerY * 18;
    const fov = Math.min(width, height) * 0.92;
    const primary = overload ? '#ff5a26' : '#9ed176';
    const secondary = overload ? '#e6a94e' : state.accent || '#ff5a26';

    // Ambient phosphor bloom reacting to bass + blur knob
    const bloomRadius = Math.max(width, height) * (0.28 + bass * 0.18 + blur * 0.14);
    const grad = ctx.createRadialGradient(cx, cy, 8, cx, cy, bloomRadius);
    grad.addColorStop(0, overload ? 'rgba(255,90,38,0.28)' : 'rgba(158,209,118,0.16)');
    grad.addColorStop(0.5, 'rgba(255,90,38,0.06)');
    grad.addColorStop(1, 'rgba(11,11,15,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 3D perspective wireframe floor terrain (lightweight bedroom-horizon synth grid)
    const cols = 18;
    const rows = 14;
    const gridYaw = pointerX * 0.16;
    const gridPitch = 0.36 + pointerY * 0.07;
    const scrollZ = reducedMotion.matches ? 0 : (t * 1.4) % 1;

    ctx.lineWidth = 1;
    ctx.strokeStyle = overload ? 'rgba(255,90,38,0.34)' : 'rgba(158,209,118,0.22)';

    for (let r = 0; r < rows; r++) {
      ctx.beginPath();
      let started = false;
      const z = (r - scrollZ) * 0.65 - 1.2;
      for (let c = 0; c <= cols; c++) {
        const x = (c - cols / 2) * 0.56;
        const dist = Math.hypot(x * 0.25, z * 0.22);
        const wave = Math.sin(x * 0.9 + t * 1.4) * Math.cos(z * 0.7 - t) * (0.16 + bass * 0.65);
        const ridge = Math.sin(dist * 3.1 - t * 2) * mid * 0.35;
        const p = project(x, 1.35 + wave + ridge, z, gridYaw, gridPitch, fov, cx, cy + height * 0.18);
        if (!p) continue;
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    for (let c = 0; c <= cols; c += 2) {
      ctx.beginPath();
      let started = false;
      const x = (c - cols / 2) * 0.56;
      for (let r = 0; r < rows; r++) {
        const z = (r - scrollZ) * 0.65 - 1.2;
        const wave = Math.sin(x * 0.9 + t * 1.4) * Math.cos(z * 0.7 - t) * (0.16 + bass * 0.65);
        const p = project(x, 1.35 + wave, z, gridYaw, gridPitch, fov, cx, cy + height * 0.18);
        if (!p) continue;
        if (!started) {
          ctx.moveTo(p.x, p.y);
          started = true;
        } else {
          ctx.lineTo(p.x, p.y);
        }
      }
      ctx.stroke();
    }

    // Floating 3D orbital tape ring behind the hero stage
    const ringYaw = t * 0.45 + pointerX * 0.4;
    const ringPitch = 0.45 + Math.sin(t * 0.5) * 0.25 + pointerY * 0.28;
    const ringRadius = 1.65 + bass * 0.35 + echo * 0.22;

    const layers = echo > 0.2 ? 3 : 2;
    for (let l = 0; l < layers; l++) {
      ctx.beginPath();
      ctx.strokeStyle = l === 0 ? primary : secondary;
      ctx.globalAlpha = l === 0 ? 0.64 : 0.28 + echo * 0.18;
      ctx.lineWidth = l === 0 ? 1.6 : 1;
      for (let i = 0; i <= ringCount; i++) {
        const pt = ringPts[i % ringCount];
        const rx = pt.x * (ringRadius + l * 0.22);
        const ry = pt.y * (1 + high * 0.8) + Math.sin(i * 0.7 + t * 2 - l) * (0.04 + mid * 0.16);
        const rz = pt.z * (ringRadius + l * 0.22);
        const p = project(rx, ry - 0.15, rz, ringYaw - l * 0.2, ringPitch + l * 0.08, fov, cx, cy);
        if (!p) continue;
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Drifting 3D phosphor dust particles for depth
    ctx.fillStyle = primary;
    for (let i = 0; i < dustPts.length; i++) {
      const d = dustPts[i];
      const dz = ((d.z - t * (0.45 + bass * 0.6) + 2) % 6.5) - 2;
      const p = project(d.x, d.y, dz, pointerX * 0.18, pointerY * 0.1, fov, cx, cy);
      if (!p) continue;
      const rad = Math.max(0.8, Math.min(2.6, p.s * 0.012));
      ctx.globalAlpha = Math.max(0.08, Math.min(0.45, (1 - p.z / 7) * 0.5));
      ctx.fillRect(p.x, p.y, rad, rad);
    }
    ctx.globalAlpha = 1;

    // Audio-reactive CRT oscilloscope waveform with chromatic RGB split driven by FUZZ
    const waveY = height * 0.54;
    const waveAmp = 16 + bass * 46 + mid * 28 + blur * 12;
    const split = fuzz * 9 + (overload ? 5 : 0);
    const channels = [
      { color: 'rgba(255,90,38,0.58)', dx: -split, dy: 0 },
      { color: 'rgba(158,209,118,0.88)', dx: 0, dy: 0 },
      { color: 'rgba(140,180,220,0.42)', dx: split, dy: 1 },
    ];

    const samples = waveform.length;
    for (const ch of channels) {
      ctx.beginPath();
      ctx.strokeStyle = ch.color;
      ctx.lineWidth = ch.dx === 0 ? 1.8 : 1.1;
      for (let i = 0; i < samples; i++) {
        const px = (i / (samples - 1)) * width + ch.dx;
        const v = waveform[i];
        const ambient = Math.sin(i * 0.09 + t * 1.9) * 0.28 + Math.sin(i * 0.035 - t) * 0.18;
        const py = waveY + (playing ? v : ambient) * waveAmp + ch.dy;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    // Drifting canvas film grain (refreshed occasionally for authentic CRT texture)
    if (!reducedMotion.matches && grainFrame++ % 3 === 0) {
      refreshGrain();
    }
    const grainAlpha = 0.08 + fuzz * 0.22 + (overload ? 0.12 : 0);
    ctx.globalAlpha = Math.min(0.45, grainAlpha);
    const pat = ctx.createPattern(grainCanvas, 'repeat');
    if (pat) {
      ctx.fillStyle = pat;
      ctx.fillRect(0, 0, width, height);
    }
    ctx.globalAlpha = 1;

    if (!reducedMotion.matches) {
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  function start() {
    resize();
    refreshGrain();
    cancelAnimationFrame(rafId);
    drawFrame();
  }

  function stop() {
    cancelAnimationFrame(rafId);
  }

  function onResize() {
    resize();
    if (reducedMotion.matches) drawFrame();
  }

  window.addEventListener('resize', onResize);
  reducedMotion.addEventListener('change', start);

  return {
    start,
    stop,
    renderOnce: drawFrame,
    destroy() {
      stop();
      window.removeEventListener('resize', onResize);
      reducedMotion.removeEventListener('change', start);
    },
  };
}
