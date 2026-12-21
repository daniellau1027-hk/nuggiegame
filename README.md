# NUGGIES: Deadliest Species on Earth

**PS5 Edition 3D Browser Game**

NUGGIES is a single-page 3D action-thriller and sandbox built with Three.js and Tailwind CSS (`index.html`, `css/game.css`, `js/game.js`, and `js/story.js`). There is no package installation or server-side build step.

Choose between two full game modes (saved in separate `localStorage` slots):
- **📖 Story Mode — *Adventures of the Nuggie: The Shattered Sky***: Lean 500-coin start, **8 Acts / 42 Chapters + 3-Chapter Secret Epilogue (45 Chapters)**, 5 rescuable 3D Camp Survivors, the **Villain Council** (*The Hollow Reflection*, *The Head Chef*, *Mother Brine*), **🃏 Mr. Crisp** 4th-wall Cursed Deals, a mid-game **Fake Ending & Cracked Sky** reveal, **Nightmare Sector Revisits**, mind-bending boss tricks, 5 Crossroads Choices, and **4 Endings**.
- **🌍 Free Mode — *Ultimate Sandbox Playground + Arcade***: Everything unlocked & free immediately, plus a dedicated **🛠️ Sandbox Toolbar** (Enemy & Multi-Boss Spawner, Chaos Modifiers, On-Demand Nightmare Mode Toggle, Custom Hub Raid Launcher), **Custom Single/Duo Boss Arena**, **Endless Wave Survival**, and **Minigame Arcade PBs**.

---

## 1. Start the Game

### Run locally

```sh
cd nuggiegame
python3 -m http.server 8000
```

Open **<http://localhost:8000>**.

### Run without a local server

Open `index.html` directly in a modern desktop or mobile browser. A local server is recommended because browser policies can affect CDN and save behavior.

### Browser requirements

- JavaScript and WebGL enabled
- Internet access for Three.js, Tailwind CSS and Google Fonts
- A current Chrome, Edge, Firefox or Safari release
- Mouse/keyboard or touch controls

### Syntax check

```sh
node --check js/game.js
node --check js/story.js
```

---

## 2. Starting State, Modes, and Context-Aware HUD

- **Story Mode** starts lean with **500 Coins**, 500 HP, and the **Golden Nugget Blaster**, unlocking stronger weapons, vehicles, Hero Eggs, and sectors progressively across 8 Acts.
- **Free Mode** starts with **25,000 Coins** and **all weapons, vehicles, skins, drip, emotes, sectors, and Hub pads unlocked for free**.

The top HUD adapts automatically to your current sector: **Core HP** and **Reactor Power** only appear in Forest & Castle, **Ammo** hides in non-combat minigames, and gun condition/repair has been removed in favor of clean magazine ammo with automatic reload. A live clickable **Current Goal / Mode Pill** tracks your active chapter, Endless Wave, or Free Mode Sandbox toolbar.

Out of combat, HP regenerates at 18 HP per second after a short delay. Combat damage sets the regeneration delay before recovery begins.

---

## 3. Controls

### Desktop (Modern PC Mouse-Look + Drag-Camera Toggle)

Click the 3D canvas to engage **Mouse-Look** (with a center crosshair and optional Smart Aim-Assist); press `Esc` anytime to release the cursor, or toggle back to **Drag-Camera** inside **🎮 Controls & Comfort (`H`)**. Touch buttons auto-hide on desktop and are replaced by a compact context-aware key bar.

| Action | Control |
|---|---|
| Move / Drive | `W`, `A`, `S`, `D` or arrow keys |
| Aim Camera | Click canvas for Mouse-Look (or toggle Drag-Camera in `H`) |
| Sprint / Drift / Hold Breath | Hold `Shift` |
| Jump / Mech Fly / Racing Drift | `Space` |
| Fire / Slash / Sector Action | Hold `Left-Click` (Mouse-Look) or hold `F` |
| Scope / ADS | `Right-Click` or `V` (Mouse wheel zooms when scoped) |
| Switch Gun ↔ Melee | `1` / `2`, `X`, or Mouse Wheel (unscoped) |
| Unified Special Pulse / Vehicle Special | `Q` |
| Reload Gun | `R` (or automatic reload when empty) |
| Toggle Tank / Mech Ride | `T` |
| Exit Tank, Mech, or Boat | `E` |
| Emote | `G` |
| Maps / Shops / Journal or Sandbox / Controls | `M` / `B` / `J` / `H` |

### Mobile / Touch

- **Floating Left Joystick**: Touch anywhere on the left half of the screen to move smoothly; drag the right half to orbit the camera.
- **Context-Smart Action Orbs**: Automatically morph per mode (Combat shows `FIRE`, `JUMP`, `SWAP`, `SPECIAL`, `RELOAD`, `ADS`; Racing shows `⚡ DRIFT` + `🎁 ITEM`; FIFA shows `⚽ KICK` + `💨 SPRINT`; Haunted Swamp shows `🔦 BEAM`).
- **Comfort Options (`🎮` button)**: Camera Sensitivity slider, Invert Y-Axis, Smart Aim-Assist, Auto-Fire toggle, and Touch Controls visibility (`Auto` / `Always On` / `Hidden`).

### Gamepad

The game reads the first connected gamepad:

| Action | Button |
|---|---|
| Move | Left stick |
| Camera | Right stick |
| Jump | A / button 0 |
| Toggle weapon | X / button 2 |
| Reload | Y / button 3 |
| Toggle vehicle | B / button 1 |
| Scope | LB / button 4 |
| Emote | RB / button 5 |
| Fire | Right trigger |
| Fire action / kart item | Left trigger is read for the LT value; use the UI FIRE action for sector items |

### Camera modes

Cycle between:

1. **3rd-Person**
2. **Far Tactical**
3. **Close Action**

There is also a scoped view with a mil-dot reticle. Scope mode is available only on foot with a gun in:

- Forest & Castle
- Combat Arena
- Void Abyss

---

## 4. Complete World Flow

Open the world map with the map icon. The game contains 12 sectors:

| # | Sector | Mode |
|---|---|---|
| 1 | Forest & Castle | Open-world hub, tycoon defense, exploration |
| 2 | Combat Arena | Boss arena |
| 3 | Neon Racing | 3-lap kart racing |
| 4 | Haunted Swamp | Horror survival collection |
| 5 | FIFA Stadium | Non-combat soccer |
| 6 | Void Abyss | Boss arena |
| 7 | Sky Parkour | Floating obstacle course |
| 8 | Death Garden | Pickups, purge objective and boss |
| 9 | Carnival of Ruin | Tickets, rides and boss |
| 10 | Kaiju Breach | Colossus boss fight |
| 11 | Derelict Sky Train | Rooftop survival and boss |
| 12 | Mirror Duel | Boss fight against a reflection |

There is no fixed linear ending. Players freely move among sectors, return to the hub, purchase permanent/owned equipment and complete collection or boss objectives.

### Sector 1: Forest & Castle

This is the main hub and the largest sector.

- A 900 x 900 m procedural landmass contains 38 named terrain types and biomes.
- The Northern Sapphire Sea extends beyond the coastline.
- The world includes a 2,600 x 2,600 m ocean plane, pier, islands, lighthouses, tropical water and a large AI ship fleet.
- The world has a 10-minute day/night cycle: sunrise, daylight, sunset and night.
- A Royal Dreadnought Castle, bandit camps, wildlife and 26 patrol enemy groups are in the world.
- Twelve treasure chests and three ancient clues are placed around the world.
- The Central Camp Hub contains four walk-in buildings:
  - Armory & Guns
  - Drip Boutique
  - Gundam Hangar
  - Nuggie Cinema

#### Camp base defense

The hub has an Omega Reactor core with 1,000 HP.

- Raiders arrive from the four roads.
- Protect the core; it loses HP if raiders reach it.
- Step onto red tycoon pads to buy or upgrade defenses.
- The passive coin dropper produces coins that a green collector pad attracts.
- Four laser barricade pads slow enemies.
- Eight turret pads provide defensive coverage.

| Turret | Cost | Power | Fire behavior |
|---|---:|---:|---|
| BLOX Turret | 300 | 15 MW | 55 damage, 0.45 s shot interval |
| Cryo Emitter | 420 | 20 MW | 40 damage, 0.85 s interval |
| Tesla Coil | 550 | 28 MW | 95 damage, 1.0 s interval |
| Railgun Cannon | 750 | 38 MW | 280 damage, 1.75 s interval |

Utility pads:

- **Reactor:** 450 coins, +50 MW capacity
- **Dropper Upgrade:** 400 coins, +40 coins/s
- **Repair Core:** 350 coins, +250 core HP
- Lasers cost 420 coins and consume 15 MW

### Sector 2: Combat Arena

- The arena is a 64 m-wide circular colosseum.
- The **Colosseum Mech Warlord** is the boss.
- Defeat the boss and surrounding bandit camps to clear the encounter.

### Sector 3: Neon Racing

- Non-combat kart mode.
- Three laps are required.
- Four question-mark item boxes provide Nitro, Banana or Shield effects.
- Nitro gives a triple-mushroom boost.
- Bananas can be dropped behind the player.
- Shield grants 5 seconds of invulnerability and a 1.6-second boost.
- Cyan boost pads give a mini-turbo surge.
- Track hazards include:
  - Flame vents
  - Crushers
  - Ice patches
  - Banana traps
- Hold `Shift` or Space while drifting in a sharp turn to drift.
- Drive with WASD, arrows or the left joystick.
- Rankings are live from 1st to 4th. Three AI rivals race against you.

### Sector 4: Haunted Swamp

- Non-combat horror escape mode.
- Find five glowing Soul Lanterns before specters catch you.
- Collecting a lantern:
  - awards 800 coins
  - makes the remaining ghosts faster
- The sixth and later lantern goal is not required: collecting all five banshes the specters and awards an additional 4,000 coins.
- Six battery cells can restore 45% flashlight charge each.
- Flashlight charge falls automatically.
- High beam is activated with `F`; it drains faster and can stun ghosts within 15 m.
- Ghost states are Patrol, Investigate and Chase.
- A close capture is a jumpscare: you return to the campfire start position.
- A proximity vignette and green compass pulse guide you to the nearest remaining lantern.

### Sector 5: FIFA Stadium

- Non-combat 3D soccer.
- Dribble into the ball or press FIRE while within 4.5 m to kick.
- Each player goal is worth 1,000 coins.
- Player and CPU nuggie AI move toward the ball.
- Goalkeepers track shots and dive to save them.
- The ball has gravity, rolling friction and Magnus-effect curved shots.
- Goals activate a short cinematic slow-motion replay.

### Sector 6: Sky Parkour

- Non-combat floating obstacle course.
- Cross seven platform stages and reach the Golden Summit Trophy at z = -90.
- Platforms can:
  - move horizontally
  - bounce the player
  - crumble
- A spinning bar appears on the spinner stage.
- Two wind tunnels provide vertical updraft lift.
- Yellow rings mark checkpoints.
- The course timer and personal best are saved in local storage.

### Sector 7: Death Garden

- Find five Grave Blooms.
- Each bloom awards 1,200 coins.
- Rot fog deals damage outside the central sanctuary and heals inside.
- Gravevines snap at the player within 3.4 m.
- After all five blooms are collected, the **Rot Warden** appears at z = -44.
- Defeat the Warden to:
  - remove the Gravevines
  - reduce the fog
  - earn 6,000 coins
  - mark the garden as cleared

### Sector 8: Carnival of Ruin

- Collect five Golden Tickets.
- Each ticket awards 1,000 coins.
- Environmental hazards include:
  - A rotating Ferris wheel
  - A runaway roller coaster
  - A turning carousel
  - Moving Dodgem cars
- After all tickets are collected, the **Ringmaster** boss appears.
- Defeat the Ringmaster to clear the park.

### Sector 9: Kaiju Breach

- Fight the boss **The Behemoth — City Breaker**.
- Boss HP: 9,000.
- Buildings, arm, leg and stomping attacks define the battlefield.
- The boss is a huge walking target; strike the glowing core and destroy the city threat.

### Sector 10: Derelict Sky Train

- Stand on moving and swaying train carriages.
- Watch the gaps and avoid falling.
- Three or more carriage marksmen attack from the rooftops.
- **The Conductor** is the 3,600 HP train boss.
- Carriage detachment and movement can interrupt the encounter.

### Sector 11: Mirror Duel

- Fight **Your Reflection**, a 5,200 HP clone boss.
- The clone uses the selected skin and drip.
- The arena is a reflective circular floor surrounded by floating shards.
- The clone changes phases and uses teleport-style attacks.
- Defeating it awards 11,000 coins.

---

## 5. Weapons

### Gun catalog

The armory contains 130 procedurally generated guns.

The catalog is built from 10 prefixes and 13 weapon types:

**Prefixes**

1. Golden Nugget
2. Barrett .50
3. Cyber Plasma
4. Dragonfire
5. Hyperion
6. Valkyrie
7. Thunderbolt
8. Omega Rail
9. Frostbite
10. Nova

**Types**

Blaster, Rifle, SMG, Cannon, Carbine, Striker, Repeater, Sniper, Pulser, Gatling, Viper, Launcher and Disruptor.

The first gun is **Golden Nugget Blaster**. Later names use the pattern:

`[Prefix] [Type] Mk.[1–9]`

Examples: `Cyber Plasma Rifle Mk.4`, `Omega Rail Sniper Mk.7`, `Dragonfire Gatling Mk.2`.

Gun family abilities:

| Family | Ability |
|---|---|
| Golden Nugget | Midas Burst; heavy shot with coin-spark shockwave |
| Barrett .50 | Deadeye; extreme-range high-impact precision shot |
| Cyber Plasma | Plasma Core; fast bright energy bolt |
| Dragonfire | Dragon Breath; three-bolt flame fan |
| Hyperion | Solar Lance; fast focused beam |
| Valkyrie | Aerial Volley; twin spread shots |
| Thunderbolt | Chain Spark; rapid three-bolt electric burst |
| Omega Rail | Rail Pierce; fast narrow heavy rail slug |
| Frostbite | Cryo Shards; twin icy shots and frost burst |
| Nova | Nova Pop; explosive pulse around impact |

#### Gun stat rules

- Snipers and rail/barrett weapons deal much more damage and fire slowly.
- Heavy guns and launchers deal high damage but use larger magazines and reload more slowly.
- SMGs, repeaters and gatlings fire rapidly with larger magazines and wider spreads.
- Scoped shots reduce spread to 25%.
- Magazines and reloads scale with upgrades.
- Each shot lowers gun condition. When condition or ammo reaches empty, reload and repair return it to 100%.
- Critical round upgrades can multiply a shot by 2.

Gun prices start at 250 coins + 120 coins per catalog index. The starting gun is free.

### Melee catalog

The armory contains 22 melee weapons:

- Flaming Katana
- Gundam Beam Saber
- 24K Golden Frying Pan
- Cyber Energy Greatsword
- Frostbite Halberd
- Thunder Hammer
- Void Scythe
- Sakura Dual Blades
- Dragon Fang Spear
- Plasma Chainsaw
- Obsidian Cleaver

Weapons repeat and are marked `EX` after the name list wraps. Damage and tier increase with the catalog index.

Melee rules:

- Each strike creates a forward cleave arc.
- A strike hits enemies inside the weapon reach and within a 135-degree forward cone.
- Hits knock enemies backward.
- A melee swing deflects nearby enemy bullets.
- Hammers have more damage and slower cooldown.
- Spears and scythes have more reach.
- Melee upgrades improve damage, reach, cooldown and soul-drain healing.
- Melee prices start at 400 coins + 220 coins per index.

### Visual ammunition mods

There are 24 visual-mod levels:

| Mod | Effect |
|---|---|
| Standard FMJ | Base bonus levels |
| Inferno Fire Rounds | Fire-themed bonus damage |
| Cryo Ice Shards | Ice-themed bonus damage |
| Tesla Chain Lightning | Electric-themed bonus damage |
| Void Gravity Cores | Void-themed bonus damage |
| 30-30-30 Explosive | Explosive bonus damage |
| Neon Laser Beams | Laser-themed bonus damage |
| Toxic Acid Splash | Acid-themed bonus damage |

Each mod tier is named `Lv.1` to `Lv.3` and adds a catalog-index bonus to damage.

### Special active abilities

- **Void Erase Pulse:** clears all enemy projectiles within range and damages nearby enemies.
- **30-30-30 Shockwave:** damages nearby enemies with a large radius nova.
- **Nova Burst:** unlockable upgrade ability. Blast damage begins at 250 and radius is 14 m; cooldown is 20–8 s depending on level.

---

## 6. Character, Skins and Drip

### Character skins

The skin catalog contains 33 entries. The first 24 are:

1. Original Crispy Gold
2. Spicy Nashville Red
3. Cyber Neon Cyan
4. 24K Royal Bullion
5. Shadow Ninja Obsidian
6. Matcha Green Tea
7. Galaxy Void Purple
8. Sakura Strawberry
9. Arctic Glacier Ice
10. Magma Core Lava
11. Emerald Dragon
12. Chrome Titanium
13. Blueberry Slush
14. Honey Mustard
15. Cotton Candy
16. Camo Ranger
17. Platinum Diamond
18. Sunset Coral
19. Electric Lime
20. Midnight Indigo
21. Copper Steampunk
22. Ghostly Ectoplasm
23. Crimson Samurai
24. Rainbow Starlight

Nine premium skins in the same catalog use fixed prices:

| Premium skin | Price |
|---|---:|
| ⚡ Obsidian Oni | 4,200 |
| 🔷 Cyber Ronin | 6,500 |
| 🌋 Molten Core | 9,000 |
| ❄️ Frost Sovereign | 7,500 |
| 🌈 Holo Prism | 12,000 |
| 💀 Blood Moon | 10,000 |
| 🐉 Dragon Scale | 15,000 |
| 👑 Void Monarch | 18,000 |
| ☀️ Sun God Ascendant | 25,000 |

### Drip and toppers

The drip shop contains 32 items. Types include leaves, crowns, headsets, halos, Gundam crests, chains, shades, bandanas, capes, aura rings, wings and horns.

The fixed-price premium drip items are:

| Item | Price |
|---|---:|
| 24K Cuban Chain | 4,200 |
| Cyber Visor Shades | 3,800 |
| Neon Bandana | 3,000 |
| Crimson Cape | 9,500 |
| Holo Aura Rings | 11,000 |
| Jet Wings | 14,000 |
| Void Horns | 12,500 |
| Crown of Flames | 8,600 |

Other drip items use the standard 350 + 140 × index price.

### Emotes

The 16 emotes are:

Victory Spin, 30-30-30 Backflip, Nuggie Hop Dance, Breakdance Tornado, Heroic Fist Pump, Zero-G Moonwalk, Gundam Launch Pose, Crispy Shuffle, Champion Somersault, Kawaii Wiggle, Hyper Helix Spin, Skyward Cartwheel, DJ Beat Bounce, Samurai Blade Bow, Turbo Gyroscope and PS5 Platinum Flex.

Emotes run for 1.6 seconds and create a pink shockwave.

---

## 7. Vehicles

Vehicles are purchased in their shops and selected as the active model.

### Tanks

The tank shop contains 55 models generated from five families:

| Family | Weapon | Special |
|---|---|---|
| Nugget Abrams M1 | 120 mm APFSDS cannon | SABOT Overdrive |
| Gundam Land Dreadnought | Twin Hydra rocket pods | Hydra rocket salvo |
| Titan Rail-Tank | Siege mortar + railgun | Siege mode mortar |
| Inferno Siege Crawler | Thermobaric cannon | Incendiary barrage |
| Cyber Hover-Panzer | Pulse autocannon | Hover dash |

Tanks have 55 catalog entries. Damage and speed increase with index. Tank speed starts around 15–20. Tank firing uses tank damage plus visual-mod bonuses.

Tank specials require no on-screen cooldown calculation beyond the special timer:

- Abrams: 13 s
- Dreadnought: 16 s
- Rail-Tank: 18 s
- Inferno: 15 s
- Hover: 11 s

### Mechs

The mech shop contains 20 Gundam-style mech models from 10 families:

- RX-78 Nugget Gundam
- Strike Freedom Wing
- Unicorn Destroy Mode
- Barbatos Lupus Rex
- Exia Seven Sword
- Wing Zero Endless
- Nu-Gundam Fin Funnel
- Sazabi Crimson Comet
- Astray Red Frame
- 00 Raiser Quantum

Mechs have:

- Twin/multi-beam firing
- Auto-aim targeting for nearby enemies in front of the mech
- A 1.2-second transform/flight mode
- A bombardment ability
- A hyper beam saber slash
- A 16-second signature cooldown

The 10 signatures include charged beam strikes, beam barrages, psycho-frame surges, melee rushes, multi-hit swords, protective barriers, crimson slashes, counters and quantum burst effects.

### Boats

The boat yard contains 18 catalog models built from six kinds:

| Boat kind | Weapon | Special |
|---|---|---|
| Hydrofoil | Twin machine guns; rocket pods every 6th shot | Afterburner, 3.5 s, 12 s cooldown |
| Cruiser | Twin heavy guns; missiles every 4th shot | Heavy broadside, 14 s cooldown |
| Yacht | Twin deck guns; gold shell every 5th shot | Restore 35% hull, 22 s cooldown |
| Destroyer | 5-inch gun; 3-missile volley every 3rd shot | Six-missile storm, 18 s cooldown |
| Catamaran | Homing missile volleys | Four homing torpedoes, 16 s cooldown |
| Galleon | Alternating broadside cannons and bow chasers | King's broadside, 20 s cooldown |

Boats can fire deck weapons, sink sea ships and earn a 300 × ship scale coin reward for a sunk ship. Buying a boat while on land in Forest & Castle places the player on the pier launch position.

---

## 8. Hero Eggs and Character Classes

The hero menu is opened from the Pocket Nuggie / settings area.

### Eggs

- Basic eggs cost 600 coins.
- Golden eggs cost 3,000 coins.
- 7% of normal enemy kills drop a Basic egg.
- Bosses drop a Golden egg.
- The Chick Nuggie ability lays a Basic egg.

Duplicates increase the hero level by one. Levels stop at 5. A duplicate of a max-level hero converts to 400 coins.

Basic egg rarity weights are listed in the source and favor lower tiers. The roll applies pity after 20 unsuccessful high-tier rolls. Golden eggs exclude the lowest tiers.

### The 15 heroes

| Hero | Rarity | Damage multiplier | Speed | HP regen | Ability |
|---|---|---:|---:|---:|---|
| Lame Nuggie | Lame | 1.0 | 0% | 0 | Sticky Syrup — slows enemies for 7 s |
| Burnt Nuggie | Lame | 1.1 | 0% | 0 | Smoke Screen — blinds/stuns enemies for 3 s |
| Common Nuggie | Common | 1.3 | 4% | 0 | Blade Dash — dash forward while slashing |
| Cheese Nuggie | Common | 1.4 | 4% | 0 | Cheese Trap — proximity mine |
| Rare Nuggie | Rare | 1.7 | 8% | 0 | Brain Blast — 9-pellet shotgun burst |
| Ice Nuggie | Rare | 1.8 | 8% | 0 | Frost Nova — freeze/chill enemies for 3.5 s |
| Epic Nuggie | Epic | 2.2 | 12% | 0.5/s | Royal Rocket — wide-area rocket |
| Thunder Nuggie | Epic | 2.4 | 12% | 0.5/s | Chain Lightning — up to 6 enemies |
| Myth Nuggie | Myth | 2.9 | 16% | 1/s | Phantom Duo — sidekick fires for 12 s |
| Lava Nuggie | Myth | 3.1 | 16% | 1/s | Meteor Rain — 7 meteors |
| Immortal Nuggie | Immortal | 3.8 | 22% | 2.5/s | Rift Storm — shred nearby enemies and heal for 6 s |
| Void Nuggie | Immortal | 4.0 | 22% | 2.5/s | Black Hole — drag enemies in and crush them |
| Send-You-To-Hell Nuggie | Secret 1 | 3.4 | 18% | 1.5/s | Hammer Slam — twin ground hammers fling enemies |
| Developer Nuggie | Secret 2 | 4.5 | 25% | 3/s | Password-locked Admin Smite; pays 1,500 coins |
| Chick Nuggie | Secret 3 | 3.6 | 18% | 1.5/s | Egg Rain — egg bombs plus a free Basic egg |

Hero levels add 15% damage per duplicate level. The equipped hero also grants passive speed and regeneration according to rarity.

---

## 9. Pocket Nuggie Companion

Toggle the Pocket Nuggie in Settings / More or the hero panel.

### Care rules

- Starting state: 70% hunger, 2 treats.
- Hunger falls at 0.35 per second.
- Feed costs 1 treat and restores 35 hunger, capped at 100.
- A fed companion with hunger above 40:
  - grants 5% movement speed
  - scavenges 60 coins every 25 seconds while deployed
- Kills have a 40% chance to find a treat.
- A companion with higher kills than travel distance becomes **Spiky**.
- A companion with at least 1,200 travel distance becomes **Stealth**.

### Pocket Nuggie unlocks

| Unlock | Requirement |
|---|---|
| Party Hat | 5 kills |
| Top Hat | Play Reflex Rush |
| Halo | Watch a replay |
| Crown | Win Double or Nothing |
| Gold Aura | 15 kills |
| Cyan Aura | Rush score 10 or higher |
| Pink Aura | Win Double or Nothing |

The Nuggie Lab also exposes graphics toggles for TAA, atmosphere/volumetrics and PBR detail.

### Reflex Rush minigame

Reflex Rush is a 30-second catch-and-dodge game:

- Catch chicken treats for 1 point.
- Catch stars for 3 points.
- Bombs remove one life and reset streak/difficulty.
- You have 3 lives and can move left/right or drag.
- Streaks above 3 trigger inverted controls, speed surge or zigzag hazards.
- The ghost of your personal best run appears on later runs.
- A score of 15 or higher grants a 90-second +15% movement buff.
- A score of 25 or higher awards 2 treats.
- Normal-run score ×40 coins can be cashed out.
- The leaderboard stores up to five personal scores.

#### Double or Nothing

Before closing, start sudden-death mode:

- Catch 12 items
- Only 1 life
- If successful, coins are doubled, and Crown/Pink Aura unlock
- If unsuccessful, the pending pot is lost

---

## 10. Economy, Upgrades and Progression

### Coins

Coins come from:

- Enemy kills
- Boss kills
- Chests and clue pickups
- Race, boss and sector rewards
- Camp dropper/collector
- Sinking ships
- Cinema popcorn
- Reflex Rush cash out
- The 30-30-30, tycoon and quest-like rewards

Enemy kill payouts are 350 × coin upgrade × kill-combo multiplier × meta multiplier. Boss kills award 5,000 × the same multipliers.

Kill combo:

- Every two kills increases the coin multiplier.
- Maximum combo multiplier is 5×.
- A 4-second inactivity window resets the combo.
- Five or more kills unlock streak titles:
  - BRUISER
  - BUTCHER
  - REAPER
  - EXTERMINATOR
  - NUGGIE DEITY

### Permanent gun/melee/ability upgrades

| Upgrade | Maximum | Effect |
|---|---:|---|
| Firepower | 10 | +6% bullet damage per level |
| Critical Rounds | 10 | +4% critical chance per level, up to 40% |
| Quick Hands | 8 | -7% reload time per level |
| Extended Mags | 8 | +10% magazine per level |
| Sharpened Edge | 10 | +8% melee damage per level |
| Long Reach | 8 | +5% slash reach per level |
| Swift Strikes | 8 | -5% melee cooldown per level |
| Soul Drain | 5 | +1.5% max HP healed per melee hit per level |
| Vitality | 10 | +8% max HP per level |
| Regeneration | 10 | +1 HP/s per level |
| Iron Skin | 8 | -4% damage taken per level |
| Fleet Foot | 8 | +4% movement per level |
| Treasure Hunter | 10 | +5% coin gain per level |
| Vampiric Kills | 5 | +3% max HP healed per kill per level |
| Nova Burst | 5 | Unlock and improve Nova Blast |

Prices use each upgrade's own base and level costs.

### Vault upgrades

Vault permanent ranks are purchased with coins:

| Vault upgrade | Maximum | Bonus |
|---|---:|---|
| Runner's Legacy | 5 | +6% move speed per rank |
| Iron Constitution | 5 | +7% max HP per rank |
| Vault-Forged Rounds | 5 | +8% all weapon damage per rank |
| Bottomless Pockets | 4 | +15% magazine per rank |
| Golden Touch | 5 | +10% coin gain per rank |
| Feather Boots | 3 | One extra mid-air jump per rank, up to 3 |
| Vault Ward | 4 | 2 HP/s regeneration per rank |

### Relic Runs

Choose one of six run modifiers:

| Modifier | Rules | Reward |
|---|---|---|
| Clean Run | No modifiers | Pure payout |
| Low Gravity | 45% gravity | +15% coins |
| Horde Protocol | Enemies fire 45% faster | +80% coins |
| Blade Only | Guns disabled, melee damage +60% | +25% coins |
| Smothering Fog | Thick fog | 2× coins |
| Glass Cannon | Player takes 2× damage, deals +60% | +50% coins |

Relic run best scores and unlock state are saved locally.

---

## 11. Enemy Types

### Standard enemy archetypes

| Enemy | HP | Speed | Fire interval | Damage | Scale |
|---|---:|---:|---:|---:|---:|
| Raider | 230 | 6.4 | 1.85 s | 10 | 1.0 |
| Scout | 150 | 10.2 | 1.35 s | 8 | 0.88 |
| Sniper | 175 | 4.2 | 2.7 s | 20 | 1.02 |
| Pyro | 270 | 5.4 | 1.55 s | 13 | 1.08 |
| Frost | 250 | 5.8 | 1.7 s | 12 | 1.04 |
| Shock | 205 | 7.1 | 1.45 s | 11 | 1.0 |
| Juggernaut | 560 | 3.2 | 2.25 s | 18 | 1.35 |

The standard arena enemy pool gains an additional 30% chance to be replaced by one of these special types:

| Special enemy | Behavior |
|---|---|
| Kamikaze Nuggie | Fast bomber that rushes the player |
| Medic Nuggie | Support/healing enemy |
| Riot Nuggie | Shielded, slower and 50% damage-taken reduction |
| Summoner Nuggie | Purple summoner/fighter |
| Phantom Nuggie | Fast, semi-transparent ghost |
| Blob Nuggie | Splits into three 60-HP Bloblings on death |
| Mortar Nuggie | Places telegraphed mortar impacts |
| Berserker Nuggie | Fast melee-oriented pressure enemy |

Enemy projectiles can be blocked or deflected by the melee forward cone. Boss kills and sector clears are recorded in persistent world memory.

### Bosses and named threats

- Colosseum Mech Warlord
- Colosseum Arena boss camp forces
- Void Dragon Sovereign
- The Rot Warden
- Ringmaster of the Ruined Carnival
- The Behemoth — City Breaker
- The Conductor
- Your Reflection

Bosses have visible health bars and boss telegraphs. Red rings and laser zones mark incoming boss slams.

---

## 12. Collectibles and Records

### Chests and clues

- Forest & Castle: 12 chests and 3 clues
- The ocean sector: additional treasure crates
- Chests/clues are tracked by achievements
- Chests open for rewards and world state is persistent

### Achievements

Persistent records track:

- Enemy and boss kills
- Coins earned
- Shots fired and melee swings
- Hub days survived
- Chests and clues
- Travel distance
- Play time
- Guns, melee weapons, tanks, mechs, boats, skins, drip and emotes owned
- Sectors visited
- Tank/mech/boat/flight time
- Night time
- Nova casts
- Upgrade levels
- Scope time

Achievement ranks range from Rookie to Mythic.

### Records, replay and Vault

- The replay system records up to 720 frames.
- Replay can pause, control bullet time and switch visual grades.
- Replay tools include vapor trails, hitboxes/raycasts, lighting rigs, depth of field and projectile focus.
- Radio subtitles and optional browser speech announce sector and boss events.
- Local world memory tracks:
  - Cleared sectors
  - Death counts
  - Visited sectors
  - Boss kills
  - Best combo streak

---

## 13. Visual Settings and Performance

Graphics modes:

- **PS5 Ultra:** bloom, SMAA, larger pixel ratio and 2048-shadow maps
- **60 FPS:** lower pixel ratio and 1024-shadow maps

The performance governor can switch quality automatically to 0–3 performance tiers. It monitors FPS and lowers:

- Resolution
- Particle count
- Water update frequency
- Shadow frequency
- Shadow casting

Available visual systems include:

- Bloom
- SMAA
- Color and contrast grading
- TAA
- Bokeh depth of field
- PBR normal/roughness detail
- Volumetric dust and sunlight shafts
- Live reflection probes
- Procedural water
- Day/night cycle
- Stars, moon, sun and shooting stars
- Fireflies and weather effects

---

## 14. Save and Local Storage

Progress is saved in the browser with `localStorage`. Core keys include:

- `nuggies_vault_v1`
- `nuggies_relicbest_v1`
- `nuggies_world_v1`
- `nuggies_ap_v1`
- `nuggieHeroesV2`
- `nuggieEnhV1`
- `nuggiesParkourPB`

Clearing browser site data resets purchases, hero ownership, levels, vault ranks, achievements, relic records and the parkour best.

---

## 5. Trimmed Family Catalogs & Auto-Equip Best

To eliminate duplicate clutter, every Armory category features **1 distinct model per family** with role badges and a one-tap **⚡ Auto-Equip Best** button (damage scales with your Unified Upgrade Tree):

- **10 Guns**: Golden Nugget Blaster, Cyber Plasma Rifle, Frostbite Carbine, Thunderbolt Striker, Valkyrie Repeater, Dragonfire Cannon, Hyperion Solar Lance, Barrett .50 Deadeye, Omega Rail Disruptor, and Nova Singularity Launcher.
- **11 Melee Weapons**: Flaming Katana, 24K Golden Frying Pan, Sakura Dual Blades, Frostbite Halberd, Gundam Beam Saber, Dragon Fang Spear, Cyber Energy Greatsword, Thunder Hammer, Plasma Chainsaw, Obsidian Cleaver, and Void Scythe.
- **8 Elemental Ammo Mods**: Standard FMJ, Inferno Fire, Cryo Ice, Toxic Acid, Tesla Lightning, Neon Laser, 30-30-30 Explosive, and Void Gravity Cores.
- **5 Tanks**, **10 Gundam Mechs**, and **6 Boats** — each with its own unique family hull and signature ability.

### Unified Special Pulse (`Q` / `🌀 SPECIAL`)
Combines Void Erase Pulse and Nova Burst into one unified special action that clears enemy projectiles and blasts nearby enemies, scaling in power as you level up the Special Pulse upgrade.

### Unified Upgrade Tree & 3-Star Mastery
Vault upgrades (including **🕊️ Feather Boots** for extra mid-air jumps) are merged into **one unified Upgrade Tree** powered by **⭐ Upgrade Stars** earned from Story Chapters, **3-Star Sector Mastery** (`★` Clear, `★★` Skill/Clean, `★★★` **🔥 Hard Mode**), and Achievements. **🪙 Coins** purchase weapons, vehicles, cosmetics, Hero Eggs, and Hub defenses.

### Low-Maintenance Pocket Nuggie
Constant hunger decay has been removed — deploying your Pocket Nuggie automatically grants `+5%` movement speed and passive coin scavenging, while feeding treats triggers a 60-second `+15%` turbo speed & `+120 🪙` celebration burst.

---

## 15. Source Layout

| Path | Purpose |
|---|---|
| `index.html` | Page, context-aware HUD, drawers, Armory, Controls modal, and module scripts |
| `css/game.css` | Responsive HUD, desktop/touch controls, Story Mode, Sandbox & horror FX styling |
| `characters/survivors.js` | Editable 3D looks, outfits, animation feels, bios & dialogue for the 5 Camp Survivors |
| `characters/villains.js` | Editable 3D looks, silhouettes & feels for the Villain Council & Mr. Crisp |
| `characters/enemies.js` | Editable 3D silhouettes, outfits, stats & feels for all 7 Enemy Archetypes |
| `characters/heroes.js` | Editable definitions for the 15 Collectible Hero Nuggies |
| `characters/registry.js` | Cached high-FPS 3D procedural character builder & per-character feel animator |
| `characters/README.md` | Quick-start guide for editing or adding characters |
| `js/data.js` | Static game catalogs (sectors, skins, drip, emotes, weapons, vehicles) |
| `js/perf.js` | Shared particle & shockwave pools + caps to eliminate lag and GPU memory leaks |
| `js/game.js` | Core 3D world, combat, 12 sectors, vehicles, unified upgrades & user-friendly controls |
| `js/story.js` | Mode Selector, 45-chapter *The Shattered Sky* Story Mode, Free Mode Sandbox & Arcade, 3-Star Mastery & Endless Boss Rush |
| `archive/nuggie game 2.html` | Standalone HTML snapshot |
| `.github/workflows/static.yml` | GitHub Pages deployment (copies `css/`, `js/`, and `characters/`) |

The GitHub Pages workflow deploys `main` and `feature/modular-game-structure`. It publishes `index.html` to both the site root and `nuggie.html` and copies `css/` and `js/`.
