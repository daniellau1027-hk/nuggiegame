/* =========================================================================
 * NUGGIE GAME DATA CATALOGS — Sectors, Skins, Drip, Emotes, Weapons & Vehicles
 * ========================================================================= */
window.NUGGIE_DATA = {
  SECTOR_NAMES: [
    'Forest & Castle', 'Combat Arena', 'Neon Racing', 'Haunted Swamp',
    'FIFA Stadium', 'Void Abyss', 'Sky Parkour', 'Death Garden', 'Carnival of Ruin',
    'Kaiju Breach', 'Derelict Sky Train', 'Mirror Duel'
  ],

  TERRAIN_38_LIST: [
    'Central Camp Hub', 'Emerald Whisper Woods', 'Sunlit Clover Meadow', 'Sky-Piercing Alpine Peaks',
    'Obsidian Magma Volcano', 'Glacier Crystal Highlands', 'Red-Rock Canyon Mesas', 'Cherry Blossom Sakura Grove',
    'Golden Dune Oasis', 'Turquoise Mirror Lake', 'Northern Sapphire Sea', 'Royal Dreadnought Castle Grounds',
    'Bandit Crossroads', 'Ancient Stone Aqueduct', 'Amber Pine Ridge', 'Misty Fern Hollow',
    'Basalt Pillar Valley', 'Starlight Observatory Hill', 'Sunken Temple Ruins', 'Frostbite Tundra',
    'Crimson Maple Trail', 'Thunderhead Plateau', 'Gilded Wheat Plains', 'Crystal Cavern Outcrop',
    'Emerald Bamboo Thicket', 'Volcanic Ash Flats', 'Highland Windmill Downs', 'Cobalt Fjord Shore',
    'Sunstone Terraces', 'Moonlit Silver Glade', 'Ironforge Quarry', 'Wildflower Basin',
    'Dragonspine Crag', 'Lagoon Palm Sandbar', 'Whispering Willow Marsh', 'Cloudbreak Summit',
    'Titan Footstep Crater', 'Horizon Overlook'
  ],

  NUGGIE_SKINS: [
    { name: 'Original Crispy Gold', body: 0xf59e0b, crust: 0x38bdf8, metal: 0.15 },
    { name: 'Spicy Nashville Red', body: 0xef4444, crust: 0xfacc15, metal: 0.2 },
    { name: 'Cyber Neon Cyan', body: 0x06b6d4, crust: 0xf472b6, metal: 0.45 },
    { name: '24K Royal Bullion', body: 0xfacc15, crust: 0xffffff, metal: 0.85 },
    { name: 'Shadow Ninja Obsidian', body: 0x1e293b, crust: 0xef4444, metal: 0.4 },
    { name: 'Matcha Green Tea', body: 0x22c55e, crust: 0xfef08a, metal: 0.15 },
    { name: 'Galaxy Void Purple', body: 0x7c3aed, crust: 0x38bdf8, metal: 0.5 },
    { name: 'Sakura Strawberry', body: 0xf472b6, crust: 0xffffff, metal: 0.2 },
    { name: 'Arctic Glacier Ice', body: 0xbae6fd, crust: 0x0284c7, metal: 0.6 },
    { name: 'Magma Core Lava', body: 0xea580c, crust: 0xfef08a, metal: 0.35 },
    { name: 'Emerald Dragon', body: 0x10b981, crust: 0xf59e0b, metal: 0.55 },
    { name: 'Chrome Titanium', body: 0x94a3b8, crust: 0x38bdf8, metal: 0.9 },
    { name: 'Blueberry Slush', body: 0x3b82f6, crust: 0xfacc15, metal: 0.25 },
    { name: 'Honey Mustard', body: 0xeab308, crust: 0x78350f, metal: 0.2 },
    { name: 'Cotton Candy', body: 0xe879f9, crust: 0x67e8f9, metal: 0.25 },
    { name: 'Camo Ranger', body: 0x4d7c0f, crust: 0xd97706, metal: 0.2 },
    { name: 'Platinum Diamond', body: 0xe2e8f0, crust: 0x38bdf8, metal: 0.95 },
    { name: 'Sunset Coral', body: 0xfb7185, crust: 0xfde047, metal: 0.25 },
    { name: 'Electric Lime', body: 0x84cc16, crust: 0x0f172a, metal: 0.3 },
    { name: 'Midnight Indigo', body: 0x312e81, crust: 0xc084fc, metal: 0.45 },
    { name: 'Copper Steampunk', body: 0xb45309, crust: 0x22d3ee, metal: 0.75 },
    { name: 'Ghostly Ectoplasm', body: 0x99f6e4, crust: 0x34d399, metal: 0.3 },
    { name: 'Crimson Samurai', body: 0x991b1b, crust: 0xfacc15, metal: 0.6 },
    { name: 'Rainbow Starlight', body: 0xf43f5e, crust: 0x38bdf8, metal: 0.7 },
    { name: '⚡ Obsidian Oni', body: 0x0b0b12, crust: 0xff2d55, metal: 0.85, glow: 0xff2d55, glowI: 0.55, rough: 0.22, price: 4200 },
    { name: '🔷 Cyber Ronin', body: 0x0ea5b7, crust: 0x22d3ee, metal: 0.92, glow: 0x22d3ee, glowI: 0.7, rough: 0.18, price: 6500 },
    { name: '🌋 Molten Core', body: 0x2b0a00, crust: 0xff7a18, metal: 0.4, glow: 0xff5a00, glowI: 1.15, rough: 0.55, price: 9000 },
    { name: '❄️ Frost Sovereign', body: 0xdbeafe, crust: 0x38bdf8, metal: 0.8, glow: 0x7dd3fc, glowI: 0.45, rough: 0.12, price: 7500 },
    { name: '🌈 Holo Prism', body: 0xe879f9, crust: 0x67e8f9, metal: 0.95, glow: 0xa855f7, glowI: 0.85, rough: 0.08, price: 12000 },
    { name: '💀 Blood Moon', body: 0x450a0a, crust: 0xef4444, metal: 0.6, glow: 0xdc2626, glowI: 0.8, rough: 0.3, price: 10000 },
    { name: '🐉 Dragon Scale', body: 0x064e3b, crust: 0xfacc15, metal: 0.88, glow: 0x34d399, glowI: 0.4, rough: 0.24, price: 15000 },
    { name: '👑 Void Monarch', body: 0x1e1b4b, crust: 0xa855f7, metal: 0.9, glow: 0xa855f7, glowI: 1.0, rough: 0.16, price: 18000 },
    { name: '☀️ Sun God Ascendant', body: 0xfacc15, crust: 0xfff7d6, metal: 0.95, glow: 0xffb703, glowI: 1.3, rough: 0.1, price: 25000 }
  ],

  NUGGIE_DRIP: [
    { name: 'Cute Sprout Leaf', type: 'sprout', color: 0x22c55e },
    { name: '24K King Crown', type: 'crown', color: 0xfacc15 },
    { name: 'Pro Gamer Headset', type: 'headset', color: 0x38bdf8 },
    { name: 'Angel Halo Ring', type: 'halo', color: 0xfef08a },
    { name: 'Gundam V-Fin Crest', type: 'vfin', color: 0xfacc15 },
    { name: 'Samurai Kabuto Horn', type: 'vfin', color: 0xef4444 },
    { name: 'Cyber Visor Shades', type: 'headset', color: 0xf472b6 },
    { name: 'Lucky Clover Sprout', type: 'sprout', color: 0x4ade80 },
    { name: 'Diamond Sovereign Crown', type: 'crown', color: 0x38bdf8 },
    { name: 'Neon DJ Headphones', type: 'headset', color: 0xa855f7 },
    { name: 'Solar Flare Halo', type: 'halo', color: 0xf97316 },
    { name: 'Mecha Commander Fin', type: 'vfin', color: 0x22d3ee },
    { name: 'Golden Bamboo Leaf', type: 'sprout', color: 0xfacc15 },
    { name: 'Shadow Emperor Crown', type: 'crown', color: 0xf43f5e },
    { name: 'Crimson Studio Cans', type: 'headset', color: 0xef4444 },
    { name: 'Void Star Halo', type: 'halo', color: 0xc084fc },
    { name: 'Unicorn Gundam Crest', type: 'vfin', color: 0xffffff },
    { name: 'Sakura Blossom Leaf', type: 'sprout', color: 0xf472b6 },
    { name: '💸 24K Cuban Chain', type: 'chain', color: 0xfacc15, price: 4200 },
    { name: '🕶️ Cyber Visor Shades', type: 'shades', color: 0x22d3ee, price: 3800 },
    { name: '🧣 Neon Bandana', type: 'bandana', color: 0xef4444, price: 3000 },
    { name: '🦇 Crimson Cape', type: 'cape', color: 0x991b1b, price: 9500 },
    { name: '🔮 Holo Aura Rings', type: 'aura', color: 0xa855f7, price: 11000 },
    { name: '🚀 Jet Wings', type: 'wings', color: 0x38bdf8, price: 14000 },
    { name: '😈 Void Horns', type: 'horns', color: 0x6d28d9, price: 12500 },
    { name: '🔥 Crown of Flames', type: 'crown', color: 0xf97316, price: 8600 },
    { name: 'Emerald Prince Crown', type: 'crown', color: 0x10b981 },
    { name: 'Arctic Sonar Headset', type: 'headset', color: 0xbae6fd },
    { name: 'Plasma Ring Halo', type: 'halo', color: 0x38bdf8 },
    { name: 'Dragon Horn Crest', type: 'vfin', color: 0xf59e0b },
    { name: 'Mint Herb Sprout', type: 'sprout', color: 0x34d399 },
    { name: 'PS5 Platinum Crown', type: 'crown', color: 0xe2e8f0 }
  ],

  EMOTE_LIST: [
    { name: 'Victory Spin', style: 'spin' },
    { name: '30-30-30 Backflip', style: 'flip' },
    { name: 'Nuggie Hop Dance', style: 'hop' },
    { name: 'Breakdance Tornado', style: 'spin' },
    { name: 'Heroic Fist Pump', style: 'hop' },
    { name: 'Zero-G Moonwalk', style: 'flip' },
    { name: 'Gundam Launch Pose', style: 'hop' },
    { name: 'Crispy Shuffle', style: 'spin' },
    { name: 'Champion Somersault', style: 'flip' },
    { name: 'Kawaii Wiggle', style: 'hop' },
    { name: 'Hyper Helix Spin', style: 'spin' },
    { name: 'Skyward Cartwheel', style: 'flip' },
    { name: 'DJ Beat Bounce', style: 'hop' },
    { name: 'Samurai Blade Bow', style: 'hop' },
    { name: 'Turbo Gyroscope', style: 'spin' },
    { name: 'PS5 Platinum Flex', style: 'flip' }
  ],

  GUN_MODELS: [
    { name: 'Golden Nugget Blaster', role: 'Balanced', theme: 'gold', archetype: 'rifle', dmg: 44, rate: 0.18, magSize: 30, reloadTime: 1.0, spread: 0.02, color: 0xfacc15, price: 0, ability: 'Midas Burst — heavy golden shot with coin-spark shockwave' },
    { name: 'Cyber Plasma Rifle', role: 'Rapid', theme: 'plasma', archetype: 'smg', dmg: 42, rate: 0.10, magSize: 42, reloadTime: 1.05, spread: 0.036, color: 0x38bdf8, price: 750, ability: 'Plasma Core — rapid bright energy bolts' },
    { name: 'Frostbite Carbine', role: 'Twin Shot', theme: 'ice', archetype: 'rifle', dmg: 64, rate: 0.18, magSize: 28, reloadTime: 1.05, spread: 0.022, color: 0x7dd3fc, price: 1400, ability: 'Cryo Shards — twin icy shots with frost burst' },
    { name: 'Thunderbolt Striker', role: '3-Burst', theme: 'electric', archetype: 'smg', dmg: 74, rate: 0.14, magSize: 36, reloadTime: 1.1, spread: 0.03, color: 0x22d3ee, price: 2400, ability: 'Chain Spark — rapid three-bolt electric volley' },
    { name: 'Valkyrie Repeater', role: 'Twin Spread', theme: 'valkyrie', archetype: 'rifle', dmg: 92, rate: 0.16, magSize: 32, reloadTime: 1.1, spread: 0.024, color: 0xec4899, price: 3600, ability: 'Aerial Volley — high-velocity twin plasma spread' },
    { name: 'Dragonfire Cannon', role: 'Flame Fan', theme: 'fire', archetype: 'heavy', dmg: 128, rate: 0.30, magSize: 18, reloadTime: 1.3, spread: 0.028, color: 0xef4444, price: 5200, ability: 'Dragon Breath — three-bolt inferno wave' },
    { name: 'Hyperion Solar Lance', role: 'Beam', theme: 'solar', archetype: 'rifle', dmg: 145, rate: 0.20, magSize: 24, reloadTime: 1.15, spread: 0.012, color: 0xf59e0b, price: 7200, ability: 'Solar Lance — focused blazing beam shot' },
    { name: 'Barrett .50 Deadeye', role: 'Precision', theme: 'barrett', archetype: 'sniper', dmg: 260, rate: 0.48, magSize: 10, reloadTime: 1.3, spread: 0.004, color: 0x64748b, price: 9500, ability: 'Deadeye — extreme-range high-impact sniper shot' },
    { name: 'Omega Rail Disruptor', role: 'Piercing', theme: 'rail', archetype: 'sniper', dmg: 320, rate: 0.46, magSize: 10, reloadTime: 1.35, spread: 0.004, color: 0xa855f7, price: 12500, ability: 'Rail Pierce — hypersonic heavy rail slug' },
    { name: 'Nova Singularity Launcher', role: 'Apex Heavy', theme: 'nova', archetype: 'heavy', dmg: 380, rate: 0.36, magSize: 14, reloadTime: 1.4, spread: 0.014, color: 0xf0abfc, price: 16000, ability: 'Nova Pop — massive explosive pulse on impact' }
  ],

  MELEE_MODELS: [
    { name: 'Flaming Katana', role: 'Fast Blade', shape: 'sword', dmg: 155, reach: 5.5, cooldown: 0.28, color: 0xf97316, price: 0 },
    { name: '24K Golden Frying Pan', role: 'Heavy Bonk', shape: 'pan', dmg: 190, reach: 5.3, cooldown: 0.31, color: 0xfacc15, price: 650 },
    { name: 'Sakura Dual Blades', role: 'Rapid Slash', shape: 'sword', dmg: 215, reach: 5.6, cooldown: 0.24, color: 0xec4899, price: 1200 },
    { name: 'Frostbite Halberd', role: 'Long Reach', shape: 'spear', dmg: 255, reach: 7.0, cooldown: 0.32, color: 0x22d3ee, price: 2000 },
    { name: 'Gundam Beam Saber', role: 'Energy Blade', shape: 'sword', dmg: 295, reach: 6.0, cooldown: 0.26, color: 0xec4899, price: 3200 },
    { name: 'Dragon Fang Spear', role: 'Piercing', shape: 'spear', dmg: 340, reach: 7.2, cooldown: 0.30, color: 0xf97316, price: 4600 },
    { name: 'Cyber Energy Greatsword', role: 'Heavy Cleave', shape: 'sword', dmg: 390, reach: 6.2, cooldown: 0.32, color: 0x38bdf8, price: 6200 },
    { name: 'Thunder Hammer', role: 'Crush', shape: 'hammer', dmg: 480, reach: 5.8, cooldown: 0.42, color: 0xfacc15, price: 8200 },
    { name: 'Plasma Chainsaw', role: 'Shredder', shape: 'sword', dmg: 510, reach: 6.0, cooldown: 0.27, color: 0x38bdf8, price: 10500 },
    { name: 'Obsidian Cleaver', role: 'Executioner', shape: 'sword', dmg: 590, reach: 6.3, cooldown: 0.30, color: 0xa855f7, price: 13200 },
    { name: 'Void Scythe', role: 'Apex Reach', shape: 'scythe', dmg: 680, reach: 7.6, cooldown: 0.30, color: 0xa855f7, price: 16500 }
  ],

  MOD_MODELS: [
    { name: 'Standard FMJ', role: 'Starter', color: 0xfacc15, bonusDmg: 0, price: 0 },
    { name: 'Inferno Fire Rounds', role: 'Fire', color: 0xf97316, bonusDmg: 22, price: 700 },
    { name: 'Cryo Ice Shards', role: 'Frost', color: 0x38bdf8, bonusDmg: 45, price: 1600 },
    { name: 'Toxic Acid Splash', role: 'Acid', color: 0x22c55e, bonusDmg: 70, price: 2800 },
    { name: 'Tesla Chain Lightning', role: 'Shock', color: 0x22d3ee, bonusDmg: 105, price: 4400 },
    { name: 'Neon Laser Beams', role: 'Laser', color: 0xec4899, bonusDmg: 145, price: 6800 },
    { name: '30-30-30 Explosive', role: 'Blast', color: 0xef4444, bonusDmg: 195, price: 9800 },
    { name: 'Void Gravity Cores', role: 'Apex Void', color: 0xa855f7, bonusDmg: 260, price: 13500 }
  ],

  TANK_MODELS: [
    { name: 'Nugget Abrams M1', role: 'Main Battle', dmg: 220, speed: 16, color: 0x4d7c0f, price: 0, weapon: '120mm APFSDS Cannon', ability: 'SABOT OVERDRIVE', abilityDesc: 'High-penetration overdrive shell.' },
    { name: 'Cyber Hover-Panzer', role: 'Fast Hover', dmg: 310, speed: 21, color: 0xd97706, price: 3200, weapon: 'Pulse Autocannon', ability: 'HOVER DASH', abilityDesc: 'Reinforced hover turbo dash.' },
    { name: 'Gundam Land Dreadnought', role: 'Rocket Salvo', dmg: 420, speed: 17, color: 0x334155, price: 6400, weapon: 'Twin Hydra Rocket Pods', ability: 'HYDRA ROCKET SALVO', abilityDesc: 'Tracking rocket spread.' },
    { name: 'Inferno Siege Crawler', role: 'Incendiary', dmg: 540, speed: 18, color: 0x0369a1, price: 9800, weapon: 'Inferno Thermobaric Cannon', ability: 'INFERNO BARRAGE', abilityDesc: 'Close-range firestorm barrage.' },
    { name: 'Titan Rail-Tank', role: 'Apex Siege', dmg: 690, speed: 18, color: 0xb91c1c, price: 14500, weapon: 'Siege Mortar + Railgun', ability: 'SIEGE MODE', abilityDesc: 'Devastating long-range mortar strike.' }
  ],

  MECH_MODELS: Array.from({ length: 10 }, (_, i) => {
    const names = ['RX-78 Nugget Gundam', 'Strike Freedom Wing', 'Unicorn Destroy Mode', 'Barbatos Lupus Rex', 'Exia Seven Sword', 'Wing Zero Endless', 'Nu-Gundam Fin Funnel', 'Sazabi Crimson Comet', 'Astray Red Frame', '00 Raiser Quantum'];
    const roles = ['Classic Beam', 'Wing Volley', 'Psycho Surge', 'Melee Rush', 'Sword Combo', 'Buster Barrage', 'Funnel Barrier', 'Crimson Slash', 'Counter Blade', 'Apex Quantum'];
    const cols = [0xf8fafc, 0x38bdf8, 0xef4444, 0xfacc15, 0xa855f7];
    return {
      name: names[i], role: roles[i], dmg: 280 + i * 65, speed: 19 + (i % 5), color: cols[i % cols.length],
      price: i === 0 ? 0 : 3500 + i * 1900,
      weapon: ['Twin Beam Rifles','Variable Beam Cannon','Psycho-Frame Beam Magnum','GN Giant Sword','Twin Buster Rifle','Fin-Funnel Array','Mega Particle Cannon','Funnels + Beam Shotgun','Gerbera Straight + Beam Rifle','GN Sword Bits'][i],
      ability: ['LAST SHOOTING','WING ZERO BURST','UNICORN AWAKENING','ALAYA-VIJNANA RUSH','SEVEN-SWORD ASSAULT','ZERO SYSTEM LOCK','FIN-FUNNEL BARRIER','CRIMSON COMET','RED FRAME COUNTER','QUANTUM TRANSMISSION'][i],
      abilityDesc: ['A charged precision beam strike.','A sweeping twin beam cannon volley.','A short psycho-frame power surge that damages nearby foes.','A high-speed melee rush through nearby targets.','A rapid multi-hit sword combo.','A devastating lock-on beam barrage.','Deploy a protective energy barrier and repel enemies.','Dash through targets with a crimson beam slash.','A powerful close-range counterattack.','A quantum burst that clears enemy projectiles and damages foes.'][i]
    };
  }),

  TANK_STYLES: [
    { id: 'abrams', trim: 0x94a3b8, accent: 0xfbbf24, glow: 0x67e8f9, pattern: 'camo' },
    { id: 'dreadnought', trim: 0xb0b8c4, accent: 0xef4444, glow: 0x38bdf8, pattern: 'mech' },
    { id: 'rail', trim: 0x8aa0b8, accent: 0x22d3ee, glow: 0x22d3ee, pattern: 'splinter' },
    { id: 'siege', trim: 0x6b7280, accent: 0xf97316, glow: 0xf97316, pattern: 'hazard' },
    { id: 'hover', trim: 0xcbd5e1, accent: 0x38bdf8, glow: 0x38bdf8, pattern: 'hex' }
  ],

  MECH_STYLES: [
    { id: 'rx78', primary: 0xf1f5f9, secondary: 0x2563eb, accent: 0xfacc15, frame: 0x334155, glow: 0x67e8f9, mark: 0xef4444, chest: 'vents', head: 'vfin', shoulder: 'box', pack: 'box', weapon: 'rifle', legs: 'standard', shield: 'round', blade: 0xff5ec8 },
    { id: 'freedom', primary: 0xf8fafc, secondary: 0x0ea5e9, accent: 0xfacc15, frame: 0x1e293b, glow: 0xa855f7, mark: 0xdc2626, chest: 'vents', head: 'vfin', shoulder: 'wingpad', pack: 'wings', weapon: 'twinrifle', legs: 'slim', shield: null, blade: 0x38bdf8 },
    { id: 'unicorn', primary: 0xf8fafc, secondary: 0xe2e8f0, accent: 0xd97706, frame: 0x1f2937, glow: 0xff2d55, mark: 0xdc2626, chest: 'psycho', head: 'horn', shoulder: 'box', pack: 'box', weapon: 'magnum', legs: 'standard', shield: null, blade: 0xff2d55 },
    { id: 'barbatos', primary: 0xe2e8f0, secondary: 0xf8fafc, accent: 0xfbbf24, frame: 0x3f3f46, glow: 0xa3e635, mark: 0xb91c1c, chest: 'bulky', head: 'crest', shoulder: 'spike', pack: 'tail', weapon: 'mace', legs: 'heavy', shield: null, blade: 0xa3e635 },
    { id: 'exia', primary: 0xf8fafc, secondary: 0x1d4ed8, accent: 0xdc2626, frame: 0x334155, glow: 0x22c55e, mark: 0xdc2626, chest: 'vents', head: 'visor', shoulder: 'cone', pack: 'cone', weapon: 'sword', legs: 'slim', shield: null, hipSwords: true, blade: 0x22c55e },
    { id: 'wingzero', primary: 0xf8fafc, secondary: 0x2563eb, accent: 0xfacc15, frame: 0x1e293b, glow: 0xf59e0b, mark: 0xdc2626, chest: 'vents', head: 'vfin', shoulder: 'box', pack: 'feather', weapon: 'buster', legs: 'standard', shield: null, blade: 0xf59e0b },
    { id: 'nu', primary: 0xf8fafc, secondary: 0x111827, accent: 0xfacc15, frame: 0x334155, glow: 0xfacc15, mark: 0xdc2626, chest: 'vents', head: 'vfin', shoulder: 'funnel', pack: 'funnel', weapon: 'rifle', legs: 'standard', shield: 'round', blade: 0xff5ec8 },
    { id: 'sazabi', primary: 0xb91c1c, secondary: 0x7f1d1d, accent: 0xfbbf24, frame: 0x27272a, glow: 0xff3b30, mark: 0xf59e0b, chest: 'round', head: 'monoeye', shoulder: 'round', pack: 'funnelpod', weapon: 'bazooka', legs: 'heavy', shield: 'tower', blade: 0xff3b30 },
    { id: 'astray', primary: 0xf8fafc, secondary: 0xdc2626, accent: 0xfacc15, frame: 0x334155, glow: 0x38bdf8, mark: 0xdc2626, chest: 'vents', head: 'visor', shoulder: 'blade', pack: 'box', weapon: 'katana', legs: 'slim', shield: null, hipSwords: true, blade: 0x38bdf8 },
    { id: 'oo', primary: 0xe0f2fe, secondary: 0x2563eb, accent: 0x22d3ee, frame: 0x1e293b, glow: 0x22d3ee, mark: 0xef4444, chest: 'vents', head: 'vfin', shoulder: 'drive', pack: 'drive', weapon: 'twinrifle', legs: 'standard', shield: null, blade: 0x22d3ee }
  ],

  BOAT_MODELS: Array.from({ length: 6 }, (_, i) => {
    const names = ['Nugget Hydrofoil', 'Gundam White Base Cruiser', 'Golden Yacht', 'Aegis Missile Destroyer', 'Cyber Jet-Catamaran', 'Pirate Galleon'];
    const roles = ['Fast Interceptor', 'Heavy Broadside', 'Hull Repair', 'Missile Storm', 'Homing Torpedo', 'King Broadside'];
    const cols = [0x0284c7, 0xf8fafc, 0xfacc15, 0x334155, 0xec4899, 0x92400e];
    return { name: names[i], role: roles[i], dmg: 190 + i * 55, speed: 23 + i, color: cols[i], price: i === 0 ? 0 : 1800 + i * 1600 };
  }),

  CINEMA_ACTS: [
    'Act I: Born in the Golden Fryer, the Hero Nuggie vows to protect Central Camp Hub!',
    'Act II: Bandits ambush the Canyon Roads—Nuggie calls down the RX-78 Gundam Mech!',
    'Act III: Storming Royal Dreadnought Castle to defeat the Castle King Dreadnought!',
    'Act IV: Victory Dance at Sunset over the 38 Terrains of Earth!'
  ]
};
