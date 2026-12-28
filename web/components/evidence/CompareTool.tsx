"use client";
import { useState } from "react";
import { useI18n } from "../I18n";
import { PassageDetails, useEvidence } from "./EvidenceProvider";

export function CompareTool() {
  const { t } = useI18n();
  const { passages, source } = useEvidence();
  const [chosen, setChosen] = useState<[string, string]>(["mhv-7-meeting", "dpv-9-whole"]);
  return (
    <section className="compare-tool" aria-labelledby="compare-title">
      <h2 id="compare-title">{t.evidence.compareHeading}</h2>
      <p>{t.evidence.compareHint}</p>
      <div className="compare">
        {([0, 1] as const).map((i) => {
          const passage = passages.find((p) => p.id === chosen[i]);
          return (
            <article key={i} className="passage">
              <label>
                {i === 0 ? t.evidence.first : t.evidence.second}
                <select value={chosen[i]} onChange={(e) => setChosen(i === 0 ? [e.target.value, chosen[1]] : [chosen[0], e.target.value])}>
                  {passages.map((p) => (
                    <option key={p.id} value={p.id} lang="en">{source(p.sourceId).title}: {p.locator}</option>
                  ))}
                </select>
              </label>
              {passage && <PassageDetails passage={passage} full />}
            </article>
          );
        })}
      </div>
    </section>
  );
}
