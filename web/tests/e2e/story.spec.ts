import { answer, button, expect, scene, test, toKuveni } from "./helpers";

test("the whole investigation can be finished", async ({ page }) => {
  await toKuveni(page);
  await button(page, "Open the Mahāvaṃsa").click();
  await expect(button(page, "Compare the two accounts")).toBeDisabled();
  await button(page, "Now read the Dīpavaṃsa").click();
  await button(page, "Compare the two accounts").click();

  await button(page, "Check my answer").click();
  await expect(page.getByText("Choose an answer first.")).toBeVisible();
  await answer(page, /must have invented her/);
  await expect(page.getByText("Not quite. Try another answer.")).toBeVisible();
  await expect(button(page, "Take the next file")).toBeDisabled();
  await answer(page, /It does not settle the matter/);
  await expect(page.getByText("That holds up.")).toBeVisible();
  await button(page, "Take the next file").click();

  await answer(page, /Find the original publication/);
  await button(page, "Weigh the evidence").click();
  await answer(page, /the writer preserved this tradition/);
  await button(page, "Build the timelines").click();

  const card = (name: string) => page.locator(".cards > li").filter({ hasText: name });
  await button(page, "Check my answer").click();
  await expect(page.getByText("Choose a clock for every card.")).toBeVisible();
  for (const [name, clock] of [["Fa-Hien", /^When it happened/], ["Vijaya arrives", /^When it happened/], ["takes its present", /^When it was written/], ["is compiled", /^When it was written/]] as const)
    await card(name).getByRole("radio", { name: clock }).check();
  await button(page, "Check my answer").click();
  await expect(page.getByText(/so it should come after it/)).toBeVisible();
  for (let i = 0; i < 3; i++) await card("Fa-Hien").getByRole("button", { name: /Move earlier/ }).click();
  await card("Vijaya arrives").getByRole("button", { name: /Move earlier/ }).click();
  await button(page, "Check my answer").click();
  await button(page, "Close the file").click();

  await scene(page, "The file stays open");
  await expect(page.getByText("Your first guess was “I am not sure”.")).toBeVisible();
  await expect(page.locator(".badges li[data-earned=true]")).toHaveCount(3);

  await page.goto("en/journey");
  await expect(page.getByText("Completed", { exact: true })).toHaveCount(1);
});

test("the story can be played with the keyboard alone", async ({ page }) => {
  await page.goto("en/journey/vijaya-kuveni");
  const press = async (name: string) => {
    for (let i = 0; i < 80; i++) {
      if (await button(page, name).evaluate((el) => el === document.activeElement)) return page.keyboard.press("Enter");
      await page.keyboard.press("Tab");
    }
    throw new Error(`"${name}" cannot be reached with Tab`);
  };
  await expect(button(page, "I am not sure")).toBeEnabled();
  await press("I am not sure");
  await expect(page.getByRole("heading", { name: "What the cave remembers" })).toBeFocused();
  await press("Open the chronicles");
  await press("Follow the ships");
  await expect(page.getByRole("heading", { name: "Two routes to one island" })).toBeFocused();
  await page.getByRole("radio", { name: "The Mahāvaṃsa" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(".stops li")).toHaveCount(4);
  await press("Go ashore");
  await scene(page, "Who tells us about Kuveni?");
});

test("progress survives a reload, and Back returns to the last scene", async ({ page }) => {
  await toKuveni(page);
  await page.reload();
  await scene(page, "Who tells us about Kuveni?");
  await expect(page.getByText("You are back where you left off.")).toBeVisible();
  await button(page, "Open the Dīpavaṃsa").click();
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Dīpavaṃsa");
  await page.goBack();
  await scene(page, "Who tells us about Kuveni?");
  await page.goForward();
  await expect(page.getByRole("heading", { level: 2 })).toContainText("Dīpavaṃsa");
});

test("damaged saved data starts the chapter again instead of breaking it", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("seehaladeepa:progress", '{"vijaya-kuveni":{"chapterId":"vijaya-kuveni","version":1,"current":"gone"}}'));
  await page.goto("en/journey/vijaya-kuveni");
  await scene(page, "A question before the story");
});

test("progress moves with the visitor to another language", async ({ page }) => {
  await toKuveni(page);
  await page.getByRole("link", { name: "සිංහල" }).click();
  await expect(page).toHaveURL(/\/si\/journey\/vijaya-kuveni/);
  await expect(page.locator("html")).toHaveAttribute("lang", "si");
  await scene(page, "Who tells us about Kuveni?");
});

test("the evidence drawer opens, closes with Escape and gives focus back", async ({ page }) => {
  await page.goto("en/journey/vijaya-kuveni");
  const link = page.locator(".scene .evidence-link, .scene a, .scene button").filter({ hasText: "Check the evidence" }).first();
  await link.click();
  const drawer = page.getByRole("dialog", { name: "Evidence" });
  await expect(drawer).toBeVisible();
  await expect(drawer.getByRole("heading", { name: "Evidence", exact: true })).toBeFocused();
  await expect(drawer.getByText("Keep in mind").first()).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(drawer).toBeHidden();
  await expect(link).toBeFocused();
});

test("icons in the map scene stay small", async ({ page }) => {
  await page.goto("en/journey/vijaya-kuveni");
  for (const b of ["I am not sure", "Open the chronicles", "Follow the ships"]) await button(page, b).click();
  const widths = await page.locator(".assessment-icon").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width));
  expect(widths.length).toBeGreaterThan(3);
  expect(Math.max(...widths)).toBeLessThanOrEqual(24);
});
