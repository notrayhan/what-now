# what-now

Static website for Seattle indie/dreampop band "what now". Pure static HTML, CSS, and modular vanilla JavaScript with zero build step and zero bundlers, deployed on GitHub Pages.

Concept: Early-2000s starry personal band homepage (inspired by gakhed.com) with beveled Windows-98 preview player and 88x31 web badges.

## Architecture
- `index.html`: Top marquee banner, 3-column early-2000s layout (left Welcome + beveled player + scope & fx + Seattle clock, center band shrine + Linktree buttons + tabs, right Latest Album + Top Single + TV decor).
- `assets/css/styles.css`: Starry repeating tile, Georgia serif yellow/red title shadow, Windows-98 beveled controls, green CRT borders, gakhed-style mobile stack (`< 960px`), and `prefers-reduced-motion`.
- `assets/js/data.js`: Track metadata, streaming links, and bio text. Keep `[FILL IN]` markers until real info is provided.
- `assets/js/crt-canvas.js`: Scope & FX oscilloscope with RGB fuzz split, echo ghost trail, and molten overload mode.
- `assets/js/deck.js`: Dual-deck 200ms crossfading Web Audio player, seek bar, `BLUR` / `FUZZ` / `ECHO` sliders, `WARP` toggle (0.72x tape speed), and silent simulation fallback.
- `assets/js/main.js`: Linktree buttons, preview cards, tab switcher (`Home`, `Music`, `Lyrics`), keyboard shortcuts (`Space`, `Escape`), and easter eggs.
- `assets/audio/`: MP3 preview clips (`blur`, `whatever`, `vertigo`, `leave`).

## Easter Eggs (Preserve When Editing)
1. Signal Overload mode: Type `blur` anywhere or push both `BLUR` and `FUZZ` knobs to `>= 95%`.
2. Warp mode: Click the `WARP` button in `scope & fx` or the `cassette.gif` badge (`0.72x` pitch-dropped playback).
3. Warp Overload: Both modes active simultaneously triggers combined tape-melt theme and `WARP OVERLOAD` readout.

## Critical Invariants
- Honesty: Never invent member names, bios, booking emails, tour dates, or lyrics.
- Aesthetic: Zero build steps or frameworks. Early-2000s personal site styling with beveled controls and retro badges. Start muted until user interaction.
- Mobile: Keep mobile clean and focused. Hide heavy desktop toys (oscilloscope canvas, sliders, Seattle clock, TV decor) on screens `< 960px`.

## Commands
```bash
python3 -m http.server 8080       # serve static site locally
node --check assets/js/*.js       # syntax check
```

## Guardrails
- Commit approval: Wait for user approval before committing or pushing. Use `git -c http.postBuffer=524288000 push` if artwork pushes hit HTTP 401.
- Preferred skills: `ponytail`, `simple-english`, `impeccable`.
- Delegate mechanical tasks (log summaries, diff summaries, boilerplate) to the local `ollama` MCP tool `ask_local` (`model="qwen"` default).
