/**
 * Per-frame timeline lookups over a compiled journey. Chapter position `c` runs from 0 (the
 * first chapter) to `count - 1` (the last); fractions are the flight between two chapters.
 * Every function here is O(1) or O(log n) and allocates nothing beyond its result.
 */
import type { Journey } from "./compile";
import { easeFlight, groundProgress, sampleFlight } from "./math/flight";
import type { View } from "./math/units";

/** Shortest and longest glide between chapters, in seconds. */
export const GLIDE_MIN_S = 1.2;
export const GLIDE_MAX_S = 4.2;

function copyView(v: View, out: View): View {
  out.lat = v.lat;
  out.lon = v.lon;
  out.range = v.range;
  out.tilt = v.tilt;
  return out;
}

/**
 * The camera view at chapter position `c`, clamped to the first and last chapters; exactly the
 * chapter's view at an integer `c`. Writes into `out` when given and then allocates nothing.
 */
export function viewAt(
  j: Journey,
  c: number,
  out: View = { lat: 0, lon: 0, range: 0, tilt: 0 },
): View {
  const n = j.count;
  const i = Math.min(n - 2, Math.max(0, Math.floor(c)));
  const a = j.views[i];
  const b = j.views[i + 1];
  const seg = j.segments[i];
  if (!a || !b || !seg) {
    // a single chapter (or none): there is only one view to show
    const only = j.views[0];
    return only ? copyView(only, out) : out;
  }
  const t = c - i;
  if (t <= 0) return copyView(a, out);
  if (t >= 1) return copyView(b, out);
  return sampleFlight(seg.plan, a, b, t, out);
}

/**
 * Index of the leg whose head the traveller is riding at chapter position `c`: the highest-index
 * leg with `c > range[0] + 0.002 * span`, or -1 before the first leg starts. Binary search.
 */
export function activeLeg(j: Journey, c: number): number {
  const thr = j.tables.legThreshold;
  // count the thresholds strictly below c
  let lo = 0;
  let hi = thr.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((thr[mid] ?? 0) < c) lo = mid + 1;
    else hi = mid;
  }
  return lo === 0 ? -1 : (j.tables.legMaxIndex[lo - 1] ?? -1);
}

/**
 * How far along its route (0 to 1) the traveller on `leg` is at chapter position `c`. It follows
 * the ground the camera has covered rather than the clock, because the camera climbs first and
 * crosses most of the ground mid-flight; a flight with no ground to cover (a pure zoom) falls
 * back to the camera's easing. Returns 0 for an unknown leg.
 */
export function legT(j: Journey, leg: number, c: number): number {
  const l = j.legs[leg];
  if (!l) return 0;
  // indexed reads rather than destructuring, which goes through the array iterator
  const r0 = l.range[0];
  const r1 = l.range[1];
  const x = Math.min(r1, Math.max(r0, c));
  const span = j.tables.legSpan[leg] ?? 0;
  const seg = j.tables.legSeg[leg] ?? 0;
  const plan = j.segments[seg]?.plan;
  if (!plan || span < 1e-4) return easeFlight((x - r0) / (r1 - r0));
  const u0 = j.tables.legU0[leg] ?? 0;
  return Math.min(1, Math.max(0, (groundProgress(plan, x - seg) - u0) / span));
}

/**
 * Seconds a scripted glide from chapter `a` to chapter `b` should take: `1.1 + 0.3 * S` for the
 * summed flight length `S` between them, clamped to [1.2, 4.2]. Symmetric; O(1) via prefix sums.
 */
export function glideSeconds(j: Journey, a: number, b: number): number {
  const last = j.count - 1;
  const lo = Math.max(0, Math.min(last, Math.round(Math.min(a, b))));
  const hi = Math.max(0, Math.min(last, Math.round(Math.max(a, b))));
  // cumulativeS[k] sums S over segments 0..k, so segments lo..hi-1 are a difference of two
  const end = hi > lo ? (j.segments[hi - 1]?.cumulativeS ?? 0) : 0;
  const start = hi > lo && lo > 0 ? (j.segments[lo - 1]?.cumulativeS ?? 0) : 0;
  const S = end - start;
  return Math.min(GLIDE_MAX_S, Math.max(GLIDE_MIN_S, 1.1 + 0.3 * S));
}
