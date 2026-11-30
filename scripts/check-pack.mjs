// Verifies the npm tarball: what consumers get is what we intend, nothing more.
import { execFileSync } from "node:child_process";

const out = execFileSync("npm", ["pack", "--dry-run", "--json"], {
  cwd: "packages/journey-atlas",
  encoding: "utf8",
});
const parsed = JSON.parse(out);
// npm 10 prints an array, newer npm an object keyed by package name
const info = Array.isArray(parsed) ? parsed[0] : Object.values(parsed)[0];
const files = info.files.map((f) => f.path);

const required = [
  "package.json",
  "README.md",
  "LICENSE",
  "bin/journey-atlas.mjs",
  "dist/index.js",
  "dist/index.d.ts",
  "dist/react.js",
  "dist/react.d.ts",
  "dist/sprite-buddy.js",
  "dist/sprite-buddy.d.ts",
  "schema/journey.schema.json",
  "assets/land-110m.json",
  "assets/earth.webp",
  "styles.css",
  "bin/bake.mjs",
  "bin/init.mjs",
];
const allowed = /^(dist|schema|assets|bin)\//;
const missing = required.filter((f) => !files.includes(f));
const stray = files.filter((f) => !required.includes(f) && !allowed.test(f));

if (missing.length || stray.length) {
  console.error("missing:", missing, "\nunexpected:", stray);
  process.exit(1);
}
console.log(`tarball ok: ${files.length} files`);
