import { describe, expect, it } from "vitest";
import { MAX_CHILDREN, planPatches } from "./index";

const overlap = (
  a: { west: number; east: number; south: number; north: number },
  b: { west: number; east: number; south: number; north: number },
) => a.west < b.east && b.west < a.east && a.south < b.north && b.south < a.north;

const inside = (
  a: { west: number; east: number; south: number; north: number },
  b: { west: number; east: number; south: number; north: number },
) =>
  a.west >= b.west - 1e-9 &&
  a.east <= b.east + 1e-9 &&
  a.south >= b.south - 1e-9 &&
  a.north <= b.north + 1e-9;

const japan = {
  kumotori: { lat: 35.855, lon: 138.945 },
  asakusa: { lat: 35.714, lon: 139.797 },
  fuji: { lat: 35.361, lon: 138.727 },
  kyoto: { lat: 35.012, lon: 135.768 },
  hiroshima: { lat: 34.385, lon: 132.455 },
};

describe("planPatches", () => {
  it("plans nothing for no stops", () => {
    expect(planPatches({})).toEqual([]);
  });

  it("gives every stop a close-up inside a city patch inside a region", () => {
    const patches = planPatches(japan);
    const byId = new Map(patches.map((p) => [p.id, p]));
    expect(byId.size).toBe(patches.length);
    for (const [, s] of Object.entries(japan)) {
      const closes = patches.filter(
        (p) =>
          p.id.startsWith("close-") &&
          p.west <= s.lon &&
          p.east >= s.lon &&
          p.south <= s.lat &&
          p.north >= s.lat,
      );
      expect(closes).toHaveLength(1);
    }
    for (const p of patches) {
      if (!p.parent) continue;
      const parent = byId.get(p.parent);
      expect(parent).toBeDefined();
      if (parent) expect(inside(p, parent)).toBe(true);
    }
  });

  it("never overlaps two patches of the same parent, and stays within the renderer's limit", () => {
    const patches = planPatches(japan);
    const groups = new Map<string, typeof patches>();
    for (const p of patches) groups.set(p.parent ?? "", [...(groups.get(p.parent ?? "") ?? []), p]);
    for (const [, g] of groups) {
      expect(g.length).toBeLessThanOrEqual(MAX_CHILDREN);
      for (let i = 0; i < g.length; i++)
        for (let j = i + 1; j < g.length; j++) {
          const a = g[i];
          const b = g[j];
          if (a && b) expect(overlap(a, b)).toBe(false);
        }
    }
  });

  it("joins stops that are close together into one patch", () => {
    const patches = planPatches({ a: { lat: 35.8, lon: 139.0 }, b: { lat: 35.7, lon: 139.8 } });
    expect(patches.filter((p) => p.id.startsWith("city-"))).toHaveLength(1);
  });

  it("caps image sizes and keeps them finite for a world-spanning trip", () => {
    const spread = Object.fromEntries(
      Array.from({ length: 20 }, (_, i) => [`s${i}`, { lat: -60 + i * 6, lon: -170 + i * 17 }]),
    );
    const patches = planPatches(spread);
    expect(patches.filter((p) => !p.parent).length).toBeLessThanOrEqual(MAX_CHILDREN);
    for (const p of patches) {
      expect(Math.max(p.width, p.height)).toBeLessThanOrEqual(4096);
      expect(Math.min(p.width, p.height)).toBeGreaterThanOrEqual(256);
    }
  });

  it("handles a pole-adjacent stop and the date line", () => {
    const patches = planPatches({ n: { lat: 89, lon: 0 }, d: { lat: 0, lon: 179.9 } });
    for (const p of patches) {
      expect(p.north).toBeLessThanOrEqual(80);
      expect(p.east).toBeLessThanOrEqual(180);
      expect(Number.isFinite(p.width + p.height)).toBe(true);
    }
  });
});
