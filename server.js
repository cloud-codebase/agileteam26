const express = require('express');
const cors = require('cors');
const path = require('path');
const {
  CIV_DATA,
  UNITS_CATALOG,
  BUILDINGS_CATALOG,
  SIEGE_WEAPONS_CATALOG,
  COUNTER_MATRIX,
  AGES_STAGES,
  STRUCTURAL_STATS,
  SIEGE_DAMAGE_MAP,
  findBuildingProfile,
  calculateSiegeDamage,
  calculateRubbleReward,
  calculateRushCrushCombat,
  evaluatePlayerTurn
} = require('./data/aoe4Data');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// In-memory active matches, match building states, and session leaderboard
const activeMatches = new Map();
const matchBuildingsState = new Map();

const sessionLeaderboard = [
  { player: 'GrandMasterHera', score: 385, playerCiv: 'english', opponentCiv: 'french', date: '2025-05-10', buildingsDestroyed: 8 },
  { player: 'BeastyqtTactics', score: 370, playerCiv: 'hre', opponentCiv: 'abbasid', date: '2025-05-11', buildingsDestroyed: 6 },
  { player: 'VortiX_AoE', score: 355, playerCiv: 'rus', opponentCiv: 'mongols', date: '2025-05-12', buildingsDestroyed: 7 },
  { player: 'LucifroN7', score: 340, playerCiv: 'french', opponentCiv: 'english', date: '2025-05-13', buildingsDestroyed: 5 },
  { player: 'MarineLordRaid', score: 330, playerCiv: 'mongols', opponentCiv: 'hre', date: '2025-05-14', buildingsDestroyed: 9 }
];

// Helper to initialize buildings for a given age in match state
function getOrInitMatchBuildings(matchId, age) {
  const stage = AGES_STAGES[age] || AGES_STAGES[1];
  const matchKey = `${matchId || 'default'}_age_${age}`;

  if (!matchBuildingsState.has(matchKey)) {
    const initializedBuildings = stage.defensiveBuildings.map(b => {
      const arch = STRUCTURAL_STATS[b.baseKey] || {};
      return {
        id: b.id,
        baseKey: b.baseKey,
        name: b.name,
        maxHp: b.maxHp || arch.baseHp || 1000,
        hp: b.maxHp || arch.baseHp || 1000,
        armor: b.armor !== undefined ? b.armor : (arch.rangedArmor || 0),
        siegeDamageReduction: arch.siegeDamageReduction || 0.15,
        rubbleYield: b.rubbleYield || 200,
        lootRatio: arch.lootRatio || { wood: 0.6, gold: 0.2, stone: 0.2 },
        svgTemplate: arch.svgTemplate || b.baseKey || 'outpost',
        destroyed: false
      };
    });
    matchBuildingsState.set(matchKey, initializedBuildings);
  }
  return matchBuildingsState.get(matchKey);
}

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
    siegeWeapons: Object.values(SIEGE_WEAPONS_CATALOG || {}),
    counterMatrix: COUNTER_MATRIX
  });
});

// GET api/ages - Multi-age stage descriptions, age objectives, landmark targets, and default defensive buildings
app.get('/api/ages', (req, res) => {
  res.json({
    stages: AGES_STAGES,
    structuralArchetypes: STRUCTURAL_STATS,
    siegeDamageMap: SIEGE_DAMAGE_MAP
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
    startTime: Date.now(),
    destroyedBuildings: [],
    rubbleCollected: { wood: 0, gold: 0, stone: 0 },
    activeBuildingHps: new Map()
  };

  activeMatches.set(matchId, matchRecord);

  // Pre-seed age 1 buildings for this match
  const age1Buildings = getOrInitMatchBuildings(matchId, 1);

  res.json({
    matchId,
    playerCiv: CIV_DATA[playerCiv],
    opponentCiv: CIV_DATA[opponentCiv],
    startingAge: 1,
    difficulty,
    status: 'ACTIVE',
    stage: AGES_STAGES[1],
    activeBuildings: age1Buildings
  });
});

// POST api/siege/resolve - Resolves click-to-crush or squad rush assault against enemy structures
app.post('/api/siege/resolve', (req, res) => {
  try {
    const {
      matchId = 'default_match',
      age = 1,
      targetBuildingId,
      squadComposition = [],
      siegeWeapon = null
    } = req.body;

    const currentAge = parseInt(age, 10) || 1;
    const buildings = getOrInitMatchBuildings(matchId, currentAge);

    // Locate target building
    let target = buildings.find(b => b.id === targetBuildingId);
    if (!target) {
      // If no ID matched, pick the first non-destroyed building in the stage
      target = buildings.find(b => !b.destroyed) || buildings[0];
    }

    if (!target) {
      return res.status(404).json({ error: 'Target building not found or unavailable' });
    }

    if (target.destroyed) {
      return res.json({
        matchId,
        age: currentAge,
        targetBuildingId: target.id,
        buildingName: target.name,
        damageDealt: 0,
        buildingDestroyed: true,
        remainingHp: 0,
        maxHp: target.maxHp,
        rubbleReward: { wood: 0, gold: 0, stone: 0, total: 0 },
        statusMessage: `${target.name} has already collapsed into rubble!`,
        tacticalRating: 'Overkill',
        allBuildings: buildings
      });
    }

    // Calculate siege impact
    const { rawDamage, armorMitigation, netDamage } = calculateSiegeDamage({
      squadComposition,
      siegeWeapon,
      targetBuilding: target
    });

    target.hp = Math.max(0, target.hp - netDamage);
    const buildingDestroyed = target.hp <= 0;
    if (buildingDestroyed) {
      target.destroyed = true;
    }

    // Compute resource loot yields from crumbling rubble
    const rubbleReward = calculateRubbleReward(target, netDamage, buildingDestroyed);

    // Update match record rubble if exists
    let match = activeMatches.get(matchId);
    if (match) {
      if (buildingDestroyed) {
        match.destroyedBuildings.push({ id: target.id, name: target.name, age: currentAge });
      }
      match.rubbleCollected.wood += (rubbleReward.wood || 0);
      match.rubbleCollected.gold += (rubbleReward.gold || 0);
      match.rubbleCollected.stone += (rubbleReward.stone || 0);
    }

    // Tactical rating calculation
    let tacticalRating = 'Effective Assault';
    if (netDamage > 300) tacticalRating = 'Devastating Siege Crush';
    else if (netDamage > 150) tacticalRating = 'Heavy Battery Breach';
    else if (netDamage < 40) tacticalRating = 'Deflected Assault';

    const statusMessage = buildingDestroyed
      ? `💥 CRITICAL BREACH! ${target.name} crumbled to ash! Plundered ${rubbleReward.total} resources from the rubble.`
      : `⚔️ Struck ${target.name} for ${netDamage} siege damage (${armorMitigation} mitigated by armor). Remaining: ${target.hp}/${target.maxHp} HP.`;

    res.json({
      matchId,
      age: currentAge,
      targetBuildingId: target.id,
      buildingName: target.name,
      damageDealt: netDamage,
      rawDamage,
      armorMitigation,
      buildingDestroyed,
      remainingHp: target.hp,
      maxHp: target.maxHp,
      rubbleReward,
      statusMessage,
      tacticalRating,
      allBuildings: buildings
    });
  } catch (err) {
    console.error('Error resolving siege action:', err);
    res.status(500).json({ error: 'Failed to resolve siege assault', details: err.message });
  }
});

// POST api/match/rush-crush - Backwards-compatible route for rush crush actions
app.post('/api/match/rush-crush', (req, res) => {
  const {
    matchId,
    age = 2,
    targetBuildingId = 'outpost',
    attackingSquad = { unitType: 'spearman', count: 10 },
    siegeWeapon = null
  } = req.body;

  let match = activeMatches.get(matchId);
  const currentHp = match && match.activeBuildingHps.has(targetBuildingId)
    ? match.activeBuildingHps.get(targetBuildingId)
    : null;

  const combatResult = calculateRushCrushCombat({
    age: parseInt(age, 10),
    targetBuildingId,
    currentHp,
    attackingSquad,
    siegeWeapon
  });

  if (match) {
    if (combatResult.buildingDestroyed) {
      match.activeBuildingHps.delete(targetBuildingId);
      match.destroyedBuildings.push({
        id: targetBuildingId,
        age,
        name: combatResult.buildingProfile.name
      });
    } else {
      match.activeBuildingHps.set(targetBuildingId, combatResult.remainingHp);
    }

    match.rubbleCollected.wood += combatResult.rubbleDrop.wood;
    match.rubbleCollected.gold += combatResult.rubbleDrop.gold;
    match.rubbleCollected.stone += combatResult.rubbleDrop.stone;
  }

  res.json({
    damageDealt: combatResult.damageDealt,
    buildingDestroyed: combatResult.buildingDestroyed,
    remainingHp: combatResult.remainingHp,
    maxHp: combatResult.maxHp,
    rubbleDrop: combatResult.rubbleDrop,
    feedback: combatResult.feedback,
    building: combatResult.buildingProfile,
    totalRubble: match ? match.rubbleCollected : combatResult.rubbleDrop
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
    upgrades = [],
    rushCrushTarget = null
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
    upgrades,
    rushCrushTarget
  });

  if (currentMatch) {
    currentMatch.scores.push({ age, score: evaluation.score });
    currentMatch.totalScore += evaluation.score;
    currentMatch.currentAge = evaluation.nextAge || 4;

    // Record to session leaderboard if match finished
    if (evaluation.victorySummary) {
      sessionLeaderboard.push({
        player: 'Commander (' + effectivePlayerCiv.toUpperCase() + ')',
        score: currentMatch.totalScore,
        playerCiv: effectivePlayerCiv,
        opponentCiv: effectiveOpponentCiv,
        buildingsDestroyed: currentMatch.destroyedBuildings.length,
        rubbleCollected: currentMatch.rubbleCollected,
        date: new Date().toISOString().split('T')[0]
      });
      sessionLeaderboard.sort((a, b) => b.score - a.score);
      if (sessionLeaderboard.length > 10) sessionLeaderboard.pop();
    }
  }

  res.json({
    ...evaluation,
    totalMatchScore: currentMatch ? currentMatch.totalScore : evaluation.score,
    destroyedBuildingsCount: currentMatch ? currentMatch.destroyedBuildings.length : 0,
    rubbleCollected: currentMatch ? currentMatch.rubbleCollected : { wood: 0, gold: 0, stone: 0 }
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
  console.log(`🏰 AoE4 Strategic Matchup Trainer & Siege Engine listening on port ${PORT}`);
});

module.exports = { app, server };
