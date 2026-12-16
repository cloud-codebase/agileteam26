/**
 * js/entities.js - Fencing Swordsman D'Artagnan, Multi-Vehicle Hijacking System & Car Destruction Engine
 * GTA Warszawa (D'Artagnan Ursynów) - Sprint 4.0 (SCRUM-238)
 *
 * Implements: window.GameEntities contract specified in DESIGN.md:
 * - player: { x, y, angle, speed, inCar: boolean, fencingScore: number, draw(ctx, camera), update(keys, map) }
 * - car: Default Syrena Sport car entity with durability (0-100 HP), wreck state, takeDamage, particles
 * - currentVehicle: Reference to currently driven vehicle (Syrena Sport or hijacked NPC vehicle)
 * - vehiclePresets: Distinct driving physics & durability per Polish classic model
 * - toggleCarEntry(trafficEngine): Space key handler for entering/hijacking or exiting safely
 * - Particle Engine: Collision sparks, damaged car smoke (HP < 40), fire & dark smoke on wreck (HP = 0)
 * - takeDamage(amount): Decreases vehicle durability, clamps at 0, handles immobilization and explosion on wreck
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
      turnSpeed: 0.062,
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
      turnSpeed: 0.035,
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

  /**
   * Helper to spawn collision spark particles at impact coordinate
   */
  function spawnCollisionSparks(vehicle, impactX, impactY, count) {
    if (!vehicle.particles) vehicle.particles = [];
    var total = count || 8;
    for (var i = 0; i < total; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 1.0 + Math.random() * 3.5;
      vehicle.particles.push({
        x: impactX || vehicle.x,
        y: impactY || vehicle.y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife: 12 + Math.random() * 10,
        color: Math.random() > 0.5 ? '#f39c12' : '#f1c40f',
        size: 1.5 + Math.random() * 2,
        type: 'spark'
      });
    }
  }

  /**
   * Helper to emit damaged smoke puffs (HP < 40) or fire/black smoke (HP = 0)
   */
  function emitVehicleSmokeOrFire(vehicle) {
    if (!vehicle.particles) vehicle.particles = [];

    // Limit active particles to avoid memory growth
    if (vehicle.particles.length > 80) return;

    // Emit from car hood (front) or engine
    var frontOffset = (vehicle.length || 40) * 0.35;
    var hoodX = vehicle.x + Math.cos(vehicle.angle) * frontOffset;
    var hoodY = vehicle.y + Math.sin(vehicle.angle) * frontOffset;

    if (vehicle.isWrecked || vehicle.durability <= 0) {
      // 1. Black heavy smoke puff
      vehicle.particles.push({
        x: hoodX + (Math.random() - 0.5) * 8,
        y: hoodY + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.8,
        vy: -0.8 - Math.random() * 1.2,
        life: 0,
        maxLife: 35 + Math.random() * 15,
        color: 'rgba(20, 20, 20, 0.75)',
        size: 4 + Math.random() * 4,
        growRate: 0.15,
        type: 'smoke'
      });

      // 2. Flickering flames
      if (Math.random() > 0.3) {
        vehicle.particles.push({
          x: hoodX + (Math.random() - 0.5) * 6,
          y: hoodY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.6,
          vy: -0.6 - Math.random() * 0.8,
          life: 0,
          maxLife: 15 + Math.random() * 8,
          color: Math.random() > 0.5 ? '#e74c3c' : '#f39c12',
          size: 3 + Math.random() * 3,
          growRate: -0.08,
          type: 'flame'
        });
      }
    } else if (vehicle.durability < 40) {
      // Gray damage smoke puff
      if (Math.random() > 0.4) {
        vehicle.particles.push({
          x: hoodX + (Math.random() - 0.5) * 6,
          y: hoodY + (Math.random() - 0.5) * 6,
          vx: (Math.random() - 0.5) * 0.5,
          vy: -0.5 - Math.random() * 0.7,
          life: 0,
          maxLife: 25 + Math.random() * 10,
          color: 'rgba(120, 120, 120, 0.6)',
          size: 3 + Math.random() * 3,
          growRate: 0.1,
          type: 'smoke'
        });
      }
    }
  }

  /**
   * Updates and draws particles for a vehicle
   */
  function updateAndDrawVehicleParticles(ctx, vehicle, camX, camY) {
    if (!vehicle.particles || vehicle.particles.length === 0) return;

    for (var i = vehicle.particles.length - 1; i >= 0; i--) {
      var p = vehicle.particles[i];
      p.life++;
      p.x += p.vx;
      p.y += p.vy;
      if (p.growRate) p.size += p.growRate;

      if (p.life >= p.maxLife || p.size <= 0.2) {
        vehicle.particles.splice(i, 1);
        continue;
      }

      var alpha = 1.0 - (p.life / p.maxLife);
      var screenPX = p.x - camX;
      var screenPY = p.y - camY;

      ctx.save();
      ctx.globalAlpha = Math.max(alpha, 0);

      if (p.type === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(screenPX, screenPY, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.type === 'flame') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(screenPX, screenPY, p.size, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Smoke
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(screenPX, screenPY, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  /**
   * Central method: takeDamage(amount)
   * Decreases vehicle durability, clamps at 0, handles immobilization and wreck banner.
   */
  function applyVehicleDamage(vehicle, amount, impactX, impactY) {
    if (!vehicle) return;
    if (typeof vehicle.durability !== 'number') vehicle.durability = 100;
    if (vehicle.isWrecked) return;

    var dmg = Math.max(Math.round(amount || 0), 1);
    vehicle.durability = Math.max(vehicle.durability - dmg, 0);

    // Spawn sparks at impact point
    spawnCollisionSparks(vehicle, impactX, impactY, Math.min(dmg * 2, 20));

    if (vehicle.durability <= 0) {
      vehicle.durability = 0;
      vehicle.isWrecked = true;
      vehicle.speed = 0;

      // Heavy explosion sparks & smoke on total destruction
      spawnCollisionSparks(vehicle, vehicle.x, vehicle.y, 25);

      // Show toast if player is driving this wrecked vehicle
      var toast = document.getElementById('mission-notification');
      if (toast && vehicle.isOccupied) {
        toast.textContent = '💥 POJAZD ZNISZCZONY! Wrak unieruchomiony - wciśnij SPACJA aby wysiąść!';
        toast.classList.remove('hidden');
        setTimeout(function () {
          toast.classList.add('hidden');
        }, 3500);
      }
    }
  }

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
        ctx.fillRect(-8, -12 + legOffset, 6, 7);
        ctx.fillRect(-8, 5 - legOffset, 6, 7);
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

        ctx.strokeStyle = '#b2bec3';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-5, -6);
        ctx.lineTo(6, -6);
        ctx.stroke();

        // 4. D'Artagnan Ursynów Shoulder Badge / Crest on left shoulder
        ctx.save();
        ctx.translate(-2, -9);
        ctx.fillStyle = '#0984e3';
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#f1c40f';
        ctx.lineWidth = 1;
        ctx.stroke();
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
        ctx.strokeStyle = '#636e72';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(3, -4);
        ctx.lineTo(7, 4);
        ctx.moveTo(3, 4);
        ctx.lineTo(7, -4);
        ctx.stroke();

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

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#bdc3c7';
        ctx.beginPath();
        ctx.arc(3, 0, 4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#7f8c8d';
        ctx.lineWidth = 1;
        ctx.stroke();

        ctx.strokeStyle = '#ecf0f1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(28, 0);
        ctx.stroke();

        ctx.fillStyle = '#d63031';
        ctx.beginPath();
        ctx.arc(28, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
        ctx.restore();
      }
    },

    // Default Sports Car: Polish Syrena Sport
    car: {
      id: 'syrena',
      model: 'syrena',
      modelName: 'Syrena Sport',
      shortName: 'Syrena Sport',
      x: 740,
      y: 1890,
      angle: -Math.PI / 2,
      speed: 0,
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
      isOccupied: false,
      color: '#c0392b',

      // SCRUM-238 Car Destruction Attributes:
      durability: 100,
      maxDurability: 100,
      isWrecked: false,
      particles: [],

      takeDamage: function (amount, impactX, impactY) {
        applyVehicleDamage(this, amount, impactX, impactY);
      },

      update: function (inputState, map) {
        var keys = inputState || {};

        // If wrecked at 0 HP: locked, cannot drive!
        if (this.isWrecked || this.durability <= 0) {
          this.speed = 0;
          this.isWrecked = true;
          this.durability = 0;
          emitVehicleSmokeOrFire(this);
          return;
        }

        // Damage smoke if HP < 40
        if (this.durability < 40) {
          emitVehicleSmokeOrFire(this);
        }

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

        // Collision check with Warsaw Map obstacles
        if (map && typeof map.checkCollision === 'function') {
          if (!map.checkCollision(nextX, nextY, this.radius)) {
            this.x = nextX;
            this.y = nextY;
          } else {
            // Collision impact with building/wall!
            var impactSpeed = Math.abs(this.speed);
            if (impactSpeed > 2.0) {
              var dmg = Math.round(impactSpeed * 6);
              this.takeDamage(dmg, nextX, nextY);
            }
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
        var camX = cam.x || 0;
        var camY = cam.y || 0;
        var screenX = this.x - camX;
        var screenY = this.y - camY;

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

        // 2. Wheels / Tires
        ctx.fillStyle = '#111111';
        ctx.fillRect(12, -15, 11, 4);
        ctx.fillRect(12, 11, 11, 4);
        ctx.fillRect(-20, -15, 11, 4);
        ctx.fillRect(-20, 11, 11, 4);

        ctx.fillStyle = '#bdc3c7';
        ctx.fillRect(15, -14, 5, 2);
        ctx.fillRect(15, 12, 5, 2);
        ctx.fillRect(-17, -14, 5, 2);
        ctx.fillRect(-17, 12, 5, 2);

        // 3. Bodywork / Chassis (Darkened/charred if wrecked)
        var bodyColor = this.color || '#c0392b';
        if (this.isWrecked) {
          bodyColor = '#1f1f1f'; // Charred metal
        } else if (this.durability < 40) {
          bodyColor = '#7f1d1d'; // Heavily damaged red
        }

        ctx.fillStyle = bodyColor;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-25, -13, 50, 26, 6);
        } else {
          ctx.rect(-25, -13, 50, 26);
        }
        ctx.fill();

        // Racing Stripes (burn off or fade if wrecked)
        if (!this.isWrecked) {
          ctx.fillStyle = '#ecf0f1';
          ctx.fillRect(-25, -3, 50, 6);
          ctx.fillStyle = '#f1c40f';
          ctx.fillRect(-25, -1, 50, 2);
        } else {
          // Cracks and burns on chassis
          ctx.strokeStyle = '#000000';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(-10, -8);
          ctx.lineTo(8, 4);
          ctx.lineTo(16, -6);
          ctx.stroke();
        }

        // Front Hood
        ctx.fillStyle = this.isWrecked ? '#2d2d2d' : '#e74c3c';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(4, -11, 17, 22, 4);
        } else {
          ctx.rect(4, -11, 17, 22);
        }
        ctx.fill();

        // 4. Windshield & Cabin Roof (Shattered glass if wrecked)
        ctx.fillStyle = this.isWrecked ? '#1e272e' : '#2c3e50';
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-12, -10, 18, 20, 3);
        } else {
          ctx.rect(-12, -10, 18, 20);
        }
        ctx.fill();

        if (!this.isWrecked) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.45)';
          ctx.beginPath();
          ctx.moveTo(-1, -8);
          ctx.lineTo(4, -8);
          ctx.lineTo(1, 8);
          ctx.lineTo(-4, 8);
          ctx.closePath();
          ctx.fill();
        } else {
          // Broken glass spiderweb cracks
          ctx.strokeStyle = '#bdc3c7';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(-8, -4);
          ctx.lineTo(0, 0);
          ctx.lineTo(4, -6);
          ctx.moveTo(0, 0);
          ctx.lineTo(-2, 6);
          ctx.stroke();
        }

        // Roof panel
        ctx.fillStyle = this.isWrecked ? '#171717' : '#962d22';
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
        if (!this.isWrecked) {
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
        }

        // 7. WRECK / ZNISZCZONY Billboard Badge when wrecked
        if (this.isWrecked) {
          ctx.save();
          ctx.rotate(-this.angle); // Upright billboard
          ctx.fillStyle = 'rgba(220, 38, 38, 0.95)';
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(-55, -40, 110, 20, 4);
          } else {
            ctx.rect(-55, -40, 110, 20);
          }
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 10px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('⚠️ WRAK / ZNISZCZONY', 0, -30);
          ctx.restore();
        }

        ctx.restore();

        // 8. Render Particles (sparks, smoke, flames) in world space
        updateAndDrawVehicleParticles(ctx, this, camX, camY);
      }
    },

    /**
     * Applies a driving preset to a hijacked NPC vehicle, gives it HP durability and active drive physics.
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

      // Ensure durability attributes
      if (typeof npcVehicle.durability !== 'number') npcVehicle.durability = 100;
      if (typeof npcVehicle.maxDurability !== 'number') npcVehicle.maxDurability = 100;
      if (typeof npcVehicle.isWrecked !== 'boolean') npcVehicle.isWrecked = (npcVehicle.durability <= 0);
      if (!npcVehicle.particles) npcVehicle.particles = [];

      npcVehicle.takeDamage = function (amount, impactX, impactY) {
        applyVehicleDamage(this, amount, impactX, impactY);
      };

      // Attach player drive update loop to NPC car
      npcVehicle.update = function (inputState, map) {
        var keys = inputState || {};

        if (this.isWrecked || this.durability <= 0) {
          this.speed = 0;
          this.isWrecked = true;
          this.durability = 0;
          emitVehicleSmokeOrFire(this);
          return;
        }

        if (this.durability < 40) {
          emitVehicleSmokeOrFire(this);
        }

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
            var impactSpeed = Math.abs(this.speed);
            if (impactSpeed > 2.0) {
              var dmg = Math.round(impactSpeed * 6);
              this.takeDamage(dmg, nextX, nextY);
            }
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
     * Handles Spacebar press for multi-vehicle hijacking:
     * - If in car -> exits safely to curb and releases vehicle.
     * - If walking -> searches for nearest stopped NPC vehicle (via TrafficEngine) or Syrena Sport.
     * - Excludes wrecked vehicles from being driven (must be intact or damaged > 0 HP).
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
        var exitAngle = currentCar.angle - Math.PI / 2;
        var safeX = currentCar.x + Math.cos(exitAngle) * exitDistance;
        var safeY = currentCar.y + Math.sin(exitAngle) * exitDistance;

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
      var hijackProximity = 78;

      // 1. Check default Syrena Sport (if not wrecked)
      if (this.car && !this.car.isOccupied && !this.car.isWrecked) {
        var distToSyrena = Math.hypot(player.x - this.car.x, player.y - this.car.y);
        if (distToSyrena <= hijackProximity) {
          candidate = this.car;
          candidateDist = distToSyrena;
        }
      }

      // 2. Check stopped NPC traffic vehicles
      if (engine && typeof engine.getNearestStoppedVehicle === 'function') {
        var nearestNPC = engine.getNearestStoppedVehicle(player.x, player.y, hijackProximity);
        if (nearestNPC && !nearestNPC.isWrecked) {
          var distToNPC = Math.hypot(player.x - nearestNPC.x, player.y - nearestNPC.y);
          if (distToNPC < candidateDist) {
            candidate = nearestNPC;
            candidateDist = distToNPC;
          }
        }
      }

      // 3. Fallback: check all vehicles in TrafficEngine
      if (!candidate && engine && Array.isArray(engine.vehicles)) {
        for (var i = 0; i < engine.vehicles.length; i++) {
          var v = engine.vehicles[i];
          if (v.isOccupied || v.isWrecked) continue;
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

        player.fencingScore += 30;
        console.log("Szermierz D'Artagnan przejął stery: " + (candidate.modelName || candidate.shortName) + "!");
      } else {
        console.log("Brak sprawnego i zatrzymanego auta w zasięgu! Wraki są unieruchomione.");
      }
    },

    getActivePreset: function () {
      if (!this.player || !this.player.inCar) return null;
      var active = this.currentVehicle || this.car;
      if (!active) return null;
      var key = active.model || 'syrena';
      return VEHICLE_PRESETS[key] || VEHICLE_PRESETS.syrena;
    },

    getNearbyDrivableVehicle: function (trafficEngine) {
      var player = this.player;
      if (!player || player.inCar) return null;

      var engine = trafficEngine || window.TrafficEngine;
      var queryRadius = 78;

      if (this.car && !this.car.isOccupied && !this.car.isWrecked) {
        var distSyrena = Math.hypot(player.x - this.car.x, player.y - this.car.y);
        if (distSyrena <= queryRadius) {
          return this.car;
        }
      }

      if (engine && typeof engine.getNearestStoppedVehicle === 'function') {
        var nearestNPC = engine.getNearestStoppedVehicle(player.x, player.y, queryRadius);
        if (nearestNPC && !nearestNPC.isWrecked) {
          return nearestNPC;
        }
      }

      return null;
    }
  };

  GameEntities.currentVehicle = null;
  window.GameEntities = GameEntities;
})();
