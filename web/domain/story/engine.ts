import { orderConflicts } from "../dates";
import type { Chapter, Choice, SingleChallenge, StoryNode, TimelineChallenge } from "./schema";

/** Everything saved on the visitor's device for one chapter. Plain JSON on purpose. */
export type Progress = {
  chapterId: string;
  version: number;
  current: string;
  visited: string[];
  openedPassages: string[];
  solved: string[];
  attempts: Record<string, number>;
  remembered: Record<string, string>;
  completed: boolean;
  /** Badges stay earned when the visitor plays again. */
  earned: Badge[];
};

export type Action =
  | { type: "choose"; choiceId: string }
  | { type: "revisit"; nodeId: string }
  | { type: "open-passage"; passageId: string }
  | { type: "answer"; correct: boolean }
  | { type: "restart" };

export function startProgress(chapter: Chapter): Progress {
  return {
    chapterId: chapter.id,
    version: chapter.version,
    current: chapter.entry,
    visited: [chapter.entry],
    openedPassages: [],
    solved: [],
    attempts: {},
    remembered: {},
    completed: false,
    earned: [],
  };
}

export const findNode = (chapter: Chapter, id: string): StoryNode => {
  const node = chapter.nodes.find((n) => n.id === id);
  if (!node) throw new Error(`Unknown scene "${id}"`);
  return node;
};

export type ChoiceState = { choice: Choice; open: boolean };

/** Choices to show now. A closed one stays visible so the visitor knows what comes next. */
export function availableChoices(chapter: Chapter, p: Progress): ChoiceState[] {
  const node = findNode(chapter, p.current);
  const solved = !node.challenge || p.solved.includes(node.challenge.id);
  return node.choices
    .filter((c) => !(c.hideWhenTargetVisited && p.visited.includes(c.target)))
    .map((choice) => ({ choice, open: solved && choice.requiresVisited.every((id) => p.visited.includes(id)) }));
}

const add = (list: string[], item: string) => (list.includes(item) ? list : [...list, item]);

export function reduce(chapter: Chapter, p: Progress, action: Action): Progress {
  const next = step(chapter, p, action);
  if (next === p) return p;
  const fresh = newBadges(chapter, next).filter((b) => !next.earned.includes(b));
  return fresh.length ? { ...next, earned: [...next.earned, ...fresh] } : next;
}

function step(chapter: Chapter, p: Progress, action: Action): Progress {
  switch (action.type) {
    case "choose": {
      const found = availableChoices(chapter, p).find((c) => c.choice.id === action.choiceId);
      if (!found?.open) return p;
      const { target, remember, id } = found.choice;
      return {
        ...p,
        current: target,
        visited: add(p.visited, target),
        remembered: remember ? { ...p.remembered, [remember]: id } : p.remembered,
        completed: p.completed || findNode(chapter, target).terminal,
      };
    }
    case "revisit":
      return p.visited.includes(action.nodeId) ? { ...p, current: action.nodeId } : p;
    case "open-passage": {
      const openedPassages = add(p.openedPassages, action.passageId);
      return openedPassages === p.openedPassages ? p : { ...p, openedPassages };
    }
    case "answer": {
      const challenge = findNode(chapter, p.current).challenge;
      if (!challenge || p.solved.includes(challenge.id)) return p;
      return {
        ...p,
        attempts: { ...p.attempts, [challenge.id]: (p.attempts[challenge.id] ?? 0) + 1 },
        solved: action.correct ? [...p.solved, challenge.id] : p.solved,
      };
    }
    case "restart":
      // Replaying starts at the first scene but keeps what the visitor has already learned.
      return { ...startProgress(chapter), openedPassages: p.openedPassages, completed: p.completed, earned: p.earned };
  }
}

export function checkSingle(challenge: SingleChallenge, optionId: string) {
  const option = challenge.options.find((o) => o.id === optionId);
  if (!option) throw new Error(`Unknown option "${optionId}"`);
  return option;
}

export type Placement = { id: string; lane: "event" | "text" | null };
export type TimelineResult = { correct: boolean; wrongLane: string[]; unplaced: string[]; conflicts: [string, string][] };

/** Any order that the date ranges allow is accepted. Overlapping ranges have no single right order. */
export function checkTimeline(challenge: TimelineChallenge, placements: Placement[]): TimelineResult {
  const items = placements.map((p) => {
    const item = challenge.items.find((i) => i.id === p.id);
    if (!item) throw new Error(`Unknown item "${p.id}"`);
    return item;
  });
  const unplaced = placements.filter((p) => p.lane === null).map((p) => p.id);
  const wrongLane = placements.filter((p, i) => p.lane !== null && p.lane !== items[i].lane).map((p) => p.id);
  const conflicts = orderConflicts(items.map((i) => i.date)).map(([a, b]): [string, string] => [items[a].id, items[b].id]);
  const complete = new Set(placements.map((p) => p.id)).size === challenge.items.length;
  return { correct: complete && !unplaced.length && !wrongLane.length && !conflicts.length, wrongLane, unplaced, conflicts };
}

export const badges = ["explorer", "source-detective", "timeline-navigator", "critical-reader"] as const;
export type Badge = (typeof badges)[number];

function newBadges(chapter: Chapter, p: Progress): Badge[] {
  const earned: Badge[] = [];
  if (chapter.nodes.every((n) => p.visited.includes(n.id))) earned.push("explorer");
  if (p.openedPassages.length >= 4) earned.push("source-detective");
  const timelines = chapter.nodes.flatMap((n) => (n.challenge?.kind === "timeline" ? [n.challenge.id] : []));
  if (timelines.length && timelines.every((id) => p.solved.includes(id))) earned.push("timeline-navigator");
  if (p.completed) earned.push("critical-reader");
  return earned;
}

export type Restored = { status: "none" } | { status: "ok"; progress: Progress } | { status: "outdated" };

const strings = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === "string");

/** Reads saved progress back. Damaged data is ignored; data from another chapter version is reported, not reused. */
export function restoreProgress(chapter: Chapter, raw: unknown): Restored {
  if (typeof raw !== "object" || raw === null) return { status: "none" };
  const p = raw as Partial<Progress>;
  if (p.chapterId !== chapter.id || typeof p.version !== "number") return { status: "none" };
  if (p.version !== chapter.version) return { status: "outdated" };
  const ids = new Set(chapter.nodes.map((n) => n.id));
  const sound =
    typeof p.current === "string" &&
    ids.has(p.current) &&
    strings(p.visited) &&
    p.visited.includes(p.current) &&
    p.visited.every((v) => ids.has(v)) &&
    strings(p.openedPassages) &&
    strings(p.solved) &&
    typeof p.attempts === "object" &&
    p.attempts !== null &&
    typeof p.remembered === "object" &&
    p.remembered !== null &&
    typeof p.completed === "boolean" &&
    strings(p.earned) &&
    p.earned.every((b) => (badges as readonly string[]).includes(b));
  return sound ? { status: "ok", progress: p as Progress } : { status: "none" };
}
