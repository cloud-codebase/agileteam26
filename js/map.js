/**
 * js/map.js - Warsaw Map Engine, Retro Architecture & Wayfinding System
 * GTA Warszawa (D'Artagnan Ursynów) - Sprint 2.0 Retro Edition
 *
 * Implements: window.WarsawMap contract specified in DESIGN.md:
 * - init()
 * - draw(ctx, camera)
 * - checkCollision(x, y, radius)
 * - getDistrict(x, y)
 * - getWaypoints(): Array of lane coordinates { x, y, dir, lane, roadName, angle, roadType } for NPC traffic
 * - camera: { x, y, viewportWidth, viewportHeight, update(targetX, targetY) }
 *
 * Enhanced in SCRUM-229 & SCRUM-234:
 * - Landmark procedural rendering:
 *   * PKiN: Multi-tier socrealist setbacks, illuminated Millennium clock with hands, Corinthian colonnades, golden spire with beacon glow
 *   * Dworzec Centralny: Modernist curved canopy roof with prestressed ribs, illuminated glass concourse hall, underground tracks, glowing retro neon
 *   * Alternatywy 4: High-contrast prefabricated concrete slab (wielka płyta) with textured panels, balcony loggias, staircase shafts (I, II, III), Anioł's janitor lodge with warning notice, classic Warsaw blue street plaque
 *   * Klub D'Artagnan Ursynów: Fencing academy with competition pistes, gold crest, crossed épées & banners
 * - City Wayfinding / Street Signposts across Warsaw districts (Al. Jerozolimskie, Marszałkowska, Puławska, KEN, Wisłostrada)
 * - Neon banners & wayfinding signs for enhanced visibility and retro atmosphere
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

    // City street signposts and wayfinding markers (SCRUM-234)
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

      // Landmarks definitions for visual HUD highlights & banners
      this.landmarks = [
        {
          name: 'Pałac Kultury i Nauki (PKiN)',
          x: 1430,
          y: 995,
          district: 'Centrum',
          icon: '🏛️'
        },
        {
          name: 'Dworzec Centralny',
          x: 1250,
          y: 1005,
          district: 'Centrum',
          icon: '🚆'
        },
        {
          name: 'Alternatywy 4 (Ursynów)',
          x: 700,
          y: 2035,
          district: 'Ursynów',
          icon: '🏢'
        },
        {
          name: 'Klub Szermierczy D\'Artagnan Ursynów',
          x: 695,
          y: 1795,
          district: 'Ursynów',
          icon: '🤺'
        },
        {
          name: 'PGE Narodowy',
          x: 2660,
          y: 1330,
          district: 'Praga',
          icon: '🏟️'
        },
        {
          name: 'Syrenka Warszawska / Bulwary',
          x: 2250,
          y: 800,
          district: 'Wisłostrada',
          icon: '🧜‍♀️'
        }
      ];

      // City road signposts / wayfinding posts across major intersections (SCRUM-234)
      this.signposts = [
        {
          x: 1530,
          y: 1080,
          title: 'Rondo Dmowskiego',
          destinations: ['⬅️ Dworzec Centralny', '⬆️ PKiN / Plac Bankowy', '➡️ Praga / Most Poniatowskiego'],
          bg: '#1e3799'
        },
        {
          x: 1110,
          y: 1080,
          title: 'Węzeł Centralny',
          destinations: ['⬆️ Dworzec Centralny PKP', '➡️ PKiN / Marszałkowska', '⬇️ Mokotów / Ursynów'],
          bg: '#1e3799'
        },
        {
          x: 780,
          y: 1880,
          title: 'Ursynów Północny (KEN / Ciszewskiego)',
          destinations: ['⬅️ Alternatywy 4', '⬆️ Klub D\'Artagnan', '➡️ Dolina Służewiecka'],
          bg: '#0c2461'
        },
        {
          x: 2160,
          y: 1080,
          title: 'Wjazd na Most Poniatowskiego',
          destinations: ['⬆️ Wisłostrada Północ', '➡️ Praga / Stadion Narodowy', '⬇️ Czerniakowska'],
          bg: '#1e3799'
        },
        {
          x: 1110,
          y: 1430,
          title: 'Plac Na Rozdrożu / Puławska',
          destinations: ['⬆️ Centrum / Al. Jerozolimskie', '⬇️ Ursynów / Puławska', '➡️ Trasa Łazienkowska'],
          bg: '#1e3799'
        },
        {
          x: 600,
          y: 1960,
          title: 'Osiedle Alternatywy',
          destinations: ['🏢 Blok 4 (Gospodarz Anioł)', '⚔️ Szermierka D\'Artagnan (200m)'],
          bg: '#0a3d62'
        }
      ];

      // Initialize traffic waypoints based on road network
      this.initWaypoints();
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
     * Renders socialist realist tiered architecture, side colonnades,
     * central clock tower with Millennium Clock, and central spire.
     * Enhanced in SCRUM-229 & SCRUM-234 with glowing beacon, clock face details, and high-contrast terraces.
     */
    renderPKiN: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;

      // 1. Deep Drop Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(obs.x + 14, obs.y + 14, obs.w, obs.h);

      // 2. Base Tier (Stone sandstone texture & monumental steps)
      ctx.fillStyle = '#f0e6d2'; // Authentic sandstone beige
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#8c7e68';
      ctx.lineWidth = 3;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // Outer stone balustrades
      ctx.strokeStyle = '#b8a892';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);

      // Corner socrealist pylons / pavilions with ornamental attics
      var pylonSize = 28;
      ctx.fillStyle = '#d2c2aa';
      ctx.fillRect(obs.x, obs.y, pylonSize, pylonSize);
      ctx.fillRect(obs.x + obs.w - pylonSize, obs.y, pylonSize, pylonSize);
      ctx.fillRect(obs.x, obs.y + obs.h - pylonSize, pylonSize, pylonSize);
      ctx.fillRect(obs.x + obs.w - pylonSize, obs.y + obs.h - pylonSize, pylonSize, pylonSize);

      ctx.strokeStyle = '#6e5f4b';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(obs.x, obs.y, pylonSize, pylonSize);
      ctx.strokeRect(obs.x + obs.w - pylonSize, obs.y, pylonSize, pylonSize);
      ctx.strokeRect(obs.x, obs.y + obs.h - pylonSize, pylonSize, pylonSize);
      ctx.strokeRect(obs.x + obs.w - pylonSize, obs.y + obs.h - pylonSize, pylonSize, pylonSize);

      // Colonnades (Corinthian pillars along front and rear porticos)
      ctx.fillStyle = '#5c4c38';
      for (var colX = obs.x + 38; colX < obs.x + obs.w - 38; colX += 16) {
        ctx.fillRect(colX, obs.y + 10, 7, 10);
        ctx.fillRect(colX, obs.y + obs.h - 20, 7, 10);
      }

      // 3. Middle Tier (Stepped setback tower)
      var midW = obs.w * 0.68;
      var midH = obs.h * 0.68;
      var midX = cx - midW / 2;
      var midY = cy - midH / 2;
      ctx.fillStyle = '#e4d5bc';
      ctx.fillRect(midX, midY, midW, midH);
      ctx.strokeStyle = '#7c6d57';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(midX, midY, midW, midH);

      // Cornice details & crenellated frieze on middle tier
      ctx.fillStyle = '#c5b498';
      ctx.fillRect(midX + 6, midY + 6, midW - 12, midH - 12);
      ctx.strokeStyle = '#6d5c48';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(midX + 6, midY + 6, midW - 12, midH - 12);

      // Windows along middle tier
      ctx.fillStyle = '#2f3542';
      for (var wx = midX + 10; wx < midX + midW - 10; wx += 14) {
        ctx.fillRect(wx, midY + 10, 6, 8);
        ctx.fillRect(wx, midY + midH - 18, 6, 8);
      }

      // 4. Upper Tower with Millennium Clock (Zegar Milenijny - 2000)
      var topW = obs.w * 0.42;
      var topH = obs.h * 0.42;
      var topX = cx - topW / 2;
      var topY = cy - topH / 2;
      ctx.fillStyle = '#f8efe2';
      ctx.fillRect(topX, topY, topW, topH);
      ctx.strokeStyle = '#4b382a';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(topX, topY, topW, topH);

      // Corner decorative towers on clock tier
      var ctSize = 12;
      ctx.fillStyle = '#ab987c';
      ctx.fillRect(topX, topY, ctSize, ctSize);
      ctx.fillRect(topX + topW - ctSize, topY, ctSize, ctSize);
      ctx.fillRect(topX, topY + topH - ctSize, ctSize, ctSize);
      ctx.fillRect(topX + topW - ctSize, topY + topH - ctSize, ctSize, ctSize);

      // 4 Clocks on the 4 cardinal facades of the tower
      var clockRadius = 11;

      // North & South clock indicators
      ctx.fillStyle = '#2c3e50';
      ctx.beginPath();
      ctx.arc(cx, topY + 6, clockRadius * 0.55, 0, Math.PI * 2);
      ctx.arc(cx, topY + topH - 6, clockRadius * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // West & East clock indicators
      ctx.beginPath();
      ctx.arc(topX + 6, cy, clockRadius * 0.55, 0, Math.PI * 2);
      ctx.arc(topX + topW - 6, cy, clockRadius * 0.55, 0, Math.PI * 2);
      ctx.fill();

      // Center grand clock face dial (Zegar Milenijny)
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx, cy, clockRadius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#1e272e';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Clock hour tick marks (12, 3, 6, 9)
      ctx.fillStyle = '#2f3542';
      ctx.fillRect(cx - 1, cy - clockRadius + 1, 2, 3);
      ctx.fillRect(cx - 1, cy + clockRadius - 4, 2, 3);
      ctx.fillRect(cx - clockRadius + 1, cy - 1, 3, 2);
      ctx.fillRect(cx + clockRadius - 4, cy - 1, 3, 2);

      // Clock hands (pointing at 12:00)
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx, cy - 8); // Hour hand pointing North
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 5, cy); // Minute hand pointing East
      ctx.stroke();

      // 5. Grand Central Spire (Iglica PKiN) with golden tip & night beacon
      // Spire base ring
      ctx.fillStyle = '#d35400';
      ctx.beginPath();
      ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
      ctx.fill();

      // Golden spire beacon tip
      ctx.fillStyle = '#f1c40f';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
      ctx.fill();

      // Glowing beacon halo
      ctx.strokeStyle = 'rgba(241, 196, 15, 0.75)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, 8, 0, Math.PI * 2);
      ctx.stroke();

      // Spire shadow casting across terraces
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + 34, cy + 34);
      ctx.stroke();

      // 6. High-Contrast Retro Architecture Neon Title
      var bannerW = 160;
      var bannerH = 18;
      ctx.fillStyle = '#1e272e';
      ctx.fillRect(cx - bannerW / 2, obs.y + obs.h - 22, bannerW, bannerH);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cx - bannerW / 2, obs.y + obs.h - 22, bannerW, bannerH);

      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('PAŁAC KULTURY I NAUKI (PKiN)', cx, obs.y + obs.h - 13);
    },

    /**
     * PROCEDURAL RENDERING: Dworzec Centralny Warszawa
     * Modernist curved butterfly roof (wiatowy), glass concourse,
     * underground platforms and glowing red neon sign.
     * Enhanced in SCRUM-229 & SCRUM-234 with high-contrast prestressed concrete ribs and railway tracks.
     */
    renderDworzecCentralny: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;

      // 1. Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
      ctx.fillRect(obs.x + 12, obs.y + 12, obs.w, obs.h);

      // 2. Concrete ground esplanade (plac przed dworcem)
      ctx.fillStyle = '#2f3640';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      ctx.strokeStyle = '#718093';
      ctx.lineWidth = 2;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // 3. Modernist Cantilevered Roof (curved prestressed concrete canopy)
      // Iconic wing shape tapering inward and flaring out
      ctx.fillStyle = '#7f8c8d';
      ctx.beginPath();
      ctx.moveTo(obs.x + 8, obs.y + 16);
      ctx.quadraticCurveTo(cx, obs.y - 6, obs.x + obs.w - 8, obs.y + 16);
      ctx.lineTo(obs.x + obs.w - 8, obs.y + obs.h - 16);
      ctx.quadraticCurveTo(cx, obs.y + obs.h + 6, obs.x + 8, obs.y + obs.h - 16);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#dcdde1';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      // Roof ribs (prestressed beam lines)
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 2;
      for (var rx = obs.x + 20; rx < obs.x + obs.w - 18; rx += 13) {
        ctx.beginPath();
        ctx.moveTo(rx, obs.y + 12);
        ctx.lineTo(rx, obs.y + obs.h - 12);
        ctx.stroke();
      }

      // 4. Large Illuminated Glass Concourse (Hala Główna - przeszklony pawilon)
      var hallW = obs.w * 0.72;
      var hallH = obs.h * 0.48;
      var hallX = cx - hallW / 2;
      var hallY = cy - hallH / 2;

      // Glass bluish-green illuminated sheen
      ctx.fillStyle = 'rgba(52, 152, 219, 0.75)';
      ctx.fillRect(hallX, hallY, hallW, hallH);
      ctx.strokeStyle = '#f5f6fa';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(hallX, hallY, hallW, hallH);

      // Grid of glass skylight panes
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
      ctx.lineWidth = 1.2;
      for (var gx = hallX + 12; gx < hallX + hallW; gx += 14) {
        ctx.beginPath();
        ctx.moveTo(gx, hallY);
        ctx.lineTo(gx, hallY + hallH);
        ctx.stroke();
      }
      for (var gy = hallY + 12; gy < hallY + hallH; gy += 14) {
        ctx.beginPath();
        ctx.moveTo(hallX, gy);
        ctx.lineTo(hallX + hallW, gy);
        ctx.stroke();
      }

      // 5. Underground Railway Tracks representation on the edge (Perony podziemne)
      ctx.fillStyle = '#1e272e';
      ctx.fillRect(obs.x + 12, obs.y + obs.h - 14, obs.w - 24, 8);
      ctx.fillStyle = '#f1c40f';
      ctx.fillRect(obs.x + 16, obs.y + obs.h - 12, obs.w - 32, 2);
      ctx.fillRect(obs.x + 16, obs.y + obs.h - 8, obs.w - 32, 2);

      // 6. Glowing Retro Neon: DWORZEC CENTRALNY / PKP
      ctx.save();
      ctx.fillStyle = '#c0392b';
      var neonW = 126;
      var neonH = 18;
      ctx.fillRect(cx - neonW / 2, cy - neonH / 2, neonW, neonH);
      ctx.strokeStyle = '#e74c3c';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - neonW / 2, cy - neonH / 2, neonW, neonH);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🚆 WARSZAWA CENTRALNA', cx, cy);
      ctx.restore();
    },

    /**
     * PROCEDURAL RENDERING: Alternatywy 4 (Wielka Płyta na Ursynowie)
     * Authentic prefabricated concrete slab block of flats (wielka płyta):
     * panel seams, balcony loggias, staircases (Klatka I, II, III),
     * and Anioł's janitor lodge (Stróżówka gospodarza domu).
     * Enhanced in SCRUM-229 & SCRUM-234 with high-contrast architectural details,
     * blue address plate and warning board.
     */
    renderAlternatywy4: function (ctx, obs) {
      var cx = obs.x + obs.w / 2;
      var cy = obs.y + obs.h / 2;

      // 1. Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
      ctx.fillRect(obs.x + 10, obs.y + 10, obs.w, obs.h);

      // 2. Concrete prefab slab roof (grey-beige weathered concrete)
      ctx.fillStyle = '#b2bec3';
      ctx.fillRect(obs.x, obs.y, obs.w, obs.h);

      // Roof tar gravel perimeter (lepik & papowa krawędź)
      ctx.strokeStyle = '#2f3542';
      ctx.lineWidth = 3;
      ctx.strokeRect(obs.x, obs.y, obs.w, obs.h);

      // 3. Concrete Prefab Seams (Wielka Płyta grid lines)
      ctx.strokeStyle = '#57606f';
      ctx.lineWidth = 1.5;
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

      // 4. Balcony Loggias (Rzędy balkonów z balustradami)
      ctx.fillStyle = '#2ed573'; // Retro Polish green painted balcony panels
      var balconyW = 15;
      var balconyH = 10;
      for (var bx = obs.x + 8; bx < obs.x + obs.w - 18; bx += 24) {
        // Front row balconies
        ctx.fillRect(bx, obs.y + 4, balconyW, balconyH);
        ctx.strokeStyle = '#2f3542';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(bx, obs.y + 4, balconyW, balconyH);

        // Rear row balconies
        ctx.fillRect(bx, obs.y + obs.h - 14, balconyW, balconyH);
        ctx.strokeRect(bx, obs.y + obs.h - 14, balconyW, balconyH);
      }

      // 5. Staircase Shafts (Klatki schodowe 1, 2, 3)
      var staircases = [
        { x: obs.x + obs.w * 0.22, name: 'I' },
        { x: obs.x + obs.w * 0.50, name: 'II' },
        { x: obs.x + obs.w * 0.78, name: 'III' }
      ];

      for (var s = 0; s < staircases.length; s++) {
        var sc = staircases[s];
        // Vertical glass brick shaft
        ctx.fillStyle = '#70a1ff';
        ctx.fillRect(sc.x - 8, obs.y + 18, 16, obs.h - 36);
        ctx.strokeStyle = '#1e272e';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(sc.x - 8, obs.y + 18, 16, obs.h - 36);

        // Canopied entrance door at bottom
        ctx.fillStyle = '#e17055';
        ctx.fillRect(sc.x - 7, obs.y + obs.h - 8, 14, 8);
        ctx.strokeStyle = '#2d3436';
        ctx.lineWidth = 1;
        ctx.strokeRect(sc.x - 7, obs.y + obs.h - 8, 14, 8);

        // Staircase number
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 8px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(sc.name, sc.x, obs.y + 26);
      }

      // 6. Janitor Stanisław Anioł's Lodge (Stróżówka Gospodarza Domu)
      var lodgeX = obs.x + 6;
      var lodgeY = obs.y + obs.h - 24;
      ctx.fillStyle = '#c0392b';
      ctx.fillRect(lodgeX, lodgeY, 26, 20);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(lodgeX, lodgeY, 26, 20);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('ANIOŁ', lodgeX + 13, lodgeY + 10);

      // 7. Iconic Warsaw Street Address Plaque: ALTERNATYWY 4
      var plaqueW = 106;
      var plaqueH = 22;
      ctx.fillStyle = '#0c2461'; // Classic Warsaw MSI blue street sign
      ctx.fillRect(cx - plaqueW / 2, cy - plaqueH / 2, plaqueW, plaqueH);
      ctx.strokeStyle = '#e67e22';
      ctx.lineWidth = 2;
      ctx.strokeRect(cx - plaqueW / 2, cy - plaqueH / 2, plaqueW, plaqueH);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 11px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🏢 ALTERNATYWY 4', cx, cy);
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
      ctx.font = 'bold 9px sans-serif';
      ctx.fillText('URSYNÓW - MISTRZOWIE FLORETU I SZPADY', cx, obs.y + obs.h - 12);
    },

    /**
     * PROCEDURAL RENDERING: City Road Signposts & Wayfinding (SCRUM-234)
     * Renders high-contrast Warsaw street directory signboards with district pointers.
     */
    renderSignpost: function (ctx, sp) {
      var w = 170;
      var h = 18 + sp.destinations.length * 14;
      var x = sp.x - w / 2;
      var y = sp.y - h / 2;

      ctx.save();
      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(x + 4, y + 4, w, h);

      // Signboard background
      ctx.fillStyle = sp.bg || '#1e3799';
      ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#f1c40f';
      ctx.lineWidth = 2;
      ctx.strokeRect(x, y, w, h);

      // Sign title bar
      ctx.fillStyle = '#f1c40f';
      ctx.fillRect(x, y, w, 16);
      ctx.fillStyle = '#1e272e';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('🪧 ' + sp.title.toUpperCase(), sp.x, y + 8);

      // Destinations
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px sans-serif';
      ctx.textAlign = 'left';
      for (var d = 0; d < sp.destinations.length; d++) {
        ctx.fillText(sp.destinations[d], x + 8, y + 26 + d * 14);
      }
      ctx.restore();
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

      // 6. CITY ROAD SIGNPOSTS (SCRUM-234)
      for (var s = 0; s < this.signposts.length; s++) {
        var sp = this.signposts[s];
        if (
          sp.x >= camX - 120 &&
          sp.x <= camX + vpW + 120 &&
          sp.y >= camY - 120 &&
          sp.y <= camY + vpH + 120
        ) {
          this.renderSignpost(ctx, sp);
        }
      }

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
