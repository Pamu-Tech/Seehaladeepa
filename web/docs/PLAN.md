# Plan of the first version

> Replaced on 28 December 2026 by the 3D plan in [docs/PLAN.md](../../docs/PLAN.md). This website is now the light part of that plan. The list below is kept as a record.

Milestones come from the master guide. Each one ends with its tests passing before the next begins.

| | Goal | State |
|---|---|---|
| M0 | Foundation: setup, tests, decisions, documents | Done |
| M1 | Playable slice: prologue, Vijaya–Kuveni chapter, article, evidence drawer, timeline, map | Done as a demo |
| M2 | Database, sign-in for editors, review and publish flow | Next |
| M3 | Corrections with private screenshots, optional progress sync | Planned |
| M4 | Human-reviewed content in each language, usability test | Planned |
| M5 | Public pilot at the approved address | Needs the owner's approval |
| M6 | More missions, one era at a time | Planned |

## M2 in steps
1. Database tables for sources, passages, claims, articles, chapters and their revisions, with access rules and tests that try to break them.
2. An importer that loads today's `content/fixtures/` with stable ids and keeps their "draft" status.
3. Editor screens for sources, claims and chapters, using the same checks as the build.
4. Review and publish. `publicationBlockers` already refuses anything unreviewed or resting on an unread source.
5. The public site reads published revisions only. `content/index.ts` is the one module to replace.

## Research still open
These need a person or a library. Until then the chapter labels them.

| Register id | Needed |
|---|---|
| H8 | The 1990 museum bulletin: plate, object number, find place and date of the seal |
| H9 | The page in the 2006 book that reads the seal as Vijaya and Kuveni |
| H10 | The 2004 thesis note with the other reading. The file would not open on 28 December 2026 |
| H1 | Mahāvaṃsa verse numbers from the printed Geiger edition |
| C (Strathern) | The full article. Only the abstract was read |
| All | A named historian to review the English text, and named reviewers for Sinhala and Tamil |
