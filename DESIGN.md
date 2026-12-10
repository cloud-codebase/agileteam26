# AoE4 Strategic Matchup Trainer & Siege Crush - Technical Design (Sprint 1.0 Iteration)

## 1. Branch & Cloud Run Single-Container Architecture
- **Branch**: `feat-ageofempirestrainer`
- **Runtime**: Single container on Cloud Run (`node:20-alpine`) listening on `0.0.0.0:8080`.
- **Static Assets & API**: `server.js` serves static frontend from `public/` and exposes REST API `/api/...`.
- **Subpath Safe Rules**: All frontend asset links (`href="styles.css"`, `src="app.js"`) and API requests (`fetch('api/...')`, `fetch('api/match/rush-crush')`) use relative paths without leading slash.

## 2. Modular File Tree & Developer Ownership
```
├── Dockerfile                   # Node.js 20 Alpine server container (port 8080)
├── package.json                 # Express, cors, dependencies
├── server.js                    # Athos (SCRUM-209): Express server, rush-crush combat routes, age progression
├── data/
│   └── aoe4Data.js              # Athos (SCRUM-209): Civ rosters, counter matrix, building HP/armor profiles, siege rush models
├── public/
│   ├── index.html               # Porthos (SCRUM-210): Age stage switcher, interactive siege crush arena, building renderers
│   ├── styles.css               # Porthos (SCRUM-210): Medieval aesthetics, rubble particle CSS, health bars, squad animations
│   ├── audio.js                 # Aramis (SCRUM-211): Procedural Web Audio synth (siege impacts, rubble crumble, march cadence)
│   └── app.js                   # Aramis (SCRUM-211): Squad movement loop, dynamic building crush interaction, resource particle FX
├── cloudbuild.yaml              # Preserved CI/CD deployment configuration
└── README.md                    # Project overview & quickstart
```

## 3. REST API Endpoints (`server.js` & `data/aoe4Data.js`)
- `GET api/civs`: Civ roster with playstyle, crest, color, specialties.
- `GET api/civs/:id`: Detailed civilization profile.
- `GET api/catalog/:age`: Catalog of units, buildings, and building stats for the requested age.
- `POST api/match/start`: Start match `{ playerCiv, difficulty, opponentCiv }` -> `{ matchId, playerCiv, opponentCiv, startingAge: 1 }`.
- `POST api/match/rush-crush`: Evaluate or process interactive rush crush action:
  - Request: `{ matchId, age, targetBuildingId, attackingSquad: { unitType, count }, siegeWeapon: string|null }`
  - Response: `{ damageDealt, buildingDestroyed, remainingHp, maxHp, rubbleDrop: { wood, gold, stone }, feedback }`
- `POST api/evaluate`: Evaluate age orders with villager eco, squad composition, tech, and destroyed rush targets.
- `GET api/leaderboard`: High scores and siege statistics.

## 4. Key DOM IDs, CSS Classes & Script Load Order
- **Script load order in `public/index.html`**:
  1. `<script src="audio.js"></script>`
  2. `<script src="app.js"></script>`
- **Core Existing DOM IDs (Preserve)**:
  - `#playerCivSelect`, `#difficultySelect`, `#btnStartMatch`, `#btnRandomOpponent`, `#totalScoreBadge`, `#soundToggleBtn`
  - `#matchBanner`, `#playerCivBadge`, `#opponentCivBadge`, `#currentAgeDisplay`
  - `#ageNavTimeline` (`#timelineAge1`, `#timelineAge2`, `#timelineAge3`, `#timelineAge4`)
  - `#villagerEcoManager` (`#villsFood`, `#villsWood`, `#villsGold`, `#villsStone`, `#totalVillsCounter`, `#targetEcoCap`)
  - `#decisionContainer`, `#unitSelectionBoard`, `#buildingSelectionBoard`, `#upgradeSelectionBoard`, `#destroyFocusBoard`
  - `#btnLockInAgeChoices`, `#evaluationModal`, `#evalScoreText`, `#btnNextAge`, `#flashcardModal`, `#modalOverlay`
- **New Interactive Siege & Squad Dynamic DOM Elements**:
  - `#siegeArena`: Interactive battlefield container displaying target opponent buildings and marching squads.
  - `#buildingCrushGallery`: Grid displaying target opponent buildings with SVG graphics, health bar (`.hp-bar`, `.hp-fill`), and click-to-crush action (`.crush-target-card`).
  - `#armySquadCanvas` or `#armySquadContainer`: Visual field displaying marching squad formations (e.g., Spearmen, Archers, Rams) with weapon animation.
  - `#resourceFlowContainer`: Overlay container for floating resource particle gains (`+150 Wood`, `+100 Gold` upon building crush).
  - `#crushStatusBanner`: Live feedback text displaying siege damage dealt and rubble collected.

## 5. JavaScript Interface Contracts
- **Audio (`audio.js`)**:
  - `window.AoEAudio = { init(), playMarch(), playSelect(), playEvaluate(score), playVictory(), playDefeat(), playCrushImpact(), playBuildingCollapse(), playResourceCollect(), toggleMute() }`
- **Client App State & Game Loop (`app.js`)**:
  - `state.activeBuildings`: Map/Array of crushable buildings with `{ id, name, type, hp, maxHp, armor, destroyed, svgKey }`
  - `state.armySquad`: Active squad composition `{ unitType, count, speed, formation }` marching towards target.
  - `crushBuilding(buildingId)`: Sends attack payload, decrements building HP, triggers rubble shake/collapse animation, triggers resource float particles (`+Wood`, `+Gold`), and calls `AoEAudio.playCrushImpact()`.
  - Subpath-safe fetch: strictly `fetch('api/match/rush-crush')` and `fetch('api/...')`.

## 6. Task-to-File Mapping & Parallel Waves
| Task Key | Description | Target Files | Wave |
|---|---|---|---|
| **SCRUM-209** | Dynamic Age Progression, Siege Rush Models & Combat Engine | `server.js`, `data/aoe4Data.js` | Wave 1 (Parallel) |
| **SCRUM-210** | Medieval Building Renderers, Age Stage Switcher & Siege Destruction UI | `public/index.html`, `public/styles.css` | Wave 1 (Parallel) |
| **SCRUM-211** | Animated Army Squads, Resource Flow FX & Rush Crush Game Loop | `public/audio.js`, `public/app.js` | Wave 2 |
