import { type ConsoleMessage, type Page, expect, test } from "@playwright/test";
import journey from "../content/journey.json";

const title = journey.profile.title;
const stops = Object.keys(journey.stops);

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m: ConsoleMessage) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  return errors;
}

async function toChapter(page: Page, i: number) {
  await page.evaluate((n) => window.scrollTo(0, n * window.innerHeight), i);
  await page.waitForTimeout(600);
}

test("the page heading is the profile title", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText(title);
});

test("the flat renderer shows one pin per stop and no canvas", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=flat");
  await expect(page.locator("[data-stop]")).toHaveCount(stops.length);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("the 3D renderer draws a canvas and the narrator follows the chapter", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=3d");
  await expect(page.locator("canvas").first()).toBeVisible();
  await toChapter(page, 2);
  await expect(page.locator("[data-narrator-card]")).toContainText(
    journey.chapters[2]?.title ?? "",
  );
  expect(errors.filter((e) => !/WebGL|GPU|swiftshader/i.test(e))).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("loads with the chapter text present", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("section")).toHaveCount(journey.chapters.length);
    await toChapter(page, 3);
    await expect(page.locator("[data-narrator-card]")).toContainText(
      journey.chapters[3]?.title ?? "",
    );
  });
});

test("screenshots of chapters 0, 2 and 4", async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/?renderer=3d");
  await page.waitForTimeout(3000);
  for (const i of [0, 2, 4]) {
    await toChapter(page, i);
    await page.waitForTimeout(4000);
    await page.screenshot({ path: info.outputPath(`chapter-${i}.png`) });
  }
});
