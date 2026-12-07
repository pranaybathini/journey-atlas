// Creates a brand-new React app that uses journey-atlas the way a stranger would, following the
// README step by step. Use it to try the package by hand, and it is what `check:frameworks` tests.
//
//   node scripts/new-app.mjs vite       ~/try-vite        # Vite + React + Tailwind v4
//   node scripts/new-app.mjs next       ~/try-next        # Next.js, App Router
//   node scripts/new-app.mjs next-pages ~/try-next-pages  # Next.js, Pages Router
//
// By default it installs the package from a tarball packed from this repo, so you test the
// current code. Add --npm to install the published `journey-atlas@latest` instead.
// TARBALL=/path/to.tgz installs that exact tarball.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkgDir = join(root, "packages/journey-atlas");

export const KINDS = ["vite", "next", "next-pages"];
const PEERS = [
  "react",
  "react-dom",
  "three@0.170",
  "@react-three/fiber@9",
  "@react-three/drei@10",
  "framer-motion@12",
];
const CSS = '@import "tailwindcss";\n@import "journey-atlas/styles.css";\n';

const run = (cmd, args, cwd) =>
  execFileSync(cmd, args, { cwd, stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });

/** Packs this repo's package (build it first) and returns the tarball path. */
export function packLocal(into) {
  if (!existsSync(join(pkgDir, "dist/index.js"))) {
    throw new Error("the package is not built yet: run `pnpm --filter journey-atlas build` first");
  }
  const out = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", into], pkgDir));
  return join(into, (Array.isArray(out) ? out[0] : Object.values(out)[0]).filename);
}

/** What to install: a tarball path, or the published package. */
function source(opts) {
  if (opts.npm) return "journey-atlas@latest";
  if (opts.tarball) return opts.tarball;
  return packLocal(mkdtempSync(join(tmpdir(), "journey-pack-")));
}

const builders = {
  vite({ parent, name, spec }) {
    run("npm", ["create", "vite@latest", name, "--", "--template", "react-ts"], parent);
    const app = join(parent, name);
    run("npm", ["i"], app);
    run("npm", ["i", "tailwindcss", "@tailwindcss/vite"], app);
    run("npm", ["i", spec, ...PEERS], app);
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
    writeFileSync(
      join(app, "src/App.tsx"),
      `import { Journey } from "journey-atlas/react";
import content from "./journey.json";

export default function App() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
`,
    );
    return {
      app,
      story: "src/journey.json",
      page: "src/App.tsx",
      css: "src/index.css",
      dev: ["npm", "run", "dev"],
      start: ["npx", "vite", "preview", "--port", "{port}"],
    };
  },

  next({ parent, name, spec }) {
    nextBase(parent, name, spec, ["--app"]);
    const app = join(parent, name);
    const css = join(app, "src/app/globals.css");
    writeFileSync(css, CSS + readFileSync(css, "utf8").split("\n").slice(1).join("\n"));
    // a plain server component, as the README shows: no "use client" in this file
    writeFileSync(
      join(app, "src/app/page.tsx"),
      `import { Journey } from "journey-atlas/react";
import content from "@/journey.json";

export default function Page() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
`,
    );
    return {
      app,
      story: "src/journey.json",
      page: "src/app/page.tsx",
      css: "src/app/globals.css",
      dev: ["npm", "run", "dev"],
      start: ["npx", "next", "start", "-p", "{port}"],
    };
  },

  "next-pages"({ parent, name, spec }) {
    nextBase(parent, name, spec, ["--no-app"]);
    const app = join(parent, name);
    const css = join(app, "src/styles/globals.css");
    writeFileSync(css, CSS + readFileSync(css, "utf8").split("\n").slice(1).join("\n"));
    writeFileSync(
      join(app, "src/pages/index.tsx"),
      `import { Journey } from "journey-atlas/react";
import content from "@/journey.json";

export default function Home() {
  return <Journey content={content} assets={{ earthTexture: "/journey/earth.webp" }} />;
}
`,
    );
    return {
      app,
      story: "src/journey.json",
      page: "src/pages/index.tsx",
      css: "src/styles/globals.css",
      dev: ["npm", "run", "dev"],
      start: ["npx", "next", "start", "-p", "{port}"],
    };
  },
};

function nextBase(parent, name, spec, routerFlag) {
  run(
    "npx",
    [
      "create-next-app@latest",
      name,
      "--ts",
      "--tailwind",
      ...routerFlag,
      "--src-dir",
      "--no-eslint",
      "--use-npm",
      "--import-alias",
      "@/*",
      "--yes",
    ],
    parent,
  );
  const app = join(parent, name);
  run("npm", ["i", spec, ...PEERS], app);
  run("npx", ["journey-atlas", "init"], app);
}

/** Creates the app in `dir` (which must not exist) and returns where the files are. */
export function createApp(kind, dir, opts = {}) {
  if (!KINDS.includes(kind)) throw new Error(`kind must be one of ${KINDS.join(", ")}`);
  const target = resolve(dir);
  if (existsSync(target)) throw new Error(`${target} already exists; pick a new folder`);
  const parent = dirname(target);
  mkdirSync(parent, { recursive: true });
  const name = target.slice(parent.length + 1);
  const info = builders[kind]({ parent, name, spec: source(opts) });
  return info;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [kind, dir] = process.argv.slice(2).filter((a) => !a.startsWith("--"));
  if (!kind || !dir) {
    console.error(`usage: node scripts/new-app.mjs <${KINDS.join("|")}> <new-folder> [--npm]`);
    process.exit(1);
  }
  console.log(`creating a ${kind} app in ${resolve(dir)} (takes a minute or two) ...`);
  const via = process.argv.includes("--npm") ? "the published package" : "a tarball of this repo";
  const info = createApp(kind, dir, { npm: process.argv.includes("--npm") });
  console.log(`
Done. It uses ${via}, set up exactly as the README says.

  cd ${info.app}
  ${info.dev.join(" ")}

Files to edit:
  your story   ${info.story}
  the page     ${info.page}
  the styles   ${info.css}

What to try next: docs/try-it.md in the journey-atlas repo.`);
}
