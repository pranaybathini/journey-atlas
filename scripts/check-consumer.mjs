// Installs the packed tarball into an empty project and uses it the way the README says:
// init, check, import every entry, and compile a TypeScript file against the declarations.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const run = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: "utf8", stdio: "pipe" });
const pkg = resolve("packages/journey-atlas");
const work = mkdtempSync(join(tmpdir(), "ja-consumer-"));
const packs = join(work, "packs");
mkdirSync(packs);
try {
  run("pnpm", ["pack", "--pack-destination", packs], pkg);
  const tgz = join(
    packs,
    readdirSync(packs).find((f) => f.endsWith(".tgz")),
  );
  const app = join(work, "app");
  mkdirSync(app);
  writeFileSync(
    join(app, "package.json"),
    JSON.stringify({ name: "consumer", private: true, type: "module" }),
  );
  run(
    "npm",
    [
      "i",
      tgz,
      "react@19",
      "react-dom@19",
      "three@0.170",
      "@react-three/fiber@9",
      "@react-three/drei@10",
      "framer-motion@12",
      "sprite-buddy@0.1",
      "typescript@5",
      "@types/react@19",
      "@types/three@0.170",
    ],
    app,
  );
  const cli = join(app, "node_modules/.bin/journey-atlas");
  run(cli, ["init"], app);
  run(cli, ["check", "src/journey.json", "--strict"], app);
  writeFileSync(
    join(app, "use.mjs"),
    `import { compileJourney } from "journey-atlas";
import { Journey } from "journey-atlas/react";
import "journey-atlas/sprite-buddy";
import { readFileSync } from "node:fs";
if (typeof Journey !== "function") throw new Error("react entry");
if (compileJourney(JSON.parse(readFileSync("src/journey.json", "utf8"))).count !== 3) throw new Error("core entry");
`,
  );
  run("node", ["use.mjs"], app);
  writeFileSync(
    join(app, "use.mts"),
    `import { compileJourney, type Journey as Compiled } from "journey-atlas";
import { Journey, type JourneyProps } from "journey-atlas/react";
const c: Compiled = compileJourney({});
const p: JourneyProps | undefined = undefined;
void Journey; void c; void p;
`,
  );
  run(
    join(app, "node_modules/.bin/tsc"),
    [
      "--noEmit",
      "--strict",
      "--module",
      "nodenext",
      "--moduleResolution",
      "nodenext",
      "--skipLibCheck",
      "use.mts",
    ],
    app,
  );
  console.log("consumer ok: init, check, 3 entries import, tsc");
} catch (e) {
  console.error(e.stdout ?? "", e.stderr ?? "", e.message);
  process.exitCode = 1;
} finally {
  rmSync(work, { recursive: true, force: true });
}
