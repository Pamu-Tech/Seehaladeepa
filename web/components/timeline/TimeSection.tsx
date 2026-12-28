import { formatNumber } from "@/domain/dates";
import { fill } from "@/lib/format";
import type { Messages } from "@/lib/i18n";

/** Drawn to scale: the whole height is this many years. */
export const SPAN = 48000;
const H = 1000;
const W = 1200;
const y = (years: number) => (years / SPAN) * H;

/** Phases of use at Fa-Hien Lena in calibrated years before present (claims early-occupation and later-cave-phases). */
export const phases = [
  { oldest: 6000, youngest: 4000 },
  { oldest: 8700, youngest: 8000 },
  { oldest: 13000, youngest: 12000 },
  { oldest: 48000, youngest: 34000 },
];
export const ARRIVAL = 2492; // 543 BCE in years before 1950
export const CHRONICLES = { oldest: 1649, youngest: 1350 }; // 301–600 CE

/** Fixed pseudo-random numbers, so the server and the browser draw the same picture. */
function noise(seed: number) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function edge(at: number, seed: number, reverse = false) {
  const r = noise(seed);
  const points = Array.from({ length: 13 }, (_, i) => `${i * 100},${(at + (r() - 0.5) * 7).toFixed(1)}`);
  return (reverse ? points.reverse() : points).join(" ");
}

function band(p: { oldest: number; youngest: number }, seed: number) {
  return `${edge(y(p.youngest), seed)} ${edge(y(p.oldest), seed + 1, true)}`;
}

const flecks = phases.flatMap((p, i) => {
  const r = noise(91 + i);
  const top = y(p.youngest);
  const height = y(p.oldest) - top;
  return Array.from({ length: Math.round(height / 2) + 5 }, (_, k) => ({
    x: Math.round(r() * W),
    y: Math.round((top + 4 + r() * Math.max(height - 8, 1)) * 10) / 10,
    turn: Math.round(r() * 180),
    kind: k % 3,
  }));
});

export function TimeSection({ t, marker, compact = false }: { t: Messages; marker?: number; compact?: boolean }) {
  const s = t.section;
  const n = (v: number) => fill(s.yearsAgo, { n: formatNumber(v) });
  const at = (years: number) => ({ top: `${(years / SPAN) * 100}%` });
  return (
    <div className={compact ? "time-section compact" : "time-section"}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="soil" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#4d3f2b" />
            <stop offset="0.3" stopColor="#3a3022" />
            <stop offset="1" stopColor="#2a2219" />
          </linearGradient>
        </defs>
        <rect width={W} height={H} fill="url(#soil)" />
        {phases.map((p, i) => <polygon key={p.oldest} points={band(p, 7 + i * 5)} fill={i === 3 ? "#6d4c28" : "#765530"} />)}
        {flecks.map((f, i) =>
          f.kind === 0 ? (
            <rect key={i} x={f.x} y={f.y} width="9" height="2.6" fill="#e8dcc0" opacity="0.75" transform={`rotate(${f.turn} ${f.x} ${f.y})`} />
          ) : (
            <circle key={i} cx={f.x} cy={f.y} r={f.kind === 1 ? 2.2 : 1.3} fill="#17130d" opacity="0.7" />
          ),
        )}
        <polygon points={`${edge(y(CHRONICLES.youngest), 3)} ${edge(y(CHRONICLES.oldest), 3, true)}`} fill="#f2e7cb" />
        <polyline points={edge(y(ARRIVAL), 4).split(" ").slice(compact ? 0 : 5).join(" ")} fill="none" stroke="#e0b566" strokeWidth="2.5" strokeDasharray="10 7" />
      </svg>
      {!compact && (
        <ul className="section-labels">
          <li className="l-chronicles" style={at(CHRONICLES.oldest)}><b>{s.chronicles}</b> {n(1500)}</li>
          <li className="l-arrival" style={at(ARRIVAL)}><b>{s.arrival}</b> {n(2500)}</li>
          <li className="l-later" style={at(13000)}><b>{s.later}</b></li>
          <li className="l-gap" style={at(23500)}>{s.gap}</li>
          <li className="l-oldest" style={at(36000)}><b>{s.oldest}</b> {n(48000)}</li>
        </ul>
      )}
      <ol className="section-ticks" aria-hidden="true">
        {[10000, 20000, 30000, 40000].map((v) => <li key={v} style={at(v)}>{n(v)}</li>)}
      </ol>
      {marker !== undefined && <div className="section-marker" style={at(marker)} aria-hidden="true" />}
    </div>
  );
}
