import { describe, expect, it } from "vitest";
import land from "../../../assets/land-110m.json";
import { landPathD } from "./landPath";

describe("landPathD", () => {
  it("draws each ring as a closed subpath in Mercator radians, north up", () => {
    const d = landPathD([
      [
        [0, 0],
        [90, 0],
        [90, 45],
        [0, 0],
      ],
    ]);
    const nums = (d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    expect(d.startsWith("M0 0")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(nums[2]).toBeCloseTo(Math.PI / 2, 3);
    expect(nums[5] ?? 0).toBeLessThan(0);
  });

  it("holds latitudes near the poles inside the Mercator limit", () => {
    const d = landPathD([
      [
        [0, -90],
        [10, -90],
        [10, -80],
        [0, -90],
      ],
    ]);
    const ys = (d.match(/-?\d+\.?\d* (-?\d+\.?\d*)/g) ?? []).map((p) => Number(p.split(" ")[1]));
    for (const y of ys) expect(Number.isFinite(y)).toBe(true);
    expect(Math.max(...ys)).toBeLessThan(4);
  });

  it("has no rings for no land", () => {
    expect(landPathD([])).toBe("");
  });

  it("turns the bundled land into one path under 60 KB of asset", () => {
    const d = landPathD(land.rings as [number, number][][]);
    expect(d.split("Z").length - 1).toBe(land.rings.length);
    expect(JSON.stringify(land).length).toBeLessThan(60 * 1024);
  });
});
