/**
 * js/entities.js - Fencing Swordsman D'Artagnan & Multi-Vehicle Hijacking System
 * GTA Warszawa (D'Artagnan Ursynów) - Sprint 2.0 / Sprint 3.0 Retro Edition (SCRUM-231 & SCRUM-235)
 *
 * Implements: window.GameEntities contract specified in DESIGN.md:
 * - player: { x, y, angle, speed, inCar: boolean, fencingScore: number, draw(ctx, camera), update(keys, map) }
 *   - Fencing uniform: authentic white jacket, protective mask with mesh, fencing épée with guard,
 *     and authentic D'Artagnan Ursynów shoulder badge/crest.
 * - car: Default Syrena Sport car entity (backward compatible with Sprint 1).
 * - currentVehicle: Reference to currently driven vehicle (Syrena Sport or hijacked NPC vehicle).
 * - vehiclePresets: Distinct driving physics per Polish classic model:
 *     - syrena: Syrena Sport (lightweight, high top speed, agile sports handling)
 *     - maluch: Fiat 126p (compact, snappy turns, lower top speed, low weight)
 *     - polonez: FSO Polonez Caro (heavy sedan, steady cruising, balanced drift)
 *     - nysa: Nysa 522 (minibus van, high inertia, wider turn radius, sturdy durability)
 *     - fiat125p: Fiat 125p Duży Fiat (classic cruiser, solid acceleration, classic RWD)
 * - toggleCarEntry(trafficEngine): Space key handler for entering/hijacking nearest stopped vehicle or exiting safely.
 */

(function () {
  'use strict';

  var VEHICLE_PRESETS = {
    syrena: {
      id: 'syrena',
      name: 'Syrena Sport',
      modelName: 'Syrena Sport (Warszawski Prototyp)',
      shortName: 'Syrena Sport',
      maxSpeed: 8.5,
      acceleration: 0.32,
      braking: 0.45,
      reverseMaxSpeed: 3.0,
      friction: 0.94,
      turnSpeed: 0.048,
      handlingLabel: 'Sportowy (Zwinny)',
      driveType: 'RWD / Sport',
      vmaxKmH: '136 km/h',
      length: 52,
      width: 28,
      radius: 20,
      color: '#c0392b'
    },
    maluch: {
      id: 'maluch',
      name: 'Fiat 126p (Maluch)',
      modelName: 'Fiat 126p Maluch',
      shortName: 'Fiat 126p',
      maxSpeed: 5.8,
      acceleration: 0.22,
      braking: 0.38,
      reverseMaxSpeed: 2.2,
      friction: 0.92,
      turnSpeed: 0.062, // Very snappy turning
      handlingLabel: 'Superzwrotny',
      driveType: 'RWD / Tylny silnik',
      vmaxKmH: '92 km/h',
      length: 36,
      width: 22,
      radius: 14,
      color: '#f39c12'
    },
    polonez: {
      id: 'polonez',
      name: 'FSO Polonez Caro',
      modelName: 'FSO Polonez Caro 1.6',
      shortName: 'Polonez',
      maxSpeed: 7.8,
      acceleration: 0.28,
      braking: 0.42,
      reverseMaxSpeed: 2.8,
      friction: 0.93,
      turnSpeed: 0.042,
      handlingLabel: 'Stabilny (Masywny)',
      driveType: 'RWD / Sedan',
      vmaxKmH: '125 km/h',
      length: 48,
      width: 26,
      radius: 18,
      color: '#2c3e50'
    },
    nysa: {
      id: 'nysa',
      name: 'Nysa 522',
      modelName: 'Nysa 522 Mikrobus',
      shortName: 'Nysa 522',
      maxSpeed: 6.2,
      acceleration: 0.20,
      braking: 0.36,
      reverseMaxSpeed: 2.4,
      friction: 0.91,
      turnSpeed: 0.035, // High inertia van
      handlingLabel: 'Inercyjny (Mikrobus)',
      driveType: 'RWD / Furgon',
      vmaxKmH: '98 km/h',
      length: 54,
      width: 28,
      radius: 20,
      color: '#2980b9'
    },
    fiat125p: {
      id: 'fiat125p',
      name: 'Fiat 125p (Duży Fiat)',
      modelName: 'Polski Fiat 125p 1500',
      shortName: 'Fiat 125p',
      maxSpeed: 7.4,
      acceleration: 0.26,
      braking: 0.40,
      reverseMaxSpeed: 2.6,
      friction: 0.93,
      turnSpeed: 0.044,
      handlingLabel: 'Klasyczny RWD',
      driveType: 'RWD / Klasyk',
      vmaxKmH: '118 km/h',
      length: 46,
      width: 26,
      radius: 18,
      color: '#f1c40f'
    }
  };

  var GameEntities = {
    vehiclePresets: VEHICLE_PRESETS,
    currentVehicle: null, // Points to whichever car D'Artagnan is currently driving

    // Swordsman D'Artagnan of Ursynów
    player: {
      x: 670,
      y: 1890,
      angle: -Math.PI / 2, // Facing North towards KEN and Centrum
      speed: 0,
      maxSpeed: 3.2,
      acceleration: 0.25,
      friction: 0.88,
      turnSpeed: 0.08,
      radius: 14,
      inCar: false,
      fencingScore: 100,
      stepPhase: 0,
      thrustCooldown: 0,

      update: function (inputState, map) {
        if (this.inCar) {
          // Player is inside active car; position locked to currentVehicle
          var activeCar = GameEntities.currentVehicle || GameEntities.car;
          if (activeCar) {
            this.x = activeCar.x;
            this.y = activeCar.y;
            this.angle = activeCar.angle;
            this.speed = activeCar.speed;
          }
          return;
        }

        var keys = inputState || {};

        // Turning / Rotation
        if (keys.left) {
          this.angle -= this.turnSpeed;
        }
        if (keys.right) {
          this.angle += this.turnSpeed;
        }

        // Acceleration & Reverse (fencing advance & retreat)
        if (keys.up) {
          this.speed = Math.min(this.speed + this.acceleration, this.maxSpeed);
          this.stepPhase += 0.25;
        } else if (keys.down) {
          this.speed = Math.max(this.speed - this.acceleration * 0.8, -this.maxSpeed * 0.6);
          this.stepPhase += 0.2;
        } else {
          // Natural footing friction
          this.speed *= this.friction;
          if (Math.abs(this.speed) < 0.02) this.speed = 0;
        }

        // Calculate potential new position
        var nextX = this.x + Math.cos(this.angle) * this.speed;
        var nextY = this.y + Math.sin(this.angle) * this.speed;

        // Collision check with Warsaw Map buildings & water
        if (map && typeof map.checkCollision === 'function') {
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            // Slide along X if possible
            if (!map.checkCollision(nextX, this.y, this.radius)) {
              this.x = nextX;
            } else if (!map.checkCollision(this.x, nextY, this.radius)) {
              this.y = nextY;
            } else {
              this.speed = 0;
            }
          }
        } else {
          this.x = nextX;
          this.y = nextY;
        }

        // Thrust épée sword animation cadence
        if (this.thrustCooldown > 0) {
          this.thrustCooldown--;
        }
      },

      draw: function (ctx, camera) {
        if (this.inCar) {
          // Player is seated inside vehicle, rendered inside car graphics
          return;
        }

        var cam = camera || { x: 0, y: 0 };
        var screenX = this.x - (cam.x || 0);
        var screenY = this.y - (cam.y || 0);

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(this.angle);

        // 1. Shadow underneath the swordsman
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.ellipse(0, 3, 14, 10, 0, 0, Math.PI * 2);
        ctx.fill();

        // 2. Fencing shoes (breeches & white socks)
        var legOffset = Math.sin(this.stepPhase) * 4;
        ctx.fillStyle = '#ffffff';
        // Left foot
        ctx.fillRect(-8, -12 + legOffset, 6, 7);
        // Right foot
        ctx.fillRect(-8, 5 - legOffset, 6, 7);
        // Black fencing sneakers soles
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-9, -12 + legOffset, 2, 7);
        ctx.fillRect(-9, 5 - legOffset, 2, 7);

        // 3. Fencing Jacket / Plastron (White uniform)
        ctx.fillStyle = '#f8f9fa';
        ctx.strokeStyle = '#dcdde1';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.ellipse(0, 0, 11, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Jacket zipper / asymmetrical fencing closure line
        ctx.strokeStyle = '#b2bec3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(6, -6);
        ctx.stroke();

        // 4. D'Artagnan Ursynów Shoulder Badge / Crest on left shoulder
        ctx.save();
        ctx.translate(-2, -9);
        // Blue badge shield
        ctx.fillStyle = '#0984e3';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        // Golden trim
        ctx.strokeStyle = '#f1c40f';
        ctx.lineWidth = 1;
        ctx.stroke();
        // Gold emblem / letter "D" for D'Artagnan
        ctx.fillStyle = '#f1c40f';
        ctx.font = 'bold 5px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('D', 0, 0.5);
        ctx.restore();

        // Polish flag pin on right chest
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1, 4, 4, 2);
        ctx.fillStyle = '#d63031';
        ctx.fillRect(1, 6, 4, 2);

        // 5. Fencing Mask (Kask szermierczy)
        ctx.fillStyle = '#2d3436';
        ctx.beginPath();
        ctx.arc(4, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        // Wire mesh detail
        ctx.strokeStyle = '#636e72';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(3, -4);
        ctx.lineTo(7, 4);
        ctx.moveTo(3, 4);
        ctx.lineTo(7, -4);
        ctx.stroke();
        // Protective white neck bib (1600N standard)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(1, 0, 6, Math.PI * 0.5, Math.PI * 1.5);
        ctx.fill();
        ctx.strokeStyle = '#0984e3';
        ctx.lineWidth = 1;
        ctx.stroke();

        // 6. Fencing Weapon: Épée (Szpada) in right hand
        ctx.save();
        ctx.translate(6, 6);

        // Hand glove (white leather)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        // Bell guard (kosz szpady / coquille)
        ctx.fillStyle = '#bdc3c7';
        ctx.beginPath();
        ctx.arc(3, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7f8c8d';
        ctx.lineWidth = 1;
        ctx.stroke();

        // Blade (stalowa klinga szpady)
        ctx.strokeStyle = '#ecf0f1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(28, 0);
        ctx.stroke();

        // Weapon tip (pointe d'arrêt / sensor punktowy)
        ctx.fillStyle = '#d63031';
        ctx.beginPath();
        ctx.arc(28, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();

        ctx.restore();
      }
    },

    // Default Sports Car: Polish Syrena Sport / Warsaw Street Racer
    car: {
      id: 'syrena',
      model: 'syrena',
      modelName: 'Syrena Sport',
      shortName: 'Syrena Sport',
      x: 740,
      y: 1890,
      angle: -Math.PI / 2, // Facing North
      speed: 0,
      maxSpeed: 8.5,
      acceleration: 0.32,
      braking: 0.45,
      reverseMaxSpeed: 3.0,
      friction: 0.94,
      driftFriction: 0.88,
      turnSpeed: 0.048,
      handlingLabel: 'Sportowy (Zwinny)',
      driveType: 'RWD / Sport',
      vmaxKmH: '136 km/h',
      length: 52,
      width: 28,
      radius: 20,
      isOccupied: false,
      color: '#c0392b',
      skidMarks: [],

      update: function (inputState, map) {
        var keys = inputState || {};

        if (this.isOccupied) {
          var speedRatio = Math.abs(this.speed) / (this.maxSpeed || 8.5);
          var effectiveTurn = this.turnSpeed * (0.6 + 0.4 * Math.min(speedRatio * 1.5, 1));

          if (keys.left) {
            this.angle -= (this.speed >= 0 ? 1 : -1) * effectiveTurn;
          }
          if (keys.right) {
            this.angle += (this.speed >= 0 ? 1 : -1) * effectiveTurn;
          }

          // Acceleration & Braking / Reverse
          if (keys.up) {
            this.speed = Math.min(this.speed + this.acceleration, this.maxSpeed);
          } else if (keys.down) {
            if (this.speed > 0.3) {
              this.speed = Math.max(this.speed - this.braking, 0);
            } else {
              this.speed = Math.max(this.speed - this.acceleration * 0.7, -this.reverseMaxSpeed);
            }
          } else {
            this.speed *= this.friction;
            if (Math.abs(this.speed) < 0.05) this.speed = 0;
          }
        } else {
          this.speed *= 0.85;
          if (Math.abs(this.speed) < 0.05) this.speed = 0;
        }

        // Apply movement physics
        var nextX = this.x + Math.cos(this.angle) * this.speed;
        var nextY = this.y + Math.sin(this.angle) * this.speed;

        if (map && typeof map.checkCollision === 'function') {
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            this.speed = -this.speed * 0.35;
          }
        } else {
          this.x = nextX;
          this.y = nextY;
        }

        if (this.isOccupied && GameEntities.player) {
          GameEntities.player.x = this.x;
          GameEntities.player.y = this.y;
          GameEntities.player.angle = this.angle;
          GameEntities.player.speed = this.speed;
        }
      },

      draw: function (ctx, camera) {
        var cam = camera || { x: 0, y: 0 };
        var screenX = this.x - (cam.x || 0);
        var screenY = this.y - (cam.y || 0);

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(this.angle);

        // 1. Vehicle Drop Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-26, -14, 54, 30, 8);
        } else {
          ctx.rect(-26, -14, 54, 30);
        }
        ctx.fill();

        // 2. Wheels / Wide Racing Tires
        ctx.fillStyle = '#111111';
        ctx.fillRect(12, -15, 11, 4);
        ctx.fillRect(12, 11, 11, 4);
        ctx.fillRect(-20, -15, 11, 4);
        ctx.fillRect(-20, 11, 11, 4);

        // Rims (Silver)
        ctx.fillStyle = '#bdc3c7';
        ctx.fillRect(15, -14, 5, 2);
        ctx.fillRect(15, 12, 5, 2);
        ctx.fillRect(-17, -14, 5, 2);
        ctx.fillRect(-17, 12, 5, 2);

        // 3. Bodywork / Chassis (Syrena Carmine Red)
        ctx.fillStyle = this.color || '#c0392b';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-25, -13, 50, 26, 6);
        } else {
          ctx.rect(-25, -13, 50, 26);
        }
        ctx.fill();

        // Racing Stripes
        ctx.fillStyle = '#ecf0f1';
        ctx.fillRect(-25, -3, 50, 6);
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(-25, -1, 50, 2);

        // Front Hood
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(4, -11, 17, 22, 4);
        } else {
          ctx.rect(4, -11, 17, 22);
        }
        ctx.fill();

        // 4. Windshield & Cabin Roof
        ctx.fillStyle = '#2c3e50';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-12, -10, 18, 20, 3);
        } else {
          ctx.rect(-12, -10, 18, 20);
        }
        ctx.fill();

        // Glass reflection shine
        ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.beginPath();
        ctx.moveTo(-1, -8);
        ctx.lineTo(4, -8);
        ctx.lineTo(1, 8);
        ctx.lineTo(-4, 8);
        ctx.closePath();
        ctx.fill();

        // Roof panel
        ctx.fillStyle = '#962d22';
        ctx.fillRect(-10, -8, 12, 16);

        // 5. Driver visualization if occupied
        if (this.isOccupied) {
          ctx.fillStyle = '#2d3436';
          ctx.beginPath();
          ctx.arc(-2, -1, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(-5, -1, 3.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#0984e3';
          ctx.fillRect(-7, -4, 2, 2);
        }

        // 6. Lights
        ctx.fillStyle = '#f9ca24';
        ctx.fillRect(23, -11, 3, 5);
        ctx.fillRect(23, 6, 3, 5);

        if (this.isOccupied) {
          ctx.fillStyle = 'rgba(249, 202, 36, 0.2)';
          ctx.beginPath();
          ctx.moveTo(25, -9);
          ctx.lineTo(85, -30);
          ctx.lineTo(85, -2);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(25, 9);
          ctx.lineTo(85, 2);
          ctx.lineTo(85, 30);
          ctx.closePath();
          ctx.fill();
        }

        // Rear Brake Taillights
        ctx.fillStyle = (this.isOccupied && this.speed < 0) ? '#ff0000' : '#e84118';
        ctx.fillRect(-26, -11, 2, 4);
        ctx.fillRect(-26, 7, 2, 4);

        // Dual Chrome Exhaust Pipes
        ctx.fillStyle = '#7f8c8d';
        ctx.fillRect(-27, -6, 2, 3);
        ctx.fillRect(-27, 3, 2, 3);

        ctx.restore();
      }
    },

    /**
     * Applies a driving preset (acceleration, top speed, handling, dimensions)
     * to a hijacked NPC vehicle and equips it with active driving physics.
     */
    upgradeHijackedVehicle: function (npcVehicle) {
      var modelKey = npcVehicle.model || 'syrena';
      var preset = VEHICLE_PRESETS[modelKey] || VEHICLE_PRESETS.syrena;

      npcVehicle.isHijacked = true;
      npcVehicle.isOccupied = true;
      npcVehicle.maxSpeed = preset.maxSpeed;
      npcVehicle.acceleration = preset.acceleration;
      npcVehicle.braking = preset.braking;
      npcVehicle.reverseMaxSpeed = preset.reverseMaxSpeed;
      npcVehicle.friction = preset.friction;
      npcVehicle.turnSpeed = preset.turnSpeed;
      npcVehicle.handlingLabel = preset.handlingLabel;
      npcVehicle.driveType = preset.driveType;
      npcVehicle.vmaxKmH = preset.vmaxKmH;
      npcVehicle.modelName = preset.modelName;
      npcVehicle.shortName = preset.shortName;

      // Attach player drive update loop to NPC car
      npcVehicle.update = function (inputState, map) {
        var keys = inputState || {};

        if (this.isOccupied) {
          var speedRatio = Math.abs(this.speed) / (this.maxSpeed || 6.0);
          var effectiveTurn = this.turnSpeed * (0.6 + 0.4 * Math.min(speedRatio * 1.5, 1));

          if (keys.left) {
            this.angle -= (this.speed >= 0 ? 1 : -1) * effectiveTurn;
          }
          if (keys.right) {
            this.angle += (this.speed >= 0 ? 1 : -1) * effectiveTurn;
          }

          if (keys.up) {
            this.speed = Math.min(this.speed + this.acceleration, this.maxSpeed);
            this.brakeLights = false;
          } else if (keys.down) {
            if (this.speed > 0.3) {
              this.speed = Math.max(this.speed - this.braking, 0);
              this.brakeLights = true;
            } else {
              this.speed = Math.max(this.speed - this.acceleration * 0.7, -this.reverseMaxSpeed);
              this.brakeLights = true;
            }
          } else {
            this.speed *= this.friction;
            if (Math.abs(this.speed) < 0.05) this.speed = 0;
            this.brakeLights = false;
          }
        } else {
          this.speed *= 0.85;
          if (Math.abs(this.speed) < 0.05) this.speed = 0;
          this.brakeLights = false;
        }

        var nextX = this.x + Math.cos(this.angle) * this.speed;
        var nextY = this.y + Math.sin(this.angle) * this.speed;

        if (map && typeof map.checkCollision === 'function') {
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            this.speed = -this.speed * 0.35;
          }
        } else {
          this.x = nextX;
          this.y = nextY;
        }

        if (this.isOccupied && GameEntities.player) {
          GameEntities.player.x = this.x;
          GameEntities.player.y = this.y;
          GameEntities.player.angle = this.angle;
          GameEntities.player.speed = this.speed;
        }
      };

      return npcVehicle;
    },

    /**
     * Contract method specified in DESIGN.md:
     * Handles Spacebar press for multi-vehicle hijacking:
     * - If in car -> exits safely to curb and releases vehicle.
     * - If walking -> searches for nearest stopped NPC vehicle (via TrafficEngine) or Syrena Sport.
     * - Transfers control, equips vehicle with custom presets, and updates HUD.
     */
    toggleCarEntry: function (trafficEngine) {
      var player = this.player;
      var engine = trafficEngine || window.TrafficEngine;

      if (!player) return;

      if (player.inCar) {
        // --- EXITING ACTIVE VEHICLE ---
        var currentCar = this.currentVehicle || this.car;
        if (!currentCar) return;

        var exitDistance = (currentCar.width ? currentCar.width / 2 + 18 : 34);
        var exitAngle = currentCar.angle - Math.PI / 2; // Driver's side
        var safeX = currentCar.x + Math.cos(exitAngle) * exitDistance;
        var safeY = currentCar.y + Math.sin(exitAngle) * exitDistance;

        // Verify collision safety with WarsawMap
        if (window.WarsawMap && typeof window.WarsawMap.checkCollision === 'function') {
          if (window.WarsawMap.checkCollision(safeX, safeY, player.radius)) {
            exitAngle = currentCar.angle + Math.PI / 2;
            safeX = currentCar.x + Math.cos(exitAngle) * exitDistance;
            safeY = currentCar.y + Math.sin(exitAngle) * exitDistance;
          }
        }

        player.x = safeX;
        player.y = safeY;
        player.angle = currentCar.angle;
        player.speed = 0;
        player.inCar = false;
        currentCar.isOccupied = false;

        console.log("Szermierz D'Artagnan wysiadł z " + (currentCar.shortName || 'auta') + " na ulicy Warszawy.");
        this.currentVehicle = null;
        return;
      }

      // --- ENTERING / HIJACKING VEHICLE ---
      var candidate = null;
      var candidateDist = 999;
      var hijackProximity = 78; // Generous proximity radius for instant boarding responsiveness

      // 1. Check default Syrena Sport
      if (this.car && !this.car.isOccupied) {
        var distToSyrena = Math.hypot(player.x - this.car.x, player.y - this.car.y);
        if (distToSyrena <= hijackProximity) {
          candidate = this.car;
          candidateDist = distToSyrena;
        }
      }

      // 2. Check stopped NPC traffic vehicles via TrafficEngine
      if (engine && typeof engine.getNearestStoppedVehicle === 'function') {
        var nearestNPC = engine.getNearestStoppedVehicle(player.x, player.y, hijackProximity);
        if (nearestNPC) {
          var distToNPC = Math.hypot(player.x - nearestNPC.x, player.y - nearestNPC.y);
          if (distToNPC < candidateDist) {
            candidate = nearestNPC;
            candidateDist = distToNPC;
          }
        }
      }

      // 3. Fallback: check all vehicles in TrafficEngine if stopped or slow
      if (!candidate && engine && Array.isArray(engine.vehicles)) {
        for (var i = 0; i < engine.vehicles.length; i++) {
          var v = engine.vehicles[i];
          if (v.isOccupied) continue;
          if (v.speed < 1.2) {
            var d = Math.hypot(player.x - v.x, player.y - v.y);
            if (d <= hijackProximity && d < candidateDist) {
              candidate = v;
              candidateDist = d;
            }
          }
        }
      }

      if (candidate) {
        // Upgrade candidate if it's an NPC vehicle
        if (candidate !== this.car) {
          this.upgradeHijackedVehicle(candidate);
        } else {
          candidate.isOccupied = true;
          candidate.handlingLabel = VEHICLE_PRESETS.syrena.handlingLabel;
          candidate.driveType = VEHICLE_PRESETS.syrena.driveType;
          candidate.vmaxKmH = VEHICLE_PRESETS.syrena.vmaxKmH;
          candidate.modelName = VEHICLE_PRESETS.syrena.modelName;
          candidate.shortName = VEHICLE_PRESETS.syrena.shortName;
        }

        player.inCar = true;
        this.currentVehicle = candidate;
        player.x = candidate.x;
        player.y = candidate.y;

        // Fencing explorer points award
        player.fencingScore += 30;

        console.log("Szermierz D'Artagnan przejął stery: " + (candidate.modelName || candidate.shortName) + "!");
      } else {
        console.log("Brak zatrzymanego auta w zasięgu! Podejdź do zatrzymanego pojazdu lub Syreny Sport (Spacja).");
      }
    },

    /**
     * Returns the currently active vehicle preset or null.
     */
    getActivePreset: function () {
      if (!this.player || !this.player.inCar) return null;
      var active = this.currentVehicle || this.car;
      if (!active) return null;
      var key = active.model || 'syrena';
      return VEHICLE_PRESETS[key] || VEHICLE_PRESETS.syrena;
    },

    /**
     * Proximity query to check if D'Artagnan is near any stopped vehicle eligible for entry.
     */
    getNearbyDrivableVehicle: function (trafficEngine) {
      var player = this.player;
      if (!player || player.inCar) return null;

      var engine = trafficEngine || window.TrafficEngine;
      var queryRadius = 78;

      // Check Syrena Sport
      if (this.car && !this.car.isOccupied) {
        var distSyrena = Math.hypot(player.x - this.car.x, player.y - this.car.y);
        if (distSyrena <= queryRadius) {
          return this.car;
        }
      }

      // Check traffic vehicles
      if (engine && typeof engine.getNearestStoppedVehicle === 'function') {
        var nearestNPC = engine.getNearestStoppedVehicle(player.x, player.y, queryRadius);
        if (nearestNPC) {
          return nearestNPC;
        }
      }

      return null;
    }
  };

  // Initialize currentVehicle to car initially
  GameEntities.currentVehicle = null;

  // Expose to window adhering to DESIGN.md
  window.GameEntities = GameEntities;
})();
