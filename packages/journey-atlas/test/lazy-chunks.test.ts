import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const DIST = join(dirname(fileURLToPath(import.meta.url)), "../dist");
const hasDist = existsSync(join(DIST, "react.js"));
const read = (f: string) => readFileSync(join(DIST, f), "utf8");

/** Static imports of the file: `from "x"` and bare `import "x"` (dynamic `import("x")` excluded). */
const staticImports = (src: string) =>
  [
    ...src.matchAll(
      /(?:^|\n)\s*(?:import|export)\s*(?:\{[^}]*\}|[^"'`\n{]*?)\s*from\s*"([^"]+)"|(?:^|\n)\s*import\s*"([^"]+)"/g,
    ),
  ].map((m) => m[1] ?? m[2] ?? "");

describe.skipIf(!hasDist)(
  "heavy renderers are lazy chunks (needs `pnpm --filter journey-atlas build`)",
  () => {
    const entry = read("react.js");

    it("the react entry loads the globe, flat map and photo sphere only through dynamic import()", () => {
      const dynamic = [...entry.matchAll(/import\("\.\/([^"]+)"\)/g)].map((m) => m[1] ?? "");
      for (const name of ["JourneyGlobe", "FlatMap", "PhotoSphere"]) {
        expect(dynamic.some((d) => d.startsWith(name))).toBe(true);
      }
      for (const spec of staticImports(entry)) {
        expect(spec).not.toMatch(/JourneyGlobe|FlatMap|PhotoSphere/);
      }
    });

    it("the react entry and its static chunks never import three or react-three at load time", () => {
      const files = [
        "react.js",
        ...staticImports(entry)
          .filter((s) => s.startsWith("./"))
          .map((s) => s.slice(2)),
      ];
      for (const f of files) {
        for (const spec of staticImports(read(f)))
          expect(spec).not.toMatch(/^(three|@react-three\/)/);
      }
    });

    it("the globe chunk is where three and react-three are imported", () => {
      const globe = readdirSync(DIST).find(
        (f) => f.startsWith("JourneyGlobe-") && f.endsWith(".js"),
      );
      expect(globe).toBeDefined();
      const specs = staticImports(read(globe ?? ""));
      expect(specs.some((s) => s === "three")).toBe(true);
      expect(specs.some((s) => s.startsWith("@react-three/"))).toBe(true);
    });

    it("the sprite-buddy narrator is its own entry and the react entry never imports it", () => {
      expect(staticImports(entry)).not.toContain("sprite-buddy");
      expect(staticImports(read("sprite-buddy.js"))).toContain("sprite-buddy");
    });
  },
);
