import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { card, waitTyped } from "./helpers";

// WCAG 2.x A and AA rules axe can check automatically. This catches missing names, roles, contrast and
// landmarks; it does not replace a pass with a real screen reader.
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const [name, url] of [
  ["3D globe", "/?renderer=3d&terrain=0"],
  ["flat map", "/?renderer=flat"],
] as const) {
  test(`a11y: ${name} has no automatically detectable WCAG A/AA violations`, async ({ page }) => {
    await page.goto(url);
    await expect(card(page)).toBeVisible();
    // scan the settled page: a card that is still fading in gives false contrast readings
    await waitTyped(page, 0);
    const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const summary = results.violations.map((v) => ({
      id: v.id,
      impact: v.impact,
      nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
    }));
    expect(summary).toEqual([]);
  });
}
