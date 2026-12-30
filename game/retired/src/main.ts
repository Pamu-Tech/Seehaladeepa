import { regionBytes } from "./files";
import { mouseSettings } from "./mouse-settings";
import { isDone, loadSettings, saveSettings } from "./save";
import type { BenchResult } from "./bench";
import type { Exit } from "./game";
import { qualities, type MissionFile, type Quality } from "./types";

/** The light front page. Nothing in this file or its imports pulls in the 3D engine. */
type Listed = Pick<MissionFile, "id" | "title" | "synopsis" | "place" | "minutes" | "region" | "next" | "optional">;
declare const __MISSIONS__: Listed[];
const missions = __MISSIONS__;
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const base = import.meta.env.BASE_URL;
const megabytes = (n: number) => `${(n / 1e6).toFixed(1)} MB`;
let abort: AbortController | null = null;
let chosenMission = missions.find((m) => m.id === new URLSearchParams(location.search).get("mission")) ?? missions.find((m) => !m.optional && !isDone(m.id)) ?? missions.find((m) => !isDone(m.id)) ?? missions[0];

/** The briefing for one mission. */
function brief(m: Listed) {
  chosenMission = m;
  $("title").textContent = m.title;
  $("synopsis").textContent = m.synopsis;
  $("facts").textContent = `${m.place}. About ${m.minutes[0]} to ${m.minutes[1]} minutes. The 3D scene is a ${megabytes(regionBytes(m.region))} download and starts only when you enter.`;
  $("others").replaceChildren(...missions.filter((x) => x.id !== m.id).map((x) => {
    const b = document.createElement("button");
    b.textContent = `${x.title}${x.optional ? ", optional" : ""}${isDone(x.id) ? " (done)" : ""}`;
    b.onclick = () => { brief(x); $("title").focus(); };
    return b;
  }));
  // Read again each time, because the pause menu may have changed them.
  const settings = loadSettings();
  $("mouse").replaceChildren();
  mouseSettings($("mouse"), settings, () => saveSettings(settings));
}
brief(chosenMission);
if (matchMedia("(hover: none) and (pointer: coarse)").matches) $("touch").hidden = false;
// Inside the website the game lives in /play/, so the way back is one step up.
if (/\/play\/(index\.html)?$/.test(location.pathname)) $("site").hidden = false;

function problem(title: string, detail: string) {
  const box = $("problem");
  box.hidden = false;
  box.innerHTML = "<h2></h2><p></p>";
  box.querySelector("h2")!.textContent = title;
  box.querySelector("p")!.textContent = detail;
}
function busy(on: boolean) {
  $("loading").hidden = !on;
  for (const id of ["enter", "bench"]) $<HTMLButtonElement>(id).disabled = on;
}
function progress(done: number, total: number) {
  const share = Math.min(1, done / total);
  $<HTMLProgressElement>("bar").value = share;
  $("loadtext").textContent = share < 1 ? `Loading, ${megabytes(done)} of ${megabytes(total)}` : "Preparing the scene";
}

/** Checks the browser, then downloads the 3D code, the mission and its region. */
async function open(m: Listed, signal: AbortSignal) {
  if (!document.createElement("canvas").getContext("webgl2")) throw new Error("webgl");
  const [region, file] = await Promise.all([import("./region"), missionFile(m.id, signal)]);
  return { file, assets: await region.loadAssets(m.region, base, signal, progress) };
}
async function missionFile(id: string, signal?: AbortSignal): Promise<MissionFile> {
  const res = await fetch(`${base}data/${id}.json`, { signal });
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  return res.json();
}
async function run(work: (signal: AbortSignal) => Promise<void>) {
  $("problem").hidden = true;
  abort = new AbortController();
  const { signal } = abort;
  busy(true);
  progress(0, regionBytes(chosenMission.region));
  try {
    await work(signal);
  } catch (e) {
    $("game").hidden = true;
    $("game").replaceChildren();
    $("front").hidden = false;
    if (signal.aborted) return;
    console.error(e);
    if ((e as Error).message === "webgl") problem("This browser cannot show 3D", "It has no WebGL 2. Turn on hardware acceleration in the browser settings, or read the mission instead.");
    else problem("The scene did not load", "Check your connection and enter again, or read the mission instead.");
  } finally {
    busy(false);
  }
}
const chosen = () => $<HTMLSelectElement>("quality").value as Quality | "auto";

const enter = () => run(async (signal) => {
  const begun = performance.now();
  const m = chosenMission;
  const [{ Game }, { file, assets }] = await Promise.all([import("./game"), open(m, signal)]);
  $("game").hidden = false;
  const g = await Game.create($("game"), file, assets, base, chosen(), signal, (e: Exit) => {
    $("game").hidden = true;
    $("front").hidden = false;
    delete $("game").dataset.startMs;
    const next = e.to === "next" && missions.find((x) => x.id === m.next);
    brief(next || m);
    if (e.problem) problem("The 3D view stopped", e.problem);
    if (next) void enter();
    else $("enter").focus();
  });
  $("front").hidden = true;
  g.start(performance.now() - begun);
});
$("enter").onclick = () => void enter();
$("cancel").onclick = () => abort?.abort();

$("read").onclick = async () => {
  $("problem").hidden = true;
  try {
    const m = await missionFile(chosenMission.id);
    const t = $("text");
    const p = (tag: string, text: string, to: HTMLElement = t) => { const e = document.createElement(tag); e.textContent = text; to.append(e); return e; };
    const fold = (title: string, text: string) => { const d = document.createElement("details"); p("summary", title, d); d.append(text); t.append(d); };
    t.replaceChildren();
    p("h1", m.title).tabIndex = -1;
    p("p", m.synopsis).className = "lead";
    // The same steps in the same order as in 3D.
    for (const s of m.steps) {
      if (s.kind === "talk") {
        const who = m.people.find((x) => x.id === s.person)!;
        if (who.figure) p("h2", `${who.name[0].toUpperCase()}${who.name.slice(1)}, a figure from the story`);
        for (const l of s.lines) p("p", l.en);
      }
      if (s.kind === "tell" && m.tellings) { p("h2", m.tellings.prompt); for (const t of m.tellings.list) p("p", `${t.name}: ${t.note}`); }
      if (s.kind === "inspect")
        for (const e of m.evidence.filter((x) => s.items.includes(x.id))) {
          const telling = m.tellings?.list.find((t) => t.id === e.telling);
          p("h2", telling ? `${e.label} (in the ${telling.name})` : e.label);
          p("p", e.look);
          if (e.empty) p("p", e.empty).className = "empty";
          for (const id of e.claimIds) { const c = m.claims[id]; p("p", c.statement); p("p", `Limits: ${c.limitations} Source: ${c.sources.map((x) => x.title).join("; ")}.`).className = "small"; }
        }
      if (s.kind === "sort") { p("h2", s.prompt); for (const i of s.items) fold(i.text, `${s.labels.find((l) => l.id === i.label)!.text}. ${i.hint}`); }
      if (s.kind === "question") { p("h2", s.question.text); for (const o of s.question.options) fold(o.text, o.feedback); }
    }
    for (const [title, list] of [["Told in the texts", m.debrief.told], ["Supported by evidence", m.debrief.known], ["Still open", m.debrief.open]] as const)
      if (list.length) { p("h2", title); for (const x of list) p("p", x.text); }
    if (m.soon) p("p", `Next king: ${m.soon}. Coming soon.`);
    p("p", m.reconstruction).className = "small";
    p("button", "Back").onclick = () => { t.hidden = true; $("front").hidden = false; $("read").focus(); };
    $("front").hidden = true;
    t.hidden = false;
    t.querySelector("h1")!.focus();
    scrollTo(0, 0);
  } catch (e) {
    console.error(e);
    problem("The text did not load", "Check your connection and try again.");
  }
};

$("bench").onclick = () => run(async (signal) => {
  const begun = performance.now();
  // The chosen place, if it is an open-air one. The archive is far lighter and would say little.
  const outdoor = chosenMission.region === "archive" ? missions.find((m) => m.region === "fa-hien-lena")! : chosenMission;
  const [{ benchmark }, { file, assets }] = await Promise.all([import("./bench"), open(outdoor, signal)]);
  const loadMs = Math.round(performance.now() - begun);
  $("game").hidden = false;
  // A shorter and smaller run, for automatic tests on computers without a graphics card.
  const query = new URLSearchParams(location.search);
  const seconds = Number(query.get("seconds")) || undefined;
  const width = Number(query.get("width")) || undefined;
  const result = await benchmark($("game"), file, assets, [...qualities], loadMs, signal, seconds, width);
  $("game").hidden = true;
  $("game").replaceChildren();
  $("front").hidden = true;
  show(result);
});

function show(r: BenchResult) {
  const box = $("results");
  const json = JSON.stringify(r, null, 2);
  box.innerHTML = `<h1 tabindex="-1">Speed test results</h1><p id="gpu"></p><table><thead><tr><th>Quality<th>Average fps<th>Typical frame<th>Slowest 5% over<th>Triangles<th>Draw calls</tr></thead><tbody></tbody></table>
    <p class="small">A steady 60 fps can mean the screen's own limit was reached. Copy the results into the project chat so that we can tune the game for your computer.</p>
    <p><button class="main" id="copy">Copy results</button> <button id="again">Back</button> <span role="status" id="copied"></span></p><textarea readonly aria-label="Results as text"></textarea>`;
  box.querySelector("#gpu")!.textContent = `${r.gpu}. Loaded in ${(r.loadMs / 1000).toFixed(1)} seconds.`;
  for (const q of r.runs) {
    const row = box.querySelector("tbody")!.insertRow();
    for (const v of [q.quality, q.averageFps, `${q.medianMs} ms`, `${q.p95Ms} ms`, q.maxTriangles.toLocaleString("en"), q.maxDrawCalls]) row.insertCell().textContent = String(v);
  }
  const area = box.querySelector("textarea")!;
  area.value = json;
  box.querySelector<HTMLButtonElement>("#copy")!.onclick = async () => {
    area.select();
    try { await navigator.clipboard.writeText(json); $("copied").textContent = "Copied"; } catch { $("copied").textContent = "Press Ctrl+C to copy the selected text"; }
  };
  box.querySelector<HTMLButtonElement>("#again")!.onclick = () => { box.hidden = true; $("front").hidden = false; };
  box.hidden = false;
  box.querySelector("h1")!.focus();
}
