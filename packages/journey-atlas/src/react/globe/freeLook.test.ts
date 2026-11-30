import { describe, expect, it } from "vitest";
import { RETURN_MS, applyLook, dragToLook, returnLook } from "./freeLook";

describe("dragToLook", () => {
  it("turns the globe the way the pointer drags: right shows the west, down shows the north", () => {
    const l = dragToLook(100, 50, 5000, 800, 0);
    expect(l.lon).toBeLessThan(0);
    expect(l.lat).toBeGreaterThan(0);
  });

  it("turns further per pixel from higher up, and scales longitude near the poles", () => {
    const far = dragToLook(100, 0, 20000, 800, 0).lon;
    const near = dragToLook(100, 0, 100, 800, 0).lon;
    expect(Math.abs(far)).toBeGreaterThan(Math.abs(near) * 10);
    const polar = dragToLook(100, 0, 5000, 800, 80).lon;
    expect(Math.abs(polar)).toBeGreaterThan(Math.abs(dragToLook(100, 0, 5000, 800, 0).lon));
  });

  it("is finite for a zero-height screen and at the poles", () => {
    const l = dragToLook(10, 10, 100, 0, 90);
    expect(Number.isFinite(l.lon + l.lat)).toBe(true);
  });
});

describe("applyLook", () => {
  it("never crosses a pole and wraps longitude", () => {
    expect(applyLook({ lat: 80, lon: 0 }, { lat: 30, lon: 0 }).lat).toBe(85);
    expect(applyLook({ lat: -80, lon: 0 }, { lat: -30, lon: 0 }).lat).toBe(-85);
    expect(applyLook({ lat: 0, lon: 170 }, { lat: 0, lon: 20 }).lon).toBeCloseTo(-170, 9);
    expect(applyLook({ lat: 0, lon: -170 }, { lat: 0, lon: -20 }).lon).toBeCloseTo(170, 9);
  });
});

describe("returnLook", () => {
  const from = { lon: 40, lat: -20 };

  it("starts where the reader left it and ends at exactly zero", () => {
    expect(returnLook(from, 0)).toMatchObject({ lon: 40, lat: -20, done: false });
    expect(returnLook(from, RETURN_MS)).toEqual({ lon: 0, lat: 0, done: true });
  });

  it("only ever shrinks, and does not depend on how many frames ran", () => {
    let prev = Number.POSITIVE_INFINITY;
    for (let ms = 0; ms < RETURN_MS; ms += 30) {
      const l = returnLook(from, ms);
      expect(Math.abs(l.lon)).toBeLessThanOrEqual(prev);
      prev = Math.abs(l.lon);
    }
    // one huge gap (an idle page) goes straight to the end instead of skipping past it
    expect(returnLook(from, 60_000).done).toBe(true);
  });

  it("clamps a negative time", () => {
    expect(returnLook(from, -50).lon).toBe(40);
  });
});
