"use client";
import Link from "@/components/Link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { formatDate } from "@/domain/dates";
import type { Claim, EvidenceBundle, Passage, Source } from "@/domain/evidence/schema";
import { notebookStore } from "@/lib/store";
import { useI18n } from "../I18n";
import { Assessment } from "./Assessment";

type Lookup = {
  claim: (id: string) => Claim;
  passage: (id: string) => Passage;
  source: (id: string) => Source;
  passages: Passage[];
  sources: Source[];
};
type Value = Lookup & { open: (claimIds: string[]) => void };
const Context = createContext<Value | null>(null);

export function useEvidence() {
  const value = useContext(Context);
  if (!value) throw new Error("useEvidence needs an EvidenceProvider");
  return value;
}

const must = <T,>(map: Map<string, T>, id: string): T => {
  const found = map.get(id);
  if (!found) throw new Error(`Missing evidence record "${id}"`);
  return found;
};

type Props = { bundle: EvidenceBundle; onOpenPassages?: (ids: string[]) => void; children: ReactNode };

export function EvidenceProvider({ bundle, onOpenPassages, children }: Props) {
  const { t } = useI18n();
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const [view, setView] = useState<{ claimIds: string[]; comparing: boolean } | null>(null);
  const lookup = useMemo<Lookup>(() => {
    const claims = new Map(bundle.claims.map((c) => [c.id, c]));
    const passages = new Map(bundle.passages.map((p) => [p.id, p]));
    const sources = new Map(bundle.sources.map((s) => [s.id, s]));
    return {
      claim: (id) => must(claims, id),
      passage: (id) => must(passages, id),
      source: (id) => must(sources, id),
      passages: bundle.passages,
      sources: bundle.sources,
    };
  }, [bundle]);
  const open = useCallback(
    (claimIds: string[]) => {
      setView({ claimIds, comparing: false });
      onOpenPassages?.(claimIds.flatMap((id) => lookup.claim(id).evidence.map((e) => e.passageId)));
    },
    [lookup, onOpenPassages],
  );
  const value = useMemo(() => ({ ...lookup, open }), [lookup, open]);

  useEffect(() => {
    if (!view) return;
    if (!dialog.current?.open) dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
    heading.current?.focus();
  }, [view]);

  return (
    <Context value={value}>
      {children}
      <dialog
        ref={dialog}
        className="drawer"
        aria-labelledby="drawer-title"
        onClose={() => setView(null)}
        onClick={(e) => e.target === dialog.current && dialog.current?.close()}
      >
        {view && (
          <div className="drawer-body">
            <div className="drawer-head">
              <h2 id="drawer-title" ref={heading} tabIndex={-1}>
                {view.comparing ? t.evidence.compareHeading : t.evidence.drawerTitle}
              </h2>
              <button type="button" className="button quiet" onClick={() => dialog.current?.close()}>{t.evidence.close}</button>
            </div>
            {view.comparing ? (
              <PinnedComparison />
            ) : (
              view.claimIds.map((id) => <ClaimCard key={id} claim={lookup.claim(id)} />)
            )}
            {!view.comparing && <CompareButton onCompare={() => setView({ ...view, comparing: true })} />}
          </div>
        )}
      </dialog>
    </Context>
  );
}

function CompareButton({ onCompare }: { onCompare: () => void }) {
  const { t } = useI18n();
  const { pins } = notebookStore.use();
  if (pins.length < 2) return null;
  return <button type="button" className="button drawer-compare" onClick={onCompare}>{t.evidence.compare}</button>;
}

function PinnedComparison() {
  const { t } = useI18n();
  const { passages } = useEvidence();
  const { pins } = notebookStore.use();
  const pair = pins.flatMap((id) => passages.find((p) => p.id === id) ?? []);
  if (pair.length < 2) return <p>{t.evidence.compareHint}</p>;
  return (
    <div className="compare">
      {pair.map((p) => (
        <article key={p.id} className="passage"><PassageDetails passage={p} full /><PassageActions passage={p} /></article>
      ))}
    </div>
  );
}

function ClaimCard({ claim }: { claim: Claim }) {
  const { locale, t } = useI18n();
  const { passage } = useEvidence();
  return (
    <section className="claim-card">
      <Assessment value={claim.assessment} t={t} />
      <p className="claim-statement" lang="en">{claim.statement}</p>
      <p className="claim-help">{t.assessmentHelp[claim.assessment]}</p>
      {claim.eventDate && <p className="claim-date"><strong>{t.evidence.eventDate}</strong> {formatDate(claim.eventDate, locale)}</p>}
      <p><strong>{t.evidence.limits}</strong> <span lang="en">{claim.limitations}</span></p>
      {claim.evidence.map((e) => (
        <article key={e.passageId} className="passage">
          <p className="relation" data-relation={e.relation}>{t.relation[e.relation]}</p>
          <PassageDetails passage={passage(e.passageId)} />
          <PassageActions passage={passage(e.passageId)} />
        </article>
      ))}
    </section>
  );
}

export function PassageDetails({ passage, full = false }: { passage: Passage; full?: boolean }) {
  const { locale, t } = useI18n();
  const source = useEvidence().source(passage.sourceId);
  return (
    <>
      <h3 lang="en">{source.title}</h3>
      <p className="source-line">{t.sourceType[source.type]}. {t.verification[source.verification]}{passage.checkedOn === null && source.verification !== "not-read" ? `. ${t.evidence.notSeen}` : ""}.</p>
      <p lang="en">{passage.paraphrase}</p>
      <dl>
        <div><dt>{t.evidence.locator}</dt><dd lang="en">{passage.locator}</dd></div>
        <div><dt>{t.evidence.written}</dt><dd>{formatDate(source.workDate, locale)}</dd></div>
        {full && <div><dt>{t.evidence.canShow}</dt><dd lang="en">{source.canShow}</dd></div>}
        {full && <div><dt>{t.evidence.cannotShow}</dt><dd lang="en">{source.cannotShow}</dd></div>}
      </dl>
    </>
  );
}

function PassageActions({ passage }: { passage: Passage }) {
  const { locale, t } = useI18n();
  const source = useEvidence().source(passage.sourceId);
  const notebook = notebookStore.use();
  const [full, setFull] = useState(false);
  const saved = notebook.notes.some((n) => n.passageId === passage.id);
  const pinned = notebook.pins.includes(passage.id);
  const save = () =>
    notebookStore.set({ ...notebook, notes: [...notebook.notes, { passageId: passage.id, note: "", addedAt: new Date().toISOString() }] });
  const pin = () => {
    if (pinned) notebookStore.set({ ...notebook, pins: notebook.pins.filter((p) => p !== passage.id) });
    else if (notebook.pins.length >= 2) return setFull(true);
    else notebookStore.set({ ...notebook, pins: [...notebook.pins, passage.id] });
    setFull(false);
  };
  return (
    <>
      <div className="actions">
        {saved ? <span className="saved">{t.evidence.inNotebook}</span> : <button type="button" className="button quiet" onClick={save}>{t.evidence.addNote}</button>}
        <button type="button" className="button quiet" aria-pressed={pinned} onClick={pin}>{pinned ? t.evidence.unpin : t.evidence.pin}</button>
        <a href={source.url} target="_blank" rel="noreferrer">{t.evidence.original}</a>
        <Link href={`/${locale}/evidence/${source.id}`}>{t.evidence.sourcePage}</Link>
      </div>
      <p role="status" className="hint">{full && !pinned && notebook.pins.length >= 2 ? t.evidence.pinFull : ""}</p>
    </>
  );
}
