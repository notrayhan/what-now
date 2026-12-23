import { BAND, LINKS, TRACKS, RELEASES, SHOWS } from './data.js';
import { createCrtCanvas } from './crt-canvas.js';
import { createDeck } from './deck.js';

const ICON_PATHS = {
  spotify: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm4.6 14.4a.75.75 0 0 1-1 .25c-2.8-1.7-6.3-2.1-10.4-1.15a.75.75 0 1 1-.34-1.46c4.5-1.03 8.4-.58 11.5 1.32a.75.75 0 0 1 .24 1.04zm1.2-2.7a.94.94 0 0 1-1.3.3c-3.2-1.95-8.1-2.52-11.9-1.38a.94.94 0 1 1-.54-1.8c4.33-1.3 9.7-.67 13.43 1.6a.94.94 0 0 1 .31 1.28zm.1-2.8c-3.84-2.28-10.17-2.49-13.84-1.37a1.12 1.12 0 1 1-.65-2.15c4.21-1.28 11.21-1.03 15.63 1.6a1.12 1.12 0 0 1-1.14 1.92z',
  apple: 'M16.4 12.7c0-2.1 1.7-3.1 1.8-3.2-1-1.5-2.5-1.7-3-1.7-1.3-.1-2.5.8-3.1.8-.6 0-1.6-.8-2.7-.8-1.4 0-2.6.8-3.3 2-1.4 2.5-.4 6.1 1 8.1.7 1 1.5 2.1 2.5 2 .9 0 1.4-.6 2.6-.6 1.2 0 1.6.6 2.6.6 1.1 0 1.8-1 2.4-2 .8-1.1 1.1-2.2 1.1-2.3-.1 0-1.9-.7-1.9-2.9zM14.3 6.3c.6-.7 1-1.7.9-2.7-.9 0-1.9.6-2.5 1.3-.5.6-1 1.6-.9 2.6 1 .1 1.9-.5 2.5-1.2z',
  bandcamp: 'M2 18L7.5 6H22l-5.5 12H2z',
  instagram: 'M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm0 2a3 3 0 0 0-3 3v10a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V7a3 3 0 0 0-3-3H7zm5 3.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zm5.25-3.25a1 1 0 1 1 0 2 1 1 0 0 1 0-2z',
  tiktok: 'M14 3h2.6a4.4 4.4 0 0 0 3.4 3.4V9a7 7 0 0 1-3.4-.9V14a6 6 0 1 1-6-6c.35 0 .69.03 1 .08v2.75a3.4 3.4 0 1 0 2.4 3.25V3z',
};

const el = (id) => document.getElementById(id);
const audioEl = el('audio-el');
const sleeve3d = el('sleeve-3d');
const sleeveImg = el('sleeve-img');
const sleeveBackTitle = el('sleeve-back-title');
const sleeveBackMeta = el('sleeve-back-meta');
const crtBackdrop = el('crt-backdrop');
const cornerStatusText = el('corner-status-text');
const signalToast = el('signal-toast');
const drawerBackdrop = el('drawer-backdrop');

let overload = false;
let currentAccent = TRACKS[0].accent;
let pointerX = 0;
let pointerY = 0;
let toastTimer = 0;
let activeDrawer = null;
let lastTriggerBtn = null;
let typedBuffer = '';

function showToast(msg) {
  signalToast.textContent = msg;
  signalToast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    signalToast.hidden = true;
  }, 2600);
}

function setOverload(next) {
  overload = next;
  document.body.classList.toggle('overload', overload);
  cornerStatusText.textContent = overload ? 'SIGNAL OVERLOAD' : BAND.origin.toUpperCase();
  showToast(overload ? 'Overload mode on. Type "blur" or lower knobs to reset.' : 'Signal back to normal.');
}

// Render pinned corner links
const cornerLinks = el('corner-links');
LINKS.forEach((link) => {
  const node = document.createElement(link.url ? 'a' : 'button');
  node.className = `corner-link${link.url ? '' : ' is-placeholder'}`;
  if (link.url) {
    node.href = link.url;
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
  } else {
    node.type = 'button';
    node.title = link.placeholder;
    node.addEventListener('click', () => showToast(link.placeholder));
  }
  node.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON_PATHS[link.id] || ''}"/></svg><span>${link.label}</span>`;
  cornerLinks.appendChild(node);
});

// Wire deck + CRT canvas
const deck = createDeck({
  tracks: TRACKS,
  audioEl,
  onTrackChange(tr) {
    currentAccent = tr.accent;
    document.documentElement.style.setProperty('--accent', tr.accent);
    sleeveImg.src = tr.cover;
    sleeveImg.alt = `${tr.title} cover art`;
    sleeveBackTitle.textContent = tr.title;
    sleeveBackMeta.textContent = `${tr.type} · ${tr.year} · ${tr.fullDuration}`;
    crtBackdrop.style.backgroundImage =
      `radial-gradient(circle at 50% 44%, color-mix(in srgb, ${tr.accent} 20%, transparent), transparent 56%), url('assets/img/band-road.jpg')`;
  },
  onFxChange() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) crt.renderOnce();
  },
  onOverloadTrigger(active) {
    setOverload(active);
  },
  onToast: showToast,
});

const crt = createCrtCanvas(el('crt-canvas'), () => {
  const m = deck.getMetrics();
  const fx = deck.getFx();
  sleeve3d.classList.toggle('is-playing', m.playing);
  return {
    bass: m.bass,
    mid: m.mid,
    high: m.high,
    waveform: m.waveform,
    playing: m.playing,
    blur: fx.blur / 100,
    fuzz: fx.fuzz / 100,
    echo: fx.echo / 100,
    overload,
    accent: currentAccent,
    pointerX,
    pointerY,
  };
});
crt.start();

// Clear CRT boot flash once complete
window.setTimeout(() => document.body.classList.remove('crt-booting'), 600);

// 3D sleeve click toggles playback
sleeve3d.addEventListener('click', () => deck.togglePlay());

// Subtle 3D pointer tilt for stage + sleeve
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
window.addEventListener('pointermove', (e) => {
  if (reducedMotion.matches) return;
  pointerX = (e.clientX / window.innerWidth - 0.5) * 2;
  pointerY = (e.clientY / window.innerHeight - 0.5) * 2;
  document.documentElement.style.setProperty('--tilt-y', `${(pointerX * 14).toFixed(2)}deg`);
  document.documentElement.style.setProperty('--tilt-x', `${(-pointerY * 11).toFixed(2)}deg`);
});

// Populate Drawers
function renderListen() {
  const root = el('listen-content');
  const list = document.createElement('div');
  list.className = 'release-list';

  RELEASES.forEach((rel) => {
    const row = document.createElement('div');
    row.className = 'release-row';
    const trackMarkup =
      rel.tracks.length > 1
        ? `<ul class="release-tracks">${rel.tracks.map((t, i) => `<li>${i + 1}. ${t}</li>`).join('')}</ul>`
        : '';

    row.innerHTML = `
      <img class="release-cover" src="${rel.cover}" alt="${rel.title} cover art" width="96" height="96">
      <div class="release-meta">
        <h3>${rel.title}</h3>
        <p class="release-sub">${rel.type} · ${rel.date}</p>
        ${trackMarkup}
        <div class="release-actions">
          <button type="button" class="action-btn action-btn-primary" data-play-slot="${rel.trackSlotId}">Play preview</button>
          <a class="action-btn" href="${rel.appleUrl}" target="_blank" rel="noopener noreferrer">Apple Music</a>
          <a class="action-btn" href="https://open.spotify.com/artist/71gIp38v03TQZOVwrgOEvp" target="_blank" rel="noopener noreferrer">Spotify</a>
        </div>
      </div>
    `;
    list.appendChild(row);
  });

  root.innerHTML = '';
  root.appendChild(list);

  root.querySelectorAll('[data-play-slot]').forEach((btn) => {
    btn.addEventListener('click', () => {
      deck.loadTrackById(btn.getAttribute('data-play-slot'), true);
      closeDrawer();
    });
  });
}

function renderShows() {
  const root = el('shows-content');
  const rows = SHOWS.map(
    (s) => `
      <tr>
        <td>${s.date}</td>
        <td>${s.city}</td>
        <td>${s.venue}</td>
        <td>${s.status}</td>
      </tr>
    `
  ).join('');
  root.innerHTML = `
    <table class="shows-table">
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">City</th>
          <th scope="col">Venue</th>
          <th scope="col">Status</th>
        </tr>
      </thead>
      <tbody>${rows}</tbody>
    </table>
    <p class="shows-note">No public dates posted yet. Replace the placeholder row in assets/js/data.js when shows are booked.</p>
  `;
}

function renderEpk() {
  const root = el('epk-content');
  const photos = BAND.pressPhotos
    .map(
      (p) => `
        <a class="epk-press-item" href="${p.src}" target="_blank" rel="noopener noreferrer">
          <img src="${p.src}" alt="${p.label}">
          <span>${p.label} (${p.dimensions})</span>
        </a>
      `
    )
    .join('');

  root.innerHTML = `
    <div class="epk-top">
      <img class="epk-photo" src="assets/img/band-road.jpg" alt="what now duo photo on a night road">
      <div>
        <div class="epk-title-row">
          <h3>${BAND.name}</h3>
          <span class="epk-stamp">VENUE SPEC SHEET</span>
        </div>
        <p class="epk-bio">${BAND.bio}</p>
      </div>
    </div>
    <div class="epk-grid">
      <div>
        <p class="epk-field-label">Origin &amp; Genre</p>
        <p class="epk-field-value">${BAND.origin} · ${BAND.genre}</p>
      </div>
      <div>
        <p class="epk-field-label">Streaming Highlight</p>
        <p class="epk-field-value">${BAND.streamsHighlight}</p>
      </div>
      <div>
        <p class="epk-field-label">Lineup</p>
        <p class="epk-field-value">${BAND.members}</p>
      </div>
      <div>
        <p class="epk-field-label">Booking</p>
        <p class="epk-field-value">${BAND.bookingEmail}</p>
      </div>
    </div>
    <div class="epk-press-strip">${photos}</div>
  `;
}

function renderLyrics(selectedId = TRACKS[0].id) {
  const root = el('lyrics-content');
  const active = TRACKS.find((t) => t.id === selectedId) || TRACKS[0];
  const tabs = TRACKS.map(
    (t) =>
      `<button type="button" class="lyrics-tab" role="tab" aria-selected="${t.id === active.id}" data-lyric-id="${t.id}">${t.title}</button>`
  ).join('');
  root.innerHTML = `
    <div class="lyrics-tabs" role="tablist" aria-label="Track lyrics">${tabs}</div>
    <pre class="lyrics-text">${active.lyrics}</pre>
  `;
  root.querySelectorAll('[data-lyric-id]').forEach((btn) => {
    btn.addEventListener('click', () => renderLyrics(btn.getAttribute('data-lyric-id')));
  });
}

renderListen();
renderShows();
renderEpk();
renderLyrics();

// Drawer toggle + focus handling
function openDrawer(name, trigger) {
  const target = el(`drawer-${name}`);
  if (!target) return;
  if (activeDrawer === name) {
    closeDrawer();
    return;
  }
  closeDrawer(false);
  activeDrawer = name;
  lastTriggerBtn = trigger || null;
  drawerBackdrop.hidden = false;
  target.hidden = false;
  document.querySelectorAll('.footswitch').forEach((btn) => {
    btn.setAttribute('aria-expanded', String(btn.getAttribute('data-drawer') === name));
  });
  const closeBtn = target.querySelector('[data-close-drawer]');
  if (closeBtn) closeBtn.focus();
}

function closeDrawer(restoreFocus = true) {
  if (!activeDrawer) return;
  const target = el(`drawer-${activeDrawer}`);
  if (target) target.hidden = true;
  drawerBackdrop.hidden = true;
  document.querySelectorAll('.footswitch').forEach((btn) => btn.setAttribute('aria-expanded', 'false'));
  activeDrawer = null;
  if (restoreFocus && lastTriggerBtn) lastTriggerBtn.focus();
}

document.querySelectorAll('.footswitch').forEach((btn) => {
  btn.addEventListener('click', () => openDrawer(btn.getAttribute('data-drawer'), btn));
});

document.querySelectorAll('[data-close-drawer]').forEach((btn) => {
  btn.addEventListener('click', () => closeDrawer());
});

drawerBackdrop.addEventListener('click', () => closeDrawer());

// Keyboard shortcuts: Escape closes drawer, Space toggles play, typing "blur" triggers Overload easter egg
window.addEventListener('keydown', (e) => {
  const tag = e.target && e.target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

  if (e.key === 'Escape' && activeDrawer) {
    closeDrawer();
    return;
  }

  if (e.code === 'Space' && !activeDrawer && tag !== 'BUTTON' && tag !== 'A') {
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
