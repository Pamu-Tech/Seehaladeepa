import type { Settings } from "./save";
import { mouseSettings } from "./mouse-settings";
import type { Claim } from "./types";

/** Small helpers for screens. No 3D code, so the front page can use them. */
export function el<K extends keyof HTMLElementTagNameMap>(parent: HTMLElement, tag: K, text = "", cls = ""): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.textContent = text;
  if (cls) e.className = cls;
  parent.append(e);
  return e;
}
export function button(parent: HTMLElement, text: string, f: () => void, cls = "") {
  const b = el(parent, "button", text, cls);
  b.type = "button";
  b.onclick = f;
  return b;
}
export function choice<T extends string>(parent: HTMLElement, name: string, value: T, list: readonly (readonly [T, string])[], f: (v: T) => void) {
  const l = el(parent, "label", "", "setting");
  el(l, "span", name);
  const s = document.createElement("select");
  for (const [v, t] of list) s.add(new Option(t, v, false, v === value));
  s.onchange = () => f(s.value as T);
  l.append(s);
}
/** Our own drawings, one line each. They imitate no real emblem. */
const drawings: Record<string, string> = {
  ship: "M4 16h16l-3 5H7zM12 3v13M12 4c5 2 6 6 6 9h-6z", sail: "M3 18c3 3 15 3 18 0M6 15h12M12 2v13M12 3C7 5 5 9 5 12h7", city: "M3 21V10l4-3 4 3v11M11 21V6l5-4 5 4v15M6 14h2M15 10h2M15 15h2M2 21h20", garden: "M12 21v-8M12 13c-5 0-7-3-7-6 4 0 7 2 7 6zM12 13c5 0 7-3 7-6-4 0-7 2-7 6zM12 7c-2-2-2-4 0-5 2 1 2 3 0 5zM6 21h12",
  mountain: "M2 20 9 7l4 7 3-5 6 11zM12 3v2M7 4l1 1M17 4l-1 1", bell: "M12 3v2M6 17c2-2 1-5 2-8 1-5 7-5 8 0 1 3 0 6 2 8zM10 20h4", elephant: "M5 20v-7c0-5 4-7 8-7 5 0 7 3 7 7v4c0 2-2 2-2 0v-3M9 20v-4h5v4M8 9c-2 1-2 4 0 5M16 10h.1", rice: "M12 22V8M12 8c-3-1-3-4 0-6 3 2 3 5 0 6zM12 13c-3 0-5-2-5-4 3 0 5 1 5 4zM12 13c3 0 5-2 5-4-3 0-5 1-5 4zM12 18c-3 0-5-2-5-4 3 0 5 1 5 4zM12 18c3 0 5-2 5-4-3 0-5 1-5 4z",
  book: "M2 7h20v4H2zM2 13h20v4H2zM8 7v10M16 7v10", tank: "M2 9c3-2 5 2 8 0s5 2 8 0 3 0 4 0M2 14c3-2 5 2 8 0s5 2 8 0 3 0 4 0M2 19c3-2 5 2 8 0s5 2 8 0 3 0 4 0", rock: "M4 21 6 8l5-4 7 1 2 8v8zM9 21v-5h5v5M8 10h7", flag: "M5 22V3M5 4c5-3 8 3 14 0v9c-6 3-9-3-14 0", drop: "M12 3c5 7 6 9 6 12a6 6 0 0 1-12 0c0-3 1-5 6-12zM9 15c0 2 1 3 3 3", stone: "M5 21V8c0-7 14-7 14 0v13zM8 9h8M8 13h8M8 17h5",
  palm: "M12 22c0-6 1-9 0-13M12 9c-4-4-7-2-9 1 4-1 6-1 9-1zM12 9c4-4 7-2 9 1-4-1-6-1-9-1zM12 9c-2-4-1-6 1-7 1 3 1 5-1 7z", fort: "M3 21V8h3v3h3V8h6v3h3V8h3v13zM10 21v-5h4v5", river: "M8 2c6 4-6 7 0 11s-4 6-1 9M16 2c6 4-6 7 0 11s-4 6-1 9", hills: "M2 19c3-8 7-8 9-2 2-9 7-10 11 2zM17 5a2 2 0 1 1-.1 0",
  lock: "M6 11h12v10H6zM8 11V8a4 4 0 0 1 8 0v3", tick: "m4 13 5 5L20 6", room: "M4 21V9c0-8 16-8 16 0v12M9 21v-8h6v8M2 21h20", earth: "M3 14c4-3 14-3 18 0-1 5-17 5-18 0zM7 10c2-4 8-4 10 0", thread: "M12 4a8 8 0 1 0 .1 0M12 8a4 4 0 1 0 .1 0M18 18l3 3", left: "M19 19c1-8-4-11-13-11M10 3 5 8l5 5", right: "M5 19c-1-8 4-11 13-11M14 3l5 5-5 5", up: "M12 20V5M6 11l6-6 6 6", down: "M12 4v15M6 13l6 6 6-6", sun: "M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2",
};
export function icon(name: string, cls = "icon") {
  const s = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  s.setAttribute("viewBox", "0 0 24 24");
  s.setAttribute("aria-hidden", "true");
  s.setAttribute("class", cls);
  const p = document.createElementNS("http://www.w3.org/2000/svg", "path");
  p.setAttribute("d", drawings[name] ?? drawings.book);
  s.append(p);
  return s;
}

/** The same settings on the front page and in the pause menu. Every change is saved and counts at once. */
export function settingsForm(d: HTMLElement, s: Settings, changed: () => void) {
  const set = <K extends keyof Settings>(k: K) => (v: Settings[K]) => { s[k] = v; changed(); };
  const onOff = (name: string, value: boolean, f: (v: boolean) => void) => choice(d, name, value ? "on" : "off", [["on", "On"], ["off", "Off"]], (v) => f(v === "on"));
  choice(d, "Captions", s.caption, [["en", "English"], ["si", "Sinhala (draft)"], ["both", "Both"], ["off", "Off"]], set("caption"));
  choice(d, "Caption size", s.captionSize, [["1", "Normal"], ["1.3", "Large"], ["1.6", "Largest"]], set("captionSize"));
  onOff("Sound", !s.muted, (v) => set("muted")(!v));
  const l = el(d, "label", "", "setting");
  el(l, "span", "Volume");
  const r = el(l, "input");
  Object.assign(r, { type: "range", min: "0", max: "1", step: "0.05" });
  r.value = String(s.volume);
  r.oninput = () => set("volume")(Number(r.value));
  choice(d, "Picture quality", s.quality, [["auto", "Automatic"], ["low", "Low"], ["medium", "Medium"], ["high", "High"]], set("quality"));
  onOff("Golden lights on things to find", s.markers, set("markers"));
  onOff("Less movement", s.calm, set("calm"));
  mouseSettings(d, s, changed);
}

const assessments: Record<string, string> = { "well-supported": "Well supported", "attested-in-text": "Told in a book", contested: "Contested", uncertain: "Uncertain", hypothesis: "Hypothesis", interpretation: "Interpretation" };
/** Where statements come from, how sure they are and what they cannot tell. Folded, so that it never stands in a child's way. */
export function sources(d: HTMLElement, claims: Record<string, Claim>, ids: string[]) {
  if (!ids.length) return;
  const more = el(d, "details", "", "sources");
  el(more, "summary", "Where is this from?");
  for (const id of ids) {
    const c = claims[id];
    el(more, "p", c.statement);
    el(more, "p", `${assessments[c.assessment] ?? c.assessment}. ${c.limitations}`, "small");
    for (const s of c.sources) {
      const p = el(more, "p", "", "small");
      const a = el(p, "a", s.title);
      a.href = s.url;
      a.target = "_blank";
      a.rel = "noopener";
      p.append(`, ${s.locator}`);
    }
  }
}
