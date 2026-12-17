# GTA 7: Warsaw - Ursynów Pierogi Quest — System Architecture & Design

## 1. Branch & Single-Container Architecture
- **Branch:** `feat-7cgra`
- **Deployment:** Single container listening on port `8080` (Cloud Run, Dockerfile with `nginx:alpine`).
- **Subpath Safety:** Game accessed behind `/demo/` load balancer. All asset references in `index.html` are strictly relative (`styles.css`, `js/...`). No leading slashes `/`!

## 2. Modular File Tree
```
├── Dockerfile                  # nginx:alpine serving /usr/share/nginx/html on port 8080
├── nginx.conf                  # Nginx configuration listening on 8080
├── index.html                  # Main markup, canvas container, HUD overlays, audio synthesis init
├── styles.css                  # Retro GTA 7 Warsaw arcade HUD, minimap, dialog styling
└── js/
    ├── sound.js                # Web Audio API sound effects (engine, spacebar mount, dragon roar, pierogi munch)
    ├── map_traffic.js          # Ursynów grid, SP 340 landmark, Pierogarnia, luxury vehicles & 10% dragon traffic
    ├── player_quest.js         # Player controls, spacebar enter/exit, driving physics, pierogi quest & economy
    └── main.js                 # Game loop, camera follow, input orchestrator, HUD update loop
```

## 3. Script Loading Order in `index.html`
```html
<script src="js/sound.js"></script>
<script src="js/map_traffic.js"></script>
<script src="js/player_quest.js"></script>
<script src="js/main.js"></script>
```

## 4. DOM IDs & UI Elements Contract
- `#game-container`: Root responsive container (relative, 100vw, 100vh, overflow hidden).
- `#game-canvas`: Primary `<canvas>` element (rendered in 2D top-down perspective).
- `#minimap-canvas`: Small corner radar showing player, SP 340, Pierogarnia, and dragons.
- `#hud-wanted`: GTA-style star / wanted meter.
- `#hud-cash`: Player money counter (starting at 100 PLN).
- `#hud-pierogi`: Collected/eaten pierogi counter & target goal (e.g. `Pierogi: 0 / 10`).
- `#hud-vehicle`: Name and speed of vehicle (e.g. `Pieszo (On Foot)` or `Smok Ursynowski (Dragon)`).
- `#hud-mission`: Current mission banner / instructions (`Kup pierogi na Ursynowie!`).
- `#dialog-modal`: Overlay modal for Pierogarnia menu & quest completion celebration.
- `#btn-sound`: Audio toggle button (enables procedural Web Audio effects).

## 5. JS Interfaces & Data Contracts

### `window.GTA7` Global State Namespace
```javascript
window.GTA7 = {
  canvas: null, ctx: null,
  camera: { x: 0, y: 0 },
  player: {
    x: 400, y: 350, speed: 3.5, angle: 0,
    health: 100, cash: 100, pierogi: 0,
    vehicle: null, // null = on foot, or Vehicle object
    state: 'on_foot' // 'on_foot' | 'driving' | 'riding_dragon'
  },
  landmarks: {
    sp340: { x: 350, y: 300, w: 220, h: 140, name: "Szkoła Podstawowa nr 340" },
    pierogarnia: { x: 1800, y: 1200, w: 180, h: 120, name: "Pierogarnia Ursynowska" }
  },
  vehicles: [], // Array of Vehicle objects
  sound: null
};
```

### Vehicle Specification (`Vehicle` Object)
```javascript
{
  id: 'veh_1',
  x: 500, y: 400, vx: 0, vy: 0, angle: 0, speed: 0, maxSpeed: 7.0,
  type: 'dragon' | 'luxury_car',
  modelName: 'Smok Ursynowski' | 'Porsche 911' | 'Lamborghini Urus' | 'Mercedes G-Wagon',
  color: '#e74c3c' | '#f1c40f' | '#3498db' | '#1abc9c',
  isDragon: true | false, // Exactly 1 in 10 vehicles is a Dragon!
  driver: null // null or 'player' or 'npc'
}
```

### Shared Function Signatures
- `GTA7_Map.init(width, height)`: Generates Ursynów road grid, SP 340, Pierogarnia, trees, pavements.
- `GTA7_Map.render(ctx, camera)`: Renders background roads, buildings, SP 340 school grounds.
- `GTA7_Traffic.init(count)`: Spawns luxury cars where `Math.random() < 0.1` designates `isDragon = true`.
- `GTA7_Traffic.update(dt)`: Moves NPC cars along roads.
- `GTA7_Traffic.render(ctx, camera)`: Draws cars & animated wings/fire breath for dragons using canvas vector graphics.
- `GTA7_Player.init()`: Sets initial position near SP 340, binds Spacebar (`keydown` with key === ' ').
- `GTA7_Player.handleSpacebar()`: If near vehicle/dragon (distance < 60px), hijacks/mounts vehicle; if already inside, exits.
- `GTA7_Player.update(keys, dt)`: Updates movement, collision with buildings, Pierogarnia interaction.
- `GTA7_Sound.play(effectName)`: Synthesizes Web Audio effects (`engine`, `horn`, `dragon_roar`, `buy_pierogi`).

## 6. Task-to-File Mapping & Parallel Waves

| Task Key | Wave | Target Files | Ownership & Responsibilities |
|---|---|---|---|
| **SCRUM-241** | Wave 1 | `index.html`, `styles.css`, `Dockerfile`, `nginx.conf`, `js/sound.js` | Container config, responsive game canvas, GTA 7 arcade HUD, minimap canvas, Web Audio synth |
| **SCRUM-242** | Wave 1 | `js/map_traffic.js` | Ursynów map grid, SP 340 schoolyard, Pierogarnia landmark, luxury traffic generator & 10% dragon mechanics |
| **SCRUM-243** | Wave 2 | `js/player_quest.js`, `js/main.js` | Player movement, Spacebar vehicle hijack/mount, driving/flying physics, Pierogarnia shopping quest loop & game orchestrator |
