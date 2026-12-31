# Seehaladeepa

Seehaladeepa (සීහළදීප) is a mission-based historical adventure game by Pamu Tech, bringing Sri Lanka's history to life through immersive storytelling, interactive exploration, historical evidence and educational challenges.

An evidence-led history of Sri Lanka, as a 3D adventure and as a light website. Private work in progress. Nothing here is published, and no historian has reviewed it.

| Folder | What it is |
|---|---|
| `web/` | The light website: one mission to read and click through, the library, sources, timeline and map |
| `game/` | The 3D game in the browser: the history room, then the five parts of Vijaya. `game/retired/` holds earlier missions that are not used |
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

Open the address it prints. To measure your computer, build it first, then open **Settings** and press **Run the speed test**:

```
npm run build
npm run preview
```

Checks: `npm test`, then `npm run build` and `npm run test:play`. The last one needs a browser once: `npx playwright install chromium`.

## Run the website
See [web/README.md](web/README.md). To have the 3D game in it at `/play/`, run `npm run game` in `web/` before `npm run build`. Without that step the website works and shows no 3D links.

## Add or change a mission
Edit or add a file in `game/missions/`. It names the place, the steps, the people, the story scenes and every spoken line in Sinhala and English. Every step is a checkpoint. Each line is marked `source`, `simplified` or `invented`, and names its claims from `web/content/fixtures/`. The build stops if a mark or a claim is missing. The list of kings is `game/kings.json`. Raise `revision` when steps change, so that old saves start again. A new place also needs a region in `game/src/`.

## Remake the assets
Only needed when a model changes. It uses the Blender 5.3 program. For the people, first download the two free packs named under `packs` in `assets-source/manifest.json`, and put `Male.glb`, `Female.glb` and `UAL1_Standard.glb` in one folder (`PACK_DIR`).

```
blender --background --python tools/blender/build_people.py -- PACK_DIR OUT_DIR
blender --background --python tools/blender/build_people.py -- PACK_DIR OUT_DIR --moves
blender --background --python tools/blender/build_story.py -- OUT_DIR
node game/scripts/pack-assets.mjs OUT_DIR
```

Add names at the end to remake only some, for example `ship`. Packing also updates sizes and hashes in `assets-source/manifest.json`, and a test checks them. The sounds come from `tools/audio/build_audio.py`. `tools/terrain/` and `tools/blender/build_assets.py` belong to the retired missions.
