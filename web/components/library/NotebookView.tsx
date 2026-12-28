"use client";
import { useState } from "react";
import { notebookStore, progressStore, useHydrated } from "@/lib/store";
import { useI18n } from "../I18n";
import { PassageDetails, useEvidence } from "../evidence/EvidenceProvider";

export function NotebookView() {
  const { t } = useI18n();
  const { passages } = useEvidence();
  const notebook = notebookStore.use();
  const progress = progressStore.use();
  const hydrated = useHydrated();
  const [asking, setAsking] = useState(false);
  const [cleared, setCleared] = useState(false);
  if (!hydrated) return null;
  const notes = notebook.notes.filter((n) => passages.some((p) => p.id === n.passageId));
  const hasData = notes.length > 0 || Object.keys(progress).length > 0;

  const download = () => {
    const data = { exportedAt: new Date().toISOString(), notes: notes.map((n) => ({ ...n, passage: passages.find((p) => p.id === n.passageId) })), progress };
    const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "seehaladeepa-notebook.json";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <>
      {notes.length === 0 && <p>{t.notebook.empty}</p>}
      <ul className="notes">
        {notes.map((n) => (
          <li key={n.passageId} className="passage">
            <PassageDetails passage={passages.find((p) => p.id === n.passageId)!} />
            <label>
              {t.notebook.note}
              <textarea rows={3} maxLength={2000} value={n.note} onChange={(e) => notebookStore.set({ ...notebook, notes: notebook.notes.map((x) => (x.passageId === n.passageId ? { ...x, note: e.target.value } : x)) })} />
            </label>
            <button type="button" className="button quiet" onClick={() => notebookStore.set({ ...notebook, notes: notebook.notes.filter((x) => x.passageId !== n.passageId) })}>{t.notebook.remove}</button>
          </li>
        ))}
      </ul>
      {hasData && !asking && (
        <div className="actions">
          <button type="button" className="button" onClick={download}>{t.notebook.export}</button>
          <button type="button" className="button quiet" onClick={() => setAsking(true)}>{t.notebook.clear}</button>
        </div>
      )}
      {asking && (
        <div className="notice" role="group" aria-label={t.notebook.clear}>
          <p>{t.notebook.clearAsk}</p>
          <div className="actions">
            <button type="button" className="button" onClick={() => { notebookStore.clear(); progressStore.clear(); setAsking(false); setCleared(true); }}>{t.notebook.clearYes}</button>
            <button type="button" className="button quiet" autoFocus onClick={() => setAsking(false)}>{t.notebook.clearNo}</button>
          </div>
        </div>
      )}
      <p role="status">{cleared && !hasData ? t.notebook.cleared : ""}</p>
    </>
  );
}
