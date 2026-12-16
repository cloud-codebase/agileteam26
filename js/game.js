/**
 * GTA Warszawa - D'Artagnan Ursynów Edition
 * Main Game Loop, Input Controller, HUD Management, Multi-Vehicle Coordinator & Teleportation Guide
 * Athos (Senior Developer) - SCRUM-221 / SCRUM-226 / SCRUM-233
 * Aramis (Senior Developer) - SCRUM-227 / SCRUM-231 / SCRUM-233 / SCRUM-238 (Car Destruction Engine & Durability HUD)
 * Porthos (Senior Developer) - SCRUM-237 (SP340 Ursynów Quick-Teleport Integration)
 */

(function () {
  'use strict';

  // Game state holder
  const Game = {
    canvas: null,
    ctx: null,
    isRunning: false,
    score: 0,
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
      fencingScore: 0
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

      this.isRunning = true;
      requestAnimationFrame(this.loop.bind(this));
      console.log('GTA Warszawa initialized with Car Destruction Engine and Durability HUD');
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

      // 4. Mission Manager Update (if loaded by Athos in Wave 2)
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

      // 4. Draw Mission Waypoint Markers if active (Athos SCRUM-239 hook)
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
        const score = (window.GameEntities && window.GameEntities.player && window.GameEntities.player.fencingScore) || this.score;
        scoreEl.textContent = `${score} pkt`;
      }
    }
  };

  window.Game = Game;

  document.addEventListener('DOMContentLoaded', () => {
    Game.init();
  });
})();
