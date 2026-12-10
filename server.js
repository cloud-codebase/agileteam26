const express = require('express');
const cors = require('cors');
const path = require('path');
const {
  CIV_DATA,
  UNITS_CATALOG,
  BUILDINGS_CATALOG,
  COUNTER_MATRIX,
  evaluatePlayerTurn
} = require('./data/aoe4Data');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// In-memory active matches and session leaderboard
const activeMatches = new Map();
const sessionLeaderboard = [
  { player: 'GrandMasterHera', score: 385, playerCiv: 'english', opponentCiv: 'french', date: '2025-05-10' },
  { player: 'BeastyqtTactics', score: 370, playerCiv: 'hre', opponentCiv: 'abbasid', date: '2025-05-11' },
  { player: 'VortiX_AoE', score: 355, playerCiv: 'rus', opponentCiv: 'mongols', date: '2025-05-12' },
  { player: 'LucifroN7', score: 340, playerCiv: 'french', opponentCiv: 'english', date: '2025-05-13' },
  { player: 'MarineLordRaid', score: 330, playerCiv: 'mongols', opponentCiv: 'hre', date: '2025-05-14' }
];

// Serve static frontend assets from public/
app.use(express.static(path.join(__dirname, 'public')));

// -------------------------------------------------------------
// REST API Routes
// -------------------------------------------------------------

// GET api/civs - Roster of civilizations with metadata
app.get('/api/civs', (req, res) => {
  const civList = Object.values(CIV_DATA).map(c => ({
    id: c.id,
    name: c.name,
    crest: c.crest,
    flagColor: c.flagColor,
    playstyle: c.playstyle,
    specialties: c.specialties
  }));
  res.json({ civs: civList });
});

// GET api/civs/:id - Detailed civilization profile
app.get('/api/civs/:id', (req, res) => {
  const civ = CIV_DATA[req.params.id.toLowerCase()];
  if (!civ) {
    return res.status(404).json({ error: `Civilization ${req.params.id} not found` });
  }
  res.json({ civ });
});

// GET api/catalog/:age - Returns available units and buildings for a given age
app.get('/api/catalog/:age', (req, res) => {
  const age = parseInt(req.params.age, 10) || 1;
  const civFilter = req.query.civ;

  // Filter or augment catalog based on civ
  const units = (UNITS_CATALOG[age] || []).filter(u => !u.civ || !civFilter || u.civ === civFilter);
  const buildings = (BUILDINGS_CATALOG[age] || []).filter(b => !b.civ || !civFilter || b.civ === civFilter);

  res.json({
    age,
    units,
    buildings,
    counterMatrix: COUNTER_MATRIX
  });
});

// POST api/match/start - Start a new match session
app.post('/api/match/start', (req, res) => {
  const { playerCiv = 'english', difficulty = 'normal', opponentCiv: requestedOpponent } = req.body;
  const civKeys = Object.keys(CIV_DATA);

  let opponentCiv = requestedOpponent;
  if (!opponentCiv || !CIV_DATA[opponentCiv]) {
    // Pick an opponent different from playerCiv if possible
    const otherCivs = civKeys.filter(c => c !== playerCiv);
    opponentCiv = otherCivs.length > 0 ? otherCivs[Math.floor(Math.random() * otherCivs.length)] : 'french';
  }

  const matchId = 'match_' + Date.now() + '_' + Math.floor(Math.random() * 1000);
  const matchRecord = {
    matchId,
    playerCiv,
    opponentCiv,
    difficulty,
    currentAge: 1,
    scores: [],
    totalScore: 0,
    startTime: Date.now()
  };

  activeMatches.set(matchId, matchRecord);

  res.json({
    matchId,
    playerCiv: CIV_DATA[playerCiv],
    opponentCiv: CIV_DATA[opponentCiv],
    startingAge: 1,
    difficulty,
    status: 'ACTIVE'
  });
});

// POST api/evaluate - Evaluate age decisions and advance timeline
app.post('/api/evaluate', (req, res) => {
  const {
    matchId,
    age = 1,
    playerCiv,
    opponentCiv,
    units = [],
    buildings = [],
    villagerSplit = { food: 0, wood: 0, gold: 0, stone: 0 },
    destroyFocus = null,
    upgrades = []
  } = req.body;

  let currentMatch = activeMatches.get(matchId);
  const effectivePlayerCiv = playerCiv || (currentMatch && currentMatch.playerCiv) || 'english';
  const effectiveOpponentCiv = opponentCiv || (currentMatch && currentMatch.opponentCiv) || 'french';

  const evaluation = evaluatePlayerTurn({
    playerCiv: effectivePlayerCiv,
    opponentCiv: effectiveOpponentCiv,
    age: parseInt(age, 10),
    units,
    buildings,
    villagerSplit,
    destroyFocus,
    upgrades
  });

  if (currentMatch) {
    currentMatch.scores.push({ age, score: evaluation.score });
    currentMatch.totalScore += evaluation.score;
    currentMatch.currentAge = evaluation.nextAge || 4;

    // Record to session leaderboard if match finished
    if (evaluation.victorySummary) {
      sessionLeaderboard.push({
        player: 'Player (' + effectivePlayerCiv.toUpperCase() + ')',
        score: currentMatch.totalScore,
        playerCiv: effectivePlayerCiv,
        opponentCiv: effectiveOpponentCiv,
        date: new Date().toISOString().split('T')[0]
      });
      sessionLeaderboard.sort((a, b) => b.score - a.score);
      if (sessionLeaderboard.length > 10) sessionLeaderboard.pop();
    }
  }

  res.json({
    ...evaluation,
    totalMatchScore: currentMatch ? currentMatch.totalScore : evaluation.score
  });
});

// GET api/leaderboard - Returns leaderboard of top high scores
app.get('/api/leaderboard', (req, res) => {
  res.json({
    leaderboard: sessionLeaderboard
  });
});

// Fallback route for subpath client-side navigation
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start the server
const server = app.listen(PORT, '0.0.0.0', () => {
  console.log(`🏰 AoE4 Strategic Matchup Trainer listening on port ${PORT}`);
});

module.exports = { app, server };
