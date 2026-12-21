# `3D model/` — Interactive 3D Gallery & Exported `.glb` Models

This folder contains **every 3D model in NUGGIES** in two ways:

## 1. Interactive 3D Studio Viewer (Browser)
Run a local server from the project root (`python -m http.server 8000`) and open:
- **`http://localhost:8000/3D%20model/`** (or open [index.html](index.html) directly)

Features:
- Browse all **58 models** across 8 tabs (**Survivors, Villains, Enemies, Guns, Melee, Tanks, Gundam Mechs, Boats**)
- 360° drag orbit, scroll zoom, Auto-Spin, live **Character Feel Animation**, Wireframe mode, and Studio / Night / Nightmare lighting
- **1-Click `⬇ Export .GLB`** button for any model
- Live-linked to `../characters/` — edit any character in `characters/` and refresh to preview your changes immediately!

## 2. Ready-to-Open `.glb` 3D Files (`exports/`)
All 58 models are also pre-exported as standard **glTF 2.0 `.glb`** files you can double-click in Windows 3D Viewer or import straight into Blender / Unity / Roblox Studio:
- `exports/survivors/` — 5 Camp Survivors
- `exports/villains/` — 4 Villains (Mr. Crisp, Hollow Reflection, Head Chef, Mother Brine)
- `exports/enemies/` — 7 Enemy Archetypes
- `exports/guns/` — 10 Guns
- `exports/melee/` — 11 Melee Weapons
- `exports/tanks/` — 5 Tanks
- `exports/mechs/` — 10 Gundam Mechs
- `exports/boats/` — 6 Boats

### Regenerate `.glb` files after editing `characters/`
```sh
node "3D model/generate_glb.js"
```
