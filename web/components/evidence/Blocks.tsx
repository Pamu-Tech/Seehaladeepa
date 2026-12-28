"use client";
import type { Block } from "@/domain/story/schema";
import type { Assessment } from "@/domain/evidence/schema";
import { basePath } from "@/lib/site";
import { useI18n } from "../I18n";
import { AssessmentIcon } from "./Assessment";
import { useEvidence } from "./EvidenceProvider";

/** Opens the evidence drawer. Without JavaScript it is a plain link to the source page. */
export function EvidenceLink({ claimIds, about }: { claimIds: string[]; about: string }) {
  const { locale, t } = useI18n();
  const evidence = useEvidence();
  const claims = claimIds.map(evidence.claim);
  const kinds = [...new Set(claims.map((c) => c.assessment))] as Assessment[];
  const source = evidence.passage(claims[0].evidence[0].passageId).sourceId;
  return (
    <a
      className="evidence-link"
      href={`${basePath}/${locale}/evidence/${source}#${claims[0].id}`}
      aria-haspopup="dialog"
      onClick={(e) => {
        if (e.metaKey || e.ctrlKey || e.shiftKey) return;
        e.preventDefault();
        evidence.open(claimIds);
      }}
    >
      {kinds.map((k) => (
        <span key={k} className="kind"><AssessmentIcon value={k} />{t.assessment[k]}</span>
      ))}
      <span className="evidence-cta">{t.evidence.check}<span className="visually-hidden">: <span lang="en">{about}</span></span></span>
    </a>
  );
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((b, i) =>
    b.kind === "guide" ? (
      <p key={i} className="guide" lang="en">{b.text}</p>
    ) : (
      <div key={i} className="fact">
        <p lang="en">{b.text}</p>
        <EvidenceLink claimIds={b.claimIds} about={b.text} />
      </div>
    ),
  );
}
