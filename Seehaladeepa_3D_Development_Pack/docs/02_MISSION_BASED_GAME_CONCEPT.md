# SEEHALADEEPA — Mission-Based Historical Adventure
**3D campaign specification for Claude Code | Version 2.0 | 28 December 2026**

> Explore history. Discover the evidence. Shape the next chapter.

This document extends the existing `SEEHALADEEPA_MASTER_DEVELOPMENT_GUIDE.md` and `SEEHALADEEPA_REFERENCES_AND_EVIDENCE.md`. The core change is to make a **chronological, mission-based campaign** the primary game experience. The history library, evidence system, editorial safeguards, multilingual support, admin dashboard and revised 3D architecture remain in scope. This is a design proposal, not a declaration that any mission has been implemented or researched in full.

## 1. The central idea

Seehaladeepa is an evolving educational adventure in which players explore the whole history of Sri Lanka, from early human settlement to the present, through a sequence of missions.

Many missions focus on an individual ruler or a connected set of rulers. Each ruler has a distinct story, historical setting, objectives, challenges and key evidence. Alongside them, missions explore ordinary people, trade, religion, agriculture, literature, architecture, regional kingdoms, colonial rule and modern society so the game does not reduce the country's history to a succession of kings.

Unlike a conquest game or an ordinary history website, success means **understanding history and investigating evidence**. A player's choices determine their route through the evidence, not the course of historical events.

## 2. The complete campaign: start to end

### Opening: The Forgotten Island

The story begins in a contemporary digital historical archive. The player takes the role of a young historical explorer, who receives an unfinished record of Sri Lanka's past and an invitation to restore it.

The original intro animation begins with the island in the present. The scenery transitions to forests, caves and an labelled 3D reconstruction of early human habitation. The first evidence comes from research at Fa-Hien Lena, where material evidence indicates human activity around 45,000 years ago. The player learns that Sri Lanka's human history extends far beyond the traditional Vijaya narrative.

**Opening narration (original draft):**

> "Every island holds a memory. Some survive in stone, some in manuscripts, and some in stories passed from one generation to another. The history of this island is scattered across thousands of years. Your journey is to discover what remains, understand what it tells us, and preserve it for those who come after you."

The player unlocks a timeline and a blank personal historical archive. A short tutorial introduces location exploration, source cards, uncertainty labels and the notebook before entering the Sinhabahu and Vijaya traditions.

### The journey

Each era is a season in the campaign. Each ruler or historical theme is a mission. The player explores a map, unlocks locations, explores a 3D scene with Sinhala narration and English subtitles, meets contextual characters, compares sources, solves a meaningful challenge and records findings.

People, settlements, monuments, irrigation systems and historical records discovered across missions become entries in the player's personal archive. Seeing a later inscription can unlock a new perspective on an earlier tradition without rewriting that earlier mission.

The timeline must depict overlapping kingdoms and regional histories accurately rather than implying that one ruler governed the entire island whenever this is unsupported.

### Ending: The Island We Inherited

The final campaign reaches modern Sri Lanka. The player sees the connections between historical settlements, culture, institutions, languages, religious traditions, landscapes and the society of today.

All collected evidence comes together into a personal historical archive. A final reflection challenge asks the player to distinguish a traditional account, an archaeological finding, a contested interpretation and a documented modern event. The game celebrates the player's curiosity and the responsibility to preserve and question historical knowledge.

**Closing narration (original draft):**

> "You have walked through centuries of change. You have heard the stories, examined the evidence, and discovered how much remains to be understood. History does not end here. The next chapter belongs to you."

The final screen offers the completed archive, replay, the public library, correction submission and new missions when released. The present-day endpoint is an educational achievement, not a single political conclusion. Future discoveries and historical research can extend the game.

## 3. Seasons and mission roadmap

The following are **candidate mission titles and design briefs**, not a verified final chronology or complete list of rulers. Review dates, overlapping reigns, names and claims from primary sources before public release. Each mission has a distinct permanent ID and can be added or revised without editing the game engine.

| Season | Example missions | Central learning theme |
|---|---|---|
| Prologue — Before the Chronicles | Early inhabitants; Fa-Hien Lena; prehistoric tools and environments | Understand archaeology, dating and life before written records |
| I — Origins and Early Settlements | Sinhabahu and Sihapura; Vijaya's voyage; Vijaya and Kuveni; early settlements; Panduvasudeva and Bhaddakaccayana | Distinguish origin traditions, migration accounts and material evidence |
| II — Rise of Anuradhapura | Pandukabhaya; Mutasiva; Devanampiyatissa and Mahinda; Buddhist institutions and early inscriptions | Urban growth, early state formation, religious and cultural change |
| III — The Anuradhapura World | Kavantissa; Dutugemunu and Elara; Saddhatissa; Valagamba; Mahasena; Dhatusena and Sigiriya; society, trade and reservoirs | Statecraft, belief, infrastructure and everyday life; multiple perspectives |
| IV — Polonnaruwa | Chola period and regional connections; Vijayabahu I; Parakramabahu I; Nissanka Malla | Political change, trade, irrigation and inscriptions |
| V — Regional Kingdoms | Dambadeniya; Yapahuwa; Kurunegala; Gampola; Kotte; Jaffna Kingdom; Sitawaka; early Kandyan Kingdom | Overlapping polities, literature, religion, languages and regional identities |
| VI — Colonial Encounters | Portuguese period; Kandyan resistance and diplomacy; Dutch period; maritime trade; British consolidation | Colonial records, economic and social change |
| VII — Independence and Modern Sri Lanka | Constitutional reform; independence; post-independence change; conflict and reconciliation; contemporary society | Documented history, civic life and historical memory |

Avoid artificial filler episodes for every ruler. Some deserve multiple missions; some reigns are best handled as short contextual episodes. The ordering must derive from reviewed chronology. Modern conflict-related missions should be reflective and documentary, never glorify violence or turn human suffering into a score.

## 4. Mission structure and game loop

Each mission follows a repeatable structure with its own distinctive challenge.

1. **Briefing:** Title, date/range, place, historical context, learning objectives and estimated duration.
2. **Opening scene:** 3D cinematic reconstruction, Sinhala narration, English subtitles and text transcript. Every reconstruction is labelled.
3. **Explore:** Relevant map locations, document cards, historical objects and contextual details. Optional exploration enriches the notebook.
4. **Primary objective:** A puzzle or investigation connected to that ruler or historical setting, not a generic multiple-choice quiz.
5. **Evidence challenge:** Compare chronicles, inscriptions, archaeology or contemporary records. Decide what the evidence supports; ambiguous questions allow an uncertainty verdict.
6. **Debrief:** Show reviewed explanation, source links, unresolved questions, a timeline update and connections to other missions.
7. **Reward:** Add collected evidence to the personal archive, unlock the relevant achievement and reveal the next episode. The player may replay or inspect references at any time.

Target the first missions at roughly 5–12 minutes; longer missions may be segmented. Keep reading mode, captions, keyboard access and low-bandwidth alternatives equivalent to the visual experience.

### Example mission designs

| Mission | Objective | Interaction |
|---|---|---|
| The Founding Tradition — Sinhabahu | Understand the narrative and its symbolic interpretations | Explore the genealogy, compare the chronicles, identify which details are traditional rather than established facts |
| The Voyage — Vijaya | Investigate the proposed places on his route | Compare the route accounts and choose approximate map labels; uncertain locations stay uncertain |
| The Unresolved Evidence — Vijaya and Kuveni | Evaluate the evidence for the story | Side-by-side Mahavamsa and Dipavamsa cards; Chandraketugarh case file marked disputed and original publications pending |
| The City — Pandukabhaya | Understand how an early city developed | Interactive settlement-layout puzzle using a reviewed, illustrative reconstruction; avoid falsely claiming exact ancient street plans |
| A New Tradition — Devanampiyatissa | Understand the literary account of Buddhism's arrival and contemporary evidence | Match people, places and sources; distinguish Ashokan inscriptions and later chronicles |
| Water and the Kingdom — Mahasena | Explore why reservoirs matter | Illustrative water-allocation puzzle with historically reviewed context, not a claim that the player reproduces an exact ancient engineering design |
| Water, Trade and Power — Parakramabahu I | Connect infrastructure, urban life and governance | Map and evidence investigation of relevant settlements, inscriptions and water systems |

For the first public mission, prefer Vijaya–Kuveni because the historical material is already the focus of ongoing research. Do not publish an unauthenticated seal as proof of the story, or invent a missing photograph.

## 5. Personal progression and replay

- The campaign home shows a season map, ordered missions, availability and completion. Upcoming ones are explicitly marked "Coming soon", not falsely labelled completed.
- The player begins anonymously and may optionally create an account for cross-device sync.
- Missions unlock chronologically after completing the preceding mission, with an independent free-explore mode so students and researchers can access relevant content directly.
- Rewards: Source Detective, Timeline Navigator, Critical Reader, Heritage Explorer and Season Completion. Rewards recognise exploration and understanding, not conquering an enemy, choosing a belief or discovering a supposed ethnic origin.
- A mission score may record evidence collection and learning progress; an incorrect answer triggers explanatory feedback and an unlimited retry. No time pressure, streak penalty, pay-to-progress or public competitive leaderboard at launch.
- Archive entries retain source type, edition/locator, date, claim status, mission revision and review notes where public. Bookmarks, personal notes, timeline milestones and collection filters give the user a reason to revisit.
- Original knowledge remains searchable by everyone, even if they have not unlocked the associated mission.

## 6. Make it a sustainable long-term project

The game should grow like a serialised educational adventure. Do not wait until every period is finished before releasing the first experience.

**Phase A: Prototype.** Build the common game engine, prologue and a polished Vijaya–Kuveni investigation using reviewed sources and draft-labelled content. Validate desktop browser first and mobile reading fallback; mobile 3D is a separate gate.

**Phase B: First public season.** Release roughly 2–3 completed missions plus the library and evidence explorer. Add content review, moderation, correction submissions, multilingual UI and reviewed translations. Publish only with owner approval.

**Phase C: Seasonal releases.** Add new ruler-centred and thematic missions when historical research, artwork, translations, accessibility and testing are ready. Promote each release with a historical question or shareable source card. Don't commit to a weekly release if editorial review cannot keep up.

**Phase D: Museum and educational expansion.** Digital artefact exhibits, licensed image zoom, teacher guides, moderated discussions, source comparisons, expanded audio narration and multilingual content. Future map layers or richer animation should improve learning, not increase download sizes needlessly.

The reusable architecture is key. Claude should not hard-code a separate page or bespoke game engine for every ruler. Store each mission in the existing versioned chapter model or adapt it to include the campaign fields below. The admin dashboard should let the owner create, revise, review, preview, reorder, archive and publish missions without changing application code.

### Suggested mission record (illustrative)

```json
{
  "id": "mission-vijaya-kuveni",
  "seasonId": "origins",
  "title": "The Unresolved Evidence",
  "historicalSubjects": ["vijaya", "kuveni"],
  "order": 3,
  "status": "draft",
  "durationMinutes": 8,
  "dateLabel": "Traditional chronology; exact historical dates uncertain",
  "prerequisites": ["mission-vijaya-voyage"],
  "objectiveIds": ["compare-chronicles", "evaluate-seal-claim"],
  "chapterRevisionId": "draft-revision-1",
  "evidenceIds": ["H1", "H2", "H8", "H9", "H10"],
  "rewardId": "critical-reader",
  "nextMissionId": "mission-early-settlements"
}
```

This is a draft fixture, not a complete database record. Validate references and prerequisites, avoid cyclic dependencies, preserve progress keyed by stable mission IDs, bind evidence to published revisions and always provide a fallback for an unreleased next mission. Use project-level schema conventions and RLS. No unreviewed mission appears as public history.

## 7. Sources, ethics and content standards

- Retain the companion evidence protocol. Every mission needs specific primary or scholarly references with locators, historical assessment, original edition and verified rights.
- Distinguish sources written at the time from later literary traditions and modern scholarly interpretation. Evidence can support a tradition's existence without proving the narrated event.
- Present contested origins and religious traditions respectfully, with precise labels. No modern ethnic conclusions from ancient legends, human-shaped sculptures or genetic similarities alone.
- Use original fictional framing only to enhance the experience. Label invented dialogue, scenes and reconstructions; never pass fictional characters or dialogue off as documented history.
- Refer to [Mission US](https://www.mission-us.org/about/) for narrative mission structure and [The Museum of the World](https://artsandculture.google.com/experiment/the-museum-of-the-world/zgGAGPpSNAynjg) for timeline-linked museum objects. Use as interaction inspiration, not as a source of game assets. See the existing reference register for historical citations and technical docs, including the [Fa-Hien Lena research](https://www.nature.com/articles/s41467-019-08623-1).

## 8. Instructions for Claude Code

Read this addendum alongside the existing master development guide and reference register. Inspect the current implementation before editing. Preserve existing library, sources, corrections and admin functions.

Make the campaign with seasons and reusable missions the main Journey experience. First build a short playable prologue and a complete Vijaya–Kuveni evidence mission. Keep the user interface and content model extensible for new rulers without adding a new engine for each mission. Implement the mission-selection screen, progression, evidence notebook, debrief and next-mission navigation. Test accessibility, responsive layouts, progress persistence, publication status and historical citation checks. Record what is implemented versus planned. Do not invent historical facts, images of real artefacts or source quotations.

Build a locally testable first milestone before expanding the campaign, and do not publish or deploy without explicit owner approval.

**Product vision:** A living historical adventure that becomes richer with every accurately researched update.

## 9. 3D gameplay implementation
Third-person fictional historical explorer, not a claim of a real time traveller. WASD and mouse, remappable controls, controller later; walk/run, interact, inspect, notebook, map, pause. Use collision capsule, camera obstruction handling, navmesh NPCs, interaction prompts and objective markers that can be disabled. No combat requirement. Mission state: briefing → loading → exploring → objective → evidence challenge → debrief → completed; pause/retry/exit from active states. Save stable checkpoint IDs and collected evidence, not transient scene object references. Use additive scenes or equivalent region bundles. Each mission defines era, region, spawn, NPCs, objectives, trigger conditions, dialogue cues, evidence, checkpoints, debrief, accessibility alternative and revision. Validate references and prerequisite cycles. Opening and ending narration above are English draft meanings; produce reviewed Sinhala scripts and timed English captions before recording. First prototype: archive tutorial, small Fa-Hien Lena scene, then Vijaya–Kuveni investigation in a clearly labelled illustrative region. Do not claim an exact landing site. Expand only after pilot acceptance.
