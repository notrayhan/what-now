import { LINKS, TRACKS, RELEASES } from './data.js?v=20261226';
import { createOscilloscope } from './crt-canvas.js';
import { createDeck } from './deck.js';

const ICON_PATHS = {
  spotify: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.75.75 0 0 1-1 .25c-2.8-1.7-6.3-2.1-10.4-1.15a.75.75 0 1 1-.34-1.46c4.5-1.03 8.4-.58 11.5 1.32a.75.75 0 0 1 .24 1.04zm1.2-2.7a.94.94 0 0 1-1.3.3c-3.2-1.95-8.1-2.52-11.9-1.38a.94.94 0 1 1-.54-1.8c4.33-1.3 9.7-.67 13.43 1.6a.94.94 0 0 1 .31 1.28zm.1-2.8c-3.84-2.28-10.17-2.49-13.84-1.37a1.12 1.12 0 1 1-.65-2.15c4.21-1.28 11.21-1.03 15.63 1.6a1.12 1.12 0 0 1-1.14 1.92z',
  apple: 'M16.4 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.5-2.5-1.7-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.8-1.4 0-2.6.8-3.3 2-1.4 2.5-.4 6.1 1 8.1.7 1 1.5 2.1 2.5 2 .9 0 1.4-.6 2.6-.6 1.2 0 1.6.6 2.6.6 1.1 0 1.8-1 2.4-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-1.9-.7-1.9-2.9zM14.3 6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z',
  instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm5.25-3.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2z',
  tiktok: 'M14 3h2.6a4.4 4.4 0 0 0 3.4 3.4V9a7 7 0 0 1-3.4-.9V14a6 6 0 1 1-6-6c.35 0 .69.03 1 .08v2.75a3.4 3.4 0 1 0 2.4 3.25V3z',
};

const el = (id) => document.getElementById(id);
const toastEl = el('signal-toast');
const scopeMode = el('scope-mode');

let overload = false;
let currentAccent = '#9ed176';
let toastTimer = 0;
let typedBuffer = '';
let activeTab = 'home';

function showToast(msg) {
  toastEl.textContent = msg;
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    toastEl.hidden = true;
  }, 2600);
}

function setOverload(next) {
  overload = next;
  document.body.classList.toggle('overload', overload);
  scopeMode.textContent = overload ? 'OVERLOAD' : 'CLEAN';
  showToast(overload ? 'Overload is on. Type "blur" or lower the sliders to turn it off.' : 'Overload is off.');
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
  onToast: showToast,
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
          <button type="button" class="win98-btn" data-play-id="${rel.trackSlotId}">▶ play preview</button>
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
