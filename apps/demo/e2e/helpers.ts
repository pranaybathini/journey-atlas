import { type ConsoleMessage, type Page, expect } from "@playwright/test";
import journey from "../content/journey.json";

export const content = journey;
export const stopIds = Object.keys(journey.stops);

/** Console errors and uncaught page errors, ignoring what a software GL driver always complains about. */
export function watchErrors(page: Page): () => string[] {
  const errors: string[] = [];
  page.on("console", (m: ConsoleMessage) => {
    if (m.type() === "error" && !/WebGL|GPU|swiftshader|GL Driver/i.test(m.text()))
      errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return () => errors;
}

export const card = (page: Page) => page.locator("[data-narrator-card]");

export async function scrollToChapter(page: Page, i: number) {
  await page.evaluate((n) => window.scrollTo(0, n * window.innerHeight), i);
  await expect(card(page)).toContainText(content.chapters[i]?.title ?? "");
}

/** Waits for the typewriter to finish the chapter's last line. */
export async function waitTyped(page: Page, i: number) {
  const lines = content.chapters[i]?.lines ?? [];
  await expect(card(page)).toContainText(lines[lines.length - 1] ?? "", { timeout: 60_000 });
}

/**
 * Waits until the camera has stopped flying: every pin on the page has held its place for half a
 * second. The camera moves at a speed limited by the length of each leg, so a hard scroll takes
 * seconds to arrive and fixed waits are the wrong tool.
 */
export async function settle(page: Page, timeoutMs = 120_000) {
  // forget the last call's reading, and give the camera a few frames to set off
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const w = window as unknown as { __pins?: string | undefined };
        w.__pins = undefined;
        let frames = 5;
        const tick = () => (--frames > 0 ? requestAnimationFrame(tick) : resolve());
        requestAnimationFrame(tick);
      }),
  );
  await page.waitForFunction(
    () => {
      const w = window as unknown as { __pins?: string; __since?: number };
      const now = performance.now();
      const key = Array.from(document.querySelectorAll("[data-stop]"))
        .map((el) => {
          const r = el.getBoundingClientRect();
          return `${Math.round(r.x)},${Math.round(r.y)}`;
        })
        .join("|");
      if (key !== w.__pins) {
        w.__pins = key;
        w.__since = now;
        return false;
      }
      return now - (w.__since ?? now) > 500;
    },
    undefined,
    { timeout: timeoutMs, polling: 100 },
  );
}
