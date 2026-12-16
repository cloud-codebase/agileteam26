/**
 * js/traffic.js - Autonomous Retro NPC Traffic Engine & Car Collision Damage
 * GTA Warszawa - Sprint 4.0 (SCRUM-238)
 *
 * Implements: window.TrafficEngine contract specified in DESIGN.md:
 * - init(map): Spawns autonomous retro Polish NPC vehicles (20-24 cars)
 * - Vehicles initialized with durability (100 HP), particles, takeDamage & wreck state
 * - update(dt, map, playerVehicle): Moves NPC cars, checks speeds and mutual car collisions,
 *   calculates proportional impact damage (damage = Math.round(speed * 6)) for crashes,
 *   and emits spark/smoke particles
 * - draw(ctx, camera): Renders retro vehicle chassis, headlights, damage textures/cracks,
 *   particles (sparks, smoke, flames), and 'WRAK / ZNISZCZONY' markers
 * - getNearestStoppedVehicle(x, y, maxDist): Returns nearest drivable (non-wrecked) stopped vehicle
 */

(function () {
  'use strict';

  var RETRO_MODELS = {
    maluch: {
      id: 'maluch',
      name: 'Fiat 126p (Maluch)',
      shortName: 'Fiat 126p',
      length: 36,
      width: 22,
      radius: 14,
      baseSpeed: 2.3,
      maxSpeed: 4.0,
      acceleration: 0.12,
      braking: 0.36,
      colors: ['#f39c12', '#e67e22', '#d35400', '#f1c40f', '#e74c3c', '#27ae60', '#ecf0f1']
    },
    polonez: {
      id: 'polonez',
      name: 'FSO Polonez Caro',
      shortName: 'Polonez',
      length: 48,
      width: 26,
      radius: 18,
      baseSpeed: 3.2,
      maxSpeed: 5.5,
      acceleration: 0.18,
      braking: 0.42,
      colors: ['#2c3e50', '#7f8c8d', '#95a5a6', '#c0392b', '#16a085', '#2980b9']
    },
    nysa: {
      id: 'nysa',
      name: 'Nysa 522',
      shortName: 'Nysa 522',
      length: 54,
      width: 28,
      radius: 20,
      baseSpeed: 2.4,
      maxSpeed: 4.2,
      acceleration: 0.14,
      braking: 0.38,
      colors: ['#2980b9', '#3498db', '#16a085', '#27ae60', '#d35400', '#bdc3c7']
    },
    fiat125p: {
      id: 'fiat125p',
      name: 'Fiat 125p (Duży Fiat)',
      shortName: 'Fiat 125p',
      length: 46,
      width: 26,
      radius: 18,
      baseSpeed: 3.0,
      maxSpeed: 5.2,
      acceleration: 0.16,
      braking: 0.40,
      colors: ['#f1c40f', '#bdc3c7', '#34495e', '#b2bec3', '#c0392b', '#636e72']
    }
  };

  var MODEL_KEYS = ['maluch', 'polonez', 'nysa', 'fiat125p'];

  var TrafficEngine = {
    vehicles: [],
    spawnCount: 22,
    mapRef: null,
    trafficLightTimer: 0,
    isCentrumHalted: false,
    pulsePhase: 0,

    buildRoadRoutes: function (map) {
      return [
        // 1. Al. Jerozolimskie (East-West)
        { name: 'Al. Jerozolimskie East', startX: 80, endX: 3120, startY: 1125, endY: 1125, angle: 0, axis: 'x', dir: 1 },
        { name: 'Al. Jerozolimskie West', startX: 3120, endX: 80, startY: 1175, endY: 1175, angle: Math.PI, axis: 'x', dir: -1 },

        // 2. Marszałkowska (North-South)
        { name: 'Marszałkowska South', startX: 1572, endX: 1572, startY: 320, endY: 1680, angle: Math.PI / 2, axis: 'y', dir: 1 },
        { name: 'Marszałkowska North', startX: 1618, endX: 1618, startY: 1680, endY: 320, angle: -Math.PI / 2, axis: 'y', dir: -1 },

        // 3. Al. Niepodległości / Puławska
        { name: 'Puławska South', startX: 1122, endX: 1122, startY: 720, endY: 2380, angle: Math.PI / 2, axis: 'y', dir: 1 },
        { name: 'Puławska North', startX: 1168, endX: 1168, startY: 2380, endY: 720, angle: -Math.PI / 2, axis: 'y', dir: -1 },

        // 4. Trasa Łazienkowska
        { name: 'Trasa Łazienkowska East', startX: 220, endX: 3080, startY: 1472, endY: 1472, angle: 0, axis: 'x', dir: 1 },
        { name: 'Trasa Łazienkowska West', startX: 3080, endX: 220, startY: 1518, endY: 1518, angle: Math.PI, axis: 'x', dir: -1 },

        // 5. Wisłostrada
        { name: 'Wisłostrada South', startX: 2210, endX: 2210, startY: 40, endY: 2360, angle: Math.PI / 2, axis: 'y', dir: 1 },
        { name: 'Wisłostrada North', startX: 2270, endX: 2270, startY: 2360, endY: 40, angle: -Math.PI / 2, axis: 'y', dir: -1 },

        // 6. Ursynów Ciszewskiego / Płaskowickiej
        { name: 'Ciszewskiego East', startX: 420, endX: 1580, startY: 1920, endY: 1920, angle: 0, axis: 'x', dir: 1 },
        { name: 'Ciszewskiego West', startX: 1580, endX: 420, startY: 1960, endY: 1960, angle: Math.PI, axis: 'x', dir: -1 },

        // 7. Al. KEN Ursynów
        { name: 'Al. KEN South', startX: 820, endX: 820, startY: 1520, endY: 2380, angle: Math.PI / 2, axis: 'y', dir: 1 },
        { name: 'Al. KEN North', startX: 860, endX: 860, startY: 2380, endY: 1520, angle: -Math.PI / 2, axis: 'y', dir: -1 },

        // 8. Trasa W-Z
        { name: 'Trasa W-Z East', startX: 820, endX: 2980, startY: 570, endY: 570, angle: 0, axis: 'x', dir: 1 },
        { name: 'Trasa W-Z West', startX: 2980, endX: 820, startY: 610, endY: 610, angle: Math.PI, axis: 'x', dir: -1 }
      ];
    },

    init: function (map) {
      this.mapRef = map || window.WarsawMap || null;
      var routes = this.buildRoadRoutes(this.mapRef);
      this.vehicles = [];

      var vehicleCount = this.spawnCount;
      for (var i = 0; i < vehicleCount; i++) {
        var routeIndex = i % routes.length;
        var route = routes[routeIndex];

        var modelKey = MODEL_KEYS[i % MODEL_KEYS.length];
        var preset = RETRO_MODELS[modelKey];
        var color = preset.colors[i % preset.colors.length];

        var carsOnThisRoute = Math.floor(vehicleCount / routes.length) + (i % routes.length < (vehicleCount % routes.length) ? 1 : 0);
        var slotIndex = Math.floor(i / routes.length);
        var fraction = (slotIndex + 0.5) / Math.max(carsOnThisRoute, 1);
        fraction = Math.min(Math.max(fraction, 0.08), 0.92);

        var posX, posY;
        if (route.axis === 'x') {
          posX = route.startX + (route.endX - route.startX) * fraction;
          posY = route.startY;
        } else {
          posX = route.startX;
          posY = route.startY + (route.endY - route.startY) * fraction;
        }

        var vehicle = {
          id: 'npc_veh_' + (i + 1),
          model: preset.id,
          modelName: preset.name,
          shortName: preset.shortName,
          x: posX,
          y: posY,
          angle: route.angle,
          speed: preset.baseSpeed * (0.85 + 0.25 * (i % 3)),
          targetSpeed: preset.baseSpeed,
          baseSpeed: preset.baseSpeed,
          maxSpeed: preset.maxSpeed,
          acceleration: preset.acceleration,
          braking: preset.braking,
          length: preset.length,
          width: preset.width,
          radius: preset.radius,
          color: color,
          route: route,
          isStopped: false,
          isOccupied: false,
          brakeLights: false,
          hornCooldown: 0,
          stopReason: null,
          exhaustTimer: Math.random() * 10,

          // Car Destruction Engine Attributes (SCRUM-238):
          durability: 100,
          maxDurability: 100,
          isWrecked: false,
          particles: [],

          takeDamage: function (amount, impactX, impactY) {
            if (this.isWrecked) return;
            var dmg = Math.max(Math.round(amount || 0), 1);
            this.durability = Math.max(this.durability - dmg, 0);

            // Spawn sparks
            if (!this.particles) this.particles = [];
            var sparkCount = Math.min(dmg * 2, 16);
            for (var s = 0; s < sparkCount; s++) {
              var a = Math.random() * Math.PI * 2;
              var sp = 1.0 + Math.random() * 3.0;
              this.particles.push({
                x: impactX || this.x,
                y: impactY || this.y,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                life: 0,
                maxLife: 10 + Math.random() * 8,
                color: Math.random() > 0.5 ? '#f39c12' : '#f1c40f',
                size: 1.5 + Math.random() * 2,
                type: 'spark'
              });
            }

            if (this.durability <= 0) {
              this.durability = 0;
              this.isWrecked = true;
              this.speed = 0;
              this.isStopped = true;
            }
          }
        };

        this.vehicles.push(vehicle);
      }

      console.log('TrafficEngine initialized: ' + this.vehicles.length + ' retro NPC vehicles with Car Destruction Engine.');
    },

    /**
     * Resolves physical overlap and deals impact damage proportional to collision speed.
     * Damage calculation per contract: damage = Math.round(relativeSpeed * 6)
     */
    resolveCarCollision: function (v1, v2) {
      var dx = v2.x - v1.x;
      var dy = v2.y - v1.y;
      var dist = Math.hypot(dx, dy);
      var minDist = v1.radius + v2.radius;

      if (dist < minDist && dist > 0.001) {
        var overlap = (minDist - dist) * 0.5;
        var nx = dx / dist;
        var ny = dy / dist;

        var impactPointX = (v1.x + v2.x) / 2;
        var impactPointY = (v1.y + v2.y) / 2;

        // Relative speed at collision
        var v1Spd = Math.abs(v1.speed || 0);
        var v2Spd = Math.abs(v2.speed || 0);
        var relSpeed = Math.max(v1Spd, v2Spd);

        // Proportional impact damage (if speed > 1.8)
        if (relSpeed > 1.8) {
          var damage = Math.round(relSpeed * 6);
          if (typeof v1.takeDamage === 'function') v1.takeDamage(damage, impactPointX, impactPointY);
          if (typeof v2.takeDamage === 'function') v2.takeDamage(damage, impactPointX, impactPointY);
        }

        // Physical repulsion
        if (v1.isOccupied && !v2.isOccupied) {
          v2.x += nx * overlap * 1.6;
          v2.y += ny * overlap * 1.6;
          v2.speed = Math.max(v2.speed - 0.5, 0);
          v1.speed = -v1.speed * 0.25;
        } else if (v2.isOccupied && !v1.isOccupied) {
          v1.x -= nx * overlap * 1.6;
          v1.y -= ny * overlap * 1.6;
          v1.speed = Math.max(v1.speed - 0.5, 0);
          v2.speed = -v2.speed * 0.25;
        } else {
          v1.x -= nx * overlap;
          v1.y -= ny * overlap;
          v2.x += nx * overlap;
          v2.y += ny * overlap;
          v1.speed = Math.max(v1.speed - 0.2, 0);
          v2.speed = Math.max(v2.speed - 0.2, 0);
        }
      }
    },

    update: function (dt, map, playerVehicle) {
      var activeMap = map || this.mapRef || window.WarsawMap;
      var entities = window.GameEntities;
      var player = entities ? entities.player : null;
      var playerCar = playerVehicle || (entities ? (entities.currentVehicle || entities.car) : null);

      var timeDelta = typeof dt === 'number' && dt > 0 ? dt : 0.016;
      this.pulsePhase = (this.pulsePhase + timeDelta * 4) % (Math.PI * 2);

      this.trafficLightTimer += timeDelta;
      if (this.trafficLightTimer > 6.0) {
        this.trafficLightTimer = 0;
        this.isCentrumHalted = !this.isCentrumHalted;
      }

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];

        // If wrecked: immobilized, emit smoke/fire
        if (veh.isWrecked || veh.durability <= 0) {
          veh.speed = 0;
          veh.isStopped = true;
          veh.durability = 0;
          veh.isWrecked = true;

          // Smoke & flames
          if (!veh.particles) veh.particles = [];
          if (veh.particles.length < 40) {
            veh.particles.push({
              x: veh.x + (Math.random() - 0.5) * 8,
              y: veh.y + (Math.random() - 0.5) * 8,
              vx: (Math.random() - 0.5) * 0.6,
              vy: -0.8 - Math.random() * 0.8,
              life: 0,
              maxLife: 30 + Math.random() * 10,
              color: Math.random() > 0.4 ? 'rgba(30, 30, 30, 0.7)' : '#e74c3c',
              size: 3 + Math.random() * 3,
              growRate: 0.1,
              type: 'smoke'
            });
          }
          continue;
        }

        // If hijacked & player driving, handled in entities.js
        if (veh.isOccupied) {
          continue;
        }

        // Damage smoke if HP < 40
        if (veh.durability < 40) {
          if (!veh.particles) veh.particles = [];
          if (veh.particles.length < 30 && Math.random() > 0.4) {
            veh.particles.push({
              x: veh.x + (Math.random() - 0.5) * 6,
              y: veh.y + (Math.random() - 0.5) * 6,
              vx: (Math.random() - 0.5) * 0.4,
              vy: -0.6 - Math.random() * 0.6,
              life: 0,
              maxLife: 20 + Math.random() * 8,
              color: 'rgba(120, 120, 120, 0.55)',
              size: 2.5 + Math.random() * 2.5,
              growRate: 0.08,
              type: 'smoke'
            });
          }
        }

        var route = veh.route;
        var shouldStop = false;
        var reason = null;

        // 1. Distance to other traffic car ahead
        for (var j = 0; j < this.vehicles.length; j++) {
          if (i === j) continue;
          var other = this.vehicles[j];
          var distToOther = Math.hypot(veh.x - other.x, veh.y - other.y);
          var safeDist = (veh.length + other.length) * 0.95;

          if (distToOther < safeDist) {
            var angleToOther = Math.atan2(other.y - veh.y, other.x - veh.x);
            var angleDiff = Math.abs(angleToOther - veh.angle);
            while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
            angleDiff = Math.abs(angleDiff);

            if (angleDiff < Math.PI / 3) {
              shouldStop = true;
              reason = 'car_ahead';
              break;
            }
          }
        }

        // 2. Distance to player on foot
        if (!shouldStop && player && !player.inCar) {
          var distToPlayer = Math.hypot(veh.x - player.x, veh.y - player.y);
          if (distToPlayer < 75) {
            var angleToPlayer = Math.atan2(player.y - veh.y, player.x - veh.x);
            var pAngleDiff = Math.abs(angleToPlayer - veh.angle);
            while (pAngleDiff > Math.PI) pAngleDiff -= Math.PI * 2;
            pAngleDiff = Math.abs(pAngleDiff);

            if (pAngleDiff < Math.PI / 3) {
              shouldStop = true;
              reason = 'pedestrian';
            }
          }
        }

        // 3. Distance to player's vehicle
        if (!shouldStop && playerCar && (playerCar.isOccupied || playerCar !== veh)) {
          var distToPlayerCar = Math.hypot(veh.x - playerCar.x, veh.y - playerCar.y);
          if (distToPlayerCar < 85) {
            var angleToPCar = Math.atan2(playerCar.y - veh.y, playerCar.x - veh.x);
            var cAngleDiff = Math.abs(angleToPCar - veh.angle);
            while (cAngleDiff > Math.PI) cAngleDiff -= Math.PI * 2;
            cAngleDiff = Math.abs(cAngleDiff);

            if (cAngleDiff < Math.PI / 3) {
              shouldStop = true;
              reason = 'player_vehicle';
            }
          }
        }

        // 4. Intersection traffic lights
        if (!shouldStop && this.isCentrumHalted) {
          var isAtCentrumIntersection =
            veh.x >= 1480 && veh.x <= 1640 &&
            veh.y >= 1060 && veh.y <= 1220;
          if (isAtCentrumIntersection) {
            shouldStop = true;
            reason = 'traffic_light';
          }
        }

        // 5. Accelerate or brake
        if (shouldStop) {
          veh.speed = Math.max(veh.speed - veh.braking, 0);
          veh.brakeLights = true;
          veh.stopReason = reason;
        } else {
          veh.targetSpeed = veh.baseSpeed;
          if (veh.speed < veh.targetSpeed) {
            veh.speed = Math.min(veh.speed + veh.acceleration, veh.targetSpeed);
          }
          veh.brakeLights = false;
          veh.stopReason = null;
        }

        veh.isStopped = (veh.speed < 0.3);

        // 6. Advance along route
        var moveStep = veh.speed;
        veh.x += Math.cos(veh.angle) * moveStep;
        veh.y += Math.sin(veh.angle) * moveStep;

        // 7. Route boundary turnaround
        if (route) {
          if (route.axis === 'x') {
            if (route.dir === 1 && veh.x > route.endX) {
              veh.x = route.startX;
            } else if (route.dir === -1 && veh.x < route.endX) {
              veh.x = route.startX;
            }
          } else if (route.axis === 'y') {
            if (route.dir === 1 && veh.y > route.endY) {
              veh.y = route.startY;
            } else if (route.dir === -1 && veh.y < route.endY) {
              veh.y = route.startY;
            }
          }
        }

        // 8. Environmental collision check
        if (activeMap && typeof activeMap.checkCollision === 'function') {
          if (activeMap.checkCollision(veh.x, veh.y, veh.radius)) {
            var wallSpd = Math.abs(veh.speed);
            if (wallSpd > 2.0) {
              veh.takeDamage(Math.round(wallSpd * 6), veh.x, veh.y);
            }
            veh.speed = 0;
            veh.isStopped = true;
          }
        }

        veh.exhaustTimer += 0.1;
      }

      // 9. Mutual vehicle-to-vehicle collision resolution pass
      for (var a = 0; a < this.vehicles.length; a++) {
        for (var b = a + 1; b < this.vehicles.length; b++) {
          this.resolveCarCollision(this.vehicles[a], this.vehicles[b]);
        }
      }

      // Mutual collision between NPC vehicles and player's car
      if (playerCar) {
        for (var k = 0; k < this.vehicles.length; k++) {
          if (this.vehicles[k] !== playerCar) {
            this.resolveCarCollision(playerCar, this.vehicles[k]);
          }
        }
      }
    },

    draw: function (ctx, camera) {
      if (!ctx) return;
      var cam = camera || (window.WarsawMap && window.WarsawMap.camera) || { x: 0, y: 0 };
      var camX = cam.x || 0;
      var camY = cam.y || 0;
      var vpW = cam.viewportWidth || 960;
      var vpH = cam.viewportHeight || 600;

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];

        if (
          veh.x + veh.length + 60 < camX ||
          veh.x - veh.length - 60 > camX + vpW ||
          veh.y + veh.length + 60 < camY ||
          veh.y - veh.length - 60 > camY + vpH
        ) {
          continue;
        }

        var screenX = veh.x - camX;
        var screenY = veh.y - camY;

        ctx.save();
        ctx.translate(screenX, screenY);
        ctx.rotate(veh.angle);

        this.renderRetroVehicle(ctx, veh);

        ctx.restore();

        // Render particles in world coordinates
        if (veh.particles && veh.particles.length > 0) {
          for (var p = veh.particles.length - 1; p >= 0; p--) {
            var part = veh.particles[p];
            part.life++;
            part.x += part.vx;
            part.y += part.vy;
            if (part.growRate) part.size += part.growRate;

            if (part.life >= part.maxLife || part.size <= 0.2) {
              veh.particles.splice(p, 1);
              continue;
            }

            var pScreenX = part.x - camX;
            var pScreenY = part.y - camY;
            var alpha = 1.0 - (part.life / part.maxLife);

            ctx.save();
            ctx.globalAlpha = Math.max(alpha, 0);
            ctx.fillStyle = part.color;
            ctx.beginPath();
            ctx.arc(pScreenX, pScreenY, part.size, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    },

    renderRetroVehicle: function (ctx, veh) {
      var halfL = veh.length / 2;
      var halfW = veh.width / 2;
      var isWreck = veh.isWrecked || veh.durability <= 0;

      // 1. Vehicle Drop Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.rect(-halfL - 2, -halfW - 2, veh.length + 4, veh.width + 4);
      ctx.fill();

      // 2. Wheels
      ctx.fillStyle = '#111111';
      var wheelL = Math.max(8, veh.length * 0.22);
      var wheelW = 4;
      var frontWheelX = halfL - wheelL - 3;
      var rearWheelX = -halfL + 3;

      ctx.fillRect(frontWheelX, -halfW - 2, wheelL, wheelW);
      ctx.fillRect(frontWheelX, halfW - 2, wheelL, wheelW);
      ctx.fillRect(rearWheelX, -halfW - 2, wheelL, wheelW);
      ctx.fillRect(rearWheelX, halfW - 2, wheelL, wheelW);

      ctx.fillStyle = '#bdc3c7';
      ctx.fillRect(frontWheelX + 2, -halfW - 2, wheelL - 4, 1);
      ctx.fillRect(frontWheelX + 2, halfW + 1, wheelL - 4, 1);
      ctx.fillRect(rearWheelX + 2, -halfW - 2, wheelL - 4, 1);
      ctx.fillRect(rearWheelX + 2, halfW + 1, wheelL - 4, 1);

      // 3. Bodywork (Chassis) - Charred if wrecked!
      var drawColor = veh.color;
      if (isWreck) {
        drawColor = '#2d2d2d';
      } else if (veh.durability < 40) {
        drawColor = '#5c3a21'; // Rust/scuffed
      }

      ctx.fillStyle = drawColor;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(-halfL, -halfW, veh.length, veh.width, veh.model === 'nysa' ? 4 : 3);
      } else {
        ctx.rect(-halfL, -halfW, veh.length, veh.width);
      }
      ctx.fill();

      if (!isWreck) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
        ctx.lineWidth = 1;
        ctx.strokeRect(-halfL + 1, -halfW + 1, veh.length - 2, veh.width - 2);
      } else {
        // Cracks and burn marks
        ctx.strokeStyle = '#0a0a0a';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-halfL + 4, -halfW + 2);
        ctx.lineTo(0, halfW - 4);
        ctx.lineTo(halfL - 6, -2);
        ctx.stroke();
      }

      // Detailing
      if (veh.model === 'maluch') {
        ctx.fillStyle = isWreck ? '#111' : '#1e272e';
        ctx.fillRect(-halfL + 8, -halfW + 3, veh.length - 15, veh.width - 6);

        ctx.fillStyle = isWreck ? '#222' : veh.color;
        ctx.fillRect(-halfL + 12, -halfW + 4, veh.length - 22, veh.width - 8);

        ctx.fillStyle = '#111111';
        ctx.fillRect(-halfL + 2, -halfW + 4, 3, veh.width - 8);

        ctx.fillStyle = '#d2dae2';
        ctx.fillRect(halfL - 2, -halfW + 2, 2, veh.width - 4);
        ctx.fillRect(-halfL, -halfW + 2, 2, veh.width - 4);
      } else if (veh.model === 'nysa') {
        ctx.fillStyle = isWreck ? '#111' : '#1e272e';
        ctx.fillRect(-halfL + 10, -halfW + 3, veh.length - 14, veh.width - 6);

        ctx.fillStyle = isWreck ? '#333' : '#ecf0f1';
        ctx.fillRect(-halfL + 13, -halfW + 4, veh.length - 18, veh.width - 8);

        ctx.fillStyle = isWreck ? '#222' : veh.color;
        ctx.fillRect(-halfL + 22, -halfW + 3, 2, veh.width - 6);
        ctx.fillRect(-halfL + 34, -halfW + 3, 2, veh.width - 6);

        ctx.fillStyle = '#2d3436';
        ctx.fillRect(halfL - 3, -halfW + 5, 2, veh.width - 10);
      } else if (veh.model === 'polonez') {
        ctx.fillStyle = isWreck ? '#111' : '#1e272e';
        ctx.fillRect(-halfL + 11, -halfW + 3, veh.length - 20, veh.width - 6);

        ctx.fillStyle = isWreck ? '#222' : veh.color;
        ctx.fillRect(-halfL + 14, -halfW + 4, veh.length - 26, veh.width - 8);

        ctx.fillStyle = isWreck ? '#1a1a1a' : '#34495e';
        ctx.fillRect(-halfL + 5, -halfW + 4, 6, veh.width - 8);

        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-halfL + 2, -halfW, veh.length - 4, 1.5);
        ctx.fillRect(-halfL + 2, halfW - 1.5, veh.length - 4, 1.5);
      } else {
        ctx.fillStyle = isWreck ? '#111' : '#1e272e';
        ctx.fillRect(-halfL + 12, -halfW + 3, veh.length - 22, veh.width - 6);

        ctx.fillStyle = isWreck ? '#222' : veh.color;
        ctx.fillRect(-halfL + 15, -halfW + 4, veh.length - 27, veh.width - 8);

        ctx.fillStyle = '#d2dae2';
        ctx.fillRect(halfL - 2, -halfW + 4, 2, veh.width - 8);

        if (!isWreck) {
          ctx.fillStyle = '#f1c40f';
          ctx.fillRect(halfL - 2, -halfW + 2, 2, 3);
          ctx.fillRect(halfL - 2, halfW - 5, 2, 3);
        }
      }

      // Headlights & Taillights (extinguished if wrecked)
      if (!isWreck) {
        ctx.fillStyle = '#f9ca24';
        ctx.fillRect(halfL - 1, -halfW + 2, 2, 4);
        ctx.fillRect(halfL - 1, halfW - 6, 2, 4);

        if (veh.speed > 0.5) {
          ctx.fillStyle = 'rgba(249, 202, 36, 0.12)';
          ctx.beginPath();
          ctx.moveTo(halfL, -halfW + 3);
          ctx.lineTo(halfL + 45, -halfW - 12);
          ctx.lineTo(halfL + 45, -halfW + 10);
          ctx.closePath();
          ctx.fill();

          ctx.beginPath();
          ctx.moveTo(halfL, halfW - 3);
          ctx.lineTo(halfL + 45, halfW - 10);
          ctx.lineTo(halfL + 45, halfW + 12);
          ctx.closePath();
          ctx.fill();
        }

        ctx.fillStyle = veh.brakeLights ? '#ff0000' : '#c0392b';
        ctx.fillRect(-halfL - 1, -halfW + 2, 2, 4);
        ctx.fillRect(-halfL - 1, halfW - 6, 2, 4);

        if (veh.brakeLights) {
          ctx.fillStyle = 'rgba(255, 0, 0, 0.35)';
          ctx.beginPath();
          ctx.arc(-halfL, -halfW + 4, 6, 0, Math.PI * 2);
          ctx.arc(-halfL, halfW - 4, 6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = '#57606f';
        ctx.fillRect(-halfL - 2, halfW - 5, 2, 2);
      }

      // WRECK / ZNISZCZONY Indicator over destroyed car
      if (isWreck) {
        ctx.save();
        ctx.rotate(-veh.angle);
        var wBadgeW = 120;
        var wBadgeH = 20;

        ctx.fillStyle = 'rgba(185, 28, 28, 0.95)';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        if (ctx.roundRect) {
          ctx.roundRect(-wBadgeW / 2, -halfW - 30, wBadgeW, wBadgeH, 4);
        } else {
          ctx.rect(-wBadgeW / 2, -halfW - 30, wBadgeW, wBadgeH);
        }
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('⚠️ WRAK / ZNISZCZONY', 0, -halfW - 20);
        ctx.restore();
      }

      // Boarding indicator over intact stopped NPC cars
      if (!isWreck && veh.isStopped && !veh.isOccupied) {
        var entities = window.GameEntities;
        var player = entities ? entities.player : null;
        if (player && !player.inCar) {
          var dist = Math.hypot(veh.x - player.x, veh.y - player.y);
          if (dist <= 75) {
            ctx.save();
            ctx.rotate(-veh.angle);

            var pulse = Math.sin(this.pulsePhase);
            var pulseScale = 1.0 + 0.12 * pulse;
            var glowAlpha = 0.45 + 0.35 * Math.abs(pulse);

            ctx.strokeStyle = 'rgba(245, 158, 11, ' + glowAlpha + ')';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, veh.radius + 8 + 3 * pulse, 0, Math.PI * 2);
            ctx.stroke();

            var badgeW = 140;
            var badgeH = 24;
            var badgeY = -halfW - 28;

            ctx.save();
            ctx.translate(0, badgeY);
            ctx.scale(pulseScale, pulseScale);

            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 6);
            } else {
              ctx.rect(-badgeW / 2, -badgeH / 2, badgeW, badgeH);
            }
            ctx.fill();

            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.moveTo(-5, badgeH / 2);
            ctx.lineTo(5, badgeH / 2);
            ctx.lineTo(0, badgeH / 2 + 5);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡ [SPACJA] ' + veh.shortName + ' (' + (veh.durability || 100) + '% HP)', 0, 0);

            ctx.restore();
            ctx.restore();
          }
        }
      }
    },

    getNearestStoppedVehicle: function (x, y, maxDist) {
      var limit = typeof maxDist === 'number' ? maxDist : 65;
      var nearest = null;
      var minDist = limit;

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];
        if (veh.isOccupied || veh.isWrecked) continue;

        if (veh.speed < 0.8) {
          var dist = Math.hypot(x - veh.x, y - veh.y);
          if (dist < minDist) {
            minDist = dist;
            nearest = veh;
          }
        }
      }

      return nearest;
    },

    checkVehicleCollision: function (x, y, radius) {
      var r = typeof radius === 'number' ? radius : 14;

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];
        var dist = Math.hypot(x - veh.x, y - veh.y);
        if (dist < veh.radius + r) {
          return {
            collided: true,
            vehicle: veh,
            distance: dist
          };
        }
      }

      return null;
    },

    getVehicles: function () {
      return this.vehicles;
    }
  };

  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    TrafficEngine.init(window.WarsawMap);
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      TrafficEngine.init(window.WarsawMap);
    });
  }

  window.TrafficEngine = TrafficEngine;
})();
