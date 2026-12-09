const express = require('express');
const path = require('path');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 8080;

app.use(cors());
app.use(express.json());

// In-memory state seed function adhering strictly to DESIGN.md
function createInitialGameState() {
  return {
    mode: "HOTSEAT",
    currentTurn: 1454,
    turnCount: 1,
    activeFaction: "POLAND",
    phase: "STRATEGY", // STRATEGY, BATTLE, SIEGE, GAMEOVER
    winner: null,
    logs: [
      "1454: The Prussian Confederation rebels against the Teutonic Order and swears allegiance to King Casimir IV Jagiellon. The Thirteen Years' War has begun!"
    ],
    provinces: {
      gdansk: { id: "gdansk", name: "Gdańsk", owner: "POLAND", income: 20, garrison: 3, x: 260, y: 140, castle: true, neighbors: ["chojnice", "elblag", "chelmno"] },
      torun: { id: "torun", name: "Toruń", owner: "POLAND", income: 15, garrison: 2, x: 300, y: 380, castle: true, neighbors: ["chelmno", "chojnice"] },
      malbork: { id: "malbork", name: "Malbork (Marienburg)", owner: "TEUTONIC", income: 25, garrison: 4, x: 370, y: 210, castle: true, neighbors: ["elblag", "chelmno", "warmia"] },
      krolewiec: { id: "krolewiec", name: "Królewiec (Königsberg)", owner: "TEUTONIC", income: 20, garrison: 3, x: 520, y: 130, castle: true, neighbors: ["elblag", "warmia"] },
      chojnice: { id: "chojnice", name: "Chojnice", owner: "TEUTONIC", income: 10, garrison: 2, x: 170, y: 260, castle: false, neighbors: ["gdansk", "chelmno", "torun"] },
      elblag: { id: "elblag", name: "Elbląg", owner: "POLAND", income: 15, garrison: 2, x: 390, y: 155, castle: false, neighbors: ["gdansk", "malbork", "krolewiec"] },
      chelmno: { id: "chelmno", name: "Ziemia Chełmińska", owner: "POLAND", income: 10, garrison: 2, x: 340, y: 310, castle: false, neighbors: ["gdansk", "torun", "malbork", "chojnice"] },
      warmia: { id: "warmia", name: "Warmia (Olsztyn)", owner: "TEUTONIC", income: 10, garrison: 2, x: 450, y: 250, castle: false, neighbors: ["malbork", "krolewiec"] }
    },
    factions: {
      POLAND: {
        name: "Crown of Poland & Prussian Union",
        color: "#b91c1c",
        treasury: 40,
        recruits: 0,
        armies: [
          { id: "p-army-1", location: "gdansk", infantry: 5, cavalry: 3, artillery: 1, morale: 100 },
          { id: "p-army-2", location: "torun", infantry: 4, cavalry: 2, artillery: 0, morale: 100 }
        ]
      },
      TEUTONIC: {
        name: "Teutonic Order",
        color: "#1e293b",
        treasury: 40,
        recruits: 0,
        armies: [
          { id: "t-army-1", location: "malbork", infantry: 6, cavalry: 4, artillery: 2, morale: 100 },
          { id: "t-army-2", location: "krolewiec", infantry: 4, cavalry: 2, artillery: 1, morale: 100 }
        ]
      }
    },
    pendingBattle: null
  };
}

let activeGameState = createInitialGameState();

// Health checks (both root and subpath/prefixed friendly)
app.get(['/healthz', '/api/healthz'], (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: Date.now() });
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok', timestamp: Date.now() });
});

// Game state queries
app.get('/api/game-state', (req, res) => {
  res.json(activeGameState);
});

app.get('/api/session', (req, res) => {
  res.json(activeGameState);
});

// Reset endpoint
app.post('/api/reset', (req, res) => {
  const mode = (req.body && req.body.mode) || "HOTSEAT";
  activeGameState = createInitialGameState();
  activeGameState.mode = mode;
  res.json({ success: true, state: activeGameState });
});

// Game action router
app.post('/api/action', (req, res) => {
  const { action, payload } = req.body || {};

  if (!action) {
    return res.status(400).json({ error: 'Action type is required' });
  }

  switch (action) {
    case 'RESTART':
    case 'RESET': {
      activeGameState = createInitialGameState();
      if (payload && payload.mode) {
        activeGameState.mode = payload.mode;
      }
      activeGameState.logs.push(`Campaign restarted in ${activeGameState.mode} mode.`);
      return res.json(activeGameState);
    }

    case 'SET_MODE': {
      if (payload && payload.mode) {
        activeGameState.mode = payload.mode;
        activeGameState.logs.push(`Mode changed to ${payload.mode}.`);
      }
      return res.json(activeGameState);
    }

    case 'RECRUIT': {
      const { faction, unitType, provinceId } = payload || {};
      const targetFaction = activeGameState.factions[faction || activeGameState.activeFaction];
      const costs = { infantry: 10, cavalry: 20, artillery: 30 };
      const cost = costs[unitType] || 10;

      if (!targetFaction) {
        return res.status(400).json({ error: 'Invalid faction' });
      }

      if (targetFaction.treasury < cost) {
        return res.status(400).json({ error: 'Insufficient funds' });
      }

      targetFaction.treasury -= cost;
      
      // Find or create army at province
      const targetProvince = provinceId || (faction === 'POLAND' ? 'gdansk' : 'malbork');
      let army = targetFaction.armies.find(a => a.location === targetProvince);
      if (!army) {
        army = {
          id: `${faction.toLowerCase()}-army-${Date.now()}`,
          location: targetProvince,
          infantry: 0,
          cavalry: 0,
          artillery: 0,
          morale: 100
        };
        targetFaction.armies.push(army);
      }
      
      if (unitType === 'cavalry') army.cavalry += 1;
      else if (unitType === 'artillery') army.artillery += 1;
      else army.infantry += 2;

      activeGameState.logs.push(`${targetFaction.name} recruited ${unitType} reinforcements at ${activeGameState.provinces[targetProvince]?.name || targetProvince}.`);
      return res.json(activeGameState);
    }

    case 'MOVE': {
      const { armyId, targetProvinceId } = payload || {};
      const faction = activeGameState.factions[activeGameState.activeFaction];
      const army = faction?.armies.find(a => a.id === armyId);
      const targetProvince = activeGameState.provinces[targetProvinceId];

      if (!army || !targetProvince) {
        return res.status(400).json({ error: 'Invalid army or destination' });
      }

      const prevLocation = army.location;
      army.location = targetProvinceId;

      // Check if entering enemy territory or encountering enemy army
      const enemyFactionKey = activeGameState.activeFaction === 'POLAND' ? 'TEUTONIC' : 'POLAND';
      const enemyFaction = activeGameState.factions[enemyFactionKey];
      const enemyArmiesInProvince = enemyFaction.armies.filter(a => a.location === targetProvinceId);

      if (enemyArmiesInProvince.length > 0) {
        activeGameState.phase = 'BATTLE';
        activeGameState.pendingBattle = {
          provinceId: targetProvinceId,
          attackerFaction: activeGameState.activeFaction,
          defenderFaction: enemyFactionKey,
          attackerArmyId: army.id,
          defenderArmyId: enemyArmiesInProvince[0].id,
          isSiege: false
        };
        activeGameState.logs.push(`BATTLE ENGAGED! ${faction.name} confronts ${enemyFaction.name} forces at ${targetProvince.name}!`);
      } else if (targetProvince.owner !== activeGameState.activeFaction) {
        if (targetProvince.castle) {
          activeGameState.phase = 'SIEGE';
          activeGameState.pendingBattle = {
            provinceId: targetProvinceId,
            attackerFaction: activeGameState.activeFaction,
            defenderFaction: enemyFactionKey,
            attackerArmyId: army.id,
            isSiege: true,
            garrison: targetProvince.garrison
          };
          activeGameState.logs.push(`SIEGE LAID! ${faction.name} lays siege to the fortress of ${targetProvince.name}!`);
        } else {
          // Direct province capture
          targetProvince.owner = activeGameState.activeFaction;
          activeGameState.logs.push(`${faction.name} liberated/captured the province of ${targetProvince.name} from ${enemyFaction.name}!`);
        }
      } else {
        activeGameState.logs.push(`${faction.name} moved army from ${activeGameState.provinces[prevLocation]?.name || prevLocation} to ${targetProvince.name}.`);
      }

      return res.json(activeGameState);
    }

    case 'RESOLVE_BATTLE': {
      const { winnerFaction, attackerCasualties, defenderCasualties } = payload || {};
      const battle = activeGameState.pendingBattle;

      if (!battle) {
        return res.status(400).json({ error: 'No battle in progress' });
      }

      const vict = winnerFaction || battle.attackerFaction;
      const los = vict === 'POLAND' ? 'TEUTONIC' : 'POLAND';
      const prov = activeGameState.provinces[battle.provinceId];

      if (battle.isSiege) {
        if (vict === battle.attackerFaction) {
          prov.owner = vict;
          prov.garrison = Math.max(1, prov.garrison - 1);
          activeGameState.logs.push(`FORTRESS FALLEN! ${activeGameState.factions[vict].name} captured ${prov.name}!`);
        } else {
          activeGameState.logs.push(`SIEGE REPELLED! Garrison at ${prov.name} successfully held out against the assault.`);
        }
      } else {
        // Field battle resolution
        if (vict === battle.attackerFaction) {
          // Attacker wins, captures province if not already owned
          prov.owner = vict;
          // Clean up defeated defender army
          activeGameState.factions[los].armies = activeGameState.factions[los].armies.filter(a => a.id !== battle.defenderArmyId);
          activeGameState.logs.push(`DECISIVE VICTORY! ${activeGameState.factions[vict].name} crushed enemy forces at ${prov.name}!`);
        } else {
          // Defender repels attacker
          activeGameState.factions[battle.attackerFaction].armies = activeGameState.factions[battle.attackerFaction].armies.filter(a => a.id !== battle.attackerArmyId);
          activeGameState.logs.push(`ATTACK DEFEATED! ${activeGameState.factions[vict].name} repelled the invasion at ${prov.name}!`);
        }
      }

      // Check campaign victory condition
      const polandProvinces = Object.values(activeGameState.provinces).filter(p => p.owner === 'POLAND');
      const teutonicProvinces = Object.values(activeGameState.provinces).filter(p => p.owner === 'TEUTONIC');

      if (teutonicProvinces.length === 0 || !activeGameState.provinces.malbork || activeGameState.provinces.malbork.owner === 'POLAND' && teutonicProvinces.length <= 1) {
        activeGameState.winner = 'POLAND';
        activeGameState.phase = 'GAMEOVER';
        activeGameState.logs.push("PEACE OF TORUŃ (1466): The Teutonic Order is vanquished! Royal Prussia is united with the Polish Crown in glorious victory!");
      } else if (polandProvinces.length === 0 || !activeGameState.provinces.gdansk || activeGameState.provinces.gdansk.owner === 'TEUTONIC' && polandProvinces.length <= 1) {
        activeGameState.winner = 'TEUTONIC';
        activeGameState.phase = 'GAMEOVER';
        activeGameState.logs.push("TEUTONIC HEGEMONY: The rebellion is crushed, and the Grand Master cements undisputed dominion over Prussia.");
      } else {
        activeGameState.phase = 'STRATEGY';
      }

      activeGameState.pendingBattle = null;
      return res.json(activeGameState);
    }

    case 'END_TURN': {
      // Toggle faction
      if (activeGameState.activeFaction === 'POLAND') {
        activeGameState.activeFaction = 'TEUTONIC';
        activeGameState.logs.push(`Turn passed to ${activeGameState.factions.TEUTONIC.name}.`);
      } else {
        activeGameState.activeFaction = 'POLAND';
        activeGameState.turnCount += 1;
        // Turn progression from 1454 to 1466
        activeGameState.currentTurn = Math.min(1466, 1454 + Math.floor(activeGameState.turnCount / 2));

        // Income distribution per province owned
        let polandIncome = 0;
        let teutonicIncome = 0;
        Object.values(activeGameState.provinces).forEach(p => {
          if (p.owner === 'POLAND') polandIncome += p.income;
          if (p.owner === 'TEUTONIC') teutonicIncome += p.income;
        });

        activeGameState.factions.POLAND.treasury += polandIncome;
        activeGameState.factions.TEUTONIC.treasury += teutonicIncome;

        activeGameState.logs.push(`Year ${activeGameState.currentTurn}: Taxes collected (Poland +${polandIncome} florins, Teutonic +${teutonicIncome} florins).`);

        // Check if 1466 reached with no decisive victory -> calculate score
        if (activeGameState.currentTurn >= 1466 && activeGameState.turnCount >= 24) {
          const pScore = Object.values(activeGameState.provinces).filter(p => p.owner === 'POLAND').length;
          const tScore = Object.values(activeGameState.provinces).filter(p => p.owner === 'TEUTONIC').length;
          activeGameState.winner = pScore >= tScore ? 'POLAND' : 'TEUTONIC';
          activeGameState.phase = 'GAMEOVER';
          activeGameState.logs.push(`1466: The Thirteen Years' War concludes. Winner by provincial control: ${activeGameState.factions[activeGameState.winner].name}!`);
        }
      }

      return res.json(activeGameState);
    }

    default:
      return res.status(400).json({ error: `Unknown action: ${action}` });
  }
});

// Static hosting for 'public' folder
const publicDirectory = path.join(__dirname, 'public');
app.use(express.static(publicDirectory));

// Fallback index.html router for SPA behavior
app.get('*', (req, res) => {
  res.sendFile(path.join(publicDirectory, 'index.html'), (err) => {
    if (err) {
      res.status(200).send(`
        <!DOCTYPE html>
        <html>
          <head><title>13th Year War Server</title></head>
          <body style="font-family: sans-serif; background: #1a1a1a; color: #eee; text-align: center; padding: 50px;">
            <h1>Thirteen Years' War (1454–1466)</h1>
            <p>Node.js Server is healthy and running on port ${PORT}.</p>
            <p>API endpoints active: <code>/api/health</code>, <code>/api/game-state</code>, <code>/api/action</code>, <code>/api/reset</code>.</p>
          </body>
        </html>
      `);
    }
  });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`[Thirteen Years' War] Server listening on 0.0.0.0:${PORT}`);
});
