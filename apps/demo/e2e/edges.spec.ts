import { expect, test } from "@playwright/test";
import edge from "../content/edge.json";
import { card, watchErrors } from "./helpers";

for (const renderer of ["3d", "flat"] as const) {
  test(`16. edge of the Earth (${renderer}): poles, date line and equator render every chapter without errors`, async ({
    page,
  }, info) => {
    const errors = watchErrors(page);
    await page.goto(`/edge?renderer=${renderer}`);
    await expect(card(page)).toBeVisible();
    for (let i = 1; i < edge.chapters.length; i++) {
      await page.evaluate((n) => window.scrollTo(0, n * window.innerHeight), i);
      await expect(card(page)).toContainText(edge.chapters[i]?.title ?? "", { timeout: 15_000 });
      await page.waitForTimeout(renderer === "3d" ? 2500 : 900);
      await page.screenshot({ path: info.outputPath(`edge-${renderer}-${i}.png`) });
      if (renderer === "flat") {
        const stop = edge.chapters[i]?.stop ?? "";
        const box = await page.locator(`[data-stop='${stop}']`).first().boundingBox();
        expect(box, `${stop} pin on screen`).not.toBeNull();
        const vp = page.viewportSize();
        if (box && vp) {
          expect(box.x).toBeGreaterThanOrEqual(0);
          expect(box.x + box.width).toBeLessThanOrEqual(vp.width);
          expect(box.y).toBeGreaterThanOrEqual(0);
          expect(box.y + box.height).toBeLessThanOrEqual(vp.height);
        }
      } else {
        await expect(page.locator("canvas")).toBeVisible();
      }
    }
    expect(errors()).toEqual([]);
  });
}
