import { describe, expect, it } from "vitest";
import { campaign, chapters } from "@/content";
import en from "@/content/messages/en.json";
import si from "@/content/messages/si.json";
import ta from "@/content/messages/ta.json";
import { campaignErrors, missionRefs, missionStates, nextMission } from "@/domain/campaign";
import { fold, search, type SearchEntry } from "@/domain/search";
import { readBasePath } from "@/lib/base-path.mjs";

const flat = (o: object, at = ""): [string, string][] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? flat(v, `${at}${k}.`) : [[at + k, v] as [string, string]]));
const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();

describe("translations", () => {
  it.each([["si", si, /[\u0d80-\u0dff]/], ["ta", ta, /[\u0b80-\u0bff]/]] as const)("%s has every message, the same slots and its own script", (_, messages, script) => {
    const base = new Map(flat(en));
    const own = new Map(flat(messages));
    expect([...own.keys()].sort()).toEqual([...base.keys()].sort());
    for (const [k, v] of own) expect(slots(v), k).toEqual(slots(base.get(k)!));
    expect([...own.values()].filter((v) => script.test(v)).length / own.size).toBeGreaterThan(0.95);
  });
});

describe("campaign", () => {
  const refs = missionRefs(campaign, chapters);
  const [intro, vijaya] = refs;
  // More main missions will follow. These stand in for them.
  const kings = [vijaya, { id: "next-king", version: 1, optional: false }];
  const [first, second] = kings;
  const ids = chapters.map((c) => c.id);
  it("matches the released chapters", () => {
    expect(campaignErrors(campaign, ids)).toEqual([]);
    expect(campaignErrors(campaign, ["other"]).length).toBeGreaterThan(0);
    expect(refs.map((r) => r.id)).toEqual(ids);
  });
  it("lets a new player start with Vijaya, and never waits for the intro", () => {
    expect([intro.optional, vijaya.id, vijaya.optional]).toEqual([true, "vijaya-kuveni", false]);
    expect(missionStates(refs, {})).toEqual({ [intro.id]: "ready", [vijaya.id]: "ready" });
    expect(missionStates([kings[0], intro, kings[1]], { [first.id]: { completed: true } })[second.id]).toBe("ready");
    expect(missionStates([kings[0], intro, kings[1]], { [intro.id]: { completed: true } })).toMatchObject({ [intro.id]: "done", [second.id]: "locked" });
  });
  it("opens main missions in order", () => {
    expect(missionStates(kings, {})).toEqual({ [first.id]: "ready", [second.id]: "locked" });
    expect(missionStates(kings, { [first.id]: { version: first.version, visited: ["a", "b"] } })).toEqual({ [first.id]: "in-progress", [second.id]: "locked" });
    expect(missionStates(kings, { [first.id]: { completed: true } })).toEqual({ [first.id]: "done", [second.id]: "ready" });
  });
  it("opens everything in free explore and survives damaged data", () => {
    expect(missionStates(kings, {}, true)[second.id]).toBe("ready");
    expect(missionStates(kings, { [first.id]: "rubbish", [second.id]: null })).toEqual({ [first.id]: "ready", [second.id]: "locked" });
  });
  it("knows the next mission", () => {
    expect(nextMission(campaign, intro.id)?.id).toBe(vijaya.id);
    expect(nextMission(campaign, vijaya.id)).toBeNull();
  });
});

describe("search", () => {
  const entry = (title: string, aliases: string[], text = ""): SearchEntry => ({ href: title, kind: "article", title, aliases, text });
  const list = [entry("A cave", [], "mentions kuveni once"), entry("Vijaya and Kuveni", ["Kuvaṇṇā", "කුවේණි", "குவேனி"])];
  it("ignores case and Pāli marks but keeps Sinhala and Tamil signs", () => {
    expect(fold("Kuvaṇṇā")).toBe("kuvanna");
    expect(fold("කුවේණි")).toBe("කුවේණි");
    expect(fold("குவேனி")).toBe("குவேனி");
  });
  it.each(["kuvanna", "KUVAṆṆĀ", "කුවේණි", "குவேனி", "kuveni vijaya"])("finds the article for %s", (q) => expect(search(list, q)[0].title).toBe("Vijaya and Kuveni"));
  it("returns nothing for unknown words and everything for an empty box", () => {
    expect(search(list, "zzz")).toEqual([]);
    expect(search(list, "  ")).toEqual(list);
  });
});

describe("address settings", () => {
  it("accepts a path or nothing, and rejects mistakes", () => {
    expect(readBasePath(undefined)).toBe("");
    expect(readBasePath("/")).toBe("");
    expect(readBasePath("/seehaladeepa")).toBe("/seehaladeepa");
    for (const bad of ["seehaladeepa", "/seehaladeepa/", "https://example.org"]) expect(() => readBasePath(bad)).toThrow("BASE_PATH");
  });
});
