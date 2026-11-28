import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const PKG = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function filesUnder(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? filesUnder(p) : /\.(ts|tsx|js|mjs)$/.test(p) ? [p] : [];
  });
}

/** Module specifiers of static imports/re-exports, side-effect imports and dynamic imports. */
function specifiers(src: string): string[] {
  const out: string[] = [];
  const res = [
    /^\s*(?:import|export)\b[^;'"]*?\bfrom\s*["']([^"']+)["']/gm,
    /^\s*import\s*["']([^"']+)["']/gm,
    /\bimport\(\s*["']([^"']+)["']\s*\)/g,
    /\brequire\(\s*["']([^"']+)["']\s*\)/g,
  ];
  for (const re of res) for (const m of src.matchAll(re)) if (m[1]) out.push(m[1]);
  return out;
}

const isPkg = (spec: string, names: readonly string[]) =>
  names.some((n) => spec === n || spec.startsWith(`${n}/`));
const UI = ["react", "react-dom", "three", "next", "@react-three"] as const;

describe("layer boundaries (source)", () => {
  const core = filesUnder(join(PKG, "src/core"));

  it("finds the core sources", () => {
    expect(core.length).toBeGreaterThan(0);
  });

  it("src/core imports nothing from react, three, next or @react-three", () => {
    const bad = core.flatMap((f) =>
      specifiers(readFileSync(f, "utf8"))
        .filter((s) => isPkg(s, UI))
        .map((s) => `${f}: ${s}`),
    );
    expect(bad).toEqual([]);
  });

  it("src/core references neither window nor document", () => {
    const re =
      /\b(?:window|document)\s*[.[(]|\btypeof\s+(?:window|document)\b|\bglobalThis\.(?:window|document)\b/;
    const bad = core.filter((f) => re.test(readFileSync(f, "utf8")));
    expect(bad).toEqual([]);
  });

  it("src/react imports nothing from next", () => {
    const bad = filesUnder(join(PKG, "src/react")).flatMap((f) =>
      specifiers(readFileSync(f, "utf8"))
        .filter((s) => isPkg(s, ["next"]))
        .map((s) => `${f}: ${s}`),
    );
    expect(bad).toEqual([]);
  });
});

const DIST_INDEX = join(PKG, "dist/index.js");
const hasDist = existsSync(DIST_INDEX);

describe("layer boundaries (built dist)", () => {
  it.skipIf(!hasDist)(
    `dist/index.js and its chunks import neither react nor three${hasDist ? "" : " (skipped: run `pnpm --filter journey-atlas build` first)"}`,
    () => {
      const seen = new Set<string>();
      const bad: string[] = [];
      const visit = (file: string) => {
        if (seen.has(file)) return;
        seen.add(file);
        for (const s of specifiers(readFileSync(file, "utf8"))) {
          if (s.startsWith(".")) visit(resolve(dirname(file), s));
          else if (isPkg(s, ["react", "react-dom", "three", "@react-three"]))
            bad.push(`${file}: ${s}`);
        }
      };
      visit(DIST_INDEX);
      expect(bad).toEqual([]);
    },
  );
});
