# Decisions

**D1. Next.js, React and TypeScript.** The guide recommends them, one codebase covers pages and game, and M2 can add Supabase. Cost: regular upgrades. Exact versions are locked.

**D2. Our own small story engine.** The game is reading and deciding, not physics. A game engine would add megabytes and hide the text from screen readers and search.

**D3. Static pages only (`cacheComponents` off).** Every page is built once, so it loads quickly and hosting stays cheap. It also makes an unknown address a real 404. Look at this again in M2, when published content can change without a build.

**D4. Content in JSON files until M2.** It lets the demo run with no database. `content/index.ts` is the only reader, so it can be swapped.

**D5. Progress stays on the device.** No account and no personal data on a server. Cost: it does not follow someone to another device until M3.

**D6. Missions open in order, but nothing is locked away.** See the table in `PRODUCT.md`.

**D7. The security policy allows inline scripts.** Next.js puts small inline scripts in static pages. Removing the exception needs per-visit rendering, which gives up D3. The site shows no visitor-written HTML, so the risk is low today. Decide again before M2 adds editor screens.

**D8. A page-weight budget, tested.** On a first phone visit, scripts stay under 200 KB and the whole page under 380 KB. The first tap on a slowed-down phone must answer within 200 ms.

**D9. Sinhala and Tamil show English content with a notice.** The interface is translated as a draft. The history itself waits for real translators.

**D10. Address.** The owner plans to host under `pamutech.org`, read as `www.pamutech.org/games/seehaladeepa`. `BASE_PATH` handles the path. Search engines read `robots.txt` only at the root of an address, so that file must be set at `www.pamutech.org/robots.txt`. Until launch, each page also carries its own "noindex" tag.
