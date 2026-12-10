const express = require('express');
const cors = require('cors');
const path = require('path');
const {
  CIV_DATA,
  UNITS_CATALOG,
  BUILDINGS_CATALOG,
  RTS_HOTKEYS,
  SIEGE_WEAPONS_CATALOG,
  COUNTER_MATRIX,
  AGES_STAGES,
  STRUCTURAL_STATS,
  SIEGE_DAMAGE_MAP,
  findBuildingProfile,
  findUnitProfile,
  calculateSiegeDamage,
  calculateRubbleReward,
  calculateRushCrushCombat,
  evaluatePlayerTurn
} = require('./data/aoe4Data');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// In-memory active matches, match building states, action logs for APM calculation, and session leaderboard
const activeMatches = new Map();
const matchBuildingsState = new Map();
const matchActionLogs = new Map();

const sessionLeaderboard = [
  { player: 'GrandMasterHera', score: 385, apm: 245, playerCiv: 'english', opponentCiv: 'french', date: '2025-05-10', buildingsDestroyed: 8 },
  { player: 'BeastyqtTactics', score: 370, apm: 230, playerCiv: 'hre', opponentCiv: 'abbasid', date: '2025-05-11', buildingsDestroyed: 6 },
  { player: 'VortiX_AoE', score: 355, apm: 215, playerCiv: 'rus', opponentCiv: 'mongols', date: '2025-05-12', buildingsDestroyed: 7 },
  { player: 'LucifroN7', score: 340, apm: 195, playerCiv: 'french', opponentCiv: 'english', date: '2025-05-13', buildingsDestroyed: 5 },
  { player: 'MarineLordRaid', score: 330, apm: 260, playerCiv: 'mongols', opponentCiv: 'hre', date: '2025-05-14', buildingsDestroyed: 9 }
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

// GET api/catalog/:age - Returns available units and buildings strictly filtered for requested age
app.get('/api/catalog/:age', (req, res) => {
  const age = parseInt(req.params.age, 10) || 1;
  const civFilter = req.query.civ;

  // Filter or augment catalog based on civ
  const units = (UNITS_CATALOG[age] || []).filter(u => !u.civ || !civFilter || u.civ === civFilter);
  const buildings = (BUILDINGS_CATALOG[age] || []).filter(b => !b.civ || !civFilter || b.civ === civFilter);

  // Filter siege weapons available at this age
  const siegeWeapons = Object.values(SIEGE_WEAPONS_CATALOG || {}).filter(sw => !sw.minAge || sw.minAge <= age);

  res.json({
    age,
    units,
    buildings,
    siegeWeapons,
    counterMatrix: COUNTER_MATRIX
  });
});

// GET api/hotkeys - Catalog of RTS shortcut keybindings (e.g. qq -> House, qr -> Mining Camp, etc.)
app.get('/api/hotkeys', (req, res) => {
  const ageFilter = req.query.age ? parseInt(req.query.age, 10) : null;
  const hotkeysList = Object.values(RTS_HOTKEYS).filter(h => !ageFilter || h.age <= ageFilter);

  res.json({
    hotkeys: RTS_HOTKEYS,
    list: hotkeysList,
    total: hotkeysList.length
  });
});

// POST api/action/validate - Validates hotkey/deployment actions with timestamp, APM credit, and resource delta
app.post('/api/action/validate', (req, res) => {
  try {
    const {
      matchId = 'default_match',
      age = 1,
      actionType = 'build', // 'build' | 'deploy'
      code,                 // e.g. 'qq', 'qr', 'qv'
      targetId,             // e.g. 'house', 'villager'
      targetCoords = { x: 50, y: 50 },
      timestamp = Date.now()
    } = req.body;

    const currentAge = parseInt(age, 10) || 1;

    // Look up hotkey or direct item
    const hotkeyEntry = code ? RTS_HOTKEYS[code.toLowerCase()] : null;
    const resolvedId = targetId || (hotkeyEntry ? hotkeyEntry.targetId : null);

    if (!resolvedId) {
      return res.status(400).json({
        success: false,
        error: 'Missing valid action code or target item ID',
        message: 'Invalid command. Please specify a valid hotkey (e.g., qq, qr, qv) or target unit/building ID.'
      });
    }

    // Identify if target is building or unit in current age catalog
    const buildingProfile = findBuildingProfile(resolvedId, currentAge);
    const unitProfile = findUnitProfile(resolvedId, currentAge);
    const isBuilding = !!BUILDINGS_CATALOG[currentAge]?.find(b => b.id === resolvedId) || actionType === 'build';

    // Verify age constraint
    const requiredAge = hotkeyEntry ? hotkeyEntry.age : (isBuilding ? (buildingProfile.age || 1) : 1);
    if (requiredAge > currentAge) {
      return res.status(400).json({
        success: false,
        error: 'Age requirement not met',
        message: `${resolvedId} requires Age ${requiredAge}. You are currently in Age ${currentAge}.`
      });
    }

    const itemDetails = isBuilding ? {
      id: buildingProfile.id,
      name: buildingProfile.name,
      type: 'building',
      icon: buildingProfile.icon || (hotkeyEntry ? hotkeyEntry.icon : '🏛️'),
      cost: buildingProfile.cost || (hotkeyEntry ? hotkeyEntry.cost : { wood: 50 })
    } : {
      id: unitProfile.id,
      name: unitProfile.name,
      type: 'unit',
      icon: unitProfile.icon || (hotkeyEntry ? hotkeyEntry.icon : '🧑‍🌾'),
      cost: unitProfile.cost || (hotkeyEntry ? hotkeyEntry.cost : { food: 50 })
    };

    // Track action log for live match APM
    const now = Number(timestamp) || Date.now();
    if (!matchActionLogs.has(matchId)) {
      matchActionLogs.set(matchId, []);
    }
    const actionList = matchActionLogs.get(matchId);
    actionList.push({
      time: now,
      code: code || null,
      targetId: resolvedId,
      actionType,
      targetCoords
    });

    // Prune actions older than 2 minutes to keep window fresh
    const windowMs = 60 * 1000; // 1-minute rolling window for APM
    const recentActions = actionList.filter(a => (now - a.time) <= windowMs);
    const apm = Math.round(recentActions.length * (60000 / Math.max(10000, Math.min(windowMs, (now - (actionList[0]?.time || now))))));

    // Update match record if present
    const match = activeMatches.get(matchId);
    if (match) {
      match.lastActionTime = now;
      match.currentApm = apm;
    }

    const formattedCode = code ? `[${code.toUpperCase()}] ` : '';
    const message = `${formattedCode}${itemDetails.name} successfully deployed to tactical sector (${targetCoords.x}%, ${targetCoords.y}%)!`;

    res.json({
      success: true,
      item: itemDetails,
      actionType,
      targetCoords,
      code: code || null,
      apm,
      totalActions: actionList.length,
      message
    });
  } catch (err) {
    console.error('Error in /api/action/validate:', err);
    res.status(500).json({ success: false, error: 'Internal validation failure', details: err.message });
  }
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
    activeBuildingHps: new Map(),
    currentApm: 0
  };

  activeMatches.set(matchId, matchRecord);
  matchActionLogs.set(matchId, []);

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
    activeBuildings: age1Buildings,
    hotkeys: RTS_HOTKEYS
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

    let target = buildings.find(b => b.id === targetBuildingId);
    if (!target) {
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

    const rubbleReward = calculateRubbleReward(target, netDamage, buildingDestroyed);

    let match = activeMatches.get(matchId);
    if (match) {
      if (buildingDestroyed) {
        match.destroyedBuildings.push({ id: target.id, name: target.name, age: currentAge });
      }
      match.rubbleCollected.wood += (rubbleReward.wood || 0);
      match.rubbleCollected.gold += (rubbleReward.gold || 0);
      match.rubbleCollected.stone += (rubbleReward.stone || 0);
    }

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
    rushCrushTarget = null,
    apm = 0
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
    if (apm) currentMatch.currentApm = apm;

    if (evaluation.victorySummary) {
      sessionLeaderboard.push({
        player: 'Commander (' + effectivePlayerCiv.toUpperCase() + ')',
        score: currentMatch.totalScore,
        apm: currentMatch.currentApm || apm || 120,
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
