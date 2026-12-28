"use client";
import { useState } from "react";
import type { Panel } from "@/domain/story/schema";
import { useI18n } from "../I18n";
import { Blocks, EvidenceLink } from "../evidence/Blocks";
import { DepthSlider } from "../timeline/DepthSlider";
import { RouteMap, type MapData } from "../timeline/RouteMap";

type Spots = Extract<Panel, { kind: "hotspots" }>;

/** With `expanded`, everything is shown at once for the text version. */
export function PanelView({ panel, map, expanded = false }: { panel: Panel; map: MapData; expanded?: boolean }) {
  switch (panel.kind) {
    case "depth":
      return <DepthSlider />;
    case "map":
      return <RouteMap map={map} />;
    case "hotspots":
      return expanded ? panel.spots.map((s) => <section key={s.id}><h3 lang="en">{s.label}</h3><Blocks blocks={s.blocks} /></section>) : <Hotspots panel={panel} />;
    case "comparison":
      return <Comparison panel={panel} />;
    case "case-file":
      return <CaseFile panel={panel} />;
  }
}

function Hotspots({ panel }: { panel: Spots }) {
  const [open, setOpen] = useState<string | null>(null);
  const spot = panel.spots.find((s) => s.id === open);
  return (
    <section className="hotspots">
      <h3 lang="en">{panel.prompt}</h3>
      <div className="actions">
        {panel.spots.map((s) => (
          <button key={s.id} type="button" className="button quiet" aria-pressed={open === s.id} onClick={() => setOpen(s.id)}><span lang="en">{s.label}</span></button>
        ))}
      </div>
      <div className="spot" aria-live="polite">{spot && <Blocks blocks={spot.blocks} />}</div>
    </section>
  );
}

function Comparison({ panel }: { panel: Extract<Panel, { kind: "comparison" }> }) {
  const { t } = useI18n();
  return (
    <table className="comparison">
      <thead>
        <tr><th scope="col">{t.panel.topic}</th><th scope="col" lang="en">{panel.left}</th><th scope="col" lang="en">{panel.right}</th></tr>
      </thead>
      <tbody>
        {panel.rows.map((r) => (
          <tr key={r.topic}>
            <th scope="row"><span lang="en">{r.topic}</span><EvidenceLink claimIds={r.claimIds} about={r.topic} /></th>
            <td data-label={panel.left} lang="en">{r.left}</td>
            <td data-label={panel.right} lang="en">{r.right}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CaseFile({ panel }: { panel: Extract<Panel, { kind: "case-file" }> }) {
  const { t } = useI18n();
  return (
    <div className="case-file">
      {panel.items.map((i) => (
        <section key={i.title}>
          <h3 lang="en">{i.title}</h3>
          <dl>
            <div><dt>{t.panel.known}</dt><dd lang="en">{i.known}</dd></div>
            <div><dt>{t.panel.missing}</dt><dd lang="en">{i.missing}</dd></div>
          </dl>
          <EvidenceLink claimIds={i.claimIds} about={i.title} />
        </section>
      ))}
    </div>
  );
}
