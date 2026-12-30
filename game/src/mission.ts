import type { Line, MissionFile, Place, Scene, Shot, Step } from "./types";

/**
 * Mission rules without any 3D code, so they can be tested alone. Every step is a checkpoint.
 * `got` holds what the player opened, helped, picked up or built in the current step. `choice` is the camp place.
 */
export type State = { mission: string; revision: number; step: string; got: string[]; choice: string | null; at: [number, number, number] | null };
export const END = "done";

export const start = (m: MissionFile): State => ({ mission: m.id, revision: m.revision, step: m.steps[0].id, got: [], choice: null, at: null });
export const current = (m: MissionFile, s: State): Step | null => m.steps.find((x) => x.id === s.step) ?? null;

/** Finishes a step. Finishing any step other than the current one changes nothing. */
export function finish(m: MissionFile, s: State, id: string): State {
  if (s.step !== id || s.step === END) return s;
  return { ...s, step: m.steps[m.steps.findIndex((x) => x.id === id) + 1]?.id ?? END, got: [] };
}
/** What the current step still waits for. */
export function wanted(m: MissionFile, s: State): string[] {
  const step = current(m, s);
  if (!step) return [];
  const all = step.kind === "open" || step.kind === "gather" || step.kind === "choose" ? step.things : step.kind === "use" ? [step.thing] : step.kind === "help" ? step.men : step.kind === "build" ? step.stages : [];
  return all.filter((x) => !s.got.includes(x));
}
/** Opens, helps, picks up or builds one thing. Anything the step does not wait for changes nothing. */
export function take(m: MissionFile, s: State, id: string): State {
  const step = current(m, s);
  if (!step || !wanted(m, s).includes(id)) return s;
  if (step.kind === "choose") return finish(m, { ...s, choice: id }, step.id);
  if (step.kind === "build" && wanted(m, s)[0] !== id) return s; // The poles come before the roof.
  const next = { ...s, got: [...s.got, id] };
  // Helped men must still be led into the shade, so that step ends when they arrive.
  return step.kind !== "help" && !wanted(m, next).length ? finish(m, next, step.id) : next;
}
/** Parts of the camp that stand by now. */
export function built(m: MissionFile, s: State): string[] {
  const now = s.step === END ? m.steps.length : m.steps.findIndex((x) => x.id === s.step);
  return m.steps.flatMap((x, i) => (x.kind !== "build" ? [] : i < now ? x.stages : i === now ? s.got : []));
}
/** Where everyone is at a step: the latest place that any step up to there gave them. */
export function peopleAt(m: MissionFile, step: string): Record<string, Place | null> {
  const last = m.steps.findIndex((x) => x.id === step);
  return Object.assign({}, ...m.steps.slice(0, (last < 0 ? m.steps.length : last) + 1).map((x) => x.people ?? {}));
}
export function moodAt(m: MissionFile, step: string) {
  const last = m.steps.findIndex((x) => x.id === step);
  return m.steps.slice(0, (last < 0 ? m.steps.length : last) + 1).findLast((x) => x.mood)?.mood ?? "clear";
}

const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
/** A checkpoint from another version of the mission, or a broken one, starts the mission again. */
export function restore(m: MissionFile, raw: unknown): State {
  const s = raw as Partial<State> | null;
  const ok = !!s && typeof s === "object" && s.mission === m.id && s.revision === m.revision && (s.step === END || m.steps.some((x) => x.id === s.step)) && strings(s.got) &&
    (s.choice === null || m.things.some((t) => t.id === s.choice)) && (s.at === null || (Array.isArray(s.at) && s.at.length === 3 && s.at.every(Number.isFinite)));
  if (!ok) return start(m);
  // The camp must stand somewhere once it has been chosen.
  const chosen = m.steps.findIndex((x) => x.kind === "choose");
  const now = s.step === END ? m.steps.length : m.steps.findIndex((x) => x.id === s.step);
  return chosen >= 0 && now > chosen && !s.choice ? start(m) : (s as State);
}

/** Milliseconds a caption stays without a recording. It fits a slow young reader. */
export const readingTime = (l: Pick<Line, "en">) => Math.max(2600, 1300 + l.en.length * 62);

export const lengthOf = (s: Scene) => s.shots.reduce((a, x) => a + x.seconds, 0);
/** The camera move at a moment of a scene, and how far it has come, from 0 to 1. */
export function shotAt(s: Scene, t: number): { shot: Shot; share: number; index: number } {
  let from = 0;
  for (const [index, shot] of s.shots.entries()) {
    if (t < from + shot.seconds || index === s.shots.length - 1) return { shot, share: Math.min(1, Math.max(0, (t - from) / shot.seconds)), index };
    from += shot.seconds;
  }
  throw new Error(`${s.id} has no shots`);
}
/** A line stays until the next one begins, or as long as it takes to read. */
export function lineAt(s: Scene, t: number): Line | null {
  const i = s.lines.findLastIndex((l) => t >= l.at);
  if (i < 0) return null;
  const until = Math.min(s.lines[i + 1]?.at ?? lengthOf(s), s.lines[i].at + readingTime(s.lines[i]) / 1000 + 2.5);
  return t < until - 0.15 ? s.lines[i] : null;
}
