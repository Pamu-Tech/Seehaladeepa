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

## G12. The player is the king, and the cave leaves the campaign
Accepted by the owner with `docs/VIJAYA_MISSION_PROMPT.md`, 30 December 2026. **It replaces the mission order, the optional cave and the "two tellings" Vijaya mission of G9 and G11.** The rest of G9 (king by king, "Coming soon", no choice changes history) stays.

- Audience: 8 to 14 years. The order is title, history room, time travel, Vijaya parts 1 to 5, next king.
- The history room teaches the controls. It is the only opening room, and it can be skipped after the first time.
- Fa-Hien Lena is out of the campaign, the menus and the unlock rules. Its game files are in `game/retired/`, and its reading version stays as a data file. Library entries about it stay.
- The earlier Vijaya mission is retired too, because there the player was a visitor who compared books. The comparison now ends each part, as "What the books say". These suggestions of the plan were taken as agreed when the owner said to start.

## G13. Every line says how close it is to the books
Accepted with G12. Each scene and each spoken line is marked `source`, `simplified` or `invented`. The build stops if a mark is missing, if a line that is not invented names no claim, or if a mission about Vijaya cites the Sihalavatthu. The storm is only in the Dipavamsa, and the holy man and the dog only in the Mahavamsa. The game says so. Nobody is shown hurt.

## G14. People start from CC0 bodies
Accepted with G12. The bodies and most movements are from Quaternius (CC0 1.0). Faces, hair, clothes, places, ship and objects are made by our own Blender scripts. The packs are not kept in the repository. Their addresses and hashes are in `assets-source/manifest.json`, and a test compares every shipped file with that list.

## G15. No voice until the owner approves one
Replaced by G21 on 31 December 2026. Accepted with G12. The old drafts are not used. Every line shows a caption and "Voice not recorded yet". Without a recording the mouth moves for as long as the caption stays. Recordings will be made ahead of time, never during play.

## G16. One save for the whole journey
The save was asked for in G12: one versioned save on the device, with finished parts, checkpoints, books, items, seen scenes and settings. Decided while building, for the owner to confirm: it changes no website progress, because one part is not the whole Vijaya chapter of the website. **This ends the shared progress of G8.** Settings of the earlier game are taken over. Its mission progress is not.

## G17. Plant positions are sent as pictures
Technical choice, 31 December 2026, after measuring. On the owner's Intel chip every change to a list of plant positions stopped the picture for 0.1 to 0.4 seconds, each time the camera had moved 3 metres. Sending the same numbers as a small picture (a data texture) removed every stop. The code is `Copies` in `game/src/outdoors.ts`.

## G18. Elara is not on the kings' road
Asked for by the owner on 31 December 2026. **It replaces row 6 of the kings' table in `docs/VIJAYA_MISSION_PROMPT.md`.** The road is one shared list (`web/content/fixtures/campaign.json`), so Elara is gone from the game and from the website's journey. Dutugemunu now follows Devanampiyatissa. The owner's documents keep their wording.

## G19. How the hard parts of Parts 2 to 5 are told
Decided while building, for the owner to confirm. The outcome of every scene is the one in the Mahavamsa.
- **The noose and the sword** are named by the narrator, not shown. The rice from the ships of "devoured" traders is told on the source card, as something the book says about yakkhas and not as true.
- **The attack on Sirisavatthu** is shown as drums that stop and lights that go out. The guests are families at a wedding. The narrator says that many lost their lives, and that only the winners' story has come down to us.
- **Kuveni's farewell** shows Vijaya asking her to leave the children, as in VII.59 to 62. Her death and the flight of the children are only told.
- **Invented and marked so:** the tracks, thread door, turning stones, watchmen, things left behind, the spindle, Vijaya's regret, the closeness of the villages and the look of everything.

## G20. New kinds of steps
Technical choice. Missions stay data: `find`, `order`, `pick`, `turn`, `meet`, `trail`, `post` and `map` were added to the step kinds, and `scripts/build-content.mjs` checks each of them. The chamber under the ground lies far to the east in the forest's own world, so that a scene can cut to it without a second download. Only the nearest three flames are real lights.

## G21. Sinhala voices are made on our own computer (replaced by G22)
Decided by the owner, 31 December 2026, who will send corrections later. Every line is spoken by the open SinhalaVITS voices M1, M2 and F2 of Dialog and the University of Moratuwa. They run on the owner's computer, cost nothing, and nothing is sent to a service. Azure is not available to the owner, and Amazon Polly has no Sinhala.
- **Three voices for twelve speakers.** Pitch and speed make the difference. The narrator is M1, Vijaya M2, lower and slower in Part 5, and Kuveni F2. The guide is F2 too, a little higher.
- **A recording belongs to exact words.** It is named after the speaker and the Sinhala line. If the line is corrected, the game shows "Voice not recorded yet" and a unit test fails until `tools/audio/say_lines.py` has run again. It only makes what is missing.
- **Checked by a machine, not by a person.** A speech recogniser writes down each take, and the take nearest to the text is kept. This finds lost or wrong sounds. It says nothing about feeling or natural speech.
- **Not cleared for release.** The model cards say MPL-2.0, and the maker's news page says "non-commercial initiative". Dialog must be asked before the game is published.

## G22. ElevenLabs voices, and a script that does not compare books
Decided by the owner, 31 December 2026, after listening to the voices of G21, which mispronounced many words. The owner heard samples and chose three voices, and agreed to use the credits of the ElevenLabs plan they already pay for.
- **Chosen by the owner:** the narrator is Pavan M (deep), Vijaya is Viraj, Kuveni is Vennila.
- **Chosen by us, not yet heard by the owner:** the guide is Ana, Upatissa is Niraj, the holy man is Sanjay, the messenger is Krishna, and the followers are Kavish, Bunty, Raju, Manav and Amit Gupta. In Part 5 Vijaya is still Viraj, asked to speak slowly and with an older voice.
- **None of them is a Sinhala voice.** ElevenLabs lists them as voices for Hindi, Tamil or Indian English. The model reads Sinhala with them.
- **How it is made:** each speaker's lines are read in long recordings, two takes each. `tools/audio/cut_lines.py` cuts them, compares every line with its text and keeps the better take. The game still plays finished files only and calls no service.
- **The script:** a line names the one book it comes from ("...කියලා මහාවංශයේ සඳහන් වෙනවා"). It does not say that something is in both books or compare them. In the history room each book gets a short introduction only, without what it tells about Vijaya or Kuveni. The sources stay on the evidence cards and in the library.
- **Before a release:** read the ElevenLabs terms for publishing, and let a Sinhala speaker listen to every line.
