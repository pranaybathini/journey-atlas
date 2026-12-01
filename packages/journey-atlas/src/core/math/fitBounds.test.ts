import { describe, expect, it } from "vitest";
import { type Fit, fitBounds, lerpFit, project } from "./fitBounds";

const finite = (n: number) => Number.isFinite(n);

describe("fitBounds", () => {
  it("centres one point with a finite scale", () => {
    const fit = fitBounds([{ lat: 10, lon: 20 }], 1.5, 0.1);
    expect(fit.center.lat).toBeCloseTo(10, 9);
    expect(fit.center.lon).toBeCloseTo(20, 9);
    expect(finite(fit.scale)).toBe(true);
    expect(fit.scale).toBeGreaterThan(0);
  });

  it("honours a minimum span", () => {
    const small = fitBounds([{ lat: 0, lon: 0 }], 1, 0, 0.5);
    expect(small.scale).toBeCloseTo(0.5, 9);
  });

  it("centres two points on the middle of their box", () => {
    const fit = fitBounds(
      [
        { lat: 0, lon: 0 },
        { lat: 0, lon: 20 },
      ],
      2,
      0,
    );
    expect(fit.center.lon).toBeCloseTo(10, 9);
    expect(fit.center.lat).toBeCloseTo(0, 9);
  });

  it("takes the short way across the antimeridian", () => {
    const fit = fitBounds(
      [
        { lat: 0, lon: 170 },
        { lat: 0, lon: -170 },
      ],
      1,
      0,
    );
    expect(Math.abs(Math.abs(fit.center.lon) - 180)).toBeLessThan(1e-9);
    const east = project({ lat: 0, lon: 170 }, fit);
    const west = project({ lat: 0, lon: -170 }, fit);
    expect(Math.abs(east.x - west.x)).toBeCloseTo(1, 6);
    expect(fit.scale).toBeCloseTo((20 * Math.PI) / 180, 9);
  });

  it("copes with points near the poles", () => {
    const fit = fitBounds(
      [
        { lat: 89.9, lon: 0 },
        { lat: 88, lon: 120 },
        { lat: -89.9, lon: -120 },
      ],
      1.6,
      0.1,
    );
    expect(finite(fit.scale)).toBe(true);
    expect(finite(fit.center.lat)).toBe(true);
    expect(finite(fit.center.lon)).toBe(true);
    expect(finite(project({ lat: 90, lon: 0 }, fit).y)).toBe(true);
  });

  it("returns a finite fit for no points", () => {
    const fit = fitBounds([], 1.5, 0.1);
    expect(finite(fit.scale)).toBe(true);
  });

  it("fits a wide box to the viewport width and a tall box to its height", () => {
    const wide = fitBounds(
      [
        { lat: 0, lon: -30 },
        { lat: 1, lon: 30 },
      ],
      2,
      0,
    );
    const tall = fitBounds(
      [
        { lat: -30, lon: 0 },
        { lat: 30, lon: 1 },
      ],
      2,
      0,
    );
    const a = project({ lat: 0, lon: -30 }, wide);
    const b = project({ lat: 0, lon: 30 }, wide);
    expect(b.x - a.x).toBeCloseTo(1, 6);
    const c = project({ lat: -30, lon: 0 }, tall);
    const d = project({ lat: 30, lon: 0 }, tall);
    expect(c.y - d.y).toBeCloseTo(1, 6);
  });

  it("keeps every point inside the viewport when padded", () => {
    const pts = [
      { lat: 64, lon: -22 },
      { lat: -1, lon: 37 },
      { lat: -37, lon: 175 },
    ];
    const fit = fitBounds(pts, 1.8, 0.15);
    for (const p of pts) {
      const q = project(p, fit);
      expect(q.x).toBeGreaterThan(0);
      expect(q.x).toBeLessThan(1);
      expect(q.y).toBeGreaterThan(0);
      expect(q.y).toBeLessThan(1);
    }
  });
});

describe("project", () => {
  const fit: Fit = { center: { lat: 20, lon: 30 }, scale: 0.5, aspect: 1.6 };

  it("puts the centre in the middle of the viewport", () => {
    const p = project(fit.center, fit);
    expect(p.x).toBeCloseTo(0.5, 9);
    expect(p.y).toBeCloseTo(0.5, 9);
  });

  it("puts north above and east to the right", () => {
    const north = project({ lat: 25, lon: 30 }, fit);
    const east = project({ lat: 20, lon: 35 }, fit);
    expect(north.y).toBeLessThan(0.5);
    expect(east.x).toBeGreaterThan(0.5);
  });

  it("wraps longitude so places across the date line sit side by side", () => {
    const f: Fit = { center: { lat: 0, lon: 179 }, scale: 0.2, aspect: 1 };
    const a = project({ lat: 0, lon: 178 }, f);
    const b = project({ lat: 0, lon: -179 }, f);
    expect(b.x).toBeGreaterThan(a.x);
    expect(b.x - a.x).toBeLessThan(1);
  });

  it("keeps a path continuous when given a reference longitude", () => {
    const f: Fit = { center: { lat: 0, lon: 0 }, scale: 7, aspect: 2 };
    const start = project({ lat: 0, lon: 170 }, f);
    const end = project({ lat: 0, lon: 190 }, f, 170);
    expect(end.x - start.x).toBeCloseTo((20 * Math.PI) / 180 / (7 * 2), 6);
  });
});

describe("lerpFit", () => {
  const a: Fit = { center: { lat: 0, lon: 170 }, scale: 0.1, aspect: 1.5 };
  const b: Fit = { center: { lat: 10, lon: -170 }, scale: 0.4, aspect: 1.5 };

  it("returns the ends at 0 and 1", () => {
    expect(lerpFit(a, b, 0)).toEqual(a);
    expect(lerpFit(a, b, 1)).toEqual(b);
  });

  it("goes the short way round in longitude and scales geometrically", () => {
    const mid = lerpFit(a, b, 0.5);
    expect(Math.abs(Math.abs(mid.center.lon) - 180)).toBeLessThan(1e-9);
    expect(mid.scale).toBeCloseTo(Math.sqrt(0.1 * 0.4), 9);
  });
});
