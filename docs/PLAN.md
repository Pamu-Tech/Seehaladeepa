# Plan

**Changed on 30 December 2026: `VIJAYA_MISSION_PROMPT.md` sets the order of work.** The player is the king, and each king has several parts. See G9 and G12 to G17 in `DECISIONS.md`, and "Campaign" below.

The owner's 3D plan is in `01` to `10`. This page says where we are and what carries over from the first version.

## What carries over
The first version is a finished light website in `web/`. It keeps four jobs in the new plan: front page and campaign, library with sources and timeline, reading version of every mission, and later the editors' pages. Its claims file is the only source of historical statements, also in 3D. A test fails if the 3D scene says something the claims file does not.

What stops: the old M2 (database first). The database work is now M4.

## How the site stays light and the game stays smooth
- Nobody downloads 3D until they press **Enter**. Phones are offered the reading version.
- Each region is its own download, loaded with a true progress bar, a cancel button, and the reading version if it fails.
- Three quality levels. Automatic drops to Low when frames are slow. All levels show the same evidence.

## Milestones
| | Goal | State |
|---|---|---|
| M0 | Audit, documents, fixed tool versions, setup, reference game | Done, except that the GitHub repository could not be read yet |
| M1 | Same small scene in Unity and Three.js, measured, one chosen | Done with the Three.js half only. The owner chose Three.js on 28 December 2026 |
| M2 | Runtime, archive tutorial, Fa-Hien Lena | Built, then replaced. The two missions are in `game/retired/` |
| M3 | Vijaya in five parts, with Kuveni | History room, time travel and Part 1 are built and wait for the owner's approval. Parts 2 to 5 are not started |
| Then | One king at a time, in the order below | Not started |
| M4 to M7 | Database and editors, pilot, release, later seasons | As in `10_ROADMAP_AND_TESTING.md` |

## Campaign
Draft order from the owner. Check it against the sources before building each mission.

| Group | Missions |
|---|---|
| The first kings | Vijaya (with Kuveni, five parts), Panduvasudeva |
| Anuradhapura | Pandukabhaya, Mutasiva, Devanampiyatissa, Dutugemunu (with Kavantissa), Saddhatissa, Valagamba, Mahasena, Dhatusena and Kashyapa (Sigiriya) |
| Polonnaruwa | Vijayabahu I, Parakramabahu I, Nissanka Malla |
| Later kingdoms, side by side | Jaffna, Kotte, Sitawaka, Kandy. The rulers are not chosen yet |

Set aside, because they are not about one king: Sinhabahu, early settlements, early inscriptions, society and trade, the Chola period, colonial times and modern Sri Lanka. Dambadeniya, Yapahuwa, Kurunegala and Gampola were in the old list too. The owner has not said whether to keep them.

## Vijaya in five parts
The ideas for the parts and for later kings are in `VIJAYA_MISSION_PROMPT.md`. The owner asked for Parts 2 to 5 together on 31 December 2026.

| Part | State |
|---|---|
| History room and time travel | Built |
| 1. The Landing | Built |
| 2. The Missing Friends | Built |
| 3. Kuveni's Alliance | Built |
| 4. Building a Kingdom | Built |
| 5. The King's Last Message | Built |

"Built" means that it can be played from start to end and passed the tests in `PROGRESS.md`. The voices are computer-made drafts, and no part is approved yet.

**Needed from the owner before the next king:** a yes to the look, the voices and the controls, and corrections of the Sinhala.

## Reference game: Sons of Wellassa
Only its web pages were read, as copies saved on 26 and 27 December 2026. It was **not played**, so nothing here is about how it feels or runs. It is a free third-person, open-world browser game set in Uva-Wellassa in 1817, with Sinhala speech, English subtitles, riding, climbing, stealth and fighting. Its page says the voices are AI text to speech and that AI tools helped with code and dialogue. The engine is not named. Sources: [game](https://sow.olee.games/), [itch.io page](https://oleeai.itch.io/sow).

What we do differently: no fighting, evidence behind each statement, uncertain things marked as uncertain, and a reading version. We do not copy its story, art or code.

## Open
- Address. The pack says `https://www.pamutech.org/games/seehaladeepa`. An earlier reading was `games.pamutech.org/seehaladeepa`. Both builds work under any path. A path under `www.pamutech.org` needs a rule on the server of the main site, because DNS cannot send one path to another place.
- People: a named historian, a Sinhala reviewer, a voice actor.
- Models: the owner has not approved the people yet. If the faces are not good enough, a character artist is needed for about eight heads.
- Controls: keys cannot be changed yet, there is no game controller support, and phones get the reading version.
