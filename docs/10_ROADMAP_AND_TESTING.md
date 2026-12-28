# Implementation roadmap and acceptance gates
Each milestone ends with runnable build, tests, screenshots or capture, known issues, actual metrics and PROGRESS.md update. No calendar promises before estimating assets and research.

| Milestone | Deliverable | Gate |
|---|---|---|
| M0 | repo audit, docs, pinned toolchain, local setup, reference game review | clean reproducible setup, no secrets, owner review of proposed engine |
| M1 | Unity and Three.js comparable small scene spikes using same Blender asset, terrain, NPC, audio/subtitles | measure download, p95 frame time, memory, startup, interaction, workflow; select one runtime with ADR |
| M2 | reusable runtime, archive tutorial, Fa-Hien Lena prototype | movement/camera/collision, interaction, checkpoint, captions, accessibility fallback |
| M3 | complete Vijaya–Kuveni investigation | evidence comparison, uncertain verdict, debrief, progression, reviewed draft assets |
| M4 | database/auth/admin/library/corrections | real CRUD, review/publish, RLS, private screenshot, search, locale and SEO tests |
| M5 | polished pilot 2–3 missions | historical and rights sign-off, performance and usability, rollback rehearsal |
| M6 | owner-approved public browser release | routing, monitoring, backups, security, consent and release approval |
| M7+ | seasonal expansions through modern history | per-mission research, assets, audio, translations, tests; native builds only after separate approval |

## Runtime selection scorecard
Proposed weights: browser performance/loading 30%, gameplay/cinematic tooling 25%, asset workflow 15%, maintainability 15%, platform portability 10%, cost/licence 5%. Score 1–5 with measured evidence and limitations; no fabricated results. Use same camera path, asset count, texture sizes, audio and hardware. If both fail, reduce scene complexity and repeat. Owner approves decision before full production.

## Test matrix
Unit: mission transitions, prerequisite cycles, deterministic evidence scoring, coordinate conversion, subtitle timing, save migration. Integration: asset manifest hash and references, scene loading, NPC interaction, checkpoint resume, auth and RLS, editorial transitions, corrections, locale fallback. E2E: guest start → mission → evidence → debrief → resume; editor draft → reviewer → publish; correction with screenshot → resolution; deep link under base path. Unity Test Framework if selected, Vitest/Playwright for web and browser smoke tests. Test real exported builds on Chrome/Edge/Firefox/Safari where supported; report unsupported devices, mobile reading fallback. Keyboard, reduced motion, captions, screen-reader shell, no audio-only objectives. Test network throttling, failed bundle, expired session, context loss, storage quota, repeated scene transitions, malicious input and cross-user access. CI runs schema, lint, typecheck, unit, web build and feasible game tests; actual editor builds require licensed/configured runner. No fake pass results.

## Release checklist
All published claims have exact locators and review; all assets have rights and period review; no placeholder public content; subtitles and translations reviewed; no known critical/high security issue; performance targets met or explicitly accepted; backup restore and rollback tested; accessibility fallback complete; costs and hosting approved; owner authorises release. Record actual test commands/results and blockers. No automatic deployment to production.

## Progress template
Date / milestone / branch / completed / files changed / commands and results / measured metrics / historical review status / blockers / decisions / next actions. Keep planned separate from implemented. Start with M0 only; continue independent local tasks while external approvals are pending.
