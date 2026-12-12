# NUGGIES: Deadliest Species on Earth

A browser-based 3D game built with HTML, CSS, JavaScript, and Three.js. The project is a static site: it has no package manager, build step, or server-side code.

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html` | Page structure, game HUD, menus, and the script/style references. This is the canonical HTML entry point. |
| `css/game.css` | Local game layout, HUD, controls, and modal styling. |
| `js/game.js` | Game logic, Three.js scene, world/sector construction, input, UI actions, and the animation loop. |
| `archive/nuggie game 2.html` | Unchanged snapshot of the updated standalone HTML used to sync the current project files. |
| `.github/workflows/static.yml` | Publishes the site to GitHub Pages when changes are pushed to `main`. |

The workflow publishes `index.html` as both the site homepage and `nuggie.html`, so existing links to the old game URL continue to work. It also copies the `css/` and `js/` folders into the Pages artifact.
The standalone source snapshot is kept in `archive/`; the playable version is maintained in `index.html`, `css/game.css`, and `js/game.js`.

## Run locally

From the project root, start a simple static server:

```sh
python3 -m http.server 8000
```

Open <http://localhost:8000>. The game loads Three.js and Tailwind CSS from CDNs, so those services must be reachable.

For a quick JavaScript syntax check (Node.js required):

```sh
node --check js/game.js
```

## Editing guide

### HTML and interface

- Add or change the page structure and game controls in `index.html`.
- Many controls use inline handlers such as `onclick="switchSector(0)"`. Their function names must remain available to the page.
- HTML element IDs are read by `js/game.js`; update both the markup and the corresponding JavaScript when changing an ID.
- Keep asset references relative (`./css/game.css`, `./js/game.js`) so the site works under the GitHub Pages project subpath.

### Styles

- Put local visual styling in `css/game.css`.
- Tailwind utility classes are loaded from the CDN and are used in the markup and game-generated UI.

### Game logic

- Search `js/game.js` for the nearest section heading before editing. The existing headings group related systems such as visual effects, catalog/state, characters and vehicles, terrain/sectors, combat, shops, controls, and the main animation loop.
- The game logic intentionally remains one classic script for now: its systems share state inside a `window` load callback, and HTML controls call functions exposed on `window`. Do not add `type="module"` or split this script into independent files without first defining how shared state and UI callbacks will work.
- Keep state changes consistent with the existing `state` object and update the HUD using the existing helpers where appropriate.
- The game uses global CDN builds of Three.js and Tailwind CSS. Do not assume npm dependencies or a bundler are available.

## GitHub Pages

The Pages workflow deploys on pushes to `main` and `feature/modular-game-structure`, and can also be started manually from the Actions tab. Both branches deploy to the same live Pages site, so pushing either branch updates the published game. In the repository settings, set **Pages → Build and deployment → Source** to **GitHub Actions**.

## Guidance for AI coding assistants

1. Read this guide and inspect the relevant section of `index.html`, `css/game.css`, or `js/game.js` before editing.
2. Keep changes focused and preserve the existing classic-script setup, shared state, DOM IDs, and inline control callbacks unless the task explicitly calls for an architectural migration.
3. Keep the site static and preserve the relative asset paths and Pages workflow output.
4. Validate JavaScript syntax with `node --check js/game.js` when JavaScript changes; test the game in a browser for behavior and visual changes.
