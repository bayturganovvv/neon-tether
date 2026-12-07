# NEON TETHER — Architecture & Development Plan

## 1. Concept & Core Loop
**Neon Tether** is a one-touch cyberpunk physics-swing runner.
- Hold pointer / touch / `Space` to fire a neon energy tether to the best anchor ahead within grapple range and swing along a circular pendulum arc.
- Release at the optimal upward-forward tangent angle (`-55°` to `+15°`) for a **Perfect Release** (+speed boost, `+1` combo, harmonic chime, particle burst).
- Release poorly or swing recklessly near laser walls, spinning blades, closing gates, or the void floor/ceiling — passing within ~12px triggers a **Near Miss** (`0.15s` slow-motion, bonus points, screen pulse, whoosh SFX).
- Instant restart (<300ms) with deterministic seeded generation (`mulberry32`) and deterministic Ghost Replay.

## 2. Project Structure
```
neon-tether/
├── .github/workflows/deploy.yml   # Vite build + GitHub Pages deployment
├── public/
│   ├── manifest.webmanifest       # PWA install metadata
│   ├── sw.js                      # Offline app-shell & runtime cache
│   └── icons/                     # 192, 512, maskable-512 PNG icons
├── src/
│   ├── core/
│   │   ├── config.js              # Design tokens, physics & tuning constants
│   │   ├── loop.js                # Fixed-timestep (120Hz) + interpolated render
│   │   └── Game.js                # State machine, input, juice & orchestration
│   ├── entities/
│   │   ├── Player.js              # Player kinematics, trail ring, tether state
│   │   ├── Anchor.js              # Grapple anchor node & target pulse state
│   │   └── Hazard.js              # Laser wall, spinning blade, closing gate
│   ├── systems/
│   │   ├── PhysicsSystem.js       # Pendulum/Verlet tether + release boost
│   │   ├── LevelGenerator.js      # Seeded solvable chunk generator (mulberry32)
│   │   ├── CollisionSystem.js     # Exact geometry hit + 12px near-miss detector
│   │   ├── GhostSystem.js         # Deterministic input-replay best-run ghost
│   │   ├── ParticleSystem.js      # Sparks, rings, floating callouts
│   │   └── SkinSystem.js          # Milestone-unlocked tether & trail themes
│   ├── audio/
│   │   └── AudioEngine.js         # Zero-asset procedural WebAudio synthesizer
│   ├── ui/
│   │   ├── Renderer.js            # DPR-aware Canvas2D parallax & neon renderer
│   │   ├── ShareCard.js           # Canvas PNG score card + Web Share API
│   │   └── UIManager.js           # Menus, daily challenge, skins, i18n, hub link
│   ├── utils/
│   │   ├── math.js                # Geometry & interpolation helpers
│   │   ├── rng.js                 # mulberry32 seeded PRNG + daily seed
│   │   └── storage.js             # Versioned try/catch localStorage persistence
│   ├── main.js
│   └── style.css
├── tests/
│   └── game.test.mjs              # Unit & physics/ghost/solvability tests
├── PLAN.md
├── PROGRESS.md
├── README.md
├── index.html
├── package.json
└── vite.config.js
```

## 3. Physics & Difficulty Tuning Values
- **Fixed timestep**: `FIXED_DT = 1 / 120` s (`8.333 ms`), max frame delta clamp `0.05` s.
- **Gravity**: `GRAVITY = 980` px/s²; base horizontal speed target `290` px/s (scales gently up to `540` px/s).
- **Anchor targeting**: search anchors ahead (`anchor.x >= player.x - 45` and `dist <= 340`), scored by forward alignment & safe clearance above void floor.
- **Pendulum constraint**: radial distance `<= ropeLen` (shrinks smoothly slightly on initial snap for juicy tension feel); radial velocity outward removed, tangential velocity accelerated by gravity + gentle swing assist (`180` px/s²) so arcs never stall.
- **Perfect Release window**: while attached & moving forward (`vx > 110`), release angle above horizontal between `-55°` and `+15°` -> velocity × `1.20` (clamped to `740` px/s), `combo += 1`, bonus `25 * combo`.
- **Near Miss margin**: `12` px beyond exact hazard radius/width, cooldown once per hazard (`+40` pts, `0.15s` slow-motion at `0.38x` time scale).
- **Solvability guarantee**: each chunk advances `anchor.x` by `210..310` px (scaling gradually with difficulty `0..1`), places anchor `y` in `[115, 290]` in normalized `640`-tall world coordinates, and ensures hazards never intersect the anchor's attach radius (`90px`) or safe downward swing corridor.

## 4. Milestones
1. Scaffold Vite project, `PLAN.md`, `PROGRESS.md`, utilities (`rng`, `math`, `storage`), `config`, fixed-timestep `loop`.
2. Core physics, entities (`Player`, `Anchor`, `Hazard`), solvable `LevelGenerator`, `CollisionSystem` + `Near Miss`.
3. `ParticleSystem`, procedural WebAudio `AudioEngine` (tension hum, chimes, whoosh, pad), camera lead/zoom, parallax starfield & synthwave grid `Renderer`.
4. `GhostSystem` deterministic replay, `SkinSystem` unlocks, Daily Challenge, `ShareCard`, polished `UIManager` (3 languages + "More Games" hub backlink).
5. PWA (`manifest.webmanifest`, `sw.js`, PNG icons), `.github/workflows/deploy.yml`, `README.md`.
6. Comprehensive tests + Vite production build verification + `neon-tether.zip` packaging.
