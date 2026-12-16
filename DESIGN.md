# DESIGN.md - GTA Warszawa (D'Artagnan Ursynów) - Sprint 1.0

## 1. Branch & Deployment Architecture
- **Git Branch**: `feat-samplegame`
- **Architecture**: Static SPA Container via `nginx:alpine` listening on port `8080`.
- **Subpath Safe Rule**: Cloud Run rewrites `/demo/<path>` -> `/<path>`. ALL asset paths (`href`, `src`) MUST be relative without leading slashes (e.g. `styles.css`, `js/map.js`).
- **Graphics**: 100% self-contained HTML5 `<canvas>` 2D rendering (procedural city buildings, streets, fencing swordsman with D'Artagnan Ursynów emblem, and sports car).

## 2. Modular File Tree
```text
.
├── Dockerfile              # nginx:alpine serving on 8080
├── cloudbuild.yaml         # preserved CI/CD build config
├── README.md               # project overview
├── DESIGN.md               # this technical blueprint
├── index.html              # HUD, canvas viewport, controls guide (SCRUM-221)
├── styles.css              # Warsaw GTA styling, mini-map & HUD styling (SCRUM-221)
├── js/
│   ├── game.js             # Main loop, input controller, HUD updates (SCRUM-221)
│   ├── map.js              # Warsaw roads, PKiN, Wisła, buildings, camera (SCRUM-222)
│   └── entities.js         # Fencing player, D'Artagnan badge, Car, Enter/Exit physics (SCRUM-223)
```

## 3. DOM & Script Contracts
- **Load Order in `index.html`**:
  1. `<script src="js/map.js"></script>`
  2. `<script src="js/entities.js"></script>`
  3. `<script src="js/game.js"></script>`
- **Core DOM Element IDs**:
  - `#game-container`: Root responsive wrapper.
  - `#gameCanvas`: `<canvas width="960" height="600">` main gameplay canvas.
  - `#hud`: Overlay bar for status and instructions.
  - `#status-mode`: Text indicator (`Pieszo: Szermierz D'Artagnan` | `W aucie: Syrena Sport / Polonez`).
  - `#controls-guide`: Helper prompt (`Spacja: Wsiądź/Wysiądź | Strzałki: Ruch/Jazda`).
  - `#speedometer`: Current velocity display in km/h.
  - `#district-label`: Current Warsaw district / landmark (`Ursynów`, `Centrum (PKiN)`, `Wisłostrada`).

## 4. JS Interface Contracts
- **`window.WarsawMap` (js/map.js)**:
  - `init()`: sets up world bounds (`width: 3200, height: 2400`), road networks, landmarks (PKiN, Ursynów fencing club, Wisła river).
  - `draw(ctx, camera)`: renders background, asphalt, lane markings, grass, buildings, landmarks.
  - `checkCollision(x, y, radius)`: returns `boolean` (true if hitting building/water).
  - `getDistrict(x, y)`: returns string name of current area.
  - `camera`: `{ x, y, viewportWidth: 960, viewportHeight: 600, update(targetX, targetY) }`.
- **`window.GameEntities` (js/entities.js)**:
  - `player`: `{ x, y, angle, speed, inCar: boolean, draw(ctx), update(keys, map) }`
    - Fencing suit: white jacket, mask, épée sword, shoulder patch with "D" / fleur-de-lis / Ursynów colors.
  - `car`: `{ x, y, angle, speed, isOccupied: boolean, draw(ctx), update(keys, map) }`
  - `toggleCarEntry()`: Spacja handler. If `player.inCar`, exits next to car. If close to car (`dist < 60`), enters car.
- **`window.Game` (js/game.js)**:
  - Handles `keydown`/`keyup` for `ArrowUp`, `ArrowDown`, `ArrowLeft`, `ArrowRight`, `Space` (`preventDefault` for smooth gameplay).
  - Main loop: `requestAnimationFrame(tick)`. Updates camera -> updates entities -> draws map -> draws entities -> updates HUD elements.

## 5. Task-to-File Mapping & Waves
| Task Key | Developer | Target Files | Wave | Description |
|---|---|---|---|---|
| **SCRUM-221** | Athos | `index.html`, `styles.css`, `js/game.js`, `Dockerfile` | Wave 1 | Scaffold HUD, canvas, main game loop, input handlers, Docker setup. |
| **SCRUM-222** | Porthos | `js/map.js` | Wave 1 | Warsaw top-down map, streets, landmarks (PKiN, Wisła, Ursynów), camera. |
| **SCRUM-223** | Aramis | `js/entities.js` | Wave 2 | Swordsman (D'Artagnan Ursynów outfit), Car physics, Space key enter/exit mechanics. |
