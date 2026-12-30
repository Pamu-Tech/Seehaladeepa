import { cleanSensitivity, sensitivityRange } from "./look";
import { END, type State } from "./mission";
import type { Listed } from "./types";

export type Settings = { caption: "en" | "si" | "both" | "off"; captionSize: "1" | "1.3" | "1.6"; volume: number; muted: boolean; markers: boolean; sensitivity: number; invert: boolean; quality: "auto" | "low" | "medium" | "high"; calm: boolean };
/** Everything the game remembers, on this device only. */
export type Save = { version: 1; done: string[]; checkpoints: Record<string, State>; last: string | null; books: string[]; items: string[]; scenes: string[]; settings: Settings };

const KEY = "seehaladeepa:save";
const OLD_SETTINGS = "seehaladeepa:3d:settings";
const usual: Settings = { caption: "en", captionSize: "1", volume: 0.8, muted: false, markers: true, sensitivity: sensitivityRange.usual, invert: false, quality: "auto", calm: false };
export const empty = (settings: Settings = usual): Save => ({ version: 1, done: [], checkpoints: {}, last: null, books: [], items: [], scenes: [], settings: { ...settings } });

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const pick = <T>(v: unknown, list: readonly T[], other: T) => (list.includes(v as T) ? (v as T) : other);
const names = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is string => typeof x === "string"))] : []);

export function cleanSettings(raw: unknown): Settings {
  const s = isRecord(raw) ? raw : {};
  return {
    caption: pick(s.caption, ["en", "si", "both", "off"] as const, usual.caption),
    captionSize: pick(s.captionSize, ["1", "1.3", "1.6"] as const, usual.captionSize),
    volume: typeof s.volume === "number" && s.volume >= 0 && s.volume <= 1 ? s.volume : usual.volume,
    muted: s.muted === true,
    markers: s.markers !== false,
    sensitivity: cleanSensitivity(s.sensitivity),
    invert: s.invert === true,
    quality: pick(s.quality, ["auto", "low", "medium", "high"] as const, usual.quality),
    calm: s.calm === true,
  };
}
/** Keeps whatever can be understood. A damaged part is dropped, and the rest stays. */
export function clean(raw: unknown): Save {
  if (!isRecord(raw) || raw.version !== 1) return empty();
  const checkpoints = isRecord(raw.checkpoints) ? Object.fromEntries(Object.entries(raw.checkpoints).filter(([id, s]) => isRecord(s) && s.mission === id)) : {};
  return { version: 1, done: names(raw.done), checkpoints: checkpoints as Save["checkpoints"], last: typeof raw.last === "string" ? raw.last : null, books: names(raw.books), items: names(raw.items), scenes: names(raw.scenes), settings: cleanSettings(raw.settings) };
}

/** Reads and writes the save. `working` turns false when the browser refuses, and the screens then say so. */
export class Store {
  save: Save;
  working = true;
  /** Set when a save was there but could not be read at all. */
  damaged = false;

  constructor(private readonly box: Pick<Storage, "getItem" | "setItem"> | null) {
    this.save = this.load();
    this.write();
  }
  private read(key: string): unknown {
    let text: string | null = null;
    try { text = this.box ? this.box.getItem(key) : null; } catch { this.working = false; }
    if (text === null) return null;
    try { return JSON.parse(text); } catch { if (key === KEY) this.damaged = true; return null; }
  }
  private load(): Save {
    const raw = this.read(KEY);
    if (raw !== null) return clean(raw);
    return empty(cleanSettings(this.read(OLD_SETTINGS))); // Settings from the earlier game move over.
  }
  write(): boolean {
    try {
      if (!this.box) throw new Error("no storage");
      this.box.setItem(KEY, JSON.stringify(this.save));
      this.working = true;
    } catch { this.working = false; }
    return this.working;
  }
  /** Keeps the place in a mission. Finishing it for the first time or again never takes anything away. */
  keep(s: State) {
    this.save.checkpoints[s.mission] = s;
    this.save.last = s.mission;
    if (s.step === END) this.add("done", s.mission);
    return this.write();
  }
  add(list: "done" | "books" | "items" | "scenes", id: string) {
    if (this.save[list].includes(id)) return false;
    this.save[list].push(id);
    this.write();
    return true;
  }
  /** Forgets the journey, and keeps the settings. */
  reset() { this.save = empty(this.save.settings); this.damaged = false; this.write(); }
  again(mission: string) { delete this.save.checkpoints[mission]; this.write(); }

  get started() { return !!this.save.last || this.save.done.length > 0; }
  isDone(id: string) { return this.save.done.includes(id); }
  /** A mission opens when the one before it is done. */
  isOpen(list: Listed[], id: string) { const before = list.find((m) => m.next === id); return !before || this.isDone(before.id) || this.isDone(id); }
  /** Where "Continue" goes, or nothing when everything that is built is finished. */
  next(list: Listed[]): Listed | null {
    const last = list.find((m) => m.id === this.save.last);
    const place = last && this.save.checkpoints[last.id];
    if (last && place && place.step !== END) return last;
    return list.find((m) => !this.isDone(m.id) && this.isOpen(list, m.id)) ?? null;
  }
}
export function openStore() {
  let box: Storage | null = null;
  try { box = localStorage; } catch { /* Blocked by the browser */ }
  return new Store(box);
}
