/**
 * js/entities.js - Fencing Swordsman D'Artagnan & Car Entities
 * GTA Warszawa (D'Artagnan Ursynów)
 *
 * Implements: window.GameEntities contract specified in DESIGN.md:
 * - player: { x, y, angle, speed, inCar: boolean, fencingScore: number, draw(ctx, camera), update(keys, map) }
 *   - Fencing uniform: authentic white jacket, protective mask with mesh, fencing épée (szpada) with guard,
 *     and authentic D'Artagnan Ursynów shoulder badge/crest.
 * - car: { x, y, angle, speed, isOccupied: boolean, draw(ctx, camera), update(keys, map) }
 *   - Warsaw classic sports car / Syrena Sport with chassis, wheels, headlights, dual exhaust, and aerodynamic roof.
 * - toggleCarEntry(): Space key handler for entering & exiting vehicle within proximity.
 */

(function () {
  'use strict';

  var GameEntities = {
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
          // Player is inside car; position locked to car
          if (GameEntities.car) {
            this.x = GameEntities.car.x;
            this.y = GameEntities.car.y;
            this.angle = GameEntities.car.angle;
            this.speed = GameEntities.car.speed;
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
          // Check combined X & Y first
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            // Slide along X if possible
            if (!map.checkCollision(nextX, this.y, this.radius)) {
              this.x = nextX;
            } else if (!map.checkCollision(this.x, nextY, this.radius)) {
              // Slide along Y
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
        // Club colors: Royal Blue & Gold Fleur-de-lis / Letter "D"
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
        // Black mesh faceplate with white reinforced bib (kołnierz)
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
        ctx.translate(6, 6); // Right hand grip

        // Hand glove (white leather)
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        // Bell guard (kosz szpady / coquille) - metallic sheen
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

        // 7. Interactive hint: If near car, display "Wciśnij SPACJĘ aby wsiąść"
        var car = GameEntities.car;
        if (car && !car.isOccupied) {
          var dist = Math.hypot(this.x - car.x, this.y - car.y);
          if (dist < 65) {
            ctx.rotate(-this.angle); // keep text upright
            ctx.fillStyle = '#f1c40f';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('▶ SPACJA: Wsiądź do Syreny', 0, -22);
          }
        }

        ctx.restore();
      }
    },

    // Vehicle: Polish Syrena Sport / Warsaw Street Racer
    car: {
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
      length: 52,
      width: 28,
      radius: 20,
      isOccupied: false,
      skidMarks: [],

      update: function (inputState, map) {
        var keys = inputState || {};

        if (this.isOccupied) {
          // Steering is responsive while moving
          var speedRatio = Math.abs(this.speed) / this.maxSpeed;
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
              // Active braking
              this.speed = Math.max(this.speed - this.braking, 0);
            } else {
              // Reverse gear
              this.speed = Math.max(this.speed - this.acceleration * 0.7, -this.reverseMaxSpeed);
            }
          } else {
            // Coasting friction
            this.speed *= this.friction;
            if (Math.abs(this.speed) < 0.05) this.speed = 0;
          }
        } else {
          // Unoccupied car gradually comes to full stop
          this.speed *= 0.85;
          if (Math.abs(this.speed) < 0.05) this.speed = 0;
        }

        // Apply movement physics
        var nextX = this.x + Math.cos(this.angle) * this.speed;
        var nextY = this.y + Math.sin(this.angle) * this.speed;

        // Collision check with Warsaw buildings, river & borders
        if (map && typeof map.checkCollision === 'function') {
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            // Hit obstacle - elastic bounce
            this.speed = -this.speed * 0.35;
          }
        } else {
          this.x = nextX;
          this.y = nextY;
        }

        // Update player sync if driving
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
        ctx.roundRect
          ? ctx.roundRect(-26, -14, 54, 30, 8)
          : ctx.rect(-26, -14, 54, 30);
        ctx.fill();

        // 2. Wheels / Wide Racing Tires (Top-down view)
        ctx.fillStyle = '#111111';
        // Front wheels
        ctx.fillRect(12, -15, 11, 4);
        ctx.fillRect(12, 11, 11, 4);
        // Rear wheels
        ctx.fillRect(-20, -15, 11, 4);
        ctx.fillRect(-20, 11, 11, 4);

        // Rims (Silver)
        ctx.fillStyle = '#bdc3c7';
        ctx.fillRect(15, -14, 5, 2);
        ctx.fillRect(15, 12, 5, 2);
        ctx.fillRect(-17, -14, 5, 2);
        ctx.fillRect(-17, 12, 5, 2);

        // 3. Car Bodywork / Chassis (Classic Warsaw Syrena Sport Carmine Red)
        ctx.fillStyle = '#c0392b';
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(-25, -13, 50, 26, 6)
          : ctx.rect(-25, -13, 50, 26);
        ctx.fill();

        // Sport Racing Stripes (White / Gold Warsaw tribute)
        ctx.fillStyle = '#ecf0f1';
        ctx.fillRect(-25, -3, 50, 6);
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(-25, -1, 50, 2);

        // Front Hood & Aerodynamic curves
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(4, -11, 17, 22, 4)
          : ctx.rect(4, -11, 17, 22);
        ctx.fill();

        // 4. Windshield & Cabin Roof
        // Front windshield (tinted glass)
        ctx.fillStyle = '#2c3e50';
        ctx.beginPath();
        ctx.roundRect
          ? ctx.roundRect(-12, -10, 18, 20, 3)
          : ctx.rect(-12, -10, 18, 20);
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

        // 5. Driver visualization if occupied (Swordsman mask & jacket visible inside)
        if (this.isOccupied) {
          ctx.fillStyle = '#2d3436'; // Fencing mask
          ctx.beginPath();
          ctx.arc(-2, -1, 4.5, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ffffff'; // White uniform collar
          ctx.beginPath();
          ctx.arc(-5, -1, 3.5, 0, Math.PI * 2);
          ctx.fill();
          // Emblem visible inside
          ctx.fillStyle = '#0984e3';
          ctx.fillRect(-7, -4, 2, 2);
        }

        // 6. Lights
        // Xenon Headlights
        ctx.fillStyle = '#f9ca24';
        ctx.fillRect(23, -11, 3, 5);
        ctx.fillRect(23, 6, 3, 5);

        // Active headlight beams when driving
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
     * Toggles player entering or exiting the vehicle on Spacebar press.
     * Enforces proximity check and ejects player safely to the vehicle flank.
     */
    toggleCarEntry: function () {
      var player = this.player;
      var car = this.car;

      if (!player || !car) return;

      if (player.inCar) {
        // Exit car: place player safely beside car (driver's side flank)
        var exitDistance = 34;
        var exitAngle = car.angle - Math.PI / 2; // Left side of vehicle
        var safeX = car.x + Math.cos(exitAngle) * exitDistance;
        var safeY = car.y + Math.sin(exitAngle) * exitDistance;

        // Verify collision safety with WarsawMap
        if (window.WarsawMap && typeof window.WarsawMap.checkCollision === 'function') {
          if (window.WarsawMap.checkCollision(safeX, safeY, player.radius)) {
            // Try right side if left is blocked
            exitAngle = car.angle + Math.PI / 2;
            safeX = car.x + Math.cos(exitAngle) * exitDistance;
            safeY = car.y + Math.sin(exitAngle) * exitDistance;
          }
        }

        player.x = safeX;
        player.y = safeY;
        player.angle = car.angle;
        player.speed = 0;
        player.inCar = false;
        car.isOccupied = false;
        console.log("Szermierz D'Artagnan wysiadł z auta na ulicy Warszawy");
      } else {
        // Enter car: proximity check (distance < 65px)
        var dist = Math.hypot(player.x - car.x, player.y - car.y);
        if (dist <= 65) {
          player.inCar = true;
          car.isOccupied = true;
          // Synchronize positions
          player.x = car.x;
          player.y = car.y;
          // Award fencing explorer points for driving!
          player.fencingScore += 25;
          console.log("Szermierz D'Artagnan wsiadł za kółko Syreny Sport!");
        } else {
          console.log("Za daleko od auta! Podejdź bliżej (" + Math.round(dist) + "px / 65px)");
        }
      }
    }
  };

  // Expose to window adhering to DESIGN.md
  window.GameEntities = GameEntities;
})();
