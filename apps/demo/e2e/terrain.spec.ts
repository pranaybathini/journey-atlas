import { expect, test } from "@playwright/test";
import { scrollToChapter, settle, watchErrors } from "./helpers";

test("13. terrain is fetched only when asked for, and the globe still draws", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.goto("/?renderer=3d&terrain=0");
  await expect(page.locator("canvas").first()).toBeVisible();
  await scrollToChapter(page, 2);
  await settle(page);
  expect(requests.some((p) => p.includes("terrain"))).toBe(false);
});

test("14. with terrain: patches load in order and the globe shows relief at Marrakesh", async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  const requests: string[] = [];
  page.on("request", (r) => requests.push(new URL(r.url()).pathname));
  await page.goto("/?renderer=3d&terrain=1");
  await expect(page.locator("canvas").first()).toBeVisible();
  await expect
    .poll(() => requests.filter((p) => p.includes("terrain")).length, { timeout: 20_000 })
    .toBeGreaterThanOrEqual(3);
  const order = requests.filter((p) =>
    /terrain-(atlantic|marrakesh)\.webp|earth(-8k)?\.webp/.test(p),
  );
  expect(order.findIndex((p) => p.includes("earth"))).toBeLessThan(
    order.findIndex((p) => p.includes("terrain-atlantic")),
  );
  expect(order.findIndex((p) => p.includes("terrain-atlantic"))).toBeLessThan(
    order.findIndex((p) => p.includes("terrain-marrakesh")),
  );
  await scrollToChapter(page, 2);
  await settle(page);
  await page.waitForTimeout(2500); // patch textures finish decoding
  await page.screenshot({ path: info.outputPath("terrain-marrakesh.png") });
  await scrollToChapter(page, 3);
  await settle(page);
  await page.waitForTimeout(1500);
  await page.screenshot({ path: info.outputPath("terrain-nairobi.png") });
  expect(errors()).toEqual([]);
});

test("15. a missing terrain file leaves a bare globe, not a broken page", async ({
  page,
}, info) => {
  const errors = watchErrors(page);
  await page.route("**/journey/terrain.json", (r) => r.fulfill({ status: 404, body: "no" }));
  await page.goto("/?renderer=3d&terrain=1");
  await expect(page.locator("canvas").first()).toBeVisible();
  await scrollToChapter(page, 2);
  await settle(page);
  await page.screenshot({ path: info.outputPath("terrain-missing-bare-globe.png") });
  expect(errors().filter((e) => !/404|Failed to load resource/i.test(e))).toEqual([]);
});
