# AGENTS.md — what-now

## Overview
Static website for Rayhan's 2-person Seattle indie/shoegaze/dreampop band **"what now"** (flagship track: `blur` with 30k+ streams; releases: `dirty laundry` 9-track album, `vertigo`, `blur`, `leave`).

Core concept: **"Late-Night Bedroom Studio CRT + 4-Track Pedalboard"** — pure static HTML, CSS, and modular vanilla JavaScript with **zero build step** and **zero React/Vue/bundler bloat**, ready for GitHub Pages.
- Visual references (tactile controls, framing, mood — not palettes): `poolsuite.net`, `henryheffernan.com`, `kida-mnesia.com`, `musiclab.chromeexperiments.com`, `tone.js` FX chain concepts.

## Current Snapshot
- **Branch**: `main` at `d805553` (`Build v1 pilot CRT and 4-track cassette deck site`), clean working tree, pushed to `https://github.com/notrayhan/what-now`.
- **Verified in Chrome**: Desktop (`1440x900`) and mobile (`390x844`), zero console errors, all 4 local tracks decoded and drove live VU meters (`blur`, `whatever`, `vertigo`, `leave`), knob drag/reset, drawer focus & `Escape` close, both easter eggs, and missing-audio fallback (`NO TAPE · SIM READY`).
- **Pending before public launch**:
  1. Replace `[FILL IN: ...]` placeholders in `assets/js/data.js` (Bandcamp URL, duo member names, extended bio, booking email, upcoming shows, lyrics).
  2. Export 30-second clips from the band's own masters into `assets/audio/` and remove `assets/audio/*.m4a` from `.gitignore` (see Audio Legal Rule below).
  3. Enable GitHub Pages in repository settings and verify real-device mobile touch dragging.

## Architecture & Key Files
- `index.html` — Page shell, pinned corner streaming links, 3D floating album sleeve, 4 CRT drawers (`LISTEN`, `SHOWS`, `EPK`, `LYRICS`), inline SVG favicon, and docked 4-track cassette deck.
- `assets/css/styles.css` — Night-flash palette sampled from band photography (`#0b0b0f`, phosphor green `#9ed176`, orange `#ff5a26`, amber `#e6a94e`, bone paper `#e5e0d4`), CRT scanlines & vignette, 3D sleeve edges, brushed hardware chassis, knob tick marks, mobile deck collapse, `prefers-reduced-motion`.
- `assets/js/data.js` — Discography (`blur`, `dirty laundry`, `vertigo`, `leave`), verified Spotify / Apple Music / Instagram / TikTok links, and `[FILL IN]` markers.
- `assets/js/crt-canvas.js` — Dependency-free lightweight 3D perspective wireframe terrain, orbital tape rings, drifting 3D dust motes, RGB-split oscilloscope waveform, and canvas film grain.
- `assets/js/deck.js` — Web Audio API chain (lowpass filter, waveshaper fuzz, feedback echo delay, `AnalyserNode`), spinning cassette reels, dual VU meters, draggable rotary knobs (`BLUR`, `FUZZ`, `ECHO` supporting drag, scroll wheel, arrow keys, and double-click reset), and silent visual simulation when audio is absent.
- `assets/js/main.js` — Pointer-driven 3D sleeve tilt, drawer focus handling, keyboard shortcuts (`Space` play/pause, `Escape` closes drawers), and both easter eggs.
- `assets/img/` — `band-road.jpg` + four 1000×1000 release covers (`cover-blur.jpg`, `cover-dirty-laundry.jpg`, `cover-vertigo.jpg`, `cover-leave.jpg`).
- `assets/audio/` — Local-only `.m4a` preview clips (**gitignored**).

## Easter Eggs (Preserve When Editing)
1. **Signal Overload mode**: Type `blur` anywhere on the keyboard OR push both `BLUR` and `FUZZ` to `>= 95%` (shifted CRT palette, jitter, heavier scanlines).
2. **Warp mode**: Click the cassette shell OR the top-right chassis screw (`0.72×` pitch-dropped playback with `preservesPitch = false`, slower reels, hidden `tape 04 · seattle bedroom` note).

## Settled Rules & Constraints
- **Audio legal / copyright rule (CRITICAL)**:
  - **NEVER commit Apple Music `previewUrl` `.m4a` files** to git (Apple prohibits downloading/hosting/redistributing them, and its CDN omits CORS headers needed for Web Audio). Keep `assets/audio/*.m4a` in `.gitignore` until replaced with self-exported master clips.
  - DistroKid is non-exclusive, so the band owns its masters and may legally host 30-second clips exported from its own master files.
- **No invented band facts**: Never make up duo member names, bio copy, booking emails, tour dates, or song lyrics. Keep `[FILL IN]` markers until the user provides real info.
- **Aesthetic guardrails**: Keep zero build step and zero generic AI/SaaS tropes (no rounded glassmorphism cards, no centered Inter hero, no stock gradient blobs). Start paused/muted until user interaction, respect `prefers-reduced-motion`, and keep the mobile deck collapsible and touch-usable.

## Commands & Verification
```bash
python3 -m http.server 8080       # serve static site locally
node --check assets/js/*.js       # JS syntax check
```
Verify in Chrome on desktop (`1440x900`) and mobile (`390x844`): zero console errors, knob drag/reset, drawer open/close, both easter eggs, audio playback (if local `.m4a` present), and graceful missing-audio simulation (`NO TAPE · SIM READY`).

## Workflow & Guardrails
- **Git & pushing**: Commit author `rayhan <54970814+notrayhan@users.noreply.github.io>`. Wait for user approval before committing/pushing unless explicitly requested. Because artwork pushes exceed 1 MiB and can hit chunked HTTP 401, use `git -c http.postBuffer=524288000 push` if needed.
- **Preferred skills**: `ponytail`, `simple-english`, `grilling` / `grill-me`, `impeccable`, `design-taste-frontend`.
- **Local Ollama MCP delegation**:
  - Delegate high-input/low-output mechanical chores (log summaries, diff summaries, regex, boilerplate, commit messages) to the local `ollama` MCP tool `ask_local`.
  - When analyzing a local file or log, pass `input_path` so the raw file never enters cloud context.
  - Use `model="qwen"` for fast mechanical tasks and `model="gemma"` for heavier single-file reasoning or explanations.
  - Leave `think=False` unless a reasoning task genuinely benefits from chain-of-thought output.
  - Keep multi-file edits, architecture decisions, and final debugging in the cloud model.
