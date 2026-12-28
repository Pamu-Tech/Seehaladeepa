@AGENTS.md

# Working on Seehaladeepa

Read `PROGRESS.md` first, then the document in `docs/` for what you are changing. `docs/CONTENT_POLICY.md` is binding.

## Never
- Invent or guess a citation, page number, date, quotation, artefact or reviewer.
- Draw or generate an imitation of a real seal, inscription or manuscript.
- Mark a claim `reviewed` yourself. That needs a named person.
- Deploy, publish, buy, or connect a paid service without the owner's approval.
- Commit secrets or private correspondence.

## Rules
- Every `fact` block cites claims. A `guide` block only directs the visitor and says nothing about the past.
- Choices in a story never change what the sources say.
- Sinhala and Tamil interface text are unreviewed drafts. Keep all three message files in step; a test checks this.
- `domain/` imports nothing from React or Next.js. Zod stays out of browser code: import `domain/*/schema` as types only in components.
- Speed matters to the owner. The limits in `tests/e2e/speed.spec.ts` are the budget.
- Bump a chapter's `version` when its scenes change, so saved progress is not reused wrongly.

## Commands
`npm run dev`, `npm test`, `npm run build`, then `npm run test:e2e`. `npm run check` runs everything.
