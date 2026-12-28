// Joins each mission with the website's claims and sources, and checks it. Nothing historical is typed twice.
// Writes public/data/. Runs before every build, test and dev start.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

const read = (p) => JSON.parse(readFileSync(new URL(p, import.meta.url), "utf8"));
const web = "../../web/content/fixtures/";
export const library = { claims: read(`${web}claims.json`), passages: read(`${web}passages.json`), sources: read(`${web}sources.json`), chapters: [read(`${web}chapter-forgotten-island.json`), read(`${web}chapter-vijaya-kuveni.json`)], campaign: read(`${web}campaign.json`) };
const kinds = ["move", "look", "run", "tell", "reach", "talk", "inspect", "sort", "question"];

/** Returns the finished mission, or throws a list of everything that is wrong with it. */
export function join(source, lib = library) {
  const errors = [];
  const check = (ok, text) => { if (!ok) errors.push(text); };
  const m = structuredClone(source);
  const chapter = lib.chapters.find((c) => c.id === (m.chapterId ?? m.debriefFrom));
  check(m.schemaVersion === 2, "schemaVersion must be 2");
  check(!m.chapterId || chapter, `unknown chapter ${m.chapterId}`);
  for (const s of m.steps) {
    if (!s.questionFrom) continue;
    const found = chapter?.nodes.find((n) => n.challenge?.id === s.questionFrom)?.challenge;
    check(found, `unknown question ${s.questionFrom}`);
    if (found) s.question = { text: found.question, options: found.options };
    delete s.questionFrom;
  }
  if (m.debriefFrom && chapter) {
    m.debrief = Object.fromEntries(["told", "known", "open"].map((k) => [k, chapter.takeaways[k].map(({ text, claimIds }) => ({ text, claimIds }))]));
    delete m.debriefFrom;
  }
  for (const [name, list] of [["step", m.steps], ["evidence", m.evidence], ["person", m.people]]) check(new Set(list.map((x) => x.id)).size === list.length, `two ${name} entries share an id`);
  const evidence = new Set(m.evidence.map((e) => e.id));
  const people = new Set(m.people.map((p) => p.id));
  // Every way to show the place, and whatever is only there in one of them.
  const tellings = m.tellings?.list.map((t) => t.id) ?? [];
  check(!m.tellings || tellings.length > 1, "tellings: needs at least two");
  for (const x of [...m.people, ...m.evidence, ...m.props]) check(!x.telling || tellings.includes(x.telling), `${x.id ?? x.asset}: unknown telling ${x.telling}`);
  // What a step needs must be there: the place starts in the first telling, and later in the one the steps last asked for.
  let shown = tellings[0];
  const there = (s, x) => check(!x?.telling || x.telling === shown || (s.kind === "inspect" && m.steps.slice(0, m.steps.indexOf(s)).some((t) => t.kind === "tell")), `${s.id}: ${x?.id} is not there in this telling`);
  for (const s of m.steps) {
    if (s.kind === "tell") { check(tellings.includes(s.telling), `${s.id}: unknown telling ${s.telling}`); shown = s.telling; }
    if (s.person) { const p = m.people.find((x) => x.id === s.person); there(s, p); check(!p?.silent, `${s.id}: ${s.person} is silent`); }
    if (s.kind === "inspect") for (const i of s.items) there(s, m.evidence.find((e) => e.id === i));
    check(kinds.includes(s.kind), `${s.id}: unknown kind ${s.kind}`);
    check(s.goal, `${s.id}: no goal`);
    if (["talk", "sort", "question"].includes(s.kind)) check(people.has(s.person), `${s.id}: unknown person ${s.person}`);
    if (s.kind === "inspect") for (const i of s.items) check(evidence.has(i), `${s.id}: unknown evidence ${i}`);
    if (s.kind === "sort") for (const i of s.items) { check(evidence.has(i.evidence), `${s.id}: unknown evidence ${i.evidence}`); check(s.labels.some((l) => l.id === i.label), `${s.id}: unknown label ${i.label}`); }
    if (s.kind === "question" && s.question) check(s.question.options.filter((o) => o.correct).length === 1, `${s.id}: needs exactly one right answer`);
    if (s.kind === "talk") for (const [i, l] of s.lines.entries()) { check(l.en, `${s.id}: line ${i} has no English`); if (s.audio) check(l.endMs > l.startMs && (!i || l.startMs >= s.lines[i - 1].endMs), `${s.id}: line ${i} has wrong times`); }
  }
  for (const id of evidence) check(m.steps.some((s) => s.kind === "inspect" && s.items.includes(id)), `evidence ${id} is never used`);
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
      return [s?.id, { title: s?.title, url: s?.url, locator: p?.locator }];
    })).values()] };
  }
  for (const e of m.evidence) check(e.claimIds.length, `evidence ${e.id} has no claim`);
  m.chapter = m.chapterId ? { id: chapter.id, version: chapter.version, entry: chapter.entry } : null;
  m.optional = m.optional === true;
  const king = lib.campaign.seasons.flatMap((s) => s.missions).find((x) => x.id === m.soon);
  check(!m.soon || (king && !king.chapterId && !m.next), `soon: ${m.soon} is not a mission that is still to come`);
  m.soon = king?.title ?? null;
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
  mkdirSync(out, { recursive: true });
  for (const m of missions) writeFileSync(new URL(`${m.id}.json`, out), JSON.stringify(m));
  writeFileSync(new URL("missions.json", out), JSON.stringify(missions.map(({ id, title, synopsis, place, minutes, region, next, optional }) => ({ id, title, synopsis, place, minutes, region, next, optional }))));
  console.log(`${missions.length} missions checked`);
}
