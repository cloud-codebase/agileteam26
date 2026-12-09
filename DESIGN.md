# Architecture Blueprint: 13th Year War (1454–1466) — Retro 2-Player Strategy Game

## 1. Branch & Deployment Architecture
- **Git Branch**: `feat-13thyearwarv4`
- **Cloud Run Deployment**: Single container listening on `0.0.0.0:8080`, accessible behind `/demo/index.html` proxy.
- **Server Stack**: Node.js (`node:20-alpine`) + Express serving `public/` static frontend and lightweight in-memory REST API (`api/session`, `api/move`, `api/battle-resolve`).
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
    ├── index.html            # Main game layout: Header, Mode Selector, Canvas viewports, HUD
    ├── styles.css            # Retro 16-bit parchment & medieval aesthetic, North & South UI styling
    ├── audio.js              # Synthesized 8-bit / 16-bit retro SFX (cannon, charge, victory, fanfare)
    ├── map.js                # Strategic campaign map of Prussia/Poland (canvas nodes, provinces, armies)
    ├── battle.js             # Real-time arcade tactical battle (cavalry, infantry, artillery, sieges)
    └── game.js               # Main coordinator, turn state engine, UI binding & hotseat/network sync
```

## 3. Interfaces & State Contracts
### A. REST Endpoints (`server.js`)
- `GET api/health` -> `{ status: "ok", timestamp: number }`
- `GET api/game-state` -> Returns active game state JSON (players, turn, provinces, armies, currentPhase).
- `POST api/action` -> Body: `{ action: "MOVE" | "END_TURN" | "RESOLVE_BATTLE" | "RESTART", payload: object }` -> Returns updated state.

### B. Game State Contract (`window.GameState`)
```javascript
{
  mode: "HOTSEAT" | "AI" | "ONLINE",
  currentTurn: 1454,
  activeFaction: "POLAND" | "TEUTONIC", // Poland (Crown + Prussian Confederation) vs Teutonic Order
  winner: null,
  provinces: {
    gdansk: { id: "gdansk", name: "Gdańsk", owner: "POLAND", income: 20, garrison: 3, x: 260, y: 140, castle: true },
    torun: { id: "torun", name: "Toruń", owner: "POLAND", income: 15, garrison: 2, x: 300, y: 380, castle: true },
    malbork: { id: "malbork", name: "Malbork (Marienburg)", owner: "TEUTONIC", income: 25, garrison: 4, x: 370, y: 210, castle: true },
    krolewiec: { id: "krolewiec", name: "Królewiec (Königsberg)", owner: "TEUTONIC", income: 20, garrison: 3, x: 520, y: 130, castle: true },
    chojnice: { id: "chojnice", name: "Chojnice", owner: "TEUTONIC", income: 10, garrison: 2, x: 170, y: 260, castle: false },
    elblag: { id: "elblag", name: "Elbląg", owner: "POLAND", income: 15, garrison: 2, x: 390, y: 155, castle: false },
    chelmno: { id: "chelmno", name: "Ziemia Chełmińska", owner: "POLAND", income: 10, garrison: 2, x: 340, y: 310, castle: false },
    warmia: { id: "warmia", name: "Warmia (Olsztyn)", owner: "TEUTONIC", income: 10, garrison: 2, x: 450, y: 250, castle: false }
  },
  factions: {
    POLAND: { name: "Crown of Poland & Prussian Union", color: "#b91c1c", treasury: 40, armies: [...] },
    TEUTONIC: { name: "Teutonic Order", color: "#1e293b", treasury: 40, armies: [...] }
  }
}
```

### C. DOM Identifiers (`public/index.html`)
- Screen containers: `#screen-title`, `#screen-campaign`, `#screen-battle`, `#screen-siege`, `#screen-gameover`
- Action controls: `#btn-end-turn`, `#btn-recruit`, `#btn-mode-hotseat`, `#btn-mode-ai`, `#btn-sound-toggle`
- Canvases: `#canvas-map` (800x520), `#canvas-battle` (800x450), `#canvas-siege` (800x450)
- HUD & Badges: `#hud-year`, `#hud-active-player`, `#hud-poland-gold`, `#hud-teutonic-gold`, `#log-ticker`

### D. Audio Contract (`public/audio.js`)
- `AudioEngine.playSfx(name)`: Supports `'march'`, `'cannon'`, `'sword'`, `'fanfare'`, `'capture'`, `'charge'`.

## 4. Developer Work Allocation & Wave Plan
| Developer | Target Files | Scope / Wave |
|---|---|---|
| **Athos (Dev1)** | `server.js`, `package.json`, `Dockerfile` | **Wave 1**: Express server, Cloud Run Dockerfile, in-memory 2-player state engine, API endpoints. |
| **Porthos (Dev2)** | `public/index.html`, `public/styles.css`, `public/map.js` | **Wave 1**: Retro North & South UI, responsive layout, interactive strategic parchment canvas map, province nodes & armies. |
| **Aramis (Dev3)** | `public/battle.js`, `public/game.js`, `public/audio.js` | **Wave 2**: Real-time arcade tactical mini-game (cavalry, pike, bombard), castle siege assault, Web Audio SFX, campaign integration. |
