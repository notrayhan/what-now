import { LINKS, TRACKS, RELEASES } from './data.js?v=20261226c';
import { createOscilloscope } from './crt-canvas.js';
import { createDeck } from './deck.js';

const ICON_PATHS = {
  spotify: 'M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z',
  apple: 'M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.63-.77 1.06-1.84.94-2.91-.91.04-2.02.61-2.67 1.37-.58.67-1.09 1.76-.95 2.81 1.02.08 2.05-.5 2.68-1.27z',
  instagram: 'M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z',
  tiktok: 'M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.24 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z',
};

const el = (id) => document.getElementById(id);
const toastEl = el('signal-toast');
const scopeMode = el('scope-mode');

let overload = false;
let isWarped = false;
let currentAccent = '#9ed176';
let typedBuffer = '';
let activeTab = 'home';

function updateScopeStatus() {
  if (overload && isWarped) {
    scopeMode.textContent = 'WARP OVERLOAD';
  } else if (overload) {
    scopeMode.textContent = 'OVERLOAD';
  } else if (isWarped) {
    scopeMode.textContent = 'WARP 0.72×';
  } else {
    scopeMode.textContent = 'CLEAN';
  }
}

function setOverload(next) {
  overload = next;
  document.body.classList.toggle('overload', overload);
  updateScopeStatus();
}

function setWarped(next) {
  isWarped = next;
  updateScopeStatus();
}

// Render Linktree links as matching beveled 88x31 web badges (skips empty Bandcamp)
const linkButtons = el('link-buttons');
LINKS.filter((l) => Boolean(l.url)).forEach((link) => {
  const a = document.createElement('a');
  a.className = `badge-88x31-link btn-${link.id}`;
  a.href = link.url;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  a.title = link.label;
  a.setAttribute('aria-label', link.label);
  a.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[link.id] || ''}"/></svg><span>${link.label}</span>`;
  linkButtons.appendChild(a);
});

// Initialize dual-deck preview player + retro oscilloscope
const deck = createDeck({
  tracks: TRACKS,
  audioA: el('audio-a'),
  audioB: el('audio-b'),
  onTrackChange(tr) {
    currentAccent = tr.accent;
    renderLyrics(tr.id);
  },
  onFxChange() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) scope.renderOnce();
  },
  onOverloadTrigger: setOverload,
  onWarpChange: setWarped,
});

const scope = createOscilloscope(el('scope-canvas'), () => {
  const m = deck.getMetrics();
  const fx = deck.getFx();
  return {
    waveform: m.waveform,
    bass: m.bass,
    mid: m.mid,
    high: m.high,
    blur: fx.blur / 100,
    fuzz: fx.fuzz / 100,
    echo: fx.echo / 100,
    playing: m.playing,
    warped: m.warped,
    overload,
    accent: currentAccent,
  };
});
scope.start();

// Wire 88x31 listen button to player toggle
const badgeListen = el('badge-listen');
if (badgeListen) badgeListen.addEventListener('click', () => deck.togglePlay());

// Real visitor counter (counts once per session; falls back to ------ when offline)
const visitorEl = el('visitor-count');
if (visitorEl) {
  const key = 'what-now-visited';
  const already = sessionStorage.getItem(key) === '1';
  const endpoint = already
    ? 'https://abacus.jasoncameron.dev/get/notrayhan-what-now/home'
    : 'https://abacus.jasoncameron.dev/hit/notrayhan-what-now/home';
  fetch(endpoint)
    .then((r) => (r.ok ? r.json() : null))
    .then((data) => {
      if (data && Number.isFinite(data.value)) {
        sessionStorage.setItem(key, '1');
        visitorEl.textContent = String(data.value).padStart(6, '0');
      }
    })
    .catch(() => {
      // Keep honest blank readout when blocked or offline
    });
}

// Populate Music, Lyrics, Shows, EPK tabs
function renderMusic() {
  const root = el('music-content');
  root.innerHTML = '';
  RELEASES.forEach((rel) => {
    const box = document.createElement('article');
    box.className = 'release-box';
    const trackMarkup =
      rel.tracks.length > 1
        ? `<ol class="release-tracks">${rel.tracks.map((t) => `<li>${t}</li>`).join('')}</ol>`
        : '';
    box.innerHTML = `
      <img src="${rel.cover}" alt="${rel.title} cover art" width="96" height="96">
      <div class="release-info">
        <h3>${rel.title}</h3>
        <p class="muted-meta">${rel.type} · ${rel.date}</p>
        ${trackMarkup}
        <div class="release-btns">
          <button type="button" class="win98-btn" data-play-id="${rel.trackSlotId}"><svg class="win98-icon-play" viewBox="0 0 12 12" width="10" height="10" aria-hidden="true" fill="currentColor"><polygon points="2,1 11,6 2,11"/></svg> play preview</button>
          <a class="win98-btn" href="${rel.appleUrl}" target="_blank" rel="noopener noreferrer">Apple Music</a>
          <a class="win98-btn" href="https://open.spotify.com/artist/71gIp38v03TQZOVwrgOEvp" target="_blank" rel="noopener noreferrer">Spotify</a>
        </div>
      </div>
    `;
    root.appendChild(box);
  });
}

function renderLyrics(selectedId = TRACKS[0].id) {
  const active = TRACKS.find((t) => t.id === selectedId) || TRACKS[0];
  const tabs = TRACKS.map(
    (t) => `<button type="button" class="win98-btn lyrics-tab" aria-pressed="${t.id === active.id}" data-lyric-id="${t.id}">${t.title}</button>`
  ).join('');
  const root = el('lyrics-content');
  root.innerHTML = `
    <div class="lyrics-tabs">${tabs}</div>
    <pre class="lyrics-pre">${active.lyrics}</pre>
  `;
  root.querySelectorAll('[data-lyric-id]').forEach((btn) => {
    btn.addEventListener('click', () => renderLyrics(btn.getAttribute('data-lyric-id')));
  });
}

function switchTab(name) {
  activeTab = name;
  ['home', 'music', 'lyrics'].forEach((t) => {
    el(`tab-${t}`).hidden = t !== name;
  });
  document.querySelectorAll('.pipe-link').forEach((btn) => {
    if (btn.getAttribute('data-tab') === name) btn.setAttribute('aria-current', 'page');
    else btn.removeAttribute('aria-current');
  });
}

document.querySelectorAll('.pipe-link').forEach((btn) => {
  btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
});

renderMusic();
renderLyrics();

// Wire delegated play buttons across sidebars and music tab
document.addEventListener('click', (e) => {
  const playBtn = e.target.closest('[data-play-id]');
  if (playBtn) deck.playById(playBtn.getAttribute('data-play-id'));
});

// Keyboard shortcuts: Space toggles play, Escape returns Home, typing "blur" triggers Signal Overload
window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
  if (e.key === 'Escape' && activeTab !== 'home') {
    switchTab('home');
    return;
  }
  if (e.code === 'Space' && tag !== 'BUTTON' && tag !== 'A') {
    e.preventDefault();
    deck.togglePlay();
    return;
  }
  if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) {
    typedBuffer = (typedBuffer + e.key.toLowerCase()).slice(-8);
    if (typedBuffer.endsWith('blur')) {
      typedBuffer = '';
      setOverload(!overload);
    }
  }
});

// Live Seattle clock using anime-girl digit GIFs (strictly America/Los_Angeles)
const clockEl = el('seattle-clock');
const dateEl = el('seattle-date');
if (clockEl && dateEl) {
  const timeFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const dateFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  // Create persistent digit img slots so only changed digits swap src each second
  const slots = [];
  clockEl.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    if (i === 2 || i === 4) {
      const sep = document.createElement('span');
      sep.className = 'nixie-sep';
      sep.textContent = ':';
      sep.setAttribute('aria-hidden', 'true');
      clockEl.appendChild(sep);
    }
    const img = document.createElement('img');
    img.className = 'nixie-digit';
    img.alt = '0';
    img.src = 'assets/img/digits/0.gif';
    clockEl.appendChild(img);
    slots.push(img);
  }

  let prev = '';
  const tickClock = () => {
    const now = new Date();
    const digits = timeFmt.format(now).replace(/\D/g, '').slice(0, 6).padStart(6, '0');
    clockEl.setAttribute('aria-label', `${digits.slice(0, 2)}:${digits.slice(2, 4)}:${digits.slice(4, 6)} seattle time`);
    if (digits !== prev) {
      for (let i = 0; i < 6; i++) {
        if (digits[i] !== prev[i]) {
          slots[i].src = `assets/img/digits/${digits[i]}.gif`;
          slots[i].alt = digits[i];
        }
      }
      prev = digits;
    }
    dateEl.textContent = dateFmt.format(now).toLowerCase();
  };
  tickClock();
  window.setInterval(tickClock, 1000);
}

// Playful header variations on click
const wordmarkEl = el('wordmark');
if (wordmarkEl) {
  const variants = ['what now', 'what now?', 'what, now?', 'what now...', 'what?! now?!'];
  let vIdx = 0;
  wordmarkEl.addEventListener('click', () => {
    vIdx = (vIdx + 1) % variants.length;
    wordmarkEl.textContent = variants[vIdx];
  });
}

switchTab('home');
