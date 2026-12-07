import { devices, expect, test } from "@playwright/test";
import { card, content, scrollToChapter, settle, waitTyped, watchErrors } from "./helpers";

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
      for (const i of [0, 2, 4, 5]) {
        await test.step(`chapter ${i}`, async () => {
          await scrollToChapter(page, i);
          await waitTyped(page, i);
          await settle(page);
          const box = await card(page).boundingBox();
          expect(box?.x ?? -1).toBeGreaterThanOrEqual(0);
          expect((box?.x ?? 0) + (box?.width ?? 999)).toBeLessThanOrEqual(390.5);
          expect(
            await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
          ).toBe(true);
          // every button and link sits inside the card (the last chapter has the most)
          const cardBox = await card(page).boundingBox();
          for (const el of await card(page).locator("button, a").all()) {
            const b = await el.boundingBox();
            if (!b || !cardBox) continue;
            expect(b.x + b.width, "control inside card, right edge").toBeLessThanOrEqual(
              cardBox.x + cardBox.width + 0.5,
            );
            expect(b.x, "control inside card, left edge").toBeGreaterThanOrEqual(cardBox.x - 0.5);
          }
          await page.screenshot({ path: info.outputPath(`phone-${renderer}-chapter-${i}.png`) });
        });
      }
      expect(errors()).toEqual([]);
    });
  }
});

test.describe("phone flick", () => {
  test.use({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    userAgent: devices["iPhone 13"].userAgent,
  });

  test("17. a hard flick to the end flies the story leg by leg, smoothly, instead of in a blink", async ({
    page,
  }, info) => {
    const errors = watchErrors(page);
    await page.goto("/?renderer=flat");
    await expect(card(page)).toBeVisible();
    await page.waitForTimeout(1000);
    // the whole story in one flick: the page jumps to the last chapter at once
    const samples: { t: number; x: number; y: number }[] = await page.evaluate(
      () =>
        new Promise((resolve) => {
          const out: { t: number; x: number; y: number }[] = [];
          const pin = document.querySelector("[data-stop='lisbon']");
          const start = performance.now();
          window.scrollTo(0, document.documentElement.scrollHeight);
          const tick = () => {
            const r = pin?.getBoundingClientRect();
            out.push({ t: performance.now() - start, x: r?.x ?? 0, y: r?.y ?? 0 });
            if (performance.now() - start < 45_000) requestAnimationFrame(tick);
            else resolve(out);
          };
          requestAnimationFrame(tick);
        }),
    );
    const moved = (a: { x: number; y: number }, b: { x: number; y: number }) =>
      Math.hypot(a.x - b.x, a.y - b.y);
    const first = samples[0];
    if (!first) throw new Error("no samples");
    const g = (s: number) =>
      samples.find((p) => p.t >= s * 1000) ?? samples[samples.length - 1] ?? first;

    // still flying after 3 s (a blink would be over in well under one), and settled by the end
    expect(moved(g(3), g(3.5))).toBeGreaterThan(2);
    expect(moved(g(42), g(45))).toBeLessThan(1);

    // smooth, not stuttery: speed never changes abruptly from one frame to the next
    const speeds: number[] = [];
    for (let i = 1; i < samples.length; i++) {
      const a = samples[i - 1];
      const b = samples[i];
      const dt = a && b ? b.t - a.t : 0;
      if (a && b && dt > 5 && dt < 40) speeds.push((moved(a, b) / dt) * 1000);
    }
    const peak = Math.max(...speeds);
    let jerk = 0;
    for (let i = 1; i < speeds.length; i++)
      jerk = Math.max(jerk, Math.abs((speeds[i] ?? 0) - (speeds[i - 1] ?? 0)));
    info.annotations.push({ type: "peak-px-per-s", description: peak.toFixed(0) });
    info.annotations.push({
      type: "worst-speed-change-per-frame-px-per-s",
      description: jerk.toFixed(0),
    });
    // frame timing on a shared software-GL runner is too noisy to judge smoothness; check it locally
    if (!process.env.CI) expect(jerk).toBeLessThan(0.2 * peak);
    await page.screenshot({ path: info.outputPath("phone-flick-end.png") });
    expect(errors()).toEqual([]);
  });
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
