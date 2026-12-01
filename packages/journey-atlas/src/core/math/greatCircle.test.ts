import { describe, expect, it } from "vitest";
import { arcPoints, cumulative, latLon, pointAt, segmentAt } from "../index";

const LISBON = { lat: 38.72, lon: -9.14 };
const MARRAKESH = { lat: 31.63, lon: -8.0 };

const at = (pts: Float64Array, i: number) =>
  [pts[3 * i] ?? Number.NaN, pts[3 * i + 1] ?? Number.NaN, pts[3 * i + 2] ?? Number.NaN] as const;

describe("arcPoints", () => {
  it("returns flat xyz of length 3*(segments+1), default 160 segments", () => {
    expect(arcPoints(LISBON, MARRAKESH, 0.1, 2).length).toBe(3 * 161);
    expect(arcPoints(LISBON, MARRAKESH, 0.1, 2, 8).length).toBe(27);
  });

  it("matches the original implementation with arc, base and bend (captured values)", () => {
    // captured from the original implementation: arcPoints(Lisbon, Marrakesh, 0.1, 2, 4, 0.2)
    const golden = [
      [-789.8354881625418, 3986.4073489132384, 4909.159332326623],
      [-676.5785731003415, 3876.0349312583335, 5084.635535797368],
      [-623.7708390485408, 3733.1966120861234, 5225.808784380613],
      [-659.1001960526304, 3550.9839106529116, 5318.930727472789],
      [-755.1959053374035, 3342.203844210166, 5373.498079306292],
    ];
    const pts = arcPoints(LISBON, MARRAKESH, 0.1, 2, 4, 0.2);
    golden.forEach((g, i) => {
      const p = at(pts, i);
      for (let k = 0; k < 3; k++) expect(p[k]).toBeCloseTo(g[k] ?? Number.NaN, 6);
    });
  });

  it("gives no NaN for identical coordinates (straight-segment fallback)", () => {
    const pts = arcPoints(LISBON, LISBON, 0.1, 2, 16, 0.3);
    expect(pts.every(Number.isFinite)).toBe(true);
    expect(Math.hypot(...at(pts, 8))).toBeCloseTo(6371 + 2, 9);
  });

  it("gives finite output for antipodal points", () => {
    const pts = arcPoints(LISBON, { lat: -38.72, lon: 170.86 }, 0.1, 0, 32, 0.2);
    expect(pts.every(Number.isFinite)).toBe(true);
  });

  it("keeps every sample on the sphere for exact and near antipodes with no bend", () => {
    const base = 3;
    for (const b of [
      { lat: -10, lon: -160 },
      { lat: -10, lon: -159.999 },
    ]) {
      const pts = arcPoints({ lat: 10, lon: 20 }, b, 0, base, 64);
      for (let i = 0; i <= 64; i++) {
        const r = Math.hypot(...at(pts, i));
        expect(Math.abs(r / (6371 + base) - 1)).toBeLessThan(1e-6);
      }
    }
  });

  it("crosses the date line the short way", () => {
    const pts = arcPoints({ lat: -10, lon: 170 }, { lat: -10, lon: -170 }, 0, 0, 40);
    for (let i = 0; i <= 40; i++) {
      expect(Math.abs(latLon(at(pts, i)).lon)).toBeGreaterThan(160);
    }
  });
});

describe("cumulative / pointAt", () => {
  const pts = new Float64Array([0, 0, 0, 3, 4, 0, 3, 4, 10]);

  it("accumulates segment lengths", () => {
    expect(Array.from(cumulative(pts))).toEqual([0, 5, 15]);
  });

  it("places a point at a fraction of the polyline and reports the segment", () => {
    const cum = cumulative(pts);
    const out = new Float64Array(3);
    const r = pointAt(pts, cum, 0.5, out);
    expect(r).toBe(out);
    expect(Array.from(out)).toEqual([3, 4, 2.5]);
    expect(pointAt(pts, cum, 0.2)[1]).toBeCloseTo(2.4, 12);
    expect(Array.from(pointAt(pts, cum, 0))).toEqual([0, 0, 0]);
    expect(Array.from(pointAt(pts, cum, 1))).toEqual([3, 4, 10]);
  });

  it("segmentAt gives the index of the segment's end point, as the original did", () => {
    const cum = cumulative(pts);
    expect(segmentAt(cum, 0)).toBe(1);
    expect(segmentAt(cum, 0.2)).toBe(1);
    expect(segmentAt(cum, 1 / 3)).toBe(1);
    expect(segmentAt(cum, 0.5)).toBe(2);
    expect(segmentAt(cum, 1)).toBe(2);
  });

  it("survives zero-length polylines", () => {
    const flat = new Float64Array([1, 2, 3, 1, 2, 3]);
    expect(Array.from(pointAt(flat, cumulative(flat), 0.5))).toEqual([1, 2, 3]);
  });
});
