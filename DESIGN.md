# AoE4 Strategic Matchup & Drag-and-Drop RTS Hotkey Trainer - Technical Design (Sprint 3.0)

## 1. Architecture & Cloud Run Deployment
- **Branch**: `feat-ageofempirestrainer`
- **Runtime**: Single container on Cloud Run (`node:20-alpine`) listening on `0.0.0.0:8080`.
- **Static Assets & API**: `server.js` serves static frontend from `public/` and exposes REST API `/api/...`.
- **Subpath Safe Rules**: All frontend asset links (`href="styles.css"`, `src="app.js"`) and API requests (`fetch('api/...')`, `fetch('api/hotkeys')`, `fetch('api/catalog/1')`) strictly use relative paths without leading slashes.

## 2. Modular File Tree & Developer Ownership
```
├── Dockerfile                   # Node.js 20 Alpine server container (port 8080)
├── package.json                 # Express, cors dependencies
├── server.js                    # Athos (SCRUM-217): API endpoints (/api/hotkeys, /api/action/validate, catalog, match)
├── data/
│   └── aoe4Data.js              # Athos (SCRUM-217): Age unit rosters (Age 1 vill/scout only, no bombards/spearman; bombards Imperial 4), RTS hotkey dictionary ('qq', 'qr', 'qw', etc.)
├── public/
│   ├── index.html               # Porthos (SCRUM-218): Single-Age viewport, Draggable Unit Dock, Drop Battlefield Zone, Hotkey HUD overlay, Live Clock
│   ├── styles.css               # Porthos (SCRUM-218): Decluttered single-age theme, drag ghost & drop-target highlights, icon badges, shortcut HUD styling
│   ├── audio.js                 # Aramis (SCRUM-219): Procedural AoE soundscapes (game-like command vocals, construction hammers, hotkey triggers, cannon thud)
│   └── app.js                   # Aramis (SCRUM-219): HTML5 drag-and-drop deployment, 2-key combo listener ('qq', 'qr'), live timer & APM loop, single-age render controller
├── cloudbuild.yaml              # CI/CD deployment configuration (preserved)
└── README.md                    # Project documentation (preserved)
```

## 3. REST API Endpoints (`server.js` & `data/aoe4Data.js`)
- `GET api/civs`: Civilization roster with metadata, crest, and playstyles.
- `GET api/catalog/:age`: Units, buildings, and counter matrix strictly filtered for requested age:
  - Age 1: villagers, scouts (no spearmen, NO bombards/late siege).
  - Age 2: spearmen, archers, horsemen, early knights, battering rams.
  - Age 3: men-at-arms, crossbows, knights, springalds, mangonels, trebuchets.
  - Age 4: bombards, culverins, cannons, elite units.
- `GET api/hotkeys`: Catalog of RTS keybindings (e.g., `qq` -> House, `qr` -> Mining Camp, `qw` -> Mill, `qe` -> Lumber Camp, `qa` -> Barracks, `qs` -> Archery Range).
- `POST api/action/validate`: Validates hotkey/deployment actions with timestamp, APM credit, and resource delta:
  - **Request**: `{ matchId, age, actionType: 'build'|'deploy', code: 'qq', targetCoords: { x, y } }`
  - **Response**: `{ success: true, item: { id, name, icon }, apm: number, message: string }`
- `POST api/match/start`, `POST api/siege/resolve`, `POST api/evaluate`, `GET api/leaderboard`: Preserved from Sprint 2.0.

## 4. UI Elements, DOM IDs & CSS Contracts
- **Script Load Order in `public/index.html`**:
  1. `<script src="audio.js"></script>`
  2. `<script src="app.js"></script>`
- **Preserved Core DOM IDs**:
  - `#playerCivSelect`, `#difficultySelect`, `#btnStartMatch`, `#btnRandomOpponent`, `#totalScoreBadge`, `#soundToggleBtn`
  - `#siegeArena`, `#enemyDefensiveGrid`, `#resourceFlowContainer`, `#siegeActionHUD`, `#evaluationModal`, `#btnNextAge`
- **Sprint 3.0 Single-Age & Drag-and-Drop DOM IDs**:
  - `#singleAgeHeader`: Single active age banner with age crest, roman numeral, and age toggle controls (`#btnPrevAge`, `#btnNextAgeNav`).
  - `#draggableUnitDock`: Dock displaying draggable unit and building cards for the current age (`.draggable-card`, `draggable="true"`).
  - `#tacticalDropZone`: Battlefield drop area where units/buildings are placed (`.drop-target-active`, `#deployedForcesOverlay`).
  - `#hotkeyHudOverlay`: HUD showing keyboard shortcut reference matrix (`#hotkeyGrid`, `.hotkey-badge`).
  - `#gameClockBadge`: Real-time match clock display (`#matchTimerText`) and APM counter (`#apmCounterText`).
  - `#hotkeyComboNotice`: Transient HUD toast flashing executed key combo (e.g. `[Q][Q] House Queued!`).

## 5. JavaScript Interface Contracts
- **Audio Synthesizer (`public/audio.js`)**:
  - `window.AoEAudio = { init(), playMarch(), playSelect(), playEvaluate(score), playVictory(), playDefeat(), playCrushImpact(), playBuildingCollapse(), playResourceCollect(), playWarHorn(), toggleMute(), playHammerBuild(), playUnitAcknowledge(type), playHotkeyTrigger(code), playCannonShot() }`
- **Client App State & Game Loop (`public/app.js`)**:
  - `state.currentAge`: 1 (strictly renders 1 age at a time).
  - `state.keyBuffer`: string holding last keypress with timeout (detects double-key combos like `qq`, `qr`).
  - `state.matchClock`: running seconds with formatted MM:SS.
  - `state.actionHistory`: array of actions with timestamps for APM calculation `(actions / minutes)`.
  - `setupDragAndDrop()`: Handles `dragstart`, `dragover`, `dragleave`, `drop` on `#tacticalDropZone`, triggering placement animations and sounds.
  - `setupHotkeyListener()`: Window `keydown` listener capturing combo keys (`qq`, `qr`, `qw`, `qe`, etc.) and executing immediate actions.
  - `renderSingleAgeView(age)`: Hides out-of-age clutter, updates `#singleAgeHeader`, filters `#draggableUnitDock` to current age roster only.

## 6. Task-to-File Mapping & Parallel Waves (Sprint 3.0)
| Task Key | Description | Target Files | Wave |
|---|---|---|---|
| **SCRUM-217** | Correct Unit/Building Age Rosters & Hotkey Catalog Backend API | `server.js` (extend), `data/aoe4Data.js` (modify) | Wave 1 (Parallel) |
| **SCRUM-218** | Single-Age Focus UI, Draggable Unit Dock, and Hotkey HUD Layout | `public/index.html` (modify), `public/styles.css` (extend) | Wave 1 (Parallel) |
| **SCRUM-219** | Drag-and-Drop Deployment, RTS Hotkey Combos, Time Loop & Audio Engine | `public/app.js` (modify), `public/audio.js` (extend) | Wave 2 |
