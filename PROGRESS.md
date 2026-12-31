# Progress

## 31 December 2026: ElevenLabs voices and a simpler script
**Branch:** `feature/mission-vijaya`. Not pushed. This replaces the voices of the section below.

**Works**
- All 179 different Sinhala lines have a new ElevenLabs voice (G22). The owner chose the narrator, Vijaya and Kuveni from samples. We chose the other nine voices.
- The script no longer compares books. A line names one book and says that the thing is mentioned there. In the history room each book gets a short introduction only.
- The map in the history room showed Sri Lanka twice: a large picture of it lay in the sea west of India. Now only the island at its true place is there, and it lights up.
- Two scenes are about a second longer, so that the narrator need not hurry: "The city below" in Part 3 and "Thirty-eight years" in Part 5.

**Checks**
| Check | Result |
|---|---|
| A speech recogniser compared every recording with its text | 2.5% of the letters were heard differently, 9% with the old voices. The worst line has 17%. This does not prove that a person will find them right |
| Loudness of all files | Between -22.7 and -19.0 LUFS |
| Game: unit tests, types, build | Passed, 39 tests |
| Game: play tests in Chromium | All 17 passed, run in four groups |
| Game: the whole chapter in one run | Passed in 5 and a half minutes, no errors |
| Website: the browser tests that open the game | Passed, 46 tests, and 60 unit tests. The slow-phone speed test was not run again |

**Needs a person:** the owner has heard only the samples, not the finished lines. The voices are made for Hindi, Tamil and Indian English, so a Sinhala speaker must listen to each line. The ElevenLabs terms for a public release have not been read.


## 31 December 2026: Sinhala voices for the whole Vijaya chapter
**Branch:** `feature/mission-vijaya`. Not pushed.

**Works**
- All 184 different lines of the history room and Parts 1 to 5 are spoken in Sinhala, by three open voices that run on the owner's computer (G21). Together they are 4.3 MB, and each step loads only its own lines.
- Captions stay as long as the voice speaks. The sea, forest and music get softer. Pausing stops the voice, and it goes on from the same place. Mouths move only while somebody speaks.
- A changed Sinhala line loses its old voice, and `tools/audio/say_lines.py` makes only the missing ones.
- The sunset scene of Part 5 gives Vijaya's first line 1.6 seconds more, so that he need not hurry.

**Checks**
| Check | Result |
|---|---|
| A speech recogniser compared every recording with its text | On average 9% of the letters were heard differently. Some of this is the recogniser's own mistakes |
| Loudness of all files | Between -24.6 and -19.5 LUFS, none clipped |
| Game: unit tests, types, build | Passed, 38 tests |
| Game: play tests in Chromium with the Intel chip | All 17 passed, run in groups |
| Game: the whole chapter in one run, with voices | Passed in 5 and a half minutes, with skipped scenes. No errors |
| Website: the browser tests that open the game | Passed, 12 tests. The other website tests were not run again |

**Not good enough yet:** four lines were still heard with more than 20% wrong letters: "මේ පොළොවේ පස් රතුයි" (Part 1), "කඳවුරට ලී, කොළ, ලණු එකතු කරන්න" (Part 1), "මෙහෙ! මෙහෙ! අපිට බඩගිනියි!" (Part 2) and "ඒ බෙර සද්දේ එන්නේ කොහෙන්ද?" (Part 3).

**Needs a person:** nobody has listened to the recordings. A Sinhala speaker must judge the pronunciation, the feeling, and whether the characters sound different enough. The voices read evenly and do not act. Dialog must say whether they may be used in a published game.

## 31 December 2026: Vijaya Parts 2 to 5
**Branch:** `feature/mission-vijaya`. Not pushed. The whole Vijaya chapter can now be played from "New game" to the last page.

**Works**
- **Part 2, The Missing Friends:** tracks through the forest, the pond, Kuveni at her thread, three threads that open a hidden door, an underground chamber with echoes and turning stones, the promise, and a shared meal.
- **Part 3, Kuveni's Alliance:** a night walk after Kuveni's voice, watchmen with torches, the wedding in Sirisavatthu, places for the men, and the attack told by drums, darkness and the narrator. No fight is shown and nothing is scored. The next morning the player finds what was left behind.
- **Part 4, Building a Kingdom:** choosing land, building the first house, meeting the ministers, six named places, the two chronicles compared, gifts and the journey to Madhura on the map, Kuveni's farewell, and the crown. The game says that the buildings are imagined.
- **Part 5, The King's Last Message:** old friends, three memories, the letter to Sumitta, the map to Sihapura, and the sunset. Then the page of Panduvasudeva glows on the kings' road.
- Elara is no longer on the road (G18).
- 16 new claims and 16 new passages in the library, all drafts. The verse numbers were read online in the text of the 1912 translation, not on its page images.
- Drums and a flute, made by the computer to our own tune. Cave echoes, night insects and stone sounds.
- Fixed on the way: in the history room, the lines of all four books piled up, and a fast player had to wait for them at the time door.

**Missing or still a placeholder**
- The voices are computer-made, see the sections above.
- All people, clothes, houses and places are our own invention and have not been approved. Vijaya's clothes do not change when the narrator says that he put on the Yakkha king's clothes, or when he is crowned.
- Fingers are closed in most movements, and feet slide in a sidestep.
- The stairs of the hidden chamber are only spoken of. The scene cuts from the door to the room below.

**Needs review:** all Sinhala text, the marks `source`, `simplified` and `invented`, the verse numbers against the page images, Madhura as modern Madurai on the map, and how the Yakkhas and Kuveni are shown. No historian or Sinhala speaker has checked anything.

**Checks**
| Check | Result |
|---|---|
| Game: unit tests, types, build | Passed, 35 tests |
| Game: play tests in Chromium with the Intel chip | All 17 passed, run in groups. In Parts 2 to 5 the test looks for a real way on foot to every goal, by the game's rules for walls, water and slopes, then jumps there and uses the keyboard |
| Game: the whole chapter in one run | Passed in 5 and a half minutes, with skipped scenes. No errors |
| Website: lint, types, build, unit tests | Passed, 60 tests |
| Website: browser tests | 52 of 53 passed. **Failed: "the story stays smooth on a slow phone".** The slowest reaction took 136 to 520 ms and the limit is 200 ms. With the library files from before this work it took 280 to 424 ms, so these changes are not the cause. The computer was also running other programs. It has to be measured again on a quiet computer |

**Speed in play** on the owner's computer, Intel UHD Graphics, Chromium, 1280 by 720, five places in Parts 2 to 5, 8 seconds each while turning around
| Quality | Average fps | Slowest 5% over | Worst frame | Most triangles | Draw calls |
|---|---|---|---|---|---|
| Low | 60 | 16.8 ms | 17 ms | 572,000 | 201 |
| Medium | 56 to 60 | 16.8 ms | 600 ms, once in Part 3 | 1,408,000 | 353 |
| High | 18 to 25 | 16.8 ms | 2,883 ms | 1,982,000 | 367 |

60 is the screen's own limit. **High still stops for up to three seconds on this chip**, and "Automatic" never chooses it. The downloads are 6.5 MB (Part 2), 6.9 MB (Part 3) and 8.3 MB (Parts 4 and 5), code included. From this computer's own disk each part started in about 1 to 1.5 seconds.

**Not checked:** a person playing by hand, the real length in minutes, the new parts with software drawing, the NVIDIA card, Firefox, Safari, Edge, a slow connection, screen readers in 3D, and the GitHub checks.

## 31 December 2026: history room, time travel and Vijaya Part 1
**Branch:** `feature/mission-vijaya`, from `dev`. Not pushed. **Stopped here for the owner's approval of look, voice and controls.**

**Works**
- Title, kings' road with "Coming soon" cards, king page, briefing, story menu, settings, pause, book cards, item found, hints, saved message, end of a part, and the reading version.
- History room: greeting, looking, walking, four books, the map and the time door. Then the time-travel scene, which leads straight to the ship.
- Part 1, The Landing: opening scene, steering through the storm, landing, helping three men, the red hands, water, collecting, choosing and building the camp, the holy man, the dog, and "What the books say".
- Scenes can be paused, skipped (skipping still saves) and watched again. English captions are on by default. Sinhala or both can be chosen, in three sizes.
- One save on the device, with checkpoints. Damaged and blocked saves do not stop the game, and the player is told.
- The Fa-Hien Lena cave and the earlier Vijaya mission are out of the game and the website's journey. Their files are kept in `game/retired/`.

**Missing or still a placeholder**
- **No recorded voices.** Every line shows "Voice not recorded yet". There is no music. Wind, waves, rain and small sounds are made by the computer.
- The people's faces, hair and clothes are our first version. The owner has not approved them.
- The people's fingers are closed in most movements, and there are no sideways walking movements, so the feet slide in a sidestep.
- The goal at the top of the screen does not pause the game. All other panels do.

**Needs review:** all Sinhala text, the Tamil and Sinhala website text, the marks `source`, `simplified` and `invented`, and the verse numbers, which were read online and not in a printed edition. No historian has checked anything.

**Checks**
| Check | Result |
|---|---|
| Game: unit tests, types, build | Passed, 29 tests |
| Game: play tests in Chromium with the Intel chip and with software drawing | Eleven tests. The room and the whole of Part 1 are played with the keyboard, but the test jumps between places instead of walking. All eleven passed with the Intel chip, run in groups. The five that play in 3D from the room to the end also passed with software drawing |
| Website: lint, types, build, unit tests | Passed, 60 tests |
| Website: browser tests, no base path | All passed, but not in one run. Full runs hit time limits while the computer was short of memory. The tests that failed there passed when run alone. Two of them had a longer limit in that run and took 8 and 14 seconds |

**Speed** on the owner's computer, Intel UHD Graphics, Chromium, 1280 by 720, 20 seconds each
| Quality | Average fps | Slowest 5% over | Slowest 1% over | Worst frame | Most triangles | Draw calls |
|---|---|---|---|---|---|---|
| Low | 59 | 17.9 ms | 18.6 ms | 180 ms | 505,000 | 130 |
| Medium | 58 | 18.0 ms | 21.8 ms | 355 ms | 1,282,000 | 213 |
| High | 24 | 18.7 ms | 970 ms | 4,213 ms | 1,765,000 | 229 |

60 is the screen's own limit. **High is not usable on this chip**, because it stops for up to four seconds. "Automatic" starts at Medium and drops to Low, and never chooses High. Each part starts after a download of about 4.2 to 4.6 MB, code included. From this computer's own disk it started in about 1 second. The script uses 31 to 64 MB of memory. The graphics chip's memory was not measured.

**Not checked:** a person playing by hand, the real length in minutes, the NVIDIA card, Firefox, Safari, Edge, a slow connection, screen readers in 3D, the website under a base path, the one-file copy, and the GitHub checks.

**Next, after the owner's yes:** corrections, then Part 2.

## 29 December 2026: M3, Vijaya in 3D, first version
**Branch:** `feature/vijaya-kuveni-3d`, from `feature/king-campaign`. Not pushed yet.

**Completed**
- The Vijaya mission: 14 steps, about 10 to 15 minutes. It teaches looking, walking, running and acting, and needs no other mission.
- An invented shore at dusk with a ship, reading place, pond and lagoon. The player changes it between the Mahāvaṃsa and the Dīpavaṃsa, finds the differences, and sorts five scenes under one chronicle, both or neither.
- 11 pieces of evidence, the disputed seal as an empty frame, one question with unlimited retries, debrief, checkpoints, English and draft Sinhala subtitles, and the reading version.
- Library correction: the Mahāvaṃsa also tells of the reddened hands. The first plan was wrong about this.
- The website now offers "Play in 3D" for Vijaya. The speed test measures the chosen outdoor mission.

**Placeholder or missing:** all models, the shared face and the clothes, the sea sound, and recorded voices (none in this mission). Sinhala is an unreviewed draft. No historian has checked the mission. The 10 to 15 minutes are an estimate, because no person has played it yet.

**Checks**
| Check | Result |
|---|---|
| Game: unit tests | 35 of 35 passed |
| Game: play tests in Chromium, on the final build | 15 of 15 passed, run in groups. One plays Vijaya from start to end by jumping between places |
| Website: lint, types, build, unit tests | Passed, 61 unit tests |
| Website: browser tests, no base path | 56 of 56 passed |

**Speed** on the owner's computer, Intel UHD Graphics, Chromium 1280 by 720, 14 seconds each
| Scene | Quality | Average fps | Slowest 5% over | Most triangles |
|---|---|---|---|---|
| Vijaya | Low | 60 | 17.4 ms | 203,000 |
| Vijaya | Medium | 60 | 17.1 ms | 442,000 |
| Vijaya | High | 39 | 31.4 ms | 699,000 |
| Fa-Hien Lena | Low | 60 | 17.2 ms | 212,000 |
| Fa-Hien Lena | Medium | 52 | 22.7 ms | 490,000 |
| Fa-Hien Lena | High | 26 | 43.5 ms | 862,000 |

60 is the screen's own limit. The Vijaya area is a 1.7 MB download, of which some files are shared with the cave.

**Not checked:** walking the whole way by hand, Firefox, Safari, the NVIDIA card, and the website under its base path with these changes.

## 29 December 2026: king by king, and mouse control
**Branch:** `feature/king-campaign`, started from `feature/sinhala-voice`. Pushed.

**Completed:** the missions page is grouped by kingdom and named after kings. Vijaya is open from the start. Fa-Hien Lena and the archive are optional. The mouse turns the character and the camera, with sensitivity, reset and invert settings on the front page and in the pause menu. The Vijaya mission in 3D is only planned (`docs/PLAN.md`).

**Checks**
| Command | Result |
|---|---|
| `game`: `npm test`, `npm run build` | Passed, 24 tests. Six new ones cover turning, tilt limits, capture jumps and saving |
| `game`: `npm run test:play`, run in parts | 12 of 12 passed. Two are new: capture and release, and dragging where capture is refused. The first run of the capture test failed because of a mistake in the test |
| `web`: lint, types, `npm test`, build | Passed, 61 unit tests |
| `web`: `npm run test:e2e`, no base path | 56 of 56 passed. The slow-phone tap check passed this time (152 ms, limit 200), but it was unsteady before |

**Not checked:** how the mouse feels to a person, a real mouse in Firefox or Safari, and the website under a base path with these changes. The new Sinhala and Tamil text is an unreviewed draft.

## 29 December 2026: draft Sinhala voices
**Branch:** `feature/sinhala-voice`, started from `feature/3d-game`. Pushed.

**Completed:** the four talks (10 lines) have computer-made Sinhala speech, made with ElevenLabs. The owner chose the guide's voice from two samples. Captions follow the speech. The files are 386 KB together, and each one is downloaded only when that person speaks. The wordless stand-in is gone. The game says that the voices are computer-made drafts.

**Checks**
| Command | Result |
|---|---|
| `game`: `npm test`, `npm run build` | Passed, 18 tests. One is new: every talk has a recording and captions |
| `game`: `npm run test:play`, run in parts | 10 of 10 passed |
| Both welcome talks in Microsoft Edge on Windows | They played to the end, and each caption changed with its line |
| `web`: build and `npm run test:e2e`, no base path | 55 of 56 passed. The slow-phone tap check **failed** again (584 ms, limit 200). See the known problem below |

**Not checked:** the last talk in each mission by ear, Firefox, Safari, and the ElevenLabs terms for public use.

**Needs a person:** a Sinhala speaker must review the words and the pronunciation.

## 29 December 2026: the work joined to `dev`, and tested on Windows
**Branch:** `feature/3d-game`, started from `dev`.

**Completed**
- `dev` held only `README.md` and `.gitignore`. Its history has no link to the imported work, so the files were copied in as new commits. For those two files the owner chose to combine both versions. All other files are the same as in the import.
- Tests on Windows 11, with four fixes:
  - The game could not be tested or built when its folder is on a Windows drive or has a space in its path. The asset packer had the same mistake.
  - The speed test could end with empty results on a very slow computer. It now always measures at least three frames.
  - A key pressed just as a panel closed was lost. A new test failed before the fix and passes after it.
  - The page weight test counted unpacked files, because a web filter on this computer (most likely ESET Security, the only one installed) unpacks them before the browser gets them. For those files the test now counts the bytes that the server sends. The limits did not change.

**Checks**
| Command | Result |
|---|---|
| `game`: `npm test`, `npm run build` | Passed, 17 tests |
| `game`: `npm run test:play`, under `/games/seehaladeepa/`, run in parts | 10 of 10 passed |
| `web`: lint, types, 60 unit tests | Passed |
| `web`: build and `npm run test:e2e`, no base path | 56 of 56 passed |
| `web`: build and `npm run test:e2e`, under `/games/seehaladeepa` | Build passed. 49 of 56 passed at first. The six weight checks pass since the fix. The slow-phone tap check **failed** |

**Known problem:** the slow-phone tap check is unsteady on this computer. Its limit is 200 ms. It measured 192 ms in the run that passed, 200 ms in the full run under the path, and 216 to 456 ms in six runs alone, while other programs were using about half of the processor. Without the slowdown that imitates a phone, the slowest tap took 24 ms.

**GitHub checks:** the first run on the pull request passed 9 of 10 play tests. The speed test check **failed**: it did not finish in 110 seconds, because the server draws without a graphics card. The check now draws a 320 by 180 picture, and still needs results for all three qualities. The 110 second limit is the same. On this computer, held to 4 processor threads, it went from 53 to 27 seconds. The speed test that players run is unchanged, at 1280 by 720.

**Speed on a real computer:** the game's own speed test, 20 seconds for each quality, in Microsoft Edge 159 at 1280 by 720. The computer is a laptop with an Intel Core i5-13450HX, 16 GB of memory, Intel UHD Graphics and an NVIDIA GeForce RTX 3050 6GB. Edge used the **Intel UHD Graphics**. The test was started by script, in a normal window. The owner has not run it by hand.
| Quality | Average | Median frame | Slowest 5% | Slowest 1% | Worst frame | Triangles | Draw calls |
|---|---|---|---|---|---|---|---|
| Low | 58 fps | 16.7 ms | 21.3 ms | 29.6 ms | 51.4 ms | 212,000 | 42 |
| Medium | 52 fps | 19.2 ms | 22.6 ms | 25.3 ms | 34.9 ms | 490,000 | 82 |
| High | 27 fps | 37.2 ms | 43.1 ms | 45.9 ms | 79.3 ms | 860,000 | 96 |

Low meets the goal of a steady 30 fps at 720p on this chip. High does not reach 30 fps on it. The NVIDIA card is **not measured**: its window was closed before the test ended.

**Not checked:** `tools/` and the asset packer (no Blender run), the NVIDIA card, weaker computers, Firefox, Safari, playing a whole mission in Edge, long sessions, screen readers in the 3D scene, and the GitHub checks.

**Historical review:** none. Models are stand-ins. Sinhala and Tamil are unreviewed drafts.

**Next:** the pull request to `dev`, then a plan for M3 (Vijaya and Kuveni in 3D).

## 28 December 2026: M2, the game itself
**Branch:** local `main`. `Pamu-Tech/Seehaladeepa` (`dev`) still could not be opened, so what is on it has not been compared.

**Completed:** engine chosen (Three.js, by the owner). Missions as data files checked against the library. Archive tutorial (six steps). Fa-Hien Lena (six steps, with the question from the reading version). Checkpoint at every step. Subtitles in English, Sinhala or both, in three sizes. Notebook. 3D links on the website's missions page, and shared progress.

**Not completed:** changing the keys, game controllers, phones in 3D, real voices, final models.

**Checks**
| Command | Result |
|---|---|
| `game`: types, build, `npm test` | Passed, 17 tests |
| `game`: `npm run test:play`, under `/games/seehaladeepa/`, run in parts | 9 of 9 passed |
| `web`: lint, types, 60 unit tests, build under `/games/seehaladeepa` | Passed |
| `web`: `npm run test:e2e` | 56 of 56 passed. Two are new: the game starts from the website under its security rules, and a finished mission counts on the website |
| One-file copy | Both missions start with no errors |

**Measured** in the Fa-Hien Lena scene, 1280 by 720, no graphics card: Low 212,000 triangles and 42 draw calls, Medium 475,000 and 81. Downloads are about 0.4 MB for the archive and 1.7 MB for the cave, plus about 0.2 MB of code once. These say nothing about real frame rate.

**Not checked:** a real graphics card, Windows, Firefox, Safari, Edge, long sessions, screen readers in the 3D scene, and the GitHub checks.

**Historical review:** none. Models are stand-ins. Sinhala lines are drafts.

**Next:** speed test on the owner's computer, the pull request to `dev`, then M3 (Vijaya and Kuveni in 3D).

## 28 December 2026: M0 and the Three.js half of M1
**Branch:** local `main`. `Pamu-Tech/Seehaladeepa` (`dev`) could not be opened yet, so what is on it has not been compared.

**Completed**
- M0: pack copied to `docs/`, the first version moved to `web/`, tool versions fixed, checks written, reference game pages read (not played).
- M1, Three.js half: walk, run, camera, collisions, guide with timed captions, three pieces of evidence, a question, saved progress, pause menu, three quality levels, reading version, speed test.

**Not completed:** Unity half of M1, engine choice, real-computer speed, final models, historical and language review.

**Checks**
| Command | Result |
|---|---|
| `spikes/threejs` (now `game`): `npm test` | 11 passed |
| `spikes/threejs` (now `game`): `npm run build` | Passed |
| `spikes/threejs` (now `game`): `npm run test:play`, served under `/games/seehaladeepa/` | 7 of 7 passed |
| `web`: lint, 60 unit tests, build under `/games/seehaladeepa` | Passed |
| `web`: `npm run test:e2e` | 53 of 54 passed. The slow-phone tap check measured 264 ms, over its 200 ms limit. Run again without the other tests it measured 112 ms and passed, so it is sensitive to a busy machine |
| `npm audit`, code that ships in the 3D scene | 0 known problems. 4 moderate ones in asset tools that never ship |

**Measured** (Chromium 159, 1280 by 720, no graphics card)
| Quality | Most triangles | Most draw calls | Script time, slowest 5% |
|---|---|---|---|
| Low | 209,000 | 45 | 5 to 8 ms |
| Medium | 482,000 | 85 | 5 ms |
| High | 840,000 | 99 | 7 ms |

These come from 2 to 5 frames each, because this machine draws in software at about 1 frame a second. They say nothing about real frame rate.

**Not checked:** a real graphics card, Windows, Firefox, Safari, Edge, phones, long sessions, screen readers in the 3D scene, and the GitHub checks.

**Historical review:** none. All 3D assets are placeholders. Sinhala lines are drafts.

**Next**
1. Owner runs the speed test and chooses the engine.
2. Open the repository, compare with `dev`, and send the work as a pull request.
3. M2: turn the chosen test into the game runtime, with the archive tutorial and Fa-Hien Lena.
