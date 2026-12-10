# AoE4 Strategic Matchup Trainer - Technical Design (Sprint 1.0)

## 1. Branch & Cloud Run Architecture
- **Branch**: `feat-ageofempirestrainer`
- **Runtime**: Single container on Cloud Run (`node:20-alpine`) listening on `0.0.0.0:8080`.
- **Static Assets & API**: `server.js` serves static frontend from `public/` and exposes REST API `/api/...`.
- **Subpath Safe**: All frontend asset links (`href="styles.css"`, `src="app.js"`) and API calls (`fetch('api/...')`) use relative paths without leading slash.

## 2. Modular File Tree & Ownership
```
├── Dockerfile                   # Node.js 20 Alpine server container (port 8080)
├── package.json                 # Express, cors, body-parser dependencies
├── server.js                    # SCRUM-205: Express server, static middleware, REST API
├── data/
│   └── aoe4Data.js              # SCRUM-205: Civ rosters, counter matrix, optimal villager splits, scoring
├── public/
│   ├── index.html               # SCRUM-206: Medieval war-room layout, decision boards, modals
│   ├── styles.css               # SCRUM-206: AoE4 medieval parchment & gilded UI theme, responsive grid
│   ├── audio.js                 # SCRUM-207: Web Audio API synth cues (trumpets, war drums, victory chords)
│   └── app.js                   # SCRUM-207: State manager, decision handler, villager stepper, flashcards
├── cloudbuild.yaml              # Preserved CI/CD deployment configuration
└── README.md                    # Project overview & quickstart
```

## 3. REST API Endpoints (`server.js`)
- `GET api/civs`: Returns list of playable civilizations (English, French, HRE, Abbasid, Mongols, Rus, etc.).
- `GET api/civs/:id`: Detailed civilization profile (unique units, bonuses, landmarks).
- `POST api/match/start`: Body `{ playerCiv: 'english', difficulty: 'normal' }` -> Returns `{ matchId, opponentCiv, startingAge: 1 }`.
- `POST api/evaluate`: Body `{ matchId, age: 1..4, units: [], buildings: [], destroyFocus: { targetType, targetId }, villagerSplit: { food, wood, gold, stone }, upgrades: [] }` -> Returns `{ score: number, maxScore: number, feedback: string[], optimalRecommendation: object, nextAge: number|null, victorySummary: object|null }`.
- `GET api/leaderboard`: Returns in-memory personal/session top scores.

## 4. Key DOM IDs & Script Load Order
- **Script load order in `public/index.html`**:
  1. `<script src="audio.js"></script>`
  2. `<script src="app.js"></script>`
- **Core DOM Element IDs**:
  - `#playerCivSelect`, `#btnStartMatch`, `#btnRandomOpponent`
  - `#matchBanner`, `#playerCivBadge`, `#opponentCivBadge`, `#currentAgeDisplay`, `#totalScoreBadge`
  - `#ageNavTimeline` (indicators for Age I - Dark, Age II - Feudal, Age III - Castle, Age IV - Imperial)
  - `#decisionContainer`: `#unitSelectionBoard`, `#buildingSelectionBoard`, `#destroyFocusBoard`, `#upgradeSelectionBoard`
  - `#villagerEcoManager`: inputs/steppers `#villsFood`, `#villsWood`, `#villsGold`, `#villsStone`, `#totalVillsCounter`
  - `#btnLockInAgeChoices`, `#btnNextAge`
  - `#evaluationModal`, `#evalScoreText`, `#evalOptimalBreakdown`, `#evalFeedbackList`
  - `#flashcardModal`, `#flashcardContainer`, `#btnNextFlashcard`, `#btnCloseFlashcards`
  - `#soundToggleBtn`, `#modalOverlay`

## 5. JavaScript Interface Contracts
- **Audio (`audio.js`)**:
  - `window.AoEAudio = { init(), playMarch(), playSelect(), playEvaluate(scorePercent), playVictory(), playDefeat(), toggleMute() }`
- **Client App State (`app.js`)**:
  - `state = { playerCiv: 'english', opponentCiv: null, currentAge: 1, score: 0, ageHistory: [], muted: false }`
  - `fetchData(path)` using `fetch('api/' + path)` (strictly relative).
  - Villager cap per age (e.g., Age 1: 15-20, Age 2: 30-40, Age 3: 60-80, Age 4: 100-120).

## 6. Task-to-File Mapping & Parallel Waves
| Task Key | Description | Target Files | Wave |
|---|---|---|---|
| **SCRUM-205** | Backend API & AoE4 Matchup Engine | `package.json`, `Dockerfile`, `server.js`, `data/aoe4Data.js` | Wave 1 |
| **SCRUM-206** | Medieval War-Room UI & Age Progression Dashboard | `public/index.html`, `public/styles.css` | Wave 1 |
| **SCRUM-207** | Client Controller, Decision Engine & Flashcards | `public/audio.js`, `public/app.js` | Wave 2 |
