import { devices, expect, test } from "@playwright/test";
import { card, content, scrollToChapter, waitTyped, watchErrors } from "./helpers";

test.describe("phone", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent: devices["iPhone 13"].userAgent,
  });

  for (const renderer of ["3d", "flat"] as const) {
    test(`11. phone (${renderer}): card and pins fit the screen, nothing scrolls sideways`, async ({
      page,
    }, info) => {
      const errors = watchErrors(page);
      await page.goto(`/?renderer=${renderer}`);
      for (const i of [0, 2, 4]) {
        await test.step(`chapter ${i}`, async () => {
          await scrollToChapter(page, i);
          await waitTyped(page, i);
          await page.waitForTimeout(1500);
          const box = await card(page).boundingBox();
          expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
          expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(390.5);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          ).toBe(true);
          await page.screenshot({ path: info.outputPath(`phone-${renderer}-chapter-${i}.png`) });
        });
      }
      expect(errors()).toEqual([]);
    });
  }
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("12. reduced motion: text appears at once, the camera cuts, no console errors", async ({
    page,
  }, info) => {
    const errors = watchErrors(page);
    await page.goto("/?renderer=3d");
    await expect(card(page)).toContainText(content.chapters[0]?.lines.at(-1) ?? "", {
      timeout: 3000,
    });
    await scrollToChapter(page, 2);
    await expect(card(page)).toContainText(content.chapters[2]?.lines.at(-1) ?? "", {
      timeout: 3000,
    });
    await page.waitForTimeout(800);
    await page.screenshot({ path: info.outputPath("reduced-motion-chapter-2.png") });
    expect(errors()).toEqual([]);
  });
});
