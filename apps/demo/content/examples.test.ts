import { readFileSync } from "node:fs";
import { compileJourney, lintJourney } from "journey-atlas";
import { describe, expect, it } from "vitest";

const read = (name: string): unknown =>
  JSON.parse(readFileSync(new URL(`./${name}`, import.meta.url), "utf8"));

describe("tanjiro example", () => {
  const journey = compileJourney(read("tanjiro.json"));

  it("is valid content with a regional overview", () => {
    expect(journey.count).toBe(6);
    const last = journey.chapters[journey.count - 1];
    expect(last?.mode).toBe("overview");
    // `fit` frames Japan, not the whole Earth
    expect(last?.resolvedView.range).toBeLessThan(8000);
  });

  it("has nothing that looks wrong", () => {
    expect(lintJourney(journey)).toEqual([]);
  });
});
