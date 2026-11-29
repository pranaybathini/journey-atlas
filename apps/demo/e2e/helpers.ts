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
  await expect(card(page)).toContainText(lines[lines.length - 1] ?? "", { timeout: 20_000 });
}
