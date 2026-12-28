# Decisions

Decisions about the light website, D1 to D10, are in [web/docs/DECISIONS.md](../web/docs/DECISIONS.md).

## G1. The website stays light, and 3D loads only on "Enter"
Accepted, 28 December 2026. The owner's priority is a light site and a smooth game. The front page of the test scene is about 6 KB compressed.

## G2. Engine
**Accepted: Three.js. The owner chose it on 28 December 2026.** The pack named Unity as the provisional engine and asked for a measured comparison. The owner chose on partial evidence. No scorecard totals are given, because the Unity half was not measured.

| Question (weight) | Three.js, measured here | Unity, from public pages only |
|---|---|---|
| Speed and loading (30) | Whole scene about 2.2 MB compressed: 0.19 MB of code, 1.7 MB of region, 0.28 MB of sound. 45, 85 and 99 draw calls at Low, Medium and High; 0.21, 0.48 and 0.84 million triangles. Frame rate, measured on 29 December 2026 on Intel UHD Graphics at 1280 by 720: 58, 52 and 27 fps on average | One developer reported 7.9 MB and about 219 MB of memory for a small URP build in Unity 6.0 (2025) before any content. Not checked by us |
| Gameplay and film tools (25) | We write our own. Walking, camera, dialogue, captions and mission took small files | Stronger: Timeline, Cinemachine, animation tools, editor |
| Asset workflow (15) | Blender to GLB by script works | FBX exported, import not tested |
| Upkeep (15) | Same language, tests and review as the website. Runs in ordinary automatic checks | Second language and project; automatic builds need a licensed machine |
| Other platforms (10) | Browser first; a store app would need a wrapper | Stronger: native desktop and mobile builds |
| Cost and licence (5) | Free, MIT licence | Unity Pro is required above $200,000 of yearly revenue or funding |

**Why Three.js:** the game must live inside a light website, and the plan has no fighting, no large crowds and a browser-first release. **What we give up:** Unity's film and animation editor and its native builds. **What would change the choice:** native store games becoming a main goal, a team that already works in Unity, or the speed test missing 30 fps at Low on the owner's computers.

Sources, read 28 December 2026 as saved copies: [Unity plans](https://unity.com/en/products/pricing-updates), [reported build sizes](https://discussions.unity.com/t/web-build-memory-consumption-on-unity-6/1613334).

## G3. Land from open elevation data, with visible additions
Accepted for the test. The hill comes from SRTM-based Terrain Tiles at about 30 m, which cannot show a cliff. A level floor and a ridge behind the cliff are added by hand. The page says that the hill is modern data and that trees, people and dig are invented.

## G4. No plant species named
Accepted. The part of the 2019 cave paper that was read describes lowland rainforest and names no trees. The models are general shapes.

## G5. Voices are computer-made Sinhala drafts
Changed, 29 December 2026. Before, the only voice was a wordless stand-in. The owner listened to two samples, chose the first one and asked for the other lines. The four talks now use ElevenLabs, model eleven_v4: the voice "Natraj" for the guide and "Anya" for the archivist. A search found no voice made for Sinhala, so these are voices made for Indian English.

The Sinhala text and the pronunciation have not been formally reviewed, and the terms for public use have not been checked. Both must happen before a release. The game says that the voices are computer-made drafts. Recordings of a real speaker can replace them: put the new files in `assets-source/voice/` under the same names, run `tools/audio/build_voice.py`, and update the caption times and the asset list. No real person's voice is cloned without permission.

## G6. A mission is a data file, checked against the library
Accepted, 28 December 2026. One JSON file holds the steps, people, evidence, subtitles and sort or question tasks. The build joins it with the claims, passages and sources of the website and stops if an id is missing or a mission loops. A new mission in an existing place needs no new code.

## G7. The archive is an invented room
Accepted. It is a modern, fictional room for learning the controls. The leaf bundle, the drawing and the books are plain shapes with no copied text, seal or real artefact, and the game says so.

## G8. The website and the game are separate builds that share progress
Accepted. The game is copied into the website at `/play/`. Website pages only link to it, so reading never loads 3D. Only `/play/` may run the WebAssembly model unpacker. Finishing a mission marks its chapter as done on the website, which opens the next one.

## G9. The campaign goes king by king
Accepted by the owner, 29 December 2026. **It replaces the season and mission order in `docs/02` and `docs/10`**, which stay unchanged as the original pack.

- Each main mission is about one king, or closely linked rulers, and has the king's name. Missions are grouped by kingdom.
- The first main mission is Vijaya, with Kuveni. It never waits for another mission, and it will teach the controls itself.
- Fa-Hien Lena ("Before the kings") and the 3D archive are optional. They open nothing and block nothing.
- Main missions open in order. Unbuilt missions say "Coming soon" and never block the way.
- Kingdoms that overlapped are shown side by side, not as one line of kings.
- Every king mission has its own place, goal and main challenge. The order is briefing, exploring, meeting people, the king's key event or problem, comparing evidence, debrief, next king. One quiz with new names is not enough.
- Choices never change history. Portraits, clothing, dialogue and buildings are labelled as reconstructions.

The order is a draft from the owner. It has **not** been checked against the sources yet. That happens before each mission is built. No dates are shown for unbuilt missions. The list is in `web/content/fixtures/campaign.json`.

## G10. The mouse turns the character
Accepted by the owner, 29 December 2026. The character and the camera turn together. W and S walk forwards and back, and A and D step sideways. A click captures the mouse, and Escape lets go and opens the pause menu. Where the browser refuses, holding a button and dragging turns. Q and R turn without a mouse.

One pixel is 0.126 degrees at sensitivity 1.0. The range is 0.2 to 3.0. The turn depends on distance, not on time, and 18 ms of smoothing hides coarse steps. In the first 0.2 seconds after capture, movements over 60 pixels are ignored. The code is in `game/src/look.ts` and `game/src/mouse.ts`, so every mission uses it. There are no sideways walking animations yet, so the feet slide in a sidestep.

## G11. One place, shown as two sources tell it
Accepted with the Vijaya plan, 29 December 2026. A mission can name several tellings. People, objects and evidence can belong to one of them, and the player changes the whole place at a stand. The choice is kept in the save, and the build stops if a step needs something that is not there. The mission starts in the Mahāvaṃsa and asks for the Dīpavaṃsa later. After that the player can change it freely.

- What differs is only what the library says about each text. Nothing was added to make the two look more different.
- The reddened hands belong to both chronicles (`dipavamsa-first-town`, `mahavamsa-red-hands`). The passage in Mahāvaṃsa VII was read online on 29 December 2026 and still needs a check in the printed edition.
- Vijaya, Kuvaṇṇā and the followers share one stand-in face and wear plain wrapped cloth. Captions say "a figure from the story". Kuvaṇṇā is not matched with any community.
- The seal is an empty frame with the reason in it.
- The shore is made by formula, not from map data, because a real coast would suggest a known landing place.
