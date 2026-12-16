/**
<<<<<<< HEAD
 * js/map.js - Warsaw Map Engine, Camera System, Retro Architecture & Wayfinding System
 * GTA Warszawa (D'Artagnan Ursynów) - Sprint 3.0 Retro Edition
=======
 * js/map.js - Warsaw Map Engine, Retro Architecture & Wayfinding System
 * GTA Warszawa (D'Artagnan Ursynów) - Sprint 2.0 / Sprint 3.0 Retro Edition
>>>>>>> 0ca8b41 (feat(SCRUM-231,SCRUM-233): implement multi-vehicle hijacking presets, retro tour guide, and cache-busted demo assets)
 *
 * Implements: window.WarsawMap contract specified in DESIGN.md:
 * - init()
 * - draw(ctx, camera)
 * - checkCollision(x, y, radius)
 * - getDistrict(x, y)
 * - getWaypoints(): Array of lane coordinates { x, y, dir, lane, roadName, angle, roadType } for NPC traffic
<<<<<<< HEAD
 * - teleportTo(landmarkKey, entity): Instant camera & player navigation to landmarks ('ursynow', 'pkin', 'centralny')
=======
 * - teleportTo(landmarkKey, entity): Quick teleportation hook for interactive Warsaw tour guide
>>>>>>> 0ca8b41 (feat(SCRUM-231,SCRUM-233): implement multi-vehicle hijacking presets, retro tour guide, and cache-busted demo assets)
 * - camera: { x, y, viewportWidth, viewportHeight, update(targetX, targetY) }
 *
 * Enhanced in SCRUM-229 & SCRUM-234:
 * - Landmark procedural rendering:
 *   * PKiN: Multi-tier socrealist setbacks, illuminated Millennium clock with hands, Corinthian colonnades, golden spire with pulsating aviation red beacon glow
 *   * Dworzec Centralny: Modernist wavy shell canopy roof with prestressed ribs, illuminated glass concourse hall, underground tracks, covered bus bay & glowing retro neon
 *   * Alternatywy 4: High-contrast prefabricated concrete slab (wielka płyta OWT-67), balcony loggias with laundry, staircase shafts (I, II, III), TV antennas, Anioł's janitor lodge, classic glowing retro neon banner
 *   * Klub D'Artagnan Ursynów: Fencing academy with competition pistes, gold crest, crossed épées & banners
 * - City Wayfinding / Street Signposts & Drogowskazy across Warsaw districts (Al. Jerozolimskie, Marszałkowska, Puławska, KEN, Wisłostrada)
 */

(function () {
  'use strict';

  var WORLD_WIDTH = 3200;
  var WORLD_HEIGHT = 2400;
  var VIEWPORT_WIDTH = 960;
  var VIEWPORT_HEIGHT = 600;

  var WarsawMap = {
    width: WORLD_WIDTH,
    height: WORLD_HEIGHT,

    // District zones for identification
    districts: [
      { id: 'centrum', name: 'Centrum (PKiN & Dworzec Centralny)', minX: 1000, maxX: 2200, minY: 700, maxY: 1500 },
      { id: 'ursynow', name: 'Ursynów - Alternatywy 4 & Klub Szermierczy', minX: 400, maxX: 1600, minY: 1550, maxY: 2350 },
      { id: 'mokotow', name: 'Mokotów', minX: 400, maxX: 1700, minY: 1100, maxY: 1550 },
      { id: 'zoliborz', name: 'Żoliborz', minX: 1100, maxX: 2200, minY: 100, maxY: 700 },
      { id: 'wola', name: 'Wola', minX: 200, maxX: 1000, minY: 500, maxY: 1200 },
      { id: 'praga', name: 'Praga Północ / Południe', minX: 2450, maxX: 3100, minY: 200, maxY: 2200 },
      { id: 'wisla', name: 'Wisłostrada / Bulwary Wiślane', minX: 2150, maxX: 2500, minY: 0, maxY: 2400 }
    ],

    // Obstacles: buildings, water bodies, monuments
    obstacles: [],

    // Roads layout
    roads: [],

    // Bridges crossing Wisła
    bridges: [],

    // Special landmarks with custom rendering
    landmarks: [],

    // Street road signs / drogowskazy at major intersections
    roadSigns: [],
    signposts: [],

    // Traffic waypoints cache
    waypoints: [],

    // Camera object conforming to DESIGN.md
    camera: {
      x: 1000,
      y: 1800,
      viewportWidth: VIEWPORT_WIDTH,
      viewportHeight: VIEWPORT_HEIGHT,

      update: function (targetX, targetY) {
        if (typeof targetX !== 'number' || typeof targetY !== 'number') return;
        // Smooth camera centering on target
        var desiredX = targetX - this.viewportWidth / 2;
        var desiredY = targetY - this.viewportHeight / 2;

        // Smooth interpolation (lerp)
        this.x += (desiredX - this.x) * 0.12;
        this.y += (desiredY - this.y) * 0.12;

        // Clamp to world boundaries
        if (this.x < 0) this.x = 0;
        if (this.y < 0) this.y = 0;
        if (this.x > WORLD_WIDTH - this.viewportWidth) {
          this.x = WORLD_WIDTH - this.viewportWidth;
        }
        if (this.y > WORLD_HEIGHT - this.viewportHeight) {
          this.y = WORLD_HEIGHT - this.viewportHeight;
        }
      }
    },

    init: function () {
      this.roads = [
        // Wisłostrada (North-South Highway along the west bank of Wisła)
        { x: 2180, y: 0, w: 120, h: WORLD_HEIGHT, type: 'highway', name: 'Wisłostrada' },

        // Aleje Jerozolimskie (East-West through Centrum)
        { x: 0, y: 1100, w: WORLD_WIDTH, h: 100, type: 'avenue', name: 'Al. Jerozolimskie' },

        // Marszałkowska (North-South passing PKiN)
        { x: 1550, y: 300, w: 90, h: 1400, type: 'avenue', name: 'ul. Marszałkowska' },

        // Al. Niepodległości -> Puławska -> Ursynów
        { x: 1100, y: 700, w: 90, h: 1700, type: 'avenue', name: 'Al. Niepodległości / Puławska' },

        // Al. Komisji Edukacji Narodowej (KEN) in Ursynów
        { x: 800, y: 1500, w: 80, h: 900, type: 'street', name: 'Al. KEN (Ursynów)' },
        { x: 400, y: 1900, w: 1200, h: 80, type: 'street', name: 'ul. Ciszewskiego / Płaskowickiej' },

        // Świętokrzyska (East-West Centrum)
        { x: 900, y: 850, w: 1400, h: 80, type: 'street', name: 'ul. Świętokrzyska' },

        // Trasa Łazienkowska (East-West connector to Praga)
        { x: 200, y: 1450, w: 2900, h: 90, type: 'highway', name: 'Trasa Łazienkowska' },

        // Trasa W-Z / Most Śląsko-Dąbrowski
        { x: 800, y: 550, w: 2200, h: 80, type: 'avenue', name: 'Trasa W-Z' },

        // Local connecting streets in Ursynów
        { x: 550, y: 1650, w: 750, h: 60, type: 'local', name: 'ul. Romera' },
        { x: 550, y: 2150, w: 900, h: 60, type: 'local', name: 'ul. Gandhi' }
      ];

      // Bridges across Wisła (safe zones where river collision is bypassed)
      this.bridges = [
        { x: 2280, y: 540, w: 240, h: 100, name: 'Most Śląsko-Dąbrowski' },
        { x: 2280, y: 1090, w: 240, h: 120, name: 'Most Poniatowskiego' },
        { x: 2280, y: 1440, w: 240, h: 110, name: 'Most Łazienkowski' }
      ];

      // Static Obstacles: Procedural retro landmarks & buildings
      this.obstacles = [
        // --- PKiN COMPLEX (Pałac Kultury i Nauki - Socialist Realist tiers & spire) ---
        {
          id: 'pkin',
          x: 1340,
          y: 910,
          w: 180,
          h: 170,
          type: 'landmark_pkin',
          name: 'Pałac Kultury i Nauki (PKiN)',
          color: '#dcdde1'
        },

        // --- DWORZEC CENTRALNY (Modernist curved butterfly wing roof & glass concourse) ---
        {
          id: 'dworzec_centralny',
          x: 1180,
          y: 940,
          w: 140,
          h: 130,
          type: 'landmark_centralny',
          name: 'Dworzec Centralny Warszawa',
          color: '#2c3e50'
        },

        // --- ALTERNATYWY 4 (Ursynów Wielka Płyta, numbered staircases & Anioł's lodge) ---
        {
          id: 'alternatywy_4',
          x: 620,
          y: 1980,
          w: 160,
          h: 110,
          type: 'landmark_alternatywy',
          name: 'Ursynów - Alternatywy 4 (Wielka Płyta)',
          color: '#b2bec3'
        },

        // --- KLUB D'ARTAGNAN URSYNÓW (Fencing Club with crest & flags) ---
        {
          id: 'klub_dartagnan',
          x: 620,
          y: 1730,
          w: 150,
          h: 130,
          type: 'landmark_dartagnan',
          name: 'Szermierczy Klub D\'Artagnan Ursynów',
          color: '#2d3436'
        },

        // Additional Ursynów / Stokłosy blocks
        { x: 860, y: 1740, w: 120, h: 110, type: 'building', name: 'Ursynowskie Centrum Sportu', color: '#34495e' },
        { x: 850, y: 1990, w: 160, h: 120, type: 'landmark_alternatywy', name: 'Spółdzielnia Stokłosy - Blok 2', color: '#95a5a6' },

        // Mokotów office buildings / Mordor
        { x: 650, y: 1250, w: 160, h: 140, type: 'building', name: 'Mordor Domaniewska', color: '#34495e' },
        { x: 870, y: 1250, w: 140, h: 130, type: 'building', name: 'Galeria Mokotów', color: '#2980b9' },

        // Centrum commercial & skyscrapers
        { x: 1680, y: 730, w: 130, h: 100, type: 'building', name: 'Biurowce Marszałkowska', color: '#34495e' },
        { x: 1680, y: 920, w: 150, h: 140, type: 'building', name: 'Domy Towarowe Wars Sawa Junior', color: '#7f8c8d' },
        { x: 1380, y: 730, w: 130, h: 90, type: 'building', name: 'Centrum Królewska', color: '#576574' },

        // Żoliborz residential blocks
        { x: 1250, y: 350, w: 160, h: 140, type: 'building', name: 'Wille Żoliborz Oficerski', color: '#8395a7' },
        { x: 1470, y: 350, w: 150, h: 130, type: 'building', name: 'Plac Wilsona Północ', color: '#718093' },

        // Praga historical blocks & Koneser
        { x: 2600, y: 700, w: 160, h: 150, type: 'building', name: 'Kamienice Praga Targowa', color: '#84817a' },
        { x: 2600, y: 950, w: 180, h: 120, type: 'building', name: 'Centrum Koneser Praga', color: '#b33939' },
        { x: 2600, y: 1600, w: 170, h: 160, type: 'building', name: 'Saska Kępa Kamienice', color: '#596275' },

        // PGE Narodowy (National Stadium)
        { x: 2550, y: 1250, w: 220, h: 160, type: 'building', name: 'PGE Narodowy', color: '#eb4d4b' }
      ];

      // Landmarks definitions for visual HUD highlights, banners, and teleporter targets
      this.landmarks = [
        {
          key: 'pkin',
          name: 'Pałac Kultury i Nauki (PKiN)',
          x: 1430,
          y: 995,
          teleportX: 1550,
          teleportY: 1150,
          district: 'Centrum',
          icon: '🏛️',
          teleportX: 1540,
          teleportY: 1120
        },
        {
          key: 'centralny',
          name: 'Dworzec Centralny',
          x: 1250,
          y: 1005,
          teleportX: 1250,
          teleportY: 1140,
          district: 'Centrum',
          icon: '🚆',
          teleportX: 1220,
          teleportY: 1130
        },
        {
          key: 'ursynow',
          name: 'Alternatywy 4 (Ursynów)',
          x: 700,
          y: 2035,
          teleportX: 680,
          teleportY: 1920,
          district: 'Ursynów',
          icon: '🏢',
          teleportX: 680,
          teleportY: 1910
        },
        {
          key: 'dartagnan',
          name: 'Klub Szermierczy D\'Artagnan Ursynów',
          x: 695,
          y: 1795,
          teleportX: 680,
          teleportY: 1880,
          district: 'Ursynów',
          icon: '🤺',
          teleportX: 710,
          teleportY: 1880
        },
        {
          key: 'narodowy',
          name: 'PGE Narodowy',
          x: 2660,
          y: 1330,
          teleportX: 2500,
          teleportY: 1420,
          district: 'Praga',
          icon: '🏟️',
          teleportX: 2500,
          teleportY: 1460
        },
        {
<<<<<<< HEAD
          key: 'wisla',
=======
          key: 'syrenka',
>>>>>>> 0ca8b41 (feat(SCRUM-231,SCRUM-233): implement multi-vehicle hijacking presets, retro tour guide, and cache-busted demo assets)
          name: 'Syrenka Warszawska / Bulwary',
          x: 2250,
          y: 800,
          teleportX: 2240,
          teleportY: 820,
          district: 'Wisłostrada',
          icon: '🧜‍♀️',
          teleportX: 2210,
          teleportY: 820
        }
      ];

      // Street road signs / drogowskazy placed at key city intersections
      this.roadSigns = [
        // Intersection: Al. Jerozolimskie / Marszałkowska (Centrum near PKiN)
        {
          x: 1520,
          y: 1080,
          title: 'RONDO DMOWSKIEGO',
          destinations: [
            { text: 'PKiN / Śródmieście', arrow: '←', color: '#f1c40f' },
            { text: 'Praga / Most Poniatowskiego', arrow: '→', color: '#ffffff' },
            { text: 'Ursynów / Puławska', arrow: '↓', color: '#2ecc71' }
          ]
        },
        // Intersection: Al. Jerozolimskie / Al. Jana Pawła II (Dworzec Centralny)
        {
          x: 1150,
          y: 1080,
          title: 'DWORZEC CENTRALNY',
          destinations: [
            { text: 'PKiN / Centrum', arrow: '→', color: '#f1c40f' },
            { text: 'Wola / Zachodni', arrow: '←', color: '#ffffff' },
            { text: 'Mokotów / Ursynów', arrow: '↓', color: '#2ecc71' }
          ]
        },
        // Intersection: Al. Niepodległości / Trasa Łazienkowska
        {
          x: 1080,
          y: 1430,
          title: 'WĘZEŁ ŁAZIENKOWSKA',
          destinations: [
            { text: 'Centrum (PKiN)', arrow: '↑', color: '#f1c40f' },
            { text: 'Praga (PGE Narodowy)', arrow: '→', color: '#3498db' },
            { text: 'Ursynów - Alternatywy 4', arrow: '↓', color: '#2ecc71' }
          ]
        },
        // Intersection: Al. KEN / Ciszewskiego (Ursynów start area)
        {
          x: 770,
          y: 1880,
          title: 'URSYNÓW PÓŁNOCNY',
          destinations: [
            { text: 'Alternatywy 4 / Klub D\'Artagnan', arrow: '←', color: '#e74c3c' },
            { text: 'Centrum / PKiN / Dworzec', arrow: '↑', color: '#f1c40f' },
            { text: 'Ursynów Południe (Natolin)', arrow: '↓', color: '#ffffff' }
          ]
        },
        // Most Poniatowskiego Entrance on Wisłostrada
        {
          x: 2200,
          y: 1070,
          title: 'BULWARY WIŚLANE',
          destinations: [
            { text: 'Centrum / PKiN', arrow: '←', color: '#f1c40f' },
            { text: 'Praga Północ / Stadion', arrow: '→', color: '#e67e22' },
            { text: 'Mokotów / Wisłostrada', arrow: '↓', color: '#ffffff' }
          ]
        }
      ];

      this.signposts = this.roadSigns;

      // Initialize traffic waypoints based on road network
      this.initWaypoints();
    },

    /**
     * Teleports the active player or vehicle directly to a key Warsaw landmark.
     * Conforms to DESIGN.md contract for quick tour guide buttons:
     * - 'ursynow' -> Ursynów - Alternatywy 4
     * - 'pkin' -> Śródmieście - Pałac Kultury i Nauki
     * - 'centralny' -> Dworzec Centralny
     */
    teleportTo: function (landmarkKey, targetEntity) {
      var targetCoords = null;
      if (landmarkKey === 'ursynow') {
        targetCoords = { x: 680, y: 1910 };
      } else if (landmarkKey === 'pkin') {
        targetCoords = { x: 1540, y: 1120 };
      } else if (landmarkKey === 'centralny') {
        targetCoords = { x: 1220, y: 1130 };
      } else {
        for (var i = 0; i < this.landmarks.length; i++) {
          if (this.landmarks[i].key === landmarkKey) {
            targetCoords = { x: this.landmarks[i].teleportX, y: this.landmarks[i].teleportY };
            break;
          }
        }
      }

      if (!targetCoords) return false;

      var entity = targetEntity;
      if (!entity && window.GameEntities) {
        entity = (window.GameEntities.player && window.GameEntities.player.inCar)
          ? (window.GameEntities.currentVehicle || window.GameEntities.car)
          : window.GameEntities.player;
      }

      if (entity) {
        entity.x = targetCoords.x;
        entity.y = targetCoords.y;
        entity.speed = 0;
        if (this.camera) {
          this.camera.x = targetCoords.x - this.camera.viewportWidth / 2;
          this.camera.y = targetCoords.y - this.camera.viewportHeight / 2;
        }
        console.log('Teleported to ' + landmarkKey + ' at (' + targetCoords.x + ', ' + targetCoords.y + ')');
        return true;
      }

      return false;
    },

    /**
     * Builds structured waypoints / road lanes for the traffic engine.
     * Each waypoint has: { x, y, dir, lane, roadName, angle, roadType }
     * Two-way roads provide opposing lanes (e.g., East/West or North/South).
     */
    initWaypoints: function () {
      var wps = [];
      var step = 100;

      for (var r = 0; r < this.roads.length; r++) {
        var road = this.roads[r];
        if (road.w > road.h) {
          // Horizontal road (East-West)
          var laneOffset = road.h * 0.25;
          // Lane 0: Eastbound (moves +X, angle = 0)
          var yLaneEast = road.y + road.h * 0.75;
          // Lane 1: Westbound (moves -X, angle = Math.PI)
          var yLaneWest = road.y + laneOffset;

          for (var x = road.x + 40; x <= road.x + road.w - 40; x += step) {
            wps.push({
              x: x,
              y: yLaneEast,
              dir: 'east',
              lane: 0,
              angle: 0,
              roadName: road.name,
              roadType: road.type
            });
            wps.push({
              x: x,
              y: yLaneWest,
              dir: 'west',
              lane: 1,
              angle: Math.PI,
              roadName: road.name,
              roadType: road.type
            });
          }
        } else {
          // Vertical road (North-South)
          var laneOffsetX = road.w * 0.25;
          // Lane 0: Southbound (moves +Y, angle = Math.PI / 2)
          var xLaneSouth = road.x + road.w * 0.75;
          // Lane 1: Northbound (moves -Y, angle = -Math.PI / 2)
          var xLaneNorth = road.x + laneOffsetX;

          for (var y = road.y + 40; y <= road.y + road.h - 40; y += step) {
            wps.push({
              x: xLaneSouth,
              y: y,
              dir: 'south',
              lane: 0,
              angle: Math.PI / 2,
              roadName: road.name,
              roadType: road.type
            });
            wps.push({
              x: xLaneNorth,
              y: y,
              dir: 'north',
              lane: 1,
              angle: -Math.PI / 2,
              roadName: road.name,
              roadType: road.type
            });
          }
        }
      }

      this.waypoints = wps;
    },

    /**
     * Returns waypoints / road lanes for autonomous traffic spawning and navigation.
     * Conforms to DESIGN.md JS Interface Contract for window.WarsawMap.getWaypoints().
     */
    getWaypoints: function () {
      if (!this.waypoints || this.waypoints.length === 0) {
        this.initWaypoints();
      }
      return this.waypoints;
    },

    /**
     * Teleports active player/car entity instantly to landmark coordinates and centers camera.
     * Conforms to DESIGN.md: WarsawMap.teleportTo(landmarkKey, entity)
     * Supported landmarkKeys: 'ursynow', 'pkin', 'centralny', 'dartagnan', 'praga', 'narodowy'
     */
    teleportTo: function (landmarkKey, entity) {
      if (!landmarkKey) return false;
      var key = String(landmarkKey).toLowerCase().trim();

      // Coordinate mapping for quick navigation
      var targetCoords = {
        ursynow: { x: 680, y: 1920 },
        pkin: { x: 1550, y: 1150 },
        centralny: { x: 1250, y: 1140 },
        dartagnan: { x: 680, y: 1880 },
        praga: { x: 2520, y: 1420 },
        narodowy: { x: 2520, y: 1420 },
        wisla: { x: 2240, y: 820 }
      };

      var target = targetCoords[key];

      // Fallback search in registered landmarks list
      if (!target) {
        for (var i = 0; i < this.landmarks.length; i++) {
          var lm = this.landmarks[i];
          if (lm.key === key || lm.name.toLowerCase().indexOf(key) !== -1) {
            target = { x: lm.teleportX || lm.x, y: lm.teleportY || lm.y };
            break;
          }
        }
      }

      if (!target) {
        console.warn('WarsawMap.teleportTo: Unknown landmarkKey', landmarkKey);
        return false;
      }

      // Determine entity to move: explicit argument, or detect from GameEntities
      var playerObj = entity;
      if (!playerObj && window.GameEntities) {
        if (window.GameEntities.player && window.GameEntities.player.inCar) {
          playerObj = window.GameEntities.currentVehicle || window.GameEntities.car;
          if (window.GameEntities.player) {
            window.GameEntities.player.x = target.x;
            window.GameEntities.player.y = target.y;
          }
        } else if (window.GameEntities.player) {
          playerObj = window.GameEntities.player;
        }
      }

      if (playerObj) {
        playerObj.x = target.x;
        playerObj.y = target.y;
        if (typeof playerObj.speed !== 'undefined') {
          playerObj.speed = 0;
        }
      }

      // Re-center camera immediately on target
      if (this.camera) {
        this.camera.x = Math.max(0, Math.min(WORLD_WIDTH - this.camera.viewportWidth, target.x - this.camera.viewportWidth / 2));
        this.camera.y = Math.max(0, Math.min(WORLD_HEIGHT - this.camera.viewportHeight, target.y - this.camera.viewportHeight / 2));
      }

      console.log('WarsawMap.teleportTo: Teleported to', key, 'at', target.x, target.y);
      return true;
    },

    /**
     * Determines whether (x, y) with a given collision radius hits any obstacle or water.
     * Bridges over the river Wisła allow safe crossing!
     */
    checkCollision: function (x, y, radius) {
      var r = typeof radius === 'number' ? radius : 14;

      // World boundary collision
      if (x - r < 20 || x + r > WORLD_WIDTH - 20 || y - r < 20 || y + r > WORLD_HEIGHT - 20) {
        return true;
      }

      // Check Wisła River boundaries (x: 2300 to 2480)
      var wislaLeft = 2300;
      var wislaRight = 2480;
      if (x + r > wislaLeft && x - r < wislaRight) {
        // Allow crossing if on a bridge!
        var onBridge = false;
        for (var b = 0; b < this.bridges.length; b++) {
          var br = this.bridges[b];
          if (x >= br.x - 5 && x <= br.x + br.w + 5 && y >= br.y && y <= br.y + br.h) {
            onBridge = true;
            break;
          }
        }
        if (!onBridge) {
          // Hits water!
          return true;
        }
      }

      // Check building obstacles (AABB with circle radius)
      for (var i = 0; i < this.obstacles.length; i++) {
        var obs = this.obstacles[i];
        if (
          x + r > obs.x &&
          x - r < obs.x + obs.w &&
          y + r > obs.y &&
          y - r < obs.y + obs.h
        ) {
          return true;
        }
      }

      return false;
    },

    /**
     * Returns the human-readable district/area name for the given coordinates.
     */
    getDistrict: function (x, y) {
      // Check specific landmarks first (radius 180px)
      for (var l = 0; l < this.landmarks.length; l++) {
        var lm = this.landmarks[l];
        var dx = x - lm.x;
        var dy = y - lm.y;
        if (Math.sqrt(dx * dx + dy * dy) < 180) {
          return lm.name + ' (' + lm.district + ')';
        }
      }

      // Check Wisła river / bridges
      if (x >= 2250 && x <= 2520) {
        for (var b = 0; b < this.bridges.length; b++) {
          var br = this.bridges[b];
          if (y >= br.y - 40 && y <= br.y + br.h + 40) {
            return br.name;
          }
        }
        return 'Wisłostrada / Bulwary Wiślane';
      }

      // Check districts
      for (var i = 0; i < this.districts.length; i++) {
        var d = this.districts[i];
        if (x >= d.minX && x <= d.maxX && y >= d.minY && y <= d.maxY) {
          return d.name;
        }
      }

      return 'Warszawa';
    },

    /**
     * PROCEDURAL RENDERING: Pałac Kultury i Nauki (PKiN)
     * Enhanced in Sprint 3.0:
     * - Tall articulated spire with glowing pulsating red beacon at night/dusk (flashing aviation light)
     * - Detailed 4-sided Millennium Clock (Zegar Milenijny) with dial markings and hands
     * - High-contrast socialist realist ornamentation: stone pilasters, monumental attic cornices,
     *   fluted corner buttresses, grand grand entrance porticos with stone pylons.
     */
    renderPKiN: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;
      var now = Date.now();

      ctx.save();

      // 1. Deep Drop Shadow with multi-stage offset
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(obs.x + 14, obs.y + 14, obs.w, obs.h);

      // 2. Base Tier (Monumental Sandstone Podium with socrealist colonnades)
      ctx.fillStyle = '#dfd6c3'; // Warm Polish sandstone facade
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#8c7e68';
      ctx.lineWidth = 3;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // High-contrast socialist-realist architectural rustication lines (boniowanie)
      ctx.strokeStyle = '#b2a48f';
      ctx.lineWidth = 1;
      for (var by = obs.y + 12; by < obs.y + obs.h - 10; by += 14) {
        ctx.beginPath();
        ctx.moveTo(obs.x + 6, by);
        ctx.lineTo(obs.x + obs.w - 6, by);
        ctx.stroke();
      }

      // Outer balustrades / stepped terrace
      ctx.strokeStyle = '#6e5f4b';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x + 8, obs.y + 8, obs.w - 16, obs.h - 16);

      // Corner monumental pylons (socrealist bastion corner towers)
      var pylonSize = 28;
      ctx.fillStyle = '#c1b29a';
      ctx.fillRect(obs.x, obs.y, pylonSize, pylonSize);
      ctx.fillRect(obs.x + obs.w - pylonSize, obs.y, pylonSize, pylonSize);
      ctx.fillRect(obs.x, obs.y + obs.h - pylonSize, pylonSize, pylonSize);
      ctx.fillRect(obs.x + obs.w - pylonSize, obs.y + obs.h - pylonSize, pylonSize, pylonSize);

      ctx.strokeStyle = '#5c4e3a';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, obs.y, pylonSize, pylonSize);
      ctx.strokeRect(obs.x + obs.w - pylonSize, obs.y, pylonSize, pylonSize);
      ctx.strokeRect(obs.x, obs.y + obs.h - pylonSize, pylonSize, pylonSize);
      ctx.strokeRect(obs.x + obs.w - pylonSize, obs.y + obs.h - pylonSize, pylonSize, pylonSize);

      // Grand Colonnades with fluted stone pillars (front and rear porticoes)
      ctx.fillStyle = '#655541';
      for (var colX = obs.x + 36; colX < obs.x + obs.w - 36; colX += 16) {
        // North colonnade
        ctx.fillRect(colX, obs.y + 10, 7, 10);
        // South colonnade (Teatr Dramatyczny / Studio)
        ctx.fillRect(colX, obs.y + obs.h - 20, 7, 10);
      }

      // 3. Middle Setback Tier (Stepped Tower with attics / attyka polska)
      var midW = obs.w * 0.68;
      var midH = obs.h * 0.68;
      var midX = cx - midW / 2;
      var midY = cy - midH / 2;

      // Drop shadow for middle tier
      ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
      ctx.fillRect(midX + 6, midY + 6, midW, midH);

      ctx.fillStyle = '#cfc2ad';
      ctx.fillRect(midX, midY, midW, midH);
      ctx.strokeStyle = '#6d5e49';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(midX, midY, midW, midH);

      // Cornice details & Renaissance attic battlements (attyka z wolutami)
      ctx.fillStyle = '#b3a48e';
      ctx.fillRect(midX + 6, midY + 6, midW - 12, midH - 12);
      ctx.strokeStyle = '#6d5c48';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(midX + 6, midY + 6, midW - 12, midH - 12);

      // Vertical fluting pilasters on middle tier
      ctx.strokeStyle = '#9c8d78';
      ctx.lineWidth = 1.5;
      for (var px = midX + 12; px < midX + midW - 10; px += 12) {
        ctx.beginPath();
        ctx.moveTo(px, midY + 8);
        ctx.lineTo(px, midY + midH - 8);
        ctx.stroke();
      }

      // 4. Upper Clock Tower (Tier 3 with Zegar Milenijny)
      var topW = obs.w * 0.40;
      var topH = obs.h * 0.40;
      var topX = cx - topW / 2;
      var topY = cy - topH / 2;

      ctx.fillStyle = '#ebe1cf';
      ctx.fillRect(topX, topY, topW, topH);
      ctx.strokeStyle = '#4a3d2b';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(topX, topY, topW, topH);

      // Corner turrets of clock tower
      ctx.fillStyle = '#9e8f7a';
      ctx.fillRect(topX - 2, topY - 2, 8, 8);
      ctx.fillRect(topX + topW - 6, topY - 2, 8, 8);
      ctx.fillRect(topX - 2, topY + topH - 6, 8, 8);
      ctx.fillRect(topX + topW - 6, topY + topH - 6, 8, 8);

      // 4 Clock Faces (North, South, East, West Millennium Clocks)
      var clockRadius = 12;

      // Central master dial
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, clockRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      // Clock hour ticks (12, 3, 6, 9)
      ctx.strokeStyle = '#2f3542';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - clockRadius + 2);
      ctx.lineTo(cx, cy - clockRadius + 5);
      ctx.moveTo(cx, cy + clockRadius - 2);
      ctx.lineTo(cx, cy + clockRadius - 5);
      ctx.moveTo(cx - clockRadius + 2, cy);
      ctx.lineTo(cx - clockRadius + 5, cy);
      ctx.moveTo(cx + clockRadius - 2, cy);
      ctx.lineTo(cx + clockRadius - 5, cy);
      ctx.stroke();

      // Dynamic clock hands (animated slow ticking)
      var secAngle = (now / 1000) % 60 * (Math.PI / 30);
      var minAngle = ((now / 60000) % 60) * (Math.PI / 30) - Math.PI / 2;
      ctx.strokeStyle = '#e74c3c'; // Iconic red clock hands
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(minAngle) * 8, cy + Math.sin(minAngle) * 8);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(secAngle) * 5, cy - Math.cos(secAngle) * 5);
      ctx.stroke();

      // North & South clock dials on facades
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.arc(cx, topY + 4, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx, topY + topH - 4, 5, 0, Math.PI * 2);
      ctx.fill();

      // 5. High-Contrast Spire with Glowing Red Aviation Beacon
      // Spire shadow casting
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 38, cy + 38);
      ctx.stroke();

      // Steel needle spire base
      ctx.fillStyle = '#f1c40f'; // Golden spire base
      ctx.beginPath();
      ctx.arc(cx, cy, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#d35400';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Pulsating Red Beacon (Ostrzegawcza latarnia lotnicza iglicy PKiN)
      var pulse = 0.5 + 0.5 * Math.sin(now / 220); // Fast retro aviation flash
      var glowRadius = 8 + pulse * 7;

      // Beacon halo
      var grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowRadius);
      grad.addColorStop(0, 'rgba(255, 40, 40, 0.95)');
      grad.addColorStop(0.4, 'rgba(255, 0, 0, 0.6)');
      grad.addColorStop(1, 'rgba(255, 0, 0, 0.0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
      ctx.fill();

      // Central beacon bulb
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // 6. Architectural Label Plaque
      ctx.fillStyle = '#1e272e';
      ctx.fillRect(cx - 75, obs.y + obs.h - 18, 150, 14);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cx - 75, obs.y + obs.h - 18, 150, 14);

      ctx.fillStyle = '#f5f6fa';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏛️ PAŁAC KULTURY I NAUKI', cx, obs.y + obs.h - 11);

      ctx.restore();
    },

    /**
     * PROCEDURAL RENDERING: Dworzec Centralny Warszawa
     * Enhanced in Sprint 3.0:
     * - Distinct modernist wavy cantilevered roofline (łupinowy dach wiszący Jerzego Romanowicza & Arseniusza Romanowicza)
     * - Red / white glowing neon lettering: "WARSZAWA CENTRALNA"
     * - Underground railway track cutouts & covered intercity bus bay (zatoka autobusowa / pętla)
     * - Illuminated glass ticket concourse with structural steel beams
     */
    renderDworzecCentralny: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;
      var now = Date.now();

      ctx.save();

      // 1. Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(obs.x + 12, obs.y + 12, obs.w, obs.h);

      // 2. Esplanade / Pavement Base (Emilii Plater & Al. Jerozolimskie concrete slab)
      ctx.fillStyle = '#2d3436';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#718093';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Bus Bay (Zatoka autobusowa ZTM / PKS na tyłach Dworca)
      var bayX = obs.x + 8;
      var bayY = obs.y + 4;
      var bayW = obs.w - 16;
      var bayH = 22;
      ctx.fillStyle = '#1e272e';
      ctx.fillRect(bayX, bayY, bayW, bayH);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.strokeRect(bayX, bayY, bayW, bayH);
      ctx.setLineDash([]);

      // Bus Bay label
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚏 PĘTLA AUTOBUSOWA DWORZEC CENTRALNY', cx, bayY + bayH / 2);

      // 3. Modernist Wavy Cantilevered Roof (Charakterystyczny dach łupinowy)
      // Prestressed concrete shell with dramatic upward curves at edges
      var roofX = obs.x + 6;
      var roofY = obs.y + 28;
      var roofW = obs.w - 12;
      var roofH = obs.h - 40;

      ctx.fillStyle = '#718093'; // Weathered modernist concrete
      ctx.beginPath();
      // Top wave
      ctx.moveTo(roofX, roofY + 12);
      ctx.quadraticCurveTo(cx, roofY - 8, roofX + roofW, roofY + 12);
      // Right edge
      ctx.lineTo(roofX + roofW, roofY + roofH - 12);
      // Bottom wave
      ctx.quadraticCurveTo(cx, roofY + roofH + 8, roofX, roofY + roofH - 12);
      ctx.closePath();
      ctx.fill();

      // Bold concrete edge trim
      ctx.strokeStyle = '#dcdde1';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Prestressed Roof Ribs (Stalowo-betonowe żebra nośne dachu)
      ctx.strokeStyle = '#2f3542';
      ctx.lineWidth = 1.8;
      for (var rx = roofX + 14; rx < roofX + roofW - 10; rx += 14) {
        ctx.beginPath();
        ctx.moveTo(rx, roofY + 8);
        ctx.lineTo(rx, roofY + roofH - 8);
        ctx.stroke();
      }

      // 4. Illuminated Glass Concourse (Hala Główna ze świetlikami)
      var hallW = roofW * 0.72;
      var hallH = roofH * 0.52;
      var hallX = cx - hallW / 2;
      var hallY = cy - hallH / 2 + 6;

      // Cyan-blue glass glow
      ctx.fillStyle = 'rgba(41, 128, 185, 0.75)';
      ctx.fillRect(hallX, hallY, hallW, hallH);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.strokeRect(hallX, hallY, hallW, hallH);

      // Skylight grid pattern
      ctx.strokeStyle = 'rgba(236, 240, 241, 0.45)';
      ctx.lineWidth = 1.2;
      for (var gx = hallX + 12; gx < hallX + hallW; gx += 14) {
        ctx.beginPath();
        ctx.moveTo(gx, hallY);
        ctx.lineTo(gx, hallY + hallH);
        ctx.stroke();
      }
      for (var gy = hallY + 10; gy < hallY + hallH; gy += 10) {
        ctx.beginPath();
        ctx.moveTo(hallX, gy);
        ctx.lineTo(hallX + hallW, gy);
        ctx.stroke();
      }

      // 5. Underground Railway Tracks & Platforms Cutout
      var trackY = obs.y + obs.h - 10;
      ctx.fillStyle = '#111418';
      ctx.fillRect(obs.x + 10, trackY, obs.w - 20, 8);

      // Steel railway tracks (Peron 1, 2, 3, 4)
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(obs.x + 14, trackY + 2);
      ctx.lineTo(obs.x + obs.w - 14, trackY + 2);
      ctx.moveTo(obs.x + 14, trackY + 5);
      ctx.lineTo(obs.x + obs.w - 14, trackY + 5);
      ctx.stroke();

      // 6. Glowing Retro Neon Sign: "WARSZAWA CENTRALNA"
      var neonPulse = 0.8 + 0.2 * Math.sin(now / 300);
      ctx.fillStyle = 'rgba(231, 76, 60, ' + neonPulse + ')';
      ctx.shadowColor = '#e74c3c';
      ctx.shadowBlur = 8;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚆 WARSZAWA CENTRALNA', cx, cy + 6);

      // Platform badge
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#2ecc71';
      ctx.font = 'bold 8px sans-serif';
      ctx.fillText('PERONY 1-4 PKP INTERCITY', cx, cy + 22);

      ctx.restore();
    },

    /**
     * PROCEDURAL RENDERING: Alternatywy 4 (Wielka Płyta na Ursynowie)
     * Enhanced in Sprint 3.0:
     * - Bright pulsating retro neon banner: "ALTERNATYWY 4"
     * - High-contrast concrete panel lines (wielka płyta - szczeliny dylatacyjne prefabrykatów OWT-67)
     * - Balcony loggias with flower boxes and drying laundry
     * - Roof TV aerial antennas (anteny siatkowe i prętowe z lat 80.)
     * - Anioł's caretaker lodge (Stróżówka gospodarza domu Stanisława Anioła)
     * - Staircases I, II, III with neon entrance lamps
     */
    renderAlternatywy4: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;
      var now = Date.now();

      ctx.save();

      // 1. Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
      ctx.fillRect(obs.x + 10, obs.y + 10, obs.w, obs.h);

      // 2. Concrete Prefab Roof Base (Szary beton OWT / wielka płyta)
      ctx.fillStyle = '#95a5a6';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Roof tar gravel border (lepik i papa dachowa)
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 3;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // 3. High-Contrast Concrete Panel Lines (Szwy wielkiej płyty)
      ctx.strokeStyle = '#4b6584';
      ctx.lineWidth = 1.6;
      var panelW = 20;
      var panelH = 18;
      for (var px = obs.x + panelW; px < obs.x + obs.w; px += panelW) {
        ctx.beginPath();
        ctx.moveTo(px, obs.y);
        ctx.lineTo(px, obs.y + obs.h);
        ctx.stroke();
      }
      for (var py = obs.y + panelH; py < obs.y + obs.h; py += panelH) {
        ctx.beginPath();
        ctx.moveTo(obs.x, py);
        ctx.lineTo(obs.x + obs.w, py);
        ctx.stroke();
      }

      // 4. Roof TV Aerial Antennas (Anteny telewizyjne PRL na dachu)
      var antennas = [
        { x: obs.x + 18, y: obs.y + 12 },
        { x: obs.x + obs.w * 0.45, y: obs.y + 10 },
        { x: obs.x + obs.w - 20, y: obs.y + 12 }
      ];

      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = 1.8;
      for (var a = 0; a < antennas.length; a++) {
        var ant = antennas[a];
        // Antenna mast
        ctx.beginPath();
        ctx.moveTo(ant.x, ant.y);
        ctx.lineTo(ant.x, ant.y - 12);
        // Crossbars (antena Yagi / siatkowa)
        ctx.moveTo(ant.x - 7, ant.y - 10);
        ctx.lineTo(ant.x + 7, ant.y - 10);
        ctx.moveTo(ant.x - 5, ant.y - 6);
        ctx.lineTo(ant.x + 5, ant.y - 6);
        ctx.stroke();

        // Little red tip
        ctx.fillStyle = '#e74c3c';
        ctx.beginPath();
        ctx.arc(ant.x, ant.y - 12, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Balcony Loggias (Rzędy balkonów z balustradami, praniem i donicami)
      var balconyW = 15;
      var balconyH = 11;
      var balconyColors = ['#2ed573', '#1e90ff', '#ffa502', '#2ed573'];
      var bIdx = 0;

      for (var bx = obs.x + 8; bx < obs.x + obs.w - 18; bx += 24) {
        var col = balconyColors[bIdx % balconyColors.length];
        bIdx++;

        // Top row balconies
        ctx.fillStyle = col;
        ctx.fillRect(bx, obs.y + 4, balconyW, balconyH);
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, obs.y + 4, balconyW, balconyH);

        // Laundry line detail on some balconies
        if (bIdx % 2 === 0) {
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(bx + 2, obs.y + 8);
          ctx.lineTo(bx + balconyW - 2, obs.y + 8);
          ctx.stroke();
        }

        // Bottom row balconies
        ctx.fillStyle = col;
        ctx.fillRect(bx, obs.y + obs.h - 15, balconyW, balconyH);
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, obs.y + obs.h - 15, balconyW, balconyH);
      }

      // 6. Staircases (Klatki schodowe I, II, III z luksferami)
      var staircases = [
        { x: obs.x + obs.w * 0.22, name: 'KLATKA I' },
        { x: obs.x + obs.w * 0.50, name: 'KLATKA II' },
        { x: obs.x + obs.w * 0.78, name: 'KLATKA III' }
      ];

      for (var s = 0; s < staircases.length; s++) {
        var sc = staircases[s];

        // Vertical glass brick shaft (pion z luksferów)
        ctx.fillStyle = '#70a1ff';
        ctx.fillRect(sc.x - 8, obs.y + 18, 16, obs.h - 36);
        ctx.strokeStyle = '#1e272e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sc.x - 8, obs.y + 18, 16, obs.h - 36);

        // Canopied entrance door at bottom
        ctx.fillStyle = '#d63031';
        ctx.fillRect(sc.x - 7, obs.y + obs.h - 9, 14, 9);

        // Neon porch bulb over entrance
        ctx.fillStyle = '#f1c40f';
        ctx.beginPath();
        ctx.arc(sc.x, obs.y + obs.h - 11, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 7. Caretaker Stanisław Anioł's Lodge (Stróżówka gospodarza domu)
      var lodgeX = obs.x + 8;
      var lodgeY = obs.y + obs.h - 24;
      ctx.fillStyle = '#ff4757';
      ctx.fillRect(lodgeX, lodgeY, 24, 20);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(lodgeX, lodgeY, 24, 20);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ANIOŁ', lodgeX + 12, lodgeY + 7);
      ctx.fillStyle = '#f1c40f';
      ctx.fillText('GOSP.', lodgeX + 12, lodgeY + 15);

      // 8. Bright Glowing Retro Neon Banner: ALTERNATYWY 4
      var neonGlow = 0.8 + 0.2 * Math.sin(now / 200);
      var plaqueW = 114;
      var plaqueH = 24;

      ctx.fillStyle = '#1e3799'; // Warsaw classic royal blue sign
      ctx.fillRect(cx - plaqueW / 2, cy - plaqueH / 2, plaqueW, plaqueH);
      ctx.strokeStyle = '#fbc531';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - plaqueW / 2, cy - plaqueH / 2, plaqueW, plaqueH);

      // Glowing letters
      ctx.shadowColor = 'rgba(251, 197, 49, ' + neonGlow + ')';
      ctx.shadowBlur = 10;
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 12px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 ALTERNATYWY 4', cx, cy);
      ctx.shadowBlur = 0;

      ctx.restore();
    },

    /**
     * PROCEDURAL RENDERING: Klub Szermierczy D'Artagnan Ursynów
     * Fencing tournament club with crest, crossed épées, Polish banner,
     * and fencing pistes on roof/courtyard.
     */
    renderKlubDartagnan: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;

      // 1. Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(obs.x + 10, obs.y + 10, obs.w, obs.h);

      // 2. Club arena floor
      ctx.fillStyle = '#2c3e50';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#f1c40f'; // Gold border
      ctx.lineWidth = 3;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // 3. Fencing Pistes (Plansze szermiercze - metallic mesh strips)
      var pisteW = obs.w - 36;
      var pisteH = 18;

      ctx.fillStyle = '#34495e';
      ctx.fillRect(obs.x + 18, cy - 28, pisteW, pisteH);
      ctx.strokeStyle = '#bdc3c7';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x + 18, cy - 28, pisteW, pisteH);

      ctx.fillRect(obs.x + 18, cy + 10, pisteW, pisteH);
      ctx.strokeRect(obs.x + 18, cy + 10, pisteW, pisteH);

      // Center and en-garde lines
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 28);
      ctx.lineTo(cx, cy - 10);
      ctx.moveTo(cx, cy + 10);
      ctx.lineTo(cx, cy + 28);
      ctx.stroke();

      // 4. Central D'Artagnan Crest & Crossed Épées Emblem
      ctx.fillStyle = '#c0392b';
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('⚔️', cx, cy - 1);

      // 5. Club Banner / Tournament Signboard
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KLUB SZERMIERCZY D\'ARTAGNAN', cx, obs.y + 14);

      ctx.fillStyle = '#ecf0f1';
      ctx.font = '9px sans-serif';
      ctx.fillText('URSYNÓW - MISTRZOWIE FLORETU I SZPADY', cx, obs.y + obs.h - 12);
    },

    /**
     * PROCEDURAL RENDERING: Street road signs / drogowskazy miejskie
     * Authentic green Warsaw directional highway/district road signs on canvas.
     */
    renderRoadSigns: function (ctx, camX, camY, vpW, vpH) {
      for (var i = 0; i < this.roadSigns.length; i++) {
        var sign = this.roadSigns[i];
        if (
          sign.x + 120 >= camX &&
          sign.x - 120 <= camX + vpW &&
          sign.y + 80 >= camY &&
          sign.y - 80 <= camY + vpH
        ) {
          ctx.save();

          var boxW = 160;
          var destCount = sign.destinations.length;
          var boxH = 22 + destCount * 18;
          var startX = sign.x - boxW / 2;
          var startY = sign.y - boxH / 2;

          // Road sign post shadow
          ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
          ctx.fillRect(startX + 4, startY + 4, boxW, boxH);

          // Classic Polish Green Highway / District Directional Signboard (#006233)
          ctx.fillStyle = '#1e3c23';
          ctx.fillRect(startX, startY, boxW, boxH);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.strokeRect(startX, startY, boxW, boxH);

          // Header title strip
          ctx.fillStyle = '#f1c40f';
          ctx.fillRect(startX, startY, boxW, 18);
          ctx.fillStyle = '#1e272e';
          ctx.font = 'bold 9px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('🛣️ ' + sign.title, sign.x, startY + 9);

          // Destination arrows and labels
          ctx.font = 'bold 9px sans-serif';
          for (var d = 0; d < destCount; d++) {
            var dest = sign.destinations[d];
            var lineY = startY + 28 + d * 18;

            // Arrow
            ctx.fillStyle = dest.color || '#ffffff';
            ctx.textAlign = 'left';
            ctx.fillText(dest.arrow, startX + 8, lineY);

            // Target district name
            ctx.fillText(dest.text, startX + 24, lineY);
          }

          ctx.restore();
        }
      }
    },

    /**
     * Renders the top-down Warsaw map view according to the active camera.
     */
    draw: function (ctx, camera) {
      if (!ctx) return;
      var cam = camera || this.camera;
      var camX = cam.x || 0;
      var camY = cam.y || 0;
      var vpW = cam.viewportWidth || VIEWPORT_WIDTH;
      var vpH = cam.viewportHeight || VIEWPORT_HEIGHT;

      ctx.save();
      // Translate canvas context according to camera viewport
      ctx.translate(-camX, -camY);

      // 1. BASE TERRAIN (Grass & Parks)
      ctx.fillStyle = '#223824'; // Deep European city park grass
      ctx.fillRect(camX, camY, vpW, vpH);

      // District subtle turf accents
      // Ursynów greenery / Park Przy Bażantarni
      ctx.fillStyle = '#1e3d22';
      ctx.fillRect(400, 1600, 1100, 700);

      // Pole Mokotowskie / Łazienki Królewskie park zones
      ctx.fillStyle = '#1a331e';
      ctx.fillRect(1700, 1300, 450, 400); // Łazienki
      ctx.fillRect(900, 1300, 400, 350);  // Pole Mokotowskie

      // 2. WISŁA RIVER (flowing north to south)
      ctx.fillStyle = '#174068'; // Deep blue river
      ctx.fillRect(2300, 0, 180, WORLD_HEIGHT);

      // Water flow highlights
      ctx.strokeStyle = 'rgba(74, 144, 226, 0.35)';
      ctx.lineWidth = 3;
      for (var wy = 40; wy < WORLD_HEIGHT; wy += 90) {
        ctx.beginPath();
        ctx.moveTo(2315, wy);
        ctx.quadraticCurveTo(2390, wy + 25, 2465, wy);
        ctx.stroke();
      }

      // 3. ROADS & ASPHALT NETWORKS
      for (var r = 0; r < this.roads.length; r++) {
        var road = this.roads[r];
        // Only draw if within visible viewport bounds
        if (
          road.x + road.w >= camX &&
          road.x <= camX + vpW &&
          road.y + road.h >= camY &&
          road.y <= camY + vpH
        ) {
          // Asphalt base
          ctx.fillStyle = '#2d3436';
          ctx.fillRect(road.x, road.y, road.w, road.h);

          // Curbs / Borders
          ctx.strokeStyle = '#636e72';
          ctx.lineWidth = 2;
          ctx.strokeRect(road.x, road.y, road.w, road.h);

          // Lane markings (dashed center line)
          ctx.save();
          ctx.strokeStyle = '#f1c40f'; // Warsaw road yellow dashed line
          ctx.lineWidth = 2.5;
          ctx.setLineDash([18, 18]);
          ctx.beginPath();

          if (road.w > road.h) {
            // Horizontal road
            var midY = road.y + road.h / 2;
            ctx.moveTo(road.x, midY);
            ctx.lineTo(road.x + road.w, midY);
          } else {
            // Vertical road
            var midX = road.x + road.w / 2;
            ctx.moveTo(midX, road.y);
            ctx.lineTo(midX, road.y + road.h);
          }
          ctx.stroke();
          ctx.restore();
        }
      }

      // 4. BRIDGES OVER WISŁA
      for (var b = 0; b < this.bridges.length; b++) {
        var br = this.bridges[b];
        ctx.fillStyle = '#3d3d3d';
        ctx.fillRect(br.x, br.y, br.w, br.h);

        // Bridge railings
        ctx.fillStyle = '#d63031'; // Red Polish bridge beams (e.g. Most Poniatowski)
        ctx.fillRect(br.x, br.y - 4, br.w, 6);
        ctx.fillRect(br.x, br.y + br.h - 2, br.w, 6);

        // Bridge road center line
        ctx.save();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 12]);
        ctx.beginPath();
        ctx.moveTo(br.x, br.y + br.h / 2);
        ctx.lineTo(br.x + br.w, br.y + br.h / 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5. BUILDINGS & ARCHITECTURE (Procedural retro landmarks & city blocks)
      for (var o = 0; o < this.obstacles.length; o++) {
        var obs = this.obstacles[o];
        if (
          obs.x + obs.w >= camX &&
          obs.x <= camX + vpW &&
          obs.y + obs.h >= camY &&
          obs.y <= camY + vpH
        ) {
          if (obs.type === 'landmark_pkin') {
            this.renderPKiN(ctx, obs);
          } else if (obs.type === 'landmark_centralny') {
            this.renderDworzecCentralny(ctx, obs);
          } else if (obs.type === 'landmark_alternatywy') {
            this.renderAlternatywy4(ctx, obs);
          } else if (obs.type === 'landmark_dartagnan') {
            this.renderKlubDartagnan(ctx, obs);
          } else {
            // Standard city blocks & PGE Narodowy
            // Drop shadow for top-down 3D depth
            ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
            ctx.fillRect(obs.x + 8, obs.y + 8, obs.w, obs.h);

            // Building roof
            ctx.fillStyle = obs.color || '#485460';
            ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

            // Architectural roof trim
            ctx.strokeStyle = '#d2dae2';
            ctx.lineWidth = 2;
            ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

            // Roof helipad / AC units detailing
            ctx.fillStyle = 'rgba(0, 0, 0, 0.15)';
            ctx.fillRect(obs.x + 10, obs.y + 10, obs.w - 20, obs.h - 20);

            // PGE Narodowy arena styling
            if (obs.name === 'PGE Narodowy') {
              ctx.fillStyle = '#ffffff';
              ctx.beginPath();
              ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, 60, 0, Math.PI * 2);
              ctx.fill();
              ctx.strokeStyle = '#c0392b';
              ctx.lineWidth = 6;
              ctx.stroke();

              ctx.fillStyle = '#c0392b';
              ctx.font = 'bold 12px sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('🏟️ PGE NARODOWY', obs.x + obs.w / 2, obs.y + obs.h / 2);
            }
          }
        }
      }

      // 6. STREET ROAD SIGNS / DROGOWSKAZY (Canvas directional signage)
      this.renderRoadSigns(ctx, camX, camY, vpW, vpH);

      // 7. MAP LABELS & LANDMARK BANNERS
      for (var l = 0; l < this.landmarks.length; l++) {
        var mark = this.landmarks[l];
        if (
          mark.x >= camX - 100 &&
          mark.x <= camX + vpW + 100 &&
          mark.y >= camY - 100 &&
          mark.y <= camY + vpH + 100
        ) {
          ctx.save();
          // Landmark pin / banner
          var bannerW = 160;
          ctx.fillStyle = 'rgba(20, 20, 20, 0.88)';
          ctx.beginPath();
          if (ctx.roundRect) {
            ctx.roundRect(mark.x - bannerW / 2, mark.y - 70, bannerW, 32, 6);
          } else {
            ctx.rect(mark.x - bannerW / 2, mark.y - 70, bannerW, 32);
          }
          ctx.fill();

          ctx.strokeStyle = '#f1c40f';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(mark.icon + ' ' + mark.name, mark.x, mark.y - 54);
          ctx.restore();
        }
      }

      // 8. WORLD BORDER BOUNDARY
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 8;
      ctx.strokeRect(4, 4, WORLD_WIDTH - 8, WORLD_HEIGHT - 8);

      ctx.restore();
    }
  };

  // Initialize data structures immediately
  WarsawMap.init();

  // Expose to window conforming to DESIGN.md
  window.WarsawMap = WarsawMap;
})();
