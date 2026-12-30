import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { answer, cueAt, cuesOf, current, END, finish, nextCue, present, restore, see, sort, start, tell, type State } from "../src/mission";
import { cleanSensitivity, isCaptureJump, Look, sensitivityRange, tilt } from "../src/look";
import { loadSettings, saveSettings } from "../src/save";
import { percentile, summary } from "../src/stats";
import { hall, inPond, shoreHeight, tooDeep } from "../src/shoreline";
import { makeHeight } from "../src/terrain";
import type { MissionFile, TerrainFile } from "../src/types";
import { checkOrder, join, library } from "../scripts/build-content.mjs";

const file = (n: string) => readFileSync(new URL(n, import.meta.url));
const mission = (id: string): MissionFile => JSON.parse(file(`../public/data/${id}.json`).toString());
const archive = mission("archive-tutorial");
const cave = mission("fa-hien-lena");
const vijaya = mission("vijaya");
const terrain: TerrainFile = JSON.parse(file("../public/assets/terrain.json").toString());
const bin = file("../public/assets/terrain.bin");
const land = makeHeight(terrain, new Uint16Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length)));
const source = (id: string) => JSON.parse(file(`../missions/${id}.json`).toString());

/** Plays to a step the short way. */
function until(m: MissionFile, id: string): State {
  let s = start(m);
  for (let i = 0; i < 40 && s.step !== id; i++) {
    const step = current(m, s)!;
    if (step.kind === "inspect") for (const e of step.items) s = see(m, s, e);
    else if (step.kind === "sort") s = sort(m, s, Object.fromEntries(step.items.map((x) => [x.evidence, x.label]))).state;
    else if (step.kind === "question") s = answer(m, s, step.question.options.find((o) => o.correct)!.id).state;
    else if (step.kind === "tell") s = tell(m, s, step.telling);
    else s = finish(m, s, step.id);
  }
  return s;
}

describe("mission", () => {
  it("can be finished, one step at a time", () => {
    for (const m of [archive, cave, vijaya]) expect(until(m, END).step).toBe(END);
  });
  it("only finishes the current step", () => {
    const s = start(cave);
    expect(finish(cave, s, "welcome")).toBe(s);
    expect(finish(cave, until(cave, END), END).step).toBe(END);
  });
  it("needs every piece of evidence, and counts each once", () => {
    let s = until(cave, "finds");
    s = see(cave, s, "charcoal");
    expect(see(cave, s, "charcoal")).toBe(s);
    expect(see(cave, s, "nothing")).toBe(s);
    s = see(cave, s, "bones");
    expect(s.step).toBe("finds");
    expect(see(cave, s, "tools").step).toBe("doubt");
  });
  it("lets a wrong answer be tried again", () => {
    const s = answer(cave, until(cave, "entry"), "names").state;
    expect(s).toMatchObject({ step: "entry", attempts: { entry: 1 } });
    expect(answer(cave, s, "hunters").state).toMatchObject({ step: END, attempts: { entry: 2 } });
  });
  it("says which objects are sorted wrongly, and counts an empty place as wrong", () => {
    const s = until(archive, "sort");
    expect(sort(archive, s, { leaf: "text", drawing: "text" }).wrong).toEqual(["drawing", "map"]);
    expect(sort(archive, s, { leaf: "text", drawing: "ground", map: "open" })).toMatchObject({ wrong: [], state: { step: "send" } });
  });
  it("keeps a good save and starts again from a broken or older one", () => {
    const s: State = { ...until(cave, "doubt"), at: [1, 2, 90] };
    expect(restore(cave, JSON.parse(JSON.stringify(s)))).toEqual(s);
    for (const bad of [null, 3, {}, { ...s, version: 1 }, { ...s, revision: 99 }, { ...s, step: "gone" }, { ...s, seen: ["gone"] }, { ...s, at: [1, 2] }, { ...s, at: [1, null, 3] }, { ...s, attempts: { a: "x" } }]) expect(restore(cave, bad)).toEqual(start(cave));
  });
});

describe("two tellings", () => {
  const at = (id: string) => vijaya.evidence.find((e) => e.id === id)!;
  it("start with the first, and change when asked", () => {
    expect(start(vijaya).telling).toBe("mahavamsa");
    expect(start(cave)).not.toHaveProperty("telling");
    const s = until(vijaya, "switch");
    expect(tell(vijaya, s, "mahavamsa")).toBe(s);
    expect(tell(vijaya, s, "dipavamsa")).toMatchObject({ step: "changes", telling: "dipavamsa" });
    expect(() => tell(vijaya, s, "other")).toThrow("Unknown telling");
  });
  it("can be changed back later without losing a step or a find", () => {
    const s = see(vijaya, until(vijaya, "changes"), "pond");
    expect(tell(vijaya, s, "mahavamsa")).toMatchObject({ step: "changes", telling: "mahavamsa", seen: s.seen });
  });
  it("show Kuvaṇṇā only in the Mahāvaṃsa, and the reddened hands in both", () => {
    const m = start(vijaya);
    const d = tell(vijaya, m, "dipavamsa");
    const she = vijaya.people.find((p) => p.id === "kuvanna")!;
    expect([present(m, she), present(d, she)]).toEqual([true, false]);
    expect([present(m, at("hands")), present(d, at("hands"))]).toEqual([true, true]);
    expect([present(m, at("harbours")), present(d, at("harbours"))]).toEqual([false, true]);
  });
  it("are kept in a save, and a save with an unknown one starts again", () => {
    const s = until(vijaya, "sort");
    expect(restore(vijaya, JSON.parse(JSON.stringify(s)))).toEqual(s);
    expect(restore(vijaya, { ...s, telling: "x" })).toEqual(start(vijaya));
    expect(restore(vijaya, { ...s, telling: undefined })).toEqual(start(vijaya));
    expect(restore(cave, { ...start(cave), telling: "mahavamsa" })).toEqual(start(cave));
  });
  it("are checked when the mission is built", () => {
    const broken = (change: (m: ReturnType<typeof source>) => void) => () => { const m = source("vijaya"); change(m); join(m); };
    const step = (m: ReturnType<typeof source>, id: string) => m.steps.find((s: { id: string }) => s.id === id);
    expect(broken(() => {})).not.toThrow();
    expect(broken((m) => { m.people[0].telling = "x"; })).toThrow("unknown telling x");
    expect(broken((m) => { step(m, "switch").telling = "x"; })).toThrow("unknown telling x");
    expect(broken((m) => { step(m, "landing").items.push("pond"); })).toThrow("pond is not there");
    expect(broken((m) => { step(m, "last").person = "kuvanna"; })).toThrow("kuvanna is not there");
    expect(broken((m) => { step(m, "men").person = "follower-2"; })).toThrow("silent");
    expect(broken((m) => { m.soon = "vijaya"; })).toThrow("still to come");
  });
});

describe("the Vijaya mission", () => {
  it("needs no other mission and names the next king", () => {
    expect(vijaya).toMatchObject({ optional: false, next: null, soon: "Panduvasudeva", chapter: { id: "vijaya-kuveni" } });
    expect([archive, cave].every((m) => m.next !== "vijaya")).toBe(true);
  });
  it("teaches looking, walking and running before anything else", () => expect(vijaya.steps.slice(0, 3).map((s) => s.kind)).toEqual(["look", "move", "run"]));
  it("shows the seal as an empty frame, disputed and without its original publications", () => {
    const seal = vijaya.evidence.find((e) => e.id === "seal")!;
    expect(seal.empty).toMatch(/not been obtained/);
    expect(seal.claimIds.map((id) => vijaya.claims[id].assessment)).toEqual(["contested", "contested", "uncertain"]);
  });
  it("marks everyone from the story as a figure, and does not pretend to have voices", () => {
    expect(vijaya.people.filter((p) => !p.figure).map((p) => p.id)).toEqual(["guide"]);
    for (const s of vijaya.steps) if (s.kind === "talk") { expect(s.audio).toBeUndefined(); for (const l of s.lines) expect(l.si).toBeTruthy(); }
  });
  it("puts everybody and everything on dry ground, in reach", () => {
    for (const p of [vijaya.spawn, ...vijaya.people, ...vijaya.props, ...vijaya.evidence]) { expect(tooDeep(p.x, p.z), JSON.stringify(p)).toBe(false); expect(Math.hypot(p.x, p.z)).toBeLessThan(62); }
    for (const e of vijaya.evidence) { const up = e.y - shoreHeight(e.x, e.z); expect(up, e.id).toBeGreaterThan(0.3); expect(up, e.id).toBeLessThan(1.7); }
    expect(Math.abs(vijaya.tellings!.stand.y - shoreHeight(hall.x, hall.z) - 1.05)).toBeLessThan(0.02);
  });
  it("stops the player at the sea, the lagoon and the pond", () => {
    for (const [x, z] of [[-12, 0], [32, 43], [45, -16]]) expect(tooDeep(x, z)).toBe(true);
    expect(inPond(38.2, -14)).toBeGreaterThan(1.2);
  });
});

describe("captions", () => {
  const cues = cuesOf([[200, 3800], [4200, 9400], [9800, 13800]].map(([startMs, endMs], i) => ({ en: `Line ${i + 1}`, si: "", claimIds: [], startMs, endMs })));
  it("follow the recording's times, with gaps between lines", () => {
    expect(cueAt(cues, 0)).toBeNull();
    expect(cueAt(cues, 200)).toBe(cues[0]);
    expect(cueAt(cues, 3800)).toBeNull();
    expect(cueAt(cues, 13799)).toBe(cues[2]);
  });
  it("jump to the next line, and to the end after the last", () => {
    expect(nextCue(cues, 300)).toBe(cues[1].startMs);
    expect(nextCue(cues, 10000)).toBe(cues[2].endMs);
  });
  it("give unrecorded lines enough time, longer for longer lines", () => {
    const made = cuesOf([{ en: "Yes.", si: "", claimIds: [] }, { en: "x".repeat(100), si: "", claimIds: [] }]);
    expect(made[0].endMs - made[0].startMs).toBeGreaterThanOrEqual(2600);
    expect(made[1].endMs - made[1].startMs).toBeGreaterThan(7000);
    expect(made[1].startMs).toBeGreaterThan(made[0].endMs);
  });
});

describe("mission files", () => {
  it("carry the website's claims word for word", () => {
    for (const m of [archive, cave, vijaya]) for (const [id, c] of Object.entries(m.claims)) expect(library.claims.find((x: { id: string }) => x.id === id)).toMatchObject({ statement: c.statement, assessment: c.assessment, limitations: c.limitations });
  });
  it("are refused when something is wrong", () => {
    const broken = (change: (m: ReturnType<typeof source>) => void) => () => { const m = source("fa-hien-lena"); change(m); join(m); };
    expect(broken(() => {})).not.toThrow();
    expect(broken((m) => { m.evidence[0].claimIds = ["made-up"]; })).toThrow("unknown claim made-up");
    expect(broken((m) => { m.evidence[0].claimIds = []; })).toThrow("has no claim");
    expect(broken((m) => { m.steps[2].items.push("ghost"); })).toThrow("unknown evidence ghost");
    expect(broken((m) => { m.steps[1].person = "king"; })).toThrow("unknown person king");
    expect(broken((m) => { m.steps[1].id = m.steps[0].id; })).toThrow("share an id");
    expect(broken((m) => { m.steps[1].lines[1].startMs = 0; })).toThrow("wrong times");
  });
  it("may not lead in a circle", () => {
    expect(() => checkOrder([{ id: "a", next: "b" }, { id: "b", next: "a" }])).toThrow("leads back");
    expect(() => checkOrder([{ id: "a", next: "b" }])).toThrow("unknown b");
  });
});

describe("land", () => {
  it("is level where people walk in the shelter", () => {
    for (const p of [...cave.people, ...cave.props, ...cave.evidence]) expect(Math.abs(land.height(p.x, p.z))).toBeLessThan(0.3);
  });
  it("matches the survey away from the shelter", () => {
    for (const [x, z] of [[300, 200], [-400, 300], [100, -500]]) expect(Math.abs(land.height(x, z) - (land.survey(x, z) - land.floor))).toBeLessThan(0.25);
  });
  it("rises behind the cliff", () => expect(land.height(-30, 0)).toBeGreaterThan(20));
});

describe("speed numbers", () => {
  it("are right for a known set", () => {
    const list = Array.from({ length: 100 }, (_, i) => i + 1);
    expect(percentile(list, 0.95)).toBe(95);
    expect(percentile([5], 0.5)).toBe(5);
    expect(percentile([], 0.5)).toBeNaN();
    expect(summary([10, 10, 20])).toMatchObject({ frames: 3, averageFps: 75, medianMs: 10, worstMs: 20 });
  });
});

describe("mouse", () => {
  const after = (frames: number, sensitivity = 1, dx = 300, dy = 0, invert = false) => {
    const v = new Look();
    for (let i = 0; i < frames; i++) { v.mouse(dx / frames, dy / frames, sensitivity, invert); v.update(1 / frames); }
    v.update(1);
    return v;
  };
  it("turns by distance, the same on slow and fast computers", () => {
    expect(after(10).yaw).toBeCloseTo(after(240).yaw, 6);
    expect(after(30).yaw).toBeCloseTo(-0.66, 6);
    expect(after(30, 2).yaw).toBeCloseTo(2 * after(30, 1).yaw, 6);
  });
  it("reaches nearly all of a turn within a twentieth of a second", () => {
    const v = new Look();
    v.mouse(300, 0, 1, false);
    v.update(0.05);
    expect(v.yaw / -0.66).toBeGreaterThan(0.9);
  });
  it("cannot tilt over, and can be inverted", () => {
    expect(after(10, 3, 0, 1e6).pitch).toBeCloseTo(tilt.max);
    expect(after(10, 3, 0, -1e6).pitch).toBeCloseTo(tilt.min);
    expect(after(10, 3, 0, 1e6, true).pitch).toBeCloseTo(tilt.min);
    expect(tilt.max).toBeLessThan(Math.PI / 2);
    expect(tilt.min).toBeGreaterThan(-Math.PI / 2);
  });
  it("drops movement that is still on its way when something opens", () => {
    const v = new Look();
    v.mouse(300, 100, 1, false);
    v.stop();
    v.update(1);
    expect([v.yaw, v.pitch]).toEqual([0, 0.12]);
  });
  it("ignores a jump only just after the mouse is captured", () => {
    expect(isCaptureJump(800, 0, 20)).toBe(true);
    expect(isCaptureJump(20, 5, 20)).toBe(false);
    expect(isCaptureJump(800, 0, 1000)).toBe(false);
  });
  it("keeps the setting on this device, within its limits", () => {
    const store = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) });
    expect(loadSettings()).toMatchObject({ sensitivity: 1, invert: false });
    saveSettings({ ...loadSettings(), sensitivity: 1.7, invert: true });
    expect(loadSettings()).toMatchObject({ sensitivity: 1.7, invert: true });
    for (const [bad, good] of [[99, sensitivityRange.max], [-1, sensitivityRange.min], ["2", 1], [null, 1], [NaN, 1]]) expect(cleanSensitivity(bad)).toBe(good);
    vi.unstubAllGlobals();
  });
});

describe("voices", () => {
  it("every talk in the two older missions has a recording that ships, and a caption from start to end", () => {
    const shipped = readdirSync(new URL("../public/assets/", import.meta.url));
    for (const m of [archive, cave]) for (const s of m.steps) {
      if (s.kind !== "talk") continue;
      expect(shipped, `${m.id} ${s.id}`).toContain(s.audio);
      expect(s.lines[0].startMs).toBe(0);
      s.lines.forEach((l, i) => { expect(l.si).toBeTruthy(); if (i) expect(l.startMs).toBe(s.lines[i - 1].endMs); });
    }
  });
});

describe("asset list", () => {
  it("covers every shipped asset, with its source, rights and exact contents", () => {
    const root = new URL("../../", import.meta.url);
    const { assets } = JSON.parse(readFileSync(new URL("assets-source/manifest.json", root), "utf8"));
    const listed = assets.flatMap((a: { files: { path: string }[] }) => a.files) as { path: string; sha256: string }[];
    const shipped = readdirSync(new URL("../public/assets/", import.meta.url)).filter((f) => f !== "assets.json");
    expect(listed.map((f) => f.path.split("/").pop()).sort()).toEqual(shipped.sort());
    for (const f of listed) expect(createHash("sha256").update(readFileSync(new URL(f.path, root))).digest("hex"), f.path).toBe(f.sha256);
    for (const a of assets) for (const k of ["rights", "source", "reconstruction", "approval"]) expect(a[k], a.id + k).toBeTruthy();
  });
});
