# Architecture Blueprint: 13th Year War (1454–1466) — Retro 2-Player Strategy Game

## 1. Branch & Deployment Architecture
- **Git Branch**: `feat-13thyearwarv4`
- **Cloud Run Deployment**: Single container listening on `0.0.0.0:8080`, accessible behind `/demo/index.html` proxy.
- **Server Stack**: Node.js (`node:20-alpine`) + Express serving `public/` static frontend and lightweight in-memory REST API (`api/session`, `api/action`, `api/reset`, `api/game-state`, `healthz`).
- **Path Isolation Rule**: Frontend must **strictly** use subpath-safe relative paths:
  - In `public/index.html`: `href="styles.css"`, `src="audio.js"`, `src="map.js"`, `src="battle.js"`, `src="game.js"` (NO leading slashes).
  - In Frontend JS: `fetch('api/...')` or `fetch('./api/...')` (NEVER `fetch('/api/...')`).

## 2. Modular File Tree
```
.
├── cloudbuild.yaml           # Preserved CI/CD configuration
├── README.md                 # Project documentation
├── Dockerfile                # Container image definition on port 8080
├── package.json              # Express server dependencies
├── server.js                 # Port 8080 Express server + REST game session state
└── public/
    ├── index.html            # Main game layout: Header, Mode Selector, Modal overlays, Canvas viewports, HUD
    ├── styles.css            # Retro 16-bit parchment & medieval aesthetic, modal z-index & pointer fixes
    ├── audio.js              # Synthesized 8-bit / 16-bit retro SFX (cannon, charge, victory, fanfare)
    ├── map.js                # Strategic campaign map of Prussia/Poland (canvas nodes, provinces, armies)
    ├── battle.js             # Real-time arcade tactical battle (cavalry, infantry, artillery, sieges)
    └── game.js               # Main coordinator, turn state engine, modal dismissal hooks & hotseat/AI sync
```

## 3. Interfaces & State Contracts
### A. Modal Dismissal & Codex Interface Contract (Sprint Hotfix Focus)
- **Modal Overlay Container**: `#modal-codex.modal-overlay` (`z-index: 2000`, `position: fixed`, `pointer-events: auto`).
- **Close Button**: `#btn-close-codex` (class `.btn-close`, `cursor: pointer`, accessible hit-area min 36x36px).
- **Secondary Dismiss Button**: Optional `#btn-codex-dismiss` ("Understood / To Arms!").
- **Codex Open Button**: `#btn-rules-toggle` in `#game-header`.
- **Dismissal Event Handlers**:
  1. Click `#btn-close-codex` or any element with `.btn-close` -> adds `.hidden` to `#modal-codex`.
  2. Click directly on backdrop `#modal-codex` (when `e.target === modalEl`) -> adds `.hidden`.
  3. Keydown `Escape` -> closes any active modal.
  4. Mutual coordination: Both `game.js` and `map.js` support defensive close delegation so modal never gets stuck.

### B. REST Endpoints (`server.js`)
- `GET healthz` or `GET api/health` -> `{ status: "ok" }`
- `GET api/game-state` -> Returns active game state JSON (players, turn, provinces, armies, currentPhase).
- `POST api/action` -> Body: `{ action: "MOVE" | "END_TURN" | "RESOLVE_BATTLE" | "RESTART", payload: object }` -> Returns updated state.
- `POST api/reset` -> Resets game state to default 1454 scenario.

### C. Game State Contract (`window.GameState`)
```javascript
{
  mode: "HOTSEAT" | "AI",
  currentTurn: 1454,
  activeFaction: "POLAND" | "TEUTONIC",
  winner: null,
  provinces: {
    gdansk: { id: "gdansk", name: "Gdańsk", owner: "POLAND", income: 20, garrison: 3, x: 260, y: 135, castle: true, connections: [...] },
    elblag: { id: "elblag", name: "Elbląg", owner: "POLAND", income: 15, garrison: 2, x: 390, y: 150, castle: false, connections: [...] },
    malbork: { id: "malbork", name: "Malbork (Marienburg)", owner: "TEUTONIC", income: 25, garrison: 4, x: 375, y: 220, castle: true, connections: [...] },
    krolewiec: { id: "krolewiec", name: "Królewiec (Königsberg)", owner: "TEUTONIC", income: 20, garrison: 3, x: 540, y: 130, castle: true, connections: [...] },
    chojnice: { id: "chojnice", name: "Chojnice", owner: "TEUTONIC", income: 10, garrison: 2, x: 180, y: 260, castle: false, connections: [...] },
    chelmno: { id: "chelmno", name: "Ziemia Chełmińska", owner: "POLAND", income: 10, garrison: 2, x: 330, y: 310, castle: false, connections: [...] },
    warmia: { id: "warmia", name: "Warmia (Olsztyn)", owner: "TEUTONIC", income: 10, garrison: 2, x: 470, y: 260, castle: false, connections: [...] },
    torun: { id: "torun", name: "Toruń", owner: "POLAND", income: 15, garrison: 2, x: 310, y: 390, castle: true, connections: [...] }
  },
  factions: {
    POLAND: { name: "Crown of Poland & Prussian Union", color: "#b91c1c", treasury: 40, armies: [...] },
    TEUTONIC: { name: "Teutonic Order", color: "#0f172a", treasury: 40, armies: [...] }
  }
}
```

### D. Audio Contract (`public/audio.js`)
- `AudioEngine.playSfx(name)`: Supports `'march'`, `'cannon'`, `'sword'`, `'fanfare'`, `'capture'`, `'charge'`, `'arrow'`, `'breach'`.
- Audio context resumed on first user click (modal close or campaign start).

## 4. Developer Work Allocation & Wave Plan
| Developer | Target Files | Scope / Wave |
|---|---|---|
| **Athos (Dev1)** | `server.js`, `Dockerfile` | **Wave 1**: Maintain Express port 8080 REST stability, health checks, session reset, subpath routing. |
| **Porthos (Dev2)** | `public/index.html`, `public/styles.css` | **Wave 1**: Modal overlay repair, z-index: 2000+, explicit pointer events, close button hit area, dismiss action button. |
| **Aramis (Dev3)** | `public/game.js`, `public/map.js` | **Wave 2**: Event listener binding for modal dismissal (X button, backdrop click, Escape key), WebAudio resume on dismiss, 2-player hotseat flow validation. |
