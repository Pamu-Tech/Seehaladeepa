// Plays the finished build in a real browser, from start to end. Run `npm run build` first.
// `node tests/play.mjs front room` runs only some parts, so that parts can run side by side.
// GPU=1 uses the computer's own graphics chip (Windows). Without it, software drawing is used, as on the build server.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { chromium } from "playwright";

const PATH = "/games/seehaladeepa/"; // Served under a path, as it will be on the real site.
const KEY = "seehaladeepa:save";
const dist = new URL("../dist/", import.meta.url);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".m4a": "audio/mp4", ".glb": "model/gltf-binary" };
const server = createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://x");
  if (!pathname.startsWith(PATH)) return res.writeHead(404).end();
  try {
    const name = pathname.slice(PATH.length) || "index.html";
    const data = await readFile(new URL(name, dist));
    res.writeHead(200, { "content-type": types[extname(name)] ?? "application/octet-stream", "content-length": data.length }).end(data);
  } catch { res.writeHead(404).end(); }
}).listen(0);
await new Promise((r) => server.once("listening", r));
const home = `http://localhost:${server.address().port}${PATH}`;
const gpu = !!process.env.GPU;
const browser = await chromium.launch({ args: [...(gpu ? ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] : ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]), "--autoplay-policy=no-user-gesture-required", "--mute-audio"] });

const low = { quality: "low" };
const empty = { version: 1, done: [], checkpoints: {}, last: null, books: [], items: [], scenes: [], settings: low };
const at = (mission, step, more = {}) => ({ ...empty, done: mission === "library" ? [] : ["library"], last: mission, checkpoints: { [mission]: { mission, revision: 1, step, got: [], choice: null, at: null, ...more } } });
async function page({ save = empty, errors = false, options = {} } = {}) {
  const p = await browser.newPage({ viewport: { width: 640, height: 360 }, ...options });
  p.setDefaultTimeout(gpu ? 20_000 : 60_000);
  p.requests = [];
  p.errors = [];
  p.on("request", (r) => p.requests.push(r.url().replace(home, "")));
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
  if (save) await p.addInitScript(([k, s]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, s); }, [KEY, typeof save === "string" ? save : JSON.stringify(save)]);
  p.end = async () => { if (!errors) assert.deepEqual(p.errors, []); await p.close(); };
  return p;
}
const button = (p, name) => p.getByRole("button", { name, exact: true }).click();
const playing = (p) => p.waitForSelector("#game[data-start-ms]");
async function enter(p, mission) {
  await p.goto(`${home}?tour&mission=${mission}`);
  await p.locator("button.main").click();
  await playing(p);
}
const step = (p, s) => p.waitForSelector(`#game[data-step="${s}"]`, { state: "attached" });
const saved = (p) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), KEY);
const go = (p, x, z, d = 0) => p.evaluate((a) => window.__game.go(...a), [x, z, d]);
/** Stands beside something and uses it with the keyboard, as a player would. */
async function use(p, x, z, d = 0) {
  await go(p, x, z, d);
  await p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))); // Until the game has seen the new place
  await p.waitForFunction(() => window.__game.near());
  await p.locator("canvas").press("e");
}
async function hold(p, key, until) { await p.keyboard.down(key); await until(); await p.keyboard.up(key); }
/** Points the bow at the wave, or at the light on the shore, with the A and D keys only. */
async function steer(p) {
  let held = null;
  for (let i = 0; i < 900 && (await p.locator("#game").getAttribute("data-step")) === "storm"; i++) {
    const { light, wave } = await p.evaluate(() => window.__game.helm());
    const off = wave ?? light;
    const want = Math.abs(off) < 0.1 ? null : off > 0 ? "d" : "a";
    if (want !== held) { if (held) await p.keyboard.up(held); if (want) await p.keyboard.down(want); held = want; }
    await p.waitForTimeout(100);
  }
  if (held) await p.keyboard.up(held);
}

const parts = {
  front: {
    async "the front page loads no 3D"() {
      const p = await page();
      await p.goto(home, { waitUntil: "networkidle" });
      assert.ok(!p.requests.some((u) => /game-|region|glb|three/.test(u)), p.requests.join());
      await p.end();
    },
    async "the kings' road shows one story to play and the others as coming soon"() {
      const p = await page();
      await p.goto(home);
      await button(p, "Choose a mission");
      assert.equal(await p.getByText("Ready to play").count(), 1);
      await p.getByRole("button", { name: /Dutugemunu/ }).click();
      await p.getByText("This story is not built yet.", { exact: false }).waitFor();
      await button(p, "Close");
      await p.getByRole("button", { name: /1\. Vijaya/ }).click();
      await p.getByRole("button", { name: /The Landing/ }).click();
      await p.getByText("Visit the history room first.", { exact: false }).waitFor();
      assert.ok(!(await p.locator("body").innerText()).match(/Fa-Hien|cave/i));
      await p.end();
    },
    async "the mission can be read without 3D, with its sources"() {
      const p = await page();
      await p.goto(`${home}?mission=vijaya-1`);
      await button(p, "Read it instead");
      await p.getByRole("heading", { name: "What the books say" }).waitFor();
      assert.ok((await p.locator("a[href^=http]").count()) > 3);
      assert.ok(!p.requests.some((u) => /glb/.test(u)));
      await p.end();
    },
    async "a damaged, an odd and a blocked save do not stop the game"() {
      for (const save of ["{not json", '{"version":99}', '{"version":1,"done":5,"checkpoints":{"library":{"mission":"library","step":"gone"}},"last":"library"}']) {
        const p = await page({ save });
        await p.goto(home);
        if (save.startsWith("{not")) await p.getByText("Your old save could not be read").waitFor();
        await button(p, "Settings");
        await p.end();
      }
      const p = await page({ save: null });
      await p.addInitScript(() => Object.defineProperty(window, "localStorage", { get() { throw new DOMException("blocked", "SecurityError"); } }));
      await p.goto(home);
      await p.getByText("This browser does not let the game save.", { exact: false }).waitFor();
      await p.end();
    },
    async "starting again asks first, and keeps the settings"() {
      const p = await page({ save: { ...at("vijaya-1", "gather"), settings: { ...low, captionSize: "1.6" } } });
      await p.goto(home);
      await p.getByRole("button", { name: /Continue/ }).waitFor();
      await button(p, "New game");
      await button(p, "Cancel");
      assert.equal((await saved(p)).last, "vijaya-1");
      await button(p, "Settings");
      await button(p, "Clear my journey");
      await button(p, "Clear it");
      const s = await saved(p);
      assert.deepEqual([s.last, s.done, s.settings.captionSize], [null, [], "1.6"]);
      await p.end();
    },
    async "a failed download can be tried again"() {
      const p = await page({ errors: true, save: at("vijaya-1", "gather") });
      await p.route("**/nature.glb", (r) => r.abort());
      await p.goto(`${home}?tour&mission=vijaya-1`);
      await p.locator("button.main").click();
      await p.getByText("The scene did not load").waitFor();
      await p.unroute("**/nature.glb");
      await button(p, "Try again");
      await playing(p);
      await p.end();
    },
  },
  room: {
    async "the history room can be played from start to end, and leads to the ship"() {
      const p = await page();
      await p.goto(`${home}?tour`);
      await button(p, "New game");
      await playing(p);
      await button(p, "Skip scene");
      await step(p, "look");
      await hold(p, "q", () => step(p, "walk"));
      await hold(p, "s", () => step(p, "books"));
      for (const [x, z, d] of [[-2.2, -1.7, 270], [2.2, -1.7, 90], [-2.2, 1.7, 270], [2.2, 1.7, 90]]) { await use(p, x, z, d); await button(p, "Close the book"); }
      await step(p, "map");
      await use(p, 0, 1.9, 180);
      await step(p, "door");
      await use(p, 0, -3.3, 180);
      await step(p, "travel");
      await button(p, "Skip scene");
      const s = await p.waitForFunction((k) => { const v = JSON.parse(localStorage.getItem(k)); return v.done.includes("library") && v; }, KEY).then((h) => h.jsonValue());
      assert.deepEqual([...s.books].sort(), ["commentary", "dipavamsa", "mahavamsa", "stories"]);
      assert.deepEqual(s.scenes, ["welcome", "travel"]); // Skipping still saves.
      await step(p, "exile");
      await p.end();
    },
  },
  voyage: {
    async "the ship is steered through the storm, and the tired men are helped"() {
      const p = await page({ save: { ...empty, done: ["library"] } });
      await enter(p, "vijaya-1");
      await step(p, "exile");
      await button(p, "Skip scene");
      await step(p, "storm");
      await steer(p);
      await step(p, "land");
      await button(p, "Skip scene");
      await step(p, "help");
      for (const [i, [x, z, d]] of [[13.3, 9, 30], [14.5, 2.2, 180], [9.5, -2.8, 180]].entries()) {
        await use(p, x, z, d);
        await p.getByText(`${i + 1} of 3`).waitFor();
      }
      await go(p, 22, 3, 90);
      await step(p, "red-hands");
      await button(p, "Skip scene");
      await button(p, "Keep it");
      await step(p, "water");
      const s = await saved(p);
      assert.deepEqual([s.items, s.checkpoints["vijaya-1"].step], [["red-earth"], "water"]);
      await p.end();
    },
  },
  camp: {
    async "water, camp, holy man, dog and books, to the end of the part"() {
      const p = await page({ save: at("vijaya-1", "water") });
      await enter(p, "vijaya-1");
      await go(p, 32, -19.6, 180);
      await step(p, "drink");
      await use(p, 32, -19.6, 180);
      await step(p, "gather");
      for (const [x, z] of [[41, -11], [47, -1.5], [38, 8]]) await use(p, x, z, 180);
      await p.getByText("3 of 5").waitFor();
      // Leaving and coming back keeps what was picked up.
      await p.reload();
      await p.locator("button.main").click();
      await playing(p);
      await p.getByText("3 of 5").waitFor();
      for (const [x, z] of [[43, 18], [13, 12]]) await use(p, x, z, 180);
      await step(p, "place");
      await use(p, 25, -6.6, 180);
      await step(p, "build");
      for (let i = 0; i < 3; i++) { await use(p, 25, -4.4, 180); if (i < 2) await p.getByText(`${i + 1} of 3`).waitFor(); }
      await step(p, "tree");
      await go(p, 49, 2, 90);
      await step(p, "holy-man");
      await button(p, "Skip scene");
      await button(p, "Keep it");
      await step(p, "dog");
      await button(p, "Skip scene");
      await p.getByRole("heading", { name: "What the books say" }).waitFor();
      await button(p, "Continue");
      await button(p, "Go to the start page");
      const s = await saved(p);
      assert.ok(s.done.includes("vijaya-1") && s.items.includes("thread"));
      await p.end();
    },
  },
  scenes: {
    async "a scene can be paused, runs to its end by itself, and can be watched again"() {
      const p = await page({ save: { ...at("vijaya-1", "land"), settings: { ...low, caption: "both", calm: true } } });
      await enter(p, "vijaya-1");
      await p.getByText("My prince, look! Land!").waitFor();
      await p.locator(":lang(si)").first().waitFor();
      await p.getByText("Voice not recorded yet").waitFor();
      await button(p, "Pause");
      await p.waitForTimeout(1500);
      await step(p, "land");
      await button(p, "Continue");
      await step(p, "help");
      await p.keyboard.press("Escape");
      await button(p, "Leave");
      await button(p, "Story");
      await p.getByRole("button", { name: /Land/ }).click();
      await playing(p);
      await button(p, "Skip scene");
      await p.getByRole("heading", { name: "Story" }).waitFor();
      assert.equal((await saved(p)).checkpoints["vijaya-1"].step, "help"); // Watching again never changes the journey.
      await p.end();
    },
    async "a hint comes when asked, and the mouse turns the prince and the camera together"() {
      const p = await page({ save: at("vijaya-1", "water") });
      await enter(p, "vijaya-1");
      await p.keyboard.press("h");
      await p.locator(".say", { hasText: "Listen carefully." }).waitFor();
      const before = await p.evaluate(() => window.__game.view());
      await p.locator("canvas").click();
      await p.waitForFunction(() => document.pointerLockElement);
      await p.waitForTimeout(400);
      for (let i = 0; i < 8; i++) { await p.mouse.move(320 + i * 25, 180); await p.waitForTimeout(40); }
      await p.waitForTimeout(500);
      const after = await p.evaluate(() => window.__game.view());
      assert.ok(Math.abs(after.yaw - before.yaw) > 0.1, `turned ${after.yaw - before.yaw}`);
      assert.ok(Math.abs(after.yaw - after.body) < 0.02);
      await p.end();
    },
  },
};

const chosen = process.argv.slice(2);
let failed = 0;
for (const [part, tests] of Object.entries(parts)) {
  if (chosen.length && !chosen.includes(part)) continue;
  for (const [name, run] of Object.entries(tests)) {
    const from = performance.now();
    try { await run(); console.log(`ok   ${name} (${((performance.now() - from) / 1000).toFixed(1)} s)`); } catch (e) {
      failed++;
      const open = browser.contexts().flatMap((c) => c.pages());
      for (const [i, p] of open.entries()) { if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/fail-${i}.jpg`, type: "jpeg" }).catch(() => {}); console.log("     step", await p.locator("#game").getAttribute("data-step").catch(() => "?"), "errors", p.errors); await p.close(); }
      console.log(`FAIL ${name}\n${e.stack}`);
    }
  }
}
await browser.close();
server.close();
process.exit(failed ? 1 : 0);
