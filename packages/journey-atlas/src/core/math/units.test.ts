import { describe, expect, it } from "vitest";
import { angleBetween, latLon, unitVector } from "../index";

describe("unitVector / latLon", () => {
  it("round-trips within 1e-9, including the poles", () => {
    const lats = [-90, -89.9999, -36.85, -1.29, 0, 31.63, 64.15, 89.9999, 90];
    const lons = [-179.5, -21.94, 0, 36.82, 174.76];
    for (const lat of lats) {
      for (const lon of lons) {
        const ll = latLon(unitVector(lat, lon));
        expect(ll.lat).toBeCloseTo(lat, 9);
        if (Math.abs(lat) < 90) expect(ll.lon).toBeCloseTo(lon, 9);
        expect(Number.isFinite(ll.lon)).toBe(true);
      }
    }
  });

  it("returns a unit vector and writes into out when given", () => {
    const out = new Float64Array(3);
    const v = unitVector(38.72, -9.14, out);
    expect(v).toBe(out);
    expect(Math.hypot(v[0] ?? 0, v[1] ?? 0, v[2] ?? 0)).toBeCloseTo(1, 12);
  });

  it("latLon normalises its input", () => {
    const ll = latLon([0, 5, 0]);
    expect(ll.lat).toBeCloseTo(90, 12);
  });
});

describe("angleBetween", () => {
  it("is zero for identical places and pi for antipodes", () => {
    expect(angleBetween({ lat: 38.72, lon: -9.14 }, { lat: 38.72, lon: -9.14 })).toBe(0);
    expect(angleBetween({ lat: 38.72, lon: -9.14 }, { lat: -38.72, lon: 170.86 })).toBeCloseTo(
      Math.PI,
      9,
    );
  });

  it("matches the original implementation (captured value)", () => {
    // captured from the original implementation
    expect(angleBetween({ lat: 38.72, lon: -9.14 }, { lat: 31.63, lon: -8.0 })).toBeCloseTo(
      0.12480463676955425,
      12,
    );
  });
});
