# Seehaladeepa

An interactive history of Sri Lanka in which every statement leads to its evidence. This repository holds a **private demo** with two missions: a short prologue, "The forgotten island", and the first full chapter, "Vijaya, Kuveni and the evidence". No historian has reviewed the content yet.

## Run it

You need [Node.js 22 or newer](https://nodejs.org) and Git. The steps are the same in Windows PowerShell and in a Linux or macOS terminal.

```
npm ci
npm run dev
```

Open <http://localhost:3000>. For the fast version that visitors would get, run `npm run build` and then `npm start`.

If PowerShell says that running scripts is disabled, use `npm.cmd` instead of `npm`.

### Demo now, database later

- **Demo (this version).** All content is in `content/fixtures/`. There is no database, account, key or outside service, and it works without internet after `npm ci`. Progress and notes stay in the visitor's browser.
- **Local database (not built yet).** Milestone M2 adds Supabase with its own setup steps. Nothing here needs it.

## Check it

| Command | What it checks |
|---|---|
| `npm run lint` | Code style |
| `npm run typecheck` | Types |
| `npm test` | Dates, evidence rules, story graph, game engine, translations |
| `npm run game` | Builds the 3D game and copies it into the site, at `/play/`. Run it before the build |
| `npm run build` | The production site. It fails if any citation or story link is broken |
| `npm run test:e2e` | Real browser tests: play-through, keyboard, accessibility, page weight, speed. Build first |
| `npm run check` | All of the above |

The browser tests need Chromium once: `npx playwright install chromium`.

## Host it under a path

The plan is an address such as `www.pamutech.org/games/seehaladeepa`. Set `BASE_PATH` before building:

```
# Linux or macOS
BASE_PATH=/games/seehaladeepa npm run build
# Windows PowerShell
$env:BASE_PATH="/seehaladeepa"; npm run build
```

`.env.example` lists every setting. **Do not deploy without the owner's approval.** See [the release checklist](docs/RELEASE_CHECKLIST.md).

## Find your way

| Folder | Holds |
|---|---|
| `content/fixtures/` | Sources, passages, claims, chapters, article, campaign |
| `content/messages/` | Interface text in English, Sinhala and Tamil |
| `domain/` | Rules without any screen code: dates, evidence, story engine, campaign, search |
| `components/`, `app/` | Screens |
| `docs/` | Product, plan, architecture, content policy, decisions |
| `PROGRESS.md` | What is done, how it was checked, what is next |

Fonts are Noto Sans and Noto Serif under the SIL Open Font Licence (`app/fonts/OFL.txt`). The coastline is Natural Earth, public domain. The illustrations are original.
