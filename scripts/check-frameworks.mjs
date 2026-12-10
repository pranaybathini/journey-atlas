// Creates fresh apps with scripts/new-app.mjs (the README steps), builds them, opens them in a
// browser at desktop and phone sizes, and checks the story draws and moves without console errors.
// This is the check that catches "works in the repo, breaks for users" (for example a missing
// "use client" in Next.js). It needs network access and takes several minutes.
//
//   node scripts/check-frameworks.mjs              vite, next, next-pages
//   node scripts/check-frameworks.mjs next         just one
//   TARBALL=/path/to.tgz node scripts/check-frameworks.mjs    test another build, e.g. one from npm
import { execFileSync, spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { createApp, KINDS, packLocal } from "./new-app.mjs";

const root = resolve(import.meta.dirname, "..");
const only = process.argv[2];
const work = mkdtempSync(join(tmpdir(), "journey-frameworks-"));
const tarball = process.env.TARBALL ?? packLocal(work);
const PORTS = { vite: 4301, next: 4302, "next-pages": 4303 };

async function browse(port, label) {
  // Playwright lives in the demo app's dependencies
  const pw = join(root, "apps/demo/node_modules/@playwright/test/index.mjs");
  const { chromium, devices } = await import(pathToFileURL(pw).href);
  const browser = await chromium.launch({
    args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
  });
  const problems = [];
  for (const [name, opts] of [
    ["desktop", { viewport: { width: 1280, height: 800 } }],
    ["phone", { ...devices["iPhone 14"] }],
  ]) {
    const ctx = await browser.newContext(opts);
    const page = await ctx.newPage();
    const errors = [];
    page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto(`http://localhost:${port}/`);
    await page.waitForSelector("[data-narrator-card]", { timeout: 60_000 });
    const title = async () =>
      (await page.locator("[data-narrator-card]").innerText()).split("\n")[0];
    const before = await title();
    await page.waitForTimeout(6000);
    await page
      .getByRole("button", { name: /Show me|Next/ })
      .first()
      .click();
    await page.waitForTimeout(8000);
    const after = await title();
    if ((await page.locator("canvas").count()) < 1)
      problems.push(`${label} ${name}: no canvas drawn`);
    if (before === after) problems.push(`${label} ${name}: Next did not move the story`);
    if (errors.length) problems.push(`${label} ${name}: console errors ${errors.join(" | ")}`);
    await ctx.close();
  }
  await browser.close();
  return problems;
}

const failures = [];
for (const kind of KINDS) {
  if (only && only !== kind) continue;
  console.log(`${kind}: creating and building`);
  let server;
  try {
    const info = createApp(kind, join(work, kind), { tarball });
    const port = PORTS[kind];
    execFileSync("npm", ["run", "build"], { cwd: info.app, stdio: "pipe" });
    const [cmd, ...args] = info.start.map((a) => a.replace("{port}", String(port)));
    server = spawn(cmd, args, { cwd: info.app, stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 6000));
    console.log(`${kind}: opening in a browser`);
    failures.push(...(await browse(port, kind)));
  } catch (e) {
    failures.push(`${kind}: ${String(e.stderr ?? e.stdout ?? e.message).slice(-600)}`);
  } finally {
    server?.kill();
  }
}
rmSync(work, { recursive: true, force: true });
if (failures.length) {
  console.error(`\nFAILED\n${failures.map((f) => `- ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`\nframeworks ok: ${only ?? KINDS.join(", ")}`);
