# Technical Blueprint: Retro 2-Player Foil Fencing Game (`DESIGN.md`)

## 1. Branch & Architecture Overview
- **Branch:** `feat-webbasedfencinggame2026`
- **Runtime:** Single-Container Node.js 20 (`node:20-alpine`) + Express serving static files on port `8080`.
- **Subpath Safe:** Deployed behind `/demo/index.html`. ALL static assets MUST use relative paths without leading slash (`href="styles.css"`, `src="audio.js"`). All API calls (if any) use relative `api/...`.

## 2. Modular File Tree
```
├── Dockerfile                   # Node.js alpine container exposing port 8080
├── package.json                 # Express server dependencies
├── server.js                    # Express static server on 0.0.0.0:8080 with healthcheck /healthz
├── DESIGN.md                    # System architecture & interface contracts
├── cloudbuild.yaml              # Preserved Cloud Run deployment pipeline
├── README.md                    # Project documentation
└── public/
    ├── index.html               # Main arena view, apparatus scoreboard, CRT scanline overlay
    ├── styles.css               # Retro 80s arcade CRT styles, pixel typography, apparatus lamps
    ├── audio.js                 # Web Audio API synthesizers (foil clash, buzzers, referee whistle)
    ├── game.js                  # Physics, controls, hitboxes, priority/right-of-way rules engine
    └── app.js                   # Match lifecycle orchestrator, UI HUD binding, start/pause/restart
```

## 3. DOM IDs & UI Elements Contract
- `#fencing-arena`: Container holding the scoreboard and canvas.
- `#piste-canvas`: `<canvas id="piste-canvas" width="960" height="420"></canvas>`.
- **Scoreboard Apparatus:**
  - `#score-p1`: P1 score display (0 to 5).
  - `#score-p2`: P2 score display (0 to 5).
  - `#match-timer`: Countdown display `MM:SS` (starts at 02:00).
  - `#match-status`: Match state text (e.g., "EN GARDE", "PRÊTS", "ALLEZ!", "HALTE", "POINT P1").
  - Apparatus Lamps:
    - `#lamp-p1-green`: P1 valid touch light (Active class: `.lit-green`).
    - `#lamp-p1-white`: P1 off-target/missed push light (Active class: `.lit-white`).
    - `#lamp-p2-white`: P2 off-target/missed push light (Active class: `.lit-white`).
    - `#lamp-p2-red`: P2 valid touch light (Active class: `.lit-red`).
- **HUD & Controls:**
  - `#overlay-screen`: Start / Pause / Victory modal overlay.
  - `#overlay-title`: "RETRO FOIL FENCING", "VICTORY P1", etc.
  - `#overlay-subtitle`: Instructions & outcome details.
  - `#btn-start-match`: Start / Restart duel button.
  - `#btn-mute`: Audio toggle button.

## 4. Script Load Order & Global JS Contracts
`<script src="audio.js"></script>` -> `<script src="game.js"></script>` -> `<script src="app.js"></script>`

### `window.FencingAudio` Contract (`audio.js`)
- `init()`: Lazily instantiates `AudioContext` on first user gesture.
- `playClash()`: Metallic foil blade parry clash (square/sawtooth high-pass sweep).
- `playValidTouch()`: Clean touch apparatus buzzer (low square pulse).
- `playOffTarget()`: Missed push whoosh/thud (filtered noise burst).
- `playWhistle()`: Referee whistle ("Allez" / "Halte").
- `playFanfare()`: 8-bit victorious arpeggio.
- `toggleMute()`: Returns current mute status boolean.

### `window.FencingGame` Contract (`game.js`)
- Controls:
  - **Player 1 (Left):** `W` (jump/step-in), `S` (duck/retreat), `A` (advance left), `D` (advance right), `Q` (push/thrust), `E` (block/parry).
  - **Player 2 (Right):** `ArrowUp` (jump), `ArrowDown` (duck), `ArrowLeft` (advance left), `ArrowRight` (advance right), `Space` (push/thrust), `/` (block/parry).
- `init(canvas, onEventCallback)`: Bootstraps physics loop, inputs, right-of-way tracking.
  - `onEventCallback(event)`: Dispatches `{ type: 'TOUCH'|'OFF_TARGET'|'PARRY'|'MATCH_END', detail: {...} }`.
- `startRound()`: Resets fencers to En Garde lines.
- `resetMatch()`: Resets scores, timer (120s), and fencer positions.
- `update(dt)` & `render()`: Fixed-timestep update and canvas pixel-art rendering.

### `window.FencingApp` Contract (`app.js`)
- Binds DOM events, handles 120s countdown clock, triggers referee sequences, updates lamps and scores.

## 5. Task Ownership & Parallel Waves
| Task | Target Files | Wave | Developer Scope |
|---|---|---|---|
| **Task 1** | `public/index.html`, `public/styles.css` | **Wave 1** | Retro apparatus UI, canvas container, CRT scanline overlay, pixel fonts, lamps styling |
| **Task 2** | `public/game.js` | **Wave 1** | Dual keyboard controls, 2D piste physics, thrust/parry hitboxes, right-of-way logic |
| **Task 3** | `public/audio.js`, `public/app.js`, `server.js`, `package.json`, `Dockerfile` | **Wave 2** | Web Audio API SFX, match lifecycle orchestrator, Express server & Docker container |
