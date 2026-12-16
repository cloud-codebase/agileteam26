/**
 * GTA Warszawa - D'Artagnan Ursynów Edition
 * Main Game Loop, Input Controller, HUD Management, Multi-Vehicle Coordinator & Mission Engine
 * Athos (Senior Developer) - SCRUM-221 / SCRUM-226 / SCRUM-233 / SCRUM-239 (MissionManager & Scored Missions HUD)
 * Aramis (Senior Developer) - SCRUM-227 / SCRUM-231 / SCRUM-233 / SCRUM-238 (Car Destruction Engine & Durability HUD)
 * Porthos (Senior Developer) - SCRUM-237 (SP340 Ursynów Quick-Teleport Integration)
 */

(function () {
  'use strict';

  // --- AUDIO SYNTHESIS FOR MISSION EFFECTS (Web Audio API) ---
  const SoundFX = {
    ctx: null,
    init: function () {
      if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
        try {
          this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
          console.warn('AudioContext init failed', e);
        }
      }
    },
    playTone: function (freq, type, duration, delay) {
      this.init();
      if (!this.ctx) return;
      try {
        const ctx = this.ctx;
        if (ctx.state === 'suspended') {
          ctx.resume();
        }
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const startTime = ctx.currentTime + (delay || 0);

        osc.type = type || 'sine';
        osc.frequency.setValueAtTime(freq, startTime);

        gain.gain.setValueAtTime(0.2, startTime);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(startTime);
        osc.stop(startTime + duration);
      } catch (e) {
        // Audio error ignored
      }
    },
    playMissionStart: function () {
      this.playTone(440, 'triangle', 0.15, 0);
      this.playTone(554.37, 'triangle', 0.2, 0.12);
      this.playTone(659.25, 'triangle', 0.35, 0.24);
    },
    playMissionSuccess: function () {
      this.playTone(523.25, 'sine', 0.12, 0);       // C5
      this.playTone(659.25, 'sine', 0.12, 0.1);     // E5
      this.playTone(783.99, 'sine', 0.15, 0.2);     // G5
      this.playTone(1046.50, 'triangle', 0.4, 0.3); // C6 fanfare
    },
    playMissionFail: function () {
      this.playTone(280, 'sawtooth', 0.25, 0);
      this.playTone(220, 'sawtooth', 0.4, 0.2);
    }
  };

  /**
   * window.MissionManager - Story Missions Engine (SCRUM-239)
   * 3 distinct scored missions:
   * 1) Trening Szermierczy w SP340 (+150 pkt)
   * 2) Ekspresowy Transport Szpad pod PKiN (+300 pkt)
   * 3) Pościg za Przemytnikiem Floretów wokół Dworca Centralnego (+450 pkt)
   */
  const MissionManager = {
    missions: [
      {
        id: 'trening_sp340',
        title: 'Trening Szermierczy w SP340',
        description: 'Dotrzyj na plansze szermiercze SP340 przy ul. Lokajskiego na Ursynowie przed upływem czasu!',
        targetX: 680,
        targetY: 1750,
        targetRadius: 65,
        timeLimit: 60, // 60 seconds
        reward: 150,
        landmarkKey: 'sp340',
        mustBeInCar: false,
        noWreck: false,
        isChasingTarget: false,
        hint: 'Kieruj się na północny zachód Ursynowa pod SP340.'
      },
      {
        id: 'dostawa_pkin',
        title: 'Ekspresowy Transport Szpad pod PKiN',
        description: 'Dowieź partię szpad szermierczych pod Pałac Kultury i Nauki w Śródmieściu. Auto nie może zostać zniszczone!',
        targetX: 1550,
        targetY: 1150,
        targetRadius: 75,
        timeLimit: 75, // 75 seconds
        reward: 300,
        landmarkKey: 'pkin',
        mustBeInCar: true,
        noWreck: true,
        isChasingTarget: false,
        hint: 'Wsiądź do auta i pędź Puławską / Marszałkowską pod PKiN! Uważaj na zderzenia.'
      },
      {
        id: 'poscig_centralny',
        title: 'Pościg za Przemytnikiem Floretów',
        description: 'Podejrzany przemytnik floretów ucieka w okolicy Dworca Centralnego! Zbliż się do niego i zatrzymaj transport!',
        targetX: 1250,
        targetY: 1120,
        targetRadius: 80,
        timeLimit: 80, // 80 seconds
        reward: 450,
        landmarkKey: 'centralny',
        mustBeInCar: false,
        noWreck: false,
        isChasingTarget: true,
        suspectVehicle: null,
        hint: 'Dogoń i zatrzymaj auto przemytnika przy Dworcu Centralnym (Al. Jerozolimskie).'
      }
    ],

    currentMissionIndex: 0,
    activeMission: null,
    timer: 0,
    isCompleted: false,
    isFailed: false,
    toastTimeout: null,
    pulseAnim: 0,

    init: function () {
      this.currentMissionIndex = 0;
      this.startMissionByIndex(0);
      console.log('MissionManager initialized with 3 scored missions.');
    },

    startMissionByIndex: function (idx) {
      if (idx < 0 || idx >= this.missions.length) {
        idx = 0;
      }
      this.currentMissionIndex = idx;
      const m = this.missions[idx];
      this.activeMission = m;
      this.timer = m.timeLimit;
      this.isCompleted = false;
      this.isFailed = false;

      // For mission 3 (pościg), locate or assign suspect car in TrafficEngine
      if (m.isChasingTarget && window.TrafficEngine && window.TrafficEngine.vehicles && window.TrafficEngine.vehicles.length > 0) {
        // Pick an NPC vehicle near Centrum
        let candidate = null;
        for (let i = 0; i < window.TrafficEngine.vehicles.length; i++) {
          const v = window.TrafficEngine.vehicles[i];
          if (!v.isOccupied && !v.isWrecked) {
            candidate = v;
            if (Math.abs(v.x - 1250) < 600 && Math.abs(v.y - 1100) < 400) {
              break;
            }
          }
        }
        m.suspectVehicle = candidate || window.TrafficEngine.vehicles[0];
      } else {
        m.suspectVehicle = null;
      }

      this.showNotification(`⚔️ ROZPOCZĘTO MISJĘ: ${m.title} (+${m.reward} pkt)`, 'info');
      SoundFX.playMissionStart();
      this.updateHUD();
    },

    startMission: function (id) {
      const idx = this.missions.findIndex(m => m.id === id);
      if (idx !== -1) {
        this.startMissionByIndex(idx);
      }
    },

    update: function (dt, player, activeCar) {
      if (!this.activeMission || this.isCompleted || this.isFailed) return;

      const delta = typeof dt === 'number' && dt > 0 ? dt : 0.016;
      this.pulseAnim += delta * 3.5;

      // Decrement mission timer
      this.timer -= delta;
      if (this.timer <= 0) {
        this.timer = 0;
        this.failMission('⏰ Czas minął! Misja zakończona niepowodzeniem.');
        return;
      }

      // Check car condition requirement (e.g. mission 2: car must not be wrecked)
      if (this.activeMission.noWreck && activeCar && (activeCar.isWrecked || activeCar.durability <= 0)) {
        this.failMission('💥 Auto dostawcze uległo zniszczeniu! Misja przerwana.');
        return;
      }

      // Calculate distance to objective
      let objX = this.activeMission.targetX;
      let objY = this.activeMission.targetY;

      // If chasing suspect vehicle, target is the moving car
      if (this.activeMission.isChasingTarget && this.activeMission.suspectVehicle) {
        objX = this.activeMission.suspectVehicle.x;
        objY = this.activeMission.suspectVehicle.y;
      }

      const playerX = player ? player.x : (activeCar ? activeCar.x : 0);
      const playerY = player ? player.y : (activeCar ? activeCar.y : 0);
      const dist = Math.hypot(playerX - objX, playerY - objY);

      // Check if requirement "must be in car" is satisfied
      const inCar = player && player.inCar;
      if (this.activeMission.mustBeInCar && !inCar) {
        // Player is on foot, cannot complete delivery without car
        this.updateObjectiveText(dist, false);
        return;
      }

      // Check checkpoint reach condition
      const checkRadius = this.activeMission.targetRadius || 60;
      if (dist <= checkRadius) {
        this.completeMission();
        return;
      }

      this.updateObjectiveText(dist, true);
    },

    updateObjectiveText: function (dist, canComplete) {
      const objEl = document.getElementById('mission-objective');
      if (!objEl || !this.activeMission) return;

      const distMeters = Math.round(dist / 2);
      if (this.activeMission.mustBeInCar && !canComplete) {
        objEl.textContent = `🚗 Wsiądź do auta! Dystans do PKiN: ${distMeters}m`;
        objEl.style.color = '#f59e0b';
      } else if (this.activeMission.isChasingTarget) {
        objEl.textContent = `🚨 Doścignij przemytnika! Dystans: ${distMeters}m`;
        objEl.style.color = '#ef4444';
      } else {
        objEl.textContent = `📍 Cel: ${distMeters}m | ${this.activeMission.hint}`;
        objEl.style.color = '#93c5fd';
      }

      // Update timer HUD
      const timerEl = document.getElementById('mission-timer');
      if (timerEl) {
        const mins = Math.floor(this.timer / 60);
        const secs = Math.floor(this.timer % 60);
        const fmt = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        timerEl.textContent = fmt;
        if (this.timer < 15) {
          timerEl.classList.add('warning');
        } else {
          timerEl.classList.remove('warning');
        }
      }
    },

    completeMission: function () {
      if (this.isCompleted) return;
      this.isCompleted = true;

      const m = this.activeMission;
      const pts = m.reward;

      // Award points
      if (window.Game) {
        window.Game.score += pts;
      }
      if (window.GameEntities && window.GameEntities.player) {
        window.GameEntities.player.fencingScore += pts;
      }

      SoundFX.playMissionSuccess();
      this.showNotification(`🏆 MISJA UKOŃCZONA! ${m.title} (+${pts} pkt)`, 'success');

      const card = document.getElementById('mission-tracker');
      if (card) {
        card.classList.add('completed');
        setTimeout(() => card.classList.remove('completed'), 2000);
      }

      // Advance to next mission after a short pause
      setTimeout(() => {
        let nextIdx = (this.currentMissionIndex + 1);
        if (nextIdx >= this.missions.length) {
          this.showNotification('🎉 GRATULACJE! Wszystkie misje D\'Artagnana zostały ukończone! Cykl misji restartuje.', 'success');
          nextIdx = 0;
        }
        this.startMissionByIndex(nextIdx);
      }, 3500);
    },

    failMission: function (reason) {
      if (this.isFailed) return;
      this.isFailed = true;

      SoundFX.playMissionFail();
      this.showNotification(`❌ ${reason} Spróbuj ponownie!`, 'failure');

      const card = document.getElementById('mission-tracker');
      if (card) {
        card.classList.add('failed');
        setTimeout(() => card.classList.remove('failed'), 2000);
      }

      // Retry same mission after 3 seconds
      setTimeout(() => {
        this.startMissionByIndex(this.currentMissionIndex);
      }, 3200);
    },

    updateHUD: function () {
      if (!this.activeMission) return;
      const m = this.activeMission;

      const titleEl = document.getElementById('mission-title');
      const objEl = document.getElementById('mission-objective');
      const timerEl = document.getElementById('mission-timer');
      const rewardEl = document.getElementById('mission-reward');

      if (titleEl) titleEl.textContent = m.title;
      if (objEl) objEl.textContent = m.description;
      if (timerEl) {
        const mins = Math.floor(m.timeLimit / 60);
        const secs = Math.floor(m.timeLimit % 60);
        timerEl.textContent = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
        timerEl.classList.remove('warning');
      }
      if (rewardEl) rewardEl.textContent = `+${m.reward} pkt`;
    },

    showNotification: function (text, type) {
      const toast = document.getElementById('mission-notification');
      if (!toast) return;

      if (this.toastTimeout) {
        clearTimeout(this.toastTimeout);
      }

      toast.textContent = text;
      toast.className = 'mission-toast';
      if (type === 'success') toast.classList.add('success');
      if (type === 'failure') toast.classList.add('failure');

      toast.classList.remove('hidden');

      this.toastTimeout = setTimeout(() => {
        toast.classList.add('hidden');
      }, 3500);
    },

    draw: function (ctx, camera) {
      if (!ctx || !this.activeMission || this.isCompleted || this.isFailed) return;

      const cam = camera || (window.WarsawMap && window.WarsawMap.camera) || { x: 0, y: 0 };
      const camX = cam.x || 0;
      const camY = cam.y || 0;

      let targetX = this.activeMission.targetX;
      let targetY = this.activeMission.targetY;

      if (this.activeMission.isChasingTarget && this.activeMission.suspectVehicle) {
        targetX = this.activeMission.suspectVehicle.x;
        targetY = this.activeMission.suspectVehicle.y;
      }

      const screenX = targetX - camX;
      const screenY = targetY - camY;

      // Pulsing destination rings
      const pulse = Math.sin(this.pulseAnim);
      const baseRadius = this.activeMission.targetRadius || 60;
      const ringRadius1 = baseRadius + pulse * 10;
      const ringRadius2 = baseRadius * 0.65 + pulse * 5;

      ctx.save();
      ctx.translate(screenX, screenY);

      // 1. Semi-transparent fill of target checkpoint zone
      const isRed = this.activeMission.isChasingTarget;
      const primaryColor = isRed ? 'rgba(239, 68, 68, ' : 'rgba(245, 158, 11, ';
      const solidColor = isRed ? '#ef4444' : '#f59e0b';

      ctx.fillStyle = primaryColor + (0.15 + 0.08 * Math.abs(pulse)) + ')';
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius1, 0, Math.PI * 2);
      ctx.fill();

      // 2. Outer pulsing border
      ctx.strokeStyle = solidColor;
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius1, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 3. Inner concentric ring
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, ringRadius2, 0, Math.PI * 2);
      ctx.stroke();

      // 4. Center icon / marker
      ctx.fillStyle = solidColor;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isRed ? '🚨' : '🎯', 0, 0);

      // 5. Floating text tag above checkpoint
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      const tagW = 140;
      const tagH = 22;
      if (ctx.roundRect) {
        ctx.beginPath();
        ctx.roundRect(-tagW / 2, -ringRadius1 - 32, tagW, tagH, 6);
        ctx.fill();
        ctx.strokeStyle = solidColor;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      } else {
        ctx.fillRect(-tagW / 2, -ringRadius1 - 32, tagW, tagH);
      }

      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px sans-serif';
      ctx.fillText(`PUNKT CELU (+${this.activeMission.reward} pkt)`, 0, -ringRadius1 - 21);

      ctx.restore();
    }
  };

  window.MissionManager = MissionManager;

  // --- GAME ORCHESTRATOR & MAIN LOOP ---
  const Game = {
    canvas: null,
    ctx: null,
    isRunning: false,
    score: 100,
    keys: {
      ArrowUp: false,
      ArrowDown: false,
      ArrowLeft: false,
      ArrowRight: false,
      Space: false,
      KeyW: false,
      KeyS: false,
      KeyA: false,
      KeyD: false
    },

    inputState: {
      up: false,
      down: false,
      left: false,
      right: false,
      space: false
    },

    fallbackPlayer: {
      x: 600,
      y: 1900,
      angle: 0,
      speed: 0,
      inCar: false,
      fencingScore: 100
    },

    fallbackCar: {
      x: 660,
      y: 1900,
      angle: 0,
      speed: 0,
      durability: 100,
      isWrecked: false,
      isOccupied: false
    },

    init: function () {
      this.canvas = document.getElementById('gameCanvas');
      if (!this.canvas) {
        console.error('Canvas #gameCanvas not found');
        return;
      }
      this.ctx = this.canvas.getContext('2d');

      this.setupEventListeners();
      this.setupTeleportGuide();

      if (window.WarsawMap && typeof window.WarsawMap.init === 'function') {
        window.WarsawMap.init();
      }

      if (window.TrafficEngine && typeof window.TrafficEngine.init === 'function') {
        window.TrafficEngine.init(window.WarsawMap);
      }

      // Initialize MissionManager
      if (window.MissionManager && typeof window.MissionManager.init === 'function') {
        window.MissionManager.init();
      }

      this.isRunning = true;
      requestAnimationFrame(this.loop.bind(this));
      console.log('GTA Warszawa initialized with MissionManager, SP340 and Car Destruction Engine');
    },

    addScore: function (points) {
      this.score += points;
      if (window.GameEntities && window.GameEntities.player) {
        window.GameEntities.player.fencingScore += points;
      }
    },

    /**
     * Wires up #retro-guide-bar teleport buttons:
     * #btn-teleport-sp340, #btn-teleport-ursynow, #btn-teleport-pkin, #btn-teleport-centralny
     */
    setupTeleportGuide: function () {
      const bindTeleportBtn = (btnId, landmarkKey, fallbackX, fallbackY) => {
        const btn = document.getElementById(btnId);
        if (btn) {
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            const target = this.getActiveTarget();
            if (window.WarsawMap && typeof window.WarsawMap.teleportTo === 'function') {
              window.WarsawMap.teleportTo(landmarkKey, target);
            } else if (target) {
              target.x = fallbackX;
              target.y = fallbackY;
              target.speed = 0;
              if (window.GameEntities && window.GameEntities.player && window.GameEntities.player.inCar) {
                window.GameEntities.player.x = fallbackX;
                window.GameEntities.player.y = fallbackY;
              }
              if (window.WarsawMap && window.WarsawMap.camera && typeof window.WarsawMap.camera.update === 'function') {
                window.WarsawMap.camera.update(fallbackX, fallbackY);
              }
            }
            btn.classList.add('active');
            setTimeout(() => btn.classList.remove('active'), 300);
          });
        }
      };

      bindTeleportBtn('btn-teleport-sp340', 'sp340', 680, 1840);
      bindTeleportBtn('btn-teleport-ursynow', 'ursynow', 680, 1910);
      bindTeleportBtn('btn-teleport-pkin', 'pkin', 1540, 1120);
      bindTeleportBtn('btn-teleport-centralny', 'centralny', 1220, 1130);
    },

    setupEventListeners: function () {
      window.addEventListener('keydown', (e) => {
        let prevent = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.keys.ArrowUp = true;
          this.keys.KeyW = true;
          prevent = true;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.keys.ArrowDown = true;
          this.keys.KeyS = true;
          prevent = true;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.keys.ArrowLeft = true;
          this.keys.KeyA = true;
          prevent = true;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.keys.ArrowRight = true;
          this.keys.KeyD = true;
          prevent = true;
        }
        if (e.code === 'Space') {
          this.keys.Space = true;
          prevent = true;

          if (window.GameEntities && typeof window.GameEntities.toggleCarEntry === 'function') {
            window.GameEntities.toggleCarEntry(window.TrafficEngine);
          } else {
            this.fallbackPlayer.inCar = !this.fallbackPlayer.inCar;
            this.fallbackCar.isOccupied = this.fallbackPlayer.inCar;
          }
        }

        this.updateInputState();

        if (prevent) {
          e.preventDefault();
        }
      });

      window.addEventListener('keyup', (e) => {
        let prevent = false;
        if (e.code === 'ArrowUp' || e.code === 'KeyW') {
          this.keys.ArrowUp = false;
          this.keys.KeyW = false;
          prevent = true;
        }
        if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          this.keys.ArrowDown = false;
          this.keys.KeyS = false;
          prevent = true;
        }
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          this.keys.ArrowLeft = false;
          this.keys.KeyA = false;
          prevent = true;
        }
        if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          this.keys.ArrowRight = false;
          this.keys.KeyD = false;
          prevent = true;
        }
        if (e.code === 'Space') {
          this.keys.Space = false;
          prevent = true;
        }

        this.updateInputState();

        if (prevent) {
          e.preventDefault();
        }
      });
    },

    updateInputState: function () {
      this.inputState.up = this.keys.ArrowUp || this.keys.KeyW;
      this.inputState.down = this.keys.ArrowDown || this.keys.KeyS;
      this.inputState.left = this.keys.ArrowLeft || this.keys.KeyA;
      this.inputState.right = this.keys.ArrowRight || this.keys.KeyD;
      this.inputState.space = this.keys.Space;
    },

    loop: function () {
      if (!this.isRunning) return;

      this.update();
      this.render();

      requestAnimationFrame(this.loop.bind(this));
    },

    update: function () {
      // 1. Entities Update
      if (window.GameEntities) {
        if (window.GameEntities.player && typeof window.GameEntities.player.update === 'function') {
          window.GameEntities.player.update(this.inputState, window.WarsawMap);
        }

        var activeVehicle = window.GameEntities.currentVehicle || window.GameEntities.car;
        if (activeVehicle && typeof activeVehicle.update === 'function') {
          activeVehicle.update(this.inputState, window.WarsawMap);
        }

        if (activeVehicle !== window.GameEntities.car && window.GameEntities.car && typeof window.GameEntities.car.update === 'function') {
          window.GameEntities.car.update({}, window.WarsawMap);
        }
      } else {
        const activeEntity = this.fallbackPlayer.inCar ? this.fallbackCar : this.fallbackPlayer;
        const maxSpd = this.fallbackPlayer.inCar ? 6.0 : 2.5;

        if (this.inputState.left) activeEntity.angle -= 0.05;
        if (this.inputState.right) activeEntity.angle += 0.05;

        if (this.inputState.up) {
          activeEntity.speed = Math.min(activeEntity.speed + 0.2, maxSpd);
        } else if (this.inputState.down) {
          activeEntity.speed = Math.max(activeEntity.speed - 0.2, -maxSpd / 2);
        } else {
          activeEntity.speed *= 0.9;
        }

        activeEntity.x += Math.cos(activeEntity.angle) * activeEntity.speed;
        activeEntity.y += Math.sin(activeEntity.angle) * activeEntity.speed;

        if (this.fallbackPlayer.inCar) {
          this.fallbackPlayer.x = this.fallbackCar.x;
          this.fallbackPlayer.y = this.fallbackCar.y;
        }
      }

      // 2. Traffic Engine Update
      if (window.TrafficEngine && typeof window.TrafficEngine.update === 'function') {
        const playerCar = (window.GameEntities && (window.GameEntities.currentVehicle || window.GameEntities.car))
          ? (window.GameEntities.currentVehicle || window.GameEntities.car)
          : null;
        window.TrafficEngine.update(0.016, window.WarsawMap, playerCar);
      }

      // 3. Camera Update
      const target = this.getActiveTarget();
      if (window.WarsawMap && window.WarsawMap.camera && typeof window.WarsawMap.camera.update === 'function') {
        window.WarsawMap.camera.update(target.x, target.y);
      }

      // 4. Mission Manager Update (SCRUM-239)
      if (window.MissionManager && typeof window.MissionManager.update === 'function') {
        const activeCar = (window.GameEntities && window.GameEntities.currentVehicle) || (window.GameEntities ? window.GameEntities.car : null);
        window.MissionManager.update(0.016, window.GameEntities ? window.GameEntities.player : this.fallbackPlayer, activeCar);
      }

      // 5. HUD Updates
      this.updateHUD(target);
    },

    getActiveTarget: function () {
      if (window.GameEntities) {
        if (window.GameEntities.player && window.GameEntities.player.inCar) {
          return window.GameEntities.currentVehicle || window.GameEntities.car;
        }
        if (window.GameEntities.player) {
          return window.GameEntities.player;
        }
      }
      return this.fallbackPlayer.inCar ? this.fallbackCar : this.fallbackPlayer;
    },

    render: function () {
      const ctx = this.ctx;
      const width = this.canvas.width;
      const height = this.canvas.height;

      ctx.clearRect(0, 0, width, height);

      const camera = (window.WarsawMap && window.WarsawMap.camera) ? window.WarsawMap.camera : { x: 0, y: 0 };

      // 1. Draw Map
      if (window.WarsawMap && typeof window.WarsawMap.draw === 'function') {
        window.WarsawMap.draw(ctx, camera);
      } else {
        this.drawFallbackMap(ctx, camera);
      }

      // 2. Draw Traffic Engine NPC Vehicles
      if (window.TrafficEngine && typeof window.TrafficEngine.draw === 'function') {
        window.TrafficEngine.draw(ctx, camera);
      }

      // 3. Draw Entities (Car & Player)
      if (window.GameEntities) {
        if (window.GameEntities.car && typeof window.GameEntities.car.draw === 'function') {
          window.GameEntities.car.draw(ctx, camera);
        }

        if (window.GameEntities.player && typeof window.GameEntities.player.draw === 'function') {
          window.GameEntities.player.draw(ctx, camera);
        }
      } else {
        this.drawFallbackEntities(ctx, camera);
      }

      // 4. Draw Mission Waypoint Markers / Pulsing Rings (SCRUM-239)
      if (window.MissionManager && typeof window.MissionManager.draw === 'function') {
        window.MissionManager.draw(ctx, camera);
      }
    },

    drawFallbackMap: function (ctx, camera) {
      ctx.fillStyle = '#2f3542';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      const gridSize = 80;
      const startX = -((camera.x || 0) % gridSize);
      const startY = -((camera.y || 0) % gridSize);

      ctx.beginPath();
      for (let x = startX; x < this.canvas.width; x += gridSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, this.canvas.height);
      }
      for (let y = startY; y < this.canvas.height; y += gridSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(this.canvas.width, y);
      }
      ctx.stroke();
    },

    drawFallbackEntities: function (ctx, camera) {
      const camX = camera.x || 0;
      const camY = camera.y || 0;

      const car = this.fallbackCar;
      const carScreenX = car.x - camX;
      const carScreenY = car.y - camY;

      ctx.save();
      ctx.translate(carScreenX, carScreenY);
      ctx.rotate(car.angle);

      ctx.fillStyle = car.isWrecked ? '#222' : '#e74c3c';
      ctx.fillRect(-22, -12, 44, 24);
      ctx.restore();
    },

    updateHUD: function (activeEntity) {
      // 1. Speedometer
      const speedKmH = Math.round(Math.abs(activeEntity.speed || 0) * 16);
      const speedEl = document.getElementById('speedometer');
      if (speedEl) {
        speedEl.textContent = `${speedKmH} km/h`;
      }

      // 2. District label
      const districtEl = document.getElementById('district-label');
      if (districtEl) {
        if (window.WarsawMap && typeof window.WarsawMap.getDistrict === 'function') {
          districtEl.textContent = window.WarsawMap.getDistrict(activeEntity.x, activeEntity.y);
        } else {
          districtEl.textContent = 'Ursynów';
        }
      }

      // 3. Status Mode text & icon
      const statusModeEl = document.getElementById('status-mode');
      const statusIconEl = document.getElementById('status-icon');
      const inCar = window.GameEntities && window.GameEntities.player ?
        window.GameEntities.player.inCar : this.fallbackPlayer.inCar;

      const activeCar = (window.GameEntities && window.GameEntities.currentVehicle)
        ? window.GameEntities.currentVehicle
        : (window.GameEntities ? window.GameEntities.car : null);

      if (statusModeEl) {
        if (inCar && activeCar) {
          const modelName = activeCar.modelName || activeCar.shortName || 'Syrena Sport';
          if (activeCar.isWrecked) {
            statusModeEl.textContent = `W aucie: ${modelName} (WRAK / ZNISZCZONY)`;
            statusModeEl.style.color = '#ef4444';
            if (statusIconEl) statusIconEl.textContent = '💥';
          } else {
            statusModeEl.textContent = `W aucie: ${modelName}`;
            statusModeEl.style.color = '#34d399';
            if (statusIconEl) statusIconEl.textContent = '🚗';
          }
        } else {
          statusModeEl.textContent = "Pieszo: Szermierz D'Artagnan";
          statusModeEl.style.color = '#facc15';
          if (statusIconEl) statusIconEl.textContent = '🤺';
        }
      }

      // 4. Vehicle Card HUD & Durability HP Bar (#vehicle-card, #vehicle-durability-fill, #vehicle-durability-text)
      const vehicleCardEl = document.getElementById('vehicle-card');
      const durFillEl = document.getElementById('vehicle-durability-fill');
      const durTextEl = document.getElementById('vehicle-durability-text');

      if (vehicleCardEl) {
        if (inCar && activeCar) {
          vehicleCardEl.classList.remove('hidden');

          const nameEl = document.getElementById('vehicle-model-name');
          const vmaxEl = document.getElementById('vehicle-stat-vmax');
          const handlingEl = document.getElementById('vehicle-stat-handling');
          const driveEl = document.getElementById('vehicle-stat-drive');

          if (nameEl) nameEl.textContent = activeCar.modelName || activeCar.shortName || 'Pojazd Warszawski';
          if (vmaxEl) vmaxEl.textContent = activeCar.vmaxKmH || `${Math.round((activeCar.maxSpeed || 8.5) * 16)} km/h`;
          if (handlingEl) handlingEl.textContent = activeCar.handlingLabel || 'Standardowy';
          if (driveEl) driveEl.textContent = activeCar.driveType || 'RWD';

          // Durability / HP display
          const hp = typeof activeCar.durability === 'number' ? Math.max(0, Math.min(100, activeCar.durability)) : 100;
          const isWreck = activeCar.isWrecked || hp <= 0;

          if (durFillEl) {
            durFillEl.style.width = `${hp}%`;
            durFillEl.className = 'durability-bar-fill';
            if (isWreck) {
              durFillEl.classList.add('wreck');
            } else if (hp < 30) {
              durFillEl.classList.add('low');
            } else if (hp < 60) {
              durFillEl.classList.add('medium');
            }
          }

          if (durTextEl) {
            durTextEl.className = 'durability-text';
            if (isWreck) {
              durTextEl.textContent = '0% (WRAK / ZNISZCZONY)';
              durTextEl.classList.add('wrecked');
              vehicleCardEl.classList.add('wrecked');
            } else {
              vehicleCardEl.classList.remove('wrecked');
              if (hp < 40) {
                durTextEl.textContent = `${hp}% (Uszkodzony - Dymi)`;
                durTextEl.classList.add('critical');
              } else if (hp < 75) {
                durTextEl.textContent = `${hp}% (Wgnieciony)`;
                durTextEl.classList.add('warning');
              } else {
                durTextEl.textContent = `${hp}% (Sprawny)`;
              }
            }
          }
        } else {
          vehicleCardEl.classList.add('hidden');
          vehicleCardEl.classList.remove('wrecked');
        }
      }

      // 5. Dynamic Hijack / Enter Vehicle Prompt (#hijack-prompt)
      const hijackPromptEl = document.getElementById('hijack-prompt');
      const hijackPromptTextEl = document.getElementById('hijack-prompt-text');

      if (hijackPromptEl) {
        if (!inCar && window.GameEntities && typeof window.GameEntities.getNearbyDrivableVehicle === 'function') {
          const nearbyVeh = window.GameEntities.getNearbyDrivableVehicle(window.TrafficEngine);
          if (nearbyVeh && !nearbyVeh.isWrecked) {
            hijackPromptEl.classList.remove('hidden');
            hijackPromptEl.classList.add('active');
            if (hijackPromptTextEl) {
              const carName = nearbyVeh.shortName || nearbyVeh.modelName || 'Pojazd';
              hijackPromptTextEl.textContent = `Wsiądź do: ${carName} (${nearbyVeh.durability || 100}% HP)`;
            }
          } else {
            hijackPromptEl.classList.add('hidden');
            hijackPromptEl.classList.remove('active');
          }
        } else {
          hijackPromptEl.classList.add('hidden');
          hijackPromptEl.classList.remove('active');
        }
      }

      // 6. Controls Space Text adjustment
      const controlsSpaceTextEl = document.getElementById('controls-space-text');
      if (controlsSpaceTextEl) {
        controlsSpaceTextEl.textContent = inCar ? 'Wysiądź na chodnik' : 'Wsiądź / Przejmij auto';
      }

      // 7. Score counter
      const scoreEl = document.getElementById('score-counter');
      if (scoreEl) {
        const score = (window.GameEntities && window.GameEntities.player && typeof window.GameEntities.player.fencingScore === 'number')
          ? window.GameEntities.player.fencingScore
          : this.score;
        scoreEl.textContent = `${score} pkt`;
      }
    }
  };

  window.Game = Game;

  document.addEventListener('DOMContentLoaded', () => {
    Game.init();
  });
})();
