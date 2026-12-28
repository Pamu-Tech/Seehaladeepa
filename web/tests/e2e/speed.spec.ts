import { get } from "node:http";
import { expect, test } from "./helpers";

/**
 * Bytes the server sends for one address, counted before anything on this computer can unpack them.
 * Some antivirus web filters unpack files on their way to the browser and leave this header behind.
 */
const unpackedByFilter = "x-content-encoding-over-network";
const sentBytes = (url: string) =>
  new Promise<number>((done, fail) => {
    get(url, { headers: { "accept-encoding": "gzip" } }, (r) => {
      let bytes = r.rawHeaders.join("").length;
      if (r.statusCode !== 200 || r.headers["content-encoding"] !== "gzip") return fail(new Error(`${url} was not sent compressed`));
      r.on("data", (d: Buffer) => { bytes += d.length; }).on("end", () => done(bytes)).on("error", fail);
    }).on("error", fail);
  });

/** Limits for a first visit on a phone, compressed. Raise one only on purpose, and record why in docs/DECISIONS.md. */
const total = 380_000;
const scripts = 200_000;

for (const path of ["en", "si", "ta", "en/journey", "en/journey/vijaya-kuveni", "en/library/vijaya-and-kuveni"])
  test(`${path} stays light`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    const files = new Map<string, { url: string; script: boolean; unpacked: boolean }>();
    const finished: { id: string; bytes: number }[] = [];
    cdp.on("Network.responseReceived", (e) => files.set(e.requestId, { url: e.response.url, script: e.type === "Script", unpacked: Object.keys(e.response.headers).some((h) => h.toLowerCase() === unpackedByFilter) }));
    cdp.on("Network.loadingFinished", (e) => finished.push({ id: e.requestId, bytes: e.encodedDataLength }));
    await page.goto(path, { waitUntil: "networkidle" });
    const size = { all: 0, script: 0 };
    for (const { id, bytes } of finished) {
      const file = files.get(id);
      const real = file?.unpacked ? await sentBytes(file.url) : bytes;
      size.all += real;
      if (file?.script) size.script += real;
    }
    console.log(`first visit to ${path}:`, JSON.stringify(size));
    test.info().annotations.push({ type: "bytes", description: JSON.stringify(size) });
    expect(size.all).toBeGreaterThan(50_000);
    expect(size.script).toBeLessThan(scripts);
    expect(size.all).toBeLessThan(total);
    await page.close();
  });

test("the story stays smooth on a slow phone", async ({ browser, baseURL }) => {
  const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
  const cdp = await page.context().newCDPSession(page);
  await page.addInitScript(() => {
    const w = window as unknown as { seen: { shift: number; paint: number; slowest: number } };
    w.seen = { shift: 0, paint: 0, slowest: 0 };
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean }; if (!s.hadRecentInput) w.seen.shift += s.value; })).observe({ type: "layout-shift", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.seen.paint = e.startTime; })).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => l.getEntries().forEach((e) => { w.seen.slowest = Math.max(w.seen.slowest, e.duration); })).observe({ type: "event", buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 90_000 });
  await page.goto("en/journey/vijaya-kuveni", { waitUntil: "networkidle" });
  for (const name of ["I am not sure", "Go to the oldest layer", "Open the chronicles", "The pattern", "Follow the ships", "Go ashore"]) await page.getByRole("button", { name, exact: true }).click();
  await page.waitForTimeout(300);
  const seen = await page.evaluate(() => (window as unknown as { seen: { shift: number; paint: number; slowest: number } }).seen);
  console.log("speed on a slow phone:", JSON.stringify(seen));
  expect(seen.paint).toBeLessThan(2500);
  expect(seen.shift).toBeLessThan(0.1);
  expect(seen.slowest).toBeLessThan(200);
  await page.close();
});
