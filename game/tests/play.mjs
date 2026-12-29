// Plays the finished build in a real browser, from start to end. Run `npm run build` first.
// The build is served under a path, as it will be on the real site.
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
import { chromium } from "playwright";

const PATH = "/games/seehaladeepa/";
const dist = new URL("../dist/", import.meta.url);
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".webp": "image/webp", ".m4a": "audio/mp4", ".glb": "model/gltf-binary" };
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
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--autoplay-policy=no-user-gesture-required"] });

async function page(expectErrors = false) {
  const p = await browser.newPage({ viewport: { width: 800, height: 450 } });
  p.setDefaultTimeout(60_000);
  p.requests = [];
  p.errors = [];
  p.on("request", (r) => p.requests.push(r.url().replace(home, "")));
  p.on("pageerror", (e) => p.errors.push(e.message));
  p.on("console", (m) => m.type() === "error" && p.errors.push(m.text()));
  p.end = async () => { if (!expectErrors) assert.deepEqual(p.errors, []); await p.close(); };
  return p;
}
const enter = async (p, mission, more = "") => {
  await p.goto(`${home}?tour&mission=${mission}${more}`);
  await p.click("summary");
  await p.selectOption("#quality", "low");
  await p.click("#enter");
  await p.waitForSelector("#game[data-start-ms]");
};
const step = (p, s) => p.waitForSelector(`#game[data-step="${s}"]`, { state: "attached" });
const go = (p, x, z, d) => p.evaluate((a) => window.__go(...a), [x, z, d]);
const act = (p, text) => p.getByRole("button", { name: `Press E to ${text}` }).click();
const button = (p, name) => p.getByRole("button", { name, exact: true }).click();
const saved = (p, id) => p.evaluate((k) => JSON.parse(localStorage.getItem(`seehaladeepa:3d:${k}`)), id);
/** Waits for drawn frames, not for time, because a slow computer may draw only one in a second. */
const frames = (p, n = 20) => p.evaluate((left) => new Promise((done) => { const next = () => (left-- ? requestAnimationFrame(next) : done()); next(); }), n);
/** Lets the person finish, line by line, with the keyboard. */
const listen = async (p, after) => {
  for (let i = 0; i < 6 && (await p.locator("#game").getAttribute("data-step")) !== after; i++) { await p.locator("canvas").press("e"); await p.waitForTimeout(700); }
  await step(p, after);
};

const tests = {
  async "the front page does not load any 3D"() {
    const p = await page();
    await p.goto(home, { waitUntil: "networkidle" });
    assert.ok(!p.requests.some((u) => /game|region|view|glb|terrain/.test(u)), p.requests.join());
    await p.end();
  },
  async "heavy: the archive teaches the controls, and leads on to the cave"() {
    const p = await page();
    await enter(p, "archive-tutorial");
    await step(p, "walk");
    await p.keyboard.down("w");
    await step(p, "turn");
    await p.keyboard.up("w");
    await p.keyboard.down("q");
    await step(p, "welcome");
    await p.keyboard.up("q");
    await go(p, 0.9, -0.3, 180);
    await act(p, "talk to the archivist");
    await p.getByText("The record on this island's past is unfinished.").waitFor();
    // A pause must hold the talk, and the caption with it.
    await p.keyboard.press("Escape");
    await p.waitForTimeout(6000);
    assert.match(await p.locator(".lines p").textContent(), /unfinished/);
    await p.getByLabel("Subtitles").selectOption("both");
    await button(p, "Continue");
    await p.locator('.lines [lang="si"]').waitFor();
    await listen(p, "look");
    for (const [x, z, d, name] of [[-2.9, 0.6, 180, "read the palm-leaf bundle"], [2.9, 0.6, 180, "study the drawing of layers"], [0, -2.9, 180, "study the wall map"]]) {
      await go(p, x, z, d);
      await act(p, name);
      await button(p, "Add to notebook");
    }
    await step(p, "sort");
    await go(p, 0.9, -0.3, 180);
    await act(p, "talk to the archivist");
    const choose = (item, label) => p.getByRole("group", { name: item }).getByLabel(label).check();
    await choose("Vijaya's grandfather was a lion.", "Found in the ground");
    await choose("People were using Fa-Hien Lena about 48,000 years ago.", "Found in the ground");
    await button(p, "Check");
    await p.getByText("1 of 3 fit").waitFor();
    await choose("Vijaya's grandfather was a lion.", "Told in a text");
    await choose("The exact place where Vijaya landed.", "Not settled");
    await button(p, "Check");
    await p.getByText("All of them fit.").waitFor();
    await button(p, "Continue");
    await step(p, "send");
    await act(p, "talk to the archivist");
    await listen(p, "done");
    await button(p, "Go to the next mission");
    await step(p, "path");
    assert.equal(await p.locator("canvas").count(), 1);
    await p.end();
  },
  async "heavy: the cave can be played to the end, resumed half way, and tells the website"() {
    const p = await page();
    await enter(p, "fa-hien-lena");
    await go(p, 17, 6, -90);
    await step(p, "welcome");
    await go(p, 5, -4.4, -100);
    await act(p, "talk to the guide");
    await p.getByText("People were already using this cave about 48,000 years ago.").waitFor();
    await listen(p, "finds");
    await go(p, -1.4, 4.4, -90);
    await act(p, "study the charcoal");
    await button(p, "Add to notebook");
    // Leave in the middle. The step, the evidence and the place are all kept.
    await p.keyboard.press("Escape");
    await button(p, "Leave");
    await p.getByRole("button", { name: "Enter in 3D" }).waitFor();
    assert.equal(await p.locator("canvas").count(), 0);
    const half = await saved(p, "fa-hien-lena");
    assert.deepEqual([half.step, half.seen], ["finds", ["charcoal"]]);
    await p.reload();
    await p.click("summary");
    await p.selectOption("#quality", "low");
    await p.click("#enter");
    await step(p, "finds");
    await p.waitForFunction(() => window.__at && Math.hypot(window.__at()[0] + 1.4, window.__at()[1] - 4.4) < 0.5);
    for (const [x, z, d, name] of [[2.6, -6.3, -90, "study the bones"], [2.6, -8.2, -90, "study the worked bone"]]) {
      await go(p, x, z, d);
      await act(p, name);
      await button(p, "Add to notebook");
    }
    await step(p, "doubt");
    await go(p, 5, -4.4, -100);
    await act(p, "talk to the guide");
    await listen(p, "later");
    await go(p, -1.4, 2.4, -90);
    await act(p, "study the upper layers");
    await button(p, "Add to notebook");
    await step(p, "entry");
    await go(p, 5, -4.4, -100);
    await act(p, "talk to the guide");
    await p.getByRole("button", { name: /yakkhas/ }).click();
    await p.getByText("names no people from the chronicles").waitFor();
    await p.getByRole("button", { name: /hunted in this rainforest/ }).click();
    await button(p, "See what you know now");
    await p.getByRole("heading", { name: "Still open" }).waitFor();
    await button(p, "Keep looking around");
    await p.keyboard.press("n");
    await p.getByText("Butchered and burnt animal bones").waitFor();
    await p.keyboard.press("Escape");
    const web = await p.evaluate(() => JSON.parse(localStorage.getItem("seehaladeepa:progress")));
    assert.equal(web["forgotten-island"].completed, true);
    await p.end();
  },
  async "heavy: Vijaya can be played from start to end, in both tellings"() {
    const p = await page();
    await p.goto(home);
    // A new player gets this mission first, with nothing else played.
    assert.equal(await p.locator("#title").textContent(), "Vijaya");
    await enter(p, "vijaya");
    await step(p, "turn");
    await p.keyboard.down("q");
    await step(p, "walk");
    await p.keyboard.up("q");
    await go(p, 11, 27, 195);
    await p.keyboard.down("w");
    await step(p, "run");
    await p.keyboard.down("Shift");
    await step(p, "brief");
    await p.keyboard.up("w");
    await p.keyboard.up("Shift");
    const find = async (x, z, d, name) => { await go(p, x, z, d); await act(p, name); await button(p, "Add to notebook"); };
    await go(p, 16, 8, 100);
    await act(p, "talk to the guide");
    await p.getByText("This shore is invented.").waitFor();
    await listen(p, "landing");
    await p.getByText("Shown as told in the Mahāvaṃsa").waitFor();
    await find(8.4, -8.6, -90, "study the ship");
    await find(16, -2.6, 120, "read the harbour post");
    await find(10, 2.5, -90, "study the blank sign");
    await find(12.8, 12.6, -120, "study the lamp");
    await step(p, "men");
    await go(p, 11.4, -12.6, -110);
    await act(p, "talk to the follower");
    await p.getByText("The follower, a figure from the story:").waitFor();
    await listen(p, "leader");
    await go(p, 26.4, -8.4, 110);
    await act(p, "talk to Vijaya");
    await listen(p, "meeting");
    await go(p, 36.2, -13.4, 100);
    await act(p, "talk to Kuvaṇṇā");
    await listen(p, "story");
    await find(36.4, -15.8, 90, "study the spindle");
    await find(38.4, -21.4, 135, "study the drum");
    await find(50, -8.8, 120, "study the stone by the hill path");
    await step(p, "switch");
    // The table is in the way of standing at the exact place, as for a real player.
    await go(p, 26, 6.4, 180);
    await act(p, "use the reading place");
    await button(p, "Show the Dīpavaṃsa");
    await step(p, "changes");
    await p.getByText("Shown as told in the Dīpavaṃsa").waitFor();
    // Leave and come back. The telling is kept.
    await p.keyboard.press("Escape");
    await button(p, "Leave");
    await p.getByRole("button", { name: "Enter in 3D" }).click();
    await step(p, "changes");
    await p.getByText("Shown as told in the Dīpavaṃsa").waitFor();
    await p.waitForFunction(() => window.__go);
    await find(36.2, -13.4, 100, "study the empty bank");
    assert.equal(await p.getByRole("button", { name: /talk to Kuvaṇṇā/ }).count(), 0);
    await find(19.8, -5.8, -50, "read the second harbour post");
    await find(7.8, -14.2, -110, "study the reddened hands");
    await step(p, "sort");
    await go(p, 16, 8, 100);
    await act(p, "talk to the guide");
    const choose = (item, label) => p.getByRole("group", { name: item }).getByLabel(label, { exact: true }).check();
    await choose("Vijaya meets Kuvaṇṇā by a pond.", "Mahāvaṃsa only");
    await choose("The ship stays for three months at Bharukaccha.", "Dīpavaṃsa only");
    await choose("The earth reddens the men's hands, and the place is named for it.", "Dīpavaṃsa only");
    await choose("Vijaya and his followers are sent away by ship.", "Both");
    await choose("The exact place of the landing on today's map.", "Neither");
    await button(p, "Check");
    await p.getByText("4 of 5 fit").waitFor();
    await choose("The earth reddens the men's hands, and the place is named for it.", "Both");
    await button(p, "Check");
    await button(p, "Continue");
    await step(p, "file");
    await go(p, 29.6, 9, 40);
    await act(p, "open the case file");
    await p.getByText("The original publications have not been obtained").waitFor();
    await button(p, "Add to notebook");
    await step(p, "last");
    await go(p, 16, 8, 100);
    await act(p, "talk to the guide");
    await p.getByRole("button", { name: "The later writer must have invented her." }).click();
    await p.getByText("That goes further than the evidence.").waitFor();
    await p.getByRole("button", { name: /It does not settle the matter/ }).click();
    await button(p, "See what you know now");
    await p.getByText("Next king: Panduvasudeva. Coming soon.").waitFor();
    const web = await p.evaluate(() => JSON.parse(localStorage.getItem("seehaladeepa:progress")));
    assert.equal(web["vijaya-kuveni"].completed, true);
    await p.end();
  },
  async "heavy: the sea stops the player, who can walk along it"() {
    const p = await page();
    await enter(p, "vijaya");
    await go(p, 4, 8, -90);
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForTimeout(6000);
    const [x] = await p.evaluate(() => window.__at());
    assert.ok(x < 3 && x > -6, `ended at ${x}`);
    await p.end();
  },
  async "the Vijaya reading version names both tellings and shows the empty frame"() {
    const p = await page();
    await p.goto(`${home}?mission=vijaya`);
    await p.click("#read");
    for (const t of ["Vijaya, a figure from the story", "The empty bank (in the Dīpavaṃsa)", "No picture. The original publications have not been obtained", "What can you conclude from that alone?", "Next king: Panduvasudeva. Coming soon."]) await p.getByText(t).first().waitFor();
    assert.ok(!p.requests.some((u) => u.includes("glb")));
    await p.end();
  },
  async "heavy: rock and walls stop the player"() {
    const p = await page();
    await enter(p, "archive-tutorial");
    await go(p, 0, 3, 0);
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForTimeout(4000);
    const room = await p.evaluate(() => window.__at());
    assert.ok(room[1] < 4.4, `walked through the door to ${room}`);
    await p.keyboard.up("w");
    await enter(p, "fa-hien-lena");
    await go(p, -5, -9, -90);
    await p.keyboard.down("Shift");
    await p.keyboard.down("w");
    await p.waitForTimeout(11_000);
    const cave = await p.evaluate(() => window.__at());
    assert.ok(cave[0] < -5.2 && cave[0] > -14, `ended at ${cave}`);
    await p.end();
  },
  async "a failed download offers the reading version, and it works"() {
    const p = await page(true);
    await p.route("**/shelter.glb", (r) => r.abort());
    await p.goto(`${home}?mission=fa-hien-lena`);
    await p.click("#enter");
    await p.getByText("The scene did not load").waitFor();
    await p.click("#read");
    await p.getByText("Butchered and burnt animal bones").waitFor();
    await p.getByText("Which sentence can the cave support?").waitFor();
    await p.end();
  },
  async "loading can be cancelled"() {
    const p = await page();
    await p.route("**/guide.glb", () => {});
    await p.goto(home);
    await p.click("#enter");
    await p.click("#cancel");
    await p.waitForFunction(() => !document.querySelector("#enter").disabled);
    assert.ok(await p.locator("#problem").isHidden());
    await p.end();
  },
  async "a browser without WebGL 2 gets a clear message"() {
    const p = await page(true);
    await p.addInitScript(() => { const f = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { return t === "webgl2" ? null : f.call(this, t, ...a); }; });
    await p.goto(home);
    await p.click("#enter");
    await p.getByText("This browser cannot show 3D").waitFor();
    assert.ok(!p.requests.some((u) => u.includes("glb")));
    await p.end();
  },
  async "heavy: a key pressed just as a panel closes is not lost"() {
    const p = await page();
    await enter(p, "archive-tutorial");
    await p.keyboard.press("Escape");
    await p.getByRole("heading", { name: "Paused" }).waitFor();
    // Both in one go, with no frame or event in between, as on a slow computer.
    await p.evaluate(() => {
      [...document.querySelectorAll("dialog button")].find((b) => b.textContent === "Continue").click();
      document.querySelector("canvas").dispatchEvent(new KeyboardEvent("keydown", { code: "KeyN", bubbles: true }));
    });
    await p.getByRole("heading", { name: "Notebook" }).waitFor({ timeout: 10_000 });
    assert.equal(await p.locator("dialog").count(), 1);
    await p.end();
  },
  async "heavy: the mouse turns the character, and is let go when something opens"() {
    const p = await page();
    await enter(p, "archive-tutorial");
    const view = () => p.evaluate(() => window.__view());
    const held = (on) => p.waitForFunction((x) => (document.pointerLockElement === document.querySelector("canvas")) === x, on);
    const near = (a, b) => assert.ok(Math.abs(a - b) < 0.02, `${a} is not ${b}`);
    // The same event a real mouse gives, with an exact distance.
    const mouse = async (dx, dy) => { await p.evaluate(([x, y]) => document.querySelector("canvas").dispatchEvent(new PointerEvent("pointermove", { movementX: x, movementY: y, bubbles: true })), [dx, dy]); await frames(p); };
    await p.getByText("Click the scene to look").waitFor();
    await p.mouse.click(400, 250);
    await held(true);
    await p.getByText("Click the scene to look").waitFor({ state: "hidden" });
    await p.waitForTimeout(400);
    const a = await view();
    await mouse(200, 0);
    const b = await view();
    near(b.yaw - a.yaw, -0.44);
    near(b.body, b.yaw);
    near(b.pitch, a.pitch);
    await mouse(0, 5000);
    near((await view()).pitch, 0.95);
    near((await view()).yaw, b.yaw);
    // A step sideways keeps the character facing the same way.
    const [x, z] = await p.evaluate(() => window.__at());
    await p.keyboard.down("d");
    await p.waitForFunction(([x, z]) => Math.hypot(window.__at()[0] - x, window.__at()[1] - z) > 0.4, [x, z]);
    await p.keyboard.up("d");
    near((await view()).body, b.yaw);
    const [x2, z2] = await p.evaluate(() => window.__at());
    const moved = [x2 - x, z2 - z];
    near((moved[0] * Math.sin(b.yaw) + moved[1] * Math.cos(b.yaw)) / Math.hypot(...moved), 0);
    // An open notebook frees the mouse and holds the view.
    await p.keyboard.press("n");
    await p.getByRole("heading", { name: "Notebook" }).waitFor();
    await held(false);
    const c = await view();
    await mouse(300, -300);
    assert.deepEqual(await view(), c);
    await button(p, "Close");
    await held(true);
    // Losing the mouse, as Escape does, opens the pause menu with the settings.
    await p.evaluate(() => document.exitPointerLock());
    await p.getByRole("heading", { name: "Paused" }).waitFor();
    await p.locator("dialog").getByLabel("Mouse sensitivity", { exact: true }).fill("2");
    await p.locator("dialog output").getByText("2.0").waitFor();
    await p.locator("dialog").getByLabel("Invert up/down").check();
    await button(p, "Continue");
    await p.mouse.click(400, 250);
    await held(true);
    await p.getByText("Click the scene to look").waitFor({ state: "hidden" });
    await p.waitForTimeout(400);
    const d = await view();
    await mouse(100, 100);
    const e = await view();
    near(e.yaw - d.yaw, -0.44);
    near(e.pitch - d.pitch, -0.44);
    await p.keyboard.down("q");
    await p.waitForFunction((yaw) => window.__view().yaw > yaw + 0.2, e.yaw);
    await p.keyboard.up("q");
    await p.reload();
    await p.getByText("Mouse settings").click();
    assert.equal(await p.locator("#mouse").getByLabel("Mouse sensitivity", { exact: true }).inputValue(), "2");
    assert.ok(await p.getByLabel("Invert up/down").isChecked());
    await button(p, "Reset mouse sensitivity");
    assert.deepEqual(await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("seehaladeepa:3d:settings")); return [s.sensitivity, s.invert]; }), [1, true]);
    await p.end();
  },
  async "heavy: where the mouse cannot be captured, dragging turns"() {
    const p = await page();
    await p.addInitScript(() => { Element.prototype.requestPointerLock = () => Promise.reject(new Error("refused")); });
    await enter(p, "archive-tutorial");
    const yaw = () => p.evaluate(() => window.__view().yaw);
    await frames(p);
    const a = await yaw();
    await p.mouse.move(300, 250);
    await p.mouse.move(500, 250, { steps: 5 });
    await frames(p);
    assert.equal(await yaw(), a);
    await p.mouse.down();
    await p.mouse.move(300, 250, { steps: 5 });
    await p.mouse.up();
    await frames(p);
    assert.ok(Math.abs(await yaw() - a - 0.44) < 0.03, `turned ${await yaw() - a}`);
    await p.end();
  },
  async "heavy: a lost graphics card returns to the front page with progress saved"() {
    const p = await page(true);
    await enter(p, "archive-tutorial");
    await p.evaluate(() => document.querySelector("canvas").getContext("webgl2").getExtension("WEBGL_lose_context").loseContext());
    await p.getByText("The graphics card stopped the 3D view").waitFor();
    assert.equal((await saved(p, "archive-tutorial")).step, "walk");
    await p.end();
  },
  async "heavy: the speed test gives results for each quality"() {
    const p = await page();
    await p.goto(`${home}?seconds=3&width=320&mission=fa-hien-lena`);
    await p.click("summary");
    await p.click("#bench");
    const area = p.locator("#results textarea");
    await area.waitFor({ timeout: 110_000 });
    const r = JSON.parse(await area.inputValue());
    assert.deepEqual(r.runs.map((x) => x.quality), ["low", "medium", "high"]);
    assert.deepEqual([r.width, r.height], [320, 180]);
    for (const x of r.runs) assert.ok(x.frames > 0 && x.p95Ms >= x.medianMs && x.maxTriangles > 10_000);
    console.log(JSON.stringify(r));
    await p.end();
  },
};
let failed = 0;
const run = async ([name, f]) => {
  const t = Date.now();
  try { await f(); console.log(`ok    ${name} (${Date.now() - t} ms)`); }
  catch (e) { failed++; console.log(`FAIL  ${name}\n${e.stack}`); }
};
const list = Object.entries(tests).filter(([n]) => n.includes(process.argv[2] ?? ""));
// The ones that draw the forest need the whole processor, so they take turns.
const heavy = ([n]) => n.startsWith("heavy");
await Promise.all(list.filter((t) => !heavy(t)).map(run));
for (const t of list.filter(heavy)) await run(t);
await browser.close();
server.close();
process.exitCode = failed ? 1 : 0;
