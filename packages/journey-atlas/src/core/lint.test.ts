import { describe, expect, it } from "vitest";
import demoJson from "../../../../apps/demo/content/journey.json";
import { compileJourney } from "./compile";
import { lintJourney, parseDistanceKm } from "./lint";

const make = (edit: (c: Record<string, unknown>) => void) => {
  const c = structuredClone(demoJson) as unknown as Record<string, unknown>;
  edit(c);
  return compileJourney(c);
};

describe("parseDistanceKm", () => {
  it.each([
    ["800 km", 800],
    ["12,500 km", 12500],
    ["about 1.5 km", 1.5],
    ["3 kilometres", 3],
    ["100 miles", 160.9344],
    ["10 mi", 16.09344],
  ])("reads %s", (text, km) => {
    expect(parseDistanceKm(text)).toBeCloseTo(km, 3);
  });
  it("gives undefined for text with no distance", () => {
    expect(parseDistanceKm("a long way")).toBeUndefined();
    expect(parseDistanceKm("12 minutes")).toBeUndefined();
  });
});

describe("lintJourney", () => {
  it("is quiet for the demo content, whose distances were checked against its legs", () => {
    expect(lintJourney(compileJourney(structuredClone(demoJson)))).toEqual([]);
  });

  it("flags a written distance that contradicts the leg", () => {
    const j = make((c) => {
      const arrives = compileJourney(structuredClone(demoJson)).legs[0]?.range[1] ?? 1;
      ((c.chapters as { distance?: string }[])[arrives] as { distance?: string }).distance =
        "9,999 km";
    });
    const w = lintJourney(j);
    expect(w.some((x) => /9,999 km/.test(x.message) && /measures/.test(x.message))).toBe(true);
  });

  it("accepts a rounded distance and miles", () => {
    const base = compileJourney(structuredClone(demoJson));
    const i = base.chapters.findIndex((_, k) => base.legs.some((l) => l.range[1] === k));
    const km = base.legs.find((l) => l.range[1] === i)?.km ?? 0;
    for (const text of [`${Math.round(km * 1.04)} km`, `${Math.round(km / 1.609344)} miles`]) {
      const j = make((c) => {
        ((c.chapters as { distance?: string }[])[i] as { distance?: string }).distance = text;
      });
      expect(lintJourney(j), text).toEqual([]);
    }
  });

  it("flags a distance on a chapter no leg arrives at", () => {
    const j = make((c) => {
      ((c.chapters as { distance?: string }[])[0] as { distance?: string }).distance = "5 km";
    });
    expect(lintJourney(j).some((x) => /no leg arrives/.test(x.message))).toBe(true);
  });

  it("flags a stop nothing uses", () => {
    const j = make((c) => {
      (c.stops as Record<string, unknown>).orphan = { label: "Orphan", lat: 1, lon: 1 };
    });
    expect(lintJourney(j)).toEqual([
      { stop: "orphan", message: 'Stop "orphan" is never used by a chapter or a leg' },
    ]);
  });
});
