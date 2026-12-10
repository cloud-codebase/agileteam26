/**
 * AoE4 Strategic Matchup Trainer - Game Client Controller & Decision Engine (Sprint 3.0)
 * Features:
 *  - HTML5 Drag-and-Drop Deployment loop (dragstart, dragover, dragleave, drop) between #draggableUnitDock & #tacticalDropZone
 *  - 2-Key RTS Hotkey Combo listener (state.keyBuffer: 'qq', 'qr', 'qw', 'qe', 'qa', 'qs', etc.) with visual toast notices
 *  - Live Match Loop with formatted clock (#matchTimerText) and rolling Actions-Per-Minute tracker (#apmCounterText)
 *  - Single-Age Render Controller (Age I to IV) with #singleAgeHeader, #btnPrevAge, #btnNextAgeNav, and calibrated rosters
 *  - Integration with backend POST api/action/validate, POST api/siege/resolve, POST api/evaluate, GET api/hotkeys
 *  - Procedural Web Audio: playHammerBuild, playUnitAcknowledge, playHotkeyTrigger, playCannonShot, playWarHorn, etc.
 *  - Interactive Building Crush Engine with health bars, floating resource particles, and rubble harvesting
 *  - 3D flashcard codex memory system
 *  - Subpath safe relative fetch calls without leading slashes ('api/...')
 */

(function () {
  'use strict';

  // Application State
  const state = {
    matchId: 'match_' + Date.now(),
    playerCiv: 'english',
    opponentCiv: 'french',
    difficulty: 'normal',
    currentAge: 1,
    unlockedMaxAge: 1,
    totalScore: 0,
    scoresByAge: {},
    isMuted: false,

    // Sprint 3.0 Hotkey & Time Loop State
    keyBuffer: '',
    keyBufferTimer: null,
    matchClock: 0,          // Running match duration in seconds
    matchTimerInterval: null,
    actionHistory: [],      // Array of timestamps for rolling APM calculation: (actions / minutes)
    currentApm: 0,
    hotkeysCatalog: {},     // Fetched from GET api/hotkeys

    // Deployed tactical forces on the battlefield overlay
    deployedForces: [],

    // Tactical Selection Sets
    selectedUnits: new Set(),
    selectedBuildings: new Set(),
    selectedUpgrades: new Set(),
    selectedFocus: null,
    destroyedBuildingsCount: 0,
    rubbleLoot: { wood: 0, gold: 0, stone: 0 },
    activeBuildings: {},
    stagesData: {},
    tacticalPosture: 'assault',

    flashcards: [
      {
        question: 'How do English Longbowmen effectively counter French Royal Knights in Feudal Age?',
        answer: 'Plant defensive stakes in front of the line and support with 4-6 Spearmen on Stand Ground.',
        tip: 'Stakes stun charging cavalry for 3s; spearmen braces deal massive bonus damage while archers focus fire.'
      },
      {
        question: 'What is the optimal Holy Roman Empire opening to contest Castle Age relics?',
        answer: 'Build Aachen Chapel covering farm/gold, fast-tech to Castle Age via Regnitz Cathedral, and sprint Prelates to 3+ relics.',
        tip: 'Each relic in Regnitz Cathedral generates +200% gold (passive +160 gold/min each).'
      },
      {
        question: 'How do you stop an aggressive Mongol Tower Rush or early Horseman raid?',
        answer: 'Scout Ovoo stone mining early, wall off vulnerable resource lanes, and deploy defensive Outposts with Arrowslits.',
        tip: 'Mongols cannot produce walls; retaliate with counter-raiding against their Ger clusters.'
      },
      {
        question: 'What counter army counters a French Arbalétrier & Royal Knight deathball?',
        answer: 'Crossbowmen or Spearmen screen paired with Mangonels and Springalds for anti-siege suppression.',
        tip: 'Arbalétriers melt heavy armor but are clustered, making them vulnerable to Mangonel siege shot.'
      },
      {
        question: 'When should Abbasid Golden Age Tier 1 be triggered?',
        answer: 'Aim for 10 structures connected by House of Wisdom influence before Age II for +15% resource gather rate.',
        tip: 'Connect houses, lumber camp, mill, and mining camps immediately around the House of Wisdom.'
      },
      {
        question: 'How does Rus Golden Gate landmark maximize early tempo?',
        answer: 'Use 4 initial Trade Tickets to convert excess wood/food into gold to achieve sub-5 minute Feudal Age.',
        tip: 'Pair with Tier 2 bounty (250 gold) for accelerated Knight and Wooden Fortress production.'
      },
      {
        question: 'What is the hard counter against mass Heavy Men-at-Arms in Castle Age?',
        answer: 'Crossbowmen with Bodkin Point / fitted upgrades and Mangonels for line splash.',
        tip: 'Crossbows ignore infantry armor and deal heavy bonus damage to heavy armor targets.'
      },
      {
        question: 'How do you defeat mass Siege (Trebuchets, Mangonels, Bombards)?',
        answer: 'Produce Springalds or Culverins for dedicated anti-siege sniping, with Horsemen flanking from rear.',
        tip: 'Springalds outrange standard siege units and deal massive single-target anti-siege burst damage.'
      }
    ],
    currentFlashcardIndex: 0
  };

  // Age Descriptions & Visuals for Single-Age Focus View
  const AGE_CONFIGS = {
    1: {
      roman: 'I',
      title: 'Dark Age Exploration',
      subtitle: 'Prioritize economic gathering, sheep scout scouting, and early house/camp construction before advancing.',
      targetCap: '15-20',
      eco: { food: 10, wood: 4, gold: 2, stone: 0 },
      threat: 'Scouting phase. Watch for early harass and secure sheep & gold perimeter.',
      counterTip: 'Allocate 60%+ to Food for rapid Age II landmark construction.',
      dockCards: [
        { id: 'villager', name: 'Villager', type: 'unit', code: 'qv', cost: '🌾 50', role: 'Economy & Construction', avatar: '👨‍🌾' },
        { id: 'scout', name: 'Scout', type: 'unit', code: 'qc', cost: '🌾 90', role: 'Map Recon & Sheep', avatar: '🏇' },
        { id: 'house', name: 'House', type: 'building', code: 'qq', cost: '🪵 50', role: '+10 Population Cap', avatar: '🛖' },
        { id: 'mining_camp', name: 'Mining Camp', type: 'building', code: 'qr', cost: '🪵 50', role: 'Gold & Stone Drop-off', avatar: '🪙' },
        { id: 'mill', name: 'Mill', type: 'building', code: 'qw', cost: '🪵 50', role: 'Food & Berry Drop-off', avatar: '🌾' },
        { id: 'lumber_camp', name: 'Lumber Camp', type: 'building', code: 'qe', cost: '🪵 50', role: 'Wood Lumber Drop-off', avatar: '🪵' }
      ],
      defaultUnits: [
        { id: 'scout', name: 'Scout Recon', desc: 'Gathers sheep and locates opponent gold veins.', tag: 'Reconnaissance', crest: '🏇', defaultSelected: true },
        { id: 'villager', name: 'Dark Age Villagers', desc: 'Working foundation for town center expansion.', tag: 'Economy', crest: '👨‍🌾', defaultSelected: true }
      ],
      defaultBuildings: [
        { id: 'mill', name: 'Mill & Farms', desc: 'Efficient sheep and berry food drop-off.', tag: 'Eco Anchor', crest: '🌾', defaultSelected: true },
        { id: 'mining_camp', name: 'Mining Camp', desc: 'Secure the 200 gold required for Age II.', tag: 'Age-Up Tech', crest: '🪙', defaultSelected: true },
        { id: 'outpost', name: 'Defensive Outpost', desc: 'Vision and emergency bunker against scouts.', tag: 'Defense', crest: '🗼', defaultSelected: false }
      ],
      defaultUpgrades: [
        { id: 'wheelbarrow', name: 'Wheelbarrow', desc: '+5 villager carry capacity and +15% movement speed.', crest: '🛒', defaultSelected: true },
        { id: 'survival_techniques', name: 'Survival Techniques', desc: '+15% faster gathering from hunted animals.', crest: '🥩', defaultSelected: false }
      ],
      defaultFocus: [
        { id: 'gold_vein', type: 'economy', title: 'Secure 200 Gold for Age-Up', desc: 'Mine gold required for the Age II landmark.', crest: '🪙' },
        { id: 'sheep_scouting', type: 'recon', title: 'Herd 8+ Sheep to Town Center', desc: 'Maximize food safety under Town Center umbrella.', crest: '🐑' },
        { id: 'wood_reserve', type: 'infrastructure', title: 'Lumber Stockpile for Landmark', desc: 'Gather 400 wood for production and houses.', crest: '🪵' }
      ]
    },
    2: {
      roman: 'II',
      title: 'Feudal Age Expansion',
      subtitle: 'Establish military production, build your frontline counter battalions, and harass rival resource nodes.',
      targetCap: '30-40',
      eco: { food: 16, wood: 12, gold: 6, stone: 0 },
      threat: 'Rival military production online. Expect cavalry or archer harass.',
      counterTip: 'Establish a frontline counter unit (Spearman vs Knight, Horseman vs Archer).',
      dockCards: [
        { id: 'spearman', name: 'Spearman', type: 'unit', code: 'q1', cost: '🌾 60 🪵 20', role: 'Anti-Cavalry Screen', avatar: '🗡️' },
        { id: 'archer', name: 'Archer', type: 'unit', code: 'q2', cost: '🌾 30 🪵 50', role: 'Anti-Light Infantry', avatar: '🏹' },
        { id: 'horseman', name: 'Horseman', type: 'unit', code: 'q3', cost: '🌾 100 🪵 20', role: 'Fast Flanker / Anti-Archer', avatar: '🐎' },
        { id: 'barracks', name: 'Barracks', type: 'building', code: 'qa', cost: '🪵 150', role: 'Infantry Production', avatar: '⛺' },
        { id: 'archery_range', name: 'Archery Range', type: 'building', code: 'qs', cost: '🪵 150', role: 'Ranged Missile Hub', avatar: '🏹' },
        { id: 'stable', name: 'Stable', type: 'building', code: 'qd', cost: '🪵 150', role: 'Cavalry Stables', avatar: '🏇' },
        { id: 'battering_ram', name: 'Battering Ram', type: 'unit', code: 'q4', cost: '🪵 250', role: 'Structure Demolisher', avatar: '🪵' }
      ],
      defaultUnits: [
        { id: 'spearman', name: 'Hardened Spearmen', desc: 'Brace ability stuns cavalry charges. Hard counter to Knights.', tag: 'Counters: Cavalry', crest: '🗡️', defaultSelected: true },
        { id: 'longbowman', name: 'Longbowmen / Archers', desc: 'Long-range missile volleys with defensive stakes.', tag: 'Counters: Light Infantry', crest: '🏹', defaultSelected: true },
        { id: 'horseman', name: 'Early Horsemen', desc: 'Fast raiders specialized in hunting archers and villagers.', tag: 'Counters: Archers', crest: '🐎', defaultSelected: false }
      ],
      defaultBuildings: [
        { id: 'council_hall', name: 'Council Hall / Landmark', desc: 'Primary military landmark for rapid unit recruitment.', tag: 'Landmark', crest: '🏛️', defaultSelected: true },
        { id: 'barracks', name: 'Infantry Barracks', desc: 'Spearman and frontline infantry production.', tag: 'Military', crest: '🛡️', defaultSelected: true },
        { id: 'blacksmith', name: 'War Blacksmith', desc: 'Enables melee & ranged attack/armor technologies.', tag: 'Upgrades', crest: '⚒️', defaultSelected: false }
      ],
      defaultUpgrades: [
        { id: 'bloomery', name: 'Bloomery (+1 Melee Atk)', desc: 'Increases all melee unit damage for combat trades.', crest: '⚔️', defaultSelected: true },
        { id: 'arrowslit_upgrade', name: 'Arrowslits Emplacement', desc: 'Upgrades Outposts with high-damage arrow fire.', crest: '🏹', defaultSelected: false },
        { id: 'fitted_leather', name: 'Fitted Leatherwork (+1 Ranged Arm)', desc: 'Reduces damage received from archers and towers.', crest: '🛡️', defaultSelected: true }
      ],
      defaultFocus: [
        { id: 'gold_vein', type: 'economy', title: 'Raid Enemy Gold Mine', desc: 'Deny enemy gold to delay their Castle Age and cavalry.', crest: '🎯' },
        { id: 'school_of_cavalry', type: 'production', title: 'Contain Enemy Stables', desc: 'Pin rival cavalry inside their base with spearmen screen.', crest: '🔥' },
        { id: 'secure_relics_sacred', type: 'defensive', title: 'Perimeter Fortification', desc: 'Erect forward towers to protect woodlines and berries.', crest: '🏰' }
      ]
    },
    3: {
      roman: 'III',
      title: 'Castle Age Bastion',
      subtitle: 'Deploy heavy armored knights, armor-piercing crossbows, springald anti-siege, and contest sacred relics.',
      targetCap: '60-80',
      eco: { food: 30, wood: 22, gold: 18, stone: 8 },
      threat: 'Armored Knights, Crossbows, and Mangonels taking the field. Relic contest heated.',
      counterTip: 'Deploy Crossbows vs heavy armor and Springalds to destroy enemy Mangonels.',
      dockCards: [
        { id: 'man_at_arms', name: 'Men-at-Arms', type: 'unit', code: 'q1', cost: '🌾 100 🪙 20', role: 'Armored Frontline', avatar: '⚔️' },
        { id: 'crossbowman', name: 'Crossbowman', type: 'unit', code: 'q2', cost: '🌾 80 🪙 40', role: 'Anti-Heavy Armor', avatar: '🎯' },
        { id: 'knight', name: 'Knight / Lancer', type: 'unit', code: 'q3', cost: '🌾 140 🪙 100', role: 'Heavy Shock Cavalry', avatar: '🐎' },
        { id: 'springald', name: 'Springald', type: 'unit', code: 'q4', cost: '🪵 250 🪙 250', role: 'Anti-Siege Sniper', avatar: '🎯' },
        { id: 'trebuchet', name: 'Trebuchet', type: 'unit', code: 'q5', cost: '🪵 400 🪙 150', role: 'Castle Breaker', avatar: '🏰' },
        { id: 'keep', name: 'Stone Keep', type: 'building', code: 'qk', cost: '🪨 800', role: 'Fortified Bastion', avatar: '🏰' }
      ],
      defaultUnits: [
        { id: 'crossbowman', name: 'Veteran Crossbowmen', desc: 'Armor-piercing bolts shred heavy Men-at-Arms & Knights.', tag: 'Counters: Heavy Armor', crest: '🎯', defaultSelected: true },
        { id: 'man_at_arms', name: 'Veteran Men-at-Arms', desc: 'Resilient frontline infantry absorbing missile fire.', tag: 'Armored Frontline', crest: '🛡️', defaultSelected: true },
        { id: 'springald', name: 'Anti-Siege Springald', desc: 'Long-range precision weapon snipes enemy Mangonels.', tag: 'Counters: Siege', crest: '⚙️', defaultSelected: true },
        { id: 'mangonel', name: 'Field Mangonel', desc: 'Devastating splash damage obliterates grouped archers.', tag: 'Counters: Clustered Units', crest: '☄️', defaultSelected: false }
      ],
      defaultBuildings: [
        { id: 'white_tower', name: 'Castle Age Landmark / Keep', desc: 'Massive fortification that doubles as a production hub.', tag: 'Fortress', crest: '🏰', defaultSelected: true },
        { id: 'siege_workshop', name: 'Siege Workshop', desc: 'Produces Springalds, Mangonels, and Trebuchets.', tag: 'Siege Hub', crest: '🪵', defaultSelected: true },
        { id: 'monastery', name: 'Monastery / Religious Hub', desc: 'Trains Monks/Prelates to capture relics and sacred sites.', tag: 'Relics', crest: '⛪', defaultSelected: true }
      ],
      defaultUpgrades: [
        { id: 'veteran_infantry', name: 'Veteran Unit Upgrades', desc: '+20% HP and attack to all infantry units.', crest: '👑', defaultSelected: true },
        { id: 'siege_engineering', name: 'Siege Engineering', desc: 'Allows infantry to construct Rams and Towers in field.', crest: '🔨', defaultSelected: true },
        { id: 'piety', name: 'Piety (+40 HP to Monks)', desc: 'Empowers religious units during relic runs.', crest: '✨', defaultSelected: false }
      ],
      defaultFocus: [
        { id: 'secure_relics_sacred', type: 'relic_capture', title: 'Capture 3+ Sacred Relics', desc: 'Guarantee permanent passive gold income for the endgame.', crest: '🛐' },
        { id: 'siege_landmark', type: 'landmark_snipe', title: 'Trebuchet Assault on Landmark', desc: 'Target key production landmarks outside defensive range.', crest: '🔥' },
        { id: 'secure_farms', type: 'eco_raid', title: 'Raid Farm Enclosures', desc: 'Deprive opponent of high-tier cavalry food supply.', crest: '🌾' }
      ]
    },
    4: {
      roman: 'IV',
      title: 'Imperial Age Gunpowder Supremacy',
      subtitle: 'Unleash heavy bombards, culverins, chemistry gunpowder volleys, and construct supreme wonders.',
      targetCap: '100-120',
      eco: { food: 46, wood: 32, gold: 28, stone: 14 },
      threat: 'Full gunpowder weaponry, Bombards, Culverins, and colossal Elite armies.',
      counterTip: 'Deploy Culverin anti-siege and utilize University Chemistry for maximum DPS.',
      dockCards: [
        { id: 'bombard', name: 'Great Bombard', type: 'unit', code: 'q0', cost: '🪵 300 🪙 600', role: 'Heavy Gunpowder Artillery', avatar: '💣' },
        { id: 'culverin', name: 'Culverin', type: 'unit', code: 'qc', cost: '🪵 400 🪙 600', role: 'Supreme Anti-Siege', avatar: '💥' },
        { id: 'elite_royal_knight', name: 'Elite Knights', type: 'unit', code: 'q3', cost: '🌾 140 🪙 100', role: 'Apex Heavy Cavalry', avatar: '🏇' },
        { id: 'university', name: 'University', type: 'building', code: 'qu', cost: '🪵 450', role: 'Chemistry & Siege Tech', avatar: '🏛️' },
        { id: 'wonder', name: 'Wonder of the World', type: 'building', code: 'qw_wonder', cost: '6000 All Res', role: 'Countdown Victory', avatar: '🌟' }
      ],
      defaultUnits: [
        { id: 'bombard', name: 'Heavy Bombard Cannons', desc: 'Unleashes devastating gunpowder blasts against keeps & gates.', tag: 'Keep Destroyer', crest: '💣', defaultSelected: true },
        { id: 'culverin', name: 'Culverin Precision Cannon', desc: 'Unrivaled anti-siege sniper obliterates rival Bombards.', tag: 'Counters: Bombards', crest: '💥', defaultSelected: true },
        { id: 'elite_longbowman', name: 'Elite Longbowmen / Streltsy', desc: 'Master gunpowder/longbow troops with maximum volley speed.', tag: 'Supreme DPS', crest: '🏹', defaultSelected: true },
        { id: 'elite_royal_knight', name: 'Elite Armored Knights', desc: 'Apex heavy shock cavalry to trample rival backlines.', tag: 'Shock Charge', crest: '🏇', defaultSelected: false }
      ],
      defaultBuildings: [
        { id: 'wynguard_palace', name: 'Wynguard Palace / Imperial Landmark', desc: 'Enables discounted veteran combined-arms strike armies.', tag: 'Imperial Hub', crest: '👑', defaultSelected: true },
        { id: 'university', name: 'Imperial University', desc: 'Researches Chemistry, Biology, and Siege Works.', tag: 'Apex Tech', crest: '📜', defaultSelected: true },
        { id: 'keep', name: 'Grand Stone Keep (Cannon Emplacements)', desc: 'High-damage defensive anchor covering sacred sites.', tag: 'Bastion', crest: '🏰', defaultSelected: true }
      ],
      defaultUpgrades: [
        { id: 'chemistry', name: 'Chemistry (+20% Gunpowder Dmg)', desc: 'Dramatically improves gunpowder and incendiary projectile damage.', crest: '🧪', defaultSelected: true },
        { id: 'biology', name: 'Biology (+20% Cavalry HP)', desc: 'Hardens all mounted units for sustained endgame charges.', crest: '🐎', defaultSelected: true },
        { id: 'siege_works', name: 'Siege Works (+20% Siege HP)', desc: 'Bolsters durability of heavy bombards and culverins.', crest: '🛡️', defaultSelected: true }
      ],
      defaultFocus: [
        { id: 'wonder_or_sacred', type: 'landmark_snipe', title: 'Grand Bombard Breach', desc: 'Level opponent keeps and Town Center in a unified push.', crest: '💣' },
        { id: 'relic_choke', type: 'relic_capture', title: 'Hold Sacred Site Victory Countdown', desc: 'Defend all 3 sacred sites for decisive 10-minute triumph.', crest: '⭐' },
        { id: 'eco_annihilation', type: 'eco_raid', title: 'Full Map Eco Encirclement', desc: 'Sever trade caravans and farm transitions entirely.', crest: '⚔️' }
      ]
    }
  };

  // Building presets for staged destruction arena
  const STAGE_BUILDING_PRESETS = {
    1: [
      { id: 'target_outpost', name: 'Forward Outpost', maxHp: 750, armor: 0, woodDrop: 75, goldDrop: 50, stoneDrop: 25, badge: 'OUTPOST', svgClass: 'building-outpost', actionText: 'Torch Outpost', actionIcon: '🔥', baseKey: 'outpost' },
      { id: 'target_palisade_gate', name: 'Perimeter Gate', maxHp: 1250, armor: 2, woodDrop: 100, goldDrop: 40, stoneDrop: 20, badge: 'PALISADE', svgClass: 'building-outpost', actionText: 'Breach Gate', actionIcon: '🪵', baseKey: 'palisade_gate' }
    ],
    2: [
      { id: 'target_outpost', name: 'Forward Outpost', maxHp: 750, armor: 2, woodDrop: 75, goldDrop: 50, stoneDrop: 25, badge: 'OUTPOST', svgClass: 'building-outpost', actionText: 'Crush Outpost', actionIcon: '💥', baseKey: 'outpost' },
      { id: 'target_mining_hub', name: 'Gold Mining Vein', maxHp: 1200, armor: 5, woodDrop: 100, goldDrop: 150, stoneDrop: 50, badge: 'MINING HUB', svgClass: 'building-mining-hub', actionText: 'Raid Mine', actionIcon: '🪙', baseKey: 'mining_hub' },
      { id: 'target_barracks', name: 'Infantry Barracks', maxHp: 1800, armor: 15, woodDrop: 150, goldDrop: 100, stoneDrop: 50, badge: 'BARRACKS', svgClass: 'building-stables', actionText: 'Ram Barracks', actionIcon: '🔥', baseKey: 'barracks' },
      { id: 'target_landmark', name: 'Imperial Landmark Keep', maxHp: 3500, armor: 30, woodDrop: 250, goldDrop: 250, stoneDrop: 200, badge: 'RIVAL LANDMARK', svgClass: 'building-keep', actionText: 'Assault Landmark', actionIcon: '👑', baseKey: 'stone_keep' }
    ],
    3: [
      { id: 'target_barracks', name: 'Armory Barracks', maxHp: 2000, armor: 20, woodDrop: 180, goldDrop: 120, stoneDrop: 60, badge: 'BARRACKS', svgClass: 'building-stables', actionText: 'Ram Armory', actionIcon: '🔥', baseKey: 'barracks' },
      { id: 'target_keep', name: 'Citadel Stone Keep', maxHp: 5000, armor: 45, woodDrop: 220, goldDrop: 220, stoneDrop: 250, badge: 'STONE KEEP', svgClass: 'building-keep', actionText: 'Trebuchet Keep', actionIcon: '💣', baseKey: 'stone_keep' },
      { id: 'target_landmark', name: 'Imperial Bastion TC', maxHp: 4200, armor: 35, woodDrop: 250, goldDrop: 200, stoneDrop: 180, badge: 'RIVAL LANDMARK', svgClass: 'building-keep', actionText: 'Breach Bastion', actionIcon: '⚙️', baseKey: 'town_center' }
    ],
    4: [
      { id: 'target_keep', name: 'Spasskaya Bastion Keep', maxHp: 6500, armor: 55, woodDrop: 300, goldDrop: 300, stoneDrop: 300, badge: 'BASTION KEEP', svgClass: 'building-keep', actionText: 'Bombard Keep', actionIcon: '💣', baseKey: 'stone_keep' },
      { id: 'target_landmark', name: 'Wonder of the World', maxHp: 8000, armor: 65, woodDrop: 500, goldDrop: 500, stoneDrop: 400, badge: 'SOVEREIGN WONDER', svgClass: 'building-keep', actionText: 'Annihilate Wonder', actionIcon: '💥', baseKey: 'wonder' }
    ]
  };

  // SVG Markup Templates
  function getBuildingSvgMarkup(svgClass) {
    if (svgClass.includes('mining-hub')) {
      return `
        <svg viewBox="0 0 120 120" class="building-vector building-svg" aria-label="Enemy Mining Hub" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="mineRoofGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#5a4d3f"/>
              <stop offset="100%" stop-color="#342c23"/>
            </linearGradient>
          </defs>
          <path d="M10 110 Q60 75 110 110 Z" fill="#6d5e4b" stroke="#33291d" stroke-width="2"/>
          <polygon points="25,95 25,60 95,60 95,95" fill="#8b6c49" stroke="#3f2e1a" stroke-width="2"/>
          <polygon points="18,62 60,35 102,62" fill="url(#mineRoofGrad)" stroke="#221b14" stroke-width="2"/>
          <path d="M45 95 L45 75 A15 15 0 0 1 75 75 L75 95 Z" fill="#110d0a" stroke="#221b14" stroke-width="2"/>
          <rect x="52" y="86" width="16" height="10" rx="2" fill="#dfad36" stroke="#684f14" stroke-width="1.5"/>
          <circle cx="55" cy="98" r="3" fill="#2b1f18"/>
          <circle cx="65" cy="98" r="3" fill="#2b1f18"/>
        </svg>
      `;
    }

    if (svgClass.includes('stables') || svgClass.includes('barracks')) {
      return `
        <svg viewBox="0 0 120 120" class="building-vector building-svg building-stables" aria-label="Enemy Barracks" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="barracksStone" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#b0b7bd"/>
              <stop offset="100%" stop-color="#646d74"/>
            </linearGradient>
          </defs>
          <rect x="30" y="55" width="60" height="50" rx="3" fill="url(#barracksStone)" stroke="#2f3438" stroke-width="2"/>
          <rect x="18" y="40" width="20" height="65" fill="#7d878e" stroke="#252a2e" stroke-width="2"/>
          <polygon points="15,40 28,20 41,40" fill="#7e1416" stroke="#3d0a0b" stroke-width="1.5"/>
          <rect x="82" y="40" width="20" height="65" fill="#7d878e" stroke="#252a2e" stroke-width="2"/>
          <polygon points="79,40 92,20 105,40" fill="#7e1416" stroke="#3d0a0b" stroke-width="1.5"/>
          <rect x="48" y="75" width="24" height="30" rx="3" fill="#4d3622" stroke="#25180d" stroke-width="2"/>
          <line x1="60" y1="75" x2="60" y2="105" stroke="#1d130a" stroke-width="1.5"/>
          <circle cx="60" cy="62" r="7" fill="#dfad36" stroke="#6b5113" stroke-width="1"/>
        </svg>
      `;
    }

    if (svgClass.includes('keep') || svgClass.includes('wonder')) {
      return `
        <svg viewBox="0 0 120 120" class="building-vector building-svg building-keep" aria-label="Enemy Landmark Keep" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="keepWalls" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#c9ced4"/>
              <stop offset="50%" stop-color="#8a949d"/>
              <stop offset="100%" stop-color="#555c63"/>
            </linearGradient>
          </defs>
          <rect x="20" y="65" width="80" height="45" rx="3" fill="url(#keepWalls)" stroke="#23272a" stroke-width="2"/>
          <polygon points="35,65 38,28 82,28 85,65" fill="#75808a" stroke="#252a2e" stroke-width="2"/>
          <polygon points="35,28 60,6 85,28" fill="#1d4b73" stroke="#0e2337" stroke-width="2"/>
          <rect x="14" y="50" width="16" height="58" fill="#5c666f" stroke="#1d2124" stroke-width="1.5"/>
          <polygon points="12,50 22,34 32,50" fill="#1d4b73" stroke="#0e2337" stroke-width="1.5"/>
          <rect x="90" y="50" width="16" height="58" fill="#5c666f" stroke="#1d2124" stroke-width="1.5"/>
          <polygon points="88,50 98,34 108,50" fill="#1d4b73" stroke="#0e2337" stroke-width="1.5"/>
          <path d="M48 110 L48 85 A12 12 0 0 1 72 85 L72 110 Z" fill="#2b1f18" stroke="#17110d" stroke-width="2"/>
          <polygon points="60,38 65,48 55,48" fill="#dfad36"/>
        </svg>
      `;
    }

    return `
      <svg viewBox="0 0 120 120" class="building-vector building-svg building-outpost" aria-label="Enemy Outpost" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="woodTowerGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#b68858"/>
            <stop offset="50%" stop-color="#805933"/>
            <stop offset="100%" stop-color="#4a311c"/>
          </linearGradient>
          <linearGradient id="stoneBaseGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="#9ea4aa"/>
            <stop offset="100%" stop-color="#555d64"/>
          </linearGradient>
        </defs>
        <rect x="25" y="80" width="70" height="30" rx="3" fill="url(#stoneBaseGrad)" stroke="#2b1f18" stroke-width="2"/>
        <polygon points="35,80 40,30 80,30 85,80" fill="url(#woodTowerGrad)" stroke="#382516" stroke-width="2"/>
        <rect x="30" y="24" width="60" height="8" rx="2" fill="#523924" stroke="#2a1b0e" stroke-width="1.5"/>
        <rect x="34" y="16" width="10" height="10" fill="#6d4c30" stroke="#2a1b0e"/>
        <rect x="55" y="16" width="10" height="10" fill="#6d4c30" stroke="#2a1b0e"/>
        <rect x="76" y="16" width="10" height="10" fill="#6d4c30" stroke="#2a1b0e"/>
        <polygon points="60,2 25,20 95,20" fill="#992328" stroke="#4a0e11" stroke-width="2"/>
        <rect x="56" y="44" width="8" height="18" rx="2" fill="#150f0c"/>
        <line x1="60" y1="2" x2="60" y2="-8" stroke="#dfad36" stroke-width="2"/>
        <polygon points="60,-8 75,-4 60,0" fill="#dfad36"/>
      </svg>
    `;
  }

  // DOM Elements Cache
  const DOM = {};

  function initDOM() {
    DOM.playerCivSelect = document.getElementById('playerCivSelect');
    DOM.difficultySelect = document.getElementById('difficultySelect');
    DOM.btnStartMatch = document.getElementById('btnStartMatch');
    DOM.btnRandomOpponent = document.getElementById('btnRandomOpponent');

    DOM.totalScoreBadge = document.getElementById('totalScoreBadge');
    DOM.soundToggleBtn = document.getElementById('soundToggleBtn');

    // Real-Time Clock & APM Tracker (#gameClockBadge)
    DOM.gameClockBadge = document.getElementById('gameClockBadge');
    DOM.matchTimerText = document.getElementById('matchTimerText');
    DOM.apmCounterText = document.getElementById('apmCounterText');

    DOM.matchBanner = document.getElementById('matchBanner');
    DOM.playerCivBadge = document.getElementById('playerCivBadge');
    DOM.opponentCivBadge = document.getElementById('opponentCivBadge');
    DOM.currentAgeDisplay = document.getElementById('currentAgeDisplay');

    // Sprint 3.0: Single-Age Focus Header (#singleAgeHeader)
    DOM.singleAgeHeader = document.getElementById('singleAgeHeader');
    DOM.btnPrevAge = document.getElementById('btnPrevAge');
    DOM.btnNextAgeNav = document.getElementById('btnNextAgeNav');
    DOM.activeAgeRoman = document.getElementById('activeAgeRoman');
    DOM.activeAgeTitle = document.getElementById('activeAgeTitle');
    DOM.activeAgeSubtitle = document.getElementById('activeAgeSubtitle');
    DOM.activeAgePill = document.getElementById('activeAgePill');

    // Draggable Unit Dock (#draggableUnitDock)
    DOM.draggableUnitDock = document.getElementById('draggableUnitDock');
    DOM.dockFilterLabel = document.getElementById('dockFilterLabel');

    // Tactical Drop Zone (#tacticalDropZone) & Deployed Forces Overlay
    DOM.tacticalDropZone = document.getElementById('tacticalDropZone');
    DOM.deployedForcesOverlay = document.getElementById('deployedForcesOverlay');

    // Transient Hotkey Combo Toast (#hotkeyComboNotice)
    DOM.hotkeyComboNotice = document.getElementById('hotkeyComboNotice');
    DOM.toastKey1 = document.getElementById('toastKey1');
    DOM.toastKey2 = document.getElementById('toastKey2');
    DOM.toastMessage = document.getElementById('toastMessage');

    // RTS Hotkey Reference HUD Overlay (#hotkeyHudOverlay)
    DOM.hotkeyHudOverlay = document.getElementById('hotkeyHudOverlay');
    DOM.hotkeyGrid = document.getElementById('hotkeyGrid');

    // Age Navigation Timeline
    DOM.ageNavTimeline = document.getElementById('ageNavTimeline');

    // Battlefield & Siege Rush Arena
    DOM.siegeArena = document.getElementById('siegeArena');
    DOM.siegeReadinessStatus = document.getElementById('siegeReadinessStatus');
    DOM.resourceFlowContainer = document.getElementById('resourceFlowContainer');
    DOM.armySquadViewport = document.getElementById('armySquadViewport');
    DOM.armySquadContainer = document.getElementById('armySquadContainer');
    DOM.squadRanksContainer = document.getElementById('squadRanksContainer');
    DOM.squadStrengthBadge = document.getElementById('squadStrengthBadge');

    DOM.enemyDefensiveGrid = document.getElementById('enemyDefensiveGrid');
    DOM.buildingCrushGallery = document.getElementById('buildingCrushGallery');

    DOM.siegeActionHUD = document.getElementById('siegeActionHUD');
    DOM.btnAssaultBuilding = document.getElementById('btnAssaultBuilding');
    DOM.btnRallySquad = document.getElementById('btnRallySquad');
    DOM.btnRepairDefenses = document.getElementById('btnRepairDefenses');
    DOM.hudSiegePower = document.getElementById('hudSiegePower');
    DOM.hudStructuresRazed = document.getElementById('hudStructuresRazed');
    DOM.hudPlunderedLoot = document.getElementById('hudPlunderedLoot');
    DOM.siegeDamageLog = document.getElementById('siegeDamageLog');
    DOM.logEntryCount = document.getElementById('logEntryCount');

    // Posture Chips
    DOM.postureAssault = document.getElementById('postureAssault');
    DOM.postureStandGround = document.getElementById('postureStandGround');
    DOM.postureRaid = document.getElementById('postureRaid');

    // Villager Eco Manager
    DOM.villagerEcoManager = document.getElementById('villagerEcoManager');
    DOM.totalVillsCounter = document.getElementById('totalVillsCounter');
    DOM.targetEcoCap = document.getElementById('targetEcoCap');
    DOM.villsFood = document.getElementById('villsFood');
    DOM.villsWood = document.getElementById('villsWood');
    DOM.villsGold = document.getElementById('villsGold');
    DOM.villsStone = document.getElementById('villsStone');
    DOM.ratioFood = document.getElementById('ratioFood');
    DOM.ratioWood = document.getElementById('ratioWood');
    DOM.ratioGold = document.getElementById('ratioGold');
    DOM.ratioStone = document.getElementById('ratioStone');

    // Scout Intel
    DOM.intelThreatText = document.getElementById('intelThreatText');
    DOM.intelCounterAdvice = document.getElementById('intelCounterAdvice');

    // Decision Boards
    DOM.decisionContainer = document.getElementById('decisionContainer');
    DOM.unitSelectionBoard = document.getElementById('unitSelectionBoard');
    DOM.buildingSelectionBoard = document.getElementById('buildingSelectionBoard');
    DOM.upgradeSelectionBoard = document.getElementById('upgradeSelectionBoard');
    DOM.destroyFocusBoard = document.getElementById('destroyFocusBoard');
    DOM.btnLockInAgeChoices = document.getElementById('btnLockInAgeChoices');

    // Evaluation Modal
    DOM.modalOverlay = document.getElementById('modalOverlay');
    DOM.evaluationModal = document.getElementById('evaluationModal');
    DOM.evalScoreText = document.getElementById('evalScoreText');
    DOM.evalHeadline = document.getElementById('evalHeadline');
    DOM.evalSubhead = document.getElementById('evalSubhead');
    DOM.evalOptimalBreakdown = document.getElementById('evalOptimalBreakdown');
    DOM.evalFeedbackList = document.getElementById('evalFeedbackList');
    DOM.btnOpenFlashcards = document.getElementById('btnOpenFlashcards');
    DOM.btnNextAge = document.getElementById('btnNextAge');

    // Flashcard Modal
    DOM.flashcardModal = document.getElementById('flashcardModal');
    DOM.flashcardContainer = document.getElementById('flashcardContainer');
    DOM.activeFlashcard = document.getElementById('activeFlashcard');
    DOM.flashcardQuestion = document.getElementById('flashcardQuestion');
    DOM.flashcardAnswer = document.getElementById('flashcardAnswer');
    DOM.flashcardCounter = document.getElementById('flashcardCounter');
    DOM.btnNextFlashcard = document.getElementById('btnNextFlashcard');
    DOM.btnCloseFlashcards = document.getElementById('btnCloseFlashcards');
  }

  // Safe Relative Fetch Helper (Never use leading slash for subpath safety)
  async function apiFetch(endpoint, options = {}) {
    const cleanPath = endpoint.startsWith('/') ? endpoint.slice(1) : endpoint;
    const response = await fetch(cleanPath, {
      ...options,
      headers: {
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });

    if (!response.ok) {
      const errBody = await response.text();
      throw new Error(`API Error ${response.status}: ${errBody || response.statusText}`);
    }

    return await response.json();
  }

  // Audio Safe Helper
  function safePlaySound(methodName, ...args) {
    if (window.AoEAudio && typeof window.AoEAudio[methodName] === 'function') {
      try {
        window.AoEAudio[methodName](...args);
      } catch (e) {
        console.warn('Audio call error:', e);
      }
    }
  }

  // -------------------------------------------------------------
  // Dynamic Time-Based Match Loop & Actions-Per-Minute Tracker
  // -------------------------------------------------------------
  function startMatchClock() {
    if (state.matchTimerInterval) {
      clearInterval(state.matchTimerInterval);
    }
    state.matchClock = 0;
    state.actionHistory = [];
    updateMatchClockDisplay();

    state.matchTimerInterval = setInterval(() => {
      state.matchClock += 1;
      updateMatchClockDisplay();
      updateRollingAPM();
    }, 1000);
  }

  function formatTime(totalSeconds) {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    const mm = mins < 10 ? '0' + mins : '' + mins;
    const ss = secs < 10 ? '0' + secs : '' + secs;
    return `${mm}:${ss}`;
  }

  function updateMatchClockDisplay() {
    if (DOM.matchTimerText) {
      DOM.matchTimerText.textContent = formatTime(state.matchClock);
    }
  }

  function recordPlayerAction() {
    const now = Date.now();
    state.actionHistory.push(now);

    // Keep actions from last 60 seconds
    const windowMs = 60 * 1000;
    state.actionHistory = state.actionHistory.filter(t => (now - t) <= windowMs);

    updateRollingAPM();
  }

  function updateRollingAPM() {
    const now = Date.now();
    const windowMs = 60 * 1000;
    state.actionHistory = state.actionHistory.filter(t => (now - t) <= windowMs);

    // Calculate APM: if match is young, scale reasonably
    const effectiveMins = Math.max(0.15, Math.min(1.0, state.matchClock / 60));
    const apm = Math.round(state.actionHistory.length / effectiveMins);
    state.currentApm = apm;

    if (DOM.apmCounterText) {
      DOM.apmCounterText.textContent = `${apm} APM`;
    }
  }

  // -------------------------------------------------------------
  // HTML5 Drag-and-Drop Deployment Loop
  // -------------------------------------------------------------
  function setupDragAndDrop() {
    const dock = DOM.draggableUnitDock;
    const dropZone = DOM.tacticalDropZone;
    if (!dock || !dropZone) return;

    // Attach dragstart and dragend to current cards in dock
    attachDragEventsToCards();

    // Drop zone event listeners
    dropZone.addEventListener('dragenter', (e) => {
      e.preventDefault();
      dropZone.classList.add('drop-target-active', 'drag-over');
    });

    dropZone.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
      if (!dropZone.classList.contains('drag-over')) {
        dropZone.classList.add('drop-target-active', 'drag-over');
      }
    });

    dropZone.addEventListener('dragleave', (e) => {
      // Avoid flickering when hovering over children
      const rect = dropZone.getBoundingClientRect();
      if (
        e.clientX < rect.left ||
        e.clientX >= rect.right ||
        e.clientY < rect.top ||
        e.clientY >= rect.bottom
      ) {
        dropZone.classList.remove('drop-target-active', 'drag-over');
      }
    });

    dropZone.addEventListener('drop', async (e) => {
      e.preventDefault();
      dropZone.classList.remove('drop-target-active', 'drag-over');

      const rawData = e.dataTransfer.getData('application/json') || e.dataTransfer.getData('text/plain');
      let dragData = null;
      try {
        dragData = JSON.parse(rawData);
      } catch (err) {
        console.warn('Failed to parse dropped data:', rawData);
        return;
      }

      if (!dragData || !dragData.id) return;

      // Calculate relative drop coordinates (percentages)
      const rect = dropZone.getBoundingClientRect();
      const dropX = Math.round(((e.clientX - rect.left) / (rect.width || 1)) * 100);
      const dropY = Math.round(((e.clientY - rect.top) / (rect.height || 1)) * 100);

      // Execute deployment via API and render token
      await deployItemToZone({
        id: dragData.id,
        name: dragData.name,
        type: dragData.type || 'unit',
        code: dragData.code || null,
        avatar: dragData.avatar || '⚔️',
        coords: { x: dropX, y: dropY }
      });
    });
  }

  function attachDragEventsToCards() {
    const cards = document.querySelectorAll('.draggable-card');
    cards.forEach(card => {
      card.setAttribute('draggable', 'true');

      card.addEventListener('dragstart', (e) => {
        const id = card.dataset.id;
        const type = card.dataset.type || 'unit';
        const code = card.dataset.code || '';
        const name = card.querySelector('.card-dock-title')?.textContent || id;
        const avatar = card.querySelector('.card-crest-avatar')?.textContent || '⚔️';

        const payload = JSON.stringify({ id, type, code, name, avatar });
        e.dataTransfer.setData('application/json', payload);
        e.dataTransfer.setData('text/plain', payload);
        e.dataTransfer.effectAllowed = 'copy';

        card.classList.add('dragging');
        card.setAttribute('aria-grabbed', 'true');
        safePlaySound('playSelect');
      });

      card.addEventListener('dragend', () => {
        card.classList.remove('dragging');
        card.setAttribute('aria-grabbed', 'false');
      });

      // Accessible click-to-deploy support
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        const type = card.dataset.type || 'unit';
        const code = card.dataset.code || '';
        const name = card.querySelector('.card-dock-title')?.textContent || id;
        const avatar = card.querySelector('.card-crest-avatar')?.textContent || '⚔️';

        deployItemToZone({
          id,
          type,
          code,
          name,
          avatar,
          coords: { x: 50, y: 50 }
        });
      });
    });
  }

  // -------------------------------------------------------------
  // Deployment Handler (Audio, Animation, Telemetry)
  // -------------------------------------------------------------
  async function deployItemToZone(item) {
    recordPlayerAction();

    const isBuilding = item.type === 'building' || (item.code && item.code.startsWith('q') && !item.code.startsWith('qv') && !item.code.startsWith('qc') && !item.code.startsWith('q1') && !item.code.startsWith('q2') && !item.code.startsWith('q3') && !item.code.startsWith('q4') && !item.code.startsWith('q0'));

    // Audio synthesis according to DESIGN.md
    if (isBuilding) {
      safePlaySound('playHammerBuild');
    } else {
      safePlaySound('playUnitAcknowledge', item.id);
    }

    // Call POST api/action/validate telemetry
    try {
      const validatePayload = {
        matchId: state.matchId,
        age: state.currentAge,
        actionType: isBuilding ? 'build' : 'deploy',
        code: item.code || null,
        targetId: item.id,
        targetCoords: item.coords || { x: 50, y: 50 },
        timestamp: Date.now()
      };

      const res = await apiFetch('api/action/validate', {
        method: 'POST',
        body: JSON.stringify(validatePayload)
      });

      if (res.apm !== undefined) {
        state.currentApm = res.apm;
        if (DOM.apmCounterText) {
          DOM.apmCounterText.textContent = `${res.apm} APM`;
        }
      }
    } catch (err) {
      console.warn('Backend action validation fallback:', err.message);
    }

    // Spawn floating resource or status particle
    const dropZone = DOM.tacticalDropZone;
    if (dropZone) {
      const rect = dropZone.getBoundingClientRect();
      const px = rect.left + ((item.coords?.x || 50) / 100) * rect.width;
      const py = rect.top + ((item.coords?.y || 50) / 100) * rect.height;
      spawnResourceParticle(`+ ${item.name}`, px, py, isBuilding ? 'wood' : 'gold', item.avatar || '⚔️');
    }

    // Render visual token into #deployedForcesOverlay
    renderDeployedToken(item);

    // Update military selection set and squad counts
    if (!isBuilding) {
      state.selectedUnits.add(item.id);
      renderBattlefieldSquads();
    } else {
      state.selectedBuildings.add(item.id);
    }

    appendCombatLog(`🚩 Deployed ${item.name} into tactical sector (${item.coords?.x || 50}%, ${item.coords?.y || 50}%).`, 'log-ready');
  }

  function renderDeployedToken(item) {
    const overlay = DOM.deployedForcesOverlay;
    if (!overlay) return;

    const token = document.createElement('div');
    token.className = 'deployed-token';
    token.innerHTML = `
      <span class="token-avatar">${item.avatar || '🛡️'}</span>
      <span class="token-title">${item.name}</span>
      <span class="token-tag">${item.type.toUpperCase()}</span>
    `;

    overlay.appendChild(token);
    state.deployedForces.push(item);

    // Limit maximum tokens shown to avoid overflowing tactical zone
    if (overlay.children.length > 12) {
      overlay.removeChild(overlay.firstElementChild);
    }
  }

  // -------------------------------------------------------------
  // Rapid 2-Key Sequence Listener (state.keyBuffer)
  // -------------------------------------------------------------
  function setupHotkeyListener() {
    window.addEventListener('keydown', (e) => {
      // Ignore key events when typing inside inputs/selects
      const activeTag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (activeTag === 'input' || activeTag === 'textarea' || activeTag === 'select') {
        return;
      }

      const key = e.key.toLowerCase();
      // Allow alphanumeric keys only
      if (!/^[a-z0-9]$/.test(key)) {
        return;
      }

      // Append to keyBuffer
      state.keyBuffer += key;

      // Reset buffer after 850ms of inactivity
      if (state.keyBufferTimer) {
        clearTimeout(state.keyBufferTimer);
      }
      state.keyBufferTimer = setTimeout(() => {
        state.keyBuffer = '';
      }, 850);

      // Check if current buffer matches an RTS hotkey combo (e.g. 'qq', 'qr', 'qw', 'qe', 'qa', 'qs')
      if (state.keyBuffer.length >= 2) {
        const combo = state.keyBuffer.slice(-2);
        const resolved = resolveHotkeyCombo(combo);

        if (resolved) {
          e.preventDefault();
          state.keyBuffer = '';
          executeHotkeyAction(resolved, combo);
        } else if (state.keyBuffer.length >= 3) {
          // Truncate to avoid infinite buffer
          state.keyBuffer = key;
        }
      }
    });
  }

  function resolveHotkeyCombo(combo) {
    // 1. Check local catalog
    const catalog = state.hotkeysCatalog;
    if (catalog && catalog[combo]) {
      return catalog[combo];
    }

    // 2. Fallback table matching DESIGN.md
    const fallbackMap = {
      qq: { code: 'qq', name: 'House', type: 'building', targetId: 'house', icon: '🛖', cost: '🪵 50', age: 1 },
      qw: { code: 'qw', name: 'Mill', type: 'building', targetId: 'mill', icon: '🌾', cost: '🪵 50', age: 1 },
      qe: { code: 'qe', name: 'Lumber Camp', type: 'building', targetId: 'lumber_camp', icon: '🪵', cost: '🪵 50', age: 1 },
      qr: { code: 'qr', name: 'Mining Camp', type: 'building', targetId: 'mining_camp', icon: '🪙', cost: '🪵 50', age: 1 },
      qt: { code: 'qt', name: 'Outpost', type: 'building', targetId: 'outpost', icon: '🗼', cost: '🪵 100', age: 1 },
      qa: { code: 'qa', name: 'Barracks', type: 'building', targetId: 'barracks', icon: '⛺', cost: '🪵 150', age: 1 },
      qs: { code: 'qs', name: 'Archery Range', type: 'building', targetId: 'archery_range', icon: '🏹', cost: '🪵 150', age: 2 },
      qd: { code: 'qd', name: 'Stable', type: 'building', targetId: 'stable', icon: '🏇', cost: '🪵 150', age: 2 },
      qv: { code: 'qv', name: 'Villager', type: 'unit', targetId: 'villager', icon: '👨‍🌾', cost: '🌾 50', age: 1 },
      qc: { code: 'qc', name: 'Scout', type: 'unit', targetId: 'scout', icon: '🏇', cost: '🌾 90', age: 1 },
      q1: { code: 'q1', name: 'Spearman', type: 'unit', targetId: 'spearman', icon: '🗡️', cost: '🌾 60', age: 2 },
      q2: { code: 'q2', name: 'Archer', type: 'unit', targetId: 'archer', icon: '🏹', cost: '🌾 30', age: 2 },
      q3: { code: 'q3', name: 'Horseman', type: 'unit', targetId: 'horseman', icon: '🐎', cost: '🌾 100', age: 2 },
      q4: { code: 'q4', name: 'Battering Ram', type: 'unit', targetId: 'battering_ram', icon: '🪵', cost: '🪵 250', age: 2 },
      q0: { code: 'q0', name: 'Great Bombard', type: 'unit', targetId: 'bombard', icon: '💣', cost: '🪵 300 🪙 600', age: 4 }
    };

    return fallbackMap[combo] || null;
  }

  async function executeHotkeyAction(actionDef, combo) {
    // Check age requirement
    if (actionDef.age && actionDef.age > state.currentAge) {
      showHotkeyNotice(combo, `${actionDef.name} locked! Requires Age ${actionDef.age}`);
      safePlaySound('playDefeat');
      return;
    }

    // Play hotkey trigger acoustic chime
    safePlaySound('playHotkeyTrigger', combo);

    // Show transient HUD notice
    showHotkeyNotice(combo, `${actionDef.name} Queued! (+1 APM)`);

    // Flash corresponding hotkey badge in HUD if present
    flashHotkeyBadge(combo);

    // Deploy onto tactical battlefield
    await deployItemToZone({
      id: actionDef.targetId || actionDef.id,
      name: actionDef.name,
      type: actionDef.type || 'building',
      code: combo,
      avatar: actionDef.icon || '🏛️',
      coords: { x: Math.round(30 + Math.random() * 40), y: Math.round(30 + Math.random() * 40) }
    });
  }

  function showHotkeyNotice(combo, message) {
    const toast = DOM.hotkeyComboNotice;
    if (!toast) return;

    if (DOM.toastKey1) DOM.toastKey1.textContent = (combo[0] || 'Q').toUpperCase();
    if (DOM.toastKey2) DOM.toastKey2.textContent = (combo[1] || 'Q').toUpperCase();
    if (DOM.toastMessage) DOM.toastMessage.textContent = message;

    toast.classList.remove('hidden');

    if (toast._timer) clearTimeout(toast._timer);
    toast._timer = setTimeout(() => {
      toast.classList.add('hidden');
    }, 2200);
  }

  function flashHotkeyBadge(combo) {
    const badge = document.querySelector(`.hotkey-badge[data-key-code="${combo}"]`);
    if (badge) {
      badge.classList.add('hotkey-active-flash');
      setTimeout(() => badge.classList.remove('hotkey-active-flash'), 600);
    }
  }

  // Fetch Hotkeys Dictionary from GET api/hotkeys
  async function fetchHotkeysCatalog() {
    try {
      const data = await apiFetch('api/hotkeys');
      if (data && data.hotkeys) {
        state.hotkeysCatalog = data.hotkeys;
      }
    } catch (e) {
      console.warn('Using local hotkey defaults:', e.message);
    }
  }

  // -------------------------------------------------------------
  // Single-Age Render Controller & Active Age Views
  // -------------------------------------------------------------
  function renderSingleAgeView(age) {
    const targetAge = Math.min(4, Math.max(1, parseInt(age, 10)));
    state.currentAge = targetAge;
    if (targetAge > state.unlockedMaxAge) {
      state.unlockedMaxAge = targetAge;
    }

    const cfg = AGE_CONFIGS[targetAge] || AGE_CONFIGS[1];

    // Update #singleAgeHeader
    if (DOM.activeAgeRoman) DOM.activeAgeRoman.textContent = cfg.roman;
    if (DOM.activeAgeTitle) DOM.activeAgeTitle.textContent = `Age ${cfg.roman}: ${cfg.title}`;
    if (DOM.activeAgeSubtitle) DOM.activeAgeSubtitle.textContent = cfg.subtitle;

    // Navigation buttons state
    if (DOM.btnPrevAge) {
      DOM.btnPrevAge.disabled = targetAge <= 1;
    }
    if (DOM.btnNextAgeNav) {
      DOM.btnNextAgeNav.disabled = targetAge >= 4;
      DOM.btnNextAgeNav.innerHTML = `<span class="nav-text">Next Age</span> <span class="nav-arrow">▶</span>`;
    }

    // Update Age Stepper Dots in Single-Age Header
    document.querySelectorAll('.age-dot').forEach(dot => {
      const dotAge = parseInt(dot.dataset.age, 10);
      dot.classList.remove('active', 'completed');
      if (dotAge === targetAge) {
        dot.classList.add('active');
      } else if (dotAge < targetAge) {
        dot.classList.add('completed');
      }
    });

    // Filter and Render Draggable Cards in #draggableUnitDock strictly for current age
    renderDraggableDock(targetAge);

    // Render staged buildings in siege arena
    renderBuildingsForAge(targetAge);

    // Update War-Room Decisions for Current Age
    populateAgeDecisions(targetAge);

    // Update Match Badges
    updateMatchBadges();

    // Update Timeline UI
    updateTimelineUI(targetAge);

    safePlaySound('playMarch');
  }

  function renderDraggableDock(age) {
    const dock = DOM.draggableUnitDock;
    if (!dock) return;

    const cfg = AGE_CONFIGS[age] || AGE_CONFIGS[1];
    dock.innerHTML = '';

    if (DOM.dockFilterLabel) {
      DOM.dockFilterLabel.textContent = `Age ${cfg.roman} Roster`;
    }

    const cards = cfg.dockCards || [];
    cards.forEach(c => {
      const cardEl = document.createElement('div');
      cardEl.className = 'draggable-card';
      cardEl.setAttribute('draggable', 'true');
      cardEl.dataset.id = c.id;
      cardEl.dataset.type = c.type;
      cardEl.dataset.code = c.code;
      cardEl.tabIndex = 0;
      cardEl.setAttribute('role', 'button');
      cardEl.setAttribute('aria-grabbed', 'false');

      const k1 = c.code ? c.code[0].toUpperCase() : 'Q';
      const k2 = c.code ? c.code[1].toUpperCase() : 'Q';

      cardEl.innerHTML = `
        <div class="drag-handle-pill" title="Drag to deploy">⋮⋮ DRAG</div>
        <div class="card-crest-avatar">${c.avatar}</div>
        <div class="card-dock-info">
          <h4 class="card-dock-title">${c.name}</h4>
          <span class="card-dock-role">${c.role}</span>
          <div class="card-dock-cost">
            <span class="cost-item ${c.cost.includes('🌾') ? 'food' : (c.cost.includes('🪵') ? 'wood' : 'gold')}">${c.cost}</span>
          </div>
        </div>
        <div class="hotkey-cue-badge" title="RTS Hotkey: ${k1} then ${k2}">
          <kbd class="key-cap">${k1}</kbd><kbd class="key-cap">${k2}</kbd>
        </div>
      `;

      dock.appendChild(cardEl);
    });

    attachDragEventsToCards();
  }

  // -------------------------------------------------------------
  // Real-Time Log, Resource Particles & Squad Flourishes
  // -------------------------------------------------------------
  function appendCombatLog(message, entryClass = 'log-neutral') {
    if (!DOM.siegeDamageLog) return;
    const li = document.createElement('li');
    li.className = `log-entry ${entryClass}`;
    li.textContent = message;
    DOM.siegeDamageLog.appendChild(li);

    DOM.siegeDamageLog.scrollTop = DOM.siegeDamageLog.scrollHeight;

    if (DOM.logEntryCount) {
      const count = DOM.siegeDamageLog.querySelectorAll('li').length;
      DOM.logEntryCount.textContent = `${count} entries`;
    }
  }

  function spawnResourceParticle(text, x, y, type = 'gold', icon = '🪙') {
    const container = DOM.resourceFlowContainer || document.body;
    const particle = document.createElement('div');
    particle.className = `resource-particle-burst floating-res-particle res-${type}`;
    particle.innerHTML = `<span>${icon}</span> <span>${text}</span>`;

    const cRect = container.getBoundingClientRect();
    let leftPos = typeof x === 'number' ? x - cRect.left : cRect.width / 2;
    let topPos = typeof y === 'number' ? y - cRect.top : cRect.height / 2;

    leftPos = Math.max(30, Math.min((cRect.width || window.innerWidth) - 150, leftPos));
    topPos = Math.max(20, Math.min((cRect.height || window.innerHeight) - 80, topPos));

    particle.style.left = `${leftPos}px`;
    particle.style.top = `${topPos}px`;

    container.appendChild(particle);

    setTimeout(() => {
      if (particle.parentNode) {
        particle.parentNode.removeChild(particle);
      }
    }, 1800);
  }

  function triggerSquadAttackFlourish() {
    const cards = document.querySelectorAll('.squad-unit-card');
    cards.forEach((c, idx) => {
      setTimeout(() => {
        c.classList.add('crush-impact');
        setTimeout(() => c.classList.remove('crush-impact'), 450);
      }, idx * 90);
    });
  }

  function renderBattlefieldSquads() {
    if (!DOM.squadStrengthBadge) return;
    const count = state.selectedUnits.size || 2;
    DOM.squadStrengthBadge.textContent = `${count} Active Battalions`;

    const siegeWeaponPower = state.currentAge >= 4 ? 650 : (state.currentAge >= 3 ? 450 : (state.currentAge >= 2 ? 220 : 45));
    const power = count * 60 + siegeWeaponPower;
    if (DOM.hudSiegePower) {
      DOM.hudSiegePower.textContent = `${power} DPS`;
    }
  }

  // -------------------------------------------------------------
  // Interactive Building Crush Handler (POST api/siege/resolve)
  // -------------------------------------------------------------
  async function handleBuildingCrush(buildingCardElement, event) {
    if (!buildingCardElement || buildingCardElement.classList.contains('destroyed') || buildingCardElement.classList.contains('building-destroyed')) {
      return;
    }

    recordPlayerAction();

    const bId = buildingCardElement.dataset.buildingId;
    let bState = state.activeBuildings[bId];
    if (!bState) {
      bState = {
        id: bId,
        name: buildingCardElement.querySelector('.building-name')?.textContent || bId,
        hp: parseInt(buildingCardElement.dataset.hp, 10) || 1000,
        maxHp: parseInt(buildingCardElement.dataset.maxHp, 10) || 1000,
        armor: parseInt(buildingCardElement.dataset.armor, 10) || 20,
        woodDrop: parseInt(buildingCardElement.dataset.woodDrop, 10) || 75,
        goldDrop: parseInt(buildingCardElement.dataset.goldDrop, 10) || 50,
        stoneDrop: parseInt(buildingCardElement.dataset.stoneDrop, 10) || 25,
        destroyed: false
      };
      state.activeBuildings[bId] = bState;
    }

    if (bState.destroyed) return;

    triggerSquadAttackFlourish();

    // Procedural audio depending on current age weaponry
    if (state.currentAge >= 4) {
      safePlaySound('playCannonShot');
    } else {
      safePlaySound('playCrushImpact', 1.0);
    }

    buildingCardElement.classList.remove('crush-impact');
    void buildingCardElement.offsetWidth;
    buildingCardElement.classList.add('crush-impact');

    const squadUnits = state.selectedUnits.size > 0
      ? Array.from(state.selectedUnits).map(u => ({ unitType: u, count: 8 }))
      : [{ unitType: 'spearman', count: 12 }];

    const siegeWeapon = state.currentAge >= 4
      ? 'bombard'
      : (state.currentAge >= 3 ? 'trebuchet' : (state.currentAge >= 2 ? 'battering_ram' : null));

    let combatResult = null;

    try {
      const resolvePayload = {
        matchId: state.matchId,
        age: state.currentAge,
        targetBuildingId: bId,
        squadComposition: squadUnits,
        siegeWeapon: siegeWeapon
      };
      const res = await apiFetch('api/siege/resolve', {
        method: 'POST',
        body: JSON.stringify(resolvePayload)
      });
      combatResult = {
        damageDealt: res.damageDealt,
        buildingDestroyed: res.buildingDestroyed,
        remainingHp: res.remainingHp,
        maxHp: res.maxHp,
        rubbleDrop: res.rubbleReward || { wood: 50, gold: 30, stone: 15 },
        feedback: res.statusMessage || `Struck for ${res.damageDealt} siege damage!`
      };
    } catch (err1) {
      console.warn('api/siege/resolve error, fallback to client damage:', err1.message);
      const baseDmg = siegeWeapon ? 650 : 350;
      const damageDealt = Math.min(bState.hp, baseDmg);
      const remainingHp = Math.max(0, bState.hp - damageDealt);
      combatResult = {
        damageDealt,
        buildingDestroyed: remainingHp === 0,
        remainingHp,
        maxHp: bState.maxHp,
        rubbleDrop: {
          wood: remainingHp === 0 ? bState.woodDrop : Math.round(bState.woodDrop * 0.4),
          gold: remainingHp === 0 ? bState.goldDrop : Math.round(bState.goldDrop * 0.4),
          stone: remainingHp === 0 ? bState.stoneDrop : Math.round(bState.stoneDrop * 0.4)
        },
        feedback: remainingHp === 0
          ? `💥 Collapse! ${bState.name} was razed to the ground!`
          : `🔥 Struck ${bState.name} for ${damageDealt} siege damage!`
      };
    }

    bState.hp = combatResult.remainingHp;
    bState.destroyed = combatResult.buildingDestroyed;
    buildingCardElement.dataset.hp = bState.hp;

    const hpFill = buildingCardElement.querySelector('.hp-fill');
    const hpText = buildingCardElement.querySelector('.hp-numeric') || buildingCardElement.querySelector('.hp-text');
    const hpPercent = Math.max(0, Math.round((bState.hp / bState.maxHp) * 100));

    if (hpFill) {
      hpFill.style.width = `${hpPercent}%`;
      hpFill.classList.remove('hp-healthy', 'hp-warning', 'hp-critical');
      if (hpPercent <= 25) {
        hpFill.classList.add('hp-critical');
      } else if (hpPercent <= 55) {
        hpFill.classList.add('hp-warning');
      } else {
        hpFill.classList.add('hp-healthy');
      }
    }

    if (hpText) {
      hpText.textContent = `${bState.hp} / ${bState.maxHp} HP`;
    }

    const rect = buildingCardElement.getBoundingClientRect();
    const clickX = (event && event.clientX) || (rect.left + rect.width / 2);
    const clickY = (event && event.clientY) || (rect.top + rect.height / 3);

    const loot = combatResult.rubbleDrop || {};
    state.rubbleLoot.wood += (loot.wood || 0);
    state.rubbleLoot.gold += (loot.gold || 0);
    state.rubbleLoot.stone += (loot.stone || 0);

    if (loot.wood > 0) spawnResourceParticle(`+${loot.wood} Wood`, clickX - 40, clickY - 20, 'wood', '🪵');
    if (loot.gold > 0) setTimeout(() => spawnResourceParticle(`+${loot.gold} Gold`, clickX + 30, clickY - 50, 'gold', '🪙'), 150);
    if (loot.stone > 0) setTimeout(() => spawnResourceParticle(`+${loot.stone} Stone`, clickX - 10, clickY - 80, 'stone', '🪨'), 300);

    safePlaySound('playResourceCollect');

    if (DOM.hudPlunderedLoot) {
      DOM.hudPlunderedLoot.textContent = `+${state.rubbleLoot.wood} W / +${state.rubbleLoot.gold} G`;
    }

    state.totalScore += Math.round(combatResult.damageDealt / 10);
    if (DOM.totalScoreBadge) {
      DOM.totalScoreBadge.textContent = `${state.totalScore} pts`;
    }

    appendCombatLog(combatResult.feedback, combatResult.buildingDestroyed ? 'log-razed' : 'log-hit');

    if (bState.destroyed) {
      buildingCardElement.classList.add('destroyed', 'building-destroyed');

      const rubbleOverlay = buildingCardElement.querySelector('.rubble-debris-effect');
      if (rubbleOverlay) {
        rubbleOverlay.classList.remove('hidden');
      }

      const actionBtn = buildingCardElement.querySelector('.btn-crush-strike') || buildingCardElement.querySelector('.btn-crush-action');
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.style.display = 'none';
      }

      state.destroyedBuildingsCount += 1;
      const totalBldgs = Object.keys(state.activeBuildings).length || 4;
      if (DOM.hudStructuresRazed) {
        DOM.hudStructuresRazed.textContent = `${state.destroyedBuildingsCount} / ${totalBldgs}`;
      }

      safePlaySound('playBuildingCollapse');

      setTimeout(() => {
        spawnResourceParticle(`🏆 Structure Decimated! +500 PTS`, clickX, clickY - 110, 'gold', '👑');
      }, 450);
    }
  }

  function initSiegeArena() {
    const cards = document.querySelectorAll('.crush-target-building, .crush-target-card');
    cards.forEach(card => {
      const bId = card.dataset.buildingId;
      if (bId && !state.activeBuildings[bId]) {
        state.activeBuildings[bId] = {
          id: bId,
          name: card.querySelector('.building-name')?.textContent || bId,
          hp: parseInt(card.dataset.hp, 10) || 1000,
          maxHp: parseInt(card.dataset.maxHp, 10) || 1000,
          armor: parseInt(card.dataset.armor, 10) || 20,
          woodDrop: parseInt(card.dataset.woodDrop, 10) || 75,
          goldDrop: parseInt(card.dataset.goldDrop, 10) || 50,
          stoneDrop: parseInt(card.dataset.stoneDrop, 10) || 25,
          destroyed: card.classList.contains('destroyed') || card.classList.contains('building-destroyed')
        };
      }

      card.addEventListener('click', (e) => {
        handleBuildingCrush(card, e);
      });

      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleBuildingCrush(card, null);
        }
      });

      const btn = card.querySelector('.btn-crush-strike, .btn-crush-action');
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleBuildingCrush(card, e);
        });
      }
    });

    const totalBldgs = Object.keys(state.activeBuildings).length || 4;
    if (DOM.hudStructuresRazed) {
      DOM.hudStructuresRazed.textContent = `${state.destroyedBuildingsCount} / ${totalBldgs}`;
    }
  }

  function renderBuildingsForAge(age) {
    const gallery = DOM.buildingCrushGallery || DOM.enemyDefensiveGrid;
    if (!gallery) return;

    const presetList = STAGE_BUILDING_PRESETS[age] || STAGE_BUILDING_PRESETS[1];
    gallery.innerHTML = '';
    state.activeBuildings = {};
    state.destroyedBuildingsCount = 0;

    presetList.forEach(b => {
      state.activeBuildings[b.id] = {
        id: b.id,
        name: b.name,
        hp: b.maxHp,
        maxHp: b.maxHp,
        armor: b.armor,
        woodDrop: b.woodDrop,
        goldDrop: b.goldDrop,
        stoneDrop: b.stoneDrop,
        destroyed: false
      };

      const card = document.createElement('div');
      card.className = `crush-target-building crush-target-card ${b.badge.includes('LANDMARK') || b.badge.includes('WONDER') ? 'landmark-target' : ''}`;
      card.id = `bldg_${b.id}`;
      card.dataset.buildingId = b.id;
      card.dataset.maxHp = b.maxHp;
      card.dataset.hp = b.maxHp;
      card.dataset.armor = b.armor;
      card.dataset.woodDrop = b.woodDrop;
      card.dataset.goldDrop = b.goldDrop;
      card.dataset.stoneDrop = b.stoneDrop;
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-label', `Demolish ${b.name}`);

      card.innerHTML = `
        <div class="building-target-header">
          <span class="bldg-type-tag building-badge-pill ${b.badge.includes('MINING') ? 'gold-eco' : (b.badge.includes('BARRACKS') ? 'military' : (b.badge.includes('LANDMARK') || b.badge.includes('WONDER') ? 'landmark' : ''))}">${b.badge}</span>
          <span class="bldg-armor-tag">Armor: ${b.armor}</span>
        </div>

        <div class="building-svg-box building-svg-wrapper">
          ${getBuildingSvgMarkup(b.svgClass)}
          <div class="rubble-blast-emitter"></div>
        </div>

        <div class="building-meta-bar">
          <span class="building-name">${b.name}</span>
          <span class="hp-numeric hp-text" id="hpText_${b.id}">${b.maxHp} / ${b.maxHp} HP</span>
        </div>
        <div class="hp-bar" role="progressbar" aria-valuenow="${b.maxHp}" aria-valuemin="0" aria-valuemax="${b.maxHp}">
          <div class="hp-fill hp-healthy" id="hpFill_${b.id}" style="width: 100%;"></div>
        </div>

        <div class="rubble-debris-effect hidden">
          <span class="debris-particle p1">💥</span>
          <span class="debris-particle p2">🪨</span>
          <span class="debris-particle p3">🪵</span>
          <span class="debris-particle p4">💨</span>
          <span class="destroyed-stamp">COLLAPSED</span>
        </div>

        <button type="button" class="btn-royal btn-sm btn-crush-strike btn-crush-action" data-target="${b.id}">
          <span class="strike-icon">${b.actionIcon}</span> ${b.actionText}
        </button>
      `;

      gallery.appendChild(card);
    });

    if (DOM.hudStructuresRazed) {
      DOM.hudStructuresRazed.textContent = `0 / ${presetList.length}`;
    }

    appendCombatLog(`🏰 Epoch ${age} fortifications raised: ${presetList.map(p => p.name).join(', ')}.`, 'log-info');
    initSiegeArena();
  }

  function launchFullSiegeRush() {
    recordPlayerAction();
    safePlaySound('playWarHorn');
    triggerSquadAttackFlourish();

    const activeList = Object.values(state.activeBuildings).filter(b => !b.destroyed);
    if (activeList.length === 0) {
      appendCombatLog('🏆 All defensive structures have already crumbled!', 'log-ready');
      return;
    }

    const targetBldg = activeList[0];
    const cardEl = document.querySelector(`[data-building-id="${targetBldg.id}"]`);
    if (cardEl) {
      handleBuildingCrush(cardEl, null);
    }
  }

  function rallyMarchingSquads() {
    recordPlayerAction();
    safePlaySound('playWarHorn');
    safePlaySound('playMarch');
    triggerSquadAttackFlourish();

    const statuses = ['ASSURANCE HIGH • MORALE RAMPANT', 'RALLY POINT SECURED', 'LINE REINFORCED'];
    const chosen = statuses[Math.floor(Math.random() * statuses.length)];
    if (DOM.siegeReadinessStatus) {
      DOM.siegeReadinessStatus.textContent = chosen;
    }
    appendCombatLog(`🎺 Strike battalions rallied to the colors! Weapon postures aligned for charge!`, 'log-ready');
  }

  function fortifyFieldWorks() {
    recordPlayerAction();
    safePlaySound('playHammerBuild');
    spawnResourceParticle(`+25 Fortification`, null, null, 'stone', '🔨');
    appendCombatLog(`🔨 Field works reinforced with stakes and palisade trenching.`, 'log-info');
  }

  // -------------------------------------------------------------
  // Villager Eco Logic & Steppers
  // -------------------------------------------------------------
  function updateVillagerEcoUI() {
    if (!DOM.villsFood || !DOM.villsWood || !DOM.villsGold || !DOM.villsStone) return;

    const food = parseInt(DOM.villsFood.value, 10) || 0;
    const wood = parseInt(DOM.villsWood.value, 10) || 0;
    const gold = parseInt(DOM.villsGold.value, 10) || 0;
    const stone = parseInt(DOM.villsStone.value, 10) || 0;
    const total = food + wood + gold + stone;

    if (DOM.totalVillsCounter) {
      DOM.totalVillsCounter.textContent = total;
    }

    const calcPct = (val) => (total > 0 ? Math.round((val / total) * 100) : 0);
    if (DOM.ratioFood) DOM.ratioFood.textContent = `${calcPct(food)}%`;
    if (DOM.ratioWood) DOM.ratioWood.textContent = `${calcPct(wood)}%`;
    if (DOM.ratioGold) DOM.ratioGold.textContent = `${calcPct(gold)}%`;
    if (DOM.ratioStone) DOM.ratioStone.textContent = `${calcPct(stone)}%`;
  }

  function handleVillagerStep(targetInputId, delta) {
    recordPlayerAction();
    const input = document.getElementById(targetInputId);
    if (!input) return;

    let currentVal = parseInt(input.value, 10) || 0;
    const min = parseInt(input.min, 10) || 0;
    const max = parseInt(input.max, 10) || 150;

    let newVal = currentVal + delta;
    if (newVal < min) newVal = min;
    if (newVal > max) newVal = max;

    input.value = newVal;
    safePlaySound('playVillagerStep', delta > 0 ? 'up' : 'down');
    updateVillagerEcoUI();
  }

  // -------------------------------------------------------------
  // Civilization Profiles & Matchup Badges
  // -------------------------------------------------------------
  const CIV_META = {
    english: { name: 'English', crest: '🦁', archetype: 'Defensive / Archer Mass' },
    french: { name: 'French', crest: '⚜️', archetype: 'Cavalry Aggression' },
    hre: { name: 'Holy Roman Empire', crest: '🦅', archetype: 'Relic Inspiration & Armor' },
    mongols: { name: 'Mongols', crest: '🐎', archetype: 'Nomadic Yam Harass' },
    rus: { name: 'Rus', crest: '🐻', archetype: 'Hunting Bounties & Streltsy' },
    abbasid: { name: 'Abbasid Caliphate', crest: '🌙', archetype: 'Golden Age Eco & Camels' },
    chinese: { name: 'Chinese Empire', crest: '🐉', archetype: 'Dynasties & Zhuge Nu' },
    delhi: { name: 'Delhi Sultanate', crest: '🐘', archetype: 'Free Tech & War Elephants' },
    ottomans: { name: 'Ottomans', crest: '🌙', archetype: 'Military Schools & Great Bombards' },
    malians: { name: 'Malians', crest: '🪙', archetype: 'Pit Mines & Poison Darts' }
  };

  function updateMatchBadges() {
    const pMeta = CIV_META[state.playerCiv] || { name: state.playerCiv, crest: '🛡️', archetype: 'Empire' };
    const oMeta = CIV_META[state.opponentCiv] || { name: state.opponentCiv, crest: '⚔️', archetype: 'Rival Force' };

    if (DOM.playerCivBadge) {
      DOM.playerCivBadge.innerHTML = `
        <span class="civ-emblem">${pMeta.crest}</span>
        <div class="civ-details">
          <h3 class="civ-name">${pMeta.name}</h3>
          <span class="civ-archetype">${pMeta.archetype}</span>
        </div>
      `;
    }

    if (DOM.opponentCivBadge) {
      DOM.opponentCivBadge.innerHTML = `
        <span class="civ-emblem">${oMeta.crest}</span>
        <div class="civ-details">
          <h3 class="civ-name">${oMeta.name}</h3>
          <span class="civ-archetype">${oMeta.archetype}</span>
        </div>
      `;
    }

    if (DOM.currentAgeDisplay) {
      const ageCfg = AGE_CONFIGS[state.currentAge] || AGE_CONFIGS[1];
      DOM.currentAgeDisplay.textContent = `Age ${ageCfg.roman} - ${ageCfg.title}`;
    }
  }

  function populateAgeDecisions(age) {
    const cfg = AGE_CONFIGS[age] || AGE_CONFIGS[1];

    state.selectedUnits.clear();
    state.selectedBuildings.clear();
    state.selectedUpgrades.clear();
    state.selectedFocus = null;

    if (DOM.villsFood) DOM.villsFood.value = cfg.eco.food;
    if (DOM.villsWood) DOM.villsWood.value = cfg.eco.wood;
    if (DOM.villsGold) DOM.villsGold.value = cfg.eco.gold;
    if (DOM.villsStone) DOM.villsStone.value = cfg.eco.stone;
    if (DOM.targetEcoCap) DOM.targetEcoCap.textContent = `Target Cap: ${cfg.targetCap}`;
    updateVillagerEcoUI();

    if (DOM.intelThreatText) DOM.intelThreatText.textContent = cfg.threat;
    if (DOM.intelCounterAdvice) DOM.intelCounterAdvice.textContent = cfg.counterTip;

    if (DOM.unitSelectionBoard) {
      DOM.unitSelectionBoard.innerHTML = '';
      cfg.defaultUnits.forEach(u => {
        if (u.defaultSelected) state.selectedUnits.add(u.id);
        const card = document.createElement('div');
        card.className = `choice-card ${u.defaultSelected ? 'selected' : ''}`;
        card.dataset.id = u.id;
        card.dataset.type = 'unit';
        card.innerHTML = `
          <div class="card-crest">${u.crest}</div>
          <div class="card-meta">
            <h4 class="card-title">${u.name}</h4>
            <p class="card-desc">${u.desc}</p>
            <span class="card-tag ${u.tag.includes('Counter') ? 'counter-tag' : ''}">${u.tag}</span>
          </div>
          <div class="card-check">✓</div>
        `;
        card.addEventListener('click', () => {
          recordPlayerAction();
          toggleCardSelection(card, state.selectedUnits, u.id);
          renderBattlefieldSquads();
        });
        DOM.unitSelectionBoard.appendChild(card);
      });
    }

    if (DOM.buildingSelectionBoard) {
      DOM.buildingSelectionBoard.innerHTML = '';
      cfg.defaultBuildings.forEach(b => {
        if (b.defaultSelected) state.selectedBuildings.add(b.id);
        const card = document.createElement('div');
        card.className = `choice-card ${b.defaultSelected ? 'selected' : ''}`;
        card.dataset.id = b.id;
        card.dataset.type = 'building';
        card.innerHTML = `
          <div class="card-crest">${b.crest}</div>
          <div class="card-meta">
            <h4 class="card-title">${b.name}</h4>
            <p class="card-desc">${b.desc}</p>
            <span class="card-tag">${b.tag}</span>
          </div>
          <div class="card-check">✓</div>
        `;
        card.addEventListener('click', () => {
          recordPlayerAction();
          toggleCardSelection(card, state.selectedBuildings, b.id);
        });
        DOM.buildingSelectionBoard.appendChild(card);
      });
    }

    if (DOM.upgradeSelectionBoard) {
      DOM.upgradeSelectionBoard.innerHTML = '';
      cfg.defaultUpgrades.forEach(upg => {
        if (upg.defaultSelected) state.selectedUpgrades.add(upg.id);
        const card = document.createElement('div');
        card.className = `choice-card ${upg.defaultSelected ? 'selected' : ''}`;
        card.dataset.id = upg.id;
        card.dataset.type = 'upgrade';
        card.innerHTML = `
          <div class="card-crest">${upg.crest}</div>
          <div class="card-meta">
            <h4 class="card-title">${upg.name}</h4>
            <p class="card-desc">${upg.desc}</p>
          </div>
          <div class="card-check">✓</div>
        `;
        card.addEventListener('click', () => {
          recordPlayerAction();
          toggleCardSelection(card, state.selectedUpgrades, upg.id);
        });
        DOM.upgradeSelectionBoard.appendChild(card);
      });
    }

    if (DOM.destroyFocusBoard) {
      DOM.destroyFocusBoard.innerHTML = '';
      cfg.defaultFocus.forEach((f, idx) => {
        const isSelected = idx === 0;
        if (isSelected) {
          state.selectedFocus = { targetType: f.type, targetId: f.id, description: f.title };
        }
        const card = document.createElement('div');
        card.className = `choice-card ${isSelected ? 'selected' : ''}`;
        card.dataset.id = f.id;
        card.dataset.targetType = f.type;
        card.innerHTML = `
          <div class="card-crest">${f.crest}</div>
          <div class="card-meta">
            <h4 class="card-title">${f.title}</h4>
            <p class="card-desc">${f.desc}</p>
            <span class="card-tag">${f.type.toUpperCase()}</span>
          </div>
          <div class="card-check">✓</div>
        `;
        card.addEventListener('click', () => {
          recordPlayerAction();
          DOM.destroyFocusBoard.querySelectorAll('.choice-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          state.selectedFocus = { targetType: f.type, targetId: f.id, description: f.title };
          safePlaySound('playSelect');
        });
        DOM.destroyFocusBoard.appendChild(card);
      });
    }

    renderBattlefieldSquads();
  }

  function toggleCardSelection(cardElement, setTracker, itemId) {
    if (setTracker.has(itemId)) {
      setTracker.delete(itemId);
      cardElement.classList.remove('selected');
    } else {
      setTracker.add(itemId);
      cardElement.classList.add('selected');
    }
    safePlaySound('playSelect');
  }

  function updateTimelineUI(activeAge) {
    [1, 2, 3, 4].forEach(ageNum => {
      const stepEl = document.getElementById(`timelineAge${ageNum}`);
      if (!stepEl) return;

      const statusEl = stepEl.querySelector('.step-status');
      stepEl.classList.remove('active', 'completed');

      if (ageNum < activeAge) {
        stepEl.classList.add('completed');
        if (statusEl) statusEl.textContent = 'Conquered ✓';
      } else if (ageNum === activeAge) {
        stepEl.classList.add('active');
        if (statusEl) statusEl.textContent = 'Active War Planning';
      } else {
        if (statusEl) statusEl.textContent = ageNum <= state.unlockedMaxAge ? 'Unlocked' : 'Locked';
      }
    });

    if (DOM.currentAgeDisplay) {
      const cfg = AGE_CONFIGS[activeAge] || AGE_CONFIGS[1];
      DOM.currentAgeDisplay.textContent = `Age ${cfg.roman} - ${cfg.title}`;
    }
  }

  // -------------------------------------------------------------
  // Match Lifecycle & Tactical Evaluation
  // -------------------------------------------------------------
  async function startMatch() {
    recordPlayerAction();

    const playerCiv = DOM.playerCivSelect ? DOM.playerCivSelect.value : 'english';
    const difficulty = DOM.difficultySelect ? DOM.difficultySelect.value : 'normal';

    state.playerCiv = playerCiv;
    state.difficulty = difficulty;
    state.currentAge = 1;
    state.unlockedMaxAge = 1;
    state.totalScore = 0;
    state.scoresByAge = {};
    state.destroyedBuildingsCount = 0;
    state.rubbleLoot = { wood: 0, gold: 0, stone: 0 };
    state.deployedForces = [];

    if (DOM.deployedForcesOverlay) {
      DOM.deployedForcesOverlay.innerHTML = '';
    }
    if (DOM.totalScoreBadge) {
      DOM.totalScoreBadge.textContent = '0 pts';
    }
    if (DOM.hudPlunderedLoot) {
      DOM.hudPlunderedLoot.textContent = '+0 Wood / Gold';
    }

    try {
      const res = await apiFetch('api/match/start', {
        method: 'POST',
        body: JSON.stringify({ playerCiv, difficulty })
      });

      state.matchId = res.matchId;
      if (res.opponentCiv && res.opponentCiv.id) {
        state.opponentCiv = res.opponentCiv.id;
      }
    } catch (err) {
      console.warn('Backend match start fallback:', err.message);
      const civKeys = Object.keys(CIV_META).filter(c => c !== playerCiv);
      state.opponentCiv = civKeys[Math.floor(Math.random() * civKeys.length)] || 'french';
      state.matchId = 'offline_match_' + Date.now();
    }

    startMatchClock();
    renderSingleAgeView(1);
    safePlaySound('playWarHorn');
  }

  function randomizeRival() {
    recordPlayerAction();
    const civKeys = Object.keys(CIV_META).filter(c => c !== state.playerCiv);
    const randomRival = civKeys[Math.floor(Math.random() * civKeys.length)] || 'french';
    state.opponentCiv = randomRival;
    updateMatchBadges();
    safePlaySound('playClash');
  }

  async function evaluateOrders() {
    recordPlayerAction();
    safePlaySound('playClash');

    const villagerSplit = {
      food: parseInt(DOM.villsFood.value, 10) || 0,
      wood: parseInt(DOM.villsWood.value, 10) || 0,
      gold: parseInt(DOM.villsGold.value, 10) || 0,
      stone: parseInt(DOM.villsStone.value, 10) || 0
    };

    const payload = {
      matchId: state.matchId,
      age: state.currentAge,
      playerCiv: state.playerCiv,
      opponentCiv: state.opponentCiv,
      units: Array.from(state.selectedUnits),
      buildings: Array.from(state.selectedBuildings),
      upgrades: Array.from(state.selectedUpgrades),
      villagerSplit,
      destroyFocus: state.selectedFocus,
      apm: state.currentApm,
      rushCrushTarget: {
        destroyed: state.destroyedBuildingsCount > 0,
        count: state.destroyedBuildingsCount
      }
    };

    let evaluationResult = null;
    try {
      evaluationResult = await apiFetch('api/evaluate', {
        method: 'POST',
        body: JSON.stringify(payload)
      });
    } catch (err) {
      console.warn('Backend evaluate fallback to local algorithm:', err.message);
      evaluationResult = computeLocalEvaluation(payload);
    }

    renderEvaluationModal(evaluationResult);
  }

  function computeLocalEvaluation(p) {
    const cfg = AGE_CONFIGS[p.age] || AGE_CONFIGS[1];
    let score = 50;

    const foodDelta = Math.abs(p.villagerSplit.food - cfg.eco.food);
    const woodDelta = Math.abs(p.villagerSplit.wood - cfg.eco.wood);
    const goldDelta = Math.abs(p.villagerSplit.gold - cfg.eco.gold);
    const ecoError = foodDelta + woodDelta + goldDelta;
    if (ecoError <= 4) score += 25;
    else if (ecoError <= 10) score += 15;

    if (p.units.length >= 2) score += 15;
    if (p.buildings.length >= 2) score += 10;
    if (p.rushCrushTarget && p.rushCrushTarget.destroyed) score += 10;

    score = Math.min(100, Math.max(20, score));
    const nextAge = p.age < 4 ? p.age + 1 : null;

    return {
      score,
      maxScore: 100,
      totalMatchScore: state.totalScore + score,
      feedback: [
        `✓ Age ${p.age} tactical deployment engaged against ${state.opponentCiv.toUpperCase()}.`,
        score >= 75 ? '★ Superior counter composition, villager macro and siege assault!' : '⚠️ Villager split was slightly off ideal timing.'
      ],
      optimalRecommendation: {
        villagers: cfg.eco,
        units: cfg.defaultUnits.map(u => u.id),
        focus: cfg.defaultFocus[0].title
      },
      nextAge,
      victorySummary: nextAge === null ? {
        result: score >= 60 ? 'Victory' : 'Defeat',
        title: score >= 60 ? 'Imperial Conquest' : 'Tactical Withdrawal',
        finalScore: state.totalScore + score,
        details: 'You completed all 4 Ages of combat simulation!'
      } : null
    };
  }

  function renderEvaluationModal(evalData) {
    const ageScore = evalData.score || 75;
    state.scoresByAge[state.currentAge] = ageScore;
    state.totalScore = evalData.totalMatchScore || (state.totalScore + ageScore);

    if (DOM.totalScoreBadge) {
      DOM.totalScoreBadge.textContent = `${state.totalScore} pts`;
    }

    if (DOM.evalScoreText) {
      DOM.evalScoreText.textContent = `${ageScore}%`;
    }

    if (DOM.evalHeadline) {
      if (ageScore >= 80) DOM.evalHeadline.textContent = 'Devastating Strategic Execution!';
      else if (ageScore >= 60) DOM.evalHeadline.textContent = 'Commanding Tactical Victory!';
      else DOM.evalHeadline.textContent = 'Hard-Fought Tactical Resistance!';
    }

    if (DOM.evalSubhead) {
      DOM.evalSubhead.textContent = `Matchup analysis against ${state.opponentCiv.toUpperCase()} in Age ${state.currentAge}.`;
    }

    if (DOM.evalOptimalBreakdown) {
      const opt = evalData.optimalRecommendation || {};
      const v = opt.villagers || { food: 0, wood: 0, gold: 0, stone: 0 };
      DOM.evalOptimalBreakdown.innerHTML = `
        <p><strong>Ideal Villager Split:</strong> ${v.food} Food / ${v.wood} Wood / ${v.gold} Gold / ${v.stone} Stone</p>
        <p><strong>Recommended Counters:</strong> ${(opt.units || []).join(', ') || 'Spearmen / Archers'}</p>
        <p><strong>Tactical Focus:</strong> ${opt.focus || 'Economy choke on opponent gold'}</p>
      `;
    }

    if (DOM.evalFeedbackList) {
      DOM.evalFeedbackList.innerHTML = '';
      (evalData.feedback || []).forEach(item => {
        const li = document.createElement('li');
        li.className = item.includes('⚠️') ? 'feedback-item warning' : 'feedback-item positive';
        li.textContent = item;
        DOM.evalFeedbackList.appendChild(li);
      });
    }

    if (DOM.btnNextAge) {
      if (evalData.victorySummary || state.currentAge >= 4) {
        DOM.btnNextAge.innerHTML = '<span class="crest-emoji">🏆</span> Grand Imperial Victory';
      } else {
        DOM.btnNextAge.innerHTML = `<span class="crest-emoji">👑</span> Advance to Age ${state.currentAge + 1}`;
      }
    }

    if (DOM.modalOverlay) DOM.modalOverlay.classList.remove('hidden');
    if (DOM.evaluationModal) DOM.evaluationModal.classList.remove('hidden');

    safePlaySound('playEvaluate', ageScore);
  }

  function advanceToNextAge() {
    if (DOM.evaluationModal) DOM.evaluationModal.classList.add('hidden');

    if (state.currentAge >= 4) {
      openFlashcardsModal();
      return;
    }

    const nextAge = state.currentAge + 1;
    renderSingleAgeView(nextAge);

    if (DOM.modalOverlay) DOM.modalOverlay.classList.add('hidden');
    safePlaySound('playWarHorn');
  }

  // -------------------------------------------------------------
  // Flashcards & Modals
  // -------------------------------------------------------------
  function openFlashcardsModal() {
    if (DOM.evaluationModal) DOM.evaluationModal.classList.add('hidden');
    if (DOM.modalOverlay) DOM.modalOverlay.classList.remove('hidden');
    if (DOM.flashcardModal) DOM.flashcardModal.classList.remove('hidden');

    renderFlashcard(state.currentFlashcardIndex);
    safePlaySound('playSelect');
  }

  function closeFlashcardsModal() {
    if (DOM.flashcardModal) DOM.flashcardModal.classList.add('hidden');
    if (DOM.modalOverlay) DOM.modalOverlay.classList.add('hidden');
  }

  function renderFlashcard(index) {
    const total = state.flashcards.length;
    const current = state.flashcards[index % total];

    if (DOM.activeFlashcard) {
      DOM.activeFlashcard.classList.remove('flipped');
    }

    if (DOM.flashcardQuestion) {
      DOM.flashcardQuestion.textContent = current.question;
    }

    if (DOM.flashcardAnswer) {
      DOM.flashcardAnswer.textContent = current.answer;
    }

    const tipEl = document.querySelector('.flashcard-tip');
    if (tipEl) {
      tipEl.textContent = current.tip;
    }

    if (DOM.flashcardCounter) {
      DOM.flashcardCounter.textContent = `Card ${(index % total) + 1} of ${total}`;
    }
  }

  function nextFlashcard() {
    state.currentFlashcardIndex = (state.currentFlashcardIndex + 1) % state.flashcards.length;
    renderFlashcard(state.currentFlashcardIndex);
    safePlaySound('playCardFlip');
  }

  function toggleCardFlip() {
    if (DOM.activeFlashcard) {
      DOM.activeFlashcard.classList.toggle('flipped');
      safePlaySound('playCardFlip');
    }
  }

  function toggleAudio() {
    if (window.AoEAudio) {
      state.isMuted = window.AoEAudio.toggleMute();
      if (DOM.soundToggleBtn) {
        const textSpan = DOM.soundToggleBtn.querySelector('.btn-text');
        const iconSpan = DOM.soundToggleBtn.querySelector('.btn-icon');
        if (state.isMuted) {
          if (textSpan) textSpan.textContent = 'Audio: OFF';
          if (iconSpan) iconSpan.textContent = '🔇';
        } else {
          if (textSpan) textSpan.textContent = 'Audio: ON';
          if (iconSpan) iconSpan.textContent = '🔊';
        }
      }
    }
  }

  // -------------------------------------------------------------
  // Initialization & Event Attachments
  // -------------------------------------------------------------
  function attachEventListeners() {
    if (DOM.btnStartMatch) {
      DOM.btnStartMatch.addEventListener('click', startMatch);
    }

    if (DOM.btnRandomOpponent) {
      DOM.btnRandomOpponent.addEventListener('click', randomizeRival);
    }

    if (DOM.soundToggleBtn) {
      DOM.soundToggleBtn.addEventListener('click', toggleAudio);
    }

    // Single-Age Header Navigation
    if (DOM.btnPrevAge) {
      DOM.btnPrevAge.addEventListener('click', () => {
        if (state.currentAge > 1) {
          renderSingleAgeView(state.currentAge - 1);
        }
      });
    }

    if (DOM.btnNextAgeNav) {
      DOM.btnNextAgeNav.addEventListener('click', () => {
        if (state.currentAge < 4) {
          renderSingleAgeView(state.currentAge + 1);
        }
      });
    }

    // Stepper dots in Single-Age Header
    document.querySelectorAll('.age-dot').forEach(dot => {
      dot.addEventListener('click', () => {
        const dotAge = parseInt(dot.dataset.age, 10);
        if (dotAge <= Math.max(state.currentAge, state.unlockedMaxAge)) {
          renderSingleAgeView(dotAge);
        }
      });
    });

    if (DOM.btnLockInAgeChoices) {
      DOM.btnLockInAgeChoices.addEventListener('click', evaluateOrders);
    }

    if (DOM.btnNextAge) {
      DOM.btnNextAge.addEventListener('click', advanceToNextAge);
    }

    if (DOM.btnOpenFlashcards) {
      DOM.btnOpenFlashcards.addEventListener('click', openFlashcardsModal);
    }

    if (DOM.btnNextFlashcard) {
      DOM.btnNextFlashcard.addEventListener('click', nextFlashcard);
    }

    if (DOM.btnCloseFlashcards) {
      DOM.btnCloseFlashcards.addEventListener('click', closeFlashcardsModal);
    }

    if (DOM.activeFlashcard) {
      DOM.activeFlashcard.addEventListener('click', toggleCardFlip);
      DOM.activeFlashcard.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleCardFlip();
        }
      });
    }

    if (DOM.modalOverlay) {
      DOM.modalOverlay.addEventListener('click', () => {
        if (DOM.flashcardModal && !DOM.flashcardModal.classList.contains('hidden')) {
          closeFlashcardsModal();
        }
      });
    }

    if (DOM.btnAssaultBuilding) {
      DOM.btnAssaultBuilding.addEventListener('click', launchFullSiegeRush);
    }
    if (DOM.btnRallySquad) {
      DOM.btnRallySquad.addEventListener('click', rallyMarchingSquads);
    }
    if (DOM.btnRepairDefenses) {
      DOM.btnRepairDefenses.addEventListener('click', fortifyFieldWorks);
    }

    [DOM.postureAssault, DOM.postureStandGround, DOM.postureRaid].forEach(chip => {
      if (chip) {
        chip.addEventListener('click', () => {
          recordPlayerAction();
          document.querySelectorAll('.posture-chip').forEach(c => c.classList.remove('active'));
          chip.classList.add('active');
          state.tacticalPosture = chip.id.replace('posture', '').toLowerCase();
          safePlaySound('playSelect');
          appendCombatLog(`🚩 Tactical Posture shifted to ${chip.textContent}.`, 'log-info');
        });
      }
    });

    document.querySelectorAll('.btn-step').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.target;
        const delta = btn.classList.contains('btn-plus') ? 1 : -1;
        handleVillagerStep(targetId, delta);
      });
    });

    document.querySelectorAll('.timeline-step').forEach(step => {
      step.addEventListener('click', () => {
        const ageClicked = parseInt(step.dataset.age, 10);
        if (ageClicked <= Math.max(state.currentAge, state.unlockedMaxAge)) {
          renderSingleAgeView(ageClicked);
        }
      });
    });

    // Hotkey grid click triggers
    document.querySelectorAll('.hotkey-badge').forEach(badge => {
      badge.addEventListener('click', () => {
        const combo = badge.dataset.keyCode;
        if (combo) {
          const action = resolveHotkeyCombo(combo);
          if (action) {
            executeHotkeyAction(action, combo);
          }
        }
      });
    });

    initSiegeArena();
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', () => {
    initDOM();
    attachEventListeners();
    setupDragAndDrop();
    setupHotkeyListener();
    startMatchClock();
    fetchHotkeysCatalog();
    renderSingleAgeView(1);
    updateVillagerEcoUI();
  });

  // Export State and Controller for Testing & Extensibility
  window.AoETrainer = {
    state,
    startMatch,
    handleBuildingCrush,
    renderSingleAgeView,
    loadAgeStage: renderSingleAgeView,
    renderBuildingsForAge,
    deployItemToZone,
    spawnResourceParticle,
    triggerSquadAttackFlourish,
    renderBattlefieldSquads,
    launchFullSiegeRush,
    rallyMarchingSquads,
    evaluateOrders,
    advanceToNextAge,
    openFlashcardsModal,
    nextFlashcard,
    toggleAudio
  };

})();
