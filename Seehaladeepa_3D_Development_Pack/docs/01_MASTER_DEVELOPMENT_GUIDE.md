# Seehaladeepa | සීහළදීප — 3D master specification
Version 2.0 · 28 December 2026 · Pamu Tech Games · Proposed, not implemented

## Authority and scope
This pack supersedes the earlier 2D architecture. Build a browser-first cinematic third-person 3D historical adventure in a separate private repository, targeting `https://www.pamutech.org/games/seehaladeepa`. Sinhala original voices, English subtitles on by default. Real geographical foundations, period-specific landmarks and individually researched characters are mandatory. Historical investigation, not changing history, drives progression. The full campaign is a multi-year goal, not a single generated release. Keep the public library, corrections, editorial workflow and admin commentary. No public deployment without owner approval.

## Architecture decision (proposed)
Use Blender for source assets, QGIS for GIS, Unity 6 supported LTS + URP + C# for the initial game-engine spike, Three.js + TypeScript for a competing browser-native spike and optional museum viewers, Next.js for the public shell and admin, Supabase PostgreSQL/Auth/Storage for reviewed content and progress. Choose ONE primary runtime after measured comparison; do not implement the whole campaign twice. Unity is the provisional preference, not an owner-confirmed choice. Pin exact editor, package and Node versions after checking official docs. No mandatory paid tooling.

```mermaid
flowchart TD
 R[Historical sources and GIS] --> B[Blender source assets]
 B --> A[Versioned approved asset bundles]
 A --> G[Selected 3D runtime]
 A --> V[Optional Three.js exhibits]
 E[Editorial dashboard] --> D[(Supabase)]
 D --> P[Published mission manifest API]
 P --> G
 P --> W[Next.js library and game shell]
 G --> S[Progress API]
 S --> D
 W --> V
```

## Repository and deployment
```
Seehaladeepa/
  CLAUDE.md
  PROGRESS.md
  docs/
  game/                 # Unity Assets, Packages, ProjectSettings if selected
  web/                  # Next.js shell, admin, optional Three.js viewer
  spikes/               # isolated runtime comparison, archive loser
  contracts/            # JSON Schema, fixtures, generated C#/TS types
  content/              # reviewed mission and localisation manifests
  assets-source/        # Blender/GIS source files or external asset pointers
  tools/                # validation, export and build scripts
  supabase/migrations/
  tests/
  .github/workflows/
```
Git LFS for approved large binary source assets, budget storage first; ignore Unity Library/Temp/Logs/Builds, node_modules, .env, generated caches. Keep secrets out of builds. Deploy web and game independently from Pamu Tech website; configure reverse proxy or path routing only after inspecting existing host. Test base path, relative assets, auth callback, CSP, CORS, MIME and compression headers, cache invalidation, and deep links. DNS alone cannot route a URL path. If unsupported, seek owner approval for subdomain. Keep hashed asset bundles immutable; rollback manifest pointer and web deployment together. Public reading pages server-rendered; game loads only on user action. Use CDN/object storage only after cost and rights review.

## Experience and runtime boundaries
Shell owns account, settings, library, map, accessibility fallback, SEO and corrections. Runtime owns movement, camera, interactions, scene streaming, NPC navigation, cutscenes and mission state. Use a versioned JSON contract and narrow validated bridge (ready, startMission, checkpoint, completed, error, settingsChanged, exit); no service role keys or privileged tokens in game assets. Shell authenticates and calls API; verify origin and message schema if iframe. Guest progress local, optional authenticated sync with explicit merge. Offline reading fallback, not a promise of offline full 3D. Browser back/escape exits pointer lock and offers pause. No forced sign-up. No competitive leaderboard at launch.

## Product and editorial principles
### Audience

| Audience | Need | Core experience |
|---|---|---|
| Sri Lankan school and university students | Enjoy learning dates, context, cause and consequence | 5–12 minute episodes, glossary, recall cards |
| Curious local/diaspora readers | Understand heritage beyond simplified stories | Timeline, Sinhala/Tamil/English articles, voices and maps |
| International visitors | Get accurate, accessible Sri Lankan history | English-first discoverability, local names and multilingual labels |
| Teachers | Discuss primary evidence without requiring an account | Printable chapter guide and pre/post questions |
| Researchers and history enthusiasts | Trace evidence and conflicting interpretations | Source cards, exact references, revision history, search |
| Contributors and editors | Correct errors responsibly | Evidence-backed submission workflow, moderation and editorial review |

The key design decision is to make **learning the game**, not to award points for conquering territories or taking a political side. The user's progress is finding sources, comparing claims, placing events, and recognising uncertainty.

### Product principles

- Historical events do not change because of player choices. Branches change what the traveller investigates and how it is explained. Optional imaginative scenarios are explicitly labelled and never become factual records.
- Children, elders, ordinary workers, traders, monastics, Indigenous communities and multiple linguistic/religious groups appear in the broad long-term coverage, not only elite dynasties.
- Visitors choose Sinhala, Tamil or English; no account is required for reading or basic play. Locale support starts on day one; no automatic publication of unchecked translations.
- No ads, mandatory registration, artificial streak pressure, paid progression, gambling, or public rankings of ethnic, religious or political positions. Badges recognise critical thinking, not allegiance.
- Public historical pages are transparent about uncertainty, cite original sources where possible, and retain a visible correction history. Never present a later chronicle as a contemporary witness.
- Avoid copying reference-site designs, proprietary assets, text, game characters or branded visual language. Learn from their interaction principles, create original UI and artwork.

## 5. Historical content and editorial governance

### Claim-level evidence model

The unit of trust is the **claim**, not a general book list at the end of an article. Every factual sentence, date, event, map feature, landmark label and historically meaningful description references one or more identified claims. Each claim has linked evidence with "supports / contradicts / contextualises / mentions" and a locator precise enough for another person to check it. Source recording is distinct from interpretation.

Use two independent axes:

- **Source type:** ancient narrative/chronicle; Buddhist canonical text; commentary; inscription; archaeological dataset/excavation report; museum catalogue; contemporary record; oral tradition; peer-reviewed secondary analysis; later history; unverified lead; illustration.
- **Claim assessment:** well-supported; attested in a text (not automatically factual); contested; uncertain; hypothesis; editorial interpretation; illustrative reconstruction. A source can support the existence of a tradition without establishing the historical event. Independence of sources matters: a later commentary deriving from the same text is not an independent witness.

No numerical "truth percentage". Use informative prose. Do not rank texts merely by age. Preserve religious meaning, avoid mocking faith and label supernatural events as traditional narratives when independent evidence is not available. Avoid treating historical group names such as yakkha as automatically equivalent to any modern ethnicity, human tribe or literal being. Genetics cannot prove an individual legendary ancestor. Include Sri Lankan Tamil and other communities in the long-term editorial programme. Do not assume an organisation or scholar supports the project simply because you cite them.

### Evidence review

Each publicly released content revision stores author and reviewer (role), source/edition/translator, work date versus event date, page/verse/object ID, accessible URL, access date, language, short paraphrase or approved quotation, source copyright/permission, interpretation, competing views, limitations, and last checked date. Keep private uploader notes and correspondence private. Use the actual original text and published edition wherever possible.

Review steps:

1. Draft — editor selects sources and creates claims, dates, story nodes and translations.
2. Evidence check — reviewer independently verifies locators and whether the proposed claim follows. Check citation licensing and asset provenance. If no original or accepted edition available, mark as lead, don't publish as conclusion.
3. Cultural/sensitivity review if relevant — consider affected communities, disputed terms and narratives. Verify professional translations and pronunciation.
4. QA preview — story routes, alt text, keyboard interaction, date display and link resolution.
5. Publish — transactional version switch; public only sees reviewed immutable revision. Store review checklist and changelog. If the publisher is also the author in a solo project, openly mark "self-reviewed" and seek another human prior to sensitive public publication. Do not claim peer review.
6. Correction — public reporter suggests change plus supporting source/screenshot. Admin triages and records disposition; edit a new revision, verify, publish and show correction note. Preserve prior revision privately for audit; optional public diff limited to historical content, not reporter PII or private correspondence.
7. Withdraw — archive inaccurate material with explanation and redirect, unless a rights/privacy issue requires taking the item down. Hard delete is exceptional and requires explicit admin confirmation and retention checks.

Source reference register is the companion file. It is an initial, partial bibliography, not blanket authorisation to reproduce content. Do not invent additional quotations to make the game exciting. Quote sparingly with correct attribution and licence/permission; link to originals instead of redistributing unavailable copyrighted books. No bulk scraping of restricted sites. Use original illustrations and authorised/public-domain/appropriately licensed assets with recorded credit, licence, author, source URL and permission scope. For museums use their actual asset-specific restrictions. If permission is pending, never publish the scan. Keep attributed or translated passages in separate records because the modern translation can have different rights from the ancient text.

### Timeline model (important!)

Store signed historical years under a documented **no-year-zero convention**: -543 = 543 BCE, +1 = 1 CE; reject 0 for a historical year, and do not use simple subtraction across the era boundary. Store broad date strings and explicit precision (year, range, century, approximate, unknown, relative BP). For dates before recorded calendar history, use years ago or BP with the stated reference convention; do not automatically convert a radiocarbon age into a calendar year without the original study. Store earliest/latest range for ordering; absent years have null ranges, not invented placeholders. Render 14th century CE = 1301–1400 CE with labels in all supported languages. Distinguish event date, source composition date, edition publication date and archaeological dating range; never collapse them. Map location has geometry, confidence, source and note, with unknown location allowed.


## Data, administration and release
See 07_BACKEND_AND_EDITORIAL.md and 10_ROADMAP_AND_TESTING.md. Original evidence register remains authoritative for historical research. Do not use the older illustrated graph as the primary gameplay runtime; keep it as an accessible equivalent.
