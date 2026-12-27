# what-now

Static website for Seattle indie/dreampop band "what now". Pure static HTML, CSS, and modular vanilla JavaScript with zero build step and zero bundlers, deployed on GitHub Pages.

Concept: Early-2000s starry personal band homepage (inspired by gakhed.com) with beveled Windows-98 preview player and 88x31 web badges.

## Architecture
- `index.html`: Top marquee banner, 3-column early-2000s layout (left Welcome + beveled player + 88x31 badges, center band shrine + Linktree buttons + preview cards + tabs, right Latest Album + Top Single + Scope & FX).
- `assets/css/styles.css`: Starry night repeating tile, Georgia serif yellow/red title shadow, Windows-98 beveled controls, green CRT borders, mobile stack (`< 960px`), and `prefers-reduced-motion`.
- `assets/js/data.js`: Track metadata, social links, and bio text. Keep `[FILL IN]` markers until real info is provided.
- `assets/js/crt-canvas.js`: Compact Scope & FX oscilloscope with RGB fuzz split and echo ghost trail.
- `assets/js/deck.js`: Dual-deck 200ms crossfading Web Audio preview player, `BLUR` / `FUZZ` / `ECHO` sliders, `WARP 0.72x`, and silent simulation fallback.
- `assets/js/main.js`: Linktree buttons (skips empty URLs), preview cards, tab switcher (`Home`, `Music`, `Lyrics`), keyboard shortcuts (`Space`, `Escape`), and easter eggs.
- `assets/audio/`: Local `.m4a` preview clips (gitignored).

## Easter Eggs (Preserve When Editing)
1. Signal Overload mode: Type `blur` anywhere or push both `BLUR` and `FUZZ` knobs to `>= 95%`.
2. Warp mode: Click the `warp 0.72×` button in `scope & fx` or the `cassette.gif` badge (`0.72x` pitch-dropped playback).

## Critical Invariants
- Audio legal rule: Never commit Apple Music `previewUrl` files. Keep `assets/audio/*.m4a` in `.gitignore` until replaced with clips exported from the band's own masters.
- Honesty: Never invent member names, bios, booking emails, tour dates, or lyrics.
- Aesthetic guardrails: Zero build step. No generic SaaS card styles or gradient blobs. Start muted until user interaction. Keep the mobile deck touch-usable and collapsible.

## Commands
```bash
python3 -m http.server 8080       # serve static site locally
node --check assets/js/*.js       # syntax check
```

## Guardrails
- Commit author: `rayhan <54970814+notrayhan@users.noreply.github.io>`. Wait for user approval before committing or pushing. Use `git -c http.postBuffer=524288000 push` if artwork pushes hit HTTP 401.
- Preferred skills: `ponytail`, `simple-english`, `impeccable`.
- Delegate mechanical tasks (log summaries, diff summaries, boilerplate) to the local `ollama` MCP tool `ask_local` (`model="qwen"` default).
