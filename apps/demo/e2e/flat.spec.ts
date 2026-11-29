import { expect, test } from "@playwright/test";
import { content, scrollToChapter, stopIds, watchErrors } from "./helpers";

test("8. flat map: every chapter frames its place; pins, legs and traveller appear as the story moves", async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=flat");
  await expect(page.locator("[data-stop]")).toHaveCount(stopIds.length);
  const vp = page.viewportSize() ?? { width: 1280, height: 800 };
  const drawn = async () =>
    page
      .locator("svg path:not([data-land])")
      .evaluateAll((els) => els.filter((e) => (e.getAttribute("d") ?? "") !== "M0 0").length);

  for (let i = 0; i < content.chapters.length; i++) {
    await test.step(`chapter ${i}: ${content.chapters[i]?.title}`, async () => {
      await scrollToChapter(page, i);
      await page.waitForTimeout(1400);
      const stop = content.chapters[i]?.stop;
      if (stop) {
        const box = await page.locator(`[data-stop="${stop}"]`).boundingBox();
        expect(box, `pin ${stop}`).not.toBeNull();
        expect((box?.x ?? -1) >= 0 && (box?.x ?? 9999) <= vp.width).toBe(true);
        expect((box?.y ?? -1) >= 0 && (box?.y ?? 9999) <= vp.height).toBe(true);
      }
      await page.screenshot({ path: info.outputPath(`flat-chapter-${i}.png`) });
    });
  }
  expect(await drawn()).toBeGreaterThan(0);
  await expect(page.locator("[data-traveller] span").first()).toBeVisible();
  await expect(page.locator("[data-area='east-africa']")).toHaveCount(1);
  await expect(page.locator("path[data-land]")).toHaveCSS("vector-effect", "non-scaling-stroke");
  expect(errors()).toEqual([]);
});

test("9. flat map: the Mumbai to Auckland leg stays one clean line across the Pacific edge of the map", async ({
  page,
}, info) => {
  await page.goto("/?renderer=flat");
  await scrollToChapter(page, 5);
  await page.waitForTimeout(1500);
  const ds = await page
    .locator("svg path:not([data-land])")
    .evaluateAll((els) => els.map((e) => e.getAttribute("d") ?? ""));
  const longest = ds.sort((a, b) => b.length - a.length)[0] ?? "";
  const xs = [...longest.matchAll(/[ML]([-\d.]+) /g)].map((m) => Number(m[1]));
  const jumps = xs.slice(1).map((x, i) => Math.abs(x - (xs[i] ?? x)));
  expect(Math.max(...jumps, 0)).toBeLessThan(400);
  await page.screenshot({ path: info.outputPath("flat-dateline-leg.png") });
});

test("10. if the browser has no WebGL, the page falls back to the flat map by itself", async ({
  page,
}, info) => {
  await page.addInitScript(() => {
    const real = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (
      this: HTMLCanvasElement,
      type: string,
      ...rest: unknown[]
    ) {
      if (/webgl/i.test(type)) return null;
      return (real as (...a: unknown[]) => unknown).call(this, type, ...rest) as never;
    } as typeof real;
  });
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.locator("[data-stop]")).toHaveCount(stopIds.length);
  await expect(page.locator("canvas")).toHaveCount(0);
  await scrollToChapter(page, 3);
  await page.screenshot({ path: info.outputPath("no-webgl-fallback.png") });
  expect(errors()).toEqual([]);
});
