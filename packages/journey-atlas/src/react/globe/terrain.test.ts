import { describe, expect, it } from "vitest";
import { EARTH_KM } from "../../core";
import {
  decodePatch,
  decodePatches,
  detailFade,
  EXAG,
  orderPatches,
  type PatchData,
  surfaceRadius,
  usablePatches,
} from "./terrain";

const box = { west: 10, east: 20, south: 10, north: 20 };

function patch(id: string, parent?: string, extra: Partial<PatchData> = {}): PatchData {
  return {
    id,
    image: `/${id}.webp`,
    n: 2,
    heights: "",
    ...box,
    ...(parent === undefined ? {} : { parent }),
    ...extra,
  };
}

function encode(values: number[]): string {
  return Buffer.from(new Int16Array(values).buffer).toString("base64");
}

describe("orderPatches", () => {
  it("places parents before their children whatever the input order", () => {
    const ordered = orderPatches([patch("c", "b"), patch("b", "a"), patch("a")]);
    expect(ordered.map((p) => p.id)).toEqual(["a", "b", "c"]);
  });

  it("does not depend on how ids are named", () => {
    const ordered = orderPatches([patch("zeta", "alpha"), patch("alpha")]);
    expect(ordered.map((p) => p.id)).toEqual(["alpha", "zeta"]);
  });

  it("rejects a cycle", () => {
    expect(() => orderPatches([patch("a", "b"), patch("b", "a")])).toThrow(/cycle/i);
  });

  it("rejects a parent that does not exist", () => {
    expect(() => orderPatches([patch("a", "missing")])).toThrow(/missing/);
  });

  it("returns nothing for no patches", () => {
    expect(orderPatches([])).toEqual([]);
  });
});

describe("decodePatch", () => {
  it("round-trips a 2x2 base64 grid", () => {
    const p = decodePatch(patch("a", undefined, { heights: encode([0, 100, -50, 3000]) }));
    expect(Array.from(p.grid)).toEqual([0, 100, -50, 3000]);
    expect(p.level).toBe(0);
  });

  it("rejects a grid whose size does not match n", () => {
    expect(() =>
      decodePatch(patch("a", undefined, { n: 3, heights: encode([1, 2, 3, 4]) })),
    ).toThrow(/grid/i);
  });
});

describe("surfaceRadius", () => {
  it("is the Earth's radius with no patches", () => {
    expect(surfaceRadius([], 15, 15)).toBe(EARTH_KM);
  });

  it("is the Earth's radius outside every patch", () => {
    const p = decodePatch(patch("a", undefined, { heights: encode([1000, 1000, 1000, 1000]) }));
    expect(surfaceRadius([p], 40, 40)).toBe(EARTH_KM);
  });

  it("adds exaggerated height and the level's lift inside a patch", () => {
    const p = decodePatch(patch("a", undefined, { heights: encode([1000, 1000, 1000, 1000]) }));
    expect(surfaceRadius([p], 15, 15)).toBeCloseTo(EARTH_KM + (1000 * EXAG) / 1000, 9);
  });

  it("prefers the finer patch where two overlap", () => {
    const base = decodePatch(patch("a", undefined, { heights: encode([0, 0, 0, 0]) }), 0);
    const fine = decodePatch(patch("b", "a", { heights: encode([2000, 2000, 2000, 2000]) }), 1);
    expect(surfaceRadius([base, fine], 15, 15)).toBeGreaterThan(EARTH_KM + (2000 * EXAG) / 1000);
  });
});

describe("detailFade", () => {
  it("draws every level fully up close and drops it from far away", () => {
    for (const level of [0, 1, 2]) {
      expect(detailFade(level, 100)).toBe(1);
      expect(detailFade(level, 10_000)).toBe(0);
    }
  });
  it("hides regional patches in the whole-Earth view, so no rectangles show from space", () => {
    expect(detailFade(0, 15_000)).toBe(0);
    expect(detailFade(0, 900)).toBe(1);
  });
  it("lets go of close-up levels before regional ones", () => {
    expect(detailFade(1, 1500)).toBeLessThan(detailFade(0, 1500));
  });
});

describe("usablePatches", () => {
  const mk = (id: string, parent?: string): PatchData => ({
    id,
    ...(parent ? { parent } : {}),
    image: `/${id}.webp`,
    west: 0,
    east: 1,
    north: 1,
    south: 0,
    n: 2,
    heights: btoa(String.fromCharCode(0, 0, 0, 0, 0, 0, 0, 0)),
  });
  const patches = decodePatches([mk("region"), mk("city", "region"), mk("close", "city")]);

  it("keeps every level on a big screen", () => {
    expect(usablePatches(patches, false).map((p) => p.id)).toEqual(["region", "city", "close"]);
  });

  it("drops the closest level on a phone, leaving no hole behind", () => {
    const kept = usablePatches(patches, true);
    expect(kept.map((p) => p.id)).toEqual(["region", "city"]);
    expect(kept.every((p) => p.parent === undefined || kept.some((q) => q.id === p.parent))).toBe(
      true,
    );
  });
});
