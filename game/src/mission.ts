import type { Line, MissionFile, Option, Step } from "./types";

/**
 * Mission state without any 3D code, so it can be tested alone. Every step is a checkpoint.
 * Saves hold stable ids and a place to stand, never scene objects.
 */
export type State = { version: 2; missionId: string; revision: number; step: string; seen: string[]; attempts: Record<string, number>; at: [number, number, number] | null; /** Which source the place is shown after, in missions that have more than one. */ telling?: string };
export const END = "done";

export const start = (m: MissionFile): State => ({ version: 2, missionId: m.id, revision: m.revision, step: m.steps[0].id, seen: [], attempts: {}, at: null, ...(m.tellings && { telling: m.tellings.list[0].id }) });
export const current = (m: MissionFile, s: State): Step | null => m.steps.find((x) => x.id === s.step) ?? null;
const after = (m: MissionFile, id: string) => m.steps[m.steps.findIndex((x) => x.id === id) + 1]?.id ?? END;

/** Finishes a step. Finishing any step other than the current one changes nothing. */
export const finish = (m: MissionFile, s: State, id: string): State => (s.step === id && s.step !== END ? { ...s, step: after(m, id) } : s);

export function see(m: MissionFile, s: State, id: string): State {
  if (!m.evidence.some((e) => e.id === id)) return s;
  const next = s.seen.includes(id) ? s : { ...s, seen: [...s.seen, id] };
  const step = current(m, s);
  return step?.kind === "inspect" && step.items.every((i) => next.seen.includes(i)) ? finish(m, next, step.id) : next;
}
/** Shows the place as another source tells it. It changes nothing that was already found. */
export function tell(m: MissionFile, s: State, telling: string): State {
  if (!m.tellings?.list.some((t) => t.id === telling)) throw new Error(`Unknown telling "${telling}"`);
  const next = s.telling === telling ? s : { ...s, telling };
  const step = current(m, s);
  return step?.kind === "tell" && step.telling === telling ? finish(m, next, step.id) : next;
}
/** Whether something belongs to the place as it is shown now. */
export const present = (s: State, x: { telling?: string }) => !x.telling || x.telling === s.telling;
const tried = (s: State): State => ({ ...s, attempts: { ...s.attempts, [s.step]: (s.attempts[s.step] ?? 0) + 1 } });

export function answer(m: MissionFile, s: State, optionId: string): { state: State; option: Option } {
  const step = current(m, s);
  if (step?.kind !== "question") throw new Error("There is no question now");
  const option = step.question.options.find((o) => o.id === optionId);
  if (!option) throw new Error(`Unknown answer "${optionId}"`);
  return { state: option.correct ? finish(m, tried(s), step.id) : tried(s), option };
}
/** `placed` maps evidence ids to label ids. An empty place counts as wrong. */
export function sort(m: MissionFile, s: State, placed: Record<string, string>): { state: State; wrong: string[] } {
  const step = current(m, s);
  if (step?.kind !== "sort") throw new Error("There is nothing to sort now");
  const wrong = step.items.filter((i) => placed[i.evidence] !== i.label).map((i) => i.evidence);
  return { state: wrong.length ? tried(s) : finish(m, tried(s), step.id), wrong };
}

const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");
/** A save from another version of the mission, or a broken one, starts the mission again. */
export function restore(m: MissionFile, raw: unknown): State {
  const s = raw as Partial<State> | null;
  const ok =
    !!s && typeof s === "object" && s.version === 2 && s.missionId === m.id && s.revision === m.revision &&
    (s.step === END || m.steps.some((x) => x.id === s.step)) &&
    strings(s.seen) && s.seen.every((id) => m.evidence.some((e) => e.id === id)) &&
    (m.tellings ? m.tellings.list.some((t) => t.id === s.telling) : s.telling === undefined) &&
    !!s.attempts && typeof s.attempts === "object" && Object.values(s.attempts).every((n) => Number.isInteger(n)) &&
    (s.at === null || (Array.isArray(s.at) && s.at.length === 3 && s.at.every(Number.isFinite)));
  return ok ? (s as State) : start(m);
}

export type Cue = Line & { startMs: number; endMs: number };
/** Lines without a recording get a time that fits a slow reader. */
export function cuesOf(lines: Line[]): Cue[] {
  let at = 200;
  return lines.map((l) => {
    const startMs = l.startMs ?? at;
    const endMs = l.endMs ?? startMs + Math.max(2600, 1200 + l.en.length * 65);
    at = endMs + 350;
    return { ...l, startMs, endMs };
  });
}
/** The caption for a moment on the clock. It works the same after a pause or a jump. */
export const cueAt = (cues: Cue[], ms: number): Cue | null => cues.find((c) => ms >= c.startMs && ms < c.endMs) ?? null;
/** Where "Next" jumps to: the next line, or the end. */
export const nextCue = (cues: Cue[], ms: number): number => cues.find((c) => c.startMs > ms)?.startMs ?? cues[cues.length - 1].endMs;
