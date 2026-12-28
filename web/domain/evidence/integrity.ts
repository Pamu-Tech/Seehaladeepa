import type { EvidenceBundle } from "./schema";

function duplicates(ids: string[]): string[] {
  return [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
}

/** Broken references. Any result means the content must not load. */
export function evidenceErrors({ sources, passages, claims }: EvidenceBundle): string[] {
  const errors: string[] = [];
  const sourceIds = new Set(sources.map((s) => s.id));
  const passageIds = new Set(passages.map((p) => p.id));
  for (const d of duplicates(sources.map((s) => s.id))) errors.push(`Duplicate source "${d}"`);
  for (const d of duplicates(passages.map((p) => p.id))) errors.push(`Duplicate passage "${d}"`);
  for (const d of duplicates(claims.map((c) => c.id))) errors.push(`Duplicate claim "${d}"`);
  for (const p of passages)
    if (!sourceIds.has(p.sourceId)) errors.push(`Passage "${p.id}" cites unknown source "${p.sourceId}"`);
  for (const c of claims) {
    for (const e of c.evidence)
      if (!passageIds.has(e.passageId)) errors.push(`Claim "${c.id}" cites unknown passage "${e.passageId}"`);
    for (const d of duplicates(c.evidence.map((e) => e.passageId)))
      errors.push(`Claim "${c.id}" cites passage "${d}" twice`);
  }
  return errors;
}

/**
 * Reasons the given claims cannot be published yet. The demo renders drafts
 * behind a banner; this is the gate the M2 publish action must call.
 */
export function publicationBlockers(claimIds: string[], bundle: EvidenceBundle): string[] {
  const blockers: string[] = [];
  const claims = new Map(bundle.claims.map((c) => [c.id, c]));
  const passages = new Map(bundle.passages.map((p) => [p.id, p]));
  const sources = new Map(bundle.sources.map((s) => [s.id, s]));
  for (const id of new Set(claimIds)) {
    const claim = claims.get(id);
    if (!claim) {
      blockers.push(`Claim "${id}" does not exist`);
      continue;
    }
    if (claim.review.status !== "reviewed") blockers.push(`Claim "${id}" has not been reviewed by a named person`);
    for (const e of claim.evidence) {
      const passage = passages.get(e.passageId);
      const source = passage && sources.get(passage.sourceId);
      if (!passage || !source) blockers.push(`Claim "${id}" cites a missing passage "${e.passageId}"`);
      else if (e.relation === "supports" && (source.verification === "not-read" || passage.checkedOn === null))
        blockers.push(`Claim "${id}" rests on "${source.title}", which has not been read`);
    }
  }
  return blockers;
}

/** Only the records the given claims need, so a page never downloads the whole catalogue. */
export function bundleFor(claimIds: string[], bundle: EvidenceBundle): EvidenceBundle {
  const wanted = new Set(claimIds);
  const claims = bundle.claims.filter((c) => wanted.has(c.id));
  const passageIds = new Set(claims.flatMap((c) => c.evidence.map((e) => e.passageId)));
  const passages = bundle.passages.filter((p) => passageIds.has(p.id));
  const sourceIds = new Set(passages.map((p) => p.sourceId));
  return { claims, passages, sources: bundle.sources.filter((s) => sourceIds.has(s.id)) };
}
