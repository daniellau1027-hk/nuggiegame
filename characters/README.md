# `characters/` — Editable Character Folder

All character looks, silhouettes, colors, outfits, animation feels, stats, and dialogue live here so you can customize any character without touching the 3D engine!

| File | What's Inside |
|---|---|
| [survivors.js](survivors.js) | The 5 Rescuable Camp Survivors (`Scout Panko`, `Lantern Pip`, `Tinker Dip`, `Archivist Glaze`, `Warden Ember`) |
| [villains.js](villains.js) | The Villain Council (`The Hollow Reflection`, `The Head Chef`, `Mother Brine`) & `Mr. Crisp` |
| [enemies.js](enemies.js) | All 7 Enemy Archetypes (`raider`, `scout`, `sniper`, `pyro`, `frost`, `shock`, `juggernaut`) |
| [heroes.js](heroes.js) | The 15 Collectible Hero Nuggies (rarity, damage multiplier, speed, regen & abilities) |
| [registry.js](registry.js) | Fast cached 3D builder & per-character animation feels |

## Quick Customization Tips
- **Change colors**: Edit `bodyColor` or `accentColor` (hex like `0xf59e0b`).
- **Change proportions**: Edit `bodyScale: [width, height, depth]` (e.g. `[0.82, 1.38, 0.80]` for tall/lanky, `[1.34, 1.12, 1.24]` for bulky/armored) and `scale`.
- **Change facial expression**: Set `face` to `'happy'`, `'nervous'`, `'angry'`, `'visor'`, `'hollow'`, or `'glitch'`.
- **Change 3D outfit/gear**: Set `outfit` to `'scout_goggles'`, `'swamp_lantern'`, `'mechanic_rig'`, `'archivist_sage'`, `'castle_knight'`, `'crisp_trickster'`, `'mirror_shards'`, `'head_chef_omega'`, `'abyssal_crown'`, `'raider_bandana'`, `'scout_jetfin'`, `'sniper_hood'`, `'pyro_tank'`, `'frost_crown'`, `'shock_coils'`, or `'juggernaut_armor'`.
- **Change animation feel**: Set `feel` to `'bouncy'`, `'shiver'`, `'tinker'`, `'levitate'`, `'heroic'`, `'twitch'`, `'glide'`, `'titan'`, or `'abyssal'`.
