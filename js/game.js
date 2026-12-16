/**
 * GTA Warszawa - D'Artagnan Ursynów Edition
 * Main Game Loop, Input Controller & HUD Management
 * Athos (Senior Developer) - SCRUM-221 / SCRUM-226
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
      // Mapping for WASD
      KeyW: false,
      KeyS: false,
      KeyA: false,
      KeyD: false
    },

    // Normalized directional access for entities
    inputState: {
      up: false,
      down: false,
      left: false,
      right: false,
      space: false
    },

    // Fallback entities when Wave 2 (Aramis) hasn't arrived yet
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

      // Initialize map if available
      if (window.WarsawMap && typeof window.WarsawMap.init === 'function') {
        window.WarsawMap.init();
      }

      // Initialize TrafficEngine if available
      if (window.TrafficEngine && typeof window.TrafficEngine.init === 'function') {
        window.TrafficEngine.init(window.WarsawMap);
      }

      this.isRunning = true;
      requestAnimationFrame(this.loop.bind(this));
      console.log('GTA Warszawa initialized successfully');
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

          // Trigger enter/exit action on space press
          if (window.GameEntities && typeof window.GameEntities.toggleCarEntry === 'function') {
            window.GameEntities.toggleCarEntry(window.TrafficEngine);
          } else {
            // Local fallback simulation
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

    // Main animation loop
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
        if (window.GameEntities.car && typeof window.GameEntities.car.update === 'function') {
          window.GameEntities.car.update(this.inputState, window.WarsawMap);
        }
      } else {
        // Fallback updates until Aramis pushes SCRUM-223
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

      // 2. Traffic Engine Update (SCRUM-226)
      if (window.TrafficEngine && typeof window.TrafficEngine.update === 'function') {
        const playerCar = (window.GameEntities && window.GameEntities.car) ? window.GameEntities.car : null;
        window.TrafficEngine.update(0.016, window.WarsawMap, playerCar);
      }

      // 3. Camera Update
      const target = this.getActiveTarget();
      if (window.WarsawMap && window.WarsawMap.camera && typeof window.WarsawMap.camera.update === 'function') {
        window.WarsawMap.camera.update(target.x, target.y);
      }

      // 4. HUD Updates
      this.updateHUD(target);
    },

    getActiveTarget: function () {
      if (window.GameEntities) {
        if (window.GameEntities.player && window.GameEntities.player.inCar && window.GameEntities.car) {
          return window.GameEntities.car;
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
        // Fallback grid if map is loading
        this.drawFallbackMap(ctx, camera);
      }

      // 2. Draw Traffic Engine NPC Vehicles (SCRUM-226)
      if (window.TrafficEngine && typeof window.TrafficEngine.draw === 'function') {
        window.TrafficEngine.draw(ctx, camera);
      }

      // 3. Draw Entities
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
    },

    drawFallbackMap: function (ctx, camera) {
      // Background ground
      ctx.fillStyle = '#2f3542';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

      // Grid pattern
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

      // Road mock
      ctx.fillStyle = '#1e272e';
      const roadScreenY = 1850 - (camera.y || 0);
      if (roadScreenY > -100 && roadScreenY < this.canvas.height + 100) {
        ctx.fillRect(0, roadScreenY, this.canvas.width, 100);
        ctx.strokeStyle = '#f1c40f';
        ctx.setLineDash([20, 15]);
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, roadScreenY + 50);
        ctx.lineTo(this.canvas.width, roadScreenY + 50);
        ctx.stroke();
        ctx.setLineDash([]);
      }
    },

    drawFallbackEntities: function (ctx, camera) {
      const camX = camera.x || 0;
      const camY = camera.y || 0;

      // Draw car
      const car = this.fallbackCar;
      const carScreenX = car.x - camX;
      const carScreenY = car.y - camY;

      ctx.save();
      ctx.translate(carScreenX, carScreenY);
      ctx.rotate(car.angle);

      ctx.fillStyle = '#e74c3c';
      ctx.fillRect(-22, -12, 44, 24);
      ctx.fillStyle = '#2c3e50';
      ctx.fillRect(-8, -9, 18, 18);
      ctx.fillStyle = '#f1c40f';
      ctx.fillRect(20, -10, 4, 6);
      ctx.fillRect(20, 4, 4, 6);

      ctx.restore();

      // Draw player if not in car
      if (!this.fallbackPlayer.inCar) {
        const player = this.fallbackPlayer;
        const pScreenX = player.x - camX;
        const pScreenY = player.y - camY;

        ctx.save();
        ctx.translate(pScreenX, pScreenY);
        ctx.rotate(player.angle);

        // White fencing jacket
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#0984e3';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Fencing sword (épée)
        ctx.strokeStyle = '#dfe6e9';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(8, 4);
        ctx.lineTo(26, 4);
        ctx.stroke();

        ctx.restore();
      }
    },

    updateHUD: function (activeEntity) {
      // Speedometer
      const speedKmH = Math.round(Math.abs(activeEntity.speed || 0) * 16);
      const speedEl = document.getElementById('speedometer');
      if (speedEl) {
        speedEl.textContent = `${speedKmH} km/h`;
      }

      // District label
      const districtEl = document.getElementById('district-label');
      if (districtEl) {
        if (window.WarsawMap && typeof window.WarsawMap.getDistrict === 'function') {
          districtEl.textContent = window.WarsawMap.getDistrict(activeEntity.x, activeEntity.y);
        } else {
          // Dynamic fallback based on y coord
          if (activeEntity.y > 1500) {
            districtEl.textContent = 'Ursynów (KEN)';
          } else if (activeEntity.y > 800) {
            districtEl.textContent = 'Mokotów';
          } else {
            districtEl.textContent = 'Śródmieście (PKiN)';
          }
        }
      }

      // Status Mode text
      const statusModeEl = document.getElementById('status-mode');
      if (statusModeEl) {
        const inCar = window.GameEntities && window.GameEntities.player ?
          window.GameEntities.player.inCar : this.fallbackPlayer.inCar;

        if (inCar) {
          statusModeEl.textContent = 'W aucie: Syrena Sport / Polonez';
          statusModeEl.style.color = '#34d399';
        } else {
          statusModeEl.textContent = "Pieszo: Szermierz D'Artagnan";
          statusModeEl.style.color = '#facc15';
        }
      }

      // Score counter
      const scoreEl = document.getElementById('score-counter');
      if (scoreEl) {
        const score = (window.GameEntities && window.GameEntities.player && window.GameEntities.player.fencingScore) || this.score;
        scoreEl.textContent = `${score} pkt`;
      }
    }
  };

  // Expose global Game contract
  window.Game = Game;

  // Start on DOM ready
  document.addEventListener('DOMContentLoaded', () => {
    Game.init();
  });
})();
