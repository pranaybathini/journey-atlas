import { describe, expect, it } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { compileJourney, glideSeconds } from "../../core";
import { DIVE_SECONDS, legSeconds, travelSeconds } from "./timing";

const j = compileJourney(structuredClone(sampleJson));

describe("timing", () => {
  it("gives the opening dive at least its own time, however short the generic glide is", () => {
    expect(legSeconds(j, 0)).toBeGreaterThanOrEqual(DIVE_SECONDS);
    expect(travelSeconds(j, 0, 1)).toBeGreaterThanOrEqual(DIVE_SECONDS);
    expect(travelSeconds(j, 1, 0)).toBeGreaterThanOrEqual(DIVE_SECONDS);
  });
  it("leaves every other leg at its natural time", () => {
    expect(legSeconds(j, 2)).toBe(glideSeconds(j, 2, 3));
    expect(travelSeconds(j, 2, 4)).toBe(glideSeconds(j, 2, 4));
  });
  it("takes no time to go nowhere", () => {
    expect(travelSeconds(j, 3, 3)).toBe(0);
  });
});
