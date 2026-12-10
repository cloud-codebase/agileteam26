// AoE4 Strategic Matchup Engine & Data Model
// Comprehensive civilization details, counter matrix, optimal villager allocations, and evaluation logic

const CIV_DATA = {
  english: {
    id: 'english',
    name: 'English',
    crest: '🦁',
    flagColor: '#b91c1c',
    playstyle: 'Defensive, Archer & Longbowman mass, early farming eco network',
    specialties: ['Longbowmen', 'Network of Citadels', 'Farm enclosures (free gold)', 'King unit'],
    preferredAges: {
      1: {
        focus: 'Fast wheelbarrow, council hall prep, sheep/berries harvesting',
        eco: { food: 11, wood: 4, gold: 3, stone: 0 },
        recommendedBuildings: ['mill', 'house', 'mining_camp'],
        recommendedUnits: ['villager', 'scout'],
        keyUpgrades: ['wheelbarrow', 'survival_techniques']
      },
      2: {
        focus: 'Council Hall Longbow production, spearmen screen vs cavalry',
        eco: { food: 16, wood: 14, gold: 6, stone: 0 },
        recommendedBuildings: ['council_hall', 'barracks', 'blacksmith'],
        recommendedUnits: ['longbowman', 'spearman'],
        keyUpgrades: ['iron_undermesh', 'fitted_leatherwork', 'broadaxe']
      },
      3: {
        focus: 'White Tower or King Palace, crossbows + Men-at-Arms with armor upgrade',
        eco: { food: 32, wood: 22, gold: 18, stone: 8 },
        recommendedBuildings: ['white_tower', 'blacksmith', 'siege_workshop'],
        recommendedUnits: ['man_at_arms', 'crossbowman', 'springald', 'trebuchet'],
        keyUpgrades: ['armor_crafting', 'veteran_infantry', 'horticulture']
      },
      4: {
        focus: 'Wynguard Palace, Enclosures gold generation, Culverin + Elite Longbows',
        eco: { food: 48, wood: 32, gold: 25, stone: 15 },
        recommendedBuildings: ['wynguard_palace', 'keep', 'university'],
        recommendedUnits: ['elite_longbowman', 'wynguard_raiders', 'culverin', 'bombard'],
        keyUpgrades: ['enclosures', 'elite_infantry', 'chemistry', 'biology']
      }
    }
  },
  french: {
    id: 'french',
    name: 'French',
    crest: '⚜️',
    flagColor: '#1d4ed8',
    playstyle: 'Aggressive Royal Knight harassment, faster TC villager production, cheap eco tech',
    specialties: ['Royal Knights', 'Arbalétriers', 'School of Cavalry', 'Royal Institute'],
    preferredAges: {
      1: {
        focus: 'Fast Age II via School of Cavalry, early gold mining for Royal Knights',
        eco: { food: 10, wood: 3, gold: 4, stone: 0 },
        recommendedBuildings: ['mill', 'mining_camp', 'house'],
        recommendedUnits: ['villager', 'scout'],
        keyUpgrades: ['wheelbarrow']
      },
      2: {
        focus: 'School of Cavalry continuous knight production, archery range for archers',
        eco: { food: 18, wood: 8, gold: 10, stone: 0 },
        recommendedBuildings: ['school_of_cavalry', 'archery_range', 'blacksmith'],
        recommendedUnits: ['royal_knight', 'archer'],
        keyUpgrades: ['chivalry', 'steel_broadsword', 'iron_undermesh']
      },
      3: {
        focus: 'Royal Institute, Arbalétriers for anti-armor, siege springalds vs enemy anti-cav',
        eco: { food: 30, wood: 20, gold: 24, stone: 6 },
        recommendedBuildings: ['royal_institute', 'siege_workshop', 'keep'],
        recommendedUnits: ['veteran_royal_knight', 'arbaletrier', 'springald', 'mangonel'],
        keyUpgrades: ['royal_bloodlines', 'knight_sabers', 'greaci']
      },
      4: {
        focus: 'Red Palace death zone, Cannon artillery dominance, Guild Hall mass resources',
        eco: { food: 40, wood: 30, gold: 35, stone: 15 },
        recommendedBuildings: ['red_palace', 'university', 'siege_workshop'],
        recommendedUnits: ['elite_royal_knight', 'bombard', 'cannon', 'elite_arbaletrier'],
        keyUpgrades: ['chemistry', 'biology', 'siege_works']
      }
    }
  },
  hre: {
    id: 'hre',
    name: 'Holy Roman Empire',
    crest: '🦅',
    flagColor: '#d97706',
    playstyle: 'Prelate eco inspiration, fast Castle Age via Regnitz Cathedral, relic collection',
    specialties: ['Prelates', 'Meinwerk / Aachen Chapel', 'Regnitz Cathedral', 'Landsknechte'],
    preferredAges: {
      1: {
        focus: 'Aachen Chapel placement over gold and sheep, early prelate inspiration boost',
        eco: { food: 12, wood: 2, gold: 4, stone: 0 },
        recommendedBuildings: ['aachen_chapel', 'mining_camp', 'mill'],
        recommendedUnits: ['villager', 'prelate'],
        keyUpgrades: ['wheelbarrow']
      },
      2: {
        focus: 'Fast Castle Age transition or Meinwerk Palace quick blacksmith technologies',
        eco: { food: 16, wood: 6, gold: 14, stone: 0 },
        recommendedBuildings: ['barracks', 'blacksmith'],
        recommendedUnits: ['man_at_arms', 'spearman'],
        keyUpgrades: ['marching_drills', 'iron_undermesh', 'fitted_leatherwork']
      },
      3: {
        focus: 'Regnitz Cathedral relic gathering, Burgrave Palace instant unit swarms, Landsknecht AoE shock',
        eco: { food: 26, wood: 18, gold: 30, stone: 6 },
        recommendedBuildings: ['regnitz_cathedral', 'monastery', 'burgrave_palace', 'barracks'],
        recommendedUnits: ['veteran_man_at_arms', 'landsknecht', 'prelate', 'springald'],
        keyUpgrades: ['two_handed_weapons', 'heavy_maces', 'piety']
      },
      4: {
        focus: 'Swabia Palace cheap villagers, Elzbach Palace keep fortification network',
        eco: { food: 45, wood: 30, gold: 30, stone: 15 },
        recommendedBuildings: ['palace_of_swabia', 'elzbach_palace', 'keep', 'university'],
        recommendedUnits: ['elite_man_at_arms', 'elite_landsknecht', 'culverin', 'bombard'],
        keyUpgrades: ['chemistry', 'biology', 'reinforced_foundations']
      }
    }
  },
  abbasid: {
    id: 'abbasid',
    name: 'Abbasid Dynasty',
    crest: '🌙',
    flagColor: '#059669',
    playstyle: 'House of Wisdom golden age tiers, economic wing boom, camel support aura debuff',
    specialties: ['House of Wisdom', 'Camel Riders', 'Camel Archers', 'Golden Age tiers'],
    preferredAges: {
      1: {
        focus: 'House of Wisdom start, Economic Wing tech (Fresh Foodstuffs) for half-price villagers',
        eco: { food: 11, wood: 4, gold: 3, stone: 0 },
        recommendedBuildings: ['house_of_wisdom', 'mill', 'mining_camp'],
        recommendedUnits: ['villager', 'scout'],
        keyUpgrades: ['fresh_foodstuffs', 'wheelbarrow']
      },
      2: {
        focus: '2-3 Town Centers boom behind Golden Age Tier 1, Camel Archer raiding',
        eco: { food: 20, wood: 14, gold: 8, stone: 4 },
        recommendedBuildings: ['town_center', 'archery_range', 'stable'],
        recommendedUnits: ['camel_archer', 'spearman', 'horseman'],
        keyUpgrades: ['camel_support', 'steel_broadsword']
      },
      3: {
        focus: 'Military or Culture Wing, Camel Rider cavalry resistance aura, siege field engineering',
        eco: { food: 32, wood: 24, gold: 18, stone: 6 },
        recommendedBuildings: ['house_of_wisdom', 'blacksmith', 'siege_workshop'],
        recommendedUnits: ['camel_rider', 'crossbowman', 'ghulam', 'mangonel'],
        keyUpgrades: ['camel_shields', 'composite_bows', 'veteran_infantry']
      },
      4: {
        focus: 'Tier 3 Golden Age (+20% gather rate, +20% research speed), Culv artillery',
        eco: { food: 45, wood: 35, gold: 30, stone: 10 },
        recommendedBuildings: ['university', 'keep', 'siege_workshop'],
        recommendedUnits: ['elite_ghulam', 'elite_camel_rider', 'culverin', 'trebuchet'],
        keyUpgrades: ['chemistry', 'biology', 'boot_camp']
      }
    }
  },
  mongols: {
    id: 'mongols',
    name: 'Mongols',
    crest: '🐎',
    flagColor: '#4b5563',
    playstyle: 'High mobility, packable buildings, Ovoo stone double-production, tower rush & raid',
    specialties: ['Ovoo', 'Mangudai', 'Kurultai', 'Pastures', 'Field-packed structures'],
    preferredAges: {
      1: {
        focus: 'Ovoo placed on stone outcrop, early horseman or spearman harass, yurt hunting',
        eco: { food: 10, wood: 5, gold: 3, stone: 0 }, // Stone gathered automatically via Ovoo
        recommendedBuildings: ['ovoo', 'ger', 'barracks'],
        recommendedUnits: ['villager', 'khan', 'spearman'],
        keyUpgrades: ['wheelbarrow', 'improved_wheelbarrow']
      },
      2: {
        focus: 'Silver Tree trader boom or Deer Stones Yam network rush with Mangudai and Keshiks',
        eco: { food: 14, wood: 12, gold: 10, stone: 0 },
        recommendedBuildings: ['silver_tree', 'archery_range', 'stable'],
        recommendedUnits: ['keshik', 'mangudai', 'archer'],
        keyUpgrades: ['yam_network', 'superior_mobility']
      },
      3: {
        focus: 'Kurultai healing/damage aura for mobile cavalry engagements, siege engineer field construction',
        eco: { food: 28, wood: 26, gold: 20, stone: 6 },
        recommendedBuildings: ['kurultai', 'steppe_redoubt', 'pasture'],
        recommendedUnits: ['veteran_keshik', 'lancer', 'mangonel', 'springald', 'traction_trebuchet'],
        keyUpgrades: ['khan_hunting_arrows', 'veteran_cavalry', 'biology']
      },
      4: {
        focus: 'White Stupa infinite stone, Huihui Pao colossal trebuchets, total map mobility',
        eco: { food: 40, wood: 38, gold: 32, stone: 10 },
        recommendedBuildings: ['white_stupa', 'university'],
        recommendedUnits: ['elite_keshik', 'huihui_pao', 'bombard', 'elite_mangudai'],
        keyUpgrades: ['chemistry', 'biology', 'improved_biology']
      }
    }
  },
  rus: {
    id: 'rus',
    name: 'Rus',
    crest: '🐻',
    flagColor: '#047857',
    playstyle: 'Bounty hunting system, Hunting Cabins for continuous gold, Golden Horn tower keeps, Streltsy',
    specialties: ['Hunting Cabin', 'Bounty gold & gather buff', 'Wooden Fortress', 'Streltsy', 'Warrior Monk'],
    preferredAges: {
      1: {
        focus: 'Scout expansion, kill gaia hunt/wolves for 250+ Tier 2 bounty, Hunting Cabins near wood lines',
        eco: { food: 12, wood: 4, gold: 2, stone: 0 },
        recommendedBuildings: ['hunting_cabin', 'wooden_fortress', 'mill'],
        recommendedUnits: ['villager', 'scout'],
        keyUpgrades: ['survival_techniques', 'wheelbarrow']
      },
      2: {
        focus: 'Golden Gate landmark trades, Early Knights or dual archery range archers',
        eco: { food: 18, wood: 10, gold: 8, stone: 0 },
        recommendedBuildings: ['golden_gate', 'stable', 'archery_range'],
        recommendedUnits: ['early_knight', 'archer'],
        keyUpgrades: ['knight_sabers', 'iron_undermesh']
      },
      3: {
        focus: 'Abbey of the Trinity for cheap Warrior Monks (carrying relics for +combat aura), High Armory siege discounts',
        eco: { food: 30, wood: 24, gold: 20, stone: 6 },
        recommendedBuildings: ['abbey_of_trinity', 'high_armory', 'siege_workshop'],
        recommendedUnits: ['warrior_monk', 'veteran_horse_archer', 'knight', 'springald'],
        keyUpgrades: ['saintly_blessing', 'banded_arms', 'veteran_cavalry']
      },
      4: {
        focus: 'High Armory artillery buff, Streltsy gunpowder fire rate aura, Spasskaya Tower keeps',
        eco: { food: 42, wood: 34, gold: 32, stone: 12 },
        recommendedBuildings: ['high_armory', 'spasskaya_tower', 'university'],
        recommendedUnits: ['streltsy', 'bombard', 'culverin', 'elite_knight'],
        keyUpgrades: ['chemistry', 'biology', 'double_time']
      }
    }
  }
};

// Unit Combat Triangle & Counter Matrix
// Attacker -> Defender -> multiplier & tactical rationale
const COUNTER_MATRIX = {
  spearman: {
    cavalry: 2.2,
    royal_knight: 2.2,
    early_knight: 2.2,
    keshik: 2.2,
    horseman: 2.0,
    archer: 0.5,
    longbowman: 0.4,
    crossbowman: 0.7,
    man_at_arms: 0.6,
    landsknecht: 0.7
  },
  archer: {
    spearman: 2.0,
    crossbowman: 1.2,
    landsknecht: 1.8,
    villager: 2.5,
    horseman: 0.5,
    royal_knight: 0.35,
    man_at_arms: 0.45
  },
  longbowman: {
    spearman: 2.2,
    archer: 1.4,
    landsknecht: 2.0,
    villager: 2.8,
    horseman: 0.55,
    royal_knight: 0.4,
    man_at_arms: 0.5
  },
  crossbowman: {
    royal_knight: 1.9,
    early_knight: 1.9,
    keshik: 1.8,
    man_at_arms: 2.1,
    ghulam: 1.9,
    horseman: 0.8,
    archer: 0.7,
    longbowman: 0.6
  },
  horseman: {
    archer: 2.3,
    longbowman: 2.1,
    crossbowman: 1.8,
    siege: 2.0,
    springald: 2.2,
    mangonel: 2.2,
    spearman: 0.4,
    royal_knight: 0.6,
    man_at_arms: 0.7
  },
  royal_knight: {
    archer: 2.4,
    longbowman: 2.3,
    crossbowman: 1.3,
    horseman: 1.7,
    man_at_arms: 1.4,
    siege: 2.4,
    spearman: 0.45,
    camel_rider: 0.55
  },
  early_knight: {
    archer: 2.2,
    longbowman: 2.0,
    crossbowman: 1.2,
    horseman: 1.6,
    man_at_arms: 1.3,
    spearman: 0.45
  },
  keshik: {
    archer: 2.1,
    longbowman: 2.0,
    crossbowman: 1.2,
    horseman: 1.5,
    spearman: 0.5
  },
  man_at_arms: {
    spearman: 1.8,
    archer: 1.7,
    longbowman: 1.6,
    horseman: 1.4,
    crossbowman: 0.5,
    royal_knight: 0.7
  },
  landsknecht: {
    spearman: 2.2,
    man_at_arms: 1.5,
    group_units: 2.5,
    archer: 0.5,
    longbowman: 0.4,
    horseman: 0.6
  },
  camel_rider: {
    royal_knight: 1.8,
    early_knight: 1.8,
    keshik: 1.8,
    horseman: 1.7,
    spearman: 0.8,
    archer: 0.8
  },
  streltsy: {
    royal_knight: 2.2,
    man_at_arms: 2.2,
    spearman: 2.0,
    horseman: 1.2,
    mangonel: 0.6
  },
  springald: {
    mangonel: 2.8,
    trebuchet: 2.8,
    bombard: 2.5,
    culverin: 1.0,
    infantry: 0.4,
    cavalry: 0.5
  },
  mangonel: {
    archer: 2.8,
    longbowman: 2.8,
    crossbowman: 2.5,
    spearman: 2.6,
    landsknecht: 2.9,
    springald: 0.3,
    culverin: 0.3
  },
  culverin: {
    mangonel: 3.5,
    trebuchet: 3.5,
    bombard: 3.2,
    springald: 2.2
  },
  trebuchet: {
    keep: 3.5,
    town_center: 3.2,
    outpost: 3.0,
    barracks: 2.5
  },
  bombard: {
    keep: 3.8,
    town_center: 3.5,
    wall: 4.0,
    infantry: 0.8
  }
};

// Available Units per Age
const UNITS_CATALOG = {
  1: [
    { id: 'villager', name: 'Villager', type: 'worker', cost: { food: 50, wood: 0, gold: 0, stone: 0 }, role: 'Gathering & Constructing' },
    { id: 'scout', name: 'Scout', type: 'recon', cost: { food: 90, wood: 0, gold: 0, stone: 0 }, role: 'Reconnaissance & Sheep Harvester' },
    { id: 'spearman', name: 'Spearman', type: 'light_infantry', cost: { food: 60, wood: 20, gold: 0, stone: 0 }, role: 'Anti-Cavalry Wall' },
    { id: 'prelate', name: 'Prelate', type: 'religious', civ: 'hre', cost: { food: 100, wood: 0, gold: 0, stone: 0 }, role: 'Economic Holy Inspiration (+40% gather)' }
  ],
  2: [
    { id: 'spearman', name: 'Hardened Spearman', type: 'light_infantry', cost: { food: 60, wood: 20, gold: 0, stone: 0 }, role: 'Braced Anti-Cavalry' },
    { id: 'archer', name: 'Archer', type: 'light_ranged', cost: { food: 30, wood: 50, gold: 0, stone: 0 }, role: 'Anti-Light Infantry' },
    { id: 'longbowman', name: 'Longbowman', type: 'light_ranged', civ: 'english', cost: { food: 40, wood: 50, gold: 0, stone: 0 }, role: 'Extended Range Barrage & Stakes' },
    { id: 'horseman', name: 'Horseman', type: 'light_cavalry', cost: { food: 100, wood: 20, gold: 0, stone: 0 }, role: 'Anti-Archer Raiding & Siege Sniping' },
    { id: 'royal_knight', name: 'Royal Knight', type: 'heavy_cavalry', civ: 'french', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Heavy Charge & Self-Regen' },
    { id: 'early_knight', name: 'Early Knight', type: 'heavy_cavalry', civ: 'rus', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Armored Vanguard Rush' },
    { id: 'keshik', name: 'Keshik', type: 'heavy_cavalry', civ: 'mongols', cost: { food: 120, wood: 0, gold: 80, stone: 0 }, role: 'Lifesteal Skirmisher' },
    { id: 'man_at_arms', name: 'Early Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Armored Frontline' },
    { id: 'camel_archer', name: 'Camel Archer', type: 'cavalry_ranged', civ: 'abbasid', cost: { food: 180, wood: 60, gold: 0, stone: 0 }, role: 'Mobile Debuff & Harass' }
  ],
  3: [
    { id: 'man_at_arms', name: 'Veteran Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Heavy Infantry Anchor' },
    { id: 'crossbowman', name: 'Crossbowman', type: 'armored_ranged', cost: { food: 80, wood: 0, gold: 40, stone: 0 }, role: 'Anti-Heavy Armor Sniper' },
    { id: 'arbaletrier', name: 'Arbalétrier', type: 'armored_ranged', civ: 'french', cost: { food: 80, wood: 0, gold: 40, stone: 0 }, role: 'Pavise Shield Armor Piercer' },
    { id: 'landsknecht', name: 'Landsknecht', type: 'light_infantry', civ: 'hre', cost: { food: 60, wood: 0, gold: 100, stone: 0 }, role: 'Devastating AoE Greatsword Splash' },
    { id: 'knight', name: 'Lancer / Knight', type: 'heavy_cavalry', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Armored Shock Cavalry' },
    { id: 'camel_rider', name: 'Camel Rider', type: 'cavalry_support', civ: 'abbasid', cost: { food: 160, wood: 0, gold: 60, stone: 0 }, role: 'Cavalry Debuff & Disruption' },
    { id: 'ghulam', name: 'Ghulam', type: 'heavy_infantry', civ: 'abbasid', cost: { food: 120, wood: 0, gold: 30, stone: 0 }, role: 'Double Strike Rapid Slayer' },
    { id: 'warrior_monk', name: 'Warrior Monk', type: 'religious_cav', civ: 'rus', cost: { food: 140, wood: 0, gold: 80, stone: 0 }, role: 'Relic Carrier & Combat Blessing' },
    { id: 'springald', name: 'Springald', type: 'anti_siege', cost: { food: 0, wood: 250, gold: 250, stone: 0 }, role: 'Anti-Siege Precision Sniper' },
    { id: 'mangonel', name: 'Mangonel', type: 'aoe_siege', cost: { food: 0, wood: 400, gold: 200, stone: 0 }, role: 'Clustered Infantry Devastation' },
    { id: 'trebuchet', name: 'Trebuchet', type: 'fortress_siege', cost: { food: 0, wood: 400, gold: 150, stone: 0 }, role: 'Long-Range Castle Breaker' }
  ],
  4: [
    { id: 'bombard', name: 'Bombard', type: 'heavy_siege', cost: { food: 0, wood: 300, gold: 600, stone: 0 }, role: 'High Explosive Wall Crusher' },
    { id: 'culverin', name: 'Culverin', type: 'anti_siege', cost: { food: 0, wood: 400, gold: 600, stone: 0 }, role: 'Premier Heavy Anti-Siege' },
    { id: 'cannon', name: 'Royal Cannon', type: 'heavy_siege', civ: 'french', cost: { food: 0, wood: 300, gold: 600, stone: 0 }, role: 'Rapid Packing Heavy Gun' },
    { id: 'streltsy', name: 'Streltsy', type: 'gunpowder', civ: 'rus', cost: { food: 90, wood: 0, gold: 90, stone: 0 }, role: 'Static Fire Rate Gunpowder Swarm' },
    { id: 'elite_royal_knight', name: 'Elite Royal Knight', type: 'heavy_cavalry', civ: 'french', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Apex Heavy Cavalry' },
    { id: 'elite_longbowman', name: 'Elite Longbowman', type: 'light_ranged', civ: 'english', cost: { food: 40, wood: 50, gold: 0, stone: 0 }, role: 'Supreme Volley Barrage' },
    { id: 'elite_man_at_arms', name: 'Elite Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Unstoppable Iron Bulwark' }
  ]
};

// Available Buildings per Age
const BUILDINGS_CATALOG = {
  1: [
    { id: 'mill', name: 'Mill', cost: { wood: 50 }, purpose: 'Food Dropoff & Farming Tech' },
    { id: 'mining_camp', name: 'Mining Camp', cost: { wood: 50 }, purpose: 'Gold & Stone Extraction' },
    { id: 'lumber_camp', name: 'Lumber Camp', cost: { wood: 50 }, purpose: 'Wood Dropoff & Forestry' },
    { id: 'house', name: 'House', cost: { wood: 50 }, purpose: '+10 Population Room' },
    { id: 'barracks', name: 'Barracks', cost: { wood: 150 }, purpose: 'Infantry Training' },
    { id: 'outpost', name: 'Outpost', cost: { wood: 100 }, purpose: 'Vision & Arrow Defenses' }
  ],
  2: [
    { id: 'council_hall', name: 'Council Hall (Landmark)', civ: 'english', cost: { food: 400, gold: 200 }, purpose: '2x Speed Longbowman Factory' },
    { id: 'school_of_cavalry', name: 'School of Cavalry (Landmark)', civ: 'french', cost: { food: 400, gold: 200 }, purpose: '20% Cheaper & Faster Knights' },
    { id: 'aachen_chapel', name: 'Aachen Chapel (Landmark)', civ: 'hre', cost: { food: 400, gold: 200 }, purpose: 'Mass Aura Prelate Buff' },
    { id: 'silver_tree', name: 'The Silver Tree (Landmark)', civ: 'mongols', cost: { food: 400, gold: 200 }, purpose: '50% Faster & Cheaper Traders' },
    { id: 'golden_gate', name: 'The Golden Gate (Landmark)', civ: 'rus', cost: { food: 400, gold: 200 }, purpose: 'Favorable Resource Tickets' },
    { id: 'house_of_wisdom', name: 'House of Wisdom (Landmark)', civ: 'abbasid', cost: { food: 400, gold: 200 }, purpose: 'Wing Advancement & Free Tech' },
    { id: 'archery_range', name: 'Archery Range', cost: { wood: 150 }, purpose: 'Train Bow & Crossbow Units' },
    { id: 'stable', name: 'Stable', cost: { wood: 150 }, purpose: 'Train Mounted Units' },
    { id: 'blacksmith', name: 'Blacksmith', cost: { wood: 150 }, purpose: 'Armor & Weapon Upgrades' },
    { id: 'town_center', name: 'Town Center (2nd TC)', cost: { wood: 400, stone: 300 }, purpose: 'Booming Worker Production' },
    { id: 'market', name: 'Market', cost: { wood: 100 }, purpose: 'Trade Routes & Commodity Exchange' }
  ],
  3: [
    { id: 'white_tower', name: 'White Tower (Landmark)', civ: 'english', cost: { food: 1200, gold: 600 }, purpose: 'Full Keep + All Production Facilities' },
    { id: 'royal_institute', name: 'Royal Institute (Landmark)', civ: 'french', cost: { food: 1200, gold: 600 }, purpose: 'Cheap Unique French Techs' },
    { id: 'regnitz_cathedral', name: 'Regnitz Cathedral (Landmark)', civ: 'hre', cost: { food: 1200, gold: 600 }, purpose: 'Relics generate +200% Gold' },
    { id: 'kurultai', name: 'Kurultai (Landmark)', civ: 'mongols', cost: { food: 1200, gold: 600 }, purpose: 'Aura of +20% Damage & Healing' },
    { id: 'high_armory', name: 'High Armory (Landmark)', civ: 'rus', cost: { food: 1200, gold: 600 }, purpose: 'Discount Siege + Unique Tech' },
    { id: 'siege_workshop', name: 'Siege Workshop', cost: { wood: 300 }, purpose: 'Construct Springalds & Mangonels' },
    { id: 'keep', name: 'Keep (Stone Fortress)', cost: { stone: 800 }, purpose: 'Area Denial & Springald Emplacements' },
    { id: 'monastery', name: 'Monastery', cost: { wood: 200 }, purpose: 'Train Monks & House Sacred Relics' }
  ],
  4: [
    { id: 'red_palace', name: 'Red Palace (Landmark)', civ: 'french', cost: { food: 2400, gold: 1200 }, purpose: 'Deadly Arbalest Garrison Barrage' },
    { id: 'wynguard_palace', name: 'Wynguard Palace (Landmark)', civ: 'english', cost: { food: 2400, gold: 1200 }, purpose: 'Cheap Diverse Army Batches' },
    { id: 'palace_of_swabia', name: 'Palace of Swabia (Landmark)', civ: 'hre', cost: { food: 2400, gold: 1200 }, purpose: '3x Speed 75% Cheaper Villagers' },
    { id: 'spasskaya_tower', name: 'Spasskaya Tower (Landmark)', civ: 'rus', cost: { food: 2400, gold: 1200 }, purpose: 'Indestructible Cannon Bastion' },
    { id: 'university', name: 'University', cost: { wood: 450 }, purpose: 'Elite Technologies & Chemistry' },
    { id: 'wonder', name: 'Wonder of the World', cost: { food: 6000, wood: 6000, gold: 6000, stone: 6000 }, purpose: '15-Minute Countdown Victory' }
  ]
};

// Strategic Evaluation Engine
function evaluatePlayerTurn({ playerCiv, opponentCiv, age, units = [], buildings = [], villagerSplit = {}, upgrades = [], destroyFocus = null }) {
  const civInfo = CIV_DATA[playerCiv] || CIV_DATA.english;
  const oppInfo = CIV_DATA[opponentCiv] || CIV_DATA.french;
  const agePref = civInfo.preferredAges[age] || civInfo.preferredAges[1];
  const oppAgePref = oppInfo.preferredAges[age] || oppInfo.preferredAges[1];

  let score = 0;
  const maxScore = 100;
  const feedback = [];
  const counterBreakdown = [];

  // 1. Economic Balance Scoring (Weight: 35 points)
  const targetEco = agePref.eco;
  const vFood = Number(villagerSplit.food) || 0;
  const vWood = Number(villagerSplit.wood) || 0;
  const vGold = Number(villagerSplit.gold) || 0;
  const vStone = Number(villagerSplit.stone) || 0;
  const totalVills = vFood + vWood + vGold + vStone;

  const targetTotal = targetEco.food + targetEco.wood + targetEco.gold + targetEco.stone;
  const villCountRatio = Math.min(1.2, Math.max(0.2, totalVills / (targetTotal || 1)));

  // Calculate deviation error from optimal proportion
  let ecoDeviation = 0;
  ecoDeviation += Math.abs(vFood - targetEco.food);
  ecoDeviation += Math.abs(vWood - targetEco.wood);
  ecoDeviation += Math.abs(vGold - targetEco.gold);
  ecoDeviation += Math.abs(vStone - targetEco.stone);

  const ecoAccuracy = Math.max(0, 1 - (ecoDeviation / (targetTotal * 1.5)));
  const ecoScore = Math.round(ecoAccuracy * 35 * Math.min(1.0, villCountRatio));
  score += ecoScore;

  if (ecoAccuracy > 0.85) {
    feedback.push(`🌾 Excellent economic distribution! Your villager split [F:${vFood}, W:${vWood}, G:${vGold}, S:${vStone}] perfectly fuels ${civInfo.name} tempo.`);
  } else if (ecoAccuracy > 0.6) {
    feedback.push(`⚖️ Decent macro economy, but could optimize: Optimal for ${civInfo.name} in Age ${age} is approx Food: ${targetEco.food}, Wood: ${targetEco.wood}, Gold: ${targetEco.gold}, Stone: ${targetEco.stone}.`);
  } else {
    feedback.push(`⚠️ Suboptimal villager allocation. You lacked balance for key age advancements and unit production. Target: Food: ${targetEco.food}, Wood: ${targetEco.wood}, Gold: ${targetEco.gold}, Stone: ${targetEco.stone}.`);
  }

  // 2. Unit Composition & Matchup Counter Scoring (Weight: 35 points)
  // Check if player picked units that directly counter the opponent's signature units for this age
  let combatScore = 0;
  const oppExpectedUnits = oppAgePref.recommendedUnits;
  let counterAdvantageCount = 0;
  let unitSynergyCount = 0;

  if (!units || units.length === 0) {
    feedback.push(`⚔️ Warning: No military units fielded this age! You left your settlement vulnerable.`);
  } else {
    units.forEach(unitId => {
      // Check synergy with own civ
      if (agePref.recommendedUnits.includes(unitId)) {
        unitSynergyCount++;
      }

      // Check counter matrix vs opponent expected units
      const unitCounters = COUNTER_MATRIX[unitId];
      if (unitCounters) {
        oppExpectedUnits.forEach(oppUnit => {
          if (unitCounters[oppUnit] && unitCounters[oppUnit] >= 1.5) {
            counterAdvantageCount++;
            counterBreakdown.push(`${unitId} hard-counters enemy ${oppUnit} (x${unitCounters[oppUnit]})`);
          }
        });
      }
    });

    const combatEffectiveness = Math.min(1.0, (counterAdvantageCount * 0.4) + (unitSynergyCount * 0.3));
    combatScore = Math.round(combatEffectiveness * 35);
    score += combatScore;

    if (counterAdvantageCount >= 2) {
      feedback.push(`🛡️ Brilliant tactical counter! You anticipated ${oppInfo.name}'s ${oppExpectedUnits.join('/')} and countered decisively.`);
    } else if (counterAdvantageCount >= 1) {
      feedback.push(`⚔️ Solid army composition with strong counter capability against enemy frontline.`);
    } else {
      feedback.push(`🛡️ Vulnerable unit match-up! ${oppInfo.name} relies on ${oppExpectedUnits.join(', ')}. Train proper counter units.`);
    }
  }

  // 3. Infrastructure & Landmark Upgrades (Weight: 20 points)
  let infraScore = 0;
  let buildingHits = 0;
  (buildings || []).forEach(b => {
    if (agePref.recommendedBuildings.includes(b)) {
      buildingHits++;
    }
  });

  infraScore = Math.min(20, Math.round((buildingHits / Math.max(1, agePref.recommendedBuildings.length)) * 20));
  score += infraScore;

  if (buildingHits >= 2) {
    feedback.push(`🏛️ Superior infrastructure! Your landmark & production layout accelerates your age progression.`);
  } else {
    feedback.push(`🏗️ Consider building key structures like ${agePref.recommendedBuildings.join(', ')}.`);
  }

  // 4. Strategic Target Focus / Scouting (Weight: 10 points)
  let tacticalFocusScore = 0;
  if (destroyFocus && destroyFocus.targetType) {
    if (destroyFocus.targetType === 'eco_raid' || destroyFocus.targetType === 'landmark_snipe' || destroyFocus.targetType === 'relic_capture') {
      tacticalFocusScore = 10;
      feedback.push(`🎯 Strategic objective achieved: ${destroyFocus.description || destroyFocus.targetType}. Opponent tempo stalled.`);
    } else {
      tacticalFocusScore = 6;
      feedback.push(`🎯 Objective pursued: ${destroyFocus.targetType}.`);
    }
  } else {
    tacticalFocusScore = 4;
    feedback.push(`👀 General field skirmishing maintained.`);
  }
  score += tacticalFocusScore;

  score = Math.min(maxScore, Math.max(10, score));

  // Determine victory or next age
  const isFinalAge = (age >= 4);
  let victorySummary = null;
  if (isFinalAge) {
    const victoryLevel = score >= 80 ? 'Decisive Victory' : (score >= 60 ? 'Hard-Fought Victory' : 'Tactical Standoff');
    victorySummary = {
      result: score >= 60 ? 'Victory' : 'Defeat',
      title: victoryLevel,
      finalScore: score,
      details: score >= 60
        ? `You successfully dismantled ${oppInfo.name}'s empire through superior counter play, macro efficiency, and decisive timing pushes.`
        : `${oppInfo.name}'s economic scaling and army mass overwhelmed your fortifications. Analyze the flashcard breakdown to master the matchup!`
    };
  }

  return {
    score,
    maxScore,
    breakdown: {
      ecoScore,
      combatScore,
      infraScore,
      tacticalFocusScore
    },
    counterBreakdown,
    feedback,
    optimalRecommendation: {
      villagers: targetEco,
      units: agePref.recommendedUnits,
      buildings: agePref.recommendedBuildings,
      focus: agePref.focus
    },
    nextAge: isFinalAge ? null : age + 1,
    victorySummary
  };
}

module.exports = {
  CIV_DATA,
  UNITS_CATALOG,
  BUILDINGS_CATALOG,
  COUNTER_MATRIX,
  evaluatePlayerTurn
};
