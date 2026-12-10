/**
 * AoE4 Strategic Matchup Trainer - Game Client Controller & Decision Engine
 * Controls:
 *  - Civilization rosters & matchup initialization
 *  - Dynamic unit, building, and upgrade tactical catalogs
 *  - Villager economic steppers with auto-percentages and target caps
 *  - Interactive card toggles for unit comps, landmarks, and assault focus
 *  - Interactive Building Crush Engine (POST api/siege/resolve & POST api/match/rush-crush) with health bar tracking
 *  - Animated Marching Army Squads & weapon flourish combat states
 *  - Floating Resource Flow particle animations (+Wood, +Gold, +Stone)
 *  - Procedural Web Audio integration (siege impacts, crumbling masonry, resource chimes)
 *  - Tactical evaluation submission (POST api/evaluate) with feedback breakdown
 *  - 4-Age progression timeline synchronization and multi-age stage switching
 *  - 3D strategy flashcard memory loop with flip animations
 *  - High score tally and leaderboard retrieval
 *  - Strictly relative api requests (e.g., fetch('api/...')) for subpath safety
 */

(function () {
  'use strict';

  // Application State
  const state = {
    matchId: null,
    playerCiv: 'english',
    opponentCiv: 'french',
    difficulty: 'normal',
    currentAge: 1,
    unlockedMaxAge: 1,
    totalScore: 0,
    scoresByAge: {},
    isMuted: false,
    selectedUnits: new Set(),
    selectedBuildings: new Set(),
    selectedUpgrades: new Set(),
    selectedFocus: null,
    destroyedBuildingsCount: 0,
    rubbleLoot: { wood: 0, gold: 0, stone: 0 },
    activeBuildings: {},
    stagesData: {},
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

  // Preset Age Eco Targets and Catalog Seed Data for Offline / Fallback
  const AGE_CONFIGS = {
    1: {
      title: 'Dark Age',
      targetCap: '15-20',
      eco: { food: 10, wood: 4, gold: 2, stone: 0 },
      threat: 'Scouting phase. Watch for early harass and secure sheep & gold perimeter.',
      counterTip: 'Allocate 60%+ to Food for rapid Age II landmark construction.',
      defaultUnits: [
        { id: 'scout', name: 'Scout Recon', desc: 'Gathers sheep and locates opponent gold veins.', tag: 'Reconnaissance', crest: '🔭', defaultSelected: true },
        { id: 'spearman', name: 'Dark Age Spearman', desc: 'Prevents cheese rushes and guards resource nodes.', tag: 'Anti-Rush', crest: '🗡️', defaultSelected: false }
      ],
      defaultBuildings: [
        { id: 'mill', name: 'Mill & Farms', desc: 'Efficient sheep and berry food drop-off.', tag: 'Eco Anchor', crest: '🌾', defaultSelected: true },
        { id: 'mining_camp', name: 'Mining Camp', desc: 'Secure the 200 gold required for Age II.', tag: 'Age-Up Tech', crest: '🪙', defaultSelected: true },
        { id: 'outpost', name: 'Defensive Outpost', desc: 'Vision and emergency bunker against scouts.', tag: 'Defense', crest: '🏰', defaultSelected: false }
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
      title: 'Feudal Age',
      targetCap: '30-40',
      eco: { food: 16, wood: 12, gold: 6, stone: 0 },
      threat: 'Rival military production online. Expect cavalry or archer harass.',
      counterTip: 'Establish a frontline counter unit (Spearman vs Knight, Horseman vs Archer).',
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
      title: 'Castle Age',
      targetCap: '60-80',
      eco: { food: 30, wood: 22, gold: 18, stone: 8 },
      threat: 'Armored Knights, Crossbows, and Mangonels taking the field. Relic contest heated.',
      counterTip: 'Deploy Crossbows vs heavy armor and Springalds to destroy enemy Mangonels.',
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
      title: 'Imperial Age',
      targetCap: '100-120',
      eco: { food: 46, wood: 32, gold: 28, stone: 14 },
      threat: 'Full gunpowder weaponry, Bombards, Culverins, and colossal Elite armies.',
      counterTip: 'Deploy Culverin anti-siege and utilize University Chemistry for maximum DPS.',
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

  // Stage Building Templates for Dynamic Age Rendering
  const STAGE_BUILDING_PRESETS = {
    1: [
      { id: 'b_outpost', name: 'Forward Wood Outpost', maxHp: 1000, armor: 20, woodDrop: 75, goldDrop: 50, stoneDrop: 25, badge: 'OUTPOST', svgClass: 'building-outpost', actionText: 'Bombard Outpost', actionIcon: '🔥' },
      { id: 'b_gate', name: 'Palisade Frontier Gate', maxHp: 1250, armor: 25, woodDrop: 100, goldDrop: 40, stoneDrop: 20, badge: 'GATEWAY', svgClass: 'building-outpost', actionText: 'Torch Gate', actionIcon: '🪵' }
    ],
    2: [
      { id: 'b_outpost', name: 'Arrowslit Outpost', maxHp: 1200, armor: 25, woodDrop: 100, goldDrop: 60, stoneDrop: 30, badge: 'OUTPOST', svgClass: 'building-outpost', actionText: 'Bombard Outpost', actionIcon: '🔥' },
      { id: 'b_stables', name: 'Royal Stables', maxHp: 1800, armor: 35, woodDrop: 150, goldDrop: 100, stoneDrop: 50, badge: 'PRODUCTION', svgClass: 'building-stables', actionText: 'Ram Stables', actionIcon: '🔥' },
      { id: 'b_tc', name: 'Feudal Town Center', maxHp: 2400, armor: 40, woodDrop: 180, goldDrop: 120, stoneDrop: 80, badge: 'TOWN CENTER', svgClass: 'building-stables', actionText: 'Assault Center', actionIcon: '⚔️' }
    ],
    3: [
      { id: 'b_stables', name: 'Armory Workshop', maxHp: 2000, armor: 40, woodDrop: 160, goldDrop: 120, stoneDrop: 60, badge: 'PRODUCTION', svgClass: 'building-stables', actionText: 'Ram Workshop', actionIcon: '🔥' },
      { id: 'b_keep', name: 'Imperial Keep', maxHp: 3000, armor: 50, woodDrop: 200, goldDrop: 200, stoneDrop: 150, badge: 'FORTRESS', svgClass: 'building-keep', actionText: 'Trebuchet Keep', actionIcon: '💣' },
      { id: 'b_citadel_tc', name: 'Citadel Bastion TC', maxHp: 3500, armor: 55, woodDrop: 220, goldDrop: 180, stoneDrop: 140, badge: 'HEADQUARTERS', svgClass: 'building-keep', actionText: 'Breach Bastion', actionIcon: '⚙️' }
    ],
    4: [
      { id: 'b_keep', name: 'Spasskaya Bastion Keep', maxHp: 4000, armor: 60, woodDrop: 250, goldDrop: 250, stoneDrop: 200, badge: 'FORTRESS', svgClass: 'building-keep', actionText: 'Bombard Keep', actionIcon: '💣' },
      { id: 'b_wonder', name: 'Wonder of the World', maxHp: 5000, armor: 70, woodDrop: 400, goldDrop: 400, stoneDrop: 300, badge: 'WONDER', svgClass: 'building-keep', actionText: 'Annihilate Wonder', actionIcon: '💥' }
    ]
  };

  // SVG Markup Templates for Building Archetypes
  function getBuildingSvgMarkup(svgClass) {
    if (svgClass.includes('stables')) {
      return `
        <svg class="building-svg ${svgClass}" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="stablesWallGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#b88a2a"/>
              <stop offset="50%" stop-color="#e3d2b2"/>
              <stop offset="100%" stop-color="#8c671b"/>
            </linearGradient>
            <linearGradient id="thatchRoofGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#c99738"/>
              <stop offset="100%" stop-color="#735017"/>
            </linearGradient>
          </defs>
          <rect x="10" y="85" width="80" height="25" rx="2" fill="#524a42" stroke="#2a1f14" stroke-width="1.5"/>
          <rect x="15" y="45" width="70" height="42" fill="url(#stablesWallGrad)" stroke="#4a2e12" stroke-width="1.5"/>
          <path d="M 38 87 L 38 58 Q 50 50 62 58 L 62 87 Z" fill="#38210d" stroke="#dfad36" stroke-width="1.5"/>
          <line x1="38" y1="87" x2="62" y2="58" stroke="#dfad36" stroke-width="1"/>
          <line x1="62" y1="87" x2="38" y2="58" stroke="#dfad36" stroke-width="1"/>
          <polygon points="5,48 50,15 95,48" fill="url(#thatchRoofGrad)" stroke="#ffe599" stroke-width="1.5"/>
          <rect x="20" y="55" width="10" height="12" fill="#130f0c" stroke="#4a2e12"/>
          <rect x="70" y="55" width="10" height="12" fill="#130f0c" stroke="#4a2e12"/>
          <circle cx="50" cy="36" r="7" fill="#ad2024" stroke="#dfad36" stroke-width="1"/>
          <text x="50" y="40" font-size="9" text-anchor="middle" fill="#fff">🐎</text>
        </svg>
      `;
    }

    if (svgClass.includes('keep') || svgClass.includes('wonder')) {
      return `
        <svg class="building-svg ${svgClass}" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">
          <defs>
            <linearGradient id="keepStoneGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stop-color="#4a4f56"/>
              <stop offset="50%" stop-color="#8c959f"/>
              <stop offset="100%" stop-color="#3a3e43"/>
            </linearGradient>
            <linearGradient id="keepRoofGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stop-color="#1d4b73"/>
              <stop offset="100%" stop-color="#0e263c"/>
            </linearGradient>
          </defs>
          <rect x="24" y="32" width="52" height="78" fill="url(#keepStoneGrad)" stroke="#1a1c1e" stroke-width="2"/>
          <rect x="10" y="44" width="20" height="66" fill="url(#keepStoneGrad)" stroke="#1a1c1e" stroke-width="1.5"/>
          <polygon points="8,44 20,24 32,44" fill="url(#keepRoofGrad)" stroke="#dfad36" stroke-width="1"/>
          <rect x="70" y="44" width="20" height="66" fill="url(#keepStoneGrad)" stroke="#1a1c1e" stroke-width="1.5"/>
          <polygon points="68,44 80,24 92,44" fill="url(#keepRoofGrad)" stroke="#dfad36" stroke-width="1"/>
          <polygon points="20,32 50,8 80,32" fill="url(#keepRoofGrad)" stroke="#dfad36" stroke-width="2"/>
          <rect x="42" y="80" width="16" height="30" rx="2" fill="#130f0c" stroke="#b88a2a" stroke-width="2"/>
          <rect x="48" y="42" width="4" height="12" fill="#130f0c"/>
          <rect x="48" y="60" width="4" height="12" fill="#130f0c"/>
          <rect x="18" y="60" width="4" height="10" fill="#130f0c"/>
          <rect x="78" y="60" width="4" height="10" fill="#130f0c"/>
        </svg>
      `;
    }

    // Default Outpost / Watchtower SVG
    return `
      <svg class="building-svg ${svgClass}" viewBox="0 0 100 120" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="outpostWoodGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stop-color="#8b5a2b"/>
            <stop offset="100%" stop-color="#4a2e12"/>
          </linearGradient>
          <linearGradient id="roofSlateGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stop-color="#ad2024"/>
            <stop offset="100%" stop-color="#5a0b0d"/>
          </linearGradient>
        </defs>
        <rect x="25" y="45" width="8" height="65" fill="url(#outpostWoodGrad)" stroke="#2b1a09" stroke-width="1.5"/>
        <rect x="67" y="45" width="8" height="65" fill="url(#outpostWoodGrad)" stroke="#2b1a09" stroke-width="1.5"/>
        <line x1="25" y1="50" x2="75" y2="100" stroke="#3d220a" stroke-width="3"/>
        <line x1="25" y1="100" x2="75" y2="50" stroke="#3d220a" stroke-width="3"/>
        <rect x="18" y="25" width="64" height="25" rx="3" fill="#6d461e" stroke="#dfad36" stroke-width="1.5"/>
        <rect x="18" y="16" width="10" height="10" fill="#4a2e12"/>
        <rect x="36" y="16" width="10" height="10" fill="#4a2e12"/>
        <rect x="54" y="16" width="10" height="10" fill="#4a2e12"/>
        <rect x="72" y="16" width="10" height="10" fill="#4a2e12"/>
        <polygon points="12,18 50,0 88,18" fill="url(#roofSlateGrad)" stroke="#dfad36" stroke-width="1.5"/>
        <rect x="47" y="28" width="6" height="14" rx="2" fill="#130f0c" stroke="#dfad36" stroke-width="1"/>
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

    DOM.matchBanner = document.getElementById('matchBanner');
    DOM.playerCivBadge = document.getElementById('playerCivBadge');
    DOM.opponentCivBadge = document.getElementById('opponentCivBadge');
    DOM.currentAgeDisplay = document.getElementById('currentAgeDisplay');

    DOM.ageNavTimeline = document.getElementById('ageNavTimeline');
    DOM.timelineAge1 = document.getElementById('timelineAge1');
    DOM.timelineAge2 = document.getElementById('timelineAge2');
    DOM.timelineAge3 = document.getElementById('timelineAge3');
    DOM.timelineAge4 = document.getElementById('timelineAge4');

    // Siege Crush Arena Elements
    DOM.siegeArena = document.getElementById('siegeArena');
    DOM.crushStatusBanner = document.getElementById('crushStatusBanner');
    DOM.armySquadContainer = document.getElementById('armySquadContainer');
    DOM.buildingCrushGallery = document.getElementById('buildingCrushGallery');
    DOM.resourceFlowContainer = document.getElementById('resourceFlowContainer');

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

  // Safe Relative Fetch Helper (Never use leading slashes for subpath safety)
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

  // Spawn Floating Resource Particles (+150 Wood, +100 Gold, etc.)
  function spawnResourceParticle(text, x, y, icon = '🪙') {
    const container = DOM.resourceFlowContainer || document.body;
    const particle = document.createElement('div');
    particle.className = 'floating-res-particle';
    particle.innerHTML = `<span>${icon}</span> <span>${text}</span>`;

    // Position at given coordinates or center of viewport
    const leftPos = typeof x === 'number' ? Math.max(40, Math.min(window.innerWidth - 140, x)) : window.innerWidth / 2;
    const topPos = typeof y === 'number' ? Math.max(60, Math.min(window.innerHeight - 80, y)) : window.innerHeight / 2;

    particle.style.left = `${leftPos}px`;
    particle.style.top = `${topPos}px`;

    container.appendChild(particle);

    // Auto cleanup after animation ends (1.8s)
    setTimeout(() => {
      if (particle.parentNode) {
        particle.parentNode.removeChild(particle);
      }
    }, 1800);
  }

  // Trigger Army Squad Flourish Animation during assault
  function triggerSquadAttackFlourish() {
    if (!DOM.armySquadContainer) return;
    const units = DOM.armySquadContainer.querySelectorAll('.squad-unit');
    units.forEach((u, idx) => {
      setTimeout(() => {
        u.classList.add('squad-attacking');
        setTimeout(() => u.classList.remove('squad-attacking'), 700);
      }, idx * 100);
    });
  }

  // Interactive Building Crush Handler (Uses POST api/siege/resolve with fallback to api/match/rush-crush)
  async function handleBuildingCrush(buildingCardElement, event) {
    if (!buildingCardElement || buildingCardElement.classList.contains('building-destroyed')) {
      return;
    }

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

    // Trigger visual squad attack flourish and weapon sounds
    triggerSquadAttackFlourish();
    safePlaySound('playCrushImpact', 1.0);

    // Add immediate impact shake class
    buildingCardElement.classList.remove('crush-impact');
    // Force reflow to re-trigger animation
    void buildingCardElement.offsetWidth;
    buildingCardElement.classList.add('crush-impact');

    // Determine attacking squad from selected state or fallback
    const squadUnits = state.selectedUnits.size > 0
      ? Array.from(state.selectedUnits).map(u => ({ unitType: u, count: 8 }))
      : [{ unitType: 'spearman', count: 12 }];

    const siegeEngine = state.currentAge >= 4
      ? 'bombard'
      : (state.currentAge >= 3 ? 'trebuchet' : (state.currentAge >= 2 ? 'battering_ram' : null));

    let combatResult = null;

    // Try primary POST api/siege/resolve endpoint
    try {
      const resolvePayload = {
        matchId: state.matchId,
        age: state.currentAge,
        targetBuildingId: bId,
        squadComposition: squadUnits,
        siegeWeapon: siegeEngine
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
      console.warn('api/siege/resolve error, trying api/match/rush-crush:', err1.message);
      try {
        const rushPayload = {
          matchId: state.matchId,
          age: state.currentAge,
          targetBuildingId: bId.replace(/^b_/, ''),
          attackingSquad: squadUnits[0] || { unitType: 'spearman', count: 10 },
          siegeWeapon: siegeEngine
        };
        const rushRes = await apiFetch('api/match/rush-crush', {
          method: 'POST',
          body: JSON.stringify(rushPayload)
        });
        combatResult = {
          damageDealt: rushRes.damageDealt,
          buildingDestroyed: rushRes.buildingDestroyed,
          remainingHp: rushRes.remainingHp,
          maxHp: rushRes.maxHp,
          rubbleDrop: rushRes.rubbleDrop,
          feedback: rushRes.feedback
        };
      } catch (err2) {
        console.warn('Backend rush-crush failed, executing client-side simulation:', err2.message);
        const baseDmg = siegeEngine ? 650 : 350;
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
    }

    // Update building local state
    bState.hp = combatResult.remainingHp;
    bState.destroyed = combatResult.buildingDestroyed;
    buildingCardElement.dataset.hp = bState.hp;

    // Update HP Bar and Fill
    const hpFill = buildingCardElement.querySelector('.hp-fill');
    const hpText = buildingCardElement.querySelector('.hp-text');
    const hpPercent = Math.max(0, Math.round((bState.hp / bState.maxHp) * 100));

    if (hpFill) {
      hpFill.style.width = `${hpPercent}%`;
      hpFill.classList.remove('hp-warning', 'hp-critical');
      if (hpPercent <= 25) {
        hpFill.classList.add('hp-critical');
      } else if (hpPercent <= 55) {
        hpFill.classList.add('hp-warning');
      }
    }

    if (hpText) {
      hpText.textContent = `${bState.hp} / ${bState.maxHp} HP`;
    }

    // Spawn floating resource particles at click coordinates or building card center
    const rect = buildingCardElement.getBoundingClientRect();
    const clickX = (event && event.clientX) || (rect.left + rect.width / 2);
    const clickY = (event && event.clientY) || (rect.top + rect.height / 3);

    const loot = combatResult.rubbleDrop || {};
    if (loot.wood > 0) spawnResourceParticle(`+${loot.wood} Wood`, clickX - 40, clickY - 20, '🪵');
    if (loot.gold > 0) setTimeout(() => spawnResourceParticle(`+${loot.gold} Gold`, clickX + 30, clickY - 50, '🪙'), 150);
    if (loot.stone > 0) setTimeout(() => spawnResourceParticle(`+${loot.stone} Stone`, clickX - 10, clickY - 80, '🪨'), 300);

    safePlaySound('playResourceCollect');

    // Update total score and status banner
    state.totalScore += Math.round(combatResult.damageDealt / 10);
    if (DOM.totalScoreBadge) {
      DOM.totalScoreBadge.textContent = `${state.totalScore} pts`;
    }

    if (DOM.crushStatusBanner) {
      const bannerText = DOM.crushStatusBanner.querySelector('.banner-text');
      if (bannerText) {
        bannerText.textContent = combatResult.feedback || `Assault landed! ${combatResult.damageDealt} damage dealt.`;
      }
    }

    // If destroyed, trigger building collapse animations and sound
    if (bState.destroyed) {
      buildingCardElement.classList.add('building-destroyed');
      const actionBtn = buildingCardElement.querySelector('.btn-crush-action');
      if (actionBtn) {
        actionBtn.disabled = true;
        actionBtn.innerHTML = '<span>💥</span> Razed to Rubble';
      }

      state.destroyedBuildingsCount += 1;
      safePlaySound('playBuildingCollapse');

      // Triumphant notification
      setTimeout(() => {
        spawnResourceParticle(`🏆 Objective Cleared! +500 PTS`, clickX, clickY - 110, '👑');
      }, 450);
    }
  }

  // Setup Siege Arena Building Card Listeners
  function initSiegeArena() {
    if (!DOM.buildingCrushGallery) return;

    const cards = DOM.buildingCrushGallery.querySelectorAll('.crush-target-card');
    cards.forEach(card => {
      // Click on entire card
      card.addEventListener('click', (e) => {
        handleBuildingCrush(card, e);
      });

      // Keyboard accessibility (Enter / Space)
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleBuildingCrush(card, null);
        }
      });

      // Click on inner action button
      const btn = card.querySelector('.btn-crush-action');
      if (btn) {
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          handleBuildingCrush(card, e);
        });
      }
    });
  }

  // Dynamic Building Renderer for Staged Multi-Age Scenarios
  function renderBuildingsForAge(age) {
    if (!DOM.buildingCrushGallery) return;

    const presetList = STAGE_BUILDING_PRESETS[age] || STAGE_BUILDING_PRESETS[1];
    DOM.buildingCrushGallery.innerHTML = '';
    state.activeBuildings = {};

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
      card.className = 'crush-target-card';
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
        <div class="building-badge-pill">${b.badge}</div>
        <div class="building-svg-wrapper">
          ${getBuildingSvgMarkup(b.svgClass)}
          <div class="rubble-blast-emitter"></div>
        </div>
        <div class="building-info">
          <h4 class="building-name">${b.name}</h4>
          <div class="building-stat-row">
            <span class="stat-armor">🛡️ Armor: ${b.armor}</span>
            <span class="stat-loot">🪙 Loot: ${b.woodDrop + b.goldDrop + b.stoneDrop} Res</span>
          </div>
          <div class="hp-bar-wrapper">
            <div class="hp-bar">
              <div class="hp-fill" style="width: 100%;"></div>
            </div>
            <span class="hp-text">${b.maxHp} / ${b.maxHp} HP</span>
          </div>
        </div>
        <button type="button" class="btn-royal btn-sm btn-crush-action">
          <span>${b.actionIcon}</span> ${b.actionText}
        </button>
      `;

      DOM.buildingCrushGallery.appendChild(card);
    });

    if (DOM.crushStatusBanner) {
      const bannerText = DOM.crushStatusBanner.querySelector('.banner-text');
      if (bannerText) {
        bannerText.textContent = `Age ${age} Siege Targets deployed. Direct your squad to bombard opposing structures!`;
      }
    }

    initSiegeArena();
  }

  // Reset Siege Arena Buildings for a new match or stage
  function resetSiegeArena(age = 1) {
    renderBuildingsForAge(age);
  }

  // Villager Eco Math & Stepper Logic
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

  // Civ Details & Shield Badges
  const CIV_META = {
    english: { name: 'English', crest: '🦁', archetype: 'Defensive / Archer Mass' },
    french: { name: 'French', crest: '⚜️', archetype: 'Royal Knight Aggression' },
    hre: { name: 'Holy Roman Empire', crest: '🦅', archetype: 'Relic Inspiration & Armor' },
    mongols: { name: 'Mongols', crest: '🐎', archetype: 'Nomadic Yam Harass' },
    rus: { name: 'Rus', crest: '🐻', archetype: 'Hunting Bounties & Streltsy' },
    abbasid: { name: 'Abbasid Dynasty', crest: '🌙', archetype: 'Golden Age Eco & Camels' },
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
      DOM.currentAgeDisplay.textContent = `Age ${state.currentAge} - ${ageCfg.title}`;
    }
  }

  // Populate Tactical Boards for Current Age
  function populateAgeDecisions(age) {
    const cfg = AGE_CONFIGS[age] || AGE_CONFIGS[1];

    // Reset Sets
    state.selectedUnits.clear();
    state.selectedBuildings.clear();
    state.selectedUpgrades.clear();
    state.selectedFocus = null;

    // Villager defaults for this age
    if (DOM.villsFood) DOM.villsFood.value = cfg.eco.food;
    if (DOM.villsWood) DOM.villsWood.value = cfg.eco.wood;
    if (DOM.villsGold) DOM.villsGold.value = cfg.eco.gold;
    if (DOM.villsStone) DOM.villsStone.value = cfg.eco.stone;
    if (DOM.targetEcoCap) DOM.targetEcoCap.textContent = `Target Cap: ${cfg.targetCap}`;
    updateVillagerEcoUI();

    // Scout Intel Box
    if (DOM.intelThreatText) DOM.intelThreatText.textContent = cfg.threat;
    if (DOM.intelCounterAdvice) DOM.intelCounterAdvice.textContent = cfg.counterTip;

    // Unit Board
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
        card.addEventListener('click', () => toggleCardSelection(card, state.selectedUnits, u.id));
        DOM.unitSelectionBoard.appendChild(card);
      });
    }

    // Building Board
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
        card.addEventListener('click', () => toggleCardSelection(card, state.selectedBuildings, b.id));
        DOM.buildingSelectionBoard.appendChild(card);
      });
    }

    // Upgrade Board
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
        card.addEventListener('click', () => toggleCardSelection(card, state.selectedUpgrades, upg.id));
        DOM.upgradeSelectionBoard.appendChild(card);
      });
    }

    // Focus Board (Single selection)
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
          DOM.destroyFocusBoard.querySelectorAll('.choice-card').forEach(c => c.classList.remove('selected'));
          card.classList.add('selected');
          state.selectedFocus = { targetType: f.type, targetId: f.id, description: f.title };
          safePlaySound('playSelect');
        });
        DOM.destroyFocusBoard.appendChild(card);
      });
    }

    // Update Timeline Step
    updateTimelineUI(age);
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
      DOM.currentAgeDisplay.textContent = `Age ${activeAge} - ${cfg.title}`;
    }
  }

  // Seamless Multi-Age Stage Switching
  function loadAgeStage(ageNumber) {
    const targetAge = Math.min(4, Math.max(1, parseInt(ageNumber, 10)));
    state.currentAge = targetAge;
    if (targetAge > state.unlockedMaxAge) {
      state.unlockedMaxAge = targetAge;
    }
    populateAgeDecisions(targetAge);
    renderBuildingsForAge(targetAge);
    updateMatchBadges();
    safePlaySound('playMarch');
  }

  // Start / Reset Matchup Flow
  async function startMatch() {
    const playerCiv = DOM.playerCivSelect ? DOM.playerCivSelect.value : 'english';
    const difficulty = DOM.difficultySelect ? DOM.difficultySelect.value : 'normal';

    state.playerCiv = playerCiv;
    state.difficulty = difficulty;
    state.currentAge = 1;
    state.unlockedMaxAge = 1;
    state.totalScore = 0;
    state.scoresByAge = {};
    state.destroyedBuildingsCount = 0;

    if (DOM.totalScoreBadge) {
      DOM.totalScoreBadge.textContent = '0 pts';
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
      console.warn('Backend match start failed, falling back to local matchup simulation:', err.message);
      const civKeys = Object.keys(CIV_META).filter(c => c !== playerCiv);
      state.opponentCiv = civKeys[Math.floor(Math.random() * civKeys.length)] || 'french';
      state.matchId = 'offline_match_' + Date.now();
    }

    updateMatchBadges();
    populateAgeDecisions(1);
    renderBuildingsForAge(1);
    safePlaySound('playWarHorn');
  }

  function randomizeRival() {
    const civKeys = Object.keys(CIV_META).filter(c => c !== state.playerCiv);
    const randomRival = civKeys[Math.floor(Math.random() * civKeys.length)] || 'french';
    state.opponentCiv = randomRival;
    updateMatchBadges();
    safePlaySound('playClash');
  }

  // Lock In & Evaluate Orders
  async function evaluateOrders() {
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
      console.warn('Backend evaluate failed, executing offline evaluation algorithm:', err.message);
      evaluationResult = computeLocalEvaluation(payload);
    }

    renderEvaluationModal(evaluationResult);
  }

  // Offline Evaluation Algorithm (Preserves 100% playable behavior if API is unreachable)
  function computeLocalEvaluation(p) {
    const cfg = AGE_CONFIGS[p.age] || AGE_CONFIGS[1];
    let score = 50;

    // Eco delta
    const foodDelta = Math.abs(p.villagerSplit.food - cfg.eco.food);
    const woodDelta = Math.abs(p.villagerSplit.wood - cfg.eco.wood);
    const goldDelta = Math.abs(p.villagerSplit.gold - cfg.eco.gold);
    const ecoError = foodDelta + woodDelta + goldDelta;
    if (ecoError <= 4) score += 25;
    else if (ecoError <= 10) score += 15;

    // Military check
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

  // Render Evaluation Modal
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

    // Breakdown content
    if (DOM.evalOptimalBreakdown) {
      const opt = evalData.optimalRecommendation || {};
      const v = opt.villagers || { food: 0, wood: 0, gold: 0, stone: 0 };
      DOM.evalOptimalBreakdown.innerHTML = `
        <p><strong>Ideal Villager Split:</strong> ${v.food} Food / ${v.wood} Wood / ${v.gold} Gold / ${v.stone} Stone</p>
        <p><strong>Recommended Counters:</strong> ${(opt.units || []).join(', ') || 'Spearmen / Archers'}</p>
        <p><strong>Tactical Focus:</strong> ${opt.focus || 'Economy choke on opponent gold'}</p>
      `;
    }

    // Feedback List
    if (DOM.evalFeedbackList) {
      DOM.evalFeedbackList.innerHTML = '';
      (evalData.feedback || []).forEach(item => {
        const li = document.createElement('li');
        li.className = item.includes('⚠️') ? 'feedback-item warning' : 'feedback-item positive';
        li.textContent = item;
        DOM.evalFeedbackList.appendChild(li);
      });
    }

    // Next Age or Victory button behavior
    if (DOM.btnNextAge) {
      if (evalData.victorySummary || state.currentAge >= 4) {
        DOM.btnNextAge.innerHTML = '<span class="crest-emoji">🏆</span> Grand Imperial Victory';
      } else {
        DOM.btnNextAge.innerHTML = `<span class="crest-emoji">👑</span> Advance to Age ${state.currentAge + 1}`;
      }
    }

    // Open Modal
    if (DOM.modalOverlay) DOM.modalOverlay.classList.remove('hidden');
    if (DOM.evaluationModal) DOM.evaluationModal.classList.remove('hidden');

    safePlaySound('playEvaluate', ageScore);
  }

  function advanceToNextAge() {
    if (DOM.evaluationModal) DOM.evaluationModal.classList.add('hidden');

    if (state.currentAge >= 4) {
      // Finished all 4 ages - show final victory flashcards
      openFlashcardsModal();
      return;
    }

    const nextAge = state.currentAge + 1;
    loadAgeStage(nextAge);

    if (DOM.modalOverlay) DOM.modalOverlay.classList.add('hidden');
    safePlaySound('playWarHorn');
  }

  // 3D Flashcard Memory Codex System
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

  // Audio Toggle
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

  // Attach Event Listeners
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

    // Villager Eco Steppers
    document.querySelectorAll('.btn-step').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.target;
        const delta = btn.classList.contains('btn-plus') ? 1 : -1;
        handleVillagerStep(targetId, delta);
      });
    });

    // Timeline Step Clicks (Allow switching stages for unlocked ages)
    document.querySelectorAll('.timeline-step').forEach(step => {
      step.addEventListener('click', () => {
        const ageClicked = parseInt(step.dataset.age, 10);
        if (ageClicked <= Math.max(state.currentAge, state.unlockedMaxAge)) {
          loadAgeStage(ageClicked);
        }
      });
    });

    // Wire up initial siege arena cards
    initSiegeArena();
  }

  // Fetch Session Leaderboard on Load (Demonstrating API connectivity)
  async function fetchLeaderboard() {
    try {
      const data = await apiFetch('api/leaderboard');
      console.log('Session Leaderboard Seed Data loaded:', data.leaderboard);
    } catch (e) {
      console.warn('Leaderboard fetch note:', e.message);
    }
  }

  // Initialize
  document.addEventListener('DOMContentLoaded', () => {
    initDOM();
    attachEventListeners();
    updateVillagerEcoUI();
    loadAgeStage(1);
    fetchLeaderboard();
  });

  // Export State and Controller for Testing & Teammate Extensibility
  window.AoETrainer = {
    state,
    startMatch,
    handleBuildingCrush,
    loadAgeStage,
    resetSiegeArena,
    spawnResourceParticle,
    triggerSquadAttackFlourish,
    evaluateOrders,
    advanceToNextAge,
    openFlashcardsModal,
    nextFlashcard,
    toggleAudio
  };

})();
