// AoE4 Strategic Matchup Engine & Data Model
// Comprehensive civilization details, counter matrix, building HP/armor profiles,
// multi-age staged siege targets, structural armor mechanics, and RTS hotkey catalog.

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
        recommendedUnits: ['villager', 'scout'],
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
        focus: 'Ovoo placed on stone outcrop, early scout scouting, yurt hunting',
        eco: { food: 10, wood: 5, gold: 3, stone: 0 },
        recommendedBuildings: ['ovoo', 'ger'],
        recommendedUnits: ['villager', 'scout'],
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
  },
  battering_ram: {
    outpost: 3.5,
    town_center: 2.5,
    keep: 2.8,
    barracks: 3.2,
    archery_range: 3.2,
    stable: 3.2
  }
};

// Available Units per Age (Sprint 3.0: Age 1 has ONLY basic eco units - Villager, Scout; Bombards exclusively in Age 4)
const UNITS_CATALOG = {
  1: [
    { id: 'villager', name: 'Villager', type: 'worker', cost: { food: 50, wood: 0, gold: 0, stone: 0 }, role: 'Gathering & Constructing', baseTorchDamage: 10, dps: 5, icon: '🧑‍🌾' },
    { id: 'scout', name: 'Scout', type: 'recon', cost: { food: 90, wood: 0, gold: 0, stone: 0 }, role: 'Reconnaissance & Sheep Harvester', baseTorchDamage: 8, dps: 6, icon: '🏇' }
  ],
  2: [
    { id: 'spearman', name: 'Hardened Spearman', type: 'light_infantry', cost: { food: 60, wood: 20, gold: 0, stone: 0 }, role: 'Braced Anti-Cavalry', baseTorchDamage: 13, dps: 11, icon: '🗡️' },
    { id: 'archer', name: 'Archer', type: 'light_ranged', cost: { food: 30, wood: 50, gold: 0, stone: 0 }, role: 'Anti-Light Infantry', baseTorchDamage: 10, dps: 7, icon: '🏹' },
    { id: 'longbowman', name: 'Longbowman', type: 'light_ranged', civ: 'english', cost: { food: 40, wood: 50, gold: 0, stone: 0 }, role: 'Extended Range Barrage & Stakes', baseTorchDamage: 10, dps: 8, icon: '🎯' },
    { id: 'horseman', name: 'Horseman', type: 'light_cavalry', cost: { food: 100, wood: 20, gold: 0, stone: 0 }, role: 'Anti-Archer Raiding & Siege Sniping', baseTorchDamage: 15, dps: 13, icon: '🐎' },
    { id: 'royal_knight', name: 'Royal Knight', type: 'heavy_cavalry', civ: 'french', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Heavy Charge & Self-Regen', baseTorchDamage: 22, dps: 21, icon: '🛡️' },
    { id: 'early_knight', name: 'Early Knight', type: 'heavy_cavalry', civ: 'rus', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Armored Vanguard Rush', baseTorchDamage: 20, dps: 19, icon: '⚔️' },
    { id: 'keshik', name: 'Keshik', type: 'heavy_cavalry', civ: 'mongols', cost: { food: 120, wood: 0, gold: 80, stone: 0 }, role: 'Lifesteal Skirmisher', baseTorchDamage: 18, dps: 17, icon: '🏇' },
    { id: 'man_at_arms', name: 'Early Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Armored Frontline', baseTorchDamage: 16, dps: 12, icon: '🛡️' },
    { id: 'camel_archer', name: 'Camel Archer', type: 'cavalry_ranged', civ: 'abbasid', cost: { food: 180, wood: 60, gold: 0, stone: 0 }, role: 'Mobile Debuff & Harass', baseTorchDamage: 12, dps: 14, icon: '🐫' },
    { id: 'battering_ram', name: 'Battering Ram', type: 'siege_ram', cost: { food: 0, wood: 250, gold: 0, stone: 0 }, role: 'Fortification Crusher', baseTorchDamage: 100, dps: 50, icon: '🪵' }
  ],
  3: [
    { id: 'man_at_arms', name: 'Veteran Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Heavy Infantry Anchor', baseTorchDamage: 20, dps: 16, icon: '⚔️' },
    { id: 'crossbowman', name: 'Crossbowman', type: 'armored_ranged', cost: { food: 80, wood: 0, gold: 40, stone: 0 }, role: 'Anti-Heavy Armor Sniper', baseTorchDamage: 14, dps: 15, icon: '🏹' },
    { id: 'arbaletrier', name: 'Arbalétrier', type: 'armored_ranged', civ: 'french', cost: { food: 80, wood: 0, gold: 40, stone: 0 }, role: 'Pavise Shield Armor Piercer', baseTorchDamage: 15, dps: 16, icon: '🛡️' },
    { id: 'landsknecht', name: 'Landsknecht', type: 'light_infantry', civ: 'hre', cost: { food: 60, wood: 0, gold: 100, stone: 0 }, role: 'Devastating AoE Greatsword Splash', baseTorchDamage: 18, dps: 22, icon: '🗡️' },
    { id: 'knight', name: 'Lancer / Knight', type: 'heavy_cavalry', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Armored Shock Cavalry', baseTorchDamage: 25, dps: 24, icon: '🐎' },
    { id: 'camel_rider', name: 'Camel Rider', type: 'cavalry_support', civ: 'abbasid', cost: { food: 160, wood: 0, gold: 60, stone: 0 }, role: 'Cavalry Debuff & Disruption', baseTorchDamage: 20, dps: 18, icon: '🐫' },
    { id: 'ghulam', name: 'Ghulam', type: 'heavy_infantry', civ: 'abbasid', cost: { food: 120, wood: 0, gold: 30, stone: 0 }, role: 'Double Strike Rapid Slayer', baseTorchDamage: 22, dps: 22, icon: '⚔️' },
    { id: 'warrior_monk', name: 'Warrior Monk', type: 'religious_cav', civ: 'rus', cost: { food: 140, wood: 0, gold: 80, stone: 0 }, role: 'Relic Carrier & Combat Blessing', baseTorchDamage: 18, dps: 15, icon: '📜' },
    { id: 'springald', name: 'Springald', type: 'anti_siege', cost: { food: 0, wood: 250, gold: 250, stone: 0 }, role: 'Anti-Siege Precision Sniper', baseTorchDamage: 30, dps: 25, icon: '🎯' },
    { id: 'mangonel', name: 'Mangonel', type: 'aoe_siege', cost: { food: 0, wood: 400, gold: 200, stone: 0 }, role: 'Clustered Infantry Devastation', baseTorchDamage: 35, dps: 30, icon: '☄️' },
    { id: 'trebuchet', name: 'Trebuchet', type: 'fortress_siege', cost: { food: 0, wood: 400, gold: 150, stone: 0 }, role: 'Long-Range Castle Breaker', baseTorchDamage: 200, dps: 60, icon: '🏰' }
  ],
  4: [
    { id: 'bombard', name: 'Bombard', type: 'heavy_siege', cost: { food: 0, wood: 300, gold: 600, stone: 0 }, role: 'High Explosive Wall Crusher', baseTorchDamage: 340, dps: 90, icon: '💣' },
    { id: 'culverin', name: 'Culverin', type: 'anti_siege', cost: { food: 0, wood: 400, gold: 600, stone: 0 }, role: 'Premier Heavy Anti-Siege', baseTorchDamage: 80, dps: 40, icon: '💥' },
    { id: 'cannon', name: 'Royal Cannon', type: 'heavy_siege', civ: 'french', cost: { food: 0, wood: 300, gold: 600, stone: 0 }, role: 'Rapid Packing Heavy Gun', baseTorchDamage: 360, dps: 100, icon: '💥' },
    { id: 'streltsy', name: 'Streltsy', type: 'gunpowder', civ: 'rus', cost: { food: 90, wood: 0, gold: 90, stone: 0 }, role: 'Static Fire Rate Gunpowder Swarm', baseTorchDamage: 24, dps: 28, icon: '🔫' },
    { id: 'elite_royal_knight', name: 'Elite Royal Knight', type: 'heavy_cavalry', civ: 'french', cost: { food: 140, wood: 0, gold: 100, stone: 0 }, role: 'Apex Heavy Cavalry', baseTorchDamage: 30, dps: 29, icon: '🛡️' },
    { id: 'elite_longbowman', name: 'Elite Longbowman', type: 'light_ranged', civ: 'english', cost: { food: 40, wood: 50, gold: 0, stone: 0 }, role: 'Supreme Volley Barrage', baseTorchDamage: 16, dps: 14, icon: '🏹' },
    { id: 'elite_man_at_arms', name: 'Elite Man-at-Arms', type: 'heavy_infantry', cost: { food: 100, wood: 0, gold: 20, stone: 0 }, role: 'Unstoppable Iron Bulwark', baseTorchDamage: 26, dps: 22, icon: '⚔️' }
  ]
};

// Available Buildings per Age with Hit Points, Armor, Rubble Salvage, and Icon
const BUILDINGS_CATALOG = {
  1: [
    { id: 'house', name: 'House', cost: { wood: 50 }, maxHp: 500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.2, rubbleDrop: { wood: 25, gold: 5, stone: 0 }, svgKey: 'house', purpose: '+10 Population Room', icon: '🏠', hotkey: 'qq' },
    { id: 'mill', name: 'Mill', cost: { wood: 50 }, maxHp: 750, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 35, gold: 15, stone: 0 }, svgKey: 'mill', purpose: 'Food Dropoff & Farming Tech', icon: '🌾', hotkey: 'qw' },
    { id: 'lumber_camp', name: 'Lumber Camp', cost: { wood: 50 }, maxHp: 750, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 45, gold: 10, stone: 0 }, svgKey: 'lumber_camp', purpose: 'Wood Dropoff & Forestry', icon: '🪓', hotkey: 'qe' },
    { id: 'mining_camp', name: 'Mining Camp', cost: { wood: 50 }, maxHp: 750, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 25, gold: 25, stone: 10 }, svgKey: 'mining_camp', purpose: 'Gold & Stone Extraction', icon: '⛏️', hotkey: 'qr' },
    { id: 'barracks', name: 'Barracks', cost: { wood: 150 }, maxHp: 1500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 75, gold: 25, stone: 0 }, svgKey: 'barracks', purpose: 'Infantry Training', icon: '⛺', hotkey: 'qa' },
    { id: 'outpost', name: 'Outpost', cost: { wood: 100 }, maxHp: 1000, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.1, rubbleDrop: { wood: 50, gold: 20, stone: 10 }, svgKey: 'outpost', purpose: 'Vision & Arrow Defenses', icon: '🗼', hotkey: 'qt' }
  ],
  2: [
    { id: 'council_hall', name: 'Council Hall (Landmark)', civ: 'english', cost: { food: 400, gold: 200 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 150, gold: 100, stone: 40 }, svgKey: 'council_hall', purpose: '2x Speed Longbowman Factory', icon: '🏛️' },
    { id: 'school_of_cavalry', name: 'School of Cavalry (Landmark)', civ: 'french', cost: { food: 400, gold: 200 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 150, gold: 100, stone: 40 }, svgKey: 'school_of_cavalry', purpose: '20% Cheaper & Faster Knights', icon: '🐎' },
    { id: 'aachen_chapel', name: 'Aachen Chapel (Landmark)', civ: 'hre', cost: { food: 400, gold: 200 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 150, gold: 120, stone: 30 }, svgKey: 'aachen_chapel', purpose: 'Mass Aura Prelate Buff', icon: '⛪' },
    { id: 'silver_tree', name: 'The Silver Tree (Landmark)', civ: 'mongols', cost: { food: 400, gold: 200 }, maxHp: 4000, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.1, rubbleDrop: { wood: 160, gold: 120, stone: 20 }, svgKey: 'silver_tree', purpose: '50% Faster & Cheaper Traders', icon: '🌳' },
    { id: 'golden_gate', name: 'The Golden Gate (Landmark)', civ: 'rus', cost: { food: 400, gold: 200 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 150, gold: 110, stone: 40 }, svgKey: 'golden_gate', purpose: 'Favorable Resource Tickets', icon: '⛩️' },
    { id: 'house_of_wisdom', name: 'House of Wisdom (Landmark)', civ: 'abbasid', cost: { food: 400, gold: 200 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 150, gold: 110, stone: 40 }, svgKey: 'house_of_wisdom', purpose: 'Wing Advancement & Free Tech', icon: '🕌' },
    { id: 'archery_range', name: 'Archery Range', cost: { wood: 150 }, maxHp: 1500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 80, gold: 30, stone: 0 }, svgKey: 'archery_range', purpose: 'Train Bow & Crossbow Units', icon: '🏹', hotkey: 'qs' },
    { id: 'stable', name: 'Stable', cost: { wood: 150 }, maxHp: 1500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 80, gold: 30, stone: 0 }, svgKey: 'stable', purpose: 'Train Mounted Units', icon: '🏇', hotkey: 'qd' },
    { id: 'blacksmith', name: 'Blacksmith', cost: { wood: 150 }, maxHp: 1500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 60, gold: 40, stone: 20 }, svgKey: 'blacksmith', purpose: 'Armor & Weapon Upgrades', icon: '⚒️', hotkey: 'qf' },
    { id: 'town_center', name: 'Town Center (2nd TC)', cost: { wood: 400, stone: 300 }, maxHp: 3000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 0.9, rubbleDrop: { wood: 180, gold: 100, stone: 120 }, svgKey: 'town_center', purpose: 'Booming Worker Production', icon: '🏰', hotkey: 'tc' },
    { id: 'market', name: 'Market', cost: { wood: 100 }, maxHp: 1200, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 50, gold: 60, stone: 0 }, svgKey: 'market', purpose: 'Trade Routes & Commodity Exchange', icon: '⚖️', hotkey: 'qm' }
  ],
  3: [
    { id: 'white_tower', name: 'White Tower (Landmark)', civ: 'english', cost: { food: 1200, gold: 600 }, maxHp: 7000, armor: { ranged: 50, melee: 10, fire: 0 }, siegeVulnerability: 0.8, rubbleDrop: { wood: 200, gold: 200, stone: 250 }, svgKey: 'white_tower', purpose: 'Full Keep + All Production Facilities', icon: '🏰' },
    { id: 'royal_institute', name: 'Royal Institute (Landmark)', civ: 'french', cost: { food: 1200, gold: 600 }, maxHp: 6000, armor: { ranged: 50, melee: 8, fire: 0 }, siegeVulnerability: 0.85, rubbleDrop: { wood: 200, gold: 220, stone: 150 }, svgKey: 'royal_institute', purpose: 'Cheap Unique French Techs', icon: '🏛️' },
    { id: 'regnitz_cathedral', name: 'Regnitz Cathedral (Landmark)', civ: 'hre', cost: { food: 1200, gold: 600 }, maxHp: 6500, armor: { ranged: 50, melee: 8, fire: 0 }, siegeVulnerability: 0.85, rubbleDrop: { wood: 180, gold: 260, stone: 160 }, svgKey: 'regnitz_cathedral', purpose: 'Relics generate +200% Gold', icon: '⛪' },
    { id: 'kurultai', name: 'Kurultai (Landmark)', civ: 'mongols', cost: { food: 1200, gold: 600 }, maxHp: 5000, armor: { ranged: 50, melee: 5, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 220, gold: 200, stone: 80 }, svgKey: 'kurultai', purpose: 'Aura of +20% Damage & Healing', icon: '⛺' },
    { id: 'high_armory', name: 'High Armory (Landmark)', civ: 'rus', cost: { food: 1200, gold: 600 }, maxHp: 6000, armor: { ranged: 50, melee: 8, fire: 0 }, siegeVulnerability: 0.85, rubbleDrop: { wood: 240, gold: 200, stone: 140 }, svgKey: 'high_armory', purpose: 'Discount Siege + Unique Tech', icon: '🛡️' },
    { id: 'siege_workshop', name: 'Siege Workshop', cost: { wood: 300 }, maxHp: 2100, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 120, gold: 60, stone: 30 }, svgKey: 'siege_workshop', purpose: 'Construct Springalds & Mangonels', icon: '⚙️', hotkey: 'qw_siege' },
    { id: 'keep', name: 'Keep (Stone Fortress)', cost: { stone: 800 }, maxHp: 5000, armor: { ranged: 50, melee: 10, fire: 0 }, siegeVulnerability: 0.75, rubbleDrop: { wood: 100, gold: 150, stone: 300 }, svgKey: 'keep', purpose: 'Area Denial & Springald Emplacements', icon: '🏰', hotkey: 'qk' },
    { id: 'monastery', name: 'Monastery', cost: { wood: 200 }, maxHp: 1800, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 90, gold: 80, stone: 20 }, svgKey: 'monastery', purpose: 'Train Monks & House Sacred Relics', icon: '⛪', hotkey: 'qy' }
  ],
  4: [
    { id: 'red_palace', name: 'Red Palace (Landmark)', civ: 'french', cost: { food: 2400, gold: 1200 }, maxHp: 9000, armor: { ranged: 50, melee: 15, fire: 0 }, siegeVulnerability: 0.7, rubbleDrop: { wood: 300, gold: 400, stone: 400 }, svgKey: 'red_palace', purpose: 'Deadly Arbalest Garrison Barrage', icon: '🏰' },
    { id: 'wynguard_palace', name: 'Wynguard Palace (Landmark)', civ: 'english', cost: { food: 2400, gold: 1200 }, maxHp: 8000, armor: { ranged: 50, melee: 12, fire: 0 }, siegeVulnerability: 0.75, rubbleDrop: { wood: 300, gold: 350, stone: 350 }, svgKey: 'wynguard_palace', purpose: 'Cheap Diverse Army Batches', icon: '🏰' },
    { id: 'palace_of_swabia', name: 'Palace of Swabia (Landmark)', civ: 'hre', cost: { food: 2400, gold: 1200 }, maxHp: 8000, armor: { ranged: 50, melee: 12, fire: 0 }, siegeVulnerability: 0.75, rubbleDrop: { wood: 300, gold: 350, stone: 350 }, svgKey: 'palace_of_swabia', purpose: '3x Speed 75% Cheaper Villagers', icon: '🏰' },
    { id: 'spasskaya_tower', name: 'Spasskaya Tower (Landmark)', civ: 'rus', cost: { food: 2400, gold: 1200 }, maxHp: 8500, armor: { ranged: 50, melee: 15, fire: 0 }, siegeVulnerability: 0.7, rubbleDrop: { wood: 300, gold: 350, stone: 400 }, svgKey: 'spasskaya_tower', purpose: 'Indestructible Cannon Bastion', icon: '🗼' },
    { id: 'university', name: 'University', cost: { wood: 450 }, maxHp: 2500, armor: { ranged: 50, melee: 0, fire: 0 }, siegeVulnerability: 1.0, rubbleDrop: { wood: 150, gold: 120, stone: 50 }, svgKey: 'university', purpose: 'Elite Technologies & Chemistry', icon: '🏛️', hotkey: 'qu' },
    { id: 'wonder', name: 'Wonder of the World', cost: { food: 6000, wood: 6000, gold: 6000, stone: 6000 }, maxHp: 15000, armor: { ranged: 50, melee: 20, fire: 0 }, siegeVulnerability: 0.6, rubbleDrop: { wood: 1000, gold: 1500, stone: 1500 }, svgKey: 'wonder', purpose: '15-Minute Countdown Victory', icon: '🌟' }
  ]
};

// RTS Hotkey Dictionary - standard grid hotkeys mapped to units and buildings
const RTS_HOTKEYS = {
  // Economic & basic buildings (Worker grid)
  qq: { code: 'qq', label: 'Q -> Q', name: 'House', type: 'build', category: 'economy', targetId: 'house', age: 1, cost: { wood: 50 }, icon: '🏠', description: 'Construct a House (+10 pop)' },
  qw: { code: 'qw', label: 'Q -> W', name: 'Mill', type: 'build', category: 'economy', targetId: 'mill', age: 1, cost: { wood: 50 }, icon: '🌾', description: 'Construct a Mill (food dropoff)' },
  qe: { code: 'qe', label: 'Q -> E', name: 'Lumber Camp', type: 'build', category: 'economy', targetId: 'lumber_camp', age: 1, cost: { wood: 50 }, icon: '🪓', description: 'Construct a Lumber Camp' },
  qr: { code: 'qr', label: 'Q -> R', name: 'Mining Camp', type: 'build', category: 'economy', targetId: 'mining_camp', age: 1, cost: { wood: 50 }, icon: '⛏️', description: 'Construct a Mining Camp' },
  qt: { code: 'qt', label: 'Q -> T', name: 'Outpost', type: 'build', category: 'defense', targetId: 'outpost', age: 1, cost: { wood: 100 }, icon: '🗼', description: 'Construct an Outpost' },

  // Military buildings
  qa: { code: 'qa', label: 'Q -> A', name: 'Barracks', type: 'build', category: 'military', targetId: 'barracks', age: 1, cost: { wood: 150 }, icon: '⛺', description: 'Construct a Barracks' },
  qs: { code: 'qs', label: 'Q -> S', name: 'Archery Range', type: 'build', category: 'military', targetId: 'archery_range', age: 2, cost: { wood: 150 }, icon: '🏹', description: 'Construct an Archery Range' },
  qd: { code: 'qd', label: 'Q -> D', name: 'Stable', type: 'build', category: 'military', targetId: 'stable', age: 2, cost: { wood: 150 }, icon: '🏇', description: 'Construct a Stable' },
  qf: { code: 'qf', label: 'Q -> F', name: 'Blacksmith', type: 'build', category: 'tech', targetId: 'blacksmith', age: 2, cost: { wood: 150 }, icon: '⚒️', description: 'Construct a Blacksmith' },

  // Unit production shortcuts (from Town Center or production buildings)
  qv: { code: 'qv', label: 'Q -> V', name: 'Train Villager', type: 'deploy', category: 'unit', targetId: 'villager', age: 1, cost: { food: 50 }, icon: '🧑‍🌾', description: 'Queue a Villager at Town Center' },
  qc: { code: 'qc', label: 'Q -> C', name: 'Train Scout', type: 'deploy', category: 'unit', targetId: 'scout', age: 1, cost: { food: 90 }, icon: '🏇', description: 'Queue a Scout at Town Center' },
  q1: { code: 'q1', label: 'Q -> 1', name: 'Train Spearman', type: 'deploy', category: 'unit', targetId: 'spearman', age: 2, cost: { food: 60, wood: 20 }, icon: '🗡️', description: 'Queue Spearman at Barracks' },
  q2: { code: 'q2', label: 'Q -> 2', name: 'Train Archer', type: 'deploy', category: 'unit', targetId: 'archer', age: 2, cost: { food: 30, wood: 50 }, icon: '🏹', description: 'Queue Archer at Range' },
  q3: { code: 'q3', label: 'Q -> 3', name: 'Train Horseman', type: 'deploy', category: 'unit', targetId: 'horseman', age: 2, cost: { food: 100, wood: 20 }, icon: '🐎', description: 'Queue Horseman at Stable' },
  q4: { code: 'q4', label: 'Q -> 4', name: 'Train Ram / Siege', type: 'deploy', category: 'siege', targetId: 'battering_ram', age: 2, cost: { wood: 250 }, icon: '🪵', description: 'Build Battering Ram' },
  q0: { code: 'q0', label: 'Q -> 0', name: 'Train Bombard', type: 'deploy', category: 'siege', targetId: 'bombard', age: 4, cost: { wood: 300, gold: 600 }, icon: '💣', description: 'Deploy Heavy Bombard' }
};

// Siege Rush & Weapon Combat Specifications
const SIEGE_WEAPONS_CATALOG = {
  battering_ram: {
    id: 'battering_ram',
    name: 'Battering Ram',
    baseDamage: 250,
    siegeMultiplier: 2.5,
    speed: 'slow',
    description: 'Devastating against defensive structures, high ranged armor',
    minAge: 2
  },
  trebuchet: {
    id: 'trebuchet',
    name: 'Traction / Counterweight Trebuchet',
    baseDamage: 450,
    siegeMultiplier: 3.0,
    speed: 'very_slow',
    description: 'Ultra-long range keep breaker',
    minAge: 3
  },
  mangonel: {
    id: 'mangonel',
    name: 'Mangonel Catapult',
    baseDamage: 120,
    siegeMultiplier: 1.5,
    speed: 'slow',
    description: 'Moderate structural damage with wide splash',
    minAge: 3
  },
  bombard: {
    id: 'bombard',
    name: 'Heavy Gunpowder Bombard',
    baseDamage: 650,
    siegeMultiplier: 3.5,
    speed: 'slow',
    description: 'Supreme fortress and wall demolisher',
    minAge: 4
  },
  cannon: {
    id: 'cannon',
    name: 'Royal Cannon',
    baseDamage: 700,
    siegeMultiplier: 3.6,
    speed: 'moderate',
    description: 'Rapid-firing French heavy artillery',
    minAge: 4
  }
};

// Lookup helper for building profile across all ages
function findBuildingProfile(targetBuildingId, age = null) {
  if (age && BUILDINGS_CATALOG[age]) {
    const found = BUILDINGS_CATALOG[age].find(b => b.id === targetBuildingId);
    if (found) return found;
  }
  for (const a of [1, 2, 3, 4]) {
    const match = (BUILDINGS_CATALOG[a] || []).find(b => b.id === targetBuildingId);
    if (match) return match;
  }
  return {
    id: targetBuildingId,
    name: targetBuildingId.replace(/_/g, ' ').toUpperCase(),
    maxHp: 2000,
    armor: { ranged: 50, melee: 0, fire: 0 },
    siegeVulnerability: 1.0,
    rubbleDrop: { wood: 50, gold: 30, stone: 10 },
    svgKey: 'building'
  };
}

// Unit lookup helper across catalog
function findUnitProfile(unitType, age = null) {
  if (age && UNITS_CATALOG[age]) {
    const found = UNITS_CATALOG[age].find(u => u.id === unitType);
    if (found) return found;
  }
  for (const a of [4, 3, 2, 1]) {
    const match = (UNITS_CATALOG[a] || []).find(u => u.id === unitType);
    if (match) return match;
  }
  return {
    id: unitType,
    name: unitType,
    baseTorchDamage: 12,
    dps: 10
  };
}

// ---------------------------------------------------------------------------
// Multi-Age Staged Scenarios, Defensive Structures, & Siege Engine
// ---------------------------------------------------------------------------

// Archetype structural stats & armor specifications
const STRUCTURAL_STATS = {
  outpost: {
    name: 'Outpost',
    type: 'wood',
    baseHp: 750,
    rangedArmor: 0,
    fireArmor: 0,
    siegeDamageReduction: 0.10,
    svgTemplate: 'outpost',
    lootRatio: { wood: 0.8, gold: 0.2, stone: 0.0 }
  },
  palisade_gate: {
    name: 'Palisade Gate',
    type: 'wood',
    baseHp: 1250,
    rangedArmor: 2,
    fireArmor: 0,
    siegeDamageReduction: 0.15,
    svgTemplate: 'gate',
    lootRatio: { wood: 0.9, gold: 0.1, stone: 0.0 }
  },
  barracks: {
    name: 'Barracks',
    type: 'wood',
    baseHp: 1500,
    rangedArmor: 0,
    fireArmor: 0,
    siegeDamageReduction: 0.20,
    svgTemplate: 'barracks',
    lootRatio: { wood: 0.8, gold: 0.2, stone: 0.0 }
  },
  town_center: {
    name: 'Town Center',
    type: 'hybrid',
    baseHp: 2400,
    rangedArmor: 5,
    fireArmor: 0,
    siegeDamageReduction: 0.30,
    svgTemplate: 'town_center',
    lootRatio: { wood: 0.5, gold: 0.3, stone: 0.2 }
  },
  stone_keep: {
    name: 'Stone Keep',
    type: 'stone',
    baseHp: 5000,
    rangedArmor: 50,
    fireArmor: 10,
    siegeDamageReduction: 0.50,
    svgTemplate: 'keep',
    lootRatio: { wood: 0.2, gold: 0.3, stone: 0.5 }
  },
  wonder: {
    name: 'Imperial Wonder',
    type: 'stone',
    baseHp: 8000,
    rangedArmor: 60,
    fireArmor: 15,
    siegeDamageReduction: 0.60,
    svgTemplate: 'wonder',
    lootRatio: { wood: 0.3, gold: 0.4, stone: 0.3 }
  }
};

// Staged Scenarios for each Age (Age 1 to 4)
const AGES_STAGES = {
  1: {
    ageNumber: 1,
    name: 'Dark Age',
    title: 'Frontier Outpost Infiltration',
    objective: 'Torch the enemy forward watchtower and wooden perimeter before reinforcement arrives.',
    landmarkTarget: 'Enemy Perimeter Outpost',
    recommendedSiege: 'torch_rush',
    defensiveBuildings: [
      { id: 'bld_age1_outpost_1', baseKey: 'outpost', name: 'Forward Wood Outpost', maxHp: 750, armor: 0, rubbleYield: 120 },
      { id: 'bld_age1_gate_1', baseKey: 'palisade_gate', name: 'Perimeter Palisade Gate', maxHp: 1250, armor: 2, rubbleYield: 180 }
    ]
  },
  2: {
    ageNumber: 2,
    name: 'Feudal Age',
    title: 'Production Encampment Assault',
    objective: 'Deploy battering rams to crumble the reinforced barracks and contest the town expansion.',
    landmarkTarget: 'Military Barracks Hub',
    recommendedSiege: 'battering_ram',
    defensiveBuildings: [
      { id: 'bld_age2_barracks_1', baseKey: 'barracks', name: 'Frontline Barracks', maxHp: 1500, armor: 5, rubbleYield: 240 },
      { id: 'bld_age2_outpost_2', baseKey: 'outpost', name: 'Arrowslit Outpost', maxHp: 1000, armor: 5, rubbleYield: 160 },
      { id: 'bld_age2_tc_1', baseKey: 'town_center', name: 'Feudal Town Center', maxHp: 2400, armor: 10, rubbleYield: 400 }
    ]
  },
  3: {
    ageNumber: 3,
    name: 'Castle Age',
    title: 'Citadel Gatehouse Breach',
    objective: 'Roll forward trebuchets and heavy mangonels to dismantle the enemy stone keep stronghold.',
    landmarkTarget: 'Great Citadel Keep',
    recommendedSiege: 'trebuchet',
    defensiveBuildings: [
      { id: 'bld_age3_keep_1', baseKey: 'stone_keep', name: 'Grand Citadel Keep', maxHp: 5000, armor: 20, rubbleYield: 750 },
      { id: 'bld_age3_barracks_2', baseKey: 'barracks', name: 'Armory Barracks', maxHp: 1800, armor: 10, rubbleYield: 280 },
      { id: 'bld_age3_tc_2', baseKey: 'town_center', name: 'Citadel Town Center', maxHp: 3200, armor: 15, rubbleYield: 500 }
    ]
  },
  4: {
    ageNumber: 4,
    name: 'Imperial Age',
    title: 'Imperial Wonder Demolition',
    objective: 'Unleash heavy bombards and royal cannons to annihilate the sovereign Wonder of the World.',
    landmarkTarget: 'Imperial Sovereign Wonder',
    recommendedSiege: 'bombard',
    defensiveBuildings: [
      { id: 'bld_age4_wonder_1', baseKey: 'wonder', name: 'Wonder of the World', maxHp: 8000, armor: 35, rubbleYield: 1500 },
      { id: 'bld_age4_keep_2', baseKey: 'stone_keep', name: 'Spasskaya Bastion Keep', maxHp: 6500, armor: 30, rubbleYield: 900 },
      { id: 'bld_age4_tc_3', baseKey: 'town_center', name: 'Imperial Capital TC', maxHp: 4000, armor: 25, rubbleYield: 650 }
    ]
  }
};

// Unit siege multiplier table (torch damage vs rams vs artillery)
const SIEGE_DAMAGE_MAP = {
  villager: { baseSiegeDmg: 8, isSiegeWeapon: false, type: 'torch' },
  scout: { baseSiegeDmg: 5, isSiegeWeapon: false, type: 'torch' },
  spearman: { baseSiegeDmg: 16, isSiegeWeapon: false, type: 'torch' },
  man_at_arms: { baseSiegeDmg: 22, isSiegeWeapon: false, type: 'torch' },
  landsknecht: { baseSiegeDmg: 20, isSiegeWeapon: false, type: 'torch' },
  ghulam: { baseSiegeDmg: 24, isSiegeWeapon: false, type: 'torch' },
  horseman: { baseSiegeDmg: 12, isSiegeWeapon: false, type: 'torch' },
  royal_knight: { baseSiegeDmg: 20, isSiegeWeapon: false, type: 'torch' },
  early_knight: { baseSiegeDmg: 18, isSiegeWeapon: false, type: 'torch' },
  keshik: { baseSiegeDmg: 16, isSiegeWeapon: false, type: 'torch' },
  knight: { baseSiegeDmg: 22, isSiegeWeapon: false, type: 'torch' },
  camel_rider: { baseSiegeDmg: 16, isSiegeWeapon: false, type: 'torch' },
  elite_royal_knight: { baseSiegeDmg: 28, isSiegeWeapon: false, type: 'torch' },
  archer: { baseSiegeDmg: 8, isSiegeWeapon: false, type: 'torch' },
  longbowman: { baseSiegeDmg: 9, isSiegeWeapon: false, type: 'torch' },
  crossbowman: { baseSiegeDmg: 10, isSiegeWeapon: false, type: 'torch' },
  arbaletrier: { baseSiegeDmg: 10, isSiegeWeapon: false, type: 'torch' },
  streltsy: { baseSiegeDmg: 18, isSiegeWeapon: false, type: 'gunpowder' },
  battering_ram: { baseSiegeDmg: 220, isSiegeWeapon: true, type: 'blunt_siege' },
  springald: { baseSiegeDmg: 60, isSiegeWeapon: true, type: 'piercing_siege' },
  mangonel: { baseSiegeDmg: 110, isSiegeWeapon: true, type: 'area_siege' },
  trebuchet: { baseSiegeDmg: 450, isSiegeWeapon: true, type: 'heavy_siege' },
  bombard: { baseSiegeDmg: 600, isSiegeWeapon: true, type: 'cannon_siege' },
  cannon: { baseSiegeDmg: 650, isSiegeWeapon: true, type: 'cannon_siege' },
  culverin: { baseSiegeDmg: 140, isSiegeWeapon: true, type: 'precision_siege' }
};

/**
 * Calculates raw siege damage and net damage after building armor.
 */
function calculateSiegeDamage({ squadComposition = [], siegeWeapon = null, targetBuilding }) {
  let totalRawDamage = 0;

  (squadComposition || []).forEach(member => {
    const unitKey = (member.unitType || '').toLowerCase();
    const count = parseInt(member.count, 10) || 0;
    const stats = SIEGE_DAMAGE_MAP[unitKey] || { baseSiegeDmg: 12, isSiegeWeapon: false, type: 'torch' };
    totalRawDamage += stats.baseSiegeDmg * count;
  });

  if (siegeWeapon) {
    const siegeKey = (typeof siegeWeapon === 'string' ? siegeWeapon : siegeWeapon.type || '').toLowerCase();
    const siegeStats = SIEGE_DAMAGE_MAP[siegeKey] || { baseSiegeDmg: 150, isSiegeWeapon: true };
    const siegeCount = (typeof siegeWeapon === 'object' && siegeWeapon.count) ? parseInt(siegeWeapon.count, 10) : 1;
    totalRawDamage += siegeStats.baseSiegeDmg * Math.max(1, siegeCount);
  }

  if (totalRawDamage <= 0) {
    totalRawDamage = 45;
  }

  const armor = targetBuilding.armor || 0;
  const reduction = targetBuilding.siegeDamageReduction || 0;
  const armorMitigation = Math.round(armor * 1.5);
  let netDamage = Math.max(15, Math.round((totalRawDamage - armorMitigation) * (1 - reduction)));

  return {
    rawDamage: totalRawDamage,
    armorMitigation,
    netDamage
  };
}

/**
 * Calculates rubble loot reward when a building takes damage or collapses
 */
function calculateRubbleReward(targetBuilding, damageDealt, isDestroyed) {
  const lootYield = targetBuilding.rubbleYield || 200;
  const lootRatio = targetBuilding.lootRatio || { wood: 0.6, gold: 0.2, stone: 0.2 };

  const fraction = isDestroyed ? 1.0 : Math.min(0.5, damageDealt / (targetBuilding.maxHp || 1000));
  const totalAmount = Math.max(20, Math.round(lootYield * fraction));

  return {
    wood: Math.round(totalAmount * (lootRatio.wood || 0.5)),
    gold: Math.round(totalAmount * (lootRatio.gold || 0.3)),
    stone: Math.round(totalAmount * (lootRatio.stone || 0.2)),
    total: totalAmount
  };
}

/**
 * Calculates structural siege damage and rubble yield for a rush-crush attack
 */
function calculateRushCrushCombat({
  age = 2,
  targetBuildingId,
  currentHp = null,
  attackingSquad = { unitType: 'spearman', count: 10 },
  siegeWeapon = null
}) {
  const building = findBuildingProfile(targetBuildingId, age);
  const maxHp = building.maxHp;
  const startingHp = (typeof currentHp === 'number' && !isNaN(currentHp)) ? Math.max(0, currentHp) : maxHp;

  const squadUnitType = (attackingSquad && attackingSquad.unitType) || 'spearman';
  const squadCount = Math.max(1, (attackingSquad && attackingSquad.count) || 8);
  const unitProfile = findUnitProfile(squadUnitType, age);
  const torchDamagePerUnit = unitProfile.baseTorchDamage || 12;

  const armorMitigation = Math.max(0, (building.armor && building.armor.melee) || 0);
  const effectiveTorchPerUnit = Math.max(4, torchDamagePerUnit - (armorMitigation * 0.5));
  let totalSquadDamage = squadCount * effectiveTorchPerUnit;

  let siegeDamage = 0;
  let siegeInfo = null;
  if (siegeWeapon && SIEGE_WEAPONS_CATALOG[siegeWeapon]) {
    siegeInfo = SIEGE_WEAPONS_CATALOG[siegeWeapon];
    const vuln = building.siegeVulnerability || 1.0;
    siegeDamage = Math.round(siegeInfo.baseDamage * siegeInfo.siegeMultiplier * vuln);
  }

  const ageMultiplier = 1 + ((age - 1) * 0.15);
  const rawDamage = Math.round((totalSquadDamage + siegeDamage) * ageMultiplier);
  const damageDealt = Math.min(startingHp, rawDamage);
  const remainingHp = Math.max(0, startingHp - damageDealt);
  const buildingDestroyed = remainingHp === 0;

  const rubbleDrop = {
    wood: buildingDestroyed ? (building.rubbleDrop ? building.rubbleDrop.wood : 50) : Math.round((building.rubbleDrop ? building.rubbleDrop.wood : 50) * (damageDealt / maxHp)),
    gold: buildingDestroyed ? (building.rubbleDrop ? building.rubbleDrop.gold : 30) : Math.round((building.rubbleDrop ? building.rubbleDrop.gold : 30) * (damageDealt / maxHp)),
    stone: buildingDestroyed ? (building.rubbleDrop ? building.rubbleDrop.stone : 20) : Math.round((building.rubbleDrop ? building.rubbleDrop.stone : 20) * (damageDealt / maxHp))
  };

  const feedback = [];
  if (buildingDestroyed) {
    feedback.push(`💥 Structural Collapse! ${building.name} reduced to rubble by ${squadCount}x ${unitProfile.name}${siegeInfo ? ` & ${siegeInfo.name}` : ''}!`);
    feedback.push(`🧱 Plundered Salvage: +${rubbleDrop.wood} Wood, +${rubbleDrop.gold} Gold, +${rubbleDrop.stone} Stone.`);
  } else {
    feedback.push(`🔥 Assault ongoing against ${building.name}: Dealt ${damageDealt} siege damage (${remainingHp}/${maxHp} HP left).`);
    if (!siegeWeapon && remainingHp > 1000) {
      feedback.push(`💡 Tip: Deploy a Battering Ram or Trebuchet to crush high-HP fortifications faster.`);
    }
  }

  return {
    damageDealt,
    buildingDestroyed,
    remainingHp,
    maxHp,
    rubbleDrop,
    feedback: feedback.join(' '),
    buildingProfile: {
      id: building.id,
      name: building.name,
      maxHp: building.maxHp,
      armor: building.armor,
      siegeVulnerability: building.siegeVulnerability,
      svgKey: building.svgKey
    }
  };
}

// Strategic Evaluation Engine
function evaluatePlayerTurn({ playerCiv, opponentCiv, age, units = [], buildings = [], villagerSplit = {}, upgrades = [], destroyFocus = null, rushCrushTarget = null }) {
  const civInfo = CIV_DATA[playerCiv] || CIV_DATA.english;
  const oppInfo = CIV_DATA[opponentCiv] || CIV_DATA.french;
  const agePref = civInfo.preferredAges[age] || civInfo.preferredAges[1];
  const oppAgePref = oppInfo.preferredAges[age] || oppInfo.preferredAges[1];

  let score = 0;
  const maxScore = 100;
  const feedback = [];
  const counterBreakdown = [];

  const targetEco = agePref.eco;
  const vFood = Number(villagerSplit.food) || 0;
  const vWood = Number(villagerSplit.wood) || 0;
  const vGold = Number(villagerSplit.gold) || 0;
  const vStone = Number(villagerSplit.stone) || 0;
  const totalVills = vFood + vWood + vGold + vStone;

  const targetTotal = targetEco.food + targetEco.wood + targetEco.gold + targetEco.stone;
  const villCountRatio = Math.min(1.2, Math.max(0.2, totalVills / (targetTotal || 1)));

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

  let combatScore = 0;
  const oppExpectedUnits = oppAgePref.recommendedUnits;
  let counterAdvantageCount = 0;
  let unitSynergyCount = 0;

  if (!units || units.length === 0) {
    feedback.push(`⚔️ Warning: No military units fielded this age! You left your settlement vulnerable.`);
  } else {
    units.forEach(unitId => {
      if (agePref.recommendedUnits.includes(unitId)) {
        unitSynergyCount++;
      }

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

  if (rushCrushTarget && rushCrushTarget.destroyed) {
    score += 5;
    feedback.push(`💥 Decisive Siege Rush: Opponent ${rushCrushTarget.name || 'landmark'} was completely leveled!`);
  }

  score += tacticalFocusScore;
  score = Math.min(maxScore, Math.max(10, score));

  const isFinalAge = (age >= 4);
  let victorySummary = null;
  if (isFinalAge) {
    const victoryLevel = score >= 80 ? 'Decisive Victory' : (score >= 60 ? 'Hard-Fought Victory' : 'Tactical Standoff');
    victorySummary = {
      result: score >= 60 ? 'Victory' : 'Defeat',
      title: victoryLevel,
      finalScore: score,
      details: score >= 60
        ? `You successfully dismantled ${oppInfo.name}'s empire through superior counter play, siege rush execution, and macro efficiency.`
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
  RTS_HOTKEYS,
  SIEGE_WEAPONS_CATALOG,
  COUNTER_MATRIX,
  AGES_STAGES,
  STRUCTURAL_STATS,
  SIEGE_DAMAGE_MAP,
  findBuildingProfile,
  findUnitProfile,
  calculateSiegeDamage,
  calculateRubbleReward,
  calculateRushCrushCombat,
  evaluatePlayerTurn
};
