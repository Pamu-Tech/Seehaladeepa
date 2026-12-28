import { expect, test as base, type Page } from "@playwright/test";

/** Every test fails if the page logs an error or throws. */
export const test = base.extend<{ page: Page }>({
  page: async ({ page }, provide) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("console", (m) => m.type() === "error" && !m.text().includes("status of 404") && problems.push(m.text()));
    await provide(page);
    expect(problems, "errors in the browser console").toEqual([]);
  },
});
export { expect };

export const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: typeof name === "string" });
export const scene = (page: Page, title: string) => expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();

export async function toKuveni(page: Page) {
  await page.goto("en/journey/vijaya-kuveni");
  await button(page, "I am not sure").click();
  await button(page, "Open the chronicles").click();
  await button(page, "Follow the ships").click();
  await button(page, "Go ashore").click();
  await scene(page, "Who tells us about Kuveni?");
}
export async function answer(page: Page, text: RegExp) {
  await page.getByRole("radio", { name: text }).check();
  await button(page, "Check my answer").click();
}
