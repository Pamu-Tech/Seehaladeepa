# Seehaladeepa

Seehaladeepa (සීහළදීප) is a mission-based historical adventure game by Pamu Tech, bringing Sri Lanka's history to life through immersive storytelling, interactive exploration, historical evidence and educational challenges.

An evidence-led history of Sri Lanka, as a 3D adventure and as a light website. Private work in progress. Nothing here is published, and no historian has reviewed it.

| Folder | What it is |
|---|---|
| `web/` | The light website: two missions to read and click through, the library, sources, timeline and map |
| `game/` | The 3D game in the browser: the archive tutorial, then Fa-Hien Lena |
| `tools/` | Scripts that make the land, models, textures and sound |
| `assets-source/manifest.json` | Where every asset came from, its rights and its review state |
| `docs/` | The owner's plan (`00` to `10`), and our `PLAN.md` and `DECISIONS.md` |

## Run the 3D game
You need [Node.js 22 or newer](https://nodejs.org) and a computer with a keyboard.

```
cd game
npm ci
npm run dev
```

Open the address it prints. To measure your computer, build it first, then open **Picture quality and speed test** and press **Run the speed test**:

```
npm run build
npm run preview
```

Checks: `npm test`, then `npm run build` and `npm run test:play`. The last one needs a browser once: `npx playwright install chromium`.

## Run the website
See [web/README.md](web/README.md). To have the 3D game in it at `/play/`, run `npm run game` in `web/` before `npm run build`. Without that step the website works and shows no 3D links.

## Add or change a mission
Edit or add a file in `game/missions/`. It names the place, the steps, the people, the evidence and the subtitles. Every step is a checkpoint. Statements are given by claim id from `web/content/fixtures/`, so the words come from the reviewed library and not from the mission. Raise `revision` when steps change, so that old saves start again. A new place also needs a region in `game/src/`.

## Remake the assets
Only needed when a model changes. It uses Blender 5.3.1 as a Python module (`pip install bpy==5.3.1 pillow rasterio pyproj`, Python 3.13).

```
python tools/terrain/build_terrain.py N06E080.hgt OUT_DIR
python tools/audio/build_audio.py OUT_DIR
python tools/audio/build_voice.py
python tools/blender/build_assets.py OUT_DIR
node game/scripts/pack-assets.mjs OUT_DIR
```

Or use the Blender program itself, for single groups: make the textures first with `textures.py`, then run `blender --background --python tools/blender/build_assets.py -- OUT_DIR shore`, and pack with `node game/scripts/pack-assets.mjs OUT_DIR shore`. `OUT_DIR` needs the current `game/public/assets/assets.json`.

Then update the hashes in `assets-source/manifest.json`. A test checks them.
