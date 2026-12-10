import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  compileJourney,
  DEFAULT_ARC,
  isJourney,
  JourneyContentError,
  normalizeLon,
  viewAt,
  WORLD_RANGE,
} from "./index";

// biome-ignore lint/suspicious/noExplicitAny: tests build arbitrary JSON
type Doc = Record<string, any>;
const sample = (): Doc =>
  JSON.parse(readFileSync(new URL("../../test/fixtures/sample.json", import.meta.url), "utf8"));

/** Invented stops for the tests; none of them is a real place of anyone's story. */
const STOPS = {
  aa: { label: "Aa", lat: 10, lon: 10 },
  bb: { label: "Bb", lat: 10.1, lon: 10.2 },
  cc: { label: "Cc", lat: 30, lon: 40 },
  dd: { label: "Dd", lat: -20, lon: 80 },
  ee: { label: "Ee", lat: -20, lon: 80 },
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

function doc(chapters: Doc[], legs?: Doc[]): Doc {
  return {
    schemaVersion: 1,
    profile: { title: "Test" },
    stops: STOPS,
    chapters,
    ...(legs ? { legs } : {}),
  };
}

/** Independent haversine, so the test does not lean on the code under test. */
function haversine(a: [number, number], b: [number, number]): number {
  const r = Math.PI / 180;
  const dLat = (b[0] - a[0]) * r;
  const dLon = (b[1] - a[1]) * r;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

describe("compileJourney: default legs", () => {
  it("yields one leg per consecutive pair whose stops differ, mode from the arriving chapter", () => {
    const j = compileJourney(
      doc([
        chapter(undefined, "intro", "world"),
        chapter("aa", "home", at("aa")),
        chapter("aa", "home", at("aa", 300)),
        chapter("cc", "train", at("cc")),
        chapter("dd", "flight", at("dd")),
      ]),
    );
    expect(j.count).toBe(5);
    expect(j.legs.map((l) => [l.from, l.to, l.mode, l.range])).toEqual([
      ["aa", "cc", "train", [2, 3]],
      ["cc", "dd", "flight", [3, 4]],
    ]);
    expect(j.legs.map((l) => l.index)).toEqual([0, 1]);
    expect(j.legs[0]?.fromPos).toEqual({ lat: 10, lon: 10 });
    expect(j.legs[0]?.toPos).toEqual({ lat: 30, lon: 40 });
  });

  it("explicit chapters win over the default", () => {
    const j = compileJourney(
      doc(
        [chapter("aa", "home", at("aa")), chapter("cc", "walk", at("cc"))],
        [{ from: "aa", to: "cc", mode: "bicycle", chapters: [0.75, 1] }],
      ),
    );
    expect(j.legs).toHaveLength(1);
    expect(j.legs[0]?.range).toEqual([0.75, 1]);
    expect(j.legs[0]?.mode).toBe("bicycle");
  });

  it("derives an omitted range from the first chapter arriving at `to` from `from`", () => {
    // aa -> cc happens twice; dd -> cc once. The dd -> cc leg must land on [3, 4], not [1, 2].
    const j = compileJourney(
      doc(
        [
          chapter("aa", "home", at("aa")),
          chapter("cc", "walk", at("cc")),
          chapter("dd", "walk", at("dd")),
          chapter("cc", "walk", at("cc")),
        ],
        [
          { from: "dd", to: "cc", mode: "bus" },
          { from: "bb", to: "cc", mode: "bus" },
        ],
      ),
    );
    expect(j.legs[0]?.range).toEqual([2, 3]);
    // no chapter at cc is preceded by bb: falls back to the first chapter at cc
    expect(j.legs[1]?.range).toEqual([0, 1]);
  });

  it("the sample fixture derives its second leg", () => {
    const j = compileJourney(sample());
    expect(j.legs.map((l) => l.range)).toEqual([
      [1, 2],
      [2, 3],
    ]);
  });
});

describe("compileJourney: km, arc and bend", () => {
  it("arc legs default to the haversine length within 0.5%", () => {
    const j = compileJourney(
      doc([chapter("aa", "home", at("aa")), chapter("dd", "flight", at("dd"))]),
    );
    const want = haversine([10, 10], [-20, 80]);
    expect(Math.abs((j.legs[0]?.km ?? 0) - want) / want).toBeLessThan(0.005);
  });

  it("via legs default to the polyline length within 0.5%", () => {
    const via: [number, number][] = [
      [0, 30],
      [-10, 60],
    ];
    const j = compileJourney(
      doc(
        [chapter("aa", "home", at("aa")), chapter("dd", "train", at("dd"))],
        [{ from: "aa", to: "dd", mode: "train", via }],
      ),
    );
    const want =
      haversine([10, 10], via[0] as [number, number]) +
      haversine(via[0] as [number, number], via[1] as [number, number]) +
      haversine(via[1] as [number, number], [-20, 80]);
    expect(Math.abs((j.legs[0]?.km ?? 0) - want) / want).toBeLessThan(0.005);
    // a via polyline follows the ground: no lift by default, however long the leg
    expect(j.legs[0]?.arc).toBe(0);
  });

  it("an explicit arc on a via leg wins; a non-via leg of 100 km or more gets DEFAULT_ARC", () => {
    const j = compileJourney(
      doc(
        [chapter("aa", "home", at("aa")), chapter("dd", "train", at("dd"))],
        [
          { from: "aa", to: "dd", mode: "train", via: [[0, 30]], arc: 0.05 },
          { from: "aa", to: "dd", mode: "flight", chapters: [0, 1] },
        ],
      ),
    );
    expect(j.legs[0]?.arc).toBe(0.05);
    expect(j.legs[1]?.arc).toBe(DEFAULT_ARC);
  });

  it("explicit km wins", () => {
    const j = compileJourney(sample());
    expect(j.legs[0]?.km).toBe(600);
  });

  it("arc defaults to 0 under 100 km and DEFAULT_ARC beyond; bend defaults to 0", () => {
    const j = compileJourney(
      doc(
        [
          chapter("aa", "home", at("aa")),
          chapter("bb", "walk", at("bb")),
          chapter("cc", "flight", at("cc")),
        ],
        [
          { from: "aa", to: "bb", mode: "walk" },
          { from: "bb", to: "cc", mode: "flight" },
          { from: "aa", to: "cc", mode: "flight", chapters: [1, 2], arc: 0.2, bend: -0.1 },
        ],
      ),
    );
    expect(DEFAULT_ARC).toBe(0.08);
    expect(j.legs.map((l) => [l.arc, l.bend])).toEqual([
      [0, 0],
      [DEFAULT_ARC, 0],
      [0.2, -0.1],
    ]);
  });
});

describe("compileJourney: views", () => {
  it("resolves 'world' relative to the first stop", () => {
    const j = compileJourney(sample());
    // the first chapter with a stop is at lon -9.14
    expect(j.views[0]).toEqual({
      lat: 14,
      lon: normalizeLon(-9.14 - 60),
      range: WORLD_RANGE,
      tilt: 0,
    });
    expect(j.views[0]?.lon).toBeCloseTo(-69.14, 9);
    expect(WORLD_RANGE).toBe(21000);
  });

  it("resolves 'world' with lon 0 when no chapter has a stop", () => {
    const j = compileJourney(doc([chapter(undefined, "intro", "world")]));
    expect(j.views[0]).toEqual({ lat: 14, lon: 0, range: 21000, tilt: 0 });
  });

  const fitOf = (stops: Record<string, { label: string; lat: number; lon: number }>) => {
    const ids = Object.keys(stops);
    return compileJourney({
      ...doc(ids.map((id, i) => chapter(id, "walk", i === 0 ? "fit" : "world"))),
      stops,
    }).views[0];
  };

  it("'fit' centres on the stops and backs off just far enough to show them all", () => {
    const v = fitOf({
      aa: { label: "A", lat: 10, lon: 10 },
      bb: { label: "B", lat: 10.1, lon: 10.2 },
    });
    expect(v?.lat).toBeCloseTo(10.05, 1);
    expect(v?.lon).toBeCloseTo(10.1, 1);
    // two places 25 km apart: close in, never the whole Earth
    expect(v?.range).toBeGreaterThanOrEqual(400);
    expect(v?.range).toBeLessThan(2000);
  });

  it("'fit' is wider for a journey that spans more ground, and falls back to the world", () => {
    const at = (lon: number) => ({
      aa: { label: "A", lat: 0, lon: 0 },
      bb: { label: "B", lat: 0, lon },
    });
    const small = fitOf(at(2))?.range ?? 0;
    const medium = fitOf(at(20))?.range ?? 0;
    const large = fitOf(at(100))?.range ?? 0;
    expect(medium).toBeGreaterThan(small);
    expect(large).toBeGreaterThan(medium);
    expect(fitOf(at(179))?.range).toBe(WORLD_RANGE);
  });

  it("normalizeLon maps into [-180, 180)", () => {
    expect(normalizeLon(180)).toBe(-180);
    expect(normalizeLon(-180)).toBe(-180);
    expect(normalizeLon(-200)).toBeCloseTo(160, 12);
    expect(normalizeLon(540)).toBe(-180);
    expect(normalizeLon(10)).toBe(10);
  });

  it("resolves stop views, and offsets along the great circle toward another stop", () => {
    const j = compileJourney(
      doc([
        chapter("aa", "home", at("aa", 700, 30)),
        chapter("cc", "walk", { ...at("cc"), offset: { toward: "aa", fraction: 0 } }),
        chapter("cc", "walk", { ...at("cc"), offset: { toward: "aa", fraction: 1 } }),
        chapter("aa", "walk", {
          stop: "aa",
          range: 5,
          tilt: 0,
          offset: { toward: "cc", fraction: 0.5 },
        }),
      ]),
    );
    expect(j.views[0]).toEqual({ lat: 10, lon: 10, range: 700, tilt: 30 });
    expect(j.views[1]?.lat).toBeCloseTo(30, 9);
    expect(j.views[1]?.lon).toBeCloseTo(40, 9);
    expect(j.views[2]?.lat).toBeCloseTo(10, 9);
    expect(j.views[2]?.lon).toBeCloseTo(10, 9);
    // the midpoint is equidistant from both ends, on the great circle
    const mid = j.views[3];
    if (!mid) throw new Error("missing view");
    const d1 = haversine([10, 10], [mid.lat, mid.lon]);
    const d2 = haversine([mid.lat, mid.lon], [30, 40]);
    expect(Math.abs(d1 - d2)).toBeLessThan(1e-6);
    expect(d1 + d2).toBeCloseTo(haversine([10, 10], [30, 40]), 6);
    expect(j.chapters[3]?.resolvedView).toBe(j.views[3]);
  });

  it("precomputes one segment per chapter pair with cumulative S", () => {
    const j = compileJourney(sample());
    expect(j.segments).toHaveLength(j.count - 1);
    let sum = 0;
    for (const seg of j.segments) {
      sum += seg.plan.S;
      expect(seg.cumulativeS).toBeCloseTo(sum, 12);
    }
  });
});

describe("compileJourney: invalid input", () => {
  it("rejects a non-positive range with a JourneyContentError (schema-enforced)", () => {
    const d = doc([chapter("aa", "home", at("aa", 0))]);
    expect(() => compileJourney(d)).toThrow(JourneyContentError);
    const neg = doc([chapter(undefined, "intro", { lat: 0, lon: 0, range: -1, tilt: 0 })]);
    expect(() => compileJourney(neg)).toThrow(JourneyContentError);
  });
});

describe("compileJourney: scale", () => {
  it("compiles 1,000 chapters in under 200 ms and runs 10,000 viewAt calls in under 50 ms", () => {
    const n = 1000;
    const stops: Doc = {};
    const chapters: Doc[] = [];
    for (let i = 0; i < n; i++) {
      const id = `s-${i}`;
      stops[id] = { label: id, lat: -60 + ((i * 37) % 120), lon: -170 + ((i * 53) % 340) };
      chapters.push(chapter(id, i % 2 ? "train" : "flight", at(id, 50 + (i % 7) * 400, i % 60)));
    }
    const input = { schemaVersion: 1, profile: { title: "Scale" }, stops, chapters };
    const t0 = performance.now();
    const j = compileJourney(input);
    const compileMs = performance.now() - t0;
    expect(j.legs).toHaveLength(n - 1);
    const out = { lat: 0, lon: 0, range: 0, tilt: 0 };
    let acc = 0;
    const t1 = performance.now();
    for (let k = 0; k < 10000; k++) {
      viewAt(j, (k * 0.0999) % (n - 1), out);
      acc += out.range;
    }
    const viewMs = performance.now() - t1;
    expect(Number.isFinite(acc)).toBe(true);
    expect(compileMs).toBeLessThan(200);
    expect(viewMs).toBeLessThan(50);
  });
});

describe("isJourney", () => {
  it("recognises compiled journeys only", () => {
    const j = compileJourney(sample());
    expect(isJourney(j)).toBe(true);
    expect(isJourney({ ...j })).toBe(false);
    expect(isJourney(sample())).toBe(false);
    expect(isJourney(null)).toBe(false);
    expect(isJourney(undefined)).toBe(false);
    expect(isJourney("x")).toBe(false);
  });
});
