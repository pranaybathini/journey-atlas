import { readFileSync } from "node:fs";
import { compileJourney, parseContent } from "journey-atlas";
import { describe, expect, it } from "vitest";

const doc: unknown = JSON.parse(readFileSync(new URL("./journey.json", import.meta.url), "utf8"));

describe("demo journey", () => {
  it("is valid content", () => {
    expect(() => parseContent(doc)).not.toThrow();
  });

  it("has five stops across at least two continents", () => {
    const c = parseContent(doc);
    expect(Object.keys(c.stops)).toHaveLength(5);
    const lons = Object.values(c.stops).map((s) => s.lon);
    expect(Math.min(...lons)).toBeLessThan(0);
    expect(Math.max(...lons)).toBeGreaterThan(150);
  });

  it("has a via leg and a leg that nears the date line", () => {
    const j = compileJourney(doc);
    expect(j.legs.some((l) => l.via)).toBe(true);
    expect(j.legs.some((l) => Math.abs(l.toPos.lon) > 170)).toBe(true);
  });

  it("credits every photo", () => {
    const c = parseContent(doc);
    for (const s of Object.values(c.stops))
      for (const p of s.photos ?? []) expect(p.credit).toBeTruthy();
  });
});
