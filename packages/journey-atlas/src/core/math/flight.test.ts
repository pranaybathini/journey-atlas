import { describe, expect, it } from "vitest";
import { easeFlight, groundProgress, planFlight, sampleFlight, type View } from "../index";

const v = (lat: number, lon: number, range: number, tilt: number): View => ({
  lat,
  lon,
  range,
  tilt,
});

/** Deterministic PRNG (mulberry32) so the property runs are reproducible. */
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const randomView = (r: () => number): View =>
  v(-80 + 160 * r(), -179 + 358 * r(), 5 * 10 ** (r() * 3.5), 70 * r());

const TOL = 6; // 1e-6

// Golden values captured from the original implementation (flightPath.ts / geo.ts `flight`),
// fed these invented views in a scratch script outside the repo.
const GOLDEN = [
  {
    name: "short hop (Lisbon to Marrakesh)",
    a: v(38.72, -9.14, 900, 40),
    b: v(31.63, -8.0, 600, 55),
    S: 1.7570480345160788,
    gp: [0, 0.11905327403383532, 0.6, 0.9433398942656405, 1],
    mid: v(34.467260858941145, -8.432450551031543, 1356.7907033007923, 42.62551853410685),
  },
  {
    name: "longer hop (Reykjavik to Lisbon)",
    a: v(64.15, -21.94, 1500, 20),
    b: v(38.72, -9.14, 400, 60),
    S: 3.419179141346768,
    gp: [0, 0.0841540502714128, 0.7894736842105259, 0.9935082537171692, 1],
    mid: v(44.16276810506526, -10.821410192979767, 3606.3458226283706, 31.22770085920802),
  },
  {
    name: "zoom only (Nairobi)",
    a: v(-1.29, 36.82, 12000, 0),
    b: v(-1.29, 36.82, 80, 50),
    S: 3.528616404293138,
    gp: [0, 1, 1, 1, 1],
    mid: v(-1.29, 36.82000000000001, 979.7958971132714, 24.999999999999996),
  },
  {
    name: "far hop capped at the maximum range (Nairobi to Auckland)",
    a: v(-1.29, 36.82, 2000, 30),
    b: v(-36.85, 174.76, 3000, 10),
    S: 3.969040860527635,
    gp: [0, 0.009914876955246949, 0.39999999999999863, 0.977964624397885, 1],
    mid: v(-36.336204795186205, 75.70811168711903, 16000, 11.630117832141643),
  },
];

describe("characterisation against the original engine", () => {
  for (const g of GOLDEN) {
    it(g.name, () => {
      const plan = planFlight(g.a, g.b);
      expect(plan.S).toBeCloseTo(g.S, TOL);
      [0, 0.25, 0.5, 0.75, 1].forEach((t, i) => {
        expect(groundProgress(plan, t)).toBeCloseTo(g.gp[i] ?? Number.NaN, TOL);
      });
      const m = sampleFlight(plan, g.a, g.b, 0.5);
      expect(m.lat).toBeCloseTo(g.mid.lat, TOL);
      expect(m.lon).toBeCloseTo(g.mid.lon, TOL);
      expect(m.range).toBeCloseTo(g.mid.range, TOL);
      expect(m.tilt).toBeCloseTo(g.mid.tilt, TOL);
    });
  }
});

describe("easeFlight", () => {
  it("clamps and eases", () => {
    expect(easeFlight(-1)).toBe(0);
    expect(easeFlight(0.5)).toBeCloseTo(0.5, 15);
    expect(easeFlight(2)).toBe(1);
  });
});

describe("properties over 200 seeded random view pairs", () => {
  const r = rng(20261129);
  const pairs = Array.from({ length: 200 }, () => [randomView(r), randomView(r)] as const);

  it("sampleFlight starts at a and ends at b", () => {
    for (const [a, b] of pairs) {
      const plan = planFlight(a, b);
      const s0 = sampleFlight(plan, a, b, 0);
      const s1 = sampleFlight(plan, a, b, 1);
      for (const k of ["lat", "lon", "range", "tilt"] as const) {
        expect(s0[k]).toBeCloseTo(a[k], 9);
        expect(s1[k]).toBeCloseTo(b[k], 9);
      }
      expect(s1.range).toBe(b.range);
    }
  });

  it("groundProgress is monotonic non-decreasing and within [0, 1]", () => {
    for (const [a, b] of pairs) {
      const plan = planFlight(a, b);
      let prev = -1;
      for (let i = 0; i <= 50; i++) {
        const g = groundProgress(plan, i / 50);
        expect(g).toBeGreaterThanOrEqual(0);
        expect(g).toBeLessThanOrEqual(1);
        expect(g).toBeGreaterThanOrEqual(prev);
        prev = g;
      }
    }
  });

  it("the path length is symmetric", () => {
    for (const [a, b] of pairs) {
      expect(Math.abs(planFlight(a, b).S - planFlight(b, a).S)).toBeLessThan(1e-9);
    }
  });
});

describe("edge cases", () => {
  it("identical coordinates give a finite plan and finite samples", () => {
    const a = v(38.72, -9.14, 500, 30);
    for (const b of [a, v(38.72, -9.14, 50, 60)]) {
      const plan = planFlight(a, b);
      expect(Number.isFinite(plan.S)).toBe(true);
      for (let i = 0; i <= 10; i++) {
        const s = sampleFlight(plan, a, b, i / 10);
        expect([s.lat, s.lon, s.range, s.tilt].every(Number.isFinite)).toBe(true);
        expect(Number.isFinite(groundProgress(plan, i / 10))).toBe(true);
      }
    }
  });

  it("crosses the date line the short way", () => {
    const a = v(-10, 170, 2000, 20);
    const b = v(-10, -170, 2000, 20);
    const plan = planFlight(a, b);
    for (let i = 0; i <= 40; i++) {
      expect(Math.abs(sampleFlight(plan, a, b, i / 40).lon)).toBeGreaterThan(160);
    }
  });

  it("antipodal points give finite output", () => {
    const a = v(38.72, -9.14, 3000, 20);
    const b = v(-38.72, 170.86, 3000, 40);
    const plan = planFlight(a, b);
    expect(Number.isFinite(plan.S)).toBe(true);
    for (let i = 0; i <= 20; i++) {
      const s = sampleFlight(plan, a, b, i / 20);
      expect([s.lat, s.lon, s.range, s.tilt].every(Number.isFinite)).toBe(true);
    }
  });

  it("exact and near antipodes that haversine misses give finite, in-range samples", () => {
    const a = v(10, 20, 3000, 20);
    for (const b of [v(-10, -160, 3000, 40), v(-10, -159.999, 3000, 40)]) {
      const plan = planFlight(a, b);
      expect(plan.ang).toBeCloseTo(Math.PI, 4);
      expect(Number.isFinite(plan.S)).toBe(true);
      for (let i = 0; i <= 50; i++) {
        const s = sampleFlight(plan, a, b, i / 50);
        expect([s.lat, s.lon, s.range, s.tilt].every(Number.isFinite)).toBe(true);
        expect(Math.abs(s.lat)).toBeLessThanOrEqual(90);
        expect(Math.abs(s.lon)).toBeLessThanOrEqual(180);
      }
      const end = sampleFlight(plan, a, b, 1);
      expect(end.lat).toBeCloseTo(b.lat, 6);
      expect(end.lon).toBeCloseTo(b.lon, 6);
    }
  });

  it("writes into out without allocating a new view", () => {
    const a = v(38.72, -9.14, 900, 40);
    const b = v(31.63, -8.0, 600, 55);
    const plan = planFlight(a, b);
    const out = v(0, 0, 0, 0);
    expect(sampleFlight(plan, a, b, 0.3, out)).toBe(out);
    expect(out.range).toBeGreaterThan(0);
  });

  it("precomputes unit vectors on the plan", () => {
    const plan = planFlight(v(0, 0, 100, 0), v(0, 90, 100, 0));
    expect(Array.from(plan.a)).toEqual([0, 0, 1]);
    expect(plan.b[0]).toBeCloseTo(1, 15);
    expect(plan.ang).toBeCloseTo(Math.PI / 2, 12);
    expect(plan.at(0).w).toBeCloseTo(100 * 2 * Math.tan((19 * Math.PI) / 180), 9);
  });
});
