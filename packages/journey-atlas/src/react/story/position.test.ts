import { describe, expect, it } from "vitest";
import { chapterPosition } from "./position";

const tops = [0, 800, 1600, 2400];

describe("chapterPosition", () => {
  it("is 0 at and above the first chapter", () => {
    expect(chapterPosition(-50, tops)).toBe(0);
    expect(chapterPosition(0, tops)).toBe(0);
  });

  it("is the chapter number at each chapter's top", () => {
    expect(chapterPosition(800, tops)).toBe(1);
    expect(chapterPosition(1600, tops)).toBe(2);
  });

  it("interpolates between tops", () => {
    expect(chapterPosition(1200, tops)).toBeCloseTo(1.5, 9);
    expect(chapterPosition(2200, tops)).toBeCloseTo(2.75, 9);
  });

  it("stops at the last chapter however far the page scrolls", () => {
    expect(chapterPosition(2400, tops)).toBe(3);
    expect(chapterPosition(9999, tops)).toBe(3);
  });

  it("is 0 until every chapter has been measured", () => {
    expect(chapterPosition(1200, [0, 800], 4)).toBe(0);
    expect(chapterPosition(1200, [], 1)).toBe(0);
  });

  it("copes with a single chapter", () => {
    expect(chapterPosition(500, [0])).toBe(0);
  });

  it("scales to thousands of chapters", () => {
    const many = Array.from({ length: 5000 }, (_, i) => i * 100);
    const start = performance.now();
    for (let y = 0; y < 100000; y += 7) chapterPosition(y, many);
    expect(performance.now() - start).toBeLessThan(200);
    expect(chapterPosition(250000, many, 5000)).toBeCloseTo(2500, 9);
  });
});
