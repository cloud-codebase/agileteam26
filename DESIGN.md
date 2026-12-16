# DESIGN.md - GTA Warszawa (Retro Edition) - Sprint 3.0

## 1. Branch & Single-Container Architecture
- **Git Branch**: `feat-samplegame`
- **Architecture**: Static SPA Container via `nginx:alpine` listening on port `8080`.
- **Subpath Safe Rule**: Cloud Run load balancer serves app at `/demo/index.html` (rewrites `/demo/<path>` -> `/<path>`). ALL asset paths (`href`, `src`) MUST remain relative without leading slashes (e.g. `styles.css?v=3.0.0`, `js/map.js?v=3.0.0`).
- **Cache-Busting & Demo Guarantee**: `nginx.conf` sets `Cache-Control: no-cache, no-store, must-revalidate` for `index.html` and HTML/JS/CSS assets to guarantee instant visibility of Sprint 3.0 updates; all asset inclusions use query versioning `?v=3.0.0`.
- **Visuals**: 100% self-contained HTML5 Canvas 2D procedural rendering — zero external asset dependencies.

## 2. Modular File Tree
```text
.
├── Dockerfile                  # nginx:alpine serving on 8080 (preserved)
├── cloudbuild.yaml             # CI/CD config (preserved)
├── README.md                   # Project documentation (preserved)
├── DESIGN.md                   # Technical blueprint for Sprint 3.0 (this file)
├── nginx.conf                  # Nginx configuration with anti-cache headers (SCRUM-233)
├── index.html                  # Versioned asset links, Sprint 3.0 badge, Retro Warsaw Guide & Teleporter (SCRUM-233)
├── styles.css                  # Retro guide pills, landmark teleporters, pulsating hijack prompt & road signs (SCRUM-233, SCRUM-235)
└── js/
    ├── map.js                  # High-detail retro landmarks (PKiN spire, Alternatywy 4 balconies, Centralny platforms) + road signs (SCRUM-234)
    ├── traffic.js              # Dense traffic spawn right at player start, horn sound effect, yielding & collision physics (SCRUM-235)
    ├── entities.js             # Fencing hero, immediate vehicle entry, multi-car drivable params (preserved / SCRUM-235)
    └── game.js                 # Teleporter hook, visual hijack alert, audio/visual horn feedback, input coordinator (SCRUM-233, SCRUM-235)
```

## 3. DOM & Script Contracts
- **Script Tag Load Order in `index.html`** (with cache-busting query params):
  1. `<script src="js/map.js?v=3.0.0"></script>`
  2. `<script src="js/traffic.js?v=3.0.0"></script>`
  3. `<script src="js/entities.js?v=3.0.0"></script>`
  4. `<script src="js/game.js?v=3.0.0"></script>`
- **Core & New DOM Element IDs**:
  - `#gameCanvas`: `<canvas width="960" height="600">` viewport.
  - `#version-badge`: Version badge indicator (`v3.0 - RETRO WARSZAWA`).
  - `#retro-guide-bar`: Landmark quick-teleport bar with buttons:
    - `#btn-teleport-ursynow`: Quick jump to `Ursynów - Alternatywy 4`.
    - `#btn-teleport-pkin`: Quick jump to `Śródmieście - Pałac Kultury i Nauki`.
    - `#btn-teleport-centralny`: Quick jump to `Dworzec Centralny`.
  - `#status-mode`: Displays hero state (`Pieszo: Szermierz D'Artagnan` | `W aucie: [Nazwa Modelu]`).
  - `#speedometer`: Current vehicle speed (`0 km/h` up to max speed per model).
  - `#district-label`: Current Warsaw landmark / district.
  - `#vehicle-card`: HUD element showing active vehicle info (Model, Max Speed, Handling, Drive).
  - `#hijack-prompt`: Pulsating retro neon prompt (`[SPACJA] Wsiądź do [Pojazd]` when near stopped car).

## 4. JS Interface Contracts
- **`window.WarsawMap` (js/map.js - SCRUM-234)**:
  - `landmarks`: Enhanced coordinates and procedural render routines:
    - `PKiN`: Spire with red light, illuminated clock face, socialist-realist stone pillars, detailed tiers.
    - `Alternatywy 4`: Concrete pre-fab panels (wielka płyta), iconic neon sign "ALTERNATYWY 4", 3 staircases, detailed balconies, Anioł's lodge.
    - `Dworzec Centralny`: Wavy modernist reinforced-concrete roof, glass ticket hall, underground platform signs.
    - Road signs (drogowskazy): Visual retro street direction signs (`<- PKiN`, `Alternatywy 4 ->`, `Centrum ^`) painted on canvas.
  - `teleportTo(landmarkKey, entity)`: Teleports active player/car to landmark coordinates (`ursynow`, `pkin`, `centralny`) and updates camera.
  - `draw(ctx, camera)`: Renders enhanced road textures, landmarks, road signs, and district boundaries.
- **`window.TrafficEngine` (js/traffic.js - SCRUM-235)**:
  - `init(map, playerPos)`: Spawns at least 3-4 NPC retro vehicles (Maluch, Polonez, Nysa, Fiat 125p) **immediately within 150-300px** of player spawn so the street is active right away.
  - `update(dt, map, playerVehicle)`: Handles vehicle avoidance, realistic deceleration, stops when blocked by player, triggers visual horn indicator if player blocks lane.
  - `checkVehicleCollision(x, y, radius)`: Robust collision resolution pushing player car or foot hero away on impact.
  - `getNearestStoppedVehicle(x, y, maxDist)`: Returns nearest vehicle eligible for entry (`dist < 75 && speed < 1.0`).
- **`window.GameEntities` (js/entities.js)**:
  - Preserved multi-vehicle specs: `Syrena Sport`, `Fiat 126p (Maluch)`, `FSO Polonez Caro`, `Nysa 522`, `Fiat 125p`.
  - `toggleCarEntry(trafficEngine)`: Enters/exits car cleanly with spacebar, relocates player and vehicle smoothly.
- **`window.Game` (js/game.js - SCRUM-233 & SCRUM-235)**:
  - Wire `#btn-teleport-*` to `WarsawMap.teleportTo` with safe camera recentering.
  - Controls Spacebar prompt visibility with animated pulsating glow (`.hud-prompt.active`).

## 5. Task-to-File Mapping & Waves (Sprint 3.0)
| Task Key | Developer | Target Files | Wave | Description |
|---|---|---|---|---|
| **SCRUM-233** | Athos | `nginx.conf`, `index.html`, `styles.css` | Wave 1 (Parallel) | Nginx cache-busting headers, HTML versioned assets (`?v=3.0.0`), Sprint 3.0 badge, retro quick-teleport guide HUD bar. |
| **SCRUM-234** | Porthos | `js/map.js` | Wave 1 (Parallel) | Rich retro landmark visuals (PKiN spire/clock, Alternatywy 4 balconies/neon, Centralny wavy roof) and canvas road signposts. |
| **SCRUM-235** | Aramis | `js/traffic.js`, `js/game.js` | Wave 2 | Immediate NPC traffic spawning around player start, collision bounce/honk feedback, high-visibility pulsating spacebar hijack prompt. |
