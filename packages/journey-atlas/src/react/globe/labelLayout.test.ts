import { describe, expect, it } from "vitest";
import { type LabelBox, layoutLabels } from "./labelLayout";

const box = (id: string, x: number, y: number, side: "left" | "right" = "right"): LabelBox => ({
  id,
  x,
  y,
  w: 70,
  h: 26,
  side,
});

describe("layoutLabels", () => {
  it("leaves well-separated labels on the sides they asked for", () => {
    const r = layoutLabels([box("a", 100, 100, "left"), box("b", 600, 400, "right")]);
    expect(r.get("a")).toEqual({ side: "left", hidden: false });
    expect(r.get("b")).toEqual({ side: "right", hidden: false });
  });

  it("flips a label to the other side when its own side is taken", () => {
    // b sits just below a on the same side: its pill would cover a's
    const r = layoutLabels([box("a", 300, 300, "left"), box("b", 300, 312, "left")]);
    expect(r.get("a")?.side).toBe("left");
    expect(r.get("b")).toEqual({ side: "right", hidden: false });
  });

  it("does not put a name over another stop's pin", () => {
    // a's right pill would land on b's pin 40 px to its right
    const r = layoutLabels([box("a", 300, 300, "right"), box("b", 340, 300, "right")]);
    expect(r.get("a")?.side).toBe("left");
  });

  it("hides the later label when neither side is clear, and never the earlier one", () => {
    const r = layoutLabels([
      box("a", 300, 300, "left"),
      box("b", 300, 306, "right"),
      box("c", 300, 303, "left"),
    ]);
    expect(r.get("a")?.hidden).toBe(false);
    expect(r.get("b")?.hidden).toBe(false);
    expect(r.get("c")?.hidden).toBe(true);
  });

  it("handles no stops and a single stop", () => {
    expect(layoutLabels([]).size).toBe(0);
    expect(layoutLabels([box("a", 1, 1)]).get("a")?.hidden).toBe(false);
  });
});
