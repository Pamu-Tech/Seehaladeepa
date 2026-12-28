# Progress of the light website

> For the whole project, see [PROGRESS.md](../PROGRESS.md).

Last updated 28 December 2026.

## State when work began
The project folder held the three planning documents and no code. No GitHub repository was linked.

## M0, foundation: done
Locked dependencies, run commands, tests, decisions, documents, settings example and a GitHub check workflow. The workflow has not run on GitHub yet, because there is no repository.

## M1, playable slice: done as a demo
- Prologue "The forgotten island" (4 scenes) and "Vijaya, Kuveni and the evidence" (12 scenes)
- Campaign page with 8 planned seasons, missions that open in order, and Free explore
- Evidence drawer, side-by-side comparison, source register (13 sources), library article, search, timeline, map
- Progress and notebook on the device, with download and delete
- English, Sinhala and Tamil interface. History content is English only, with a notice

## Checks run on 28 December 2026
Node 22.24, Chromium, Linux.

| Check | Result |
|---|---|
| Clean copy: install, lint, types, unit tests, build for `/seehaladeepa` | Passed |
| Unit tests | 60 passed |
| Browser tests, normal address and `/seehaladeepa` | 54 passed at each |
| Accessibility rules (axe) on every page type, eight later scenes and the drawer | No violations |
| First visit on a phone | About 260 to 340 KB, scripts about 146 KB |
| Slowed-down phone (4 times slower processor, 1.6 Mbit/s) | Main picture in about 0.6 s, layout shift 0.03, slowest tap 104 to 152 ms over four runs |

**Not checked:** a real phone, a screen reader, Windows, Safari, Firefox, and the GitHub workflow.

## Known limits
- No historian has reviewed the content.
- The Sinhala and Tamil interface text is an unreviewed draft.
- The originals behind the disputed seal have not been seen. See "Research still open" in `docs/PLAN.md`.
- The security policy still allows inline scripts (decision D7).

## Next
M2, step 1 in `docs/PLAN.md`: database tables and access rules. It starts after the owner has looked at M1.
