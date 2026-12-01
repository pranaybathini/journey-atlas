import { describe, expect, it } from "vitest";
import sampleJson from "../../../test/fixtures/sample.json";
import { compileJourney, viewAt } from "../../core";
import { phoneJourney } from "./views";

const journey = () => compileJourney(structuredClone(sampleJson));

describe("phoneJourney", () => {
  it("keeps chapters without a stop where they were", () => {
    const j = journey();
    const phone = phoneJourney(j);
    expect(phone.views[0]).toEqual(j.views[0]);
  });

  it("leans a chapter's view onto its own stop", () => {
    const j = journey();
    const phone = phoneJourney(j);
    const stop = j.content.stops.marrakesh;
    const desktop = j.views[2];
    const small = phone.views[2];
    if (!stop || !desktop || !small) throw new Error("fixture changed");
    expect(Math.abs(small.lat - stop.lat)).toBeLessThan(Math.abs(desktop.lat - stop.lat));
  });

  it("flies between the leaned views", () => {
    const j = journey();
    const phone = phoneJourney(j);
    const end = phone.views[2];
    if (!end) throw new Error("fixture changed");
    expect(viewAt(phone, 2).lat).toBeCloseTo(end.lat, 9);
    expect(viewAt(phone, 1.5).range).toBeGreaterThan(0);
  });

  it("leaves the desktop journey untouched", () => {
    const j = journey();
    const before = structuredClone(j.views);
    phoneJourney(j);
    expect(j.views).toEqual(before);
  });

  it("handles a single chapter", () => {
    const { legs: _legs, ...rest } = structuredClone(sampleJson);
    const j = compileJourney({ ...rest, chapters: rest.chapters.slice(0, 1) });
    expect(viewAt(phoneJourney(j), 0).range).toBeGreaterThan(0);
  });
});
