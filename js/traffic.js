/**
 * js/traffic.js - Autonomous Retro NPC Traffic Engine
 * GTA Warszawa - Sprint 2.0 (SCRUM-230 & SCRUM-235)
 *
 * Implements: window.TrafficEngine contract specified in DESIGN.md:
 * - init(map): Spawns autonomous retro Polish NPC vehicles (density boosted: 20-24 cars)
 * - Retro Models:
 *     - Fiat 126p (Maluch)
 *     - FSO Polonez Caro
 *     - Nysa 522
 *     - Fiat 125p (Duży Fiat)
 * - update(dt, map, playerVehicle): Moves NPC cars along lanes, manages yielding/braking,
 *   smooth acceleration, intersection traffic light cycles, and car-to-car collision resolution
 * - draw(ctx, camera): Renders retro vehicle chassis, wheels, headlights, brake lights,
 *   exhaust smoke, and vivid pulsating boarding indicators when player is in boarding range
 * - vehicles: Array of vehicle objects
 * - getNearestStoppedVehicle(x, y, maxDist): Returns nearest vehicle eligible for entry (dist < 65 && speed < 0.8) or null
 * - checkVehicleCollision(x, y, radius): Checks if coordinates collide with any active NPC vehicle
 * - getVehicles(): Accessor for the active vehicle array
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
    spawnCount: 22, // Intensified density for vibrant Warsaw traffic (SCRUM-235)
    mapRef: null,
    trafficLightTimer: 0,
    isCentrumHalted: false, // Periodic intersection halt
    pulsePhase: 0,          // Animation cycle for vivid pulsating boarding indicator

    /**
     * Generates baseline road corridors and waypoints matching Warsaw roads.
     * Uses map.getWaypoints() if provided by WarsawMap; otherwise builds robust
     * default routes along Warsaw's major arteries.
     */
    buildRoadRoutes: function (map) {
      if (map && typeof map.getWaypoints === 'function') {
        var wp = map.getWaypoints();
        if (Array.isArray(wp) && wp.length >= 8) {
          // If detailed lane endpoints can be extracted or grouped, map into arterial routes
          // We also retain comprehensive multi-lane corridors for steady traffic loops
        }
      }

      // High-density Warsaw arterial two-way road corridors
      return [
        // 1. Al. Jerozolimskie (East-West through Centrum, y ~ 1100, h = 100)
        // Eastbound lane (y ~ 1125, angle = 0)
        {
          name: 'Al. Jerozolimskie East',
          startX: 80,
          endX: 3120,
          startY: 1125,
          endY: 1125,
          angle: 0,
          axis: 'x',
          dir: 1
        },
        // Westbound lane (y ~ 1175, angle = PI)
        {
          name: 'Al. Jerozolimskie West',
          startX: 3120,
          endX: 80,
          startY: 1175,
          endY: 1175,
          angle: Math.PI,
          axis: 'x',
          dir: -1
        },

        // 2. Marszałkowska (North-South passing PKiN, x ~ 1550, w = 90, y: 320 to 1680)
        // Southbound lane (x ~ 1572, angle = PI/2)
        {
          name: 'Marszałkowska South',
          startX: 1572,
          endX: 1572,
          startY: 320,
          endY: 1680,
          angle: Math.PI / 2,
          axis: 'y',
          dir: 1
        },
        // Northbound lane (x ~ 1618, angle = -PI/2)
        {
          name: 'Marszałkowska North',
          startX: 1618,
          endX: 1618,
          startY: 1680,
          endY: 320,
          angle: -Math.PI / 2,
          axis: 'y',
          dir: -1
        },

        // 3. Al. Niepodległości / Puławska (x ~ 1100, w = 90, y: 720 to 2380)
        // Southbound lane (x ~ 1122, angle = PI/2)
        {
          name: 'Puławska South',
          startX: 1122,
          endX: 1122,
          startY: 720,
          endY: 2380,
          angle: Math.PI / 2,
          axis: 'y',
          dir: 1
        },
        // Northbound lane (x ~ 1168, angle = -PI/2)
        {
          name: 'Puławska North',
          startX: 1168,
          endX: 1168,
          startY: 2380,
          endY: 720,
          angle: -Math.PI / 2,
          axis: 'y',
          dir: -1
        },

        // 4. Trasa Łazienkowska (East-West through Wisła, y ~ 1450, h = 90, x: 220 to 3080)
        // Eastbound lane (y ~ 1472, angle = 0)
        {
          name: 'Trasa Łazienkowska East',
          startX: 220,
          endX: 3080,
          startY: 1472,
          endY: 1472,
          angle: 0,
          axis: 'x',
          dir: 1
        },
        // Westbound lane (y ~ 1518, angle = PI)
        {
          name: 'Trasa Łazienkowska West',
          startX: 3080,
          endX: 220,
          startY: 1518,
          endY: 1518,
          angle: Math.PI,
          axis: 'x',
          dir: -1
        },

        // 5. Wisłostrada (North-South Highway, x ~ 2180, w = 120, y: 40 to 2360)
        // Southbound lane (x ~ 2210, angle = PI/2)
        {
          name: 'Wisłostrada South',
          startX: 2210,
          endX: 2210,
          startY: 40,
          endY: 2360,
          angle: Math.PI / 2,
          axis: 'y',
          dir: 1
        },
        // Northbound lane (x ~ 2270, angle = -PI/2)
        {
          name: 'Wisłostrada North',
          startX: 2270,
          endX: 2270,
          startY: 2360,
          endY: 40,
          angle: -Math.PI / 2,
          axis: 'y',
          dir: -1
        },

        // 6. Ursynów Ciszewskiego / Płaskowickiej (East-West, y ~ 1900, h = 80, x: 420 to 1580)
        // Eastbound lane (y ~ 1920, angle = 0)
        {
          name: 'Ciszewskiego East',
          startX: 420,
          endX: 1580,
          startY: 1920,
          endY: 1920,
          angle: 0,
          axis: 'x',
          dir: 1
        },
        // Westbound lane (y ~ 1960, angle = PI)
        {
          name: 'Ciszewskiego West',
          startX: 1580,
          endX: 420,
          startY: 1960,
          endY: 1960,
          angle: Math.PI,
          axis: 'x',
          dir: -1
        },

        // 7. Al. KEN Ursynów (North-South, x ~ 800, w = 80, y: 1520 to 2380)
        // Southbound (x ~ 820, angle = PI/2)
        {
          name: 'Al. KEN South',
          startX: 820,
          endX: 820,
          startY: 1520,
          endY: 2380,
          angle: Math.PI / 2,
          axis: 'y',
          dir: 1
        },
        // Northbound (x ~ 860, angle = -PI/2)
        {
          name: 'Al. KEN North',
          startX: 860,
          endX: 860,
          startY: 2380,
          endY: 1520,
          angle: -Math.PI / 2,
          axis: 'y',
          dir: -1
        },

        // 8. Trasa W-Z / Most Śląsko-Dąbrowski (East-West, y ~ 550, h = 80, x: 820 to 2980)
        // Eastbound (y ~ 570, angle = 0)
        {
          name: 'Trasa W-Z East',
          startX: 820,
          endX: 2980,
          startY: 570,
          endY: 570,
          angle: 0,
          axis: 'x',
          dir: 1
        },
        // Westbound (y ~ 610, angle = PI)
        {
          name: 'Trasa W-Z West',
          startX: 2980,
          endX: 820,
          startY: 610,
          endY: 610,
          angle: Math.PI,
          axis: 'x',
          dir: -1
        }
      ];
    },

    /**
     * Initializes the traffic engine and spawns autonomous retro NPC vehicles.
     * Boosted vehicle density to 20-24 cars across major arteries.
     */
    init: function (map) {
      this.mapRef = map || window.WarsawMap || null;
      var routes = this.buildRoadRoutes(this.mapRef);
      this.vehicles = [];

      var vehicleCount = this.spawnCount;
      for (var i = 0; i < vehicleCount; i++) {
        var routeIndex = i % routes.length;
        var route = routes[routeIndex];

        // Pick retro model sequentially across Polish classics
        var modelKey = MODEL_KEYS[i % MODEL_KEYS.length];
        var preset = RETRO_MODELS[modelKey];
        var color = preset.colors[i % preset.colors.length];

        // Evenly staggered placement along route length to avoid initial overlap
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
          exhaustTimer: Math.random() * 10
        };

        this.vehicles.push(vehicle);
      }

      console.log('TrafficEngine initialized: ' + this.vehicles.length + ' retro NPC vehicles on Warsaw streets.');
    },

    /**
     * Resolves physical overlap between two vehicles (car-to-car collision resolution).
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

        // If one is occupied by player, push NPC car away more strongly
        if (v1.isOccupied && !v2.isOccupied) {
          v2.x += nx * overlap * 1.6;
          v2.y += ny * overlap * 1.6;
          v2.speed = Math.max(v2.speed - 0.5, 0);
        } else if (v2.isOccupied && !v1.isOccupied) {
          v1.x -= nx * overlap * 1.6;
          v1.y -= ny * overlap * 1.6;
          v1.speed = Math.max(v1.speed - 0.5, 0);
        } else {
          // Both NPC cars: separate equally
          v1.x -= nx * overlap;
          v1.y -= ny * overlap;
          v2.x += nx * overlap;
          v2.y += ny * overlap;
          v1.speed = Math.max(v1.speed - 0.2, 0);
          v2.speed = Math.max(v2.speed - 0.2, 0);
        }
      }
    },

    /**
     * Main update loop for traffic simulation:
     * - Advances cars along designated routes/lanes
     * - Checks for obstacles, pedestrians (player), player vehicle, other NPC cars
     * - Manages lane following, stopping distance, intersection pauses, and collision separation
     */
    update: function (dt, map, playerVehicle) {
      var activeMap = map || this.mapRef || window.WarsawMap;
      var entities = window.GameEntities;
      var player = entities ? entities.player : null;
      var playerCar = playerVehicle || (entities ? (entities.currentVehicle || entities.car) : null);

      var timeDelta = typeof dt === 'number' && dt > 0 ? dt : 0.016;

      // Update pulsing phase for vivid boarding indicators
      this.pulsePhase = (this.pulsePhase + timeDelta * 4) % (Math.PI * 2);

      // Periodic intersection traffic light cycle (every 6 seconds)
      this.trafficLightTimer += timeDelta;
      if (this.trafficLightTimer > 6.0) {
        this.trafficLightTimer = 0;
        this.isCentrumHalted = !this.isCentrumHalted;
      }

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];

        // If a vehicle has been hijacked and is currently driven by player,
        // its physics are governed by player inputs (handled in entities.js)
        if (veh.isOccupied) {
          continue;
        }

        var route = veh.route;
        var shouldStop = false;
        var reason = null;

        // 1. Check distance to next car ahead in the same lane / route
        for (var j = 0; j < this.vehicles.length; j++) {
          if (i === j) continue;
          var other = this.vehicles[j];
          var distToOther = Math.hypot(veh.x - other.x, veh.y - other.y);

          // If car is close ahead in same directional cone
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

        // 2. Check distance to player (swordsman on foot)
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

        // 3. Check distance to player's vehicle (Syrena Sport or hijacked car)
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

        // 4. Check intersection yield (Centrum crossroads near PKiN / Centralny)
        if (!shouldStop && this.isCentrumHalted) {
          var isAtCentrumIntersection =
            veh.x >= 1480 && veh.x <= 1640 &&
            veh.y >= 1060 && veh.y <= 1220;
          if (isAtCentrumIntersection) {
            shouldStop = true;
            reason = 'traffic_light';
          }
        }

        // 5. Apply acceleration or braking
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

        // 6. Move vehicle forward along route
        var moveStep = veh.speed;
        veh.x += Math.cos(veh.angle) * moveStep;
        veh.y += Math.sin(veh.angle) * moveStep;

        // 7. Route boundary looping / turnaround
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

        // 8. Environmental collision check (failsafe: if vehicle strayed into wall or river)
        if (activeMap && typeof activeMap.checkCollision === 'function') {
          if (activeMap.checkCollision(veh.x, veh.y, veh.radius)) {
            veh.speed = 0;
            veh.isStopped = true;
          }
        }

        // Exhaust smoke cadence
        veh.exhaustTimer += 0.1;
      }

      // 9. Mutual vehicle-to-vehicle collision resolution pass (SCRUM-235)
      for (var a = 0; a < this.vehicles.length; a++) {
        for (var b = a + 1; b < this.vehicles.length; b++) {
          this.resolveCarCollision(this.vehicles[a], this.vehicles[b]);
        }
      }

      // Also resolve collision between NPC vehicles and player's vehicle
      if (playerCar) {
        for (var k = 0; k < this.vehicles.length; k++) {
          if (this.vehicles[k] !== playerCar) {
            this.resolveCarCollision(playerCar, this.vehicles[k]);
          }
        }
      }
    },

    /**
     * Renders all autonomous retro NPC vehicles within camera viewport.
     * Pixelated procedural canvas rendering: chassis, windows, bumpers, headlights, taillights,
     * and vivid pulsating boarding indicators over stopped cars.
     */
    draw: function (ctx, camera) {
      if (!ctx) return;
      var cam = camera || (window.WarsawMap && window.WarsawMap.camera) || { x: 0, y: 0 };
      var camX = cam.x || 0;
      var camY = cam.y || 0;
      var vpW = cam.viewportWidth || 960;
      var vpH = cam.viewportHeight || 600;

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];

        // Viewport culling with padding for indicators & shadows
        if (
          veh.x + veh.length + 50 < camX ||
          veh.x - veh.length - 50 > camX + vpW ||
          veh.y + veh.length + 50 < camY ||
          veh.y - veh.length - 50 > camY + vpH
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
      }
    },

    /**
     * Specialized procedural retro rendering per Polish vehicle model.
     */
    renderRetroVehicle: function (ctx, veh) {
      var halfL = veh.length / 2;
      var halfW = veh.width / 2;

      // 1. Vehicle Drop Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.beginPath();
      ctx.rect(-halfL - 2, -halfW - 2, veh.length + 4, veh.width + 4);
      ctx.fill();

      // 2. Wheels (black rubber)
      ctx.fillStyle = '#111111';
      var wheelL = Math.max(8, veh.length * 0.22);
      var wheelW = 4;
      var frontWheelX = halfL - wheelL - 3;
      var rearWheelX = -halfL + 3;

      ctx.fillRect(frontWheelX, -halfW - 2, wheelL, wheelW);
      ctx.fillRect(frontWheelX, halfW - 2, wheelL, wheelW);
      ctx.fillRect(rearWheelX, -halfW - 2, wheelL, wheelW);
      ctx.fillRect(rearWheelX, halfW - 2, wheelL, wheelW);

      // Steel wheel hubs
      ctx.fillStyle = '#bdc3c7';
      ctx.fillRect(frontWheelX + 2, -halfW - 2, wheelL - 4, 1);
      ctx.fillRect(frontWheelX + 2, halfW + 1, wheelL - 4, 1);
      ctx.fillRect(rearWheelX + 2, -halfW - 2, wheelL - 4, 1);
      ctx.fillRect(rearWheelX + 2, halfW + 1, wheelL - 4, 1);

      // 3. Bodywork (Chassis)
      ctx.fillStyle = veh.color;
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(-halfL, -halfW, veh.length, veh.width, veh.model === 'nysa' ? 4 : 3);
      } else {
        ctx.rect(-halfL, -halfW, veh.length, veh.width);
      }
      ctx.fill();

      // Body accent / subtle highlight
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 1;
      ctx.strokeRect(-halfL + 1, -halfW + 1, veh.length - 2, veh.width - 2);

      // Model-specific detailing:
      if (veh.model === 'maluch') {
        // Fiat 126p: Compact shape, rear engine air grilles, small hood
        ctx.fillStyle = '#1e272e';
        ctx.fillRect(-halfL + 8, -halfW + 3, veh.length - 15, veh.width - 6);

        // Roof panel
        ctx.fillStyle = veh.color;
        ctx.fillRect(-halfL + 12, -halfW + 4, veh.length - 22, veh.width - 8);

        // Rear engine air intake slots (Maluch trademark!)
        ctx.fillStyle = '#111111';
        ctx.fillRect(-halfL + 2, -halfW + 4, 3, veh.width - 8);

        // Chrome bumper
        ctx.fillStyle = '#d2dae2';
        ctx.fillRect(halfL - 2, -halfW + 2, 2, veh.width - 4);
        ctx.fillRect(-halfL, -halfW + 2, 2, veh.width - 4);
      } else if (veh.model === 'nysa') {
        // Nysa 522: Van / minibus silhouette, flat front, white or cream roof option
        ctx.fillStyle = '#1e272e';
        ctx.fillRect(-halfL + 10, -halfW + 3, veh.length - 14, veh.width - 6);

        // White/cream van roof
        ctx.fillStyle = '#ecf0f1';
        ctx.fillRect(-halfL + 13, -halfW + 4, veh.length - 18, veh.width - 8);

        // Side window pillars
        ctx.fillStyle = veh.color;
        ctx.fillRect(-halfL + 22, -halfW + 3, 2, veh.width - 6);
        ctx.fillRect(-halfL + 34, -halfW + 3, 2, veh.width - 6);

        // Flat cab radiator grill
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(halfL - 3, -halfW + 5, 2, veh.width - 10);
      } else if (veh.model === 'polonez') {
        // FSO Polonez: Fastback rear hatch, trapezoidal nose
        ctx.fillStyle = '#1e272e';
        ctx.fillRect(-halfL + 11, -halfW + 3, veh.length - 20, veh.width - 6);

        // Roof
        ctx.fillStyle = veh.color;
        ctx.fillRect(-halfL + 14, -halfW + 4, veh.length - 26, veh.width - 8);

        // Fastback rear glass
        ctx.fillStyle = '#34495e';
        ctx.fillRect(-halfL + 5, -halfW + 4, 6, veh.width - 8);

        // Black plastic side rub strips (Polonez Caro styling)
        ctx.fillStyle = '#2d3436';
        ctx.fillRect(-halfL + 2, -halfW, veh.length - 4, 1.5);
        ctx.fillRect(-halfL + 2, halfW - 1.5, veh.length - 4, 1.5);
      } else {
        // Fiat 125p (Duży Fiat): Classic three-box sedan, chrome grille, prominent hood & trunk
        ctx.fillStyle = '#1e272e';
        ctx.fillRect(-halfL + 12, -halfW + 3, veh.length - 22, veh.width - 6);

        // Sedan Roof
        ctx.fillStyle = veh.color;
        ctx.fillRect(-halfL + 15, -halfW + 4, veh.length - 27, veh.width - 8);

        // Chrome rectangular grille
        ctx.fillStyle = '#d2dae2';
        ctx.fillRect(halfL - 2, -halfW + 4, 2, veh.width - 8);

        // Dual round headlights
        ctx.fillStyle = '#f1c40f';
        ctx.fillRect(halfL - 2, -halfW + 2, 2, 3);
        ctx.fillRect(halfL - 2, halfW - 5, 2, 3);
      }

      // 4. Headlights (amber/warm retro white)
      ctx.fillStyle = '#f9ca24';
      ctx.fillRect(halfL - 1, -halfW + 2, 2, 4);
      ctx.fillRect(halfL - 1, halfW - 6, 2, 4);

      // Light beam cone when moving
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

      // 5. Taillights (Red / Bright brake lights)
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

      // 6. Exhaust pipe & smoke puff
      ctx.fillStyle = '#57606f';
      ctx.fillRect(-halfL - 2, halfW - 5, 2, 2);

      if (veh.speed > 0.4 && Math.sin(veh.exhaustTimer) > 0.4) {
        ctx.fillStyle = 'rgba(220, 221, 225, 0.28)';
        ctx.beginPath();
        ctx.arc(-halfL - 5, halfW - 4, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Vivid pulsating hijack indicators over stopped NPC cars when player is in boarding range (SCRUM-235)
      if (veh.isStopped && !veh.isOccupied) {
        var entities = window.GameEntities;
        var player = entities ? entities.player : null;
        if (player && !player.inCar) {
          var dist = Math.hypot(veh.x - player.x, veh.y - player.y);
          if (dist <= 75) {
            ctx.save();
            ctx.rotate(-veh.angle); // Render upright billboard badge above vehicle

            var pulse = Math.sin(this.pulsePhase);
            var pulseScale = 1.0 + 0.12 * pulse;
            var glowAlpha = 0.45 + 0.35 * Math.abs(pulse);

            // Glowing circular halo around car
            ctx.strokeStyle = 'rgba(245, 158, 11, ' + glowAlpha + ')';
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, veh.radius + 8 + 3 * pulse, 0, Math.PI * 2);
            ctx.stroke();

            // Upright pulsating banner badge
            var badgeW = 140;
            var badgeH = 24;
            var badgeY = -halfW - 28;

            ctx.save();
            ctx.translate(0, badgeY);
            ctx.scale(pulseScale, pulseScale);

            // Badge Background
            ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
            ctx.beginPath();
            if (ctx.roundRect) {
              ctx.roundRect(-badgeW / 2, -badgeH / 2, badgeW, badgeH, 6);
            } else {
              ctx.rect(-badgeW / 2, -badgeH / 2, badgeW, badgeH);
            }
            ctx.fill();

            // Bright golden glowing border
            ctx.strokeStyle = '#f59e0b';
            ctx.lineWidth = 1.8;
            ctx.stroke();

            // Downward pointer arrow
            ctx.fillStyle = '#f59e0b';
            ctx.beginPath();
            ctx.moveTo(-5, badgeH / 2);
            ctx.lineTo(5, badgeH / 2);
            ctx.lineTo(0, badgeH / 2 + 5);
            ctx.closePath();
            ctx.fill();

            // Text: [SPACJA] Wsiądź: [Nazwa]
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 10px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚡ [SPACJA] ' + veh.shortName, 0, 0);

            ctx.restore();
            ctx.restore();
          }
        }
      }
    },

    /**
     * Contract method specified in DESIGN.md:
     * Returns the nearest stopped vehicle eligible for entry (dist < maxDist && speed < 0.8), or null.
     */
    getNearestStoppedVehicle: function (x, y, maxDist) {
      var limit = typeof maxDist === 'number' ? maxDist : 65;
      var nearest = null;
      var minDist = limit;

      for (var i = 0; i < this.vehicles.length; i++) {
        var veh = this.vehicles[i];
        if (veh.isOccupied) continue;

        // Eligible if stopped or crawling slowly (< 0.8 speed)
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

    /**
     * Contract method specified in DESIGN.md:
     * Checks if coordinates (x, y) with radius collide with any active NPC vehicle.
     */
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

    /**
     * Returns all active vehicles in traffic.
     */
    getVehicles: function () {
      return this.vehicles;
    }
  };

  // Initialize once DOM is ready or map is present
  if (document.readyState === 'complete' || document.readyState === 'interactive') {
    TrafficEngine.init(window.WarsawMap);
  } else {
    document.addEventListener('DOMContentLoaded', function () {
      TrafficEngine.init(window.WarsawMap);
    });
  }

  // Expose to window adhering to DESIGN.md
  window.TrafficEngine = TrafficEngine;
})();
