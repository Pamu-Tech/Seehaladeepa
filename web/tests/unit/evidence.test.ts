import { describe, expect, it } from "vitest";
import { evidence } from "@/content";
import { bundleFor, evidenceErrors, publicationBlockers } from "@/domain/evidence/integrity";
import { claimSchema, dateSchema, type EvidenceBundle } from "@/domain/evidence/schema";

const copy = (): EvidenceBundle => structuredClone(evidence);

describe("evidence records", () => {
  it("has no broken references in the real content", () => expect(evidenceErrors(evidence)).toEqual([]));
  it("reports missing and duplicate records", () => {
    const b = copy();
    const removed = b.passages.pop()!;
    b.sources.push(b.sources[0]);
    const errors = evidenceErrors(b).join("\n");
    expect(errors).toContain(`unknown passage "${removed.id}"`);
    expect(errors).toContain(`Duplicate source "${b.sources[0].id}"`);
  });
  it("rejects a claim without evidence, a review without a name, and year zero", () => {
    const claim = evidence.claims[0];
    expect(claimSchema.safeParse(claim).success).toBe(true);
    expect(claimSchema.safeParse({ ...claim, evidence: [] }).success).toBe(false);
    expect(claimSchema.safeParse({ ...claim, review: { status: "reviewed", reviewer: null } }).success).toBe(false);
    expect(dateSchema.safeParse({ kind: "calendar", earliest: 0, latest: 1, precision: "year", approximate: false }).success).toBe(false);
  });
  it("sends a page only the records it needs", () => {
    const claim = evidence.claims[0];
    const b = bundleFor([claim.id], evidence);
    expect(b.claims).toEqual([claim]);
    expect(b.passages.map((p) => p.id).sort()).toEqual(claim.evidence.map((e) => e.passageId).sort());
    expect(evidenceErrors(b)).toEqual([]);
  });
});

describe("publication gate", () => {
  const id = "early-occupation";
  const reviewed = () => {
    const b = copy();
    b.claims.find((c) => c.id === id)!.review = { status: "reviewed", reviewer: "Test reviewer" };
    return b;
  };
  it("blocks every claim in the demo, because none has been reviewed", () => {
    for (const c of evidence.claims) expect(publicationBlockers([c.id], evidence)).not.toEqual([]);
  });
  it("lets a reviewed claim through when its sources were read", () => expect(publicationBlockers([id], reviewed())).toEqual([]));
  it("blocks a claim that rests on a source nobody has read", () => {
    const b = reviewed();
    const support = b.claims.find((c) => c.id === id)!.evidence.find((e) => e.relation === "supports")!;
    const passage = b.passages.find((p) => p.id === support.passageId)!;
    b.sources.find((s) => s.id === passage.sourceId)!.verification = "not-read";
    expect(publicationBlockers([id], b).join()).toContain("has not been read");
  });
  it("blocks unknown claims", () => expect(publicationBlockers(["nope"], evidence)).toEqual(['Claim "nope" does not exist']));
});

describe("evidence policy in the real content", () => {
  const claim = (id: string) => evidence.claims.find((c) => c.id === id)!;
  it("never presents the seal or the arrival as settled fact", () => {
    for (const id of ["seal-marriage-reading", "seal-rival-reading", "seal-original-missing"]) expect(claim(id).assessment, id).not.toBe("well-supported");
    expect(claim("traditional-date").assessment).toBe("attested-in-text");
  });
  it("never marks an unread passage as support for a well-supported claim", () => {
    const passages = new Map(evidence.passages.map((p) => [p.id, p]));
    for (const c of evidence.claims.filter((x) => x.assessment === "well-supported"))
      for (const e of c.evidence.filter((x) => x.relation === "supports")) expect(passages.get(e.passageId)!.checkedOn, `${c.id} → ${e.passageId}`).not.toBeNull();
  });
});
