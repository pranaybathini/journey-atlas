import { existsSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { card, content, scrollToChapter, stopIds, watchErrors } from "./helpers";

test("the page heading is the profile title", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toHaveText(content.profile.title);
});

test("the flat renderer shows one pin per stop and no canvas", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=flat");
  await expect(page.locator("[data-stop]")).toHaveCount(stopIds.length);
  await expect(page.locator("canvas")).toHaveCount(0);
  expect(errors()).toEqual([]);
});

test("the 3D renderer draws a canvas and the narrator follows the chapter", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=3d");
  await expect(page.locator("canvas").first()).toBeVisible();
  await scrollToChapter(page, 2);
  await expect(card(page)).toContainText(content.chapters[2]?.title ?? "");
  expect(errors()).toEqual([]);
});

test.describe("reduced motion", () => {
  test.use({ reducedMotion: "reduce" });
  test("loads with the chapter text present", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("section")).toHaveCount(content.chapters.length);
    await scrollToChapter(page, 3);
  });
});

// the pet is a local, uncommitted file (see EXAMPLES.md)
const hasTanjiro = existsSync(join(__dirname, "../public/pets/tanjiro/pet.json"));

test("the Tanjiro example renders its story and a pin per stop", async ({ page }) => {
  test.skip(!hasTanjiro, "the Tanjiro pet is not in this checkout");
  const errors = watchErrors(page);
  await page.goto("/tanjiro?renderer=flat");
  await expect(page.locator("h1")).toHaveText("Tanjiro's Journey");
  await expect(page.locator("[data-stop]")).toHaveCount(5);
  await expect(page.getByRole("status")).toHaveText("1 / 6");
  expect(errors()).toEqual([]);
});
