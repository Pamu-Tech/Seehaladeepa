"use client";
import { useState } from "react";
import { useI18n } from "../I18n";
import { EvidenceLink } from "../evidence/Blocks";

export type MapData = { width: number; height: number; land: string; points: Record<"supparaka" | "bharukaccha" | "cave" | "landing" | "lala", number[]> };
type Stop = "lala" | "supparaka" | "bharukaccha" | "landing";

const routes: Record<"mahavamsa" | "dipavamsa", { stops: Stop[]; claim: string }> = {
  mahavamsa: { stops: ["lala", "supparaka", "landing"], claim: "route-mahavamsa" },
  dipavamsa: { stops: ["lala", "supparaka", "bharukaccha", "landing"], claim: "route-dipavamsa" },
};
const claimFor: Record<Stop, string> = { lala: "lala-gujarat", supparaka: "supparaka-sopara", bharukaccha: "bharukaccha-bharuch", landing: "tambapanni-landing" };
const uncertain = (s: Stop) => s === "lala" || s === "landing";

/** A curve that bends out to sea, so the line is not read as a path over land. */
function leg([x1, y1]: number[], [x2, y2]: number[], bend: number) {
  return `M${x1} ${y1}Q${(x1 + x2) / 2 - bend} ${(y1 + y2) / 2 + bend * 0.35} ${x2} ${y2}`;
}

export function RouteMap({ map }: { map: MapData }) {
  const { t } = useI18n();
  const [which, setWhich] = useState<"mahavamsa" | "dipavamsa">("mahavamsa");
  const { stops, claim } = routes[which];
  return (
    <div className="route-map">
      <fieldset className="segmented">
        <legend>{t.map.choose}</legend>
        {(["mahavamsa", "dipavamsa"] as const).map((r) => (
          <label key={r}><input type="radio" name="route" value={r} checked={which === r} onChange={() => setWhich(r)} /><span>{t.map[r]}</span></label>
        ))}
      </fieldset>
      <div className="route-body">
        <figure>
          <svg viewBox={`0 0 ${map.width} ${map.height}`} aria-hidden="true">
            <rect width={map.width} height={map.height} className="sea" />
            <path d={map.land} className="land" />
            {stops.slice(1).map((s, i) => (
              <path key={`${which}-${s}`} className="route" d={leg(map.points[stops[i]], map.points[s], s === "landing" ? 95 : s === "bharukaccha" ? 26 : 45)} />
            ))}
            {stops.map((s, i) => {
              const [x, y] = map.points[s];
              return (
                <g key={s} transform={`translate(${x} ${y})`}>
                  {uncertain(s) && <circle r="34" className="area" />}
                  <circle r="14" className={uncertain(s) ? "stop open" : "stop"} />
                  <text textAnchor="middle" dy="6" className={uncertain(s) ? "on-open" : ""}>{i + 1}</text>
                </g>
              );
            })}
            <rect x={map.points.cave[0] - 6} y={map.points.cave[1] - 6} width="12" height="12" className="cave-mark" transform={`rotate(45 ${map.points.cave[0]} ${map.points.cave[1]})`} />
          </svg>
          <figcaption>{t.map.caption}</figcaption>
        </figure>
        <div>
          <h3>{t.map.listHeading}</h3>
          <ol className="stops" aria-live="polite">
            {stops.map((s) => (
              <li key={s}>
                <span>{t.map[s]}</span>
                <EvidenceLink claimIds={[claimFor[s]]} about={t.map[s]} />
              </li>
            ))}
          </ol>
          <ul className="legend">
            <li><span className="key solid" aria-hidden="true" />{t.map.solid}</li>
            <li><span className="key open" aria-hidden="true" />{t.map.area}</li>
            <li><span className="key cave" aria-hidden="true" />{t.map.cave}</li>
          </ul>
          <EvidenceLink claimIds={[claim, "modern-coastline"]} about={t.map.heading} />
        </div>
      </div>
    </div>
  );
}
