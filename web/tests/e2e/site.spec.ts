import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { button, expect, test, toKuveni } from "./helpers";

test("a new player starts with Vijaya, and the cave is not in the journey", async ({ page }) => {
  await page.goto("en");
  await page.getByRole("link", { name: "Start the journey" }).click();
  await expect(page).toHaveURL(/\/en\/journey\/vijaya-kuveni$/);
  await page.goto("en/journey");
  await expect(page.locator('[data-state="locked"]')).toHaveCount(0);
  await expect(page.locator("#first-kings").getByRole("link", { name: /^Open the mission\s*: Vijaya$/ })).toBeVisible();
  await expect(page.locator("main")).not.toContainText("Fa-Hien");
  await expect(page.locator("#anuradhapura [data-state=soon]")).toHaveCount(8);
  await expect(page.locator("main")).not.toContainText("Elara");
  await expect(page.locator("#later-kingdoms")).toContainText("side by side");
});

test("a wrong address is a real 404 with a way home", async ({ page }) => {
  for (const path of ["en/nothing-here", "en/library/nothing-here", "en/journey/forgotten-island", "xx"]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
    await expect(page.getByRole("link").first()).toBeVisible();
  }
});

test("the notebook saves, exports and deletes", async ({ page }) => {
  await page.goto("en/journey/vijaya-kuveni");
  await page.getByText("Check the evidence").first().click();
  await button(page, "Add to notebook").first().click();
  await page.goto("en/notebook");
  await page.getByLabel("Your note").fill("Written long after the event.");
  await page.reload();
  await expect(page.getByLabel("Your note")).toHaveValue("Written long after the event.");
  const [file] = await Promise.all([page.waitForEvent("download"), button(page, "Download notebook").click()]);
  expect(await readFile(await file.path(), "utf8")).toContain("Written long after the event.");
  await button(page, "Delete everything").click();
  await button(page, "Yes, delete").click();
  await expect(page.getByText("Notes and progress deleted.")).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0);
});

test("the library finds Kuveni in three scripts", async ({ page }) => {
  await page.goto("en/library");
  for (const q of ["Kuvaṇṇā", "kuvanna", "කුවේණි", "குவேனி"]) {
    await page.getByRole("searchbox").fill(q);
    await expect(page.locator("main").getByRole("link", { name: /Vijaya/ }).first(), q).toBeVisible();
  }
});

test("later scenes and the open drawer have no accessibility violations", async ({ page }) => {
  const check = async (where: string) => {
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(violations.map((v) => `${where} ${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  };
  await toKuveni(page);
  const title = (id: string) => page.evaluate((current) => {
    const key = "seehaladeepa:progress";
    const all = JSON.parse(localStorage.getItem(key)!);
    const p = all["vijaya-kuveni"];
    all["vijaya-kuveni"] = { ...p, current, visited: [...new Set([...p.visited, current])] };
    localStorage.setItem(key, JSON.stringify(all));
  }, id);
  for (const id of ["cave", "lion", "voyage", "kuveni-mahavamsa", "silence", "case-file", "timelines", "close"]) {
    await title(id);
    await page.reload();
    await expect(page.getByText("You are back where you left off.")).toBeVisible();
    await check(id);
  }
  await page.getByText("Check the evidence").first().click();
  // Colours are only right once the drawer has faded in.
  await page.locator(".drawer[open]").evaluate((d) => Promise.all(d.getAnimations({ subtree: true }).map((x) => x.finished)));
  await check("drawer");
});

test("the site stays out of search engines and sends safe headers", async ({ page, request }) => {
  const r = await page.goto("en");
  expect(r?.headers()["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(await page.locator('meta[name="robots"]').getAttribute("content")).toContain("noindex");
  expect(await (await request.get("robots.txt")).text()).toContain("Disallow: /");
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the chapter can be read in full", async ({ page }) => {
    await page.goto("en/journey/vijaya-kuveni/text");
    for (const text of ["What the cave remembers", "Two clocks", "The file stays open"]) await expect(page.getByRole("heading", { name: text })).toBeVisible();
  });
});

test("reduced motion switches animations off", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("en/journey/vijaya-kuveni");
  const longest = await page.evaluate(() => Math.max(0, ...document.getAnimations().map((a) => Number(a.effect?.getComputedTiming().duration ?? 0))));
  expect(longest).toBeLessThanOrEqual(1);
});

test("the start buttons stay clear of the drawing at every size", async ({ page }) => {
  for (const locale of ["en", "si", "ta"])
    for (const width of [320, 375, 600, 959]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto(locale);
      const gap = await page.evaluate(() => document.querySelector(".hero-surface")!.getBoundingClientRect().top - document.querySelector(".hero-sky .actions")!.getBoundingClientRect().bottom);
      expect(gap, `${locale} at ${width}`).toBeGreaterThanOrEqual(0);
    }
});
