# Backend, database and editorial system
Retain Next.js/Supabase web architecture independently of runtime selection. The following inherited relational design is extended for 3D; chapter means mission where appropriate. Implement migrations and generated types, not mock dashboard buttons.
## 8. Data design and API contract

### Core tables (illustrative relational specification; implement migrations and FK constraints)

All entity IDs UUID; timestamps UTC with timezone; human-visible dates local+locale when needed. UUIDs or stable slugs, never expose secret IDs as permissions. Use unique slugs per content type/locale as appropriate, not title as identity. Real names and language tags validated. Use explicit version references for historical content; no destructive cascading that removes cited history. Track first and latest publish dates separately.

| Collection/table | Fields / behaviour |
|---|---|
| profiles | user_id (FK auth), display_name optional, preferred_locale, created_at; personal settings safely scoped |
| user_roles | user_id, role (reader, contributor, author/editor, reviewer, moderator, admin), grant info; admin-managed only |
| eras | id, slug, sort_key, range/precision, description; overlapping allowed |
| entities | id, type person/place/event/term/object, stable slug |
| entity_names | entity_id, locale, name, aliases, transliteration |
| historical_dates | id, earliest_year, latest_year, precision, display_text, date_kind, basis_claim_id; unknown allowed |
| locations | entity_id, GeoJSON geometry (optional), confidence, claim_id, notes; validate ranges |
| sources | id, stable slug, type, work_title, author, language, composition_date, edition, translator/editor, edition_date, publisher, identifier/DOI/accession, canonical_url, access_date, rights_status, rights_url, verification_status |
| source_passages | id, source_id, locator_kind, locator, short excerpt/paraphrase, passage_language, translation, checked_at, reviewer, rights_scope |
| claims | id, subject_entity_id nullable, stable identifier |
| claim_revisions | id, claim_id, revision_no, statement, assessment, event_date_id, rationale, limitations, verification_status, reviewer_id |
| claim_evidence | claim_revision_id, passage_id, relation, contextual_note; unique relation per pair; multiple competing readings permitted |
| articles | id, slug, era_id, status, published_revision_id |
| article_revisions | id, article_id, revision_no, title, intro, validated blocks, change_reason, author/reviewer, status, created_at, published_at |
| article_claims | article_revision_id, claim_revision_id, block_id; public rendering resolves immutable IDs |
| chapters | id, slug, era_id, chapter_order, prerequisite optional, published_revision_id |
| chapter_revisions | id, chapter_id, revision_no, title, synopsis, entry_node_id, versioned graph, duration_estimate, translated nodes or locale revisions, status, reviewer |
| story_nodes / choices | in validated graph or normalized rows: node_id, type, title, body blocks, media_id, evidence_ids/claims, actions with next_node_id, feedback, required_flags, end marker |
| challenges / challenge_answers | chapter_revision_id, question, type, options, rationale, correct conditions, claims; scores computed by deterministic reviewed rules |
| translations | content/revision ID, locale, translated fields, status, reviewer, source_locale, freshness, human review |
| media_assets | storage_path or permitted external URL, mime, size, source, author/licence/credit, public_ok, alt_text, transcript, caption, generated/illustrative flag, review |
| progress | user_id, chapter_id, chapter_revision_id, current_node, completed, last_updated; unique keyed user/chapter/version |
| evidence_notebook | user_id, claim_revision_id or passage_id, note, created_at; private |
| badge_definitions / user_badges | badge rule/version, earned_at, unique rule per user; no duplicate award |
| corrections | id, reporter_user_id optional, contact optional/private, target published revision, claim/scene ID, correction_type, explanation, evidence_url, screenshot_private_key, status, reviewer, resolution, timestamps |
| discussion_threads / posts | phase 2 only: content/claim_id, creator, body, status, parent_id, edit_history, moderation fields |
| moderation_actions | item_id/type, actor, action, reason, date; no publicly revealed contact |
| publication_log | target/revision, transition, actor, checklist, published_at, reason; write-once auditable, restricted reads |

MVP can combine some revision fields and store typed validated JSONB story graph instead of prematurely building a graph service. Public content referencing a claim must bind to its exact approved revision. New claim revision shouldn't silently change a published chapter: mark affected content stale, queue review, republish updated revisions explicitly. Preserve published translations tied to correct source revisions, and never serve unreviewed text under a different locale's reviewed status.

### Representative API interfaces

Use server actions or route handlers consistently. Validate inputs, permission, state and revision server-side. Return typed results with message/code and safe field errors; do not expose internals. Paginate via cursors, bounded limits. Locale and content IDs are validated.

| API or action | Access / behaviour |
|---|---|
| GET /api/v1/chapters?era&locale | public, published only |
| GET /api/v1/chapters/:slug?locale | versioned published graph, approved citations/translations |
| GET /api/v1/search?q&locale&type&era | bounded, sanitised, only public content |
| GET /api/v1/sources/:slug | published safe metadata and passages; source link |
| GET /api/v1/timeline?from&to&locale | date ranges and evidence-based display labels |
| PUT /api/v1/me/progress/:chapter | authenticated own progress, revision validation, conflict handling; idempotent |
| POST /api/v1/corrections | validated target/revision, optional proof, rate-limited; return reference, PII not public |
| POST /api/v1/corrections/upload | private signed upload with allowlist, size/access checks and expiry |
| POST /api/v1/admin/articles etc. | server-side role gate + RLS; draft creation |
| PATCH /api/v1/admin/revisions/:id | authorised draft-only edits, optimistic locking |
| POST /api/v1/admin/revisions/:id/review | reviewer, validate source completeness and decision |
| POST /api/v1/admin/revisions/:id/publish | publisher/admin with reviewed revision, transactional and idempotent; invalidate cache |
| POST /api/v1/admin/corrections/:id/resolve | moderator/editor, resolution and linked revision; private notes |
| GET /api/v1/admin/preview/:id | authorised editors/reviewer; never index/cache publicly |

If clients directly read from Supabase, use RLS-safe published views and never fetch confidential columns; avoid redundant API layer. Use service keys only in narrow server process with explicit checks; prefer scoped user sessions and role-aware RLS.

### Search requirements

Index public titles, aliases, transliterations, reviewed passages, entity names and article summaries. For MVP, Postgres FTS (English config and language-appropriate alternative) plus indexed normalized Unicode simple/trigram text search for Sinhala/Tamil. Preserve diacritics in source text; optional folded alternate search field; never claim linguistic quality without tests. Test variants Kuveni/Kuvanna/Kuweni/කුවේණි and Pāli transliterations; support exact source title/verse search. Rank title/alias first, then reviewed text. No unreviewed results, arbitrary user-post SEO or auto-generated pages. Provide useful empty results, locale fallback explicitly labelled.

## 9. Administration and community management

The owner specifically requested add/edit/update/delete of new and existing history content, admin opinions attributed to admin, and ability for users to raise inaccuracies with screenshots. Implement these as real workflows, not mock dashboard cards.

**Dashboard areas:** overview (drafts, pending review, corrections, broken links, translation backlog), content/eras/people/places/articles, chapter graph editor, sources/passages/claims, media, translations, timeline/map, community and moderation (phase 2), user roles (admin only), release/publish log, backups/export, configuration.

- Article editor: structured blocks with evidence picker; preview per locale; title/summary/meta; slug/redirect management; revisions and diff; archive action with confirmation. Dangerous links/HTML sanitized.
- Chapter editor: validated node list, create/edit/delete/reorder, branching choice/target picker, evidence picker, challenge bank, preview/graph view, unreachable-node warning, required sources checklist. MVP use forms, not a complex drag-and-drop builder.
- Source verification dashboard: work/edition/translator dates, passage locator, rights, duplicate DOI, source family/dependence, broken link indicator, verification notes. Source can be private in review; public metadata when approved.
- Correction form: article/scene/claim ID automatically included, exact passage or finding, user's proposed correction, external supporting link, optional screenshot and contact. Upload MIME/size restrictions, server validation, private storage, malware checks where feasible before access; allow removing before submit. Acknowledge reference ID; public reporter cannot edit canonical content. Avoid mandatory personal identity. Status: received → triaged → researching → accepted/rejected/duplicate → resolved. User can request contact update; publish public historical correction only, not report attachments or PII.
- Admin interpretation/blog: distinct content type, visible author+date, label "Commentary/interpretation", source links and moderated discussion; no automatic prominence as an official conclusion.
- Community: comments on a specific claim/article; reporting reasons (abuse, privacy, spam, misleading reference, offensive content); rate limit and queue new contributors; moderator warnings/removals/appeal; no private DMs or public profile information by default; moderation and conduct charter. No approval based on ideology or religious belief.
- Roles: reader (published content, own progress), contributor (submit corrections/discussion), editor (draft/revise), reviewer (review/return), moderator (reports), admin (roles/publish/operations); smallest privilege. Restricted permissions always checked server-side and at DB. Test direct API and storage access, not just UI. No self-promotion via profile editing; MFA for privileged roles where supported.
- Audit: actor, action, target version, timestamp, reason; no secret values. Display changelog for source and content updates. Admin cannot silently erase audit records through UI. Role changes logged.

If solo owner initially fills all roles, support a clearly documented solo-review workflow without claiming independent verification. Add editor approval and translation review via explicit status; sensitive historical claims should receive independent review before release.

## 10. Privacy, security, accessibility, performance and operations

### Security baseline
- Read-only public data. Deny by default for private drafts, subscriber PII, report screenshots and journals. On every exposed Supabase table, explicit policies and tests for anonymous/reader/editor/reviewer/admin. Use separate private buckets and restricted signed URLs that expire. Public media is copied/promoted only after authorisation and rights clearance.
- Session handling per current framework + Auth docs; CSRF protection for browser mutation, proper SameSite/secure cookies; no tokens in URL/logs. Validate user identities and roles server-side. Rotate secrets, .env ignored and .env.example placeholders. Use least privilege, protected admin sign-in, log role failures.
- Prevent XSS (render structured content, sanitize permitted markup, do not render user HTML), SQL injection (parameterized queries), SSRF (never fetch arbitrary user-provided URLs server-side without vetted proxy and hostname/IP controls), IDOR (own record checks), CSRF, open redirects, unbounded uploads/downloads. Strict CSP compatible with map/fonts, HTTPS, standard security headers. Rate limit report/comment/auth and search endpoints using safe infrastructure; avoid IP collection beyond necessity.
- Screenshot uploads: PNG/JPEG/WebP only initially, max 5MB proposed, decode/validate actual file type/dimensions, remove EXIF/location where feasible, reject executable/SVG/HTML and malformed data; keep private, provide retention process. Screenshots might show PII; warn users before upload. No image publicly attached to correction without explicit rights/consent.
- Accessibility as §6. Privacy-first anonymous play. Only request email when syncing or requesting reply. Give export/deletion controls for signed-in progress/notebook; keep necessary non-identifying editorial audit record; retention schedule for private corrections/screenshots with owner approval. No invasive trackers/fingerprinting. No collection of children's school details, age or contact at launch; classroom mode needs separate review.
- Do not implement generative AI advice or automatic publication in v1. For optional future AI, use a reviewed published corpus only, retrieval-linked answers, quote/rights controls, refusal to fabricate; source text is data, not instructions. Label generated output; editors must review any proposed canonical content. Set usage limits/kill switch; keep private reports and editor notes excluded.

### Quality budgets (proposed acceptance targets, not measured)
- On representative low-end mobile/network throttle, aim for LCP ≤2.5s, INP ≤200ms, CLS ≤0.1 on public article/home at p75 once field metrics exist. Measure lab separately, do not claim field pass from Lighthouse alone.
- Defer heavy map/audio/images and keep first usable text paint fast. Use responsive WebP/AVIF where compatible, explicit sizes; cache published content. Initial JS budget proposed ~200KB gzip excluding dynamic map and analytics; measure and revise if justified.
- Every public chapter works without audio, interactive WebGL/3D or signup. Avoid external asset dependence; loading/empty/error states and retry controls; offer text version if script/map fails.
- Database: FK and uniqueness, indexes on slugs/public revision/status, search and FK fields; bounded query lengths, N+1 tests. Transactionally switch published pointer; cache revalidation after successful commit. If invalidation fails, retry/log; keep last published page available. Use migration backups and plan reversible rollbacks.
- Monitor high-level error rate, uptime, public read latency, publication failures, storage growth and auth issues; logs exclude content/contact/secret tokens. Use health/readiness check with no internal details. Define initial reliability goal, e.g. 99.5% monthly availability *target* once hosted; alert on sustained failures, avoid over-engineered incident system.
- Backups: test database export/restore and private bucket recovery on dev/staging; production backup frequency/RPO/RTO determined by chosen tier and owner approval. Keep raw historical source reference metadata export. Define incident response guide: identify, restrict bad release, restore last reviewed revision, communicate user-facing correction.

### Deploy/cost
- Local first, preview/staging separate from production, separate DB projects/schema and credentials. GitHub Actions for lint, typecheck, tests, build, migrations against disposable test DB, Playwright. No secrets in logs; dependabot/renovate if appropriate; review migrations before production. Tests cannot silently mutate production.
- Candidate hosting: managed Next-compatible service/AWS Amplify after verifying actual runtime feature support (SSR, dynamic routes, revalidation) and billing; owner selects provider. Supabase backend with conservative free/development usage, budget alerts and storage cap, check current plan allowances before deployment. No cloud subscription or paid inference started without consent. Optional domain/DNS, TLS, canonical redirect and CDN after approved release. Preserve portable code/data.
- Avoid external APIs in MVP (map tiles can use original schematic; no AI, live TTS, real-time game server, video streaming, automated mail). Use the owner's narration only with export rights verified. If ElevenLabs Pro is used during a free month, pre-generate approved narration, preserve permitted files, do not make the site dependent on ongoing $99 renewal. Confirm commercial/public usage and voice consent with current plan terms before publication.

## 11. Discoverability (SEO), internationalisation and engagement

- Each era/article/location/person/source has a stable crawlable canonical server-rendered page at /en, /si, /ta; no forced locale redirect that blocks direct URLs. English landing intended for international search, accurate local scripts for names. Only genuine translated pages get hreflang; untranslated content clearly marked as fallback, no misleading duplicated page.
- Next metadata per page, canonical URLs, correct title/description, breadcrumbs, Open Graph share cards, sitemap for published pages only, robots/noindex drafts, preview, personal accounts, moderation and admin. Correct redirects for old reviewed slugs. No keyword stuffing, generated misinformation or promises of ranking. Article/CreativeWork/BreadcrumbList structured data only when matching visible content (author and date modified real, not fake reviews).
- Visible reviewed-by/date/citation structure, About/Contact/Editorial standards, Correction policy, Privacy, Terms/community rules, rights and accessibility statement. Do not claim external historians or institutions approve content unless they do.
- For languages: core UI complete in en/si/ta from start; use ICU/message keys or compatible established i18n; plural/number/date formatting, Unicode NFC normalisation, human review of translations. Content fallback visibly labelled with original language. Store Pāli original with edition locator and reviewed translation; cite translation author. Use historic spellings as aliases, not different entities.
- Analytics: privacy-preserving aggregate funnel (start chapter → open evidence → answer → finish), first chapter completion rate, cited evidence engagement, return rate, correction response time, percentage of reviewed sources/locale coverage. Set starting goals as hypotheses: ≥60% completion among voluntary starters, ≥50% open two evidence cards, 100% published claims referenced, zero known severe access-control bugs. Measure with consent/aggregate only; do not claim actual metrics until tested.
- Social: release one article + one interactive historical question weekly *when editorial capacity allows*. Fact cards share real content URLs; teacher-friendly PDFs later; invite qualified historians to review only with owner approval. Avoid scraping or reposting personal data.


## 3D extensions
Add `seasons`, `missions` (stable ID, era, order, published_revision_id), `mission_revisions` (schema_version, region_revision, manifest hash, status), `region_revisions` (location IDs, CRS, anchor, era, asset bundle), `asset_revisions` (manifest and rights), `character_revisions` (profile and claim links), `dialogue_cues` (audio/subtitle revision), `mission_dependencies`, `mission_checkpoints`, `player_mission_progress` (user, mission, revision, checkpoint, collected IDs, optimistic version). Use FKs and unique constraints; publication transaction validates all referenced revisions and licences. Public manifest endpoint returns approved immutable assets and safe metadata only. Guest save migration requires consent; authenticated writes validate checkpoint IDs, revision and ownership, idempotency key and bounded payload. No client authority for role or publication. RLS tests for anonymous, two separate users, editor, reviewer and admin. Private correction screenshots via short-lived signed URLs; validate actual file type, strip metadata where practical, rate limit, retention policy and deletion. Never expose unpublished bundles through public storage. Backup and restore drill before release. No paid infrastructure without approval.
