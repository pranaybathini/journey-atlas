import { expect, test } from "@playwright/test";
import { card, content, scrollToChapter, settle, waitTyped, watchErrors } from "./helpers";

const next = (page: import("@playwright/test").Page) =>
  page.getByRole("button", { name: /^(Show me|Next|Overview)/ });
const scrollY = (page: import("@playwright/test").Page) => page.evaluate(() => window.scrollY);

test("1. intro: the narrator types, shows its sprite, and waits for the reader", async ({
  page,
}) => {
  const errors = watchErrors(page);
  // no close-up imagery here: decoding it starves the typewriter on a software-GL machine
  await page.goto("/?renderer=3d&terrain=0");
  await expect(card(page)).toContainText(content.chapters[0]?.title ?? "");
  await waitTyped(page, 0);
  const sprite = page.locator("[data-narrator-character] span").first();
  await expect(sprite).toHaveCSS("background-image", /spritesheet/);
  await test.step("nothing moves by itself", async () => {
    await page.waitForTimeout(6_000);
    expect(await scrollY(page)).toBeLessThan(5);
    await expect(card(page)).toContainText(content.chapters[0]?.title ?? "");
  });
  expect(errors()).toEqual([]);
});

test("2. Next walks through every chapter; the last one shows the links and Replay returns to the start", async ({
  page,
}) => {
  await page.goto("/?renderer=3d");
  await expect(card(page)).toContainText("Hello");
  const h = (await page.viewportSize())?.height ?? 800;
  await next(page).click();
  for (let i = 1; i < content.chapters.length; i++) {
    await expect(card(page)).toContainText(content.chapters[i]?.title ?? "", { timeout: 15_000 });
    await expect.poll(() => scrollY(page), { timeout: 15_000 }).toBeGreaterThan(i * h - 40);
    if (i < content.chapters.length - 1) await next(page).click();
  }
  await test.step("the last chapter offers Replay and no Next", async () => {
    await expect(next(page)).toHaveCount(0);
  });
  await test.step("replay", async () => {
    await page.getByRole("button", { name: "Replay the journey" }).click();
    await expect(card(page)).toContainText("Hello, I am Mara", { timeout: 15_000 });
    await expect.poll(() => scrollY(page), { timeout: 15_000 }).toBeLessThan(10);
  });
});

test("3. the arrow keys and the Previous button move one chapter at a time", async ({ page }) => {
  await page.goto("/?renderer=3d");
  await expect(card(page)).toContainText(content.chapters[0]?.title ?? "");
  await expect(page.getByRole("button", { name: /^Previous chapter/ })).toBeDisabled();
  await page.keyboard.press("ArrowRight");
  await expect(card(page)).toContainText(content.chapters[1]?.title ?? "", { timeout: 15_000 });
  await expect(page.getByRole("status")).toHaveText(`2 / ${content.chapters.length}`);
  await page.keyboard.press("ArrowRight");
  await expect(card(page)).toContainText(content.chapters[2]?.title ?? "", { timeout: 15_000 });
  await page.keyboard.press("ArrowLeft");
  await expect(card(page)).toContainText(content.chapters[1]?.title ?? "", { timeout: 15_000 });
  await page.getByRole("button", { name: /^Previous chapter/ }).click();
  await expect(card(page)).toContainText(content.chapters[0]?.title ?? "", { timeout: 15_000 });
});

test("3b. the chapter dots jump straight to a chapter and mark the current one", async ({
  page,
}) => {
  await page.goto("/?renderer=3d");
  await page.getByRole("button", { name: /^Chapter 5:/ }).click();
  await expect(card(page)).toContainText(content.chapters[4]?.title ?? "", { timeout: 15_000 });
  await expect(page.getByRole("button", { name: /^Chapter 5:/ })).toHaveAttribute(
    "aria-current",
    "step",
  );
});

test("4. the reader taking over (wheel) stops a glide", async ({ page }) => {
  await page.goto("/?renderer=3d");
  const h = (await page.viewportSize())?.height ?? 800;
  await next(page).click();
  // react in the same frame the glide is seen moving: polling from the test is too slow on a busy runner
  const stopped = await page.evaluate(
    () =>
      new Promise<number>((resolve) => {
        const look = () => {
          if (window.scrollY > 50) {
            window.dispatchEvent(new WheelEvent("wheel"));
            resolve(window.scrollY);
          } else requestAnimationFrame(look);
        };
        look();
      }),
  );
  await page.waitForTimeout(1200);
  expect(Math.abs((await scrollY(page)) - stopped)).toBeLessThan(5);
  expect(stopped).toBeLessThan(h - 20);
});

test("5. the photo opens in a dialog with its credit, and closes with the button and with Escape", async ({
  page,
}) => {
  await page.goto("/?renderer=3d");
  await scrollToChapter(page, 2);
  await page.getByRole("button", { name: "Photo of Marrakesh" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Illustration by the journey-atlas authors");
  await expect(dialog.locator("img")).toBeVisible();
  await dialog.getByRole("button", { name: "Close" }).click();
  await expect(dialog).toHaveCount(0);
  await page.getByRole("button", { name: "Photo of Marrakesh" }).click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
});

test("6. a 360 photo opens as a sphere with its own canvas", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/?renderer=3d");
  await scrollToChapter(page, 2);
  await page.getByRole("button", { name: "360° view of Marrakesh" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog.locator("canvas")).toBeVisible({ timeout: 15_000 });
  await expect(dialog).toContainText("Drag to look around");
  await expect(dialog).toContainText("synthetic");
  await page.waitForTimeout(1500);
  const box = await dialog.locator("canvas").boundingBox();
  if (box) await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    (box?.x ?? 0) + (box?.width ?? 0) / 2 + 120,
    (box?.y ?? 0) + (box?.height ?? 0) / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  await page.waitForTimeout(500);
  expect(errors()).toEqual([]);
});

test("7. the whole story is in the page as text for screen readers", async ({ page }) => {
  await page.goto("/");
  const sections = page.locator("section");
  await expect(sections).toHaveCount(content.chapters.length);
  for (let i = 0; i < content.chapters.length; i++) {
    const ch = content.chapters[i];
    await expect(sections.nth(i)).toContainText(ch?.title ?? "", { useInnerText: false });
    for (const line of ch?.lines ?? []) await expect(sections.nth(i)).toContainText(line);
  }
  await expect(page.locator("h1")).toHaveCount(1);
});

/** The largest difference, in pixels, between two readings of the pins' positions. */
const drift = (a: string, b: string): number => {
  const nums = (t: string) => (t.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
  const [x, y] = [nums(a), nums(b)];
  if (x.length !== y.length) return Number.POSITIVE_INFINITY;
  return Math.max(0, ...x.map((v, i) => Math.abs(v - (y[i] ?? 0))));
};

test("8. free look: a mouse drag turns the globe, holds, and eases back when the story moves on", async ({
  page,
}) => {
  await page.goto("/?renderer=3d&terrain=0&look=1");
  await expect(card(page)).toContainText(content.chapters[0]?.title ?? "");
  await next(page).click();
  await expect(card(page)).toContainText(content.chapters[1]?.title ?? "", { timeout: 15_000 });
  const pins = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-stop]")]
        .map((e) => `${e.dataset.stop}:${e.style.transform}`)
        .join("|"),
    );
  // positions that are placed and have stopped moving for three readings in a row
  const settled = async () => {
    let prev = "";
    let same = 0;
    for (let i = 0; i < 120; i++) {
      await page.waitForTimeout(250);
      const now = await pins();
      same = now === prev && now.includes("translate3d") ? same + 1 : 0;
      if (same >= 3) return now;
      prev = now;
    }
    return prev;
  };
  const before = await settled();
  await page.mouse.move(700, 150);
  await page.mouse.down();
  await page.mouse.move(500, 190, { steps: 8 });
  await page.mouse.up();
  const turned = await settled();
  expect(turned).not.toBe(before);
  await page.waitForTimeout(800);
  expect(drift(await settled(), turned)).toBeLessThan(8); // it holds where the reader left it
  await page.mouse.dblclick(700, 150);
  const back = await settled();
  expect(drift(back, before)).toBeLessThan(8); // and a double click returns to the story's framing
  await page.mouse.move(700, 150);
  await page.mouse.down();
  await page.mouse.move(500, 190, { steps: 8 });
  await page.mouse.up();
  await expect.poll(settled).not.toBe(before);
  await page.keyboard.press("ArrowRight");
  await expect(card(page)).toContainText(content.chapters[2]?.title ?? "", { timeout: 15_000 });
});

test("9. free look is off by default and ignores drags", async ({ page }) => {
  await page.goto("/?renderer=3d&terrain=0");
  await next(page).click();
  await expect(card(page)).toContainText(content.chapters[1]?.title ?? "", { timeout: 15_000 });
  const pins = () =>
    page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("[data-stop]")]
        .map((e) => e.style.transform)
        .join("|"),
    );
  await settle(page);
  const before = await pins();
  await page.mouse.move(700, 150);
  await page.mouse.down();
  await page.mouse.move(500, 190, { steps: 8 });
  await page.mouse.up();
  await page.waitForTimeout(1000);
  expect(await pins()).toBe(before);
});
