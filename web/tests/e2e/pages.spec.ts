import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "./helpers";

const paths = ["", "/journey", "/journey/forgotten-island", "/journey/vijaya-kuveni", "/journey/vijaya-kuveni/text", "/timeline", "/evidence", "/library", "/library/vijaya-and-kuveni", "/notebook", "/about"];

for (const path of paths)
  test(`en${path} has no accessibility violations`, async ({ page }) => {
    await page.goto(`en${path}`);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze();
    expect(violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" | ")}`)).toEqual([]);
  });

test("nothing scrolls sideways at any size or language", async ({ page }) => {
  test.slow();
  const wide: string[] = [];
  for (const locale of ["en", "si", "ta"])
    for (const path of paths) {
      await page.goto(`${locale}${path}`);
      for (const width of [320, 375, 768, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) wide.push(`${locale}${path} at ${width}: ${over}px`);
      }
    }
  expect(wide).toEqual([]);
});
