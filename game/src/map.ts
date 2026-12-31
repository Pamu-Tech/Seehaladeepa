import { el } from "./dom";
import type { Step } from "./types";

type Journey = Extract<Step, { kind: "map" }>;
const NS = "http://www.w3.org/2000/svg";

/** A map from the website's own coastline. Returns a function that lets the journey grow as a glowing line. No 3D code. */
export function drawMap(parent: HTMLElement, map: { land: string }, j: Journey, still: boolean) {
  const add = (to: Element, tag: string, set: Record<string, string | number>) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(set)) e.setAttribute(k, String(v)); to.append(e); return e; };
  const points = [...j.path, ...j.marks.map((m) => m.at)];
  const xs = points.map((p) => p[0]), ys = points.map((p) => p[1]);
  // Room around the journey, in the shape of a wide card.
  const middle = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const h = Math.max((Math.max(...ys) - Math.min(...ys)) * 1.5, ((Math.max(...xs) - Math.min(...xs)) * 1.5) / 1.7, 130);
  const w = h * 1.7;
  const u = h / 100;
  const names = j.marks.map((m) => m.name).join(", ");
  const s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", `${middle[0] - w / 2} ${middle[1] - h / 2} ${w} ${h}`);
  s.setAttribute("role", "img");
  s.setAttribute("aria-label", `Map with ${names}`);
  s.setAttribute("class", "journey-map");
  parent.append(s);
  add(s, "path", { d: map.land, fill: "#d9bf86", stroke: "#8a6a38", "stroke-width": u * 0.5 });
  const d = curve(j.path);
  add(s, "path", { d, fill: "none", stroke: "#8a5a24", "stroke-width": u * 0.7, "stroke-dasharray": `${u * 1.6} ${u * 1.8}`, opacity: 0.55 });
  const lines = [["#ffb13c", 3.6, 0.4], ["#fff3c4", 1.3, 1]].map(([stroke, width, opacity]) => add(s, "path", { d, fill: "none", stroke, "stroke-width": u * Number(width), "stroke-linecap": "round", opacity }) as SVGPathElement);
  for (const m of j.marks) {
    add(s, "circle", { cx: m.at[0], cy: m.at[1], r: u * (m.unsure ? 6 : 1.9), fill: m.unsure ? "none" : "#a3311f", stroke: "#a3311f", "stroke-width": u * 0.6, ...(m.unsure && { "stroke-dasharray": `${u * 1.5} ${u}` }) });
    const right = m.at[0] < middle[0];
    add(s, "text", { x: m.at[0] + (right ? -1 : 1) * u * (m.unsure ? 8 : 4), y: m.at[1] + u * 2, "font-size": u * 6.2, "text-anchor": right ? "end" : "start", fill: "#33200a", stroke: "#f3e3bb", "stroke-width": u * 1.6, "paint-order": "stroke" }).textContent = m.name;
  }
  if (j.marks.some((m) => m.unsure)) el(parent, "p", "A broken ring means that nobody knows the exact place.", "small");
  const long = lines[0].getTotalLength();
  const show = (share: number) => { for (const l of lines) { l.style.strokeDasharray = `${long} ${long}`; l.style.strokeDashoffset = String(long * (1 - share)); } };
  show(0);
  return (then: () => void) => {
    if (still) { show(1); then(); return; }
    const from = performance.now();
    const step = () => {
      const k = Math.min(1, (performance.now() - from) / 3200);
      show(k * k * (3 - 2 * k));
      if (k < 1 && s.isConnected) requestAnimationFrame(step);
      else if (s.isConnected) then();
    };
    step();
  };
}
/** A soft line through all points. */
function curve(p: [number, number][]) {
  let d = `M${p[0].join()}`;
  for (let i = 0; i < p.length - 1; i++) {
    const [a, b, c, e] = [p[i - 1] ?? p[i], p[i], p[i + 1], p[i + 2] ?? p[i + 1]];
    d += `C${b[0] + (c[0] - a[0]) / 6},${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6},${c[1] - (e[1] - b[1]) / 6} ${c.join()}`;
  }
  return d;
}
