import { expect, test } from "@playwright/test";

// The game has its own tests in game/. These only check that the website serves it and links to it.
test("the 3D game opens from the journey page and starts under the site's security rules", async ({ page }) => {
  test.setTimeout(90_000);
  const problems: string[] = [];
  page.on("console", (m) => m.type() === "error" && problems.push(m.text()));
  page.on("pageerror", (e) => problems.push(e.message));
  const loaded: string[] = [];
  page.on("request", (r) => loaded.push(r.url()));
  await page.goto("en/journey");
  // The first king and the optional cave. Vijaya can be played without the cave.
  await expect(page.getByRole("link", { name: /^Play in 3D/ })).toHaveCount(2);
  await expect(page.getByRole("link", { name: /^Play in 3D\s*: Vijaya/ })).toHaveAttribute("href", /play\/index\.html\?mission=vijaya$/);
  await expect(page.getByText("3D version coming soon")).toHaveCount(0);
  await page.getByRole("link", { name: "Learn the controls in the 3D archive" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "The archive" })).toBeVisible();
  expect(loaded.filter((u) => /\.glb|region|view-/.test(u))).toEqual([]);
  await page.getByText("Picture quality and speed test").click();
  await page.getByLabel("Quality").selectOption("low");
  await page.getByRole("button", { name: "Enter in 3D" }).click();
  await expect(page.locator("#game[data-start-ms]")).toBeAttached({ timeout: 60_000 });
  expect(problems).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Leave" }).click();
  await page.getByRole("link", { name: "Back to the website" }).click();
  await expect(page).toHaveURL(/\/en\/journey$/);
});

test("a mission finished in 3D counts on the website", async ({ page }) => {
  await page.goto("play/index.html?mission=fa-hien-lena");
  const chapter = (await (await page.request.get("play/data/fa-hien-lena.json")).json()).chapter as { id: string; version: number; entry: string };
  // The game's own tests check that it writes exactly this.
  await page.evaluate((c) => localStorage.setItem("seehaladeepa:progress", JSON.stringify({ [c.id]: { chapterId: c.id, version: c.version, current: c.entry, visited: [c.entry], openedPassages: [], solved: [], attempts: {}, remembered: {}, earned: ["critical-reader"], completed: true } })), chapter);
  await page.goto("en/journey");
  await expect(page.locator('[data-state="done"]').getByRole("heading", { name: "Fa-Hien Lena" })).toBeVisible();
  await expect(page.locator('[data-state="ready"]')).toHaveCount(1);
});
