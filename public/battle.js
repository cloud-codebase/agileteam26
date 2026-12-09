/**
 * Real-time Arcade Tactical Battlefield & Castle Siege Mini-game
 * The 13 Years' War (1454–1466) — North & South Retro Style
 * Features:
 * - Real-time arcade tactical battlefield canvas (800x450 #canvas-battle)
 *   with Cavalry charges, Pike infantry blocks, and Bombard cannon batteries.
 * - Retro North & South aesthetic, retro sprites rendered on 2D canvas, directional movement,
 *   collision detection, health bars, smoke particles, artillery projectiles.
 * - Castle Siege Assault mini-game (800x450 #canvas-siege) when attacking fortified bastions
 *   (e.g., Malbork Castle / Gdańsk / Toruń).
 * - Full integration with window.AudioEngine and window.CampaignMap / window.GameState.
 */

(function () {
  'use strict';

  const ArcadeBattle = {
    battleCanvas: null,
    battleCtx: null,
    siegeCanvas: null,
    siegeCtx: null,

    // Active state
    isActive: false,
    mode: null, // 'PITCHED' or 'SIEGE'
    animFrame: null,
    onCompleteCallback: null,

    // Battle participants & metadata
    locationName: 'Pitched Battle',
    attackerInfo: null,
    defenderInfo: null,
    playerFaction: 'POLAND', // Left side is player by default or active attacker
    winner: null,
    battleTimer: 60, // seconds
    lastTickTime: 0,

    // Keys pressed
    keys: {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false,
      KeyW: false,
      KeyS: false,
      KeyA: false,
      KeyD: false,
      Space: false,
      Digit1: false,
      Digit2: false,
      Digit3: false
    },

    // Units on the tactical field
    // Factions: 'POLAND' (Left, red), 'TEUTONIC' (Right, dark slate)
    units: [],
    projectiles: [],
    particles: [],

    // Currently controlled regiment group
    selectedUnitType: 'cavalry', // 'cavalry', 'infantry', 'artillery'

    // Castle Siege state
    siegeState: {
      castleName: 'Malbork Castle',
      wallSegments: [],
      breached: false,
      batteryReady: true,
      reloadTime: 0,
      supplies: 100, // countdown timer/supplies
      garrisonStrength: 50,
      defenders: [],
      sappers: []
    },

    init: function () {
      this.battleCanvas = document.getElementById('canvas-battle');
      if (this.battleCanvas) {
        this.battleCtx = this.battleCanvas.getContext('2d');
      }

      this.siegeCanvas = document.getElementById('canvas-siege');
      if (this.siegeCanvas) {
        this.siegeCtx = this.siegeCanvas.getContext('2d');
      }

      this.bindControls();
      window.ArcadeBattle = this;
    },

    bindControls: function () {
      window.addEventListener('keydown', (e) => {
        if (!this.isActive) return;

        if (e.code in this.keys) {
          this.keys[e.code] = true;
        }

        // Selection hotkeys 1, 2, 3
        if (e.code === 'Digit1') this.selectedUnitType = 'cavalry';
        if (e.code === 'Digit2') this.selectedUnitType = 'infantry';
        if (e.code === 'Digit3') this.selectedUnitType = 'artillery';

        // Fire cannon / charge with Space
        if (e.code === 'Space') {
          e.preventDefault();
          this.triggerActiveAbility();
        }
      });

      window.addEventListener('keyup', (e) => {
        if (!this.isActive) return;
        if (e.code in this.keys) {
          this.keys[e.code] = false;
        }
      });
    },

    // ====================================================================
    // PITCHED BATTLE LAUNCHER & LIFECYCLE
    // ====================================================================
    startPitchedBattle: function (params) {
      this.isActive = true;
      this.mode = 'PITCHED';
      this.locationName = params.location || 'Pitched Battle';
      this.attackerInfo = params.attacker;
      this.defenderInfo = params.defender;
      this.onCompleteCallback = params.onComplete;
      this.winner = null;
      this.battleTimer = 50;
      this.lastTickTime = performance.now();
      this.projectiles = [];
      this.particles = [];
      this.selectedUnitType = 'cavalry';

      // Switch screens
      this.showScreen('screen-battle');

      const titleEl = document.getElementById('battle-title');
      if (titleEl) {
        titleEl.textContent = `⚔️ PITCHED BATTLE: ${this.locationName.toUpperCase()} (1454–1466)`;
      }

      const statusEl = document.getElementById('battle-status');
      if (statusEl) {
        statusEl.textContent = `Controls: [W/A/S/D or Arrows] Move Army | [1] Knights [2] Pike [3] Bombards | [SPACE] Fire / Charge`;
      }

      // Initialize regiments for both sides
      this.setupBattleUnits();

      if (window.AudioEngine) {
        window.AudioEngine.playSfx('charge');
      }

      this.loop();
    },

    setupBattleUnits: function () {
      this.units = [];

      const attackerFaction = this.attackerInfo ? this.attackerInfo.faction : 'POLAND';
      const defenderFaction = this.defenderInfo ? this.defenderInfo.faction : 'TEUTONIC';

      // Attacker regiments on left (x: 100 - 180)
      this.spawnRegiment(attackerFaction, 'cavalry', 140, 100, 1);
      this.spawnRegiment(attackerFaction, 'infantry', 120, 225, 1);
      this.spawnRegiment(attackerFaction, 'infantry', 120, 310, 1);
      this.spawnRegiment(attackerFaction, 'artillery', 80, 225, 1);

      // Defender regiments on right (x: 620 - 700)
      this.spawnRegiment(defenderFaction, 'cavalry', 660, 100, -1);
      this.spawnRegiment(defenderFaction, 'infantry', 680, 225, -1);
      this.spawnRegiment(defenderFaction, 'infantry', 680, 310, -1);
      this.spawnRegiment(defenderFaction, 'artillery', 720, 225, -1);
    },

    spawnRegiment: function (faction, type, x, y, facing) {
      const isPoland = faction === 'POLAND';
      let speed = 2.0;
      let hp = 100;
      let maxHp = 100;
      let count = 8;
      let size = 26;

      if (type === 'cavalry') {
        speed = 3.2;
        hp = 120;
        maxHp = 120;
        count = 6;
      } else if (type === 'infantry') {
        speed = 1.8;
        hp = 160;
        maxHp = 160;
        count = 10;
      } else if (type === 'artillery') {
        speed = 0.9;
        hp = 90;
        maxHp = 90;
        count = 2;
      }

      this.units.push({
        id: `${faction}_${type}_${Math.random()}`,
        faction: faction,
        type: type,
        x: x,
        y: y,
        vx: 0,
        vy: 0,
        facing: facing, // 1 is right, -1 is left
        speed: speed,
        hp: hp,
        maxHp: maxHp,
        count: count,
        size: size,
        reloadCooldown: 0,
        isCharging: false,
        chargeTimer: 0,
        isAI: faction !== (window.GameState ? window.GameState.activeFaction : 'POLAND')
      });
    },

    triggerActiveAbility: function () {
      const activeFaction = (window.GameState && window.GameState.activeFaction) || 'POLAND';
      const activeUnits = this.units.filter(u => u.faction === activeFaction && u.type === this.selectedUnitType && u.hp > 0);

      activeUnits.forEach(u => {
        if (u.type === 'artillery') {
          if (u.reloadCooldown <= 0) {
            u.reloadCooldown = 120; // 2 seconds reload
            this.fireCannonball(u);
          }
        } else if (u.type === 'cavalry') {
          if (!u.isCharging) {
            u.isCharging = true;
            u.chargeTimer = 45; // quick sprint burst
            if (window.AudioEngine) window.AudioEngine.playSfx('charge');
          }
        } else if (u.type === 'infantry') {
          // Pike brace / thrust
          this.createPikeThrust(u);
        }
      });
    },

    fireCannonball: function (unit) {
      if (window.AudioEngine) window.AudioEngine.playSfx('cannon');

      const targetX = unit.facing > 0 ? unit.x + 380 : unit.x - 380;
      const targetY = unit.y + (Math.random() * 80 - 40);

      this.projectiles.push({
        x: unit.x + unit.facing * 20,
        y: unit.y,
        vx: unit.facing * 8,
        vy: (targetY - unit.y) / 45,
        damage: 45,
        radius: 6,
        faction: unit.faction,
        life: 50
      });

      // Muzzle flash particles
      for (let i = 0; i < 12; i++) {
        this.particles.push({
          x: unit.x + unit.facing * 18,
          y: unit.y,
          vx: unit.facing * (Math.random() * 3 + 2),
          vy: Math.random() * 4 - 2,
          radius: Math.random() * 5 + 3,
          color: Math.random() > 0.5 ? '#f59e0b' : '#64748b',
          alpha: 1.0,
          decay: 0.04
        });
      }
    },

    createPikeThrust: function (unit) {
      if (window.AudioEngine) window.AudioEngine.playSfx('sword');
      // Thrust pushes unit slightly forward and hurts nearby enemies
      unit.x += unit.facing * 15;
      this.checkMeleeCollision(unit, 30);
    },

    // ====================================================================
    // BATTLE TICK & UPDATE
    // ====================================================================
    updateBattle: function (dt) {
      // 1. Timer countdown
      this.battleTimer -= dt;
      if (this.battleTimer <= 0) {
        this.resolveTimeout();
        return;
      }

      const activeFaction = (window.GameState && window.GameState.activeFaction) || 'POLAND';

      // 2. Handle Player Input for active units
      const playerUnits = this.units.filter(u => u.faction === activeFaction && u.hp > 0);
      const controlled = playerUnits.filter(u => u.type === this.selectedUnitType);

      let moveX = 0;
      let moveY = 0;
      if (this.keys.ArrowLeft || this.keys.KeyA) moveX -= 1;
      if (this.keys.ArrowRight || this.keys.KeyD) moveX += 1;
      if (this.keys.ArrowUp || this.keys.KeyW) moveY -= 1;
      if (this.keys.ArrowDown || this.keys.KeyS) moveY += 1;

      controlled.forEach(u => {
        let spd = u.speed;
        if (u.isCharging) spd *= 2.2;

        u.vx = moveX * spd;
        u.vy = moveY * spd;
        if (moveX !== 0) u.facing = Math.sign(moveX);
      });

      // 3. AI Behavior for opponent units
      this.units.forEach(u => {
        if (u.hp <= 0) return;

        // Charge decay
        if (u.isCharging) {
          u.chargeTimer--;
          if (u.chargeTimer <= 0) u.isCharging = false;
        }

        // Artillery reload cooldown
        if (u.reloadCooldown > 0) u.reloadCooldown--;

        if (u.faction !== activeFaction) {
          this.updateAIUnit(u);
        }

        // Apply velocities with canvas bounds
        u.x = Math.max(30, Math.min(770, u.x + u.vx));
        u.y = Math.max(40, Math.min(410, u.y + u.vy));

        // Drag/friction
        u.vx *= 0.85;
        u.vy *= 0.85;
      });

      // 4. Melee Collisions between opposing regiments
      for (let i = 0; i < this.units.length; i++) {
        for (let j = i + 1; j < this.units.length; j++) {
          const u1 = this.units[i];
          const u2 = this.units[j];
          if (u1.hp <= 0 || u2.hp <= 0) continue;
          if (u1.faction === u2.faction) continue;

          const dist = Math.hypot(u1.x - u2.x, u1.y - u2.y);
          if (dist < (u1.size + u2.size) / 2) {
            // Melee clash!
            const dmg1 = (u1.type === 'cavalry' && u1.isCharging ? 3.0 : 1.2);
            const dmg2 = (u2.type === 'cavalry' && u2.isCharging ? 3.0 : 1.2);

            u2.hp -= dmg1;
            u1.hp -= dmg2;

            if (Math.random() < 0.15 && window.AudioEngine) {
              window.AudioEngine.playSfx('sword');
            }

            // Spawn clash spark particles
            this.particles.push({
              x: (u1.x + u2.x) / 2,
              y: (u1.y + u2.y) / 2,
              vx: Math.random() * 4 - 2,
              vy: Math.random() * 4 - 2,
              radius: 3,
              color: '#fef08a',
              alpha: 1.0,
              decay: 0.1
            });
          }
        }
      }

      // 5. Update Projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.life--;

        // Check unit hits
        let hit = false;
        for (const u of this.units) {
          if (u.hp <= 0 || u.faction === p.faction) continue;
          if (Math.hypot(u.x - p.x, u.y - p.y) < u.size) {
            u.hp -= p.damage;
            hit = true;
            // Explosion particles
            for (let k = 0; k < 8; k++) {
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: Math.random() * 6 - 3,
                vy: Math.random() * 6 - 3,
                radius: Math.random() * 4 + 2,
                color: '#ef4444',
                alpha: 1.0,
                decay: 0.08
              });
            }
            break;
          }
        }

        if (hit || p.life <= 0 || p.x < 0 || p.x > 800) {
          this.projectiles.splice(i, 1);
        }
      }

      // 6. Update Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const part = this.particles[i];
        part.x += part.vx;
        part.y += part.vy;
        part.alpha -= part.decay;
        if (part.alpha <= 0) {
          this.particles.splice(i, 1);
        }
      }

      // 7. Check Victory / Defeat in Pitched Battle
      const polandAlive = this.units.some(u => u.faction === 'POLAND' && u.hp > 0);
      const teutonicAlive = this.units.some(u => u.faction === 'TEUTONIC' && u.hp > 0);

      if (!polandAlive || !teutonicAlive) {
        const victor = polandAlive ? 'POLAND' : 'TEUTONIC';
        this.endBattle(victor);
      }

      this.updateBattleHUD();
    },

    updateAIUnit: function (u) {
      // Find closest enemy regiment
      let closest = null;
      let minDist = 9999;
      this.units.forEach(enemy => {
        if (enemy.faction === u.faction || enemy.hp <= 0) return;
        const d = Math.hypot(enemy.x - u.x, enemy.y - u.y);
        if (d < minDist) {
          minDist = d;
          closest = enemy;
        }
      });

      if (!closest) return;

      const angle = Math.atan2(closest.y - u.y, closest.x - u.x);
      u.facing = closest.x > u.x ? 1 : -1;

      if (u.type === 'artillery') {
        // Keep distance and bombard
        if (minDist > 250) {
          u.vx += Math.cos(angle) * u.speed;
          u.vy += Math.sin(angle) * u.speed;
        }
        if (u.reloadCooldown <= 0 && Math.abs(closest.y - u.y) < 60) {
          u.reloadCooldown = 140;
          this.fireCannonball(u);
        }
      } else if (u.type === 'cavalry') {
        // Fast flanking charge
        u.vx += Math.cos(angle) * u.speed;
        u.vy += Math.sin(angle) * u.speed;
        if (minDist < 180 && !u.isCharging && Math.random() < 0.05) {
          u.isCharging = true;
          u.chargeTimer = 40;
        }
      } else {
        // Infantry steady advance
        u.vx += Math.cos(angle) * u.speed;
        u.vy += Math.sin(angle) * u.speed;
      }
    },

    checkMeleeCollision: function (attacker, range) {
      this.units.forEach(u => {
        if (u.faction === attacker.faction || u.hp <= 0) return;
        const dist = Math.hypot(u.x - attacker.x, u.y - attacker.y);
        if (dist <= range) {
          u.hp -= 25;
        }
      });
    },

    resolveTimeout: function () {
      const polandHP = this.units.filter(u => u.faction === 'POLAND').reduce((acc, u) => acc + Math.max(0, u.hp), 0);
      const teutonHP = this.units.filter(u => u.faction === 'TEUTONIC').reduce((acc, u) => acc + Math.max(0, u.hp), 0);
      this.endBattle(polandHP >= teutonHP ? 'POLAND' : 'TEUTONIC');
    },

    endBattle: function (victor) {
      this.isActive = false;
      this.winner = victor;

      if (window.AudioEngine) {
        window.AudioEngine.playSfx('fanfare');
      }

      // Display post-battle banner
      if (this.battleCtx) {
        this.renderPitchedBattle();
        const ctx = this.battleCtx;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
        ctx.fillRect(150, 140, 500, 160);
        ctx.strokeStyle = '#c29b38';
        ctx.lineWidth = 3;
        ctx.strokeRect(150, 140, 500, 160);

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 24px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${victor === 'POLAND' ? 'CROWN OF POLAND' : 'TEUTONIC ORDER'} VICTORIOUS!`, 400, 195);

        ctx.font = '16px monospace';
        ctx.fillStyle = '#fff';
        ctx.fillText('Returning to Strategic Map...', 400, 240);
      }

      setTimeout(() => {
        this.showScreen('screen-campaign');
        if (typeof this.onCompleteCallback === 'function') {
          this.onCompleteCallback(victor);
        }
      }, 2000);
    },

    updateBattleHUD: function () {
      const hud = document.getElementById('battle-hud-info');
      if (!hud) return;

      const activeFaction = (window.GameState && window.GameState.activeFaction) || 'POLAND';
      const pCavalry = this.units.find(u => u.faction === 'POLAND' && u.type === 'cavalry');
      const pInfantry = this.units.find(u => u.faction === 'POLAND' && u.type === 'infantry');
      const pArtillery = this.units.find(u => u.faction === 'POLAND' && u.type === 'artillery');

      const tCavalry = this.units.find(u => u.faction === 'TEUTONIC' && u.type === 'cavalry');
      const tInfantry = this.units.find(u => u.faction === 'TEUTONIC' && u.type === 'infantry');
      const tArtillery = this.units.find(u => u.faction === 'TEUTONIC' && u.type === 'artillery');

      hud.innerHTML = `
        <div style="display:flex; justify-content:space-between; width:100%; font-size:12px; font-weight:bold;">
          <div style="color:#ef4444;">
            🦅 CROWN UNITS [Selected: ${this.selectedUnitType.toUpperCase()}]<br>
            🐎 Knights: ${pCavalry ? Math.max(0, Math.round(pCavalry.hp)) : 0} |
            🛡️ Pikes: ${pInfantry ? Math.max(0, Math.round(pInfantry.hp)) : 0} |
            💣 Cannon: ${pArtillery ? Math.max(0, Math.round(pArtillery.hp)) : 0}
          </div>
          <div style="color:#f59e0b; font-size:15px; align-self:center;">
            ⏳ TIME REMAINING: ${Math.max(0, Math.round(this.battleTimer))}s
          </div>
          <div style="color:#cbd5e1; text-align:right;">
            ✠ TEUTONIC HOST<br>
            🐎 Knights: ${tCavalry ? Math.max(0, Math.round(tCavalry.hp)) : 0} |
            🛡️ Pikes: ${tInfantry ? Math.max(0, Math.round(tInfantry.hp)) : 0} |
            💣 Cannon: ${tArtillery ? Math.max(0, Math.round(tArtillery.hp)) : 0}
          </div>
        </div>
      `;
    },

    // ====================================================================
    // CASTLE SIEGE ASSAULT MINI-GAME
    // ====================================================================
    startSiege: function (params) {
      this.isActive = true;
      this.mode = 'SIEGE';
      this.locationName = (params.castle && params.castle.name) || 'Fortress Siege';
      this.attackerInfo = params.army;
      this.onCompleteCallback = params.onComplete;
      this.winner = null;
      this.particles = [];
      this.projectiles = [];

      this.showScreen('screen-siege');

      const titleEl = document.getElementById('siege-title');
      if (titleEl) {
        titleEl.textContent = `🏰 SIEGE OF ${this.locationName.toUpperCase()} (1454–1466)`;
      }

      const statusEl = document.getElementById('siege-status');
      if (statusEl) {
        statusEl.textContent = `Breach the stone curtain walls! Press [SPACE] to fire siege bombards, [A/D] aim cannon.`;
      }

      // Setup castle curtain wall sections & artillery
      this.setupSiegeField();

      if (window.AudioEngine) {
        window.AudioEngine.playSfx('march');
      }

      this.loop();
    },

    setupSiegeField: function () {
      this.siegeState = {
        castleName: this.locationName,
        cannonAngle: 0,
        cannonX: 180,
        cannonY: 225,
        reloadTime: 0,
        supplies: 100, // drops with time
        breached: false,
        walls: [
          { id: 1, x: 560, y: 80, w: 40, h: 80, hp: 100, maxHp: 100, breached: false },
          { id: 2, x: 560, y: 180, w: 40, h: 90, hp: 120, maxHp: 120, breached: false, gate: true },
          { id: 3, x: 560, y: 290, w: 40, h: 80, hp: 100, maxHp: 100, breached: false }
        ],
        garrisonArchers: [
          { x: 620, y: 110, reload: 60 },
          { x: 620, y: 225, reload: 40 },
          { x: 620, y: 320, reload: 80 }
        ],
        sappers: [
          { x: 220, y: 190, targetX: 560, targetY: 225, hp: 100, speed: 0.8 }
        ]
      };
    },

    updateSiege: function (dt) {
      const s = this.siegeState;

      // Supplies countdown
      s.supplies -= dt * 2.2;
      if (s.supplies <= 0) {
        this.endSiege(false);
        return;
      }

      // Aim cannon with keys
      if (this.keys.ArrowUp || this.keys.KeyW) s.cannonY = Math.max(100, s.cannonY - 2.5);
      if (this.keys.ArrowDown || this.keys.KeyS) s.cannonY = Math.min(350, s.cannonY + 2.5);

      if (s.reloadTime > 0) s.reloadTime--;

      // Space fires bombard
      if (this.keys.Space && s.reloadTime <= 0) {
        s.reloadTime = 60; // 1 second
        this.fireSiegeBombard();
      }

      // Archers shoot at sappers
      s.garrisonArchers.forEach(arch => {
        arch.reload--;
        if (arch.reload <= 0) {
          arch.reload = 90 + Math.random() * 40;
          this.fireArcherArrow(arch);
        }
      });

      // Update Sappers advancing towards gates
      s.sappers.forEach(sap => {
        if (sap.hp > 0 && sap.x < sap.targetX - 20) {
          sap.x += sap.speed;
        } else if (sap.hp > 0) {
          // Sappers at gate: plant keg / breach
          const gate = s.walls.find(w => w.gate);
          if (gate && !gate.breached) {
            gate.hp -= 0.5;
            if (gate.hp <= 0) {
              gate.breached = true;
              s.breached = true;
              if (window.AudioEngine) window.AudioEngine.playSfx('breach');
              this.endSiege(true);
            }
          }
        }
      });

      // Update siege projectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const p = this.projectiles[i];
        p.x += p.vx;
        p.y += p.vy;

        // Check wall collision
        let hit = false;
        s.walls.forEach(w => {
          if (!w.breached && p.x >= w.x && p.x <= w.x + w.w && p.y >= w.y && p.y <= w.y + w.h) {
            w.hp -= p.damage;
            hit = true;
            if (window.AudioEngine) window.AudioEngine.playSfx('breach');

            // Debris particles
            for (let k = 0; k < 12; k++) {
              this.particles.push({
                x: p.x,
                y: p.y,
                vx: Math.random() * 6 - 3,
                vy: Math.random() * 6 - 3,
                radius: Math.random() * 4 + 2,
                color: '#78716c',
                alpha: 1.0,
                decay: 0.05
              });
            }

            if (w.hp <= 0) {
              w.breached = true;
              s.breached = true;
              this.endSiege(true);
            }
          }
        });

        // Check arrow hitting sappers
        if (p.isArrow) {
          s.sappers.forEach(sap => {
            if (sap.hp > 0 && Math.hypot(sap.x - p.x, sap.y - p.y) < 18) {
              sap.hp -= p.damage;
              hit = true;
            }
          });
        }

        if (hit || p.x > 800 || p.x < 0) {
          this.projectiles.splice(i, 1);
        }
      }

      // Update particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const part = this.particles[i];
        part.x += part.vx;
        part.y += part.vy;
        part.alpha -= part.decay;
        if (part.alpha <= 0) {
          this.particles.splice(i, 1);
        }
      }
    },

    fireSiegeBombard: function () {
      if (window.AudioEngine) window.AudioEngine.playSfx('cannon');
      const s = this.siegeState;

      this.projectiles.push({
        x: s.cannonX + 25,
        y: s.cannonY,
        vx: 8.5,
        vy: (Math.random() - 0.5) * 0.8,
        damage: 35,
        isArrow: false
      });

      // Muzzle fire
      for (let i = 0; i < 10; i++) {
        this.particles.push({
          x: s.cannonX + 25,
          y: s.cannonY,
          vx: Math.random() * 3 + 1,
          vy: Math.random() * 4 - 2,
          radius: Math.random() * 5 + 3,
          color: '#f59e0b',
          alpha: 1.0,
          decay: 0.06
        });
      }
    },

    fireArcherArrow: function (arch) {
      if (window.AudioEngine) window.AudioEngine.playSfx('arrow');
      this.projectiles.push({
        x: arch.x,
        y: arch.y,
        vx: -6.0,
        vy: (Math.random() - 0.5) * 1.5,
        damage: 20,
        isArrow: true
      });
    },

    endSiege: function (success) {
      this.isActive = false;

      if (window.AudioEngine) {
        window.AudioEngine.playSfx(success ? 'fanfare' : 'cannon');
      }

      if (this.siegeCtx) {
        this.renderSiege();
        const ctx = this.siegeCtx;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
        ctx.fillRect(150, 140, 500, 160);
        ctx.strokeStyle = '#c29b38';
        ctx.lineWidth = 3;
        ctx.strokeRect(150, 140, 500, 160);

        ctx.fillStyle = success ? '#22c55e' : '#ef4444';
        ctx.font = 'bold 24px Cinzel, serif';
        ctx.textAlign = 'center';
        ctx.fillText(success ? 'CITADEL BREACHED & CAPTURED!' : 'SIEGE REPELLED BY GARRISON!', 400, 195);

        ctx.font = '16px monospace';
        ctx.fillStyle = '#fff';
        ctx.fillText('Returning to Strategic Map...', 400, 240);
      }

      setTimeout(() => {
        this.showScreen('screen-campaign');
        if (typeof this.onCompleteCallback === 'function') {
          this.onCompleteCallback(success);
        }
      }, 2000);
    },

    // ====================================================================
    // MAIN ANIMATION LOOP & RENDER DISPATCH
    // ====================================================================
    loop: function () {
      if (!this.isActive) return;

      const now = performance.now();
      const dt = Math.min(0.1, (now - this.lastTickTime) / 1000);
      this.lastTickTime = now;

      if (this.mode === 'PITCHED') {
        this.updateBattle(dt);
        this.renderPitchedBattle();
      } else if (this.mode === 'SIEGE') {
        this.updateSiege(dt);
        this.renderSiege();
      }

      this.animFrame = requestAnimationFrame(() => this.loop());
    },

    // ====================================================================
    // CANVAS RENDERING (Retro North & South 16-Bit Pixel Aesthetic)
    // ====================================================================
    renderPitchedBattle: function () {
      if (!this.battleCtx || !this.battleCanvas) return;
      const ctx = this.battleCtx;
      const w = this.battleCanvas.width;
      const h = this.battleCanvas.height;

      // 1. Tactical Grassfield Background with dirt road and river accents
      ctx.fillStyle = '#4d7c0f'; // rich medieval grass
      ctx.fillRect(0, 0, w, h);

      // Grass texture lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 18) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      // Middle dividing road
      ctx.fillStyle = 'rgba(180, 140, 90, 0.4)';
      ctx.fillRect(380, 0, 40, h);

      // 2. Units (Retro Sprite representations)
      this.units.forEach(u => {
        if (u.hp <= 0) {
          // Fallen banner marker
          ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
          ctx.beginPath();
          ctx.ellipse(u.x, u.y, 14, 6, 0, 0, Math.PI * 2);
          ctx.fill();
          return;
        }

        ctx.save();
        ctx.translate(u.x, u.y);

        // Highlight active controlled type
        const activeFaction = (window.GameState && window.GameState.activeFaction) || 'POLAND';
        if (u.faction === activeFaction && u.type === this.selectedUnitType) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.arc(0, 0, u.size + 4, 0, Math.PI * 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        // Unit shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, u.size * 0.4, u.size * 0.7, 5, 0, 0, Math.PI * 2);
        ctx.fill();

        const isPoland = u.faction === 'POLAND';
        const primaryColor = isPoland ? '#b91c1c' : '#1e293b';
        const accentColor = isPoland ? '#fca5a5' : '#cbd5e1';

        // Draw regiment body depending on type
        if (u.type === 'cavalry') {
          // Horse + Knight with lance
          ctx.fillStyle = '#78350f'; // Horse flank
          ctx.fillRect(-12 * u.facing, -6, 24, 12);
          // Knight armor
          ctx.fillStyle = primaryColor;
          ctx.fillRect(-4, -16, 12, 12);
          // Lance
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.moveTo(0, -10);
          ctx.lineTo(24 * u.facing, -10);
          ctx.stroke();
          // Emblem
          ctx.fillStyle = '#fff';
          ctx.font = '10px monospace';
          ctx.fillText(isPoland ? '🦅' : '✠', -4, -6);
        } else if (u.type === 'infantry') {
          // Pike square block
          ctx.fillStyle = primaryColor;
          ctx.fillRect(-10, -10, 20, 20);
          ctx.strokeStyle = accentColor;
          ctx.lineWidth = 1.5;
          ctx.strokeRect(-10, -10, 20, 20);
          // Pikes jutting forward
          ctx.strokeStyle = '#94a3b8';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(4 * u.facing, -5);
          ctx.lineTo(18 * u.facing, -5);
          ctx.moveTo(4 * u.facing, 5);
          ctx.lineTo(18 * u.facing, 5);
          ctx.stroke();
          // Shield crest
          ctx.fillStyle = '#fff';
          ctx.font = '11px monospace';
          ctx.fillText(isPoland ? '🦅' : '✠', -4, 4);
        } else if (u.type === 'artillery') {
          // Wooden carriage & bronze barrel
          ctx.fillStyle = '#451a03';
          ctx.fillRect(-12, -4, 24, 12);
          ctx.fillStyle = '#d97706'; // Bronze barrel
          ctx.fillRect(0, -6, 18 * u.facing, 6);
          // Wheel
          ctx.strokeStyle = '#1c1917';
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(-4, 4, 6, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Health bar
        const hpPercent = Math.max(0, u.hp / u.maxHp);
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(-14, -u.size - 6, 28, 5);
        ctx.fillStyle = hpPercent > 0.5 ? '#22c55e' : (hpPercent > 0.25 ? '#eab308' : '#ef4444');
        ctx.fillRect(-13, -u.size - 5, 26 * hpPercent, 3);

        ctx.restore();
      });

      // 3. Projectiles (Cannonballs)
      this.projectiles.forEach(p => {
        ctx.fillStyle = '#1c1917';
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius || 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ea580c';
        ctx.beginPath();
        ctx.arc(p.x - 1, p.y - 1, 1.5, 0, Math.PI * 2);
        ctx.fill();
      });

      // 4. Smoke & Sparks Particles
      this.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;
    },

    renderSiege: function () {
      if (!this.siegeCtx || !this.siegeCanvas) return;
      const ctx = this.siegeCtx;
      const w = this.siegeCanvas.width;
      const h = this.siegeCanvas.height;
      const s = this.siegeState;

      // 1. Muddy Siege Field & Moat Background
      ctx.fillStyle = '#3f3a2b';
      ctx.fillRect(0, 0, w, h);

      // Water moat in front of walls
      ctx.fillStyle = '#334155';
      ctx.fillRect(520, 0, 30, h);

      // 2. Castle Walls & Towers
      s.walls.forEach(wall => {
        if (wall.breached) {
          // Crumbled masonry breach
          ctx.fillStyle = '#292524';
          ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
          ctx.fillStyle = '#78716c';
          ctx.font = '12px serif';
          ctx.fillText('💥 BREACH', wall.x - 10, wall.y + wall.h / 2);
        } else {
          // Solid stone brick wall
          ctx.fillStyle = '#57534e';
          ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
          ctx.strokeStyle = '#292524';
          ctx.lineWidth = 2;
          ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);

          // Portcullis on gate
          if (wall.gate) {
            ctx.fillStyle = '#78350f';
            ctx.fillRect(wall.x + 8, wall.y + 20, 24, 50);
            ctx.strokeStyle = '#1c1917';
            ctx.strokeRect(wall.x + 8, wall.y + 20, 24, 50);
          }

          // Wall health bar
          const pct = Math.max(0, wall.hp / wall.maxHp);
          ctx.fillStyle = '#1c1917';
          ctx.fillRect(wall.x - 2, wall.y - 12, wall.w + 4, 6);
          ctx.fillStyle = pct > 0.5 ? '#22c55e' : (pct > 0.25 ? '#f59e0b' : '#ef4444');
          ctx.fillRect(wall.x - 1, wall.y - 11, (wall.w + 2) * pct, 4);
        }
      });

      // Castle keep behind walls
      ctx.fillStyle = '#44403c';
      ctx.fillRect(600, 40, 180, 360);
      ctx.fillStyle = '#1c1917';
      ctx.fillRect(640, 70, 30, 60); // arrow slits
      ctx.fillRect(640, 200, 30, 60);
      ctx.fillRect(640, 320, 30, 60);

      // Teutonic banner atop Malbork
      ctx.fillStyle = '#fff';
      ctx.fillRect(720, 40, 24, 18);
      ctx.fillStyle = '#0f172a';
      ctx.font = '14px monospace';
      ctx.fillText('✠', 724, 54);

      // 3. Attacker Heavy Siege Bombard
      ctx.fillStyle = '#451a03';
      ctx.fillRect(s.cannonX - 20, s.cannonY - 12, 40, 24);
      ctx.fillStyle = '#d97706';
      ctx.fillRect(s.cannonX, s.cannonY - 6, 32, 12);
      ctx.fillStyle = '#22c55e';
      ctx.font = '12px Cinzel, serif';
      ctx.fillText('💣 GREAT BOMBARD', s.cannonX - 45, s.cannonY - 20);

      // 4. Advancing Sappers
      s.sappers.forEach(sap => {
        if (sap.hp > 0) {
          ctx.fillStyle = '#b91c1c';
          ctx.beginPath();
          ctx.arc(sap.x, sap.y, 8, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.font = '10px monospace';
          ctx.fillText('🧨 Sapper', sap.x - 18, sap.y - 12);
        }
      });

      // 5. Projectiles
      this.projectiles.forEach(p => {
        if (p.isArrow) {
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x + 8, p.y);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#1c1917';
          ctx.beginPath();
          ctx.arc(p.x, p.y, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      });

      // 6. Particles
      this.particles.forEach(p => {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1.0;

      // 7. Supplies Gauge HUD
      ctx.fillStyle = 'rgba(0, 0, 0, 0.6)';
      ctx.fillRect(20, 20, 260, 40);
      ctx.strokeStyle = '#c29b38';
      ctx.strokeRect(20, 20, 260, 40);

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(`SIEGE SUPPLIES: ${Math.max(0, Math.round(s.supplies))}%`, 30, 36);

      ctx.fillStyle = '#1c1917';
      ctx.fillRect(30, 42, 230, 10);
      ctx.fillStyle = s.supplies > 30 ? '#22c55e' : '#ef4444';
      ctx.fillRect(31, 43, 228 * (s.supplies / 100), 8);
    },

    showScreen: function (screenId) {
      document.querySelectorAll('.screen-view').forEach(el => el.classList.add('hidden'));
      const target = document.getElementById(screenId);
      if (target) {
        target.classList.remove('hidden');
      }
    }
  };

  // Safe DOMContentLoaded initialization
  window.addEventListener('DOMContentLoaded', () => {
    ArcadeBattle.init();
  });

})();
