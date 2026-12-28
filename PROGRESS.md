# Progress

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
