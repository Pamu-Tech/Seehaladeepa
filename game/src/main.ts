import type { BenchResult } from "./bench";
import { button, el, icon, settingsForm, sources } from "./dom";
import { regionBytes } from "./files";
import type { Exit } from "./game";
import type { Assets } from "./region";
import { openStore } from "./save";
import { qualities, type King, type Line, type Listed, type MissionFile, type RegionId } from "./types";

/** The light front page. Nothing in this file or its imports pulls in the 3D engine. */
declare const __MISSIONS__: { missions: Listed[]; kings: King[] };
const { missions, kings } = __MISSIONS__;
const store = openStore();
const screen = document.getElementById("screen")!;
const game = document.getElementById("game")!;
const base = import.meta.env.BASE_URL;
const PARTS = 5; // The Vijaya story has five parts, and the history room comes before them.
const query = new URLSearchParams(location.search);
const megabytes = (n: number) => `${(n / 1e6).toFixed(1)} MB`;
const inSite = /\/play\/(index\.html)?$/.test(location.pathname); // Inside the website the game lives in /play/.
let abort: AbortController | null = null;
let ahead: { region: RegionId; assets: Promise<Assets> } | null = null;

/** Clears the page for a new screen. The heading takes the focus, so that a screen reader starts there. */
function page(title: string, cls = "", back: (() => void) | null = front) {
  screen.replaceChildren();
  screen.className = cls;
  screen.hidden = false;
  document.body.classList.remove("playing");
  if (back) button(screen, "Back", back, "back");
  const h = el(screen, "h1", title);
  h.tabIndex = -1;
  h.focus({ preventScroll: true });
  scrollTo(0, 0);
  return screen;
}
function problem(title: string, detail: string) {
  const box = el(screen, "div", "", "problem");
  box.setAttribute("role", "alert");
  el(box, "h2", title);
  el(box, "p", detail);
}
function ask(title: string, text: string, yes: string, then: () => void) {
  const d = el(document.body, "dialog");
  el(d, "h2", title);
  el(d, "p", text);
  button(d, yes, () => { d.close(); then(); }, "main");
  button(d, "Cancel", () => d.close()).focus();
  d.onclose = () => d.remove();
  d.showModal();
}

function front() {
  const s = page("Seehaladeepa", "title", null);
  el(s, "p", "Go back in time and walk with the kings of the island.", "lead");
  const next = store.next(missions);
  const nav = el(s, "nav");
  nav.setAttribute("aria-label", "Game");
  if (store.started && next) { const b = button(nav, "Continue", () => void play(next), "main"); el(b, "small", next.part ? `Part ${next.part}: ${next.title}` : next.title); }
  const first = missions.find((m) => m.part === 0)!;
  button(nav, "New game", () => {
    if (!store.started) return void play(first);
    ask("Start a new game?", "This clears finished missions, books and items on this device. Your settings stay.", "Clear and start", () => { store.reset(); void play(first); });
  }, store.started && next ? "" : "main");
  button(nav, "Choose a mission", kingMap);
  button(nav, "Story", stories);
  button(nav, "Settings", settings);
  if (inSite) { const a = el(nav, "a", "Back to the website", "button"); a.href = "../en/journey"; }
  if (matchMedia("(hover: none) and (pointer: coarse)").matches) el(s, "p", "The 3D game needs a keyboard. On a phone, choose a mission and read it instead.", "note");
  if (!store.working) el(s, "p", "This browser does not let the game save. You can play, but your place is lost when you close the page.", "note");
  if (store.damaged) { store.damaged = false; el(s, "p", "Your old save could not be read, so the journey starts again.", "note"); }
  el(s, "p", "Work in progress. The people and places are drawn by us from old stories, the voices are computer-made, and no historian or Sinhala speaker has reviewed the text.", "small");
}

function kingMap() {
  const s = page("The kings' road", "kings");
  el(s, "p", "Each king has a story. Walk the road from the first one.", "lead");
  const list = el(s, "ol");
  for (const [i, k] of kings.entries()) {
    const mine = missions.filter((m) => m.king === k.id);
    const parts = mine.filter((m) => m.part > 0);
    // When a story is finished, the next page on the road begins to glow.
    const glows = !mine.length && i > 0 && storyDone(kings[i - 1]);
    const b = button(el(list, "li"), "", () => (mine.length ? kingPage(k) : soon(k, glows)), mine.length ? "king ready" : glows ? "king glows" : "king");
    b.append(icon(k.icon));
    const words = el(b, "span");
    el(words, "b", `${i + 1}. ${k.title}`);
    el(words, "span", k.idea);
    const done = parts.filter((m) => store.isDone(m.id)).length;
    el(words, "small", mine.length ? (storyDone(k) ? "Complete" : done ? `${done} of ${PARTS} parts finished` : "Ready to play") : glows ? "Next on the road. Coming soon" : "Coming soon");
    if (!mine.length) b.append(icon("lock", "icon lock"));
  }
}
function storyDone(k: King) {
  const parts = missions.filter((m) => m.king === k.id && m.part > 0);
  return parts.length === PARTS && parts.every((m) => store.isDone(m.id));
}
function soon(k: King, next = false) {
  const d = el(document.body, "dialog", "", "found");
  d.append(icon(k.icon, "icon big"));
  el(d, "h2", k.title);
  el(d, "h3", k.idea);
  el(d, "p", next ? "You have reached this page of the road. The story is not built yet." : "This story is not built yet. It comes after the kings before it on the road.");
  button(d, "Close", () => d.close(), "main");
  d.onclose = () => d.remove();
  d.showModal();
}
function kingPage(k: King) {
  const s = page(k.title, "parts", kingMap);
  el(s, "p", k.idea, "lead");
  const list = el(s, "ol");
  const mine = missions.filter((m) => m.king === k.id);
  for (let part = 0; part <= PARTS; part++) {
    const m = mine.find((x) => x.part === part);
    const li = el(list, "li");
    if (!m) { const c = el(li, "div", "", "king"); c.append(icon("lock")); const w = el(c, "span"); el(w, "b", `Part ${part}`); el(w, "small", "Coming soon"); continue; }
    const open = store.isOpen(missions, m.id);
    const b = button(li, "", () => brief(m), open ? "king ready" : "king");
    b.append(icon(store.isDone(m.id) ? "tick" : part ? k.icon : "room"));
    const w = el(b, "span");
    el(w, "b", part ? `Part ${part}: ${m.title}` : m.title);
    el(w, "span", m.synopsis);
    el(w, "small", store.isDone(m.id) ? "Finished. You can play it again" : open ? "Ready to play" : part === 1 ? "Opens after the history room" : `Opens after Part ${part - 1}`);
  }
}

function brief(m: Listed) {
  const k = kings.find((x) => x.id === m.king)!;
  const s = page(m.title, "brief", () => kingPage(k));
  el(s, "p", m.synopsis, "lead");
  el(s, "h2", "What you will do");
  const ul = el(s, "ul");
  for (const g of m.goals) el(ul, "li", g);
  el(s, "p", `About ${m.minutes[0]} to ${m.minutes[1]} minutes. The 3D scene is a ${megabytes(regionBytes(m.region))} download and starts only when you enter.`, "small");
  const row = el(s, "div", "", "row");
  const place = store.save.checkpoints[m.id];
  const half = place && place.step !== "done" && place.step !== m.steps[0];
  const open = store.isOpen(missions, m.id);
  if (open) {
    button(row, half ? "Continue" : store.isDone(m.id) ? "Play again" : "Start", () => void play(m), "main");
    if (half) button(row, "Start this mission again", () => { store.again(m.id); void play(m); });
  } else {
    const before = missions.find((x) => x.next === m.id)!;
    el(s, "p", before.part ? `Play Part ${before.part} first: ${before.title}.` : "Visit the history room first. You learn the controls there, and it takes a few minutes.", "note");
    if (store.isOpen(missions, before.id)) button(row, before.part ? `Go to Part ${before.part}` : "Go to the history room", () => void play(before), "main");
  }
  button(row, "Read it instead", () => void read(m));
  el(s, "h2", "Controls");
  const keys = el(s, "dl");
  for (const [key, what] of [["Mouse", "Look around. Click the picture first"], ["W A S D", "Walk, or steer the ship"], ["Shift", "Run"], ["E", "Open, pick up, talk, turn or build"], ["H", "Ask for a hint"], ["Esc", "Pause"]]) { el(keys, "dt", key); el(keys, "dd", what); }
}

/** Finished scenes can be watched again, and collected books opened. */
function stories() {
  const s = page("Story");
  el(s, "p", "Watch a scene again. Scenes appear here after you have seen them.", "lead");
  const seen = missions.flatMap((m) => m.scenes.filter((x) => store.save.scenes.includes(x.id)).map((scene) => ({ m, scene })));
  if (!seen.length) el(s, "p", "Nothing here yet.", "note");
  const row = el(s, "div", "", "list");
  for (const { m, scene } of seen) { const b = button(row, scene.title, () => void play(m, scene.id)); el(b, "small", m.part ? `Part ${m.part}: ${m.title}` : m.title); }
  const books = missions.flatMap((m) => m.books).filter((b) => store.save.books.includes(b.id));
  if (books.length) { el(s, "h2", "Books you opened"); el(s, "p", books.map((b) => b.title).join(", ")); }
  const items = missions.flatMap((m) => m.items).filter((i) => store.save.items.includes(i.id));
  if (items.length) {
    el(s, "h2", "Things you found");
    const found = el(s, "div", "", "found-row");
    for (const i of items) { const x = el(found, "span"); x.append(icon(i.icon), i.name); }
  }
}

function settings() {
  const s = page("Settings");
  settingsForm(el(s, "div", "", "form"), store.save.settings, () => { if (!store.write() && !s.querySelector(".blocked")) el(s, "p", "This browser does not let the game save, so these settings last only until you close the page.", "note blocked"); });
  el(s, "h2", "Clear my journey");
  el(s, "p", "Removes finished missions, books and items from this device. Your settings stay.");
  button(s, "Clear my journey", () => ask("Clear your journey?", "Finished missions, books and items are removed from this device. This cannot be undone.", "Clear it", () => { store.reset(); front(); }));
  el(s, "h2", "Speed test");
  el(s, "p", "Flies the camera along a fixed path for 22 seconds at each picture quality. Keep this tab in front and plug in your laptop. Results stay on your computer until you copy them.");
  button(s, "Run the speed test", () => void speed());
}

/** The loading screen. `work` gets a signal that ends when the player cancels. */
async function load(region: RegionId, title: string, work: (signal: AbortSignal, progress: (done: number, total: number) => void) => Promise<void>, again: () => void) {
  const s = page(title, "loading", null);
  abort?.abort();
  abort = new AbortController();
  const { signal } = abort;
  const text = el(s, "label", "Loading");
  const bar = el(s, "progress");
  bar.max = 1;
  bar.id = "bar";
  text.htmlFor = "bar";
  button(s, "Cancel", () => { abort?.abort(); front(); });
  const progress = (done: number, total: number) => {
    const share = Math.min(1, done / total);
    bar.value = share;
    text.textContent = share < 1 ? `Loading, ${megabytes(done)} of ${megabytes(total)}` : "Preparing the scene";
  };
  progress(0, regionBytes(region));
  try {
    if (!document.createElement("canvas").getContext("webgl2")) throw new Error("webgl");
    await work(signal, progress);
  } catch (e) {
    if (signal.aborted) return;
    console.error(e);
    game.hidden = true;
    game.replaceChildren();
    page("The scene did not start", "", front);
    if ((e as Error).message === "webgl") problem("This browser cannot show 3D", "It has no WebGL 2. Turn on hardware acceleration in the browser settings, or read the mission instead.");
    else { problem("The scene did not load", "Check your connection and try again, or read the mission instead."); button(screen, "Try again", again, "main"); }
  }
}
async function missionFile(id: string, signal?: AbortSignal): Promise<MissionFile> {
  const res = await fetch(`${base}data/${id}.json`, { signal });
  if (!res.ok) throw new Error(`${id}: ${res.status}`);
  return res.json();
}

const play = (m: Listed, replay?: string): Promise<void> => load(m.region, m.title, async (signal, progress) => {
  const begun = performance.now();
  // What was fetched early is used once. If it failed, it is simply fetched again.
  const early = ahead?.region === m.region ? ahead.assets.catch(() => null) : null;
  ahead = null;
  const [{ Game }, region, mission] = await Promise.all([import("./game"), import("./region"), missionFile(m.id, signal)]);
  const assets = (await early) ?? (await region.loadAssets(m.region, base, signal, progress));
  signal.throwIfAborted();
  game.hidden = false;
  const next = missions.find((x) => x.id === m.next);
  const g = await Game.create(game, {
    mission, assets, base, store, replay, signal,
    soon: () => {
      if (!next || ahead) return;
      ahead = { region: next.region, assets: region.loadAssets(next.region, base, new AbortController().signal, () => {}) };
      ahead.assets.catch(() => {}); // Loaded again, with a message, when it is needed.
    },
    exit: (e: Exit) => {
      game.hidden = true;
      delete game.dataset.startMs;
      delete game.dataset.step;
      if (e.to === "next" && next) return void play(next);
      if (e.to === "again") { store.again(m.id); return void play(m); }
      if (e.to === "story") return stories();
      front();
      if (e.problem) problem("The 3D view stopped", e.problem);
    },
  });
  screen.hidden = true;
  document.body.classList.add("playing");
  g.start(performance.now() - begun);
}, () => void play(m, replay));

/** The whole mission as text, in the same order, for people who cannot or do not want to use 3D. */
async function read(m: Listed) {
  let f: MissionFile;
  try { f = await missionFile(m.id); } catch (e) { console.error(e); return problem("The text did not load", "Check your connection and try again."); }
  const s = page(f.title, "text", () => brief(m));
  el(s, "p", f.synopsis, "lead");
  const say = (l: Line) => { const p = el(s, "p"); el(p, "b", `${l.who === "narrator" ? "Narrator" : f.people.find((x) => x.id === l.who)!.name}: `); p.append(l.en); const si = el(s, "p", l.si, "si"); si.lang = "si"; };
  for (const step of f.steps) {
    const scene = step.kind === "scene" ? f.scenes.find((x) => x.id === step.scene) : null;
    if (scene) { el(s, "h2", scene.title); el(s, "p", scene.about, "small"); scene.lines.forEach(say); sources(s, f.claims, [...new Set([...scene.claimIds, ...scene.lines.flatMap((l) => l.claimIds)])]); continue; }
    if (step.kind === "card") continue;
    el(s, "h2", step.goal);
    step.say?.forEach(say);
    if (step.kind === "open") for (const id of step.things) { const c = f.things.find((t) => t.id === id)!.card!; el(s, "h3", c.title); for (const t of [c.kind, c.tells, c.note]) if (t) el(s, "p", t); sources(s, f.claims, c.claimIds); }
    if ("says" in step) for (const lines of Object.values(step.says)) lines.forEach(say);
    if ("wrong" in step) step.wrong.forEach(say);
    if ("caught" in step && step.caught) say(step.caught);
    if (step.kind === "map") { el(s, "p", step.text); sources(s, f.claims, step.claimIds); }
    step.after?.forEach(say);
  }
  if (f.books.length) el(s, "h2", "What the books say");
  for (const b of f.books) { el(s, "h3", b.title); const ul = el(s, "ul"); for (const l of b.lines) el(ul, "li", l.text); if (b.lines.some((l) => l.claimIds.length)) sources(s, f.claims, [...new Set(b.lines.flatMap((l) => l.claimIds))]); }
}

const speed = (): Promise<void> => load("landing", "Speed test", async (signal, progress) => {
  const begun = performance.now();
  const m = missions.find((x) => x.region === "landing")!;
  const [{ benchmark }, region, mission] = await Promise.all([import("./bench"), import("./region"), missionFile(m.id, signal)]);
  const assets = await region.loadAssets(m.region, base, signal, progress);
  const loadMs = Math.round(performance.now() - begun);
  game.replaceChildren();
  game.hidden = false;
  // A shorter and smaller run, for automatic tests on computers without a graphics card.
  const result = await benchmark(game, mission, assets, [...qualities], loadMs, signal, Number(query.get("seconds")) || undefined, Number(query.get("width")) || undefined);
  game.hidden = true;
  game.replaceChildren();
  results(result);
}, () => void speed());

function results(r: BenchResult) {
  const s = page("Speed test results", "text", settings);
  const json = JSON.stringify(r, null, 2);
  el(s, "p", `${r.gpu}. Loaded in ${(r.loadMs / 1000).toFixed(1)} seconds.`);
  const table = el(s, "table");
  const head = table.createTHead().insertRow();
  for (const t of ["Quality", "Average fps", "Typical frame", "Slowest 5% over", "Triangles", "Draw calls"]) el(head, "th", t);
  const body = table.createTBody();
  for (const q of r.runs) { const row = body.insertRow(); for (const v of [q.quality, q.averageFps, `${q.medianMs} ms`, `${q.p95Ms} ms`, q.maxTriangles.toLocaleString("en"), q.maxDrawCalls]) row.insertCell().textContent = String(v); }
  el(s, "p", "A steady 60 fps can mean the screen's own limit was reached.", "small");
  const area = el(s, "textarea");
  area.readOnly = true;
  area.setAttribute("aria-label", "Results as text");
  area.value = json;
  button(s, "Copy results", async () => { area.select(); try { await navigator.clipboard.writeText(json); status.textContent = "Copied"; } catch { status.textContent = "Press Ctrl+C to copy the selected text"; } }, "main");
  const status = el(s, "span");
  status.setAttribute("role", "status");
}

// The website links straight to a mission.
const asked = missions.find((m) => m.id === query.get("mission"));
if (asked) brief(asked);
else front();
