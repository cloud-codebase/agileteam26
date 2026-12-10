# AoE4 Strategic Matchup Trainer & Siege Rush Engine - Technical Design (Sprint 2.0)

## 1. Architecture & Cloud Run Deployment
- **Branch**: `feat-ageofempirestrainer`
- **Runtime**: Single container on Cloud Run (`node:20-alpine`) listening on `0.0.0.0:8080`.
- **Static Assets & API**: `server.js` serves static frontend from `public/` and exposes REST API `/api/...`.
- **Subpath Safe Rules**: All frontend asset links (`href="styles.css"`, `src="app.js"`) and API requests (`fetch('api/...')`, `fetch('api/siege/resolve')`) strictly use relative paths without leading slash.

## 2. Modular File Tree & Developer Ownership
```
├── Dockerfile                   # Node.js 20 Alpine server container (port 8080)
├── package.json                 # Express, cors dependencies
├── server.js                    # Athos (SCRUM-213): Express endpoints (/api/ages, /api/siege/resolve, catalog, match)
├── data/
│   └── aoe4Data.js              # Athos (SCRUM-213): Multi-age staged scenarios, building catalogs (HP/armor), siege combat formula
├── public/
│   ├── index.html               # Porthos (SCRUM-214): Siege arena viewport, building cards with SVG/HP bars, squad visualizers
│   ├── styles.css               # Porthos (SCRUM-214): Medieval battlefield arena, rubble collapse FX, squad march CSS, resource flows
│   ├── audio.js                 # Aramis (SCRUM-215): Web Audio siege effects (rams, crumbling masonry, battle horns, resource chime)
│   └── app.js                   # Aramis (SCRUM-215): Dynamic building click-to-crush engine, squad animation loop, age progression
├── cloudbuild.yaml              # CI/CD deployment configuration (preserved)
└── README.md                    # Project documentation (preserved)
```

## 3. REST API Endpoints (`server.js` & `data/aoe4Data.js`)
- `GET api/civs`: Civilization roster with metadata, crest, and playstyles.
- `GET api/catalog/:age`: Units, upgrades, and counter matrix for Age 1–4.
- `GET api/ages`: Multi-age stage descriptions, age objectives, landmark targets, and default defensive buildings per age.
- `POST api/match/start`: Starts match `{ playerCiv, difficulty, opponentCiv }` -> `{ matchId, playerCiv, opponentCiv, startingAge: 1 }`.
- `POST api/siege/resolve`: Resolves click-to-crush or full rush assault against enemy structures:
  - **Request**: `{ matchId, age, targetBuildingId, squadComposition: [{ unitType, count }], siegeWeapon }`
  - **Response**: `{ damageDealt, buildingDestroyed, remainingHp, maxHp, rubbleReward: { wood, gold, stone }, statusMessage, tacticalRating }`
- `POST api/evaluate`: Comprehensive evaluation of age macro, villager allocation, tech choices, and siege rush score.
- `GET api/leaderboard`: High scores, siege rush masteries, and tactical ratings.

## 4. UI Elements, DOM IDs & CSS Contracts
- **Script Load Order in `public/index.html`**:
  1. `<script src="audio.js"></script>`
  2. `<script src="app.js"></script>`
- **Preserved Core DOM IDs**:
  - `#playerCivSelect`, `#difficultySelect`, `#btnStartMatch`, `#btnRandomOpponent`, `#totalScoreBadge`, `#soundToggleBtn`
  - `#ageNavTimeline` (`#timelineAge1`, `#timelineAge2`, `#timelineAge3`, `#timelineAge4`)
  - `#villagerEcoManager`, `#decisionContainer`, `#btnLockInAgeChoices`, `#evaluationModal`, `#btnNextAge`
- **Dynamic Sprint 2.0 Battlefield & Siege DOM IDs**:
  - `#siegeArena`: Dynamic tactical battlefield arena viewport.
  - `#enemyDefensiveGrid`: Container holding enemy target buildings (`.crush-target-building`).
  - `#armySquadViewport`: Canvas/DOM container holding animated unit formations marching and attacking.
  - `#resourceFlowContainer`: Overlay container for floating resource particle bursts (`+150 Wood`, `+100 Gold`).
  - `#siegeActionHUD`: Rush action controls (e.g., `#btnAssaultBuilding`, `#btnRallySquad`, `#siegeDamageLog`).
  - Building Card elements: `.building-svg-box`, `.hp-bar`, `.hp-fill`, `.rubble-debris-effect`.

## 5. JavaScript Interface Contracts
- **Audio Synthesizer (`public/audio.js`)**:
  - `window.AoEAudio = { init(), playMarch(), playSelect(), playEvaluate(score), playVictory(), playDefeat(), playCrushImpact(), playBuildingCollapse(), playResourceCollect(), playWarHorn(), toggleMute() }`
- **Client App State & Game Loop (`public/app.js`)**:
  - `state.currentAge`: 1 | 2 | 3 | 4
  - `state.activeBuildings`: Array of crushable structures with HP, maxHp, armor, destroyed status, and SVG template key.
  - `state.playerSquad`: Squad units assigned to rush (e.g. Spearmen, Longbows, Battering Rams).
  - `handleBuildingCrush(buildingId)`: Attacks chosen building, invokes `POST api/siege/resolve`, triggers crush rubble animation, plays `playCrushImpact()`/`playBuildingCollapse()`, and spawns floating resource rewards.
  - `renderBattlefieldSquads()`: Visualizes squad formations with keyframe attack/marching animations.
  - `loadAgeStage(ageNumber)`: Updates battlefield targets, unlocks siege options, and switches age stage seamlessly.

## 6. Task-to-File Mapping & Parallel Waves (Sprint 2.0)
| Task Key | Description | Target Files | Wave |
|---|---|---|---|
| **SCRUM-213** | Multi-Age Staged Scenarios & Interactive Siege Rush Resolution Engine | `server.js`, `data/aoe4Data.js` | Wave 1 (Parallel) |
| **SCRUM-214** | Siege Rush Battlefield Arena, Building Destruction FX, & Visual Squads | `public/index.html`, `public/styles.css` | Wave 1 (Parallel) |
| **SCRUM-215** | Interactive Building Crush Engine, Animated Squads, & Audio FX | `public/app.js`, `public/audio.js` | Wave 2 |
| **SCRUM-211** | Game Client: Animated Army Squads, Resource Flow FX & Rush Crush Loop | `public/app.js`, `public/audio.js` | Wave 2 |
