import { expect, test } from "@playwright/test";
import { card, content, watchErrors } from "./helpers";

// /quickstart is the README's own page: <Journey> straight from a server component.
test("the README quickstart page draws the globe and Next moves the story", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/quickstart");
  await expect(card(page)).toContainText(content.chapters[0]?.title ?? "");
  await expect(page.locator("canvas")).toHaveCount(1, { timeout: 30_000 });
  await page
    .getByRole("button", { name: /Show me|Next/ })
    .first()
    .click();
  await expect(card(page)).toContainText(content.chapters[1]?.title ?? "", { timeout: 60_000 });
  expect(errors()).toEqual([]);
});
