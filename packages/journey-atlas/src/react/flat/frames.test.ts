import { describe, expect, it } from "vitest";
import { compileJourney, project } from "../../core";
import { chapterFits } from "./frames";
import { buildFlatLegs } from "./legs";

const content = {
  schemaVersion: 1,
  profile: { title: "Northern lights" },
  stops: {
    reykjavik: { label: "Reykjavik", lat: 64.15, lon: -21.94 },
    nairobi: { label: "Nairobi", lat: -1.29, lon: 36.82 },
    auckland: { label: "Auckland", lat: -36.85, lon: 174.76 },
  },
  chapters: [
    {
      mode: "intro",
      when: "Always",
      title: "Hello",
      where: "Earth",
      lines: ["Hi."],
      view: "world",
    },
    {
      stop: "reykjavik",
      mode: "home",
      when: "2001",
      title: "Cold start",
      where: "Reykjavik",
      lines: ["Ice."],
      view: { stop: "reykjavik", range: 400, tilt: 0 },
    },
    {
      stop: "nairobi",
      mode: "flight",
      when: "2010",
      title: "Warm",
      where: "Nairobi",
      lines: ["Sun."],
      view: { stop: "nairobi", range: 400, tilt: 0 },
    },
    {
      stop: "auckland",
      mode: "flight",
      when: "2020",
      title: "Far",
      where: "Auckland",
      lines: ["Sea."],
      view: { stop: "auckland", range: 400, tilt: 0 },
    },
    {
      stop: "reykjavik",
      mode: "flight",
      when: "Now",
      title: "Home",
      where: "Reykjavik",
      lines: ["Back."],
      view: { stop: "reykjavik", range: 400, tilt: 0 },
    },
  ],
};

describe("chapterFits", () => {
  const journey = compileJourney(structuredClone(content));
  const fits = chapterFits(journey, 1.6);
  const fitAt = (i: number) => {
    const f = fits[i];
    if (!f) throw new Error("no fit");
    return f;
  };

  it("makes one camera per chapter", () => {
    expect(fits).toHaveLength(5);
  });

  it("shows every stop in the world chapter", () => {
    for (const s of Object.values(journey.content.stops)) {
      const p = project(s, fitAt(0));
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1);
      expect(p.y).toBeGreaterThan(0);
      expect(p.y).toBeLessThan(1);
    }
  });

  it("keeps both ends of an arriving leg in frame", () => {
    const fit = fits[2];
    if (!fit) throw new Error("no fit");
    for (const s of [journey.content.stops.reykjavik, journey.content.stops.nairobi]) {
      if (!s) throw new Error("no stop");
      const p = project(s, fit);
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1);
    }
  });

  it("closes in on a stop reached with no leg", () => {
    const fit = fits[1];
    if (!fit) throw new Error("no fit");
    expect(fit.center.lat).toBeCloseTo(64.15, 0);
    expect(fit.scale).toBeLessThan(0.2);
  });

  it("frames the place in the part of the screen the card leaves clear", () => {
    const stop = journey.content.stops.nairobi;
    if (!stop) throw new Error("no stop");
    const wide = project(stop, chapterFits(journey, 1.6)[2] as never);
    expect(wide.x).toBeGreaterThan(0.45); // right of the card on a wide screen
    const phone = project(stop, chapterFits(journey, 0.5)[2] as never);
    expect(phone.y).toBeLessThan(0.5); // above the card on a phone
  });

  it("has no frames for a viewport of zero width", () => {
    expect(chapterFits(journey, 0).every((f) => Number.isFinite(f.scale))).toBe(true);
  });
});

describe("buildFlatLegs", () => {
  const journey = compileJourney(structuredClone(content));
  const legs = buildFlatLegs(journey);

  it("builds one polyline per leg, starting at its first stop", () => {
    expect(legs).toHaveLength(journey.legs.length);
    const first = legs[0];
    if (!first) throw new Error("no legs");
    expect(first.pts[0]).toBeCloseTo(-21.94, 6);
    expect(first.pts[1]).toBeCloseTo(64.15, 6);
  });

  it("runs on past 180 degrees rather than jumping across the map", () => {
    const toAuckland = legs[1];
    const home = legs[2];
    if (!toAuckland || !home) throw new Error("no legs");
    const last = (l: typeof toAuckland, i: number) => l.pts[3 * (l.cum.length - 1) + i] ?? 0;
    expect(last(toAuckland, 0)).toBeCloseTo(174.76, 6);
    for (let i = 1; i < home.cum.length; i++) {
      expect(Math.abs((home.pts[3 * i] ?? 0) - (home.pts[3 * (i - 1)] ?? 0))).toBeLessThan(40);
    }
    expect(last(home, 0)).toBeGreaterThan(180);
    expect(home.lon0).toBeCloseTo(174.76, 6);
  });

  it("bends a leg sideways by its bend and keeps its ends", () => {
    const straight = legs[0];
    if (!straight) throw new Error("no legs");
    const bent = buildFlatLegs(
      compileJourney({
        ...structuredClone(content),
        legs: [{ from: "reykjavik", to: "nairobi", mode: "flight", chapters: [1, 2], bend: 0.3 }],
      }),
    )[0];
    if (!bent) throw new Error("no bent leg");
    const mid = (l: typeof bent) => [l.pts[3 * 24] ?? 0, l.pts[3 * 24 + 1] ?? 0];
    expect(
      Math.hypot(
        (mid(bent)[0] ?? 0) - (mid(straight)[0] ?? 0),
        (mid(bent)[1] ?? 0) - (mid(straight)[1] ?? 0),
      ),
    ).toBeGreaterThan(1);
    const n = bent.cum.length - 1;
    expect(bent.pts[3 * n]).toBeCloseTo(36.82, 6);
  });

  it("follows the stations of a via leg", () => {
    const via = buildFlatLegs(
      compileJourney({
        ...structuredClone(content),
        legs: [
          { from: "reykjavik", to: "nairobi", mode: "train", chapters: [1, 2], via: [[40, 10]] },
        ],
      }),
    )[0];
    if (!via) throw new Error("no via leg");
    expect(via.cum).toHaveLength(3);
    expect(via.pts[3]).toBeCloseTo(10, 6);
    expect(via.pts[4]).toBeCloseTo(40, 6);
  });
});
