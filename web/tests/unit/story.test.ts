import { describe, expect, it } from "vitest";
import { chapters, evidence } from "@/content";
import { availableChoices, checkSingle, checkTimeline, findNode, reduce, restoreProgress, startProgress, type Action, type Progress } from "@/domain/story/engine";
import { nodeSchema, type Chapter, type TimelineChallenge } from "@/domain/story/schema";
import { chapterErrors } from "@/domain/story/validate";

const vijaya = chapters.find((c) => c.id === "vijaya-kuveni")!;
const known = new Set(evidence.claims.map((c) => c.id));
const copy = (): Chapter => structuredClone(vijaya);
const node = (c: Chapter, id: string) => findNode(c, id);
const run = (c: Chapter, p: Progress, ...actions: Action[]) => actions.reduce((s, a) => reduce(c, s, a), p);
const choose = (choiceId: string): Action => ({ type: "choose", choiceId });
const right: Action = { type: "answer", correct: true };

describe("story graph checks", () => {
  it.each(chapters.map((c) => [c.id, c] as const))("%s is safe to play", (_, c) => expect(chapterErrors(c, known)).toEqual([]));
  it("finds a missing target, an unknown claim and a missing ending", () => {
    const c = copy();
    node(c, "cave").choices[0].target = "nowhere";
    node(c, "lion").blocks = [{ kind: "fact", text: "x", claimIds: ["made-up"] }];
    node(c, "close").terminal = false;
    const errors = chapterErrors(c, known).join("\n");
    expect(errors).toContain('unknown scene "nowhere"');
    expect(errors).toContain('Unknown claim "made-up"');
    expect(errors).toContain("no ending");
  });
  it("finds a scene that can never be reached", () => {
    const c = copy();
    node(c, "verdict").choices[0].target = "close";
    expect(chapterErrors(c, known)).toEqual(['Scene "timelines" can never be reached']);
  });
  it("finds a place where a visitor gets stuck", () => {
    const c = copy();
    for (const id of ["kuveni-mahavamsa", "kuveni-dipavamsa"]) node(c, id).choices.find((x) => x.id === "compare")!.requiresVisited = ["verdict"];
    expect(chapterErrors(c, known).join("\n")).toContain('can get stuck at "kuveni"');
  });
  it("finds an endless loop", () => {
    const c = copy();
    node(c, "lion").choices.push({ id: "again", label: "Again", target: "cave", requiresVisited: [], hideWhenTargetVisited: false });
    expect(chapterErrors(c, known)).toContain("The scenes form an endless loop");
  });
  it("needs exactly one right answer per question", () => {
    const c = copy();
    const q = node(c, "verdict").challenge!;
    if (q.kind === "single") q.options.forEach((o) => (o.correct = false));
    expect(chapterErrors(c, known).join()).toContain("exactly one correct answer");
  });
  it("rejects a scene that ends the story and also offers choices", () => {
    expect(nodeSchema.safeParse({ ...node(vijaya, "cave"), terminal: true }).success).toBe(false);
  });
});

describe("story engine", () => {
  const throughKuveni = [choose("unsure"), choose("open-chronicle"), choose("follow-ships"), choose("go-ashore")];
  it.each([
    ["Mahāvaṃsa first", ["mahavamsa-first", "then-dipavamsa"]],
    ["Dīpavaṃsa first", ["dipavamsa-first", "then-mahavamsa"]],
  ])("reaches the ending when reading the %s", (_, order) => {
    const p = run(vijaya, startProgress(vijaya), ...throughKuveni, ...order.map(choose), choose("compare"), right, choose("to-desk"), right, choose("to-verdict"), right, choose("to-timelines"), right, choose("finish"));
    expect(p.current).toBe("close");
    expect(p.completed).toBe(true);
    expect(p.remembered).toEqual({ "first-guess": "unsure" });
    expect(new Set(p.earned)).toEqual(new Set(["explorer", "timeline-navigator", "critical-reader"]));
  });
  it("keeps the comparison closed until both chronicles are read", () => {
    const p = run(vijaya, startProgress(vijaya), ...throughKuveni, choose("mahavamsa-first"));
    expect(availableChoices(vijaya, p).map((c) => [c.choice.id, c.open])).toEqual([["then-dipavamsa", true], ["compare", false]]);
    expect(reduce(vijaya, p, choose("compare"))).toBe(p);
  });
  it("lets a visitor retry a wrong answer and counts the attempts", () => {
    let p = run(vijaya, startProgress(vijaya), ...throughKuveni, choose("mahavamsa-first"), choose("then-dipavamsa"), choose("compare"));
    p = reduce(vijaya, p, { type: "answer", correct: false });
    expect(availableChoices(vijaya, p)[0].open).toBe(false);
    p = reduce(vijaya, p, right);
    expect(p.attempts["reading-silence"]).toBe(2);
    expect(availableChoices(vijaya, p)[0].open).toBe(true);
    expect(reduce(vijaya, p, right)).toBe(p);
  });
  it("only goes back to scenes already visited", () => {
    const p = run(vijaya, startProgress(vijaya), choose("yes"));
    expect(reduce(vijaya, p, { type: "revisit", nodeId: "archive" }).current).toBe("archive");
    expect(reduce(vijaya, p, { type: "revisit", nodeId: "close" })).toBe(p);
  });
  it("keeps badges and completion when the chapter is played again", () => {
    const p: Progress = { ...startProgress(vijaya), completed: true, earned: ["explorer"], openedPassages: ["a"] };
    expect(reduce(vijaya, p, { type: "restart" })).toMatchObject({ current: "archive", visited: ["archive"], completed: true, earned: ["explorer", "critical-reader"], openedPassages: ["a"] });
  });
  it("earns Source detective after four different passages", () => {
    const open = (passageId: string): Action => ({ type: "open-passage", passageId });
    const three = run(vijaya, startProgress(vijaya), open("a"), open("b"), open("c"), open("c"));
    expect(three.earned).toEqual([]);
    expect(reduce(vijaya, three, open("d")).earned).toEqual(["source-detective"]);
  });
  it("gives feedback and evidence for every answer", () => {
    for (const n of chapters.flatMap((c) => c.nodes))
      if (n.challenge?.kind === "single") for (const o of n.challenge.options) expect(checkSingle(n.challenge, o.id).feedback.length).toBeGreaterThan(20);
  });
});

describe("timeline question", () => {
  const q = node(vijaya, "timelines").challenge as TimelineChallenge;
  const place = (...ids: string[]) => ids.map((id) => ({ id, lane: q.items.find((i) => i.id === id)!.lane }));
  it("accepts both orders of the two chronicles, whose dates overlap", () => {
    expect(checkTimeline(q, place("cave", "arrival", "dipavamsa", "mahavamsa")).correct).toBe(true);
    expect(checkTimeline(q, place("cave", "arrival", "mahavamsa", "dipavamsa")).correct).toBe(true);
  });
  it("explains a wrong order, a wrong clock and an empty clock", () => {
    expect(checkTimeline(q, place("arrival", "cave", "dipavamsa", "mahavamsa"))).toMatchObject({ correct: false, conflicts: [["arrival", "cave"]] });
    const p = place("cave", "arrival", "dipavamsa", "mahavamsa");
    expect(checkTimeline(q, [{ ...p[0], lane: "text" }, ...p.slice(1)])).toMatchObject({ correct: false, wrongLane: ["cave"] });
    expect(checkTimeline(q, [{ ...p[0], lane: null }, ...p.slice(1)])).toMatchObject({ correct: false, unplaced: ["cave"] });
  });
  it("does not accept a partial answer", () => expect(checkTimeline(q, place("cave", "arrival")).correct).toBe(false));
});

describe("saved progress", () => {
  const good = run(vijaya, startProgress(vijaya), choose("yes"));
  it("comes back exactly as it was saved", () => expect(restoreProgress(vijaya, JSON.parse(JSON.stringify(good)))).toEqual({ status: "ok", progress: good }));
  it("is not reused after the chapter changes", () => expect(restoreProgress({ ...vijaya, version: 2 }, good)).toEqual({ status: "outdated" }));
  it.each([null, "x", {}, { ...good, current: "gone" }, { ...good, visited: ["archive"] }, { ...good, visited: null }, { ...good, attempts: null }, { ...good, earned: ["king"] }])("ignores damaged data %#", (raw) =>
    expect(restoreProgress(vijaya, raw)).toEqual({ status: "none" }),
  );
});
