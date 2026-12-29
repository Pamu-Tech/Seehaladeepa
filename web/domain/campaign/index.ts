import type { Chapter } from "../story/schema";
import type { Campaign } from "./schema";

export type { Campaign };
export type MissionState = "done" | "in-progress" | "ready" | "locked" | "soon";
export type MissionRef = { id: string; version: number; optional: boolean };

type Saved = { version?: unknown; completed?: unknown; visited?: unknown } | undefined;
const released = (c: Campaign) => c.seasons.flatMap((s) => s.missions.map((m) => ({ ...m, optional: s.optional }))).filter((m) => m.chapterId !== null);

export function campaignErrors(campaign: Campaign, chapterIds: string[]): string[] {
  const errors: string[] = [];
  const missions = campaign.seasons.flatMap((s) => s.missions);
  const ids = [...campaign.seasons.map((s) => s.id), ...missions.map((m) => m.id)];
  for (const d of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) errors.push(`Duplicate campaign id "${d}"`);
  for (const m of missions) if (m.chapterId && !chapterIds.includes(m.chapterId)) errors.push(`Mission "${m.id}" points to unknown chapter "${m.chapterId}"`);
  for (const c of chapterIds) if (missions.filter((m) => m.chapterId === c).length !== 1) errors.push(`Chapter "${c}" must belong to exactly one mission`);
  return errors;
}

/** The released mission after this one. Unreleased missions in between never block the way. */
export function nextMission(campaign: Campaign, chapterId: string): { id: string; title: string } | null {
  const list = released(campaign);
  const next = list[list.findIndex((m) => m.chapterId === chapterId) + 1];
  return next ? { id: next.chapterId!, title: next.title } : null;
}

export function missionRefs(campaign: Campaign, chapters: Chapter[]): MissionRef[] {
  return released(campaign).map((m) => ({ id: m.chapterId!, version: chapters.find((c) => c.id === m.chapterId)!.version, optional: m.optional }));
}

function stateOf(saved: Saved, version: number): "done" | "in-progress" | null {
  if (saved?.completed === true) return "done"; // Still true after the mission is revised.
  if (saved?.version === version && Array.isArray(saved.visited) && saved.visited.length > 1) return "in-progress";
  return null;
}

/** Main missions open in order. Optional ones are always open and never hold back another. Pass freeExplore to open every released mission. */
export function missionStates(missions: MissionRef[], saved: Record<string, unknown>, freeExplore = false): Record<string, MissionState> {
  const states: Record<string, MissionState> = {};
  let previousDone = true;
  for (const { id, version, optional } of missions) {
    const own = stateOf(saved[id] as Saved, version);
    states[id] = own ?? (optional || previousDone || freeExplore ? "ready" : "locked");
    if (!optional) previousDone = own === "done";
  }
  return states;
}
