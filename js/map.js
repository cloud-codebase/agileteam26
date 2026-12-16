/**
 * js/map.js - Warsaw Map Engine & Camera System
 * GTA Warszawa (D'Artagnan Ursynów)
 *
 * Implements: window.WarsawMap contract specified in DESIGN.md
 * - init()
 * - draw(ctx, camera)
 * - checkCollision(x, y, radius)
 * - getDistrict(x, y)
 * - camera: { x, y, viewportWidth, viewportHeight, update(targetX, targetY) }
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
      { id: 'centrum', name: 'Centrum (PKiN)', minX: 1000, maxX: 2200, minY: 700, maxY: 1500 },
      { id: 'ursynow', name: 'Ursynów (Klub Szermierczy)', minX: 400, maxX: 1600, minY: 1550, maxY: 2350 },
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

      // Static Obstacles: Buildings, Monuments, Parks, and Wisła river
      this.obstacles = [
        // PKiN (Pałac Kultury i Nauki) footprint in Centrum
        { x: 1350, y: 920, w: 160, h: 150, type: 'building', name: 'PKiN Base', color: '#dedede' },
        { x: 1380, y: 950, w: 100, h: 90, type: 'building', name: 'PKiN Tower', color: '#c8c8c8' },

        // Dworzec Centralny / Złote Tarasy
        { x: 1200, y: 950, w: 120, h: 110, type: 'building', name: 'Złote Tarasy & Dworzec Centralny', color: '#4a6984' },

        // Ursynów Fencing Arena & D'Artagnan Club
        { x: 620, y: 1740, w: 140, h: 120, type: 'building', name: 'Szermierczy Klub D\'Artagnan Ursynów', color: '#2c3e50' },
        { x: 860, y: 1740, w: 120, h: 110, type: 'building', name: 'Ursynowskie Centrum Sportu', color: '#34495e' },
        { x: 620, y: 2000, w: 150, h: 100, type: 'building', name: 'Bloki Ursynów KEN', color: '#95a5a6' },
        { x: 850, y: 2000, w: 160, h: 110, type: 'building', name: 'Spółdzielnia Stokłosy', color: '#7f8c8d' },

        // Mokotów office buildings / Mordor
        { x: 650, y: 1250, w: 160, h: 140, type: 'building', name: 'Mordor Domaniewska', color: '#34495e' },
        { x: 870, y: 1250, w: 140, h: 130, type: 'building', name: 'Galeria Mokotów', color: '#2980b9' },

        // Centrum skyscrapers around Świętokrzyska & Marszałkowska
        { x: 1680, y: 730, w: 130, h: 100, type: 'building', name: 'Biurowce Marszałkowska', color: '#34495e' },
        { x: 1680, y: 920, w: 150, h: 140, type: 'building', name: 'Domy Towarowe Wars Sawa Junior', color: '#7f8c8d' },
        { x: 1380, y: 730, w: 130, h: 90, type: 'building', name: 'Centrum Królewska', color: '#576574' },

        // Żoliborz residential blocks
        { x: 1250, y: 350, w: 160, h: 140, type: 'building', name: 'Wille Żoliborz Oficerski', color: '#8395a7' },
        { x: 1470, y: 350, w: 150, h: 130, type: 'building', name: 'Plac Wilsona Północ', color: '#718093' },

        // Praga blocks
        { x: 2600, y: 700, w: 160, h: 150, type: 'building', name: 'Kamienice Praga Targowa', color: '#84817a' },
        { x: 2600, y: 950, w: 180, h: 120, type: 'building', name: 'Koneser Praga', color: '#b33939' },
        { x: 2600, y: 1600, w: 170, h: 160, type: 'building', name: 'Saska Kępa Apartamenty', color: '#596275' },

        // PGE Narodowy (Stadium)
        { x: 2550, y: 1250, w: 220, h: 160, type: 'building', name: 'PGE Narodowy', color: '#eb4d4b' }
      ];

      // Landmarks definitions for visual highlights
      this.landmarks = [
        {
          name: 'Pałac Kultury i Nauki (PKiN)',
          x: 1430,
          y: 995,
          district: 'Centrum',
          icon: '🏛️'
        },
        {
          name: 'Klub Szermierczy D\'Artagnan Ursynów',
          x: 690,
          y: 1800,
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
      // Check specific landmarks first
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
        ctx.fillStyle = '#d63031'; // Red Polish bridge beams (e.g. Most Świętokrzyski / Poniatowski)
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

      // 5. BUILDINGS & ARCHITECTURE
      for (var o = 0; o < this.obstacles.length; o++) {
        var obs = this.obstacles[o];
        if (
          obs.x + obs.w >= camX &&
          obs.x <= camX + vpW &&
          obs.y + obs.h >= camY &&
          obs.y <= camY + vpH
        ) {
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

          // Specific styling for D'Artagnan Ursynów Club
          if (obs.name.indexOf('D\'Artagnan') !== -1) {
            // Ursynów yellow & red / fencing swords emblem
            ctx.fillStyle = '#e74c3c';
            ctx.fillRect(obs.x + obs.w / 2 - 25, obs.y + obs.h / 2 - 25, 50, 50);

            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 20px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('⚔️', obs.x + obs.w / 2, obs.y + obs.h / 2);

            ctx.font = 'bold 11px sans-serif';
            ctx.fillStyle = '#f1c40f';
            ctx.fillText('D\'Artagnan Club', obs.x + obs.w / 2, obs.y + 16);
          }

          // Specific styling for PKiN (Pałac Kultury i Nauki)
          if (obs.name === 'PKiN Base') {
            // Grand steps
            ctx.strokeStyle = '#f39c12';
            ctx.lineWidth = 3;
            ctx.strokeRect(obs.x + 4, obs.y + 4, obs.w - 8, obs.h - 8);

            ctx.fillStyle = '#2c3e50';
            ctx.font = 'bold 12px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('PAŁAC KULTURY I NAUKI', obs.x + obs.w / 2, obs.y + obs.h - 18);
          }

          if (obs.name === 'PKiN Tower') {
            // Central Spire & Clock (Zegar Milenijny)
            ctx.fillStyle = '#ecf0f1';
            ctx.beginPath();
            ctx.arc(obs.x + obs.w / 2, obs.y + obs.h / 2, 22, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#2c3e50';
            ctx.lineWidth = 2;
            ctx.stroke();

            // Clock hands
            ctx.fillStyle = '#2c3e50';
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🕛 PKiN', obs.x + obs.w / 2, obs.y + obs.h / 2);
          }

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

      // 6. MAP LABELS & LANDMARK BANNERS
      for (var l = 0; l < this.landmarks.length; l++) {
        var mark = this.landmarks[l];
        if (
          mark.x >= camX - 100 &&
          mark.x <= camX + vpW + 100 &&
          mark.y >= camY - 100 &&
          mark.y <= camY + vpH + 100
        ) {
          ctx.save();
          // Landmark pin / icon
          ctx.fillStyle = 'rgba(20, 20, 20, 0.85)';
          ctx.beginPath();
          ctx.roundRect
            ? ctx.roundRect(mark.x - 70, mark.y - 70, 140, 32, 6)
            : ctx.rect(mark.x - 70, mark.y - 70, 140, 32);
          ctx.fill();

          ctx.strokeStyle = '#f1c40f';
          ctx.lineWidth = 1.5;
          ctx.stroke();

          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 12px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(mark.icon + ' ' + mark.district, mark.x, mark.y - 54);
          ctx.restore();
        }
      }

      // 7. WORLD BORDER BOUNDARY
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
