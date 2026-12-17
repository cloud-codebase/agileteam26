/**
 * js/map_traffic.js
 * GTA 7: Warsaw - Ursynów District Map & Traffic System
 * 
 * Implements:
 * - Ursynów road grid system (Aleja KEN, Cynamonowa, Płaskowickiej, Roentgena, Gandhi)
 * - SP 340 (Szkoła Podstawowa nr 340 im. prof. Bogusława Molskiego) landmark & campus
 * - Pierogarnia Ursynowska shop landmark
 * - Pavements, grass fields, trees, pedestrian zebra crossings, sports fields
 * - Luxury vehicle traffic system (Porsche, Lamborghini, Ferrari, Mercedes G-Wagon, etc.)
 * - Exactly 1 in 10 vehicles is an Ursynów Dragon (isDragon: true) with animated wings & fire breath!
 */

(function () {
  'use strict';

  // Ensure global namespace exists
  window.GTA7 = window.GTA7 || {};
  window.GTA7.landmarks = window.GTA7.landmarks || {
    sp340: { x: 350, y: 300, w: 260, h: 180, name: "Szkoła Podstawowa nr 340" },
    pierogarnia: { x: 1800, y: 1200, w: 200, h: 140, name: "Pierogarnia Ursynowska" }
  };
  window.GTA7.vehicles = window.GTA7.vehicles || [];

  const MAP_DEFAULTS = {
    width: 3200,
    height: 2400,
    roadWidth: 90,
    laneWidth: 45
  };

  // Luxury vehicle presets
  const LUXURY_MODELS = [
    { modelName: 'Porsche 911 GT3', color: '#f39c12', maxSpeed: 7.2, width: 28, length: 54 },
    { modelName: 'Lamborghini Urus Ursynów Edition', color: '#e74c3c', maxSpeed: 6.8, width: 32, length: 60 },
    { modelName: 'Mercedes-AMG G63 Brabus', color: '#2c3e50', maxSpeed: 6.2, width: 32, length: 58 },
    { modelName: 'Ferrari F8 Tributo', color: '#c0392b', maxSpeed: 7.5, width: 28, length: 52 },
    { modelName: 'BMW M8 Competition', color: '#2980b9', maxSpeed: 7.0, width: 30, length: 56 },
    { modelName: 'Audi RS6 Avant', color: '#7f8c8d', maxSpeed: 6.9, width: 30, length: 58 },
    { modelName: 'Bentley Continental GT', color: '#16a085', maxSpeed: 6.6, width: 32, length: 60 }
  ];

  const DRAGON_MODELS = [
    { modelName: 'Smok Ursynowski Czerwony', color: '#e74c3c', wingColor: '#c0392b', eyeColor: '#f1c40f' },
    { modelName: 'Smok Ursynowski Złoty', color: '#f39c12', wingColor: '#d35400', eyeColor: '#e74c3c' },
    { modelName: 'Smok Ursynowski Szmaragdowy', color: '#27ae60', wingColor: '#1e8449', eyeColor: '#f39c12' },
    { modelName: 'Smok Ursynowski Purpurowy', color: '#8e44ad', wingColor: '#6c3483', eyeColor: '#2ecc71' }
  ];

  // Map state
  const mapState = {
    width: MAP_DEFAULTS.width,
    height: MAP_DEFAULTS.height,
    roads: [],
    buildings: [],
    trees: [],
    crossings: []
  };

  /**
   * GTA7_Map module
   */
  const GTA7_Map = {
    init: function (width, height) {
      mapState.width = width || MAP_DEFAULTS.width;
      mapState.height = height || MAP_DEFAULTS.height;

      // Define primary Ursynów thoroughfares
      // Horizontal roads
      mapState.roads = [
        // Horizontal: Płaskowickiej, Gandhi, Ciszewskiego, Belgradzka
        { id: 'r_gandhi', x: 0, y: 550, w: mapState.width, h: 90, dir: 'horizontal', name: 'ul. Indiry Gandhi' },
        { id: 'r_plaskowickiej', x: 0, y: 1350, w: mapState.width, h: 100, dir: 'horizontal', name: 'ul. Filipiny Płaskowickiej' },
        { id: 'r_belgradzka', x: 0, y: 2000, w: mapState.width, h: 90, dir: 'horizontal', name: 'ul. Belgradzka' },

        // Vertical: Roentgena, Al. KEN (main arterial), Cynamonowa, Rosoła
        { id: 'r_roentgena', x: 500, y: 0, w: 90, h: mapState.height, dir: 'vertical', name: 'ul. Roentgena' },
        { id: 'r_ken', x: 1200, y: 0, w: 120, h: mapState.height, dir: 'vertical', name: 'Aleja Komisji Edukacji Narodowej' },
        { id: 'r_cynamonowa', x: 2100, y: 0, w: 90, h: mapState.height, dir: 'vertical', name: 'ul. Cynamonowa' },
        { id: 'r_rosola', x: 2800, y: 0, w: 90, h: mapState.height, dir: 'vertical', name: 'ul. Rosoła' }
      ];

      // Zebra crossings at key intersections
      mapState.crossings = [
        { x: 500, y: 510, w: 90, h: 30 },
        { x: 500, y: 650, w: 90, h: 30 },
        { x: 460, y: 550, w: 30, h: 90 },
        { x: 600, y: 550, w: 30, h: 90 },
        { x: 1200, y: 510, w: 120, h: 30 },
        { x: 1200, y: 650, w: 120, h: 30 },
        { x: 1160, y: 550, w: 30, h: 90 },
        { x: 1330, y: 550, w: 30, h: 90 },
        { x: 2100, y: 1310, w: 90, h: 30 },
        { x: 2100, y: 1460, w: 90, h: 30 },
        { x: 2060, y: 1350, w: 30, h: 100 },
        { x: 2200, y: 1350, w: 30, h: 100 }
      ];

      // SP 340 Landmark Setup (Near Roentgena / Gandhi)
      window.GTA7.landmarks.sp340 = {
        x: 120,
        y: 160,
        w: 320,
        h: 220,
        name: "Szkoła Podstawowa nr 340 im. prof. B. Molskiego",
        court: { x: 160, y: 400, w: 220, h: 110 },
        playground: { x: 390, y: 400, w: 70, h: 110 }
      };

      // Pierogarnia Ursynowska Setup (Near Cynamonowa / Płaskowickiej)
      window.GTA7.landmarks.pierogarnia = {
        x: 2240,
        y: 1180,
        w: 220,
        h: 140,
        name: "Pierogarnia Ursynowska - Mistrz Ciasta",
        patio: { x: 2240, y: 1330, w: 220, h: 50 }
      };

      // Generate residential Ursynów block buildings (wielka płyta modernist architecture)
      mapState.buildings = [
        // Blocks near SP 340
        { x: 100, y: 700, w: 320, h: 160, label: "Blok Wielka Płyta - Gandhi 5", color: '#d0d7de', roof: '#8c959f' },
        { x: 100, y: 920, w: 320, h: 160, label: "Blok Wielka Płyta - Gandhi 7", color: '#d0d7de', roof: '#8c959f' },
        { x: 100, y: 1140, w: 320, h: 150, label: "Ursynowski Pawilon Handlowy", color: '#fed330', roof: '#f7b731' },

        // Blocks between Roentgena and Al. KEN
        { x: 650, y: 150, w: 480, h: 160, label: "Osiedle Stokłosy - Blok A", color: '#e2e8f0', roof: '#94a3b8' },
        { x: 650, y: 360, w: 480, h: 140, label: "Osiedle Stokłosy - Blok B", color: '#e2e8f0', roof: '#94a3b8' },
        { x: 650, y: 700, w: 480, h: 260, label: "Ursynowskie Centrum Kultury Alternatywy", color: '#4b6584', roof: '#2d98da' },
        { x: 650, y: 1020, w: 480, h: 260, label: "Szpital Południowy Ursynów", color: '#ffffff', roof: '#eb3b5a' },
        { x: 650, y: 1520, w: 480, h: 360, label: "Park Jana Pawła II - Skatepark & Plac", color: '#26de81', roof: '#20bf6b', isPark: true },

        // Blocks between Al. KEN and Cynamonowa
        { x: 1380, y: 150, w: 650, h: 340, label: "Galeria Ursynów & Stacja Metra Natolin", color: '#485460', roof: '#0be881' },
        { x: 1380, y: 700, w: 280, h: 580, label: "Blok Mieszkalny KEN 44", color: '#d1d8e0', roof: '#778ca3' },
        { x: 1720, y: 700, w: 310, h: 260, label: "Arena Ursynów - Hala Sportowa", color: '#45aaf2', roof: '#2d98da' },
        { x: 1720, y: 1020, w: 310, h: 260, label: "Liceum im. Kossutha", color: '#fed330', roof: '#e1b12c' },
        { x: 1380, y: 1520, w: 650, h: 380, label: "Park Przy Bażantarni", color: '#2ed573', roof: '#26af61', isPark: true },

        // Blocks East of Cynamonowa
        { x: 2240, y: 150, w: 500, h: 340, label: "Osiedle Imielin - Zespół Bloków", color: '#e0e0e0', roof: '#a4b0be' },
        { x: 2240, y: 700, w: 500, h: 420, label: "Urząd Dzielnicy Ursynów", color: '#3c40c6', roof: '#575fcf' },
        { x: 2500, y: 1180, w: 240, h: 140, label: "Piekarnia Cynamonowa & Kawiarnia", color: '#f8c291', roof: '#e55039' },
        { x: 2240, y: 1520, w: 500, h: 380, label: "SGGW Kampus Ursynowski - Wydziały", color: '#079992', roof: '#38ada9' },

        // East of Rosoła
        { x: 2950, y: 150, w: 200, h: 1100, label: "Rezerwat Przyrody Las Kabacki (Obrzeże)", color: '#1e3799', roof: '#0c2461', isPark: true },
        { x: 2950, y: 1520, w: 200, h: 700, label: "Las Kabacki - Ścieżka Biegowa", color: '#1e3799', roof: '#0c2461', isPark: true }
      ];

      // Procedural trees in greenery and roadside
      mapState.trees = [];
      const treeSeeds = [
        { cx: 890, cy: 1650, count: 25, spread: 180 }, // Park JP2
        { cx: 1680, cy: 1700, count: 35, spread: 220 }, // Park Przy Bażantarni
        { cx: 3030, cy: 600, count: 60, spread: 160 },  // Kabaty Edge
        { cx: 3030, cy: 1800, count: 40, spread: 150 }, // Kabaty South
        { cx: 280, cy: 450, count: 12, spread: 90 },    // SP 340 Surroundings
        { cx: 2180, cy: 1250, count: 8, spread: 60 }    // Pierogarnia garden
      ];

      treeSeeds.forEach(seed => {
        for (let i = 0; i < seed.count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const dist = Math.random() * seed.spread;
          mapState.trees.push({
            x: seed.cx + Math.cos(angle) * dist,
            y: seed.cy + Math.sin(angle) * dist,
            radius: 14 + Math.random() * 12,
            shade: ['#27ae60', '#2ecc71', '#219653', '#1e8449'][Math.floor(Math.random() * 4)]
          });
        }
      });
    },

    getRoads: function () {
      return mapState.roads;
    },

    getBuildings: function () {
      return mapState.buildings;
    },

    render: function (ctx, camera) {
      if (!ctx) return;
      const camX = camera ? camera.x : 0;
      const camY = camera ? camera.y : 0;

      ctx.save();
      ctx.translate(-camX, -camY);

      // 1. Base Ground (Ursynów grass and urban plazas)
      ctx.fillStyle = '#859900'; // Retro lush grass
      ctx.fillRect(0, 0, mapState.width, mapState.height);

      // Subtle ground grid texture
      ctx.strokeStyle = 'rgba(0, 0, 0, 0.04)';
      ctx.lineWidth = 1;
      for (let x = 0; x < mapState.width; x += 100) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, mapState.height);
        ctx.stroke();
      }
      for (let y = 0; y < mapState.height; y += 100) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(mapState.width, y);
        ctx.stroke();
      }

      // 2. Roads & Pavements
      mapState.roads.forEach(road => {
        // Sidewalk border (pavement)
        const sidewalkPadding = 12;
        ctx.fillStyle = '#95a5a6';
        if (road.dir === 'horizontal') {
          ctx.fillRect(road.x, road.y - sidewalkPadding, road.w, road.h + sidewalkPadding * 2);
        } else {
          ctx.fillRect(road.x - sidewalkPadding, road.y, road.w + sidewalkPadding * 2, road.h);
        }

        // Asphalt road surface
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(road.x, road.y, road.w, road.h);

        // Curbs
        ctx.strokeStyle = '#bdc3c7';
        ctx.lineWidth = 2;
        if (road.dir === 'horizontal') {
          ctx.beginPath();
          ctx.moveTo(road.x, road.y);
          ctx.lineTo(road.x + road.w, road.y);
          ctx.moveTo(road.x, road.y + road.h);
          ctx.lineTo(road.x + road.w, road.y + road.h);
          ctx.stroke();
        } else {
          ctx.beginPath();
          ctx.moveTo(road.x, road.y);
          ctx.lineTo(road.x, road.y + road.h);
          ctx.moveTo(road.x + road.w, road.y);
          ctx.lineTo(road.x + road.w, road.y + road.h);
          ctx.stroke();
        }

        // Lane markings (dashed white / yellow center divider)
        ctx.strokeStyle = '#f1c40f'; // Ursynów yellow lane lines
        ctx.lineWidth = 3;
        ctx.setLineDash([24, 18]);
        ctx.beginPath();
        if (road.dir === 'horizontal') {
          const centerY = road.y + road.h / 2;
          ctx.moveTo(road.x, centerY);
          ctx.lineTo(road.x + road.w, centerY);
        } else {
          const centerX = road.x + road.w / 2;
          ctx.moveTo(centerX, road.y);
          ctx.lineTo(centerX, road.y + road.h);
        }
        ctx.stroke();
        ctx.setLineDash([]); // Reset
      });

      // 3. Zebra crossings
      ctx.fillStyle = '#ecf0f1';
      mapState.crossings.forEach(cr => {
        const stripeWidth = 6;
        if (cr.w > cr.h) {
          // Horizontal crossing
          for (let sx = cr.x; sx < cr.x + cr.w; sx += stripeWidth * 2) {
            ctx.fillRect(sx, cr.y, stripeWidth, cr.h);
          }
        } else {
          // Vertical crossing
          for (let sy = cr.y; sy < cr.y + cr.h; sy += stripeWidth * 2) {
            ctx.fillRect(cr.x, sy, cr.w, stripeWidth);
          }
        }
      });

      // 4. Buildings & Parks
      mapState.buildings.forEach(b => {
        // Drop shadow for isometric GTA perspective
        ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
        ctx.fillRect(b.x + 8, b.y + 10, b.w, b.h);

        // Building base / walls
        ctx.fillStyle = b.color;
        ctx.fillRect(b.x, b.y, b.w, b.h);

        // Roof / facade border
        ctx.strokeStyle = b.roof;
        ctx.lineWidth = 6;
        ctx.strokeRect(b.x, b.y, b.w, b.h);

        if (b.isPark) {
          // Park pathways
          ctx.strokeStyle = '#e67e22';
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h) / 3, 0, Math.PI * 2);
          ctx.stroke();
        } else {
          // Roof air conditioning & architecture details
          ctx.fillStyle = b.roof;
          ctx.fillRect(b.x + 20, b.y + 20, 24, 24);
          ctx.fillRect(b.x + b.w - 44, b.y + 20, 24, 24);
          ctx.fillRect(b.x + b.w / 2 - 15, b.y + b.h / 2 - 15, 30, 30);
        }

        // Polish block labels
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 12px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 4);
      });

      // 5. SP 340 Landmark (Szkoła Podstawowa 340 im. prof. Molskiego)
      const sp = window.GTA7.landmarks.sp340;
      if (sp) {
        // Drop shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(sp.x + 10, sp.y + 12, sp.w, sp.h);

        // Main school building (Vibrant Polish school brick/peach with navy blue roof)
        ctx.fillStyle = '#fab1a0';
        ctx.fillRect(sp.x, sp.y, sp.w, sp.h);

        // Inner wings & courtyard
        ctx.fillStyle = '#e17055';
        ctx.fillRect(sp.x + 20, sp.y + 20, sp.w - 40, sp.h - 40);

        // School Roof Accent
        ctx.fillStyle = '#0984e3';
        ctx.fillRect(sp.x + 35, sp.y + 35, sp.w - 70, sp.h - 70);

        // School Title Signboard
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px "Courier New", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText("SZKOŁA PODSTAWOWA NR 340", sp.x + sp.w / 2, sp.y + sp.h / 2 - 10);
        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#ffeaa7';
        ctx.fillText("im. prof. Bogusława Molskiego", sp.x + sp.w / 2, sp.y + sp.h / 2 + 10);
        ctx.font = 'bold 10px monospace';
        ctx.fillStyle = '#00cec9';
        ctx.fillText("★ PLAYER SPAWN ZONE ★", sp.x + sp.w / 2, sp.y + sp.h / 2 + 28);

        // SP 340 Sports Field (Orlik / Boisko)
        if (sp.court) {
          ctx.fillStyle = '#00b894'; // Turf green
          ctx.fillRect(sp.court.x, sp.court.y, sp.court.w, sp.court.h);
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 3;
          ctx.strokeRect(sp.court.x + 6, sp.court.y + 6, sp.court.w - 12, sp.court.h - 12);
          // Midfield line
          ctx.beginPath();
          ctx.moveTo(sp.court.x + sp.court.w / 2, sp.court.y + 6);
          ctx.lineTo(sp.court.x + sp.court.w / 2, sp.court.y + sp.court.h - 6);
          ctx.arc(sp.court.x + sp.court.w / 2, sp.court.y + sp.court.h / 2, 22, 0, Math.PI * 2);
          ctx.stroke();

          // Boisko label
          ctx.fillStyle = '#ffffff';
          ctx.font = 'bold 11px monospace';
          ctx.fillText("BOISKO SP 340", sp.court.x + sp.court.w / 2, sp.court.y + sp.court.h / 2 + 35);
        }

        // SP 340 Playground (Plac zabaw)
        if (sp.playground) {
          ctx.fillStyle = '#fdcb6e'; // Sand
          ctx.fillRect(sp.playground.x, sp.playground.y, sp.playground.w, sp.playground.h);
          ctx.strokeStyle = '#e17055';
          ctx.strokeRect(sp.playground.x, sp.playground.y, sp.playground.w, sp.playground.h);
          ctx.fillStyle = '#2d3436';
          ctx.font = '9px monospace';
          ctx.fillText("PLAC ZABAW", sp.playground.x + sp.playground.w / 2, sp.playground.y + sp.playground.h / 2);
        }
      }

      // 6. Pierogarnia Ursynowska Landmark
      const pierogiShop = window.GTA7.landmarks.pierogarnia;
      if (pierogiShop) {
        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(pierogiShop.x + 8, pierogiShop.y + 10, pierogiShop.w, pierogiShop.h);

        // Building walls (Warm Polish golden dumpling pastry color)
        ctx.fillStyle = '#ffeaa7';
        ctx.fillRect(pierogiShop.x, pierogiShop.y, pierogiShop.w, pierogiShop.h);

        // Red tile roof trim
        ctx.fillStyle = '#d63031';
        ctx.fillRect(pierogiShop.x, pierogiShop.y, pierogiShop.w, 24);

        // Pierogi Icon & Neon Banner
        ctx.fillStyle = '#d63031';
        ctx.font = 'bold 14px "Courier New", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText("🥟 PIEROGARNIA 🥟", pierogiShop.x + pierogiShop.w / 2, pierogiShop.y + 55);
        ctx.fillStyle = '#2d3436';
        ctx.font = 'bold 12px monospace';
        ctx.fillText("Mistrz Ciasta - Ursynów", pierogiShop.x + pierogiShop.w / 2, pierogiShop.y + 75);
        ctx.fillStyle = '#0984e3';
        ctx.font = 'bold 11px monospace';
        ctx.fillText("Prawdziwe z mięsem & ruskie", pierogiShop.x + pierogiShop.w / 2, pierogiShop.y + 95);
        ctx.fillStyle = '#27ae60';
        ctx.font = 'bold 10px monospace';
        ctx.fillText("Cena: 15 PLN / porcja", pierogiShop.x + pierogiShop.w / 2, pierogiShop.y + 115);

        // Outdoor Patio with dining tables
        if (pierogiShop.patio) {
          ctx.fillStyle = '#dfe6e9';
          ctx.fillRect(pierogiShop.patio.x, pierogiShop.patio.y, pierogiShop.patio.w, pierogiShop.patio.h);
          ctx.strokeStyle = '#b2bec3';
          ctx.strokeRect(pierogiShop.patio.x, pierogiShop.patio.y, pierogiShop.patio.w, pierogiShop.patio.h);

          // Tables with umbrellas
          for (let tx = pierogiShop.patio.x + 30; tx < pierogiShop.patio.x + pierogiShop.patio.w; tx += 50) {
            ctx.fillStyle = '#e17055';
            ctx.beginPath();
            ctx.arc(tx, pierogiShop.patio.y + 25, 14, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.arc(tx, pierogiShop.patio.y + 25, 4, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }

      // 7. Trees & Greenery
      mapState.trees.forEach(t => {
        // Shadow
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.beginPath();
        ctx.arc(t.x + 4, t.y + 6, t.radius, 0, Math.PI * 2);
        ctx.fill();

        // Canopy
        ctx.fillStyle = t.shade;
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.radius, 0, Math.PI * 2);
        ctx.fill();

        // Highlight
        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.beginPath();
        ctx.arc(t.x - t.radius * 0.3, t.y - t.radius * 0.3, t.radius * 0.45, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.restore();
    }
  };

  /**
   * GTA7_Traffic module
   * Luxury vehicles + Ursynów Dragon (1-in-10 probability strictly enforced)
   */
  let vehicleIdCounter = 1;

  const GTA7_Traffic = {
    init: function (count) {
      const vehicleCount = count || 20;
      window.GTA7.vehicles = [];
      vehicleIdCounter = 1;

      // Ensure the roads exist
      if (!mapState.roads.length) {
        GTA7_Map.init();
      }

      for (let i = 0; i < vehicleCount; i++) {
        // Deterministic 1-in-10 guarantee: exactly 1 in every block of 10 is a Dragon
        const isDragon = (i % 10 === 9);
        const vehicle = this.spawnVehicle(isDragon);
        window.GTA7.vehicles.push(vehicle);
      }

      return window.GTA7.vehicles;
    },

    spawnVehicle: function (isDragon) {
      const road = mapState.roads[Math.floor(Math.random() * mapState.roads.length)];
      let x = 0;
      let y = 0;
      let angle = 0;
      let vx = 0;
      let vy = 0;
      const goForward = Math.random() > 0.5;

      if (road.dir === 'horizontal') {
        x = road.x + Math.random() * (road.w - 100) + 50;
        // Lane selection
        y = goForward ? road.y + road.h * 0.25 : road.y + road.h * 0.75;
        angle = goForward ? 0 : Math.PI;
      } else {
        // Vertical road
        x = goForward ? road.x + road.w * 0.25 : road.x + road.w * 0.75;
        y = road.y + Math.random() * (road.h - 100) + 50;
        angle = goForward ? Math.PI / 2 : -Math.PI / 2;
      }

      if (isDragon) {
        const dragonPreset = DRAGON_MODELS[Math.floor(Math.random() * DRAGON_MODELS.length)];
        return {
          id: 'dragon_' + (vehicleIdCounter++),
          x: x,
          y: y,
          vx: Math.cos(angle) * 3.5,
          vy: Math.sin(angle) * 3.5,
          angle: angle,
          speed: 3.5,
          maxSpeed: 8.5,
          type: 'dragon',
          modelName: dragonPreset.modelName,
          color: dragonPreset.color,
          wingColor: dragonPreset.wingColor,
          eyeColor: dragonPreset.eyeColor,
          isDragon: true,
          driver: 'npc',
          roadDir: road.dir,
          wingPhase: Math.random() * Math.PI * 2,
          fireBreathTimer: 0,
          width: 38,
          length: 64
        };
      } else {
        const carPreset = LUXURY_MODELS[Math.floor(Math.random() * LUXURY_MODELS.length)];
        const speed = 2.5 + Math.random() * 2.0;
        return {
          id: 'veh_' + (vehicleIdCounter++),
          x: x,
          y: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          angle: angle,
          speed: speed,
          maxSpeed: carPreset.maxSpeed,
          type: 'luxury_car',
          modelName: carPreset.modelName,
          color: carPreset.color,
          isDragon: false,
          driver: 'npc',
          roadDir: road.dir,
          width: carPreset.width,
          length: carPreset.length
        };
      }
    },

    update: function (dt) {
      const step = dt || 0.016;
      const vehicles = window.GTA7.vehicles;

      vehicles.forEach(veh => {
        // Only update NPC driven vehicles
        if (veh.driver === 'player') {
          // Handled by player_quest.js
          return;
        }

        // Dragon wing flap and occasional fire breath
        if (veh.isDragon) {
          veh.wingPhase = (veh.wingPhase || 0) + step * 8;
          if (veh.fireBreathTimer > 0) {
            veh.fireBreathTimer -= step;
          } else if (Math.random() < 0.005) {
            veh.fireBreathTimer = 1.2; // 1.2 seconds of fiery roar
          }
        }

        // Update position based on road velocity
        veh.x += Math.cos(veh.angle) * veh.speed;
        veh.y += Math.sin(veh.angle) * veh.speed;

        // Wrap around boundaries
        if (veh.x < -100) veh.x = mapState.width + 50;
        if (veh.x > mapState.width + 100) veh.x = -50;
        if (veh.y < -100) veh.y = mapState.height + 50;
        if (veh.y > mapState.height + 100) veh.y = -50;
      });
    },

    render: function (ctx, camera) {
      if (!ctx) return;
      const camX = camera ? camera.x : 0;
      const camY = camera ? camera.y : 0;

      ctx.save();
      ctx.translate(-camX, -camY);

      const vehicles = window.GTA7.vehicles;

      vehicles.forEach(veh => {
        // Don't render here if player is currently driving it (player_quest renders or controls orientation)
        // Wait, rendering it here is standard top-down top level!
        ctx.save();
        ctx.translate(veh.x, veh.y);
        ctx.rotate(veh.angle);

        if (veh.isDragon) {
          this.renderDragon(ctx, veh);
        } else {
          this.renderLuxuryCar(ctx, veh);
        }

        ctx.restore();
      });

      ctx.restore();
    },

    renderLuxuryCar: function (ctx, veh) {
      const w = veh.width || 30;
      const l = veh.length || 56;

      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(-l / 2 + 3, -w / 2 + 4, l, w);

      // Car Body
      ctx.fillStyle = veh.color;
      ctx.beginPath();
      // Rounded chassis
      const r = 6;
      ctx.roundRect(-l / 2, -w / 2, l, w, [r, r, r, r]);
      ctx.fill();

      // Side mirrors
      ctx.fillStyle = veh.color;
      ctx.fillRect(-2, -w / 2 - 4, 6, 4);
      ctx.fillRect(-2, w / 2, 6, 4);

      // Windshield & Rear glass
      ctx.fillStyle = '#1e272e';
      ctx.fillRect(-l * 0.15, -w * 0.35, l * 0.45, w * 0.7);

      // Roof top
      ctx.fillStyle = veh.color;
      ctx.fillRect(-l * 0.05, -w * 0.3, l * 0.3, w * 0.6);

      // Headlights (Front is +X direction)
      ctx.fillStyle = '#fff200';
      ctx.fillRect(l / 2 - 4, -w / 2 + 3, 4, 6);
      ctx.fillRect(l / 2 - 4, w / 2 - 9, 4, 6);

      // Tail lights (Back is -X direction)
      ctx.fillStyle = '#ff3838';
      ctx.fillRect(-l / 2, -w / 2 + 3, 3, 6);
      ctx.fillRect(-l / 2, w / 2 - 9, 3, 6);

      // Model label above car
      ctx.save();
      ctx.rotate(-veh.angle); // Keep text horizontal
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(veh.modelName, 0, -w / 2 - 8);
      ctx.restore();
    },

    renderDragon: function (ctx, veh) {
      const l = veh.length || 64;
      const w = veh.width || 38;
      const wingFlap = Math.sin(veh.wingPhase || 0);

      // Shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.ellipse(3, 4, l * 0.4, w * 0.35, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dragon Wings (Vector canvas wings flapping)
      ctx.fillStyle = veh.wingColor || '#c0392b';
      ctx.strokeStyle = '#2c3e50';
      ctx.lineWidth = 1.5;

      const wingSpan = 32 + wingFlap * 10;

      // Left Wing
      ctx.beginPath();
      ctx.moveTo(-5, -12);
      ctx.quadraticCurveTo(-15, -wingSpan, 10, -wingSpan - 8);
      ctx.quadraticCurveTo(5, -18, 12, -10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Right Wing
      ctx.beginPath();
      ctx.moveTo(-5, 12);
      ctx.quadraticCurveTo(-15, wingSpan, 10, wingSpan + 8);
      ctx.quadraticCurveTo(5, 18, 12, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Dragon Scaled Body
      ctx.fillStyle = veh.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, l * 0.35, w * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();

      // Dragon Tail with spiked fin
      ctx.beginPath();
      ctx.moveTo(-l * 0.35, 0);
      ctx.lineTo(-l * 0.65, -4);
      ctx.lineTo(-l * 0.8, 0);
      ctx.lineTo(-l * 0.65, 4);
      ctx.closePath();
      ctx.fillStyle = veh.wingColor;
      ctx.fill();

      // Dragon Head (Pointing +X)
      ctx.fillStyle = veh.color;
      ctx.beginPath();
      ctx.moveTo(l * 0.3, -8);
      ctx.lineTo(l * 0.58, -4);
      ctx.lineTo(l * 0.65, 0);
      ctx.lineTo(l * 0.58, 4);
      ctx.lineTo(l * 0.3, 8);
      ctx.closePath();
      ctx.fill();

      // Glowing Dragon Eyes
      ctx.fillStyle = veh.eyeColor || '#f1c40f';
      ctx.beginPath();
      ctx.arc(l * 0.45, -5, 2.5, 0, Math.PI * 2);
      ctx.arc(l * 0.45, 5, 2.5, 0, Math.PI * 2);
      ctx.fill();

      // Fire breath cone if active!
      if (veh.fireBreathTimer > 0) {
        ctx.save();
        const fireGrad = ctx.createRadialGradient(l * 0.65, 0, 2, l * 0.95, 0, 28);
        fireGrad.addColorStop(0, '#ffffff');
        fireGrad.addColorStop(0.2, '#f1c40f');
        fireGrad.addColorStop(0.6, '#e67e22');
        fireGrad.addColorStop(1, 'rgba(231, 76, 60, 0)');

        ctx.fillStyle = fireGrad;
        ctx.beginPath();
        ctx.moveTo(l * 0.65, 0);
        ctx.lineTo(l * 1.3, -18);
        ctx.lineTo(l * 1.45, 0);
        ctx.lineTo(l * 1.3, 18);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // Dragon Title Badge
      ctx.save();
      ctx.rotate(-veh.angle);
      ctx.fillStyle = '#f1c40f';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText("🔥 " + veh.modelName + " 🔥", 0, -w / 2 - 14);
      ctx.fillText("[1-in-10 Dragon Mount]", 0, -w / 2 - 4);
      ctx.restore();
    }
  };

  // Expose modules to global window
  window.GTA7_Map = GTA7_Map;
  window.GTA7_Traffic = GTA7_Traffic;

})();
