// Compact hardware oscilloscope canvas for the bottom Device Rack (zero dependencies).
export function createOscilloscope(canvas, getState) {
  const ctx = canvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let phase = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || 260;
    height = canvas.clientHeight || 84;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function drawFrame() {
    const s = getState();
    const { waveform, bass, mid, high, blur, fuzz, echo, playing, overload, warped, accent } = s;

    if (!reducedMotion.matches) {
      phase += playing ? (warped ? 0.025 : 0.045) + bass * 0.025 : 0.012;
    }

    ctx.clearRect(0, 0, width, height);

    // Recessed retro CRT scope screen base
    ctx.fillStyle = overload && warped ? '#2a0508' : (overload ? '#240806' : (warped ? '#120f04' : '#090c06'));
    ctx.fillRect(0, 0, width, height);

    // Subtle CRT graticule
    ctx.strokeStyle =
      overload && warped
        ? 'rgba(255, 140, 60, 0.28)'
        : overload
          ? 'rgba(255, 90, 38, 0.2)'
          : warped
            ? 'rgba(230, 169, 78, 0.2)'
            : 'rgba(203, 214, 146, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, height / 2);
    ctx.lineTo(width, height / 2);
    for (let i = 1; i < 4; i++) {
      const gx = (width / 4) * i;
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
    }
    ctx.stroke();

    const midY = height / 2;
    const amp = Math.max(6, height * (0.28 + bass * 0.16 + mid * 0.08));
    const traceColor =
      overload && warped
        ? '#ff9a42'
        : overload
          ? '#ff5a26'
          : warped
            ? '#ffd875'
            : accent || '#9ed176';
    const samples = waveform.length;
    const split = fuzz * 5.5 + (overload ? 3.5 : 0) + (warped && overload ? 2.5 : (warped ? 1.0 : 0));

    // Optional echo ghost trail driven by ECHO knob
    const passes = echo > 0.14 ? 2 : 1;
    for (let p = passes - 1; p >= 0; p--) {
      const channels =
        p === 0
          ? [
              ...(split > 0.4
                ? [
                    { color: 'rgba(255, 90, 38, 0.55)', dx: -split, dy: 0, lw: 1.1 },
                    { color: 'rgba(130, 178, 214, 0.42)', dx: split, dy: 0.5, lw: 1.1 },
                  ]
                : []),
              { color: traceColor, dx: 0, dy: 0, lw: 1.7 + blur * 0.8 },
            ]
          : [{ color: traceColor, dx: 6 + echo * 12, dy: 0, lw: 1, alpha: 0.2 + echo * 0.2 }];

      for (const ch of channels) {
        ctx.save();
        ctx.globalAlpha = ch.alpha ?? 1;
        ctx.strokeStyle = ch.color;
        ctx.lineWidth = ch.lw;
        if (blur > 0.18 && p === 0 && ch.dx === 0) {
          ctx.shadowColor = traceColor;
          ctx.shadowBlur = blur * 10;
        }
        ctx.beginPath();
        for (let i = 0; i < samples; i++) {
          const x = (i / (samples - 1)) * width + ch.dx;
          const idle =
            Math.sin(i * 0.11 + phase * 1.1) * 0.12 +
            Math.sin(i * 0.045 - phase * 0.7) * 0.08;
          const v = playing ? waveform[i] : idle;
          const y = Math.max(4, Math.min(height - 4, midY + v * amp + ch.dy));
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Tiny corner readout for peak activity
    if (playing && high > 0.02) {
      ctx.fillStyle = 'rgba(238, 231, 216, 0.35)';
      ctx.fillRect(width - 6, height - Math.max(3, high * height * 0.85), 3, Math.max(3, high * height * 0.85));
    }

    if (!reducedMotion.matches) {
      rafId = requestAnimationFrame(drawFrame);
    }
  }

  function start() {
    resize();
    cancelAnimationFrame(rafId);
    drawFrame();
  }

  function onResize() {
    resize();
    if (reducedMotion.matches) drawFrame();
  }

  window.addEventListener('resize', onResize);
  reducedMotion.addEventListener('change', start);

  return {
    start,
    renderOnce: drawFrame,
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      reducedMotion.removeEventListener('change', start);
    },
  };
}
