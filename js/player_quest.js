/**
 * js/player_quest.js
 * GTA 7: Warsaw - Ursynów Pierogi Quest
 *
 * Implements:
 * - Player initialization near SP 340 (Szkoła Podstawowa nr 340)
 * - Movement on foot (WASD / Arrows)
 * - Driving physics & Dragon flight mechanics
 * - Spacebar vehicle hijack / mount / dismount toggle (< 60px proximity check)
 * - Horn / Dragon roar trigger ('H')
 * - Collision detection against Ursynów buildings and map bounds
 * - Pierogarnia Ursynowska shopping & Pierogi quest trading loop (modal interaction, cash deduction, quest milestones)
 */

(function () {
  'use strict';

  // Ensure root namespace
  window.GTA7 = window.GTA7 || {};

  // Global Player State
  window.GTA7.player = window.GTA7.player || {
    x: 400,
    y: 350,
    speed: 3.5,
    angle: 0,
    health: 100,
    cash: 100,
    pierogi: 0,
    targetPierogi: 10,
    pierogiPrice: 15,
    vehicle: null,        // null = on foot, or Vehicle reference
    state: 'on_foot',     // 'on_foot' | 'driving' | 'riding_dragon'
    wantedLevel: 0,
    radius: 14,
    nearPierogarnia: false,
    nearVehiclePrompt: null
  };

  const PLAYER_DEFAULTS = {
    footSpeed: 3.5,
    turnSpeedCar: 0.055,
    turnSpeedDragon: 0.065,
    carAccel: 0.18,
    carBrake: 0.22,
    carFriction: 0.965,
    dragonAccel: 0.22,
    dragonBrake: 0.16,
    dragonFriction: 0.975,
    mountDistance: 65,
    pierogarniaDist: 140
  };

  let modalOpen = false;

  const GTA7_Player = {
    init: function () {
      const p = window.GTA7.player;
      p.x = 420;
      p.y = 380;
      p.angle = 0;
      p.speed = 0;
      p.health = 100;
      p.cash = 100;
      p.pierogi = 0;
      p.targetPierogi = 10;
      p.vehicle = null;
      p.state = 'on_foot';
      p.wantedLevel = 0;

      this.bindControls();
      this.bindModalUI();
      return this;
    },

    bindControls: function () {
      window.addEventListener('keydown', (e) => {
        // Handle Spacebar Mount/Dismount
        if (e.code === 'Space' || e.key === ' ') {
          // Avoid scrolling page
          e.preventDefault();
          this.handleSpacebar();
        }

        // Handle 'H' for Horn or Dragon Roar
        if (e.key === 'h' || e.key === 'H') {
          this.handleHorn();
        }

        // Handle 'E' for Pierogi interaction
        if (e.key === 'e' || e.key === 'E') {
          if (window.GTA7.player.nearPierogarnia && !modalOpen) {
            this.openPierogarniaModal();
          }
        }

        // Handle Escape to close modal
        if (e.key === 'Escape' && modalOpen) {
          this.closePierogarniaModal();
        }
      });
    },

    bindModalUI: function () {
      const btnAction = document.getElementById('btn-dialog-action');
      const btnClose = document.getElementById('btn-dialog-close');

      if (btnAction) {
        btnAction.addEventListener('click', () => {
          this.buyPierogiAction();
        });
      }

      if (btnClose) {
        btnClose.addEventListener('click', () => {
          this.closePierogarniaModal();
        });
      }
    },

    handleHorn: function () {
      const p = window.GTA7.player;
      if (p.state === 'riding_dragon') {
        if (window.GTA7_Sound) {
          window.GTA7_Sound.play('dragon_roar');
        }
        if (p.vehicle) {
          p.vehicle.fireBreathTimer = 1.8;
        }
      } else if (p.state === 'driving') {
        if (window.GTA7_Sound) {
          window.GTA7_Sound.play('horn');
        }
      }
    },

    /**
     * Spacebar vehicle hijack/mount toggle logic
     */
    handleSpacebar: function () {
      const p = window.GTA7.player;
      const vehicles = window.GTA7.vehicles || [];

      // Case 1: Already inside vehicle or on dragon -> DISMOUNT
      if (p.vehicle) {
        const currentVeh = p.vehicle;
        currentVeh.driver = 'npc';
        currentVeh.speed = Math.max(currentVeh.speed * 0.4, 1.5); // slows down

        // Eject player slightly to the side of vehicle
        const sideAngle = currentVeh.angle + Math.PI / 2;
        p.x = currentVeh.x + Math.cos(sideAngle) * 32;
        p.y = currentVeh.y + Math.sin(sideAngle) * 32;
        p.angle = currentVeh.angle;
        p.vehicle = null;
        p.state = 'on_foot';

        if (window.GTA7_Sound) {
          window.GTA7_Sound.play('dismount');
          window.GTA7_Sound.stopEngineLoop();
        }

        this.updateHUDVehicle("Pieszo (SP 340 Ursynów)");
        return;
      }

      // Case 2: On foot -> find closest vehicle within mount distance
      let closestVeh = null;
      let minDist = PLAYER_DEFAULTS.mountDistance;

      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const dist = Math.hypot(v.x - p.x, v.y - p.y);
        if (dist < minDist) {
          minDist = dist;
          closestVeh = v;
        }
      }

      if (closestVeh) {
        // Mount or Hijack vehicle
        closestVeh.driver = 'player';
        p.vehicle = closestVeh;
        p.x = closestVeh.x;
        p.y = closestVeh.y;
        p.angle = closestVeh.angle;

        if (closestVeh.isDragon) {
          p.state = 'riding_dragon';
          if (window.GTA7_Sound) {
            window.GTA7_Sound.play('dragon_roar');
            window.GTA7_Sound.startEngineLoop();
          }
          this.updateHUDVehicle("🔥 " + closestVeh.modelName + " (Smok Ursynowski)");
        } else {
          p.state = 'driving';
          if (window.GTA7_Sound) {
            window.GTA7_Sound.play('mount');
            window.GTA7_Sound.play('engine');
            window.GTA7_Sound.startEngineLoop();
          }
          this.updateHUDVehicle("🚗 " + closestVeh.modelName);
        }
      }
    },

    update: function (keys, dt) {
      const p = window.GTA7.player;
      const step = dt || 0.016;

      if (p.vehicle) {
        this.updateVehicleControls(keys, step);
      } else {
        this.updateFootControls(keys, step);
      }

      // Check boundary constraints
      this.constrainToBounds();

      // Check building collisions if on foot or driving car (dragons fly over roofs!)
      if (p.state !== 'riding_dragon') {
        this.checkBuildingCollisions();
      }

      // Check proximity to Pierogarnia Ursynowska
      this.checkPierogarniaProximity();

      // Check proximity to nearest vehicle to show prompt
      this.checkNearbyVehiclePrompt();
    },

    updateFootControls: function (keys, step) {
      const p = window.GTA7.player;
      let moveX = 0;
      let moveY = 0;

      if (keys['w'] || keys['W'] || keys['ArrowUp']) moveY -= 1;
      if (keys['s'] || keys['S'] || keys['ArrowDown']) moveY += 1;
      if (keys['a'] || keys['A'] || keys['ArrowLeft']) moveX -= 1;
      if (keys['d'] || keys['D'] || keys['ArrowRight']) moveX += 1;

      if (moveX !== 0 || moveY !== 0) {
        const len = Math.hypot(moveX, moveY);
        const normX = moveX / len;
        const normY = moveY / len;

        p.angle = Math.atan2(normY, normX);
        p.x += normX * PLAYER_DEFAULTS.footSpeed;
        p.y += normY * PLAYER_DEFAULTS.footSpeed;
      }
    },

    updateVehicleControls: function (keys, step) {
      const p = window.GTA7.player;
      const veh = p.vehicle;
      if (!veh) return;

      const isDragon = (p.state === 'riding_dragon');
      const accel = isDragon ? PLAYER_DEFAULTS.dragonAccel : PLAYER_DEFAULTS.carAccel;
      const brake = isDragon ? PLAYER_DEFAULTS.dragonBrake : PLAYER_DEFAULTS.carBrake;
      const friction = isDragon ? PLAYER_DEFAULTS.dragonFriction : PLAYER_DEFAULTS.carFriction;
      const turnSpeed = isDragon ? PLAYER_DEFAULTS.turnSpeedDragon : PLAYER_DEFAULTS.turnSpeedCar;
      const maxSpeed = veh.maxSpeed || (isDragon ? 8.5 : 7.0);

      // Steering
      const movingForward = veh.speed >= 0;
      const steerDirection = movingForward ? 1 : -1;

      if (keys['a'] || keys['A'] || keys['ArrowLeft']) {
        veh.angle -= turnSpeed * steerDirection * (Math.abs(veh.speed) > 0.5 ? 1 : Math.abs(veh.speed) * 2);
      }
      if (keys['d'] || keys['D'] || keys['ArrowRight']) {
        veh.angle += turnSpeed * steerDirection * (Math.abs(veh.speed) > 0.5 ? 1 : Math.abs(veh.speed) * 2);
      }

      // Acceleration / Reversing
      if (keys['w'] || keys['W'] || keys['ArrowUp']) {
        veh.speed += accel;
        if (veh.speed > maxSpeed) veh.speed = maxSpeed;
      } else if (keys['s'] || keys['S'] || keys['ArrowDown']) {
        veh.speed -= brake;
        if (veh.speed < -maxSpeed * 0.4) veh.speed = -maxSpeed * 0.4;
      } else {
        veh.speed *= friction;
        if (Math.abs(veh.speed) < 0.05) veh.speed = 0;
      }

      // Update vehicle position
      veh.x += Math.cos(veh.angle) * veh.speed;
      veh.y += Math.sin(veh.angle) * veh.speed;

      // Sync player with vehicle
      p.x = veh.x;
      p.y = veh.y;
      p.angle = veh.angle;

      // Update engine audio pitch
      if (window.GTA7_Sound) {
        window.GTA7_Sound.setEngineSpeed(Math.abs(veh.speed) / maxSpeed);
      }

      // Dragon animation effects
      if (isDragon) {
        veh.wingPhase = (veh.wingPhase || 0) + step * (8 + Math.abs(veh.speed) * 2);
        if (veh.fireBreathTimer > 0) {
          veh.fireBreathTimer -= step;
        }
      }

      // Update vehicle HUD with speed
      const speedKmh = Math.round(Math.abs(veh.speed) * 18);
      const icon = isDragon ? '🔥 ' : '🚗 ';
      this.updateHUDVehicle(icon + veh.modelName + " (" + speedKmh + " km/h)");
    },

    constrainToBounds: function () {
      const p = window.GTA7.player;
      const width = 3200;
      const height = 2400;
      const margin = 20;

      if (p.x < margin) p.x = margin;
      if (p.x > width - margin) p.x = width - margin;
      if (p.y < margin) p.y = margin;
      if (p.y > height - margin) p.y = height - margin;

      if (p.vehicle) {
        p.vehicle.x = p.x;
        p.vehicle.y = p.y;
      }
    },

    checkBuildingCollisions: function () {
      const p = window.GTA7.player;
      if (!window.GTA7_Map) return;

      const buildings = window.GTA7_Map.getBuildings ? window.GTA7_Map.getBuildings() : [];
      const sp = window.GTA7.landmarks ? window.GTA7.landmarks.sp340 : null;
      const pierogi = window.GTA7.landmarks ? window.GTA7.landmarks.pierogarnia : null;

      const obstacles = [...buildings];
      if (sp) obstacles.push(sp);
      if (pierogi) obstacles.push(pierogi);

      const r = p.vehicle ? 18 : 12;

      for (let i = 0; i < obstacles.length; i++) {
        const b = obstacles[i];
        if (b.isPark) continue; // Parks are walkable and drivable

        // AABB vs circle collision
        const nearestX = Math.max(b.x, Math.min(p.x, b.x + b.w));
        const nearestY = Math.max(b.y, Math.min(p.y, b.y + b.h));
        const distX = p.x - nearestX;
        const distY = p.y - nearestY;
        const distance = Math.hypot(distX, distY);

        if (distance < r) {
          // Bounce back
          const overlap = r - distance;
          if (distance > 0.001) {
            p.x += (distX / distance) * overlap;
            p.y += (distY / distance) * overlap;
          } else {
            p.x -= 3;
            p.y -= 3;
          }

          if (p.vehicle) {
            p.vehicle.speed = -p.vehicle.speed * 0.4;
            p.vehicle.x = p.x;
            p.vehicle.y = p.y;
          }
        }
      }
    },

    checkPierogarniaProximity: function () {
      const p = window.GTA7.player;
      const pierogiShop = window.GTA7.landmarks ? window.GTA7.landmarks.pierogarnia : null;
      if (!pierogiShop) return;

      const centerX = pierogiShop.x + pierogiShop.w / 2;
      const centerY = pierogiShop.y + pierogiShop.h / 2;
      const dist = Math.hypot(p.x - centerX, p.y - centerY);

      p.nearPierogarnia = (dist < PLAYER_DEFAULTS.pierogarniaDist);

      const missionElem = document.getElementById('hud-mission');
      if (missionElem) {
        if (p.pierogi >= p.targetPierogi) {
          missionElem.textContent = "🏆 MISJA ZALICZONA: Król Pierogów z Ursynowa! (10/10 zjedzone)";
          missionElem.style.borderLeftColor = "#2ecc71";
        } else if (p.nearPierogarnia) {
          missionElem.textContent = "🥟 Jesteś pod Pierogarnią! Wciśnij [E], aby zamówić pierogi!";
          missionElem.style.borderLeftColor = "#f1c40f";
        } else if (p.state === 'riding_dragon') {
          missionElem.textContent = "🔥 Leci smok nad Ursynowem! Dotrzyj na Cynamonową po pierogi!";
          missionElem.style.borderLeftColor = "#e74c3c";
        } else {
          missionElem.textContent = "Misja: Dotrzyj do Pierogarni Ursynowskiej (ul. Cynamonowa) i zjedz 10 pierogów!";
          missionElem.style.borderLeftColor = "#3498db";
        }
      }
    },

    checkNearbyVehiclePrompt: function () {
      const p = window.GTA7.player;
      if (p.vehicle) {
        p.nearVehiclePrompt = null;
        return;
      }

      const vehicles = window.GTA7.vehicles || [];
      let closest = null;
      let minDist = PLAYER_DEFAULTS.mountDistance;

      for (let i = 0; i < vehicles.length; i++) {
        const v = vehicles[i];
        const dist = Math.hypot(v.x - p.x, v.y - p.y);
        if (dist < minDist) {
          minDist = dist;
          closest = v;
        }
      }

      p.nearVehiclePrompt = closest;
    },

    openPierogarniaModal: function () {
      const modal = document.getElementById('dialog-modal');
      const title = document.getElementById('dialog-title');
      const msg = document.getElementById('dialog-message');
      const btn = document.getElementById('btn-dialog-action');

      if (!modal) return;
      modalOpen = true;

      const p = window.GTA7.player;
      if (p.pierogi >= p.targetPierogi) {
        title.textContent = "🎉 Uczta Króla Ursynowa!";
        msg.textContent = "Zjadłeś już komplet 10 porcji gorących pierogów ze skwarkami! Otrzymujesz tytuł Honorowego Mieszkańca SP 340 i darmowy bilet na smoka!";
        if (btn) btn.style.display = 'none';
      } else {
        title.textContent = "🥟 Pierogarnia Ursynowska - Menu";
        msg.textContent = "Pani Basia serwuje domowe pierogi ruskie z cebulką i skwarkami! 1 porcja = " + p.pierogiPrice + " PLN. Masz w kieszeni: " + p.cash + " PLN.";
        if (btn) {
          btn.style.display = 'inline-block';
          btn.textContent = "Kup porcję (15 PLN)";
        }
      }

      modal.classList.add('visible');
    },

    closePierogarniaModal: function () {
      const modal = document.getElementById('dialog-modal');
      if (modal) {
        modal.classList.remove('visible');
      }
      modalOpen = false;
    },

    buyPierogiAction: function () {
      const p = window.GTA7.player;

      if (p.cash >= p.pierogiPrice && p.pierogi < p.targetPierogi) {
        p.cash -= p.pierogiPrice;
        p.pierogi += 1;

        if (window.GTA7_Sound) {
          window.GTA7_Sound.play('buy_pierogi');
        }

        // Wanted level slight fun bump or reduce wanted
        this.updateHUD();

        const msg = document.getElementById('dialog-message');
        if (msg) {
          if (p.pierogi >= p.targetPierogi) {
            msg.textContent = "🥟 Pyszne! Właśnie zjadłeś 10. porcję! Jesteś legendą Ursynowa!";
            const btn = document.getElementById('btn-dialog-action');
            if (btn) btn.style.display = 'none';
          } else {
            msg.textContent = "Mniam! Gorące pierogi ze skwarkami zjedzone! (" + p.pierogi + " / " + p.targetPierogi + "). Zostało: " + p.cash + " PLN.";
          }
        }
      } else if (p.cash < p.pierogiPrice) {
        const msg = document.getElementById('dialog-message');
        if (msg) {
          msg.textContent = "Brak gotówki! Potrzebujesz 15 PLN na pierogi. Zostało Ci " + p.cash + " PLN.";
        }
      }
    },

    updateHUD: function () {
      const p = window.GTA7.player;
      const cashElem = document.getElementById('hud-cash');
      const pierogiElem = document.getElementById('hud-pierogi');

      if (cashElem) {
        cashElem.textContent = p.cash + " PLN";
      }

      if (pierogiElem) {
        pierogiElem.textContent = "🥟 Pierogi: " + p.pierogi + " / " + p.targetPierogi;
      }
    },

    updateHUDVehicle: function (text) {
      const vehElem = document.getElementById('hud-vehicle');
      if (vehElem) {
        vehElem.textContent = text;
      }
    },

    render: function (ctx, camera) {
      if (!ctx) return;
      const p = window.GTA7.player;
      const camX = camera ? camera.x : 0;
      const camY = camera ? camera.y : 0;

      ctx.save();
      ctx.translate(-camX, -camY);

      // If riding dragon or in car, player is inside vehicle; draw subtle driver silhouette or rider
      if (p.state === 'riding_dragon') {
        // Draw rider atop dragon
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        // Dragon Rider (CJ / Warsaw hero with red cap)
        ctx.fillStyle = '#2c3e50';
        ctx.beginPath();
        ctx.arc(-2, 0, 7, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e74c3c'; // Red Warsaw Cap
        ctx.beginPath();
        ctx.arc(-1, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.state === 'on_foot') {
        // Draw Player on Foot
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);

        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(2, 3, 10, 8, 0, 0, Math.PI * 2);
        ctx.fill();

        // Legs / Shoes
        ctx.fillStyle = '#1e272e';
        ctx.fillRect(-6, -7, 12, 4);
        ctx.fillRect(-6, 3, 12, 4);

        // Torso / Leather Warsaw Jacket
        ctx.fillStyle = '#2980b9';
        ctx.beginPath();
        ctx.roundRect(-8, -9, 16, 18, [4, 4, 4, 4]);
        ctx.fill();

        // Arms / Hands
        ctx.fillStyle = '#f39c12';
        ctx.beginPath();
        ctx.arc(4, -8, 3.5, 0, Math.PI * 2);
        ctx.arc(4, 8, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // Head with classic Warsaw baseball cap
        ctx.fillStyle = '#f1c40f'; // Skin tone / hair
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#e74c3c'; // Red Cap
        ctx.beginPath();
        ctx.arc(1, 0, 5, -Math.PI / 2, Math.PI / 2);
        ctx.fill();
        ctx.fillRect(1, -4, 4, 8); // Visor pointing forward

        ctx.restore();

        // Floating Prompt if near vehicle or dragon
        if (p.nearVehiclePrompt) {
          const v = p.nearVehiclePrompt;
          ctx.save();
          ctx.fillStyle = '#f1c40f';
          ctx.font = 'bold 11px monospace';
          ctx.textAlign = 'center';
          const promptText = v.isDragon ? "[SPACE] Dosądź smoka!" : "[SPACE] Wsiądź do auta!";
          ctx.fillText(promptText, p.x, p.y - 24);
          ctx.restore();
        }

        // Floating Prompt if near Pierogarnia
        if (p.nearPierogarnia) {
          ctx.save();
          ctx.fillStyle = '#2ecc71';
          ctx.font = 'bold 12px monospace';
          ctx.textAlign = 'center';
          ctx.fillText("🥟 [E] ZAMÓW PIEROGI! 🥟", p.x, p.y - 38);
          ctx.restore();
        }
      }

      ctx.restore();
    }
  };

  // Expose to window
  window.GTA7_Player = GTA7_Player;

})();
