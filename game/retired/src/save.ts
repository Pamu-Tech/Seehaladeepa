import { END, restore, type State } from "./mission";
import { cleanSensitivity, sensitivityRange } from "./look";
import type { MissionFile } from "./types";

const read = (key: string): unknown => { try { return JSON.parse(localStorage.getItem(key) ?? "null"); } catch { return null; } };
/** Private windows and full storage can refuse. The game still works, but forgets. */
const write = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* see above */ } };
const missionKey = (id: string) => `seehaladeepa:3d:${id}`;

export const loadState = (m: MissionFile): State => restore(m, read(missionKey(m.id)));
export const saveState = (s: State) => write(missionKey(s.missionId), s);
export const isDone = (id: string) => (read(missionKey(id)) as Partial<State> | null)?.step === END;

export type Settings = { caption: "en" | "si" | "both"; captionSize: "1" | "1.3" | "1.6"; muted: boolean; markers: boolean; sensitivity: number; invert: boolean };
const usual: Settings = { caption: "en", captionSize: "1", muted: false, markers: true, sensitivity: sensitivityRange.usual, invert: false };
export function loadSettings(): Settings {
  const s = (read("seehaladeepa:3d:settings") ?? {}) as Partial<Settings>;
  return {
    caption: s.caption === "si" || s.caption === "both" ? s.caption : usual.caption,
    captionSize: s.captionSize === "1.3" || s.captionSize === "1.6" ? s.captionSize : usual.captionSize,
    muted: s.muted === true,
    markers: s.markers !== false,
    sensitivity: cleanSensitivity(s.sensitivity),
    invert: s.invert === true,
  };
}
export const saveSettings = (s: Settings) => write("seehaladeepa:3d:settings", s);

/** Tells the light website on the same address that the mission is done, so that it opens the next one. */
export function tellWebsite(chapter: NonNullable<MissionFile["chapter"]>) {
  const raw = read("seehaladeepa:progress");
  const all = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
  const old = all[chapter.id] as { version?: number; earned?: string[] } | undefined;
  const fresh = { chapterId: chapter.id, version: chapter.version, current: chapter.entry, visited: [chapter.entry], openedPassages: [], solved: [], attempts: {}, remembered: {}, earned: [] as string[] };
  const base = old?.version === chapter.version ? { ...fresh, ...old } : fresh;
  write("seehaladeepa:progress", { ...all, [chapter.id]: { ...base, completed: true, earned: [...new Set([...base.earned, "critical-reader"])] } });
}
