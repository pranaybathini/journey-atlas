import { describe, expect, it } from "vitest";
import { invMercY, mercY } from "../index";

describe("mercator", () => {
  it("is zero at the equator and odd in latitude", () => {
    expect(mercY(0)).toBeCloseTo(0, 15);
    expect(mercY(-31.63)).toBeCloseTo(-mercY(31.63), 12);
  });

  it("round-trips through invMercY", () => {
    for (const lat of [-85, -36.85, -1.29, 0, 38.72, 64.15, 85]) {
      expect(invMercY(mercY(lat))).toBeCloseTo(lat, 9);
    }
  });
});
