import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  type Journey,
  activeLeg,
  compileJourney,
  easeFlight,
  glideSeconds,
  legT,
  planFlight,
  viewAt,
} from "./index";

// biome-ignore lint/suspicious/noExplicitAny: tests build arbitrary JSON
type Doc = Record<string, any>;
const sample = (): Doc =>
  JSON.parse(readFileSync(new URL("../../test/fixtures/sample.json", import.meta.url), "utf8"));

const STOPS = {
  aa: { label: "Aa", lat: 10, lon: 10 },
  cc: { label: "Cc", lat: 30, lon: 40 },
  dd: { label: "Dd", lat: -20, lon: 80 },
  twin: { label: "Twin", lat: 10, lon: 10 },
};
const chapter = (stop: string | undefined, mode: string, view: unknown): Doc => ({
  ...(stop === undefined ? {} : { stop }),
  mode,
  when: "t",
  title: "t",
  where: "w",
  lines: ["x"],
  view,
});
const at = (stop: string, range = 500, tilt = 20) => ({ stop, range, tilt });
const doc = (chapters: Doc[], legs?: Doc[]): Doc => ({
  schemaVersion: 1,
  profile: { title: "Test" },
  stops: STOPS,
  chapters,
  ...(legs ? { legs } : {}),
});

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

const expectView = (
  got: { lat: number; lon: number; range: number; tilt: number },
  want: typeof got,
) => {
  expect(got.lat).toBeCloseTo(want.lat, 9);
  expect(got.lon).toBeCloseTo(want.lon, 9);
  expect(got.range).toBeCloseTo(want.range, 9);
  expect(got.tilt).toBeCloseTo(want.tilt, 9);
};

describe("viewAt", () => {
  const j = compileJourney(sample());

  it("equals the chapter view at integer c", () => {
    for (let i = 0; i < j.count; i++) {
      const want = j.views[i];
      if (!want) throw new Error("missing view");
      expectView(viewAt(j, i), want);
    }
  });

  it("clamps c below 0 and above n - 1", () => {
    const first = j.views[0];
    const last = j.views[j.count - 1];
    if (!first || !last) throw new Error("missing view");
    expectView(viewAt(j, -3), first);
    expectView(viewAt(j, j.count + 5), last);
  });

  it("writes into out and returns it", () => {
    const out = { lat: 0, lon: 0, range: 0, tilt: 0 };
    expect(viewAt(j, 1.5, out)).toBe(out);
    expect(Number.isFinite(out.range)).toBe(true);
  });
});

describe("legT", () => {
  const j = compileJourney(
    doc(
      [
        chapter("aa", "home", at("aa")),
        chapter("cc", "walk", at("cc", 800)),
        chapter("dd", "train", at("dd")),
      ],
      [
        { from: "aa", to: "cc", mode: "bicycle", chapters: [0.75, 1] },
        { from: "cc", to: "dd", mode: "train", chapters: [1, 2] },
      ],
    ),
  );

  it("is 0 at range[0], 1 at range[1], within [0,1] and monotonic", () => {
    for (let leg = 0; leg < j.legs.length; leg++) {
      const l = j.legs[leg];
      if (!l) throw new Error("missing leg");
      const [r0, r1] = l.range;
      expect(legT(j, leg, r0)).toBeCloseTo(0, 12);
      expect(legT(j, leg, r1)).toBeCloseTo(1, 12);
      let prev = -1;
      for (let c = r0 - 0.5; c <= r1 + 0.5; c += 0.01) {
        const t = legT(j, leg, c);
        expect(t).toBeGreaterThanOrEqual(0);
        expect(t).toBeLessThanOrEqual(1);
        expect(t).toBeGreaterThanOrEqual(prev - 1e-12);
        prev = t;
      }
    }
  });

  it("falls back to easeFlight when no ground is covered (pure zoom)", () => {
    const z = compileJourney(
      doc([chapter("aa", "home", at("aa", 5000)), chapter("twin", "walk", at("twin", 50))]),
    );
    expect(z.legs).toHaveLength(1);
    for (const c of [0, 0.1, 0.3, 0.5, 0.8, 1]) {
      expect(legT(z, 0, c)).toBeCloseTo(easeFlight(c), 12);
    }
  });

  it("returns 0 for an unknown leg", () => {
    expect(legT(j, 7, 1)).toBe(0);
    expect(legT(j, -1, 1)).toBe(0);
  });
});

describe("activeLeg", () => {
  const j = compileJourney(sample()); // legs [1,2] and [2,3]

  it("is -1 before the first leg starts", () => {
    expect(activeLeg(j, -1)).toBe(-1);
    expect(activeLeg(j, 0)).toBe(-1);
    expect(activeLeg(j, 1)).toBe(-1);
  });

  it("switches at range[0] + 0.002 * span, like the original rule", () => {
    expect(activeLeg(j, 1.002)).toBe(-1);
    expect(activeLeg(j, 1.0021)).toBe(0);
    expect(activeLeg(j, 2.002)).toBe(0);
    expect(activeLeg(j, 2.0021)).toBe(1);
    expect(activeLeg(j, 99)).toBe(1);
  });

  it("matches a linear scan of the original rule, including unsorted derived legs", () => {
    const m = compileJourney(
      doc(
        [
          chapter("aa", "home", at("aa")),
          chapter("cc", "walk", at("cc")),
          chapter("dd", "walk", at("dd")),
          chapter("cc", "walk", at("cc")),
          chapter("aa", "walk", at("aa")),
        ],
        [
          { from: "aa", to: "cc", mode: "walk", chapters: [0, 3] },
          { from: "aa", to: "cc", mode: "walk", chapters: [0, 0.5] },
          { from: "dd", to: "cc", mode: "bus" },
          { from: "cc", to: "dd", mode: "bus" },
          { from: "cc", to: "aa", mode: "bus", chapters: [3, 4] },
        ],
      ),
    );
    const scan = (jj: Journey, c: number) => {
      let leg = -1;
      jj.legs.forEach((l, i) => {
        if (c > l.range[0] + 0.002 * (l.range[1] - l.range[0])) leg = i;
      });
      return leg;
    };
    for (let c = -1; c <= 5; c += 0.0007) expect(activeLeg(m, c)).toBe(scan(m, c));
  });

  it("returns -1 for a journey without legs", () => {
    const one = compileJourney(doc([chapter("aa", "home", at("aa"))]));
    expect(activeLeg(one, 0)).toBe(-1);
    expect(activeLeg(one, 10)).toBe(-1);
  });
});

describe("glideSeconds", () => {
  const j = compileJourney(sample());

  it("matches a direct sum for random a < b and is symmetric", () => {
    const r = rng(7);
    for (let k = 0; k < 200; k++) {
      const a = Math.floor(r() * j.count);
      const b = Math.floor(r() * j.count);
      let S = 0;
      for (let i = Math.min(a, b); i < Math.max(a, b); i++) {
        const va = j.views[i];
        const vb = j.views[i + 1];
        if (!va || !vb) throw new Error("missing view");
        S += planFlight(va, vb).S;
      }
      const want = Math.min(4.2, Math.max(1.2, 1.1 + 0.3 * S));
      expect(glideSeconds(j, a, b)).toBeCloseTo(want, 9);
      expect(glideSeconds(j, b, a)).toBe(glideSeconds(j, a, b));
    }
  });

  it("stays within [1.2, 4.2]", () => {
    expect(glideSeconds(j, 0, 0)).toBe(1.2);
    expect(glideSeconds(j, 0, j.count - 1)).toBeLessThanOrEqual(4.2);
  });
});

describe("edge journeys", () => {
  it("single chapter: one view for any c, no legs, glide 1.2 s", () => {
    const j = compileJourney(doc([chapter("aa", "home", at("aa", 900, 10))]));
    const only = { lat: 10, lon: 10, range: 900, tilt: 10 };
    expect(viewAt(j, 0)).toEqual(only);
    expect(viewAt(j, 3)).toEqual(only);
    expect(viewAt(j, -2)).toEqual(only);
    expect(j.legs).toHaveLength(0);
    expect(j.segments).toHaveLength(0);
    expect(glideSeconds(j, 0, 0)).toBe(1.2);
  });

  it("two chapters at identical coordinates give finite legT and glideSeconds", () => {
    const j = compileJourney(
      doc([chapter("aa", "home", at("aa")), chapter("twin", "walk", at("twin"))]),
    );
    expect(j.legs).toHaveLength(1);
    for (const c of [-1, 0, 0.25, 0.5, 1, 2]) {
      const t = legT(j, 0, c);
      expect(Number.isFinite(t)).toBe(true);
      const v = viewAt(j, c);
      expect(Number.isFinite(v.lat + v.lon + v.range + v.tilt)).toBe(true);
    }
    expect(glideSeconds(j, 0, 1)).toBe(1.2);
  });
});
