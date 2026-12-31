// Joins each mission with the website's claims and sources, and checks it. Nothing historical is typed twice.
// Writes public/data/. Runs before every build, test and dev start.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const web = "../../web/content/fixtures/";
export const library = { claims: read(`${web}claims.json`), passages: read(`${web}passages.json`), sources: read(`${web}sources.json`), campaign: read(`${web}campaign.json`) };
/** The recordings made by tools/audio/cut_lines.py, named after the speaker's model and the exact Sinhala words. A changed line has no recording until it is recorded again. */
const voices = existsSync(new URL("../voices.json", import.meta.url)) ? read("../voices.json") : {};
export const voiceOf = (model, si) => createHash("sha1").update(`${model}|${si}`).digest("hex").slice(0, 12);
const kinds = ["scene", "look", "move", "steer", "card", "open", "gather", "use", "help", "reach", "choose", "build", "find", "order", "pick", "turn", "meet", "trail", "post", "map"];
const marks = ["source", "simplified", "invented"];

/** Returns the finished mission, or throws a list of everything that is wrong with it. */
export function join(source, lib = library) {
  const errors = [];
  const check = (ok, text) => { if (!ok) errors.push(text); };
  const m = structuredClone(source);
  check(m.schemaVersion === 3, "schemaVersion must be 3");
  for (const [name, list] of [["step", m.steps], ["thing", m.things], ["person", m.people], ["scene", m.scenes], ["item", m.items]]) check(new Set(list.map((x) => x.id)).size === list.length, `two ${name} entries share an id`);
  const people = new Set(m.people.map((p) => p.id));
  const things = new Set(m.things.map((t) => t.id));
  const items = new Set(m.items.map((i) => i.id));
  check(people.has(m.player), `unknown player ${m.player}`);

  // Every line and scene says how far it follows the books, and names a claim unless it is invented.
  const marked = (x, where) => {
    check(marks.includes(x.mark), `${where}: no mark`);
    check(x.mark === "invented" || x.claimIds?.length, `${where}: marked ${x.mark} without a claim`);
  };
  const line = (l, where) => {
    marked(l, where);
    check(l.who === "narrator" || people.has(l.who), `${where}: unknown speaker ${l.who}`);
    check(l.en?.trim() && l.si?.trim(), `${where}: needs English and Sinhala`);
    check(/[\u0d80-\u0dff]/.test(l.si ?? ""), `${where}: the Sinhala is not Sinhala`);
    const key = voiceOf(m.people.find((p) => p.id === l.who)?.model ?? l.who, l.si);
    if (voices[key]) { l.audio = `${key}.m4a`; l.seconds = voices[key].seconds; }
  };
  const place = (p, where) => check(p === null || [p.x, p.z, p.heading].every(Number.isFinite), `${where}: needs x, z and heading`);

  for (const s of m.scenes) {
    marked(s, s.id);
    const length = s.shots.reduce((a, x) => a + x.seconds, 0);
    check(length >= 8 && length <= 40, `${s.id}: lasts ${length} seconds`);
    for (const x of s.shots) check(!x.on || x.on === "ship" || people.has(x.on), `${s.id}: camera on unknown ${x.on}`);
    let before = 0;
    for (const [i, l] of s.lines.entries()) { line(l, `${s.id} line ${i}`); check(l.at >= before && l.at < length, `${s.id} line ${i}: wrong time`); before = l.at; }
    for (const a of s.acts) check(!a.title || a.title.length === 2, `${s.id}: a title needs English and Sinhala`);
    for (const a of s.acts) check((!a.who || people.has(a.who)) && a.at <= length, `${s.id}: act at ${a.at} does not fit`);
    check(m.steps.some((x) => x.scene === s.id), `scene ${s.id} is never shown`);
  }
  for (const s of m.steps) {
    check(kinds.includes(s.kind), `${s.id}: unknown kind ${s.kind}`);
    check(s.goal, `${s.id}: no goal`);
    [...(s.say ?? []), ...(s.after ?? []), ...(s.hint?.line ? [s.hint.line] : [])].forEach((l, i) => line(l, `${s.id} line ${i}`));
    check(["scene", "card", "map"].includes(s.kind) || s.hint?.line || s.hint?.text, `${s.id}: no hint`);
    if (s.kind === "scene") check(m.scenes.some((x) => x.id === s.scene), `${s.id}: unknown scene ${s.scene}`);
    for (const t of [...(s.things ?? []), ...(s.thing ? [s.thing] : [])]) check(things.has(t), `${s.id}: unknown thing ${t}`);
    for (const t of m.things) for (const k of ["from", "until"]) check(!t[k] || m.steps.some((x) => x.id === t[k]), `${t.id}: unknown step ${t[k]}`);
    for (const p of s.men ?? []) check(people.has(p), `${s.id}: unknown person ${p}`);
    // Lines that belong to one thing or person of the step.
    for (const [id, says] of Object.entries(s.says ?? {})) { check((s.things ?? s.men ?? []).includes(id), `${s.id}: says something about ${id}, which is not in it`); says.forEach((l, i) => line(l, `${s.id} ${id} line ${i}`)); }
    if (["find", "meet"].includes(s.kind)) for (const id of s.things ?? s.men) check(s.says?.[id]?.length, `${s.id}: nothing is said about ${id}`);
    if (s.kind === "pick") { check(s.things.includes(s.right), `${s.id}: the right one is missing`); for (const id of s.things) check(s.says?.[id]?.length, `${s.id}: nothing is said about ${id}`); }
    if (s.kind === "order") { check(s.wrong?.length, `${s.id}: nothing is said about a mistake`); (s.wrong ?? []).forEach((l, i) => line(l, `${s.id} mistake ${i}`)); }
    if (s.kind === "turn") for (const id of s.things) check([1, 2, 3].includes(s.turns?.[id]), `${s.id}: ${id} needs 1 to 3 turns`);
    if (s.kind === "trail") { check(people.has(s.guide) && s.points.length > 1, `${s.id}: needs a guide and points`); for (const w of s.watchers ?? []) check(people.has(w.who), `${s.id}: unknown watcher ${w.who}`); check(!s.watchers || s.caught, `${s.id}: nothing is said when the player is seen`); if (s.caught) line(s.caught, `${s.id} caught`); }
    if (s.kind === "post") check(s.things.length > s.men.length, `${s.id}: needs more places than people`);
    if (s.kind === "build") check(s.verbs?.length === s.stages.length, `${s.id}: needs a verb for each stage`);
    if (s.kind === "map") check(s.path.length > 1 && s.marks.length && s.claimIds.length, `${s.id}: the map needs a path, marks and a claim`);
    if (s.view) check(s.view.seconds > 0 && s.view.from && s.view.look, `${s.id}: the view needs seconds, from and look`);
    if (s.kind === "open") for (const t of s.things) check(m.things.find((x) => x.id === t)?.card, `${s.id}: ${t} has no card`);
    check(!s.gives || items.has(s.gives), `${s.id}: unknown item ${s.gives}`);
    for (const [id, p] of Object.entries(s.people ?? {})) { check(people.has(id), `${s.id}: unknown person ${id}`); place(p, `${s.id} ${id}`); }
  }
  for (const t of m.things) if (t.card) { check(t.card.claimIds.length, `${t.id}: the card has no claim`); t.card.after.forEach((l, i) => line(l, `${t.id} line ${i}`)); }
  for (const i of m.items) { marked(i, i.id); check(m.steps.some((s) => s.gives === i.id), `item ${i.id} is never found`); }

  // Collect every claim the mission mentions, with its sources.
  const used = new Set(JSON.stringify(m).matchAll(/"claimIds":\[([^\]]*)\]/g).flatMap(([, ids]) => ids.match(/[^",]+/g) ?? []));
  m.claims = {};
  for (const id of used) {
    const c = lib.claims.find((x) => x.id === id);
    check(c, `unknown claim ${id}`);
    if (!c) continue;
    m.claims[id] = { statement: c.statement, assessment: c.assessment, limitations: c.limitations, sources: [...new Map(c.evidence.map((e) => {
      const p = lib.passages.find((x) => x.id === e.passageId);
      const s = lib.sources.find((x) => x.id === p?.sourceId);
      check(s, `${id}: no source for ${e.passageId}`);
      // The project never uses the story collection for Vijaya.
      check(m.id === "library" || s?.id !== "sihalavatthu" || m.king !== "vijaya", `${id}: the Sihalavatthu is never cited for Vijaya`);
      return [s?.id, { title: s?.title, url: s?.url, locator: p?.locator }];
    })).values()] };
  }
  check(lib.campaign.seasons.some((s) => s.missions.some((x) => x.id === m.king)), `unknown king ${m.king}`);
  if (errors.length) throw new Error(`${m.id}:\n- ${errors.join("\n- ")}`);
  return m;
}

/** Missions may lead to each other, but never in a circle. */
export function checkOrder(missions) {
  for (const m of missions) {
    const seen = new Set();
    for (let at = m; at; at = missions.find((x) => x.id === at.next)) {
      if (seen.has(at.id)) throw new Error(`${m.id} leads back to ${at.id}`);
      seen.add(at.id);
      if (at.next && !missions.some((x) => x.id === at.next)) throw new Error(`${at.id} leads to unknown ${at.next}`);
    }
  }
}
export const missions = readdirSync(new URL("../missions/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => join(read(`../missions/${f}`)));
checkOrder(missions);

if (process.argv[1]?.endsWith("build-content.mjs")) {
  const out = new URL("../public/data/", import.meta.url);
  rmSync(out, { recursive: true, force: true }); // Or files of missions that are gone would still be shipped.
  mkdirSync(out, { recursive: true });
  for (const m of missions) writeFileSync(new URL(`${m.id}.json`, out), JSON.stringify(m));
  const ideas = read("../kings.json");
  const kings = library.campaign.seasons.flatMap((s) => s.missions.map((k) => ({ id: k.id, title: k.title, ...ideas[k.id] })));
  for (const k of kings) if (!k.idea) throw new Error(`${k.id}: no idea in kings.json`);
  const listed = missions.map(({ id, king, part, title, synopsis, goals, minutes, region, next, items, scenes, steps, things }) => ({ id, king, part, title, synopsis, goals, minutes, region, next, items, scenes: scenes.map(({ id, title }) => ({ id, title })), steps: steps.map((s) => s.id), books: things.filter((t) => t.card).map((t) => ({ id: t.id, title: t.card.title })) }));
  writeFileSync(new URL("missions.json", out), JSON.stringify({ missions: listed, kings }));
  const { land, points } = read(`${web}map.json`);
  // The island where it lies on this map: the smallest piece of land around the cave. (The website's own `island` is a larger picture for other uses.)
  const size = (ring) => { const n = ring.match(/-?[\d.]+/g).map(Number), x = n.filter((_, i) => i % 2 === 0), y = n.filter((_, i) => i % 2); return { left: Math.min(...x), right: Math.max(...x), top: Math.min(...y), bottom: Math.max(...y) }; };
  const [cx, cy] = points.cave;
  const island = land.split(/(?=M)/).map((ring) => ({ ring, ...size(ring) })).filter((r) => r.left < cx && cx < r.right && r.top < cy && cy < r.bottom).sort((a, b) => a.right - a.left - (b.right - b.left))[0].ring;
  // The front page and the 3D code both draw maps, so they share this small file.
  writeFileSync(new URL("map.json", out), JSON.stringify({ land, island }));
  console.log(`${missions.length} missions checked`);
}
