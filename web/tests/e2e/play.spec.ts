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
  const link = page.getByRole("link", { name: /^Play in 3D/ });
  await expect(link).toHaveCount(1);
  await expect(link).toHaveAttribute("href", /play\/index\.html\?mission=vijaya-1$/);
  await link.click();
  await expect(page.getByRole("heading", { level: 1, name: "The Landing" })).toBeVisible();
  expect(loaded.filter((u) => /\.glb|region|view-/.test(u))).toEqual([]);
  // A new player learns the controls first.
  await page.getByRole("button", { name: "Go to the history room" }).click();
  await expect(page.locator("#game[data-start-ms]")).toBeAttached({ timeout: 60_000 });
  expect(problems).toEqual([]);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Leave" }).click();
  await page.getByRole("link", { name: "Back to the website" }).click();
  await expect(page).toHaveURL(/\/en\/journey$/);
});
