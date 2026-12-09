/**
 * Campaign Strategic Map Engine (North & South Retro Style)
 * 13 Years' War (1454–1466): Crown of Poland vs Teutonic Order
 * Adheres strictly to DESIGN.md GameState contract & Cloud Run subpath rules.
 */

(function () {
  'use strict';

  // Exposed on window for integration with Wave 2 (Aramis: game.js, battle.js)
  const CampaignMap = {
    canvas: null,
    ctx: null,
    selectedNodeId: null,
    selectedArmyId: null,
    hoveredNodeId: null,
    animFrame: null,

    // Initial / Default State matching DESIGN.md Section 3.B
    state: {
      mode: 'HOTSEAT',
      currentTurn: 1454,
      seasonIndex: 0,
      seasons: ['SPRING', 'SUMMER', 'AUTUMN', 'WINTER'],
      activeFaction: 'POLAND', // 'POLAND' or 'TEUTONIC'
      winner: null,
      provinces: {
        gdansk: {
          id: 'gdansk',
          name: 'Gdańsk',
          owner: 'POLAND',
          income: 20,
          garrison: 3,
          x: 260,
          y: 135,
          castle: true,
          connections: ['elblag', 'chojnice', 'chelmno']
        },
        elblag: {
          id: 'elblag',
          name: 'Elbląg',
          owner: 'POLAND',
          income: 15,
          garrison: 2,
          x: 390,
          y: 150,
          castle: false,
          connections: ['gdansk', 'malbork', 'krolewiec']
        },
        malbork: {
          id: 'malbork',
          name: 'Malbork (Marienburg)',
          owner: 'TEUTONIC',
          income: 25,
          garrison: 4,
          x: 375,
          y: 220,
          castle: true,
          connections: ['elblag', 'chelmno', 'warmia']
        },
        krolewiec: {
          id: 'krolewiec',
          name: 'Królewiec (Königsberg)',
          owner: 'TEUTONIC',
          income: 20,
          garrison: 3,
          x: 540,
          y: 130,
          castle: true,
          connections: ['elblag', 'warmia']
        },
        chojnice: {
          id: 'chojnice',
          name: 'Chojnice',
          owner: 'TEUTONIC',
          income: 10,
          garrison: 2,
          x: 180,
          y: 260,
          castle: false,
          connections: ['gdansk', 'torun', 'chelmno']
        },
        chelmno: {
          id: 'chelmno',
          name: 'Ziemia Chełmińska',
          owner: 'POLAND',
          income: 10,
          garrison: 2,
          x: 330,
          y: 310,
          castle: false,
          connections: ['gdansk', 'chojnice', 'malbork', 'torun', 'warmia']
        },
        warmia: {
          id: 'warmia',
          name: 'Warmia (Olsztyn)',
          owner: 'TEUTONIC',
          income: 10,
          garrison: 2,
          x: 470,
          y: 260,
          castle: false,
          connections: ['krolewiec', 'malbork', 'chelmno', 'torun']
        },
        torun: {
          id: 'torun',
          name: 'Toruń',
          owner: 'POLAND',
          income: 15,
          garrison: 2,
          x: 310,
          y: 390,
          castle: true,
          connections: ['chojnice', 'chelmno', 'warmia']
        }
      },
      factions: {
        POLAND: {
          name: 'Crown of Poland & Prussian Union',
          crest: '🦅',
          color: '#b91c1c',
          lightColor: '#ef4444',
          treasury: 40,
          armies: [
            { id: 'pl_1', name: 'Royal Host', faction: 'POLAND', provinceId: 'torun', strength: 6, hasMoved: false },
            { id: 'pl_2', name: 'Gdańsk Burghers', faction: 'POLAND', provinceId: 'gdansk', strength: 5, hasMoved: false }
          ]
        },
        TEUTONIC: {
          name: 'Teutonic Order',
          crest: '✠',
          color: '#0f172a',
          lightColor: '#94a3b8',
          treasury: 40,
          armies: [
            { id: 'teut_1', name: 'Grand Master Cohort', faction: 'TEUTONIC', provinceId: 'malbork', strength: 6, hasMoved: false },
            { id: 'teut_2', name: 'Mercenary Banner', faction: 'TEUTONIC', provinceId: 'chojnice', strength: 4, hasMoved: false }
          ]
        }
      }
    },

    // Initializer
    init: function () {
      this.canvas = document.getElementById('canvas-map');
      if (!this.canvas) return;
      this.ctx = this.canvas.getContext('2d');

      // Bind canvas mouse events
      this.canvas.addEventListener('click', this.handleCanvasClick.bind(this));
      this.canvas.addEventListener('mousemove', this.handleCanvasMouseMove.bind(this));
      this.canvas.addEventListener('mouseleave', this.handleCanvasMouseLeave.bind(this));

      // Hook action buttons
      this.bindButtons();

      // Store in window for cross-module access
      window.CampaignMap = this;
      window.GameState = this.state;

      this.updateHUD();
      this.render();
    },

    bindButtons: function () {
      const btnEndTurn = document.getElementById('btn-end-turn');
      const btnRecruit = document.getElementById('btn-recruit');
      const btnFortify = document.getElementById('btn-fortify');
      const btnHotseat = document.getElementById('btn-mode-hotseat');
      const btnAI = document.getElementById('btn-mode-ai');
      const btnSound = document.getElementById('btn-sound-toggle');
      const btnRules = document.getElementById('btn-rules-toggle');
      const btnCloseCodex = document.getElementById('btn-close-codex');
      const btnCodexDismiss = document.getElementById('btn-codex-dismiss');
      const modalCodex = document.getElementById('modal-codex');
      const btnRestart = document.getElementById('btn-restart');

      const closeCodexHelper = () => {
        if (modalCodex) {
          modalCodex.classList.add('hidden');
          modalCodex.setAttribute('aria-hidden', 'true');
        }
        if (window.AudioEngine && typeof window.AudioEngine.resume === 'function') {
          window.AudioEngine.resume();
        }
      };

      if (btnEndTurn) {
        btnEndTurn.addEventListener('click', () => this.endTurn());
      }

      if (btnRecruit) {
        btnRecruit.addEventListener('click', () => this.recruitMercenaries());
      }

      if (btnFortify) {
        btnFortify.addEventListener('click', () => this.fortifyProvince());
      }

      if (btnHotseat) {
        btnHotseat.addEventListener('click', () => {
          this.state.mode = 'HOTSEAT';
          this.showScreen('screen-campaign');
          this.logChronicle('⚔️ Hotseat campaign initiated between Crown of Poland and Teutonic Knights.');
        });
      }

      if (btnAI) {
        btnAI.addEventListener('click', () => {
          this.state.mode = 'AI';
          this.showScreen('screen-campaign');
          this.logChronicle('🛡️ Campaign begun: Player commands Poland against Teutonic AI.');
        });
      }

      if (btnSound) {
        btnSound.addEventListener('click', () => {
          if (window.AudioEngine && typeof window.AudioEngine.toggleMute === 'function') {
            const muted = window.AudioEngine.toggleMute();
            btnSound.textContent = muted ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
          } else {
            const cur = btnSound.textContent.includes('ON');
            btnSound.textContent = cur ? '🔇 SOUND: OFF' : '🔊 SOUND: ON';
          }
        });
      }

      if (btnRules && modalCodex) {
        btnRules.addEventListener('click', () => {
          modalCodex.classList.remove('hidden');
          modalCodex.setAttribute('aria-hidden', 'false');
          if (window.AudioEngine && typeof window.AudioEngine.resume === 'function') {
            window.AudioEngine.resume();
          }
        });
      }
      if (btnCloseCodex) {
        btnCloseCodex.addEventListener('click', closeCodexHelper);
      }
      if (btnCodexDismiss) {
        btnCodexDismiss.addEventListener('click', () => {
          closeCodexHelper();
          this.playSound('march');
        });
      }
      if (btnRestart) {
        btnRestart.addEventListener('click', () => {
          window.location.reload();
        });
      }
    },

    showScreen: function (screenId) {
      document.querySelectorAll('.screen-view').forEach(el => el.classList.add('hidden'));
      const target = document.getElementById(screenId);
      if (target) {
        target.classList.remove('hidden');
        if (screenId === 'screen-campaign') {
          this.render();
        }
      }
    },

    logChronicle: function (msg) {
      const ticker = document.getElementById('log-ticker');
      if (!ticker) return;
      const entry = document.createElement('div');
      entry.className = 'log-entry';
      entry.textContent = msg;
      ticker.prepend(entry);
    },

    // Mouse coordinates helper with DPI / scale safety
    getCanvasCoords: function (e) {
      const rect = this.canvas.getBoundingClientRect();
      const scaleX = this.canvas.width / rect.width;
      const scaleY = this.canvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY
      };
    },

    getNodeAt: function (x, y) {
      for (const provId in this.state.provinces) {
        const prov = this.state.provinces[provId];
        const dist = Math.hypot(prov.x - x, prov.y - y);
        if (dist <= 30) {
          return prov;
        }
      }
      return null;
    },

    getArmyAt: function (x, y) {
      const activeF = this.state.factions[this.state.activeFaction];
      for (const army of activeF.armies) {
        const prov = this.state.provinces[army.provinceId];
        if (!prov) continue;
        const dist = Math.hypot(prov.x - x, prov.y - y);
        if (dist <= 26) {
          return army;
        }
      }
      return null;
    },

    handleCanvasMouseMove: function (e) {
      const { x, y } = this.getCanvasCoords(e);
      const hovered = this.getNodeAt(x, y);
      const tooltip = document.getElementById('map-tooltip');

      if (hovered) {
        this.hoveredNodeId = hovered.id;
        this.canvas.style.cursor = 'pointer';
        if (tooltip) {
          tooltip.classList.remove('hidden');
          tooltip.style.left = `${e.clientX - this.canvas.getBoundingClientRect().left + 16}px`;
          tooltip.style.top = `${e.clientY - this.canvas.getBoundingClientRect().top + 16}px`;
          tooltip.innerHTML = `
            <strong>${hovered.name}</strong> (${hovered.castle ? 'Fortified Castle 🏰' : 'Open City 🏘️'})<br>
            Fief Owner: <span style="color:${hovered.owner === 'POLAND' ? '#ef4444' : '#cbd5e1'}">
              ${hovered.owner === 'POLAND' ? 'Crown / Confederation' : 'Teutonic Order'}
            </span><br>
            Seasonal Tax: +${hovered.income} gold | Garrison: ${hovered.garrison} cohorts
          `;
        }
      } else {
        this.hoveredNodeId = null;
        this.canvas.style.cursor = 'crosshair';
        if (tooltip) tooltip.classList.add('hidden');
      }
      this.render();
    },

    handleCanvasMouseLeave: function () {
      this.hoveredNodeId = null;
      const tooltip = document.getElementById('map-tooltip');
      if (tooltip) tooltip.classList.add('hidden');
      this.render();
    },

    handleCanvasClick: function (e) {
      const { x, y } = this.getCanvasCoords(e);
      const clickedArmy = this.getArmyAt(x, y);
      const clickedNode = this.getNodeAt(x, y);

      const actionHint = document.getElementById('action-hint');

      // 1. If an active faction army was clicked
      if (clickedArmy && !clickedArmy.hasMoved) {
        this.selectedArmyId = clickedArmy.id;
        this.selectedNodeId = clickedArmy.provinceId;
        this.playSound('march');
        if (actionHint) {
          actionHint.textContent = `Army selected: "${clickedArmy.name}". Click adjacent connected road to march.`;
        }
        this.updateSelectionPanel();
        this.render();
        return;
      }

      // 2. If an army was already selected and user clicks a target node to march
      if (this.selectedArmyId && clickedNode) {
        const army = this.findArmyById(this.selectedArmyId);
        if (army) {
          const currentProv = this.state.provinces[army.provinceId];
          const isAdjacent = currentProv.connections.includes(clickedNode.id);

          if (isAdjacent) {
            this.executeMoveOrder(army, clickedNode);
            return;
          } else if (clickedNode.id === army.provinceId) {
            // Deselect army
            this.selectedArmyId = null;
            if (actionHint) actionHint.textContent = 'Army deselected.';
            this.render();
            return;
          } else {
            if (actionHint) actionHint.textContent = `Cannot march: ${clickedNode.name} is not directly connected by road!`;
            this.render();
            return;
          }
        }
      }

      // 3. Simple node inspection click
      if (clickedNode) {
        this.selectedNodeId = clickedNode.id;
        this.selectedArmyId = null;
        this.updateSelectionPanel();
        if (actionHint) {
          actionHint.textContent = `Inspecting ${clickedNode.name}. Owner: ${clickedNode.owner}`;
        }
        this.render();
      } else {
        this.selectedNodeId = null;
        this.selectedArmyId = null;
        this.updateSelectionPanel();
        this.render();
      }
    },

    findArmyById: function (id) {
      for (const fKey of ['POLAND', 'TEUTONIC']) {
        const found = this.state.factions[fKey].armies.find(a => a.id === id);
        if (found) return found;
      }
      return null;
    },

    executeMoveOrder: function (army, destNode) {
      const originProv = this.state.provinces[army.provinceId];
      army.provinceId = destNode.id;
      army.hasMoved = true;
      this.selectedArmyId = null;
      this.selectedNodeId = destNode.id;

      this.playSound('march');
      this.logChronicle(`🚩 ${army.name} marched from ${originProv.name} to ${destNode.id === 'malbork' ? 'the formidable walls of Malbork' : destNode.name}.`);

      // Check for opposing armies in destination
      const opposingFaction = army.faction === 'POLAND' ? 'TEUTONIC' : 'POLAND';
      const enemyArmy = this.state.factions[opposingFaction].armies.find(a => a.provinceId === destNode.id);

      if (enemyArmy) {
        this.triggerBattle(army, enemyArmy, destNode);
      } else if (destNode.owner !== army.faction) {
        // Province capture or siege
        if (destNode.castle) {
          this.triggerSiege(army, destNode);
        } else {
          this.captureProvince(destNode, army.faction);
        }
      }

      this.updateHUD();
      this.updateSelectionPanel();
      this.render();
    },

    captureProvince: function (prov, newOwner) {
      const prevOwner = prov.owner;
      prov.owner = newOwner;
      this.playSound('capture');
      this.logChronicle(`🏰 ${prov.name} has fallen to the ${newOwner === 'POLAND' ? 'Crown of Poland' : 'Teutonic Order'}!`);
      this.checkVictoryCondition();
    },

    triggerBattle: function (attackerArmy, defenderArmy, location) {
      this.playSound('charge');
      this.logChronicle(`⚔️ CLASH AT ${location.name.toUpperCase()}! ${attackerArmy.name} engages ${defenderArmy.name}!`);

      // If Wave 2 Arcade Battle Engine (battle.js) exists, invoke it!
      if (window.ArcadeBattle && typeof window.ArcadeBattle.startPitchedBattle === 'function') {
        window.ArcadeBattle.startPitchedBattle({
          location: location.name,
          attacker: attackerArmy,
          defender: defenderArmy,
          onComplete: (winnerFaction) => {
            this.resolveArcadeBattle(attackerArmy, defenderArmy, winnerFaction, location);
          }
        });
      } else {
        // Fallback historical dice resolution for Wave 1
        const atkRoll = Math.floor(Math.random() * 6) + attackerArmy.strength;
        const defRoll = Math.floor(Math.random() * 6) + defenderArmy.strength;

        if (atkRoll >= defRoll) {
          this.logChronicle(`🏆 Attacking ${attackerArmy.name} routed the enemy at ${location.name}!`);
          this.eliminateArmy(defenderArmy);
          if (location.owner !== attackerArmy.faction) {
            this.captureProvince(location, attackerArmy.faction);
          }
        } else {
          this.logChronicle(`🛡️ Defending ${defenderArmy.name} repulsed the assault at ${location.name}!`);
          this.eliminateArmy(attackerArmy);
        }
      }
    },

    triggerSiege: function (army, castleNode) {
      this.playSound('cannon');
      this.logChronicle(`💣 SIEGE OF ${castleNode.name.toUpperCase()}: Sappers and bombards lay siege to the bastion.`);

      if (window.ArcadeBattle && typeof window.ArcadeBattle.startSiege === 'function') {
        window.ArcadeBattle.startSiege({
          castle: castleNode,
          army: army,
          onComplete: (success) => {
            if (success) {
              this.captureProvince(castleNode, army.faction);
            }
          }
        });
      } else {
        // Fallback resolution for Wave 1
        if (Math.random() > 0.4) {
          this.captureProvince(castleNode, army.faction);
        } else {
          this.logChronicle(`🛡️ Garrison at ${castleNode.name} held against heavy artillery!`);
        }
      }
    },

    resolveArcadeBattle: function (attacker, defender, winnerFaction, location) {
      if (winnerFaction === attacker.faction) {
        this.eliminateArmy(defender);
        if (location.owner !== attacker.faction) {
          this.captureProvince(location, attacker.faction);
        }
      } else {
        this.eliminateArmy(attacker);
      }
      this.showScreen('screen-campaign');
      this.updateHUD();
      this.render();
    },

    eliminateArmy: function (army) {
      const f = this.state.factions[army.faction];
      f.armies = f.armies.filter(a => a.id !== army.id);
      this.logChronicle(`💀 Regimental banners of ${army.name} shattered!`);
      this.playSound('cannon');
    },

    recruitMercenaries: function () {
      const activeF = this.state.factions[this.state.activeFaction];
      const cost = 15;
      if (activeF.treasury < cost) {
        alert('Insufficient treasury for mercenary contracts (15g needed)!');
        return;
      }
      if (!this.selectedNodeId) {
        alert('Please select one of your controlled cities to muster regiments!');
        return;
      }
      const prov = this.state.provinces[this.selectedNodeId];
      if (prov.owner !== this.state.activeFaction) {
        alert('You can only muster troops in territories you control!');
        return;
      }

      activeF.treasury -= cost;
      const newArmy = {
        id: `${this.state.activeFaction.toLowerCase()}_${Date.now()}`,
        name: `${prov.name} Guild Cohort`,
        faction: this.state.activeFaction,
        provinceId: prov.id,
        strength: 4,
        hasMoved: true
      };
      activeF.armies.push(newArmy);

      this.playSound('sword');
      this.logChronicle(`⚔️ Recruited mercenary vanguard in ${prov.name} for 15g!`);
      this.updateHUD();
      this.updateSelectionPanel();
      this.render();
    },

    fortifyProvince: function () {
      const activeF = this.state.factions[this.state.activeFaction];
      const cost = 20;
      if (activeF.treasury < cost) {
        alert('Insufficient funds to erect masonry fortifications (20g)!');
        return;
      }
      if (!this.selectedNodeId) return;
      const prov = this.state.provinces[this.selectedNodeId];
      if (prov.owner !== this.state.activeFaction) return;

      activeF.treasury -= cost;
      prov.castle = true;
      prov.garrison += 2;

      this.playSound('sword');
      this.logChronicle(`🏰 Fortifications erected at ${prov.name}! Garrison reinforced.`);
      this.updateHUD();
      this.updateSelectionPanel();
      this.render();
    },

    endTurn: function () {
      // Toggle faction
      if (this.state.activeFaction === 'POLAND') {
        this.state.activeFaction = 'TEUTONIC';
        this.logChronicle(`✠ Teutonic Order commands the field.`);
      } else {
        this.state.activeFaction = 'POLAND';
        // Advance season / year
        this.state.seasonIndex = (this.state.seasonIndex + 1) % 4;
        if (this.state.seasonIndex === 0) {
          this.state.currentTurn++;
        }
        this.logChronicle(`🦅 Crown of Poland takes initiative in ${this.state.seasons[this.state.seasonIndex]} ${this.state.currentTurn}.`);

        // Collect regional taxes
        this.collectIncome();
      }

      // Reset movement flags
      this.state.factions[this.state.activeFaction].armies.forEach(a => a.hasMoved = false);
      this.selectedArmyId = null;

      this.updateHUD();
      this.updateSelectionPanel();
      this.render();

      // Trigger AI turn if applicable
      if (this.state.mode === 'AI' && this.state.activeFaction === 'TEUTONIC') {
        setTimeout(() => this.executeAITurn(), 800);
      }
    },

    collectIncome: function () {
      let polandTax = 0;
      let teutonTax = 0;
      for (const id in this.state.provinces) {
        const p = this.state.provinces[id];
        if (p.owner === 'POLAND') polandTax += p.income;
        if (p.owner === 'TEUTONIC') teutonTax += p.income;
      }
      this.state.factions.POLAND.treasury += polandTax;
      this.state.factions.TEUTONIC.treasury += teutonTax;
      this.logChronicle(`💰 Regional tithes collected: Crown (+${polandTax}g) | Teutons (+${teutonTax}g)`);
    },

    executeAITurn: function () {
      const teutonArmies = this.state.factions.TEUTONIC.armies.filter(a => !a.hasMoved);
      if (teutonArmies.length > 0) {
        const army = teutonArmies[0];
        const currentProv = this.state.provinces[army.provinceId];
        // Target enemy province if connected
        const targetId = currentProv.connections.find(id => this.state.provinces[id].owner === 'POLAND') ||
                         currentProv.connections[0];
        if (targetId) {
          const dest = this.state.provinces[targetId];
          this.executeMoveOrder(army, dest);
        }
      }
      // AI automatically finishes turn
      setTimeout(() => {
        if (this.state.activeFaction === 'TEUTONIC') {
          this.endTurn();
        }
      }, 900);
    },

    checkVictoryCondition: function () {
      const provs = Object.values(this.state.provinces);
      const polandCount = provs.filter(p => p.owner === 'POLAND').length;
      const teutonCount = provs.filter(p => p.owner === 'TEUTONIC').length;

      let winner = null;
      if (provs.find(p => p.id === 'malbork').owner === 'POLAND' && polandCount >= 6) {
        winner = 'POLAND';
      } else if (provs.find(p => p.id === 'gdansk').owner === 'TEUTONIC' && teutonCount >= 6) {
        winner = 'TEUTONIC';
      } else if (polandCount === provs.length) {
        winner = 'POLAND';
      } else if (teutonCount === provs.length) {
        winner = 'TEUTONIC';
      }

      if (winner) {
        this.state.winner = winner;
        this.showGameOver(winner);
      }
    },

    showGameOver: function (winner) {
      this.playSound('fanfare');
      this.showScreen('screen-gameover');
      const title = document.getElementById('gameover-title');
      const crest = document.getElementById('gameover-crest');
      const desc = document.getElementById('gameover-desc');

      if (winner === 'POLAND') {
        if (title) title.textContent = 'TRIUMPH OF THE PRUSSIAN CONFEDERATION!';
        if (crest) crest.textContent = '🦅';
        if (desc) desc.textContent = 'The Second Peace of Toruń unites Royal Prussia and Malbork Castle under King Casimir IV!';
      } else {
        if (title) title.textContent = 'TEUTONIC HEGEMONY RESTORED!';
        if (crest) crest.textContent = '✠';
        if (desc) desc.textContent = 'The Grand Master crushes the rebellion, bringing the Vistula estuary under strict Order command.';
      }
    },

    updateHUD: function () {
      const yearEl = document.getElementById('hud-year');
      const seasonEl = document.getElementById('hud-season');
      const playerEl = document.getElementById('hud-active-player');
      const promptEl = document.getElementById('hud-prompt');
      const polandGold = document.getElementById('hud-poland-gold');
      const teutonicGold = document.getElementById('hud-teutonic-gold');
      const polandProvs = document.getElementById('hud-poland-provs');
      const teutonicProvs = document.getElementById('hud-teutonic-provs');

      if (yearEl) yearEl.textContent = this.state.currentTurn;
      if (seasonEl) seasonEl.textContent = this.state.seasons[this.state.seasonIndex];
      if (playerEl) {
        playerEl.textContent = this.state.activeFaction;
        playerEl.style.color = this.state.activeFaction === 'POLAND' ? '#ef4444' : '#94a3b8';
      }

      if (polandGold) polandGold.textContent = `${this.state.factions.POLAND.treasury}g`;
      if (teutonicGold) teutonicGold.textContent = `${this.state.factions.TEUTONIC.treasury}g`;

      const provs = Object.values(this.state.provinces);
      const plCount = provs.filter(p => p.owner === 'POLAND').length;
      const teutCount = provs.filter(p => p.owner === 'TEUTONIC').length;

      if (polandProvs) polandProvs.textContent = `(${plCount} Prov.)`;
      if (teutonicProvs) teutonicProvs.textContent = `(${teutCount} Prov.)`;

      if (promptEl) {
        promptEl.textContent = this.state.activeFaction === 'POLAND'
          ? '⚔️ Polish Turn: Select an army or province to command'
          : '✠ Teutonic Turn: Marshal the knights of the Order';
      }

      // Update recruit & fortify buttons state
      const btnRecruit = document.getElementById('btn-recruit');
      const btnFortify = document.getElementById('btn-fortify');
      const activeF = this.state.factions[this.state.activeFaction];

      if (btnRecruit) {
        const canRecruit = this.selectedNodeId &&
                           this.state.provinces[this.selectedNodeId].owner === this.state.activeFaction &&
                           activeF.treasury >= 15;
        btnRecruit.disabled = !canRecruit;
      }
      if (btnFortify) {
        const canFortify = this.selectedNodeId &&
                           this.state.provinces[this.selectedNodeId].owner === this.state.activeFaction &&
                           !this.state.provinces[this.selectedNodeId].castle &&
                           activeF.treasury >= 20;
        btnFortify.disabled = !canFortify;
      }
    },

    updateSelectionPanel: function () {
      const details = document.getElementById('selection-details');
      const armiesList = document.getElementById('armies-list');
      const selectionLabel = document.getElementById('map-selection-label');

      if (this.selectedNodeId && details) {
        const prov = this.state.provinces[this.selectedNodeId];
        if (selectionLabel) selectionLabel.textContent = `Region: ${prov.name}`;
        details.innerHTML = `
          <div class="region-stat-row">
            <span class="region-stat-label">Stronghold:</span>
            <span class="region-stat-val">${prov.name}</span>
          </div>
          <div class="region-stat-row">
            <span class="region-stat-label">Allegiance:</span>
            <span class="region-stat-val" style="color:${prov.owner === 'POLAND' ? '#b91c1c' : '#1e293b'}">
              ${prov.owner === 'POLAND' ? 'Crown / Union' : 'Teutonic Order'}
            </span>
          </div>
          <div class="region-stat-row">
            <span class="region-stat-label">Type:</span>
            <span class="region-stat-val">${prov.castle ? 'Fortified Citadel 🏰' : 'Walled Town 🏘️'}</span>
          </div>
          <div class="region-stat-row">
            <span class="region-stat-label">Tax Income:</span>
            <span class="region-stat-val">+${prov.income} gold</span>
          </div>
          <div class="region-stat-row">
            <span class="region-stat-label">Garrison:</span>
            <span class="region-stat-val">${prov.garrison} cohorts</span>
          </div>
        `;
      } else if (details) {
        if (selectionLabel) selectionLabel.textContent = 'Select province or army';
        details.innerHTML = `<p class="empty-hint">Click on any city or road to inspect garrison, tax revenue, and fortifications.</p>`;
      }

      if (armiesList) {
        const allArmies = [
          ...this.state.factions.POLAND.armies,
          ...this.state.factions.TEUTONIC.armies
        ];
        armiesList.innerHTML = allArmies.map(a => {
          const prov = this.state.provinces[a.provinceId];
          const isSelected = a.id === this.selectedArmyId;
          const isPoland = a.faction === 'POLAND';
          return `
            <div style="padding:4px 0; border-bottom:1px dotted #8b5a2b; font-size:0.8rem; display:flex; justify-content:space-between; ${isSelected ? 'background:#fcd34d;' : ''}">
              <span style="color:${isPoland ? '#b91c1c' : '#1e293b'}; font-weight:bold;">
                ${isPoland ? '🦅' : '✠'} ${a.name}
              </span>
              <span>at ${prov ? prov.name : 'Vistula'} (${a.strength}k)</span>
            </div>
          `;
        }).join('');
      }
    },

    playSound: function (name) {
      if (window.AudioEngine && typeof window.AudioEngine.playSfx === 'function') {
        window.AudioEngine.playSfx(name);
      }
    },

    // ====================================================================
    // CANVAS RENDERING ENGINE (Pure Canvas Parchment & Retro Vectors)
    // ====================================================================
    render: function () {
      if (!this.ctx || !this.canvas) return;
      const ctx = this.ctx;
      const w = this.canvas.width;
      const h = this.canvas.height;

      // 1. Parchment Background with procedural grain
      ctx.fillStyle = '#dfcb9e';
      ctx.fillRect(0, 0, w, h);

      // Vignette effect & texture
      const grad = ctx.createRadialGradient(w / 2, h / 2, 180, w / 2, h / 2, 450);
      grad.addColorStop(0, 'rgba(247, 235, 206, 0.2)');
      grad.addColorStop(1, 'rgba(128, 92, 53, 0.45)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // 2. Baltic Sea & Vistula Lagoon Water Bodies
      this.drawBalticCoastline(ctx);

      // 3. Historical Vistula & Nogat River System
      this.drawRivers(ctx);

      // 4. Strategic Military Roads & Connections
      this.drawRoads(ctx);

      // 5. Province Nodes & Fortresses
      this.drawProvinceNodes(ctx);

      // 6. Armies / Troop Banners
      this.drawArmies(ctx);

      // 7. Decorative Cartographic Elements (Compass Rose, Border)
      this.drawCompassRose(ctx, 720, 80);
      this.drawMapBorder(ctx, w, h);
    },

    drawBalticCoastline: function (ctx) {
      ctx.save();
      ctx.fillStyle = '#a9c4c7'; // Baltic shallow water ink tone
      ctx.strokeStyle = '#5a777d';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(800, 0);
      ctx.lineTo(800, 60);
      // Vistula Spit / Sambia curve
      ctx.bezierCurveTo(700, 80, 580, 60, 480, 85);
      ctx.bezierCurveTo(420, 110, 360, 100, 300, 80);
      // Hel Peninsula & Gdańsk Bay
      ctx.bezierCurveTo(240, 50, 180, 60, 140, 30);
      ctx.bezierCurveTo(100, 10, 50, 20, 0, 40);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Water hatchings
      ctx.fillStyle = '#658d94';
      ctx.font = 'italic 12px serif';
      ctx.fillText('MARE BALTICUM (BALTIC SEA)', 120, 35);
      ctx.fillText('SINUS GEDANENSIS', 310, 70);
      ctx.restore();
    },

    drawRivers: function (ctx) {
      ctx.save();
      ctx.strokeStyle = '#5e868f';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      // Vistula River (Wisła) from Toruń -> Chełmno -> Malbork/Elbląg delta -> Gdańsk
      ctx.beginPath();
      ctx.moveTo(310, 520);
      ctx.quadraticCurveTo(315, 450, 310, 390); // Toruń
      ctx.quadraticCurveTo(320, 350, 330, 310); // Chełmno
      ctx.quadraticCurveTo(350, 260, 375, 220); // Malbork / Nogat split
      ctx.quadraticCurveTo(320, 180, 260, 135); // Gdańsk outlet
      ctx.lineTo(240, 75);
      ctx.stroke();

      // Nogat branch towards Elbląg Lagoon
      ctx.beginPath();
      ctx.lineWidth = 2.5;
      ctx.moveTo(375, 220);
      ctx.quadraticCurveTo(390, 180, 390, 150); // Elbląg
      ctx.lineTo(410, 105);
      ctx.stroke();

      // Pregolya River (Królewiec)
      ctx.beginPath();
      ctx.moveTo(640, 150);
      ctx.quadraticCurveTo(580, 140, 540, 130); // Królewiec
      ctx.lineTo(480, 110);
      ctx.stroke();

      // River label
      ctx.fillStyle = '#4f727a';
      ctx.font = 'italic 10px serif';
      ctx.fillText('Fluvius Vistula', 290, 260);

      ctx.restore();
    },

    drawRoads: function (ctx) {
      ctx.save();
      const drawnPairs = new Set();

      for (const provId in this.state.provinces) {
        const prov = this.state.provinces[provId];
        for (const targetId of prov.connections) {
          const target = this.state.provinces[targetId];
          if (!target) continue;
          const pairKey = [provId, targetId].sort().join('-');
          if (drawnPairs.has(pairKey)) continue;
          drawnPairs.add(pairKey);

          // Highlight road if army is currently selected and this connects to valid target
          let isHighlighted = false;
          if (this.selectedArmyId) {
            const army = this.findArmyById(this.selectedArmyId);
            if (army && (prov.id === army.provinceId || target.id === army.provinceId)) {
              isHighlighted = true;
            }
          }

          ctx.beginPath();
          ctx.setLineDash([5, 4]);
          ctx.lineWidth = isHighlighted ? 3 : 2;
          ctx.strokeStyle = isHighlighted ? '#c2410c' : 'rgba(84, 53, 26, 0.55)';
          ctx.moveTo(prov.x, prov.y);
          ctx.lineTo(target.x, target.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    },

    drawProvinceNodes: function (ctx) {
      for (const provId in this.state.provinces) {
        const prov = this.state.provinces[provId];
        const isHovered = this.hoveredNodeId === prov.id;
        const isSelected = this.selectedNodeId === prov.id;
        const isPoland = prov.owner === 'POLAND';

        ctx.save();

        // Target movement aura
        if (isSelected) {
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(prov.x, prov.y, 28, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Base province circle
        ctx.beginPath();
        ctx.arc(prov.x, prov.y, isHovered ? 22 : 18, 0, Math.PI * 2);
        ctx.fillStyle = isPoland ? '#b91c1c' : '#1e293b';
        ctx.fill();
        ctx.lineWidth = 2.5;
        ctx.strokeStyle = isPoland ? '#fecaca' : '#cbd5e1';
        ctx.stroke();

        // Center Icon (Castle vs Town)
        ctx.fillStyle = '#fff';
        ctx.font = '14px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(prov.castle ? '🏰' : '🏘️', prov.x, prov.y);

        // Province Name Banner
        ctx.font = 'bold 12px Cinzel, serif';
        const textWidth = ctx.measureText(prov.name).width;
        ctx.fillStyle = 'rgba(245, 235, 215, 0.9)';
        ctx.fillRect(prov.x - (textWidth / 2) - 4, prov.y + 20, textWidth + 8, 16);
        ctx.strokeStyle = '#5a3d24';
        ctx.lineWidth = 1;
        ctx.strokeRect(prov.x - (textWidth / 2) - 4, prov.y + 20, textWidth + 8, 16);

        ctx.fillStyle = '#261405';
        ctx.fillText(prov.name, prov.x, prov.y + 32);

        // Garrison indicator badge
        ctx.beginPath();
        ctx.arc(prov.x + 14, prov.y - 12, 8, 0, Math.PI * 2);
        ctx.fillStyle = '#fef08a';
        ctx.fill();
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 10px monospace';
        ctx.fillText(prov.garrison.toString(), prov.x + 14, prov.y - 8);

        ctx.restore();
      }
    },

    drawArmies: function (ctx) {
      const allArmies = [
        ...this.state.factions.POLAND.armies,
        ...this.state.factions.TEUTONIC.armies
      ];

      allArmies.forEach((army, idx) => {
        const prov = this.state.provinces[army.provinceId];
        if (!prov) return;

        // Offset slightly to the left/right of node
        const isPoland = army.faction === 'POLAND';
        const offsetX = isPoland ? -26 : 26;
        const offsetY = -20 + (idx % 2 * 6);
        const ax = prov.x + offsetX;
        const ay = prov.y + offsetY;

        const isSelected = this.selectedArmyId === army.id;

        ctx.save();

        if (isSelected) {
          ctx.strokeStyle = '#eab308';
          ctx.lineWidth = 3;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(ax - 16, ay - 14, 32, 28);
          ctx.setLineDash([]);
        }

        // Regiment Counter Card
        ctx.fillStyle = isPoland ? '#7f1d1d' : '#0f172a';
        ctx.fillRect(ax - 14, ay - 12, 28, 24);
        ctx.strokeStyle = isPoland ? '#f87171' : '#94a3b8';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(ax - 14, ay - 12, 28, 24);

        // Faction Crest
        ctx.fillStyle = '#fff';
        ctx.font = '11px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(isPoland ? '🦅' : '✠', ax, ay - 2);

        // Strength / Counter Value
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px monospace';
        ctx.fillText(`${army.strength}k`, ax, ay + 7);

        // Movement indicator pip
        if (!army.hasMoved && army.faction === this.state.activeFaction) {
          ctx.beginPath();
          ctx.arc(ax + 12, ay - 10, 4, 0, Math.PI * 2);
          ctx.fillStyle = '#22c55e';
          ctx.fill();
        }

        ctx.restore();
      });
    },

    drawCompassRose: function (ctx, cx, cy) {
      ctx.save();
      ctx.strokeStyle = '#5c4028';
      ctx.fillStyle = '#7a5534';
      ctx.lineWidth = 1.5;

      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.stroke();

      // 4 Cardinal points
      const points = [
        { x: cx, y: cy - 26, label: 'N' },
        { x: cx + 26, y: cy, label: 'E' },
        { x: cx, y: cy + 26, label: 'S' },
        { x: cx - 26, y: cy, label: 'W' }
      ];

      points.forEach(p => {
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.font = 'bold 10px Cinzel, serif';
        ctx.fillStyle = '#3c2514';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(p.label, p.x + (p.x === cx ? 0 : (p.x > cx ? 8 : -8)), p.y + (p.y === cy ? 0 : (p.y > cy ? 8 : -8)));
      });
      ctx.restore();
    },

    drawMapBorder: function (ctx, w, h) {
      ctx.save();
      ctx.strokeStyle = '#4a2f1b';
      ctx.lineWidth = 5;
      ctx.strokeRect(3, 3, w - 6, h - 6);

      ctx.strokeStyle = '#c29b38';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(8, 8, w - 16, h - 16);

      // Corner rosettes
      const corners = [
        { x: 8, y: 8 },
        { x: w - 8, y: 8 },
        { x: 8, y: h - 8 },
        { x: w - 8, y: h - 8 }
      ];
      ctx.fillStyle = '#4a2f1b';
      corners.forEach(c => {
        ctx.beginPath();
        ctx.arc(c.x, c.y, 5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }
  };

  // Safe initialization
  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', () => CampaignMap.init());
  } else {
    CampaignMap.init();
  }

})();
