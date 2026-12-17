/**
 * js/main.js
 * GTA 7: Warsaw - Ursynów Pierogi Quest
 *
 * Implements:
 * - Primary Game Loop (requestAnimationFrame, dt calculation)
 * - Camera follow orchestrator (smooth interpolation centering player on canvas)
 * - Input state tracking (WASD, Arrow keys)
 * - Minimap radar rendering (drawing player, SP 340, Pierogarnia, and dragons)
 * - System coordination between Map, Traffic, Player, Quest, and Audio
 */

(function () {
  'use strict';

  // Global state container
  window.GTA7 = window.GTA7 || {};
  window.GTA7.camera = window.GTA7.camera || { x: 0, y: 0 };

  const keys = {};
  let lastTime = performance.now();
  let gameCanvas = null;
  let gameCtx = null;
  let minimapCanvas = null;
  let minimapCtx = null;

  /**
   * Initialize game canvas and input handlers
   */
  function initGame() {
    gameCanvas = document.getElementById('game-canvas');
    if (gameCanvas) {
      gameCtx = gameCanvas.getContext('2d');
      window.GTA7.canvas = gameCanvas;
      window.GTA7.ctx = gameCtx;
    }

    minimapCanvas = document.getElementById('minimap-canvas');
    if (minimapCanvas) {
      minimapCtx = minimapCanvas.getContext('2d');
    }

    // Initialize subsystems
    if (window.GTA7_Sound && window.GTA7_Sound.init) {
      window.GTA7_Sound.init();
    }

    if (window.GTA7_Map && window.GTA7_Map.init) {
      window.GTA7_Map.init(3200, 2400);
    }

    if (window.GTA7_Traffic && window.GTA7_Traffic.init) {
      window.GTA7_Traffic.init(24);
    }

    if (window.GTA7_Player && window.GTA7_Player.init) {
      window.GTA7_Player.init();
    }

    // Input listeners
    window.addEventListener('keydown', (e) => {
      keys[e.key] = true;
      keys[e.code] = true;
    });

    window.addEventListener('keyup', (e) => {
      keys[e.key] = false;
      keys[e.code] = false;
    });

    // Start main game loop
    lastTime = performance.now();
    requestAnimationFrame(gameLoop);
  }

  /**
   * Main game loop
   */
  function gameLoop(currentTime) {
    const dt = Math.min((currentTime - lastTime) / 1000, 0.1);
    lastTime = currentTime;

    update(dt);
    render();

    requestAnimationFrame(gameLoop);
  }

  /**
   * Logic update cycle
   */
  function update(dt) {
    // 1. Update Player movement and quest status
    if (window.GTA7_Player && window.GTA7_Player.update) {
      window.GTA7_Player.update(keys, dt);
    }

    // 2. Update NPC traffic and dragon wing flapping / breathing
    if (window.GTA7_Traffic && window.GTA7_Traffic.update) {
      window.GTA7_Traffic.update(dt);
    }

    // 3. Smooth Camera Follow
    updateCamera();
  }

  /**
   * Smoothly interpolates camera towards player position
   */
  function updateCamera() {
    if (!gameCanvas) return;
    const player = window.GTA7.player;
    if (!player) return;

    const targetCamX = player.x - gameCanvas.width / 2;
    const targetCamY = player.y - gameCanvas.height / 2;

    const lerpFactor = 0.12;
    window.GTA7.camera.x += (targetCamX - window.GTA7.camera.x) * lerpFactor;
    window.GTA7.camera.y += (targetCamY - window.GTA7.camera.y) * lerpFactor;
  }

  /**
   * Master render cycle
   */
  function render() {
    if (!gameCtx || !gameCanvas) return;

    // Clear canvas
    gameCtx.clearRect(0, 0, gameCanvas.width, gameCanvas.height);

    const camera = window.GTA7.camera;

    // 1. Render Map (Roads, Buildings, SP 340, Pierogarnia, Trees)
    if (window.GTA7_Map && window.GTA7_Map.render) {
      window.GTA7_Map.render(gameCtx, camera);
    }

    // 2. Render Traffic (Luxury cars, Ursynów Dragons)
    if (window.GTA7_Traffic && window.GTA7_Traffic.render) {
      window.GTA7_Traffic.render(gameCtx, camera);
    }

    // 3. Render Player (On foot / dragon rider)
    if (window.GTA7_Player && window.GTA7_Player.render) {
      window.GTA7_Player.render(gameCtx, camera);
    }

    // 4. Render Minimap Radar
    renderMinimap();
  }

  /**
   * Render Retro GTA Minimap Radar
   */
  function renderMinimap() {
    if (!minimapCtx || !minimapCanvas) return;

    const mw = minimapCanvas.width;
    const mh = minimapCanvas.height;
    const player = window.GTA7.player;
    if (!player) return;

    // Clear minimap background
    minimapCtx.fillStyle = '#0f141d';
    minimapCtx.fillRect(0, 0, mw, mh);

    // Map dimensions
    const mapW = 3200;
    const mapH = 2400;

    // Radar radius in world coordinates
    const radarRange = 600;
    const scale = (mw / 2) / radarRange;

    minimapCtx.save();
    // Center radar on player
    minimapCtx.translate(mw / 2, mh / 2);

    // Radar circular clip
    minimapCtx.beginPath();
    minimapCtx.arc(0, 0, mw / 2 - 4, 0, Math.PI * 2);
    minimapCtx.clip();

    // Draw Roads on radar
    if (window.GTA7_Map && window.GTA7_Map.getRoads) {
      const roads = window.GTA7_Map.getRoads();
      minimapCtx.fillStyle = '#34495e';
      roads.forEach(r => {
        const rx = (r.x - player.x) * scale;
        const ry = (r.y - player.y) * scale;
        const rw = r.w * scale;
        const rh = r.h * scale;
        minimapCtx.fillRect(rx, ry, rw, rh);
      });
    }

    // Draw SP 340 blip (Blue)
    const sp = window.GTA7.landmarks ? window.GTA7.landmarks.sp340 : null;
    if (sp) {
      const spX = (sp.x + sp.w / 2 - player.x) * scale;
      const spY = (sp.y + sp.h / 2 - player.y) * scale;
      minimapCtx.fillStyle = '#3498db';
      minimapCtx.beginPath();
      minimapCtx.arc(spX, spY, 5, 0, Math.PI * 2);
      minimapCtx.fill();
    }

    // Draw Pierogarnia blip (Golden Yellow - pulsing)
    const pierogi = window.GTA7.landmarks ? window.GTA7.landmarks.pierogarnia : null;
    if (pierogi) {
      const pgX = (pierogi.x + pierogi.w / 2 - player.x) * scale;
      const pgY = (pierogi.y + pierogi.h / 2 - player.y) * scale;
      const pulse = 5 + Math.sin(performance.now() * 0.006) * 1.8;
      minimapCtx.fillStyle = '#f1c40f';
      minimapCtx.beginPath();
      minimapCtx.arc(pgX, pgY, pulse, 0, Math.PI * 2);
      minimapCtx.fill();
    }

    // Draw Dragons (Red blips with fire glow) and Cars (Grey blips)
    const vehicles = window.GTA7.vehicles || [];
    vehicles.forEach(v => {
      if (v === player.vehicle) return;
      const vx = (v.x - player.x) * scale;
      const vy = (v.y - player.y) * scale;

      if (v.isDragon) {
        minimapCtx.fillStyle = '#e74c3c';
        minimapCtx.beginPath();
        minimapCtx.arc(vx, vy, 4, 0, Math.PI * 2);
        minimapCtx.fill();
      } else {
        minimapCtx.fillStyle = '#95a5a6';
        minimapCtx.fillRect(vx - 2, vy - 2, 4, 4);
      }
    });

    // Draw Player Blip in Center (White arrow pointing in player.angle)
    minimapCtx.save();
    minimapCtx.rotate(player.angle);
    minimapCtx.fillStyle = '#ffffff';
    minimapCtx.beginPath();
    minimapCtx.moveTo(6, 0);
    minimapCtx.lineTo(-5, -4);
    minimapCtx.lineTo(-3, 0);
    minimapCtx.lineTo(-5, 4);
    minimapCtx.closePath();
    minimapCtx.fill();
    minimapCtx.restore();

    minimapCtx.restore();

    // Radar crosshairs & outer ring
    minimapCtx.strokeStyle = 'rgba(52, 152, 219, 0.4)';
    minimapCtx.lineWidth = 1;
    minimapCtx.beginPath();
    minimapCtx.arc(mw / 2, mh / 2, mw / 2 - 8, 0, Math.PI * 2);
    minimapCtx.arc(mw / 2, mh / 2, mw / 4, 0, Math.PI * 2);
    minimapCtx.moveTo(mw / 2, 8);
    minimapCtx.lineTo(mw / 2, mh - 8);
    minimapCtx.moveTo(8, mh / 2);
    minimapCtx.lineTo(mw - 8, mh / 2);
    minimapCtx.stroke();
  }

  // DOM Content Loaded entry point
  document.addEventListener('DOMContentLoaded', () => {
    initGame();
  });

})();
