import { createHash } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { landHeight } from "../src/ground";
import { cleanSensitivity, isCaptureJump, Look, sensitivityRange, tilt } from "../src/look";
import { built, current, END, finish, lengthOf, lineAt, moodAt, peopleAt, readingTime, restore, shotAt, start, take, wanted, type State } from "../src/mission";
import { clean, empty, Store } from "../src/save";
import { percentile, summary } from "../src/stats";
import { Talk } from "../src/talk";
import type { Line, Listed, MissionFile } from "../src/types";
import { nextWave, sail, sailed, seaHeight, setSail, none, towardsShore, voyageFrom } from "../src/waves";

const file = (n: string) => readFileSync(new URL(n, import.meta.url));
const json = (n: string) => JSON.parse(file(n).toString());
const room: MissionFile = json("../public/data/library.json");
const landing: MissionFile = json("../public/data/vijaya-1.json");
const [forest, city, villages, last]: MissionFile[] = [2, 3, 4, 5].map((n) => json(`../public/data/vijaya-${n}.json`));
const all = [room, landing, forest, city, villages, last];
const lines = (m: MissionFile): Line[] => [...m.scenes.flatMap((s) => s.lines), ...m.steps.flatMap((s) => [...(s.say ?? []), ...(s.after ?? []), ...(s.hint?.line ? [s.hint.line] : []), ...("says" in s ? Object.values(s.says).flat() : []), ...("wrong" in s ? s.wrong : []), ...("caught" in s && s.caught ? [s.caught] : [])]), ...m.things.flatMap((t) => t.card?.after ?? [])];
const listed: Listed[] = json("../public/data/missions.json").missions;

/** Plays to a step the short way. */
function until(m: MissionFile, id: string): State {
  let s = start(m);
  for (let i = 0; i < 60 && s.step !== id; i++) {
    const step = current(m, s)!;
    const [first] = wanted(m, s);
    const next = step.kind === "pick" ? step.right : first;
    s = next ? take(m, s, next) : finish(m, s, step.id);
  }
  expect(s.step).toBe(id);
  return s;
}
const box = (first?: string) => { const v = new Map(first === undefined ? [] : [["seehaladeepa:save", first]]); return { getItem: (k: string) => v.get(k) ?? null, setItem: (k: string, x: string) => void v.set(k, x) }; };

describe("mission rules", () => {
  it("lead from the first step to the end", () => { for (const m of all) until(m, END); });
  it("change nothing for a step or a thing that is not wanted now", () => {
    const s = start(landing);
    expect(finish(landing, s, "books")).toBe(s);
    expect(take(landing, s, "rope")).toBe(s);
    const g = until(landing, "gather");
    const one = take(landing, g, "rope");
    expect(take(landing, one, "rope")).toBe(one);
  });
  it("accept both camp places, and remember the choice", () => {
    for (const c of ["camp-trees", "camp-rock"]) expect(take(landing, until(landing, "place"), c)).toMatchObject({ step: "build", choice: c });
  });
  it("build the camp from the poles up", () => {
    const s = until(landing, "build");
    expect(take(landing, s, "shelter_3")).toBe(s);
    expect(built(landing, take(landing, s, "shelter_1"))).toEqual(["shelter_1"]);
    expect(built(landing, until(landing, "dog"))).toHaveLength(3);
  });
  it("wait until helped men have reached the shade", () => {
    let s = until(landing, "help");
    for (const m of wanted(landing, s)) s = take(landing, s, m);
    expect(s.step).toBe("help");
    expect(wanted(landing, s)).toEqual([]);
  });
  it("keep a good checkpoint and start again from a broken one", () => {
    const s: State = { ...until(landing, "build"), at: [1, 2, 90] };
    expect(restore(landing, JSON.parse(JSON.stringify(s)))).toEqual(s);
    for (const bad of [null, 3, {}, { ...s, revision: 99 }, { ...s, mission: "x" }, { ...s, step: "gone" }, { ...s, got: 4 }, { ...s, choice: "gone" }, { ...s, choice: null }, { ...s, at: [1, 2] }, { ...s, at: [1, null, 3] }]) expect(restore(landing, bad)).toEqual(start(landing));
  });
  it("know where everyone is, and the light, at any step", () => {
    expect(moodAt(landing, "gather")).toBe("clear");
    expect(moodAt(landing, "holy-man")).toBe("evening");
    for (const s of landing.steps) for (const id of Object.keys(peopleAt(landing, s.id))) expect(landing.people.map((p) => p.id)).toContain(id);
  });
});

describe("the steps of Parts 2 to 5", () => {
  it("start the row again after a wrong thread, and show the tracks one by one", () => {
    let s = until(forest, "threads");
    s = take(forest, s, "hank-red");
    expect(take(forest, s, "hank-gold")).toMatchObject({ step: "threads", got: [] });
    const t = until(forest, "tracks");
    expect(wanted(forest, t)).toEqual(["prints-1"]);
    expect(take(forest, t, "flute")).toBe(t);
  });
  it("stay when the wrong tunnel or place is picked, and go on with the right one", () => {
    const s = until(forest, "listen");
    expect(take(forest, s, "tunnel-left").step).toBe("listen");
    expect(take(forest, s, "tunnel-right").step).toBe("stones");
    const t = until(villages, "site");
    expect(take(villages, t, "site-marsh").step).toBe("site");
    expect(take(villages, t, "site-river").step).toBe("timber");
  });
  it("open the stone door only when all pictures stand upright, also after a turn too many", () => {
    let s = until(forest, "stones");
    for (const id of ["disc-fish", "disc-fish", "disc-lotus", "disc-lotus", "disc-bird", "disc-bird", "disc-bird"]) s = take(forest, s, id);
    expect(s.step).toBe("stones");
    for (let i = 0; i < 3; i++) s = take(forest, s, "disc-fish");
    expect(s.step).toBe("found");
  });
  it("accept any three places for the men", () => {
    let s = until(city, "places");
    for (const id of ["at-tree", "at-leaves", "at-rock"]) s = take(city, s, id);
    expect(s.step).toBe("signal");
  });
  it("follow each other to the end of the story", () => {
    expect(all.map((m) => m.next)).toEqual(["vijaya-1", "vijaya-2", "vijaya-3", "vijaya-4", "vijaya-5", null]);
    expect(last.done.last).toBeTruthy();
  });
});

describe("story scenes", () => {
  const scenes = all.flatMap((m) => m.scenes);
  it("have the length that was asked for", () => {
    const seconds = Object.fromEntries(scenes.map((s) => [s.id, lengthOf(s)]));
    expect(seconds.exile).toBeGreaterThanOrEqual(20);
    expect(seconds.exile).toBeLessThanOrEqual(40);
    expect(seconds.dog).toBeGreaterThanOrEqual(15);
    expect(seconds.dog).toBeLessThanOrEqual(30);
    for (const m of [forest, city, villages, last]) for (const s of m.scenes) { expect(lengthOf(s), s.id).toBeGreaterThanOrEqual(15); expect(lengthOf(s), s.id).toBeLessThanOrEqual(40); }
  });
  it("show every line long enough to read", () => {
    for (const s of scenes) for (const [i, l] of s.lines.entries()) {
      const end = s.lines[i + 1]?.at ?? lengthOf(s);
      expect(end - l.at, `${s.id}: ${l.en}`).toBeGreaterThanOrEqual(readingTime(l) / 1000 - 0.6);
      expect(lineAt(s, l.at + 0.1)).toBe(l);
    }
  });
  it("leave every voice the time to finish", () => {
    for (const s of scenes) for (const [i, l] of s.lines.entries()) expect(l.at + l.seconds!, `${s.id}: ${l.en}`).toBeLessThan((s.lines[i + 1]?.at ?? lengthOf(s)) - 0.15);
  });
  it("move through every picture in turn", () => {
    for (const s of scenes) {
      expect(shotAt(s, 0)).toMatchObject({ index: 0, share: 0 });
      expect(shotAt(s, lengthOf(s) + 5)).toMatchObject({ index: s.shots.length - 1, share: 1 });
    }
  });
});

describe("history", () => {
  it("lets a line wait for its recording, but not for ever", () => {
    const talk = new Talk();
    talk.add([landing.scenes[0].lines[0]]);
    talk.update(12, true); // The caption alone would be over by now
    expect(talk.now).not.toBeNull();
    talk.update(12, true);
    expect(talk.now).toBeNull();
  });
  it("marks every line, and names a source for everything that is not invented", () => {
    for (const m of all) for (const l of lines(m)) {
      expect(["source", "simplified", "invented"]).toContain(l.mark);
      if (l.mark !== "invented") expect(l.claimIds.length, l.en).toBeGreaterThan(0);
      for (const c of l.claimIds) expect(m.claims[c], c).toBeDefined();
      expect(l.si).toMatch(/[\u0D80-\u0DFF]/);
    }
  });
  it("never cites the Sihalavatthu for Vijaya", () => { expect(JSON.stringify(all.slice(1))).not.toMatch(/s[iī]ha[lḷ]avatthu/i); });
  it("keeps the owner's lines word for word", () => {
    const said = all.flatMap(lines).map((l) => `${l.si} | ${l.en}`);
    for (const l of [
      "අඩි පාරවල් වතුර ළඟට යනවා. ඒත් ආපහු ආපු එකක්වත් නෑ. | The footprints go to the water. But none come back.",
      "කුමාරයාණෙනි! අපි මෙතන! පොළොව යට! | My prince! We are here! Under the ground!",
      "මගේ පිරිස මට ආපහු දෙන්න. | Give me back my people.",
      "මම පොරොන්දු වෙනවා. ඔබේ පිරිස නිදහස් කරන්නම්. | I give you my word. I will free your people.",
      "මගේ හඬ අහගෙන එන්න. පරිස්සමෙන්. | Follow my voice. Carefully.",
      "විජයට බලය ලැබුණා. ඒත් එදා රෑ බොහෝ අයට ජීවිත අහිමි වුණා. | Vijaya gained power. But many people lost their lives that night.",
      "විජයට උදව් කරපු කුවේණියට යන්න සිද්ධ වුණා. මේක කතාවේ දුක්බරම කොටසක්. | Kuveni, who had helped Vijaya, had to leave. This is one of the saddest parts of the story.",
      "මට දැන් වයසයි. මේ රට බලාගන්න කෙනෙක් ඕනේ. මගේ සහෝදරයාට පණිවිඩයක් යවන්න. | I am old now. Someone must care for this land. Send a message to my brother.",
      "වැරදි කරපු කුමාරයෙක්, සාමයෙන් රට පාලනය කරපු රජෙක් වුණා කියලා මහාවංශයේ සඳහන් වෙනවා. | The Mahavamsa says that a prince who did wrong became a king who ruled in peace.",
    ]) expect(said).toContain(l);
  });
  it("leaves the cave out of the game", () => { expect(JSON.stringify([listed, all])).not.toMatch(/fa-?hien/i); });
});

describe("the save", () => {
  it("starts empty, and keeps finished missions when one is played again", () => {
    const s = new Store(box());
    expect(s.started).toBe(false);
    expect(s.next(listed)?.id).toBe("library");
    s.keep({ ...start(room), step: END });
    expect(s.next(listed)?.id).toBe("vijaya-1");
    s.again("library");
    s.keep(start(room));
    expect(s.isDone("library")).toBe(true);
    expect(s.isOpen(listed, "vijaya-1")).toBe(true);
  });
  it("opens a part only after the one before it", () => { expect(new Store(box()).isOpen(listed, "vijaya-1")).toBe(false); });
  it("survives damaged, odd and newer data", () => {
    expect(new Store(box("{no")).damaged).toBe(true);
    for (const raw of [null, 5, [], { version: 2 }, { version: 1, done: "x", checkpoints: [], books: [1, "a", "a"], settings: { volume: 9 } }]) {
      const s = clean(raw);
      expect(s.version).toBe(1);
      expect(s.done).toEqual([]);
      expect(s.settings.volume).toBe(0.8);
    }
    expect(clean({ version: 1, books: [1, "a", "a"] }).books).toEqual(["a"]);
  });
  it("says so when the browser refuses, and goes on", () => {
    const no = () => { throw new Error("blocked"); };
    for (const b of [null, { getItem: no, setItem: no }]) { const s = new Store(b); expect(s.working).toBe(false); expect(s.add("books", "x")).toBe(true); expect(s.save.books).toEqual(["x"]); }
  });
  it("forgets the journey but not the settings", () => {
    const s = new Store(box(JSON.stringify({ ...empty(), done: ["library"], settings: { invert: true } })));
    s.reset();
    expect([s.save.done, s.save.settings.invert]).toEqual([[], true]);
  });
});

describe("the ship", () => {
  const voyage = (steer: (v: ReturnType<typeof setSail>) => number) => { const v = setSail(); let t = 0; while (!sailed(v) && t < 400) { sail(v, steer(v), 1 / 30); t += 1 / 30; } return { v, t }; };
  it("meets every wave when the player steers well", () => {
    const { v, t } = voyage((s) => { const off = (nextWave(s) ?? towardsShore(s)) - s.heading; return Math.abs(off) < 0.05 ? 0 : Math.sign(off); });
    expect(v.met).toBe(4);
    expect(t).toBeLessThan(70);
  });
  it("arrives even when nobody steers, or steers badly", () => {
    for (const s of [0, 1, -1]) { const { v, t } = voyage(() => s); expect(sailed(v)).toBe(true); expect(t).toBeLessThan(400); }
  });
  it("starts far out, on a sea of sensible height", () => {
    expect(voyageFrom.x).toBeLessThan(voyageFrom.end);
    for (let i = 0; i < 200; i++) expect(Math.abs(seaHeight(i * 3, i * 7, i, 1, none))).toBeLessThan(1.5);
  });
});

describe("the ground", () => {
  it("is dry and walkable wherever the player has something to do", () => {
    for (const t of landing.things) if (t.id !== "stream") expect(landHeight(t.x, t.z), t.id).toBeGreaterThan(0.1);
  });
});

describe("spoken lines", () => {
  const line = (en: string): Line => ({ who: "x", si: "", en, mark: "invented", claimIds: [] });
  it("follow each other, can be skipped, and are dropped when their step is over", () => {
    const t = new Talk();
    t.add([line("a"), line("b"), line("c")], "old");
    expect(t.now?.en).toBe("a");
    t.next();
    expect(t.now?.en).toBe("b");
    t.drop("old");
    t.next();
    expect(t.now).toBeNull();
  });
  it("wait for a recording that is still running", () => {
    const t = new Talk();
    t.add([line("a")]);
    t.update(10, true);
    expect(t.now?.en).toBe("a");
    t.update(0.1, false);
    expect(t.now).toBeNull();
  });
});

describe("mouse", () => {
  it("turns the same way at any frame rate, and limits the tilt", () => {
    const a = new Look(), b = new Look();
    a.mouse(300, 0, 1, false); a.update(0.2);
    for (let i = 0; i < 30; i++) { b.mouse(10, 0, 1, false); b.update(1 / 144); }
    b.update(0.2);
    expect(a.yaw).toBeCloseTo(b.yaw, 2);
    a.mouse(0, 1e5, 1, false); a.update(1);
    expect(a.pitch).toBeCloseTo(tilt.max, 3);
    const c = new Look(); c.mouse(0, 50, 1, true); c.update(1);
    expect(c.pitch).toBeLessThan(0.12);
  });
  it("ignores the jump after the mouse is captured, and odd settings", () => {
    expect([isCaptureJump(400, 0, 50), isCaptureJump(400, 0, 900), isCaptureJump(5, 5, 50)]).toEqual([true, false, false]);
    expect([cleanSensitivity("x"), cleanSensitivity(99), cleanSensitivity(-1)]).toEqual([sensitivityRange.usual, sensitivityRange.max, sensitivityRange.min]);
  });
});

it("measures speed by the slow frames too", () => {
  expect(percentile([1, 2, 3, 100], 0.95)).toBe(100);
  expect(summary([10, 10, 30]).averageFps).toBeCloseTo(60, 0);
});

describe("shipped files", () => {
  const dir = new URL("../public/assets/", import.meta.url);
  const manifest = json("../../assets-source/manifest.json");
  it("are all listed with their size, hash, author and rights", () => {
    for (const name of readdirSync(dir)) {
      const a = manifest.assets.find((x: { files: { path: string }[] }) => x.files.some((f) => f.path === `game/public/assets/${name}`));
      expect(a, name).toBeDefined();
      const f = a.files.find((x: { path: string }) => x.path.endsWith(`/${name}`));
      expect(f.bytes, name).toBe(statSync(new URL(name, dir)).size);
      expect(f.sha256, name).toBe(createHash("sha256").update(readFileSync(new URL(name, dir))).digest("hex"));
      for (const k of ["source", "author", "rights"]) expect(a[k], `${name} ${k}`).toBeTruthy();
    }
  });
  it("give every line its recording, and nothing else", () => {
    const voices = json("../voices.json") as Record<string, { bytes: number; sha256: string }>;
    const folder = new URL("../public/voice/", import.meta.url);
    const used = new Set(all.flatMap(lines).map((l) => { expect(l.audio, l.si).toBeDefined(); return l.audio!; }));
    expect(readdirSync(folder).sort()).toEqual([...used].sort());
    expect(Object.keys(voices).map((k) => `${k}.m4a`).sort()).toEqual([...used].sort());
    for (const [k, v] of Object.entries(voices)) expect(createHash("sha256").update(readFileSync(new URL(`${k}.m4a`, folder))).digest("hex"), k).toBe(v.sha256);
    expect(manifest.assets.find((a: { id: string }) => a.id === "sinhala-voice")).toMatchObject({ index: "game/voices.json" });
  });
  it("draw the island once, where it lies on the map", () => {
    const { land, island } = json("../public/data/map.json");
    expect(land.split(/(?=M)/)).toContain(island);
  });

  it("keep every part under 15 MB", () => {
    const files = file("../src/files.ts").toString();
    for (const [, region, list] of files.matchAll(/^  (\w+): \[(.*)\],$/gm)) {
      const size = [...list.matchAll(/"([\w.]+\.glb)"/g)].reduce((a, [, n]) => a + statSync(new URL(n, dir)).size, 0);
      expect(size, region).toBeGreaterThan(1e5);
      expect(size, region).toBeLessThan(15e6);
    }
  });
});
