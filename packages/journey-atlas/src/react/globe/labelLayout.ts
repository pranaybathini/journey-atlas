export type Side = "left" | "right";

/** A stop's pin on screen and the size of its name pill. `x`, `y` are the pin's anchor in pixels. */
export type LabelBox = { id: string; x: number; y: number; w: number; h: number; side: Side };

export type LabelPlacement = { side: Side; hidden: boolean };

/** Gap between the pin and its name pill, and the pill's offset above the anchor, as drawn in `Labels`. */
const GAP = 18;
const TOP = -32;
/** The pin icon: 26 px wide, above the anchor. */
const PIN = { l: -13, r: 13, t: -34, b: -8 };
const MARGIN = 3;

type Rect = { l: number; r: number; t: number; b: number };

const hit = (a: Rect, b: Rect) =>
  a.l < b.r + MARGIN && b.l < a.r + MARGIN && a.t < b.b + MARGIN && b.t < a.b + MARGIN;

function pill(b: LabelBox, side: Side): Rect {
  const l = side === "left" ? b.x - GAP - b.w : b.x + GAP;
  return { l, r: l + b.w, t: b.y + TOP, b: b.y + TOP + b.h };
}

/**
 * Keeps names from covering each other or other pins. Stops are handled in order, so the earlier
 * stop keeps its chosen side; a later one tries the other side, and is hidden only when neither is
 * clear (its pin stays). Pure: it only does the arithmetic.
 */
export function layoutLabels(boxes: readonly LabelBox[]): Map<string, LabelPlacement> {
  const pins: Rect[] = boxes.map((b) => ({
    l: b.x + PIN.l,
    r: b.x + PIN.r,
    t: b.y + PIN.t,
    b: b.y + PIN.b,
  }));
  const taken: Rect[] = [];
  const out = new Map<string, LabelPlacement>();
  boxes.forEach((b, i) => {
    const other: Side = b.side === "left" ? "right" : "left";
    for (const side of [b.side, other] as const) {
      const r = pill(b, side);
      const clash = taken.some((t) => hit(r, t)) || pins.some((p, j) => j !== i && hit(r, p));
      if (!clash) {
        taken.push(r);
        out.set(b.id, { side, hidden: false });
        return;
      }
    }
    out.set(b.id, { side: b.side, hidden: true });
  });
  return out;
}
