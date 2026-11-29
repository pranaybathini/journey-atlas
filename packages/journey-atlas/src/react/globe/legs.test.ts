import { describe, expect, it } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { EARTH_KM, compileJourney } from "../../core";
import { buildLegPaths } from "./legs";

const journey = () => compileJourney(structuredClone(sampleJson));
const flat = () => EARTH_KM;

describe("buildLegPaths", () => {
  it("builds one path per leg", () => {
    const j = journey();
    expect(buildLegPaths(j, flat)).toHaveLength(j.legs.length);
  });

  it("starts at the first stop and ends at the second", () => {
    const j = journey();
    const [first] = buildLegPaths(j, flat);
    const leg = j.legs[0];
    if (!first || !leg) throw new Error("fixture changed");
    const n = first.pts.length;
    const radius = (o: number) =>
      Math.hypot(first.pts[o] ?? 0, first.pts[o + 1] ?? 0, first.pts[o + 2] ?? 0);
    expect(radius(0)).toBeGreaterThanOrEqual(EARTH_KM);
    expect(radius(n - 3)).toBeGreaterThanOrEqual(EARTH_KM);
    const lat = (o: number) => (Math.asin((first.pts[o + 1] ?? 0) / radius(o)) * 180) / Math.PI;
    expect(lat(0)).toBeCloseTo(leg.fromPos.lat, 1);
    expect(lat(n - 3)).toBeCloseTo(leg.toPos.lat, 1);
  });

  it("measures cumulative length from zero, never decreasing", () => {
    for (const path of buildLegPaths(journey(), flat)) {
      expect(path.cum[0]).toBe(0);
      for (let i = 1; i < path.cum.length; i++) {
        expect(path.cum[i] ?? 0).toBeGreaterThanOrEqual(path.cum[i - 1] ?? 0);
      }
    }
  });

  it("recentres each path on its own mean", () => {
    for (const path of buildLegPaths(journey(), flat)) {
      expect(path.local).toHaveLength(path.cum.length);
      const mean = [0, 1, 2].map(
        (k) => path.local.reduce((s, p) => s + (p[k] ?? 0), 0) / path.local.length,
      );
      for (const m of mean) expect(Math.abs(m)).toBeLessThan(1e-6);
    }
  });

  it("raises a railway above the ground in the middle but lands on it", () => {
    const j = journey();
    const rail = buildLegPaths(j, flat)[1];
    if (!rail) throw new Error("fixture changed");
    const r = (i: number) =>
      Math.hypot(rail.pts[3 * i] ?? 0, rail.pts[3 * i + 1] ?? 0, rail.pts[3 * i + 2] ?? 0);
    const mid = Math.floor(rail.cum.length / 2);
    expect(r(mid)).toBeGreaterThan(r(0));
    expect(r(0) - EARTH_KM).toBeLessThan(0.05);
  });

  it("dashes flight and train legs", () => {
    const paths = buildLegPaths(journey(), flat);
    expect(paths[0]?.dash).toBeDefined();
    expect(paths[1]?.dash).toBeDefined();
  });

  it("gives no paths for a journey without legs", () => {
    const { legs: _legs, ...rest } = structuredClone(sampleJson);
    const doc = { ...rest, chapters: rest.chapters.slice(0, 1) };
    expect(buildLegPaths(compileJourney(doc), flat)).toEqual([]);
  });

  it("draws a dense real-world route as clean, finite geometry that matches its length", () => {
    const content = structuredClone(sampleJson) as typeof sampleJson & {
      legs: { via?: unknown; km?: number }[];
    };
    const { fromPos, toPos } = compileJourney(structuredClone(sampleJson)).legs[0] ?? {};
    const leg = content.legs[0];
    if (!leg || !fromPos || !toPos) throw new Error("fixture changed");
    // biome-ignore lint/performance/noDelete: the leg must have no length of its own, so it is measured from the route
    delete leg.km;
    leg.via = Array.from({ length: 200 }, (_, i): [number, number] => {
      const t = (i + 1) / 201;
      return [
        fromPos.lat + (toPos.lat - fromPos.lat) * t + Math.sin(t * 40) * 0.05,
        fromPos.lon + (toPos.lon - fromPos.lon) * t,
      ];
    });
    const j = compileJourney(content);
    const [path] = buildLegPaths(j, flat);
    if (!path) throw new Error("no path");
    expect(path.pts.every(Number.isFinite)).toBe(true);
    const total = path.cum[path.cum.length - 1] ?? 0;
    const km = j.legs[0]?.km ?? 0;
    expect(total).toBeGreaterThan(km * 0.95);
    expect(total).toBeLessThan(km * 1.1);
  });
});
