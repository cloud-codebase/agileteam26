# DESIGN.md - GTA Warszawa (Retro Edition) - Sprint 2.0

## 1. Branch & Single-Container Architecture
- **Git Branch**: `feat-samplegame`
- **Architecture**: Static SPA Container via `nginx:alpine` listening on port `8080`.
- **Subpath Safe Rule**: Cloud Run load balancer serves app at `/demo/index.html` (rewrites `/demo/<path>` -> `/<path>`). ALL asset paths (`href`, `src`) MUST remain relative without leading slashes (e.g. `styles.css?v=2.0`, `js/map.js?v=2.0`).
- **Visuals**: 100% self-contained HTML5 Canvas 2D procedural rendering — zero external asset dependencies.

## 2. Modular File Tree
```text
.
├── Dockerfile                  # nginx:alpine serving on 8080 (preserved)
├── cloudbuild.yaml             # CI/CD config (preserved)
├── README.md                   # Project documentation (preserved)
├── DESIGN.md                   # Technical blueprint for Sprint 2.0 (this file)
├── index.html                  # Main markup, HUD pills, vehicle cards, tour guide, relative script tags
├── styles.css                  # Retro Warsaw styling, neon indicators, hijacking badges & alerts
└── js/
    ├── map.js                  # Retro Warsaw landmarks (PKiN, Dworzec Centralny, Alternatywy 4), signposts, waypoints
    ├── traffic.js              # Autonomous retro NPC traffic engine (Maluch, Polonez, Nysa, Duży Fiat), collision AI
    ├── entities.js             # Fencing hero, hijacking mechanics, multi-car drivable physics presets
    └── game.js                 # Game loop, input coordinator, HUD updates, collision orchestrator
```

## 3. DOM & Script Contracts
- **Script Tag Load Order in `index.html`**:
  1. `<script src="js/map.js?v=2.0"></script>`
  2. `<script src="js/traffic.js?v=2.0"></script>`
  3. `<script src="js/entities.js?v=2.0"></script>`
  4. `<script src="js/game.js?v=2.0"></script>`
- **Core DOM Element IDs**:
  - `#gameCanvas`: `<canvas width="960" height="600">` viewport.
  - `#status-mode`: Displays hero state (`Pieszo: Szermierz D'Artagnan` | `W aucie: [Nazwa Modelu]`).
  - `#speedometer`: Current vehicle speed (`0 km/h` up to max speed per model).
  - `#district-label`: Current Warsaw landmark / district (`Ursynów - Alternatywy 4`, `PKiN`, `Dworzec Centralny`).
  - `#vehicle-card`: HUD element showing active vehicle info (Model, Max Speed, Handling).
  - `#hijack-prompt`: HUD / canvas prompt (`[SPACJA] Wsiądź do [Pojazd]` when near stopped vehicle).
  - `#landmark-guide`: Guide panel highlighting Warsaw retro landmarks and quick travel hints.

## 4. JS Interface Contracts
- **`window.WarsawMap` (`js/map.js`)**:
  - Detailed procedural retro buildings:
    - `PKiN`: Socialist realist tiers, clock tower, column porticos, illuminated spire.
    - `Dworzec Centralny`: Iconic curved modernist roof, illuminated glass hall, underground tracks.
    - `Alternatywy 4 (Ursynów)`: Retro concrete prefab slab (wielka płyta) with numbered staircases, balconies, Anioł lodge.
    - `Klub D'Artagnan Ursynów`: Fencing club with tournament flags and swords crest.
  - `draw(ctx, camera)`: Renders retro asphalt, lanes, terrain, procedural landmarks, and district signposts.
  - `checkCollision(x, y, radius)`: Returns `boolean` against building footprints and Wisła.
  - `getDistrict(x, y)`: Returns district/landmark name string.
  - `getWaypoints()`: Returns array of `{ x, y, dir, lane }` lane routes for NPC traffic spawning.
- **`window.TrafficEngine` (`js/traffic.js`)**:
  - `init(map)`: Spawns autonomous retro NPC vehicles along Warsaw avenues and streets.
  - Retro Models: `Fiat 126p (Maluch)`, `FSO Polonez Caro`, `Nysa 522`, `Fiat 125p (Duży Fiat)`.
  - `update(dt, map, playerVehicle)`: Moves NPC cars along lanes, manages yielding, halts if obstacles/player detected.
  - `draw(ctx, camera)`: Draws retro vehicle bodies, wheels, headlights, brake lights, exhaust, and hijacking markers.
  - `vehicles`: Array of `{ id, model, x, y, angle, speed, targetSpeed, width, length, isStopped, isOccupied }`.
  - `getNearestStoppedVehicle(x, y, maxDist)`: Returns nearest vehicle eligible for entry (`dist < 65 && speed < 0.8`), or `null`.
  - `checkVehicleCollision(x, y, radius)`: Checks if coordinates collide with any active NPC vehicle.
- **`window.GameEntities` (`js/entities.js`)**:
  - `player`: Fencing hero with D'Artagnan Ursynów shoulder badge, épée, and white jacket.
  - `currentVehicle`: Reference to currently driven vehicle (`car` or hijacked NPC vehicle).
  - `vehiclePresets`: Dict of models (`syrena`, `maluch`, `polonez`, `nysa`, `fiat125p`) with distinct acceleration, max speed, braking, turn speed, and dimensions.
  - `toggleCarEntry(trafficEngine)`: Handles Spacebar press. If in car -> exits safely to curb. If walking -> checks for Syrena or nearest stopped NPC vehicle; transfers control and updates HUD.
- **`window.Game` (`js/game.js`)**:
  - Input listeners for arrows / WASD / Spacebar.
  - Main loop (`requestAnimationFrame`): updates Map, TrafficEngine, Entities; handles hero vs traffic collisions; renders all layers; updates HUD with vehicle specifications.

## 5. Task-to-File Mapping & Waves (Sprint 2.0)
| Task Key | Target Files | Wave | Description |
|---|---|---|---|
| **SCRUM-229** / **SCRUM-234** | `js/map.js` | Wave 1 (Parallel) | Evolve Warsaw map with detailed retro landmarks (PKiN, Dworzec Centralny, Alternatywy 4), signposts, and lane waypoints. |
| **SCRUM-230** / **SCRUM-235** | `js/traffic.js` | Wave 1 (Parallel) | Autonomous retro NPC traffic system (Maluch, Polonez, Nysa, Fiat 125p) with lane AI, collision avoidance, and hijack signals. |
| **SCRUM-231** / **SCRUM-233** | `index.html`, `styles.css`, `js/entities.js`, `js/game.js` | Wave 2 | Multi-vehicle hijacking of stopped cars (Space key), custom vehicle physics presets, HUD cards, cache-busting, and demo tour guide. |
