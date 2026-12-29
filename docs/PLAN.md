# Plan

**Changed on 29 December 2026: the main campaign goes king by king.** This overrides the roadmap order in `02` and `10`. See G9 in `DECISIONS.md` and "Campaign" below.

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
| M2 | Runtime, archive tutorial, Fa-Hien Lena | Built and tested with stand-in models and computer-made draft voices. Speed on real computers and people's reviews are open |
| M3 | Vijaya, the first king mission, with Kuveni | Playable in 3D and as a reading mission. Final models, voices and historical review are still to come |
| Then | One king at a time, in the order below | Not started |
| M4 to M7 | Database and editors, pilot, release, later seasons | As in `10_ROADMAP_AND_TESTING.md` |

## Campaign
Draft order from the owner. Check it against the sources before building each mission.

| Group | Missions |
|---|---|
| Before the kings (optional) | Fa-Hien Lena, and the 3D archive for practice |
| The first kings | Vijaya (with Kuveni), Panduvasudeva |
| Anuradhapura | Pandukabhaya, Mutasiva, Devanampiyatissa, Elara and Dutugemunu (with Kavantissa), Saddhatissa, Valagamba, Mahasena, Dhatusena and Kashyapa (Sigiriya) |
| Polonnaruwa | Vijayabahu I, Parakramabahu I, Nissanka Malla |
| Later kingdoms, side by side | Jaffna, Kotte, Sitawaka, Kandy. The rulers are not chosen yet |

Set aside, because they are not about one king: Sinhabahu, early settlements, early inscriptions, society and trade, the Chola period, colonial times and modern Sri Lanka. Dambadeniya, Yapahuwa, Kurunegala and Gampola were in the old list too. The owner has not said whether to keep them.

## Vijaya in 3D: approved on 29 December 2026, first version built
**Place:** an invented shore at dusk with a lagoon, a pond and a covered reading place. The real landing place is unknown.
**Goal:** find out which parts of Vijaya's story each chronicle tells.
**Main challenge, "One shore, two tellings":** at the reading place the player switches the whole shore between the Mahāvaṃsa and the Dīpavaṃsa. In the first, Kuvaṇṇā sits by the pond. In the second, the bank is empty and a second harbour post appears. The men's hands are reddened in **both**: the first plan gave this scene to the Dīpavaṃsa alone, but Mahāvaṃsa chapter VII tells it too, so the plan and the library were corrected. The player finds the differences by walking, then puts each scene under one chronicle, both or neither.

1. Briefing on the beach. The first steps teach mouse, walking, running and acting.
2. Explore the landing. Evidence: the two routes, the landing place and the traditional date.
3. Meet a follower of Vijaya, and then Vijaya. They are labelled as figures from a story. Their lines only retell claims in the library.
4. Key event: the meeting with Kuvaṇṇā at the pond, the alliance and the parting, as the Mahāvaṃsa tells them.
5. Switch the telling, find what is missing, and sort the scenes.
6. The case file on the Chandraketugarh seal: an empty frame, marked as disputed, with the original publications not obtained.
7. One question with unlimited retries, the debrief, and then "Panduvasudeva, coming soon".

**Voices:** none yet. The Sinhala lines are written as drafts and shown as subtitles.

**Limits:** all statements come from `claims.json`. Kuvaṇṇā is not matched with any modern community. The area is its own download, with a target below 10 MB and at most about 212,000 triangles on Low, as in the cave today.

## Reference game: Sons of Wellassa
Only its web pages were read, as copies saved on 26 and 27 December 2026. It was **not played**, so nothing here is about how it feels or runs. It is a free third-person, open-world browser game set in Uva-Wellassa in 1817, with Sinhala speech, English subtitles, riding, climbing, stealth and fighting. Its page says the voices are AI text to speech and that AI tools helped with code and dialogue. The engine is not named. Sources: [game](https://sow.olee.games/), [itch.io page](https://oleeai.itch.io/sow).

What we do differently: no fighting, evidence behind each statement, uncertain things marked as uncertain, and a reading version. We do not copy its story, art or code.

## Open
- Address. The pack says `https://www.pamutech.org/games/seehaladeepa`. An earlier reading was `games.pamutech.org/seehaladeepa`. Both builds work under any path. A path under `www.pamutech.org` needs a rule on the server of the main site, because DNS cannot send one path to another place.
- People: a named historian, a Sinhala reviewer, a voice actor.
- Final models. All 3D models are stand-ins.
- Controls: keys cannot be changed yet, there is no game controller support, and phones get the reading version.
