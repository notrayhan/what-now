# what now

Static band site for what now (Seattle, WA). Built with plain HTML, CSS, and vanilla JavaScript modules for GitHub Pages. No build step is required.

## Audio previews

The four Apple Music preview `.m4a` files are excluded from git in `.gitignore` because Apple prohibits hosting or redistributing its encoded preview files. DistroKid is non-exclusive, so you can export 30-second clips from your own masters, place them in `assets/audio/` as `blur-preview.m4a`, `whatever-preview.m4a`, `vertigo-preview.m4a`, and `leave-preview.m4a` (or update the paths in `assets/js/data.js`), and remove the ignore line in `.gitignore`. When audio files are absent, the deck runs visual simulation mode cleanly.

## Content to fill in

Open `assets/js/data.js` and replace each `[FILL IN: ...]` value: Bandcamp URL, duo member names, extended bio, booking email, upcoming shows, and lyrics.

## Easter eggs

- Type `blur` anywhere on the keyboard, or push both `BLUR` and `FUZZ` to 95 percent or higher, to toggle Signal Overload mode.
- Click the cassette shell or the top-right chassis screw to toggle Warp mode (`0.72x` pitch-dropped playback and a hidden tape note).
