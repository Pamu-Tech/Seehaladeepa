"use client";
import { useState } from "react";
import { formatNumber } from "@/domain/dates";
import { fill } from "@/lib/format";
import { useI18n } from "../I18n";
import { ARRIVAL, CHRONICLES, phases, SPAN, TimeSection } from "./TimeSection";

export function DepthSlider() {
  const { t } = useI18n();
  const [years, setYears] = useState(0);
  const s = t.section;
  const message =
    years < 500 ? s.atToday
    : years >= CHRONICLES.youngest - 200 && years <= CHRONICLES.oldest + 200 ? s.atChronicles
    : Math.abs(years - ARRIVAL) < 260 ? s.atArrival
    : phases.some((p) => years >= p.youngest && years <= p.oldest) ? s.atCave
    : s.atGap;
  const shown = fill(s.yearsAgo, { n: formatNumber(years) });
  return (
    <div className="depth">
      <TimeSection t={t} marker={years} compact />
      <div className="depth-controls">
        <label htmlFor="depth-range">{s.slider}</label>
        <input id="depth-range" type="range" min={0} max={SPAN} step={250} value={years} aria-valuetext={`${shown}. ${message}`} onChange={(e) => setYears(Number(e.target.value))} />
        <p className="depth-reading" aria-live="polite"><strong>{years === 0 ? s.today : shown}</strong> {message}</p>
        <div className="actions">
          <button type="button" className="button quiet" onClick={() => setYears(ARRIVAL)}>{s.goArrival}</button>
          <button type="button" className="button quiet" onClick={() => setYears(41000)}>{s.goOldest}</button>
        </div>
        <p className="hint">{t.home.sectionNote}</p>
      </div>
    </div>
  );
}
