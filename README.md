# NEON TETHER

> **Live Demo:** `https://bayturganovvv.github.io/neon-tether/` (placeholder until GitHub Pages finishes deploying)

One-touch cyberpunk physics swing runner built with Vanilla ES Modules, HTML5 Canvas2D, procedural WebAudio, and Vite.

## Controls
- **Hold Pointer / Touch / `Space` / `ArrowUp` / `W`:** Fire neon tether to the nearest anchor ahead and swing on a circular pendulum arc.
- **Release:** Launch forward with preserved momentum. Releasing inside the upward-forward optimal arc triggers a **Perfect Release** (+speed boost, `+1` combo, harmonic chime).
- **Near Miss:** Skimming within ~12px of any laser wall, spinning blade, or closing gate awards bonus points, `0.15s` slow-motion, and a screen pulse.
- **`P` / `Escape`:** Pause or resume.

## Features
- Deterministic `mulberry32` procedural chunk generator guaranteeing solvable anchor chains.
- **Ghost Replay:** Bit-exact input recording & replay against matching seeded runs.
- **Daily Challenge:** Shared daily seed (`YYYY-MM-DD`) with today's best and streak counter.
- **Unlockable Skins:** 5 milestone-unlocked tether & trail styles (`Cyan Pulse`, `Magenta Surge`, `Solar Gold`, `Plasma Violet`, `Prism Hyper`).
- **Share Score Card:** Generates an `800×450` PNG summary card and invokes Web Share API / PNG download.
- **Zero-Asset WebAudio + Haptics:** Tension-pitched tether hum, grapple snap, chords, near-miss whoosh, ambient synth pad, and `navigator.vibrate`.
- **PWA + Games Hub Integration:** Installable offline PWA (`manifest.webmanifest` + `sw.js`) with **More Games** navigation back to the Games marketplace.

## How to Run Locally
```bash
npm install
npm run dev
```

Run tests & build production bundle:
```bash
npm test
npm run build
```

## How to Deploy
Push this repository to GitHub with `main` branch. The included [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml) workflow automatically runs tests, builds with `VITE_BASE="/<repo-name>/"`, and publishes `dist/` to GitHub Pages.

## Architecture Overview
- `src/core/` — Configuration (`config.js`), fixed-timestep `120Hz` loop with interpolation (`loop.js`), and state/input orchestration (`Game.js`).
- `src/entities/` — `Player`, `Anchor`, `Hazard` (`laser`, `blade`, `gate`).
- `src/systems/` — `PhysicsSystem`, `LevelGenerator`, `CollisionSystem`, `GhostSystem`, `ParticleSystem`, `SkinSystem`.
- `src/audio/` — Procedural WebAudio synthesizer (`AudioEngine.js`).
- `src/ui/` — DPR-aware `Renderer`, `UIManager` (`uz`/`ru`/`en`), and Canvas PNG `ShareCard`.
- `src/utils/` — `mulberry32` seeded PRNG, 2D geometry helpers, versioned `localStorage` wrapper.
