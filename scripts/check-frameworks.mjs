// Installs the packed tarball into brand-new Vite and Next.js apps, follows the README steps,
// builds them, opens them in a browser and checks the story draws and moves.
// This is the check that catches "works in the repo, breaks for users" (for example a missing
// "use client" in Next.js). It needs network access and takes a few minutes.
//
//   node scripts/check-frameworks.mjs            both apps
//   node scripts/check-frameworks.mjs next       one app (vite | next)
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const root = resolve(import.meta.dirname, "..");
const pkgDir = join(root, "packages/journey-atlas");
const only = process.argv[2];
const work = mkdtempSync(join(tmpdir(), "journey-frameworks-"));

const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });

// 1. pack exactly what would be published
// TARBALL=/path/to.tgz tests another build instead, e.g. the one already on npm
const packed = process.env.TARBALL
  ? undefined
  : JSON.parse(run("npm", ["pack", "--json", "--pack-destination", work], pkgDir));
const tarball =
  process.env.TARBALL ??
  join(work, (Array.isArray(packed) ? packed[0] : Object.values(packed)[0]).filename);
const PEERS = [
  "react",
  "react-dom",
  "three@0.170",
  "@react-three/fiber@9",
  "@react-three/drei@10",
  "framer-motion@12",
];

const APP = `import { Journey } from "journey-atlas/react";
import content from "./journey.json";

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
`;
const CSS = '@import "tailwindcss";\n@import "journey-atlas/styles.css";\n';

const apps = {
  vite(dir) {
    run("npm", ["create", "vite@latest", "app", "--", "--template", "react-ts"], dir);
    const app = join(dir, "app");
    run("npm", ["i"], app);
    run("npm", ["i", "tailwindcss", "@tailwindcss/vite"], app);
    run("npm", ["i", tarball, ...PEERS], app);
    run("npx", ["journey-atlas", "init"], app);
    writeFileSync(
      join(app, "vite.config.ts"),
      `import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
export default defineConfig({ plugins: [react(), tailwindcss()] });
`,
    );
    writeFileSync(join(app, "src/index.css"), CSS);
    writeFileSync(join(app, "src/App.tsx"), APP);
    run("npm", ["run", "build"], app);
    return { app, serve: ["npx", "vite", "preview", "--port", "4301"], port: 4301 };
  },
  next(dir) {
    run(
      "npx",
      [
        "create-next-app@latest",
        "app",
        "--ts",
        "--tailwind",
        "--app",
        "--src-dir",
        "--no-eslint",
      ].concat(["--use-npm", "--import-alias", "@/*", "--yes"]),
      dir,
    );
    const app = join(dir, "app");
    run("npm", ["i", tarball, ...PEERS], app);
    run("npx", ["journey-atlas", "init"], app);
    const css = join(app, "src/app/globals.css");
    writeFileSync(css, CSS + readFileSync(css, "utf8").split("\n").slice(1).join("\n"));
    cpSync(join(app, "src/journey.json"), join(app, "src/app/journey.json"));
    // a plain server component, exactly as the README shows: no "use client" here
    writeFileSync(join(app, "src/app/page.tsx"), APP);
    run("npm", ["run", "build"], app);
    return { app, serve: ["npx", "next", "start", "-p", "4302"], port: 4302 };
  },
};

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
    const canvases = await page.locator("canvas").count();
    if (canvases < 1) problems.push(`${label} ${name}: no canvas drawn`);
    if (before === after) problems.push(`${label} ${name}: Next did not move the story`);
    if (errors.length) problems.push(`${label} ${name}: console errors ${errors.join(" | ")}`);
    await ctx.close();
  }
  await browser.close();
  return problems;
}

const failures = [];
for (const name of Object.keys(apps)) {
  if (only && only !== name) continue;
  const dir = join(work, name);
  mkdirSync(dir);
  console.log(`${name}: installing, building`);
  let server;
  try {
    const { app, serve, port } = apps[name](dir);
    server = spawn(serve[0], serve.slice(1), { cwd: app, stdio: "ignore" });
    await new Promise((r) => setTimeout(r, 6000));
    console.log(`${name}: built, opening in a browser`);
    failures.push(...(await browse(port, name)));
  } catch (e) {
    failures.push(`${name}: ${String(e.stderr ?? e.stdout ?? e.message).slice(-600)}`);
  } finally {
    server?.kill();
  }
}
rmSync(work, { recursive: true, force: true });
if (failures.length) {
  console.error(`\nFAILED\n${failures.map((f) => `- ${f}`).join("\n")}`);
  process.exit(1);
}
console.log(`\nframeworks ok: ${only ?? "vite, next"}`);
