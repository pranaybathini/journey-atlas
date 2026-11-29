import { describe, expect, it } from "vitest";
import sample from "../../../test/fixtures/sample.json";
import { compileJourney } from "../../core";
import { overviewNeedsFlatMap } from "./overview";

function withOverview(stops?: Record<string, unknown>) {
  const doc = structuredClone(sample) as unknown as {
    stops: Record<string, unknown>;
    chapters: Record<string, unknown>[];
    legs?: unknown;
  };
  if (stops) {
    doc.stops = stops;
    doc.legs = [];
    for (const c of doc.chapters) {
      c.stop = undefined;
      c.view = { lat: 16, lon: 75, range: 21000, tilt: 0 };
    }
  }
  doc.chapters.push({
    mode: "overview",
    when: "All",
    title: "All of it",
    where: "Earth",
    lines: ["Done."],
    view: stops ? { lat: 16, lon: 75, range: 21000, tilt: 0 } : "world",
  });
  return compileJourney(doc);
}

describe("overviewNeedsFlatMap", () => {
  it("says yes when the stops go round further than the globe can show", () => {
    const j = withOverview();
    expect(overviewNeedsFlatMap(j, j.count - 1)).toBe(true);
  });
  it("says no when every stop is in view", () => {
    const j = withOverview({
      a: { label: "A", lat: 19, lon: 73 },
      b: { label: "B", lat: 13, lon: 77 },
    });
    expect(overviewNeedsFlatMap(j, j.count - 1)).toBe(false);
  });
  it("only ever applies to an overview chapter", () => {
    const j = withOverview();
    expect(overviewNeedsFlatMap(j, 0)).toBe(false);
    expect(overviewNeedsFlatMap(j, j.count)).toBe(false);
  });
});
