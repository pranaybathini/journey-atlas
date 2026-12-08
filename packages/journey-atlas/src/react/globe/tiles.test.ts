import { describe, expect, it } from "vitest";
import {
  MAX_ZOOM,
  latToY,
  lonToX,
  tileUrl,
  windowAround,
  windowBox,
  windowHolds,
  xToLon,
  yToLat,
  zoomFor,
} from "./tiles";

describe("tile maths", () => {
  it("round-trips a place through tile coordinates", () => {
    for (const [lat, lon] of [
      [51.5, -0.13],
      [-33.9, 151.2],
      [0, 179.9],
    ] as const) {
      expect(yToLat(latToY(lat, 9), 9)).toBeCloseTo(lat, 6);
      expect(xToLon(lonToX(lon, 9), 9)).toBeCloseTo(lon, 6);
    }
  });

  it("asks for finer tiles the closer the ground", () => {
    expect(zoomFor(100, 51)).toBeGreaterThan(zoomFor(1000, 51));
    expect(zoomFor(0.001, 0)).toBe(MAX_ZOOM);
    expect(zoomFor(1e9, 0)).toBe(0);
  });

  it("centres a block on the point and keeps its rows in the world", () => {
    const w = windowAround(51.5, -0.13, 8, 5);
    const b = windowBox(w);
    expect(b.west).toBeLessThan(-0.13);
    expect(b.east).toBeGreaterThan(-0.13);
    expect(b.south).toBeLessThan(51.5);
    expect(b.north).toBeGreaterThan(51.5);
    const pole = windowAround(84, 0, 6, 5);
    expect(pole.y0).toBe(0);
  });

  it("keeps a block until the point nears its edge", () => {
    const w = windowAround(51.5, -0.13, 8, 5);
    expect(windowHolds(w, 51.5, -0.13)).toBe(true);
    expect(windowHolds(w, 51.5, 5)).toBe(false);
  });

  it("wraps columns across the antimeridian", () => {
    const w = windowAround(0, 179.9, 6, 5);
    expect(windowHolds(w, 0, -179.9)).toBe(true);
    expect(tileUrl("/{z}/{x}/{y}", 6, -1, 3)).toBe("/6/63/3");
  });
});
