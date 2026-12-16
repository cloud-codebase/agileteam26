# DESIGN.md - GTA Warszawa (Sprint 4.0: SP340 Ursynów, Car Destruction & Scored Missions)

## 1. Branch & Single-Container Architecture
- **Git Branch**: `feat-samplegame`
- **Architecture**: Static SPA Container via `nginx:alpine` listening on port `8080`.
- **Subpath Safe Rule**: Cloud Run load balancer serves app at `/demo/index.html` (rewrites `/demo/<path>` -> `/<path>`). ALL asset paths (`href`, `src`) MUST remain relative without leading slashes (e.g. `styles.css?v=4.0.0`, `js/map.js?v=4.0.0`).
- **Cache-Busting & Demo Guarantee**: All asset inclusions in `index.html` use query versioning `?v=4.0.0`. Version badge updated to `v4.0 - SP340 & DEMOLITION`.
- **Visuals**: 100% self-contained HTML5 Canvas 2D procedural rendering + CSS HUD overlays — zero external asset dependencies.

## 2. Modular File Tree
```text
.
├── Dockerfile                  # nginx:alpine serving on 8080 (preserved)
├── cloudbuild.yaml             # CI/CD config (preserved)
├── README.md                   # Project documentation (preserved)
├── DESIGN.md                   # Technical blueprint for Sprint 4.0 (this file)
├── nginx.conf                  # Nginx anti-cache configuration (preserved)
├── index.html                  # Version badge v4.0, SP340 teleporter, Car Durability bar, Mission Tracker HUD (SCRUM-237, SCRUM-238, SCRUM-239)
├── styles.css                  # Styles for durability HP bar, mission tracker card, score popups, wrecked car states (SCRUM-238, SCRUM-239)
└── js/
    ├── map.js                  # SP340 school campus (Lokajskiego) with fencing hall, sports field & teleporter target (SCRUM-237)
    ├── traffic.js              # TrafficEngine collision impact handling, car HP reduction, debris/spark particle effects (SCRUM-238)
    ├── entities.js             # Vehicle durability (HP: 100), wreck state at 0 HP, smoke/fire particle physics, player fencing score (SCRUM-238)
    └── game.js                 # MissionManager engine (3 scored missions, timer, objective checkpoints, score rewards) (SCRUM-239)
```

## 3. DOM Elements & Script Contracts
- **Script Tag Load Order in `index.html`**:
  1. `<script src="js/map.js?v=4.0.0"></script>`
  2. `<script src="js/traffic.js?v=4.0.0"></script>`
  3. `<script src="js/entities.js?v=4.0.0"></script>`
  4. `<script src="js/game.js?v=4.0.0"></script>`
- **Preserved & New DOM Element IDs**:
  - `#gameCanvas`: `<canvas width="960" height="600">` viewport.
  - `#version-badge`: Text updated to `v4.0 - SP340 & MISJE`.
  - `#retro-guide-bar`: Quick-teleport bar containing:
    - `#btn-teleport-sp340` (**NEW**): Teleport to `SP340 Ursynów - Klub Szermierczy`.
    - `#btn-teleport-ursynow`: Teleport to `Alternatywy 4`.
    - `#btn-teleport-pkin`: Teleport to `PKiN`.
    - `#btn-teleport-centralny`: Teleport to `Dworzec Centralny`.
  - `#vehicle-card`: Extended with Car Durability / Health:
    - `#vehicle-durability-fill` (**NEW**): `<div id="vehicle-durability-fill" class="durability-bar-fill"></div>` (width: 0-100%, color green->yellow->red).
    - `#vehicle-durability-text` (**NEW**): Text percentage e.g. `100% (Sprawny)` or `0% (WRAK)`.
  - `#mission-tracker` (**NEW / ENHANCED**): Active mission tracker card in HUD right:
    - `#mission-title`: Current mission name.
    - `#mission-objective`: Objective instructions & distance.
    - `#mission-timer`: Countdown or elapsed time e.g. `00:45`.
    - `#mission-reward`: Potential points e.g. `+250 pkt`.
  - `#score-counter`: Total player score (`[points] pkt`).
  - `#mission-notification` (**NEW**): Floating toast popup on mission start/complete.

## 4. JS Interface Contracts
- **`window.WarsawMap` (js/map.js - SCRUM-237)**:
  - SP340 Building Obstacle & Landmark:
    - Added to `obstacles`: `{ id: 'sp340', x: 580, y: 1680, w: 200, h: 140, type: 'landmark_sp340', name: 'Szkoła Podstawowa nr 340 im. Bogdana Wodiczki (Klub Szermierczy)' }`
    - Added to `landmarks`: `{ key: 'sp340', name: 'SP340 Ursynów (Klub Szermierczy)', x: 680, y: 1750, teleportX: 680, teleportY: 1840, district: 'Ursynów', icon: '🤺' }`
  - `renderSP340(ctx, obs)`: Procedural render of SP340 campus: multi-wing educational building, fencing/gymnasium hall with sword emblem, outdoor athletic pitch/running track, Polish school signboard "SP 340 WARSZAWA".
  - `teleportTo(landmarkKey, entity)`: Supports `'sp340'`, `'ursynow'`, `'pkin'`, `'centralny'`, `'dartagnan'`.
- **Vehicle Durability & Destruction (`window.GameEntities` / `window.TrafficEngine` - SCRUM-238)**:
  - Every drivable vehicle (car / hijacked NPC) has:
    - `durability`: Number (0 to 100, default 100).
    - `isWrecked`: Boolean (true when `durability <= 0`).
    - `takeDamage(amount)`: Reduces durability, clamps at 0; when 0, locks speed to 0, sets `isWrecked = true`, emits explosion/heavy smoke particles.
    - `particles`: Array of `{ x, y, vx, vy, life, maxLife, color, size, type: 'smoke'|'spark'|'flame' }`.
  - Collisions in `TrafficEngine` and `map.checkCollision`:
    - High-speed collisions (`speed > 2.0`) deal proportional damage `damage = Math.round(speed * 6)`.
    - Sparks emitted on scraping walls/cars; smoke emitted when `durability < 40`; fire & dark smoke when `durability <= 0`.
- **`window.MissionManager` & `window.Game` (js/game.js - SCRUM-239)**:
  - `window.MissionManager`:
    - `missions`: Array of 3 distinct scored missions:
      1. `trening_sp340`: "Trening Szermierczy w SP340" - Dotrzyj do sali szermierczej SP340 na Ursynowie w 60s (+150 pkt).
      2. `dostawa_pkin`: "Ekspresowy Transport Szpad pod PKiN" - Dowieź sprzęt szermierczy pod Pałac Kultury bez zniszczenia auta (+300 pkt).
      3. `poscig_centralny`: "Pościg za Przemytnikiem Floretów" - Doścignij uciekające auto w okolicach Dworca Centralnego (+450 pkt).
    - `activeMission`: Current mission object or null.
    - `startMission(id)`: Starts mission, resets timer, shows HUD toast.
    - `update(dt, player, activeCar)`: Checks distance to destination checkpoints, decrements timer, awards score via `Game.addScore(points)` upon completion, advances to next mission.
    - `draw(ctx, camera)`: Renders animated waypoint marker / pulsing target circle on canvas for active objective.

## 5. Task-to-File Mapping & Waves (Sprint 4.0)
| Task Key | Developer | Target Files | Wave | Description |
|---|---|---|---|---|
| **SCRUM-237** | Porthos | `js/map.js`, `index.html` | Wave 1 (Parallel) | SP340 Ursynów architecture (Lokajskiego) with fencing hall, outdoor field & teleporter button `#btn-teleport-sp340`. |
| **SCRUM-238** | Aramis | `js/entities.js`, `js/traffic.js`, `styles.css` | Wave 1 (Parallel) | Car destruction engine: HP durability, collision impact damage, sparks/smoke/fire particles, disabled wrecked state. |
| **SCRUM-239** | Athos | `js/game.js`, `index.html`, `styles.css` | Wave 2 | Scored mission manager, mission tracker HUD, canvas destination rings, timer, score rewards & progression. |
