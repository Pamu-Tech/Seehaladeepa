# Content policy

1. **Every statement about the past cites a claim,** and every claim names its passages, its assessment and its limits.
2. **Say what kind of evidence it is.** Well supported, told in a text, contested, uncertain, hypothesis or interpretation. A story in a chronicle is evidence of the story, not proof of the event.
3. **Never invent.** No made-up citations, verse or page numbers, quotations, objects or reviewers. If a source was not read, its record says so.
4. **Keep two dates apart:** when something happened, or is said to have happened, and when it was written down.
5. **Show disagreement fairly.** Give both readings and say what would settle it.
6. **Illustrations are not evidence.** They are labelled, and nobody draws a lookalike of a real artefact.
7. **Respect rights.** Paraphrase and link. Do not publish scans, private letters or screenshots without permission.
8. **Respect people.** No claims about the ancestry, worth or rights of any community today.
9. **A named person reviews before anything is public.** Drafts stay behind the demo banner. Sinhala and Tamil need their own reviewers.

## Adding a claim
1. Add the source to `sources.json`. Set `verification` to what was truly done: `read-online`, `read-in-part`, `record-only` or `not-read`.
2. Add the passage with a locator someone else can follow, and `checkedOn` only if you saw it.
3. Add the claim with its assessment and limits.
4. Cite it, then run `npm test` and `npm run build`.
