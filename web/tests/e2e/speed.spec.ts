import { expect, test } from "./helpers";

/** Limits for a first visit on a phone, compressed. Raise one only on purpose, and record why in docs/DECISIONS.md. */
const total = 380_000;
const scripts = 200_000;

for (const path of ["en", "si", "ta", "en/journey", "en/journey/vijaya-kuveni", "en/library/vijaya-and-kuveni"])
  test(`${path} stays light`, async ({ browser, baseURL }) => {
    const page = await browser.newPage({ baseURL, viewport: { width: 375, height: 812 } });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Network.enable");
    const types = new Map<string, string>();
    const size = { all: 0, script: 0 };
    cdp.on("Network.responseReceived", (e) => types.set(e.requestId, e.type));
    cdp.on("Network.loadingFinished", (e) => {
      size.all += e.encodedDataLength;
      if (types.get(e.requestId) === "Script") size.script += e.encodedDataLength;
    });
    await page.goto(path, { waitUntil: "networkidle" });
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
