import { EARTH_KM, type LatLon, unitVector, vectorAngle } from "./units";

/** Below this angle (radians) the two ends are treated as the same place. */
const SAME = 1e-9;
/**
 * Below this sine of the angle the ends are treated as antipodal: a x b is too small to give a
 * direction and the plain slerp would divide rounding noise by a tiny number.
 */
const OPPOSITE = 1e-6;

/** True when two ends `ang` radians apart are too close to antipodal for a plain slerp. */
const antipodal = (ang: number) => ang >= SAME && Math.sin(ang) < OPPOSITE;

const _a = new Float64Array(3);
const _b = new Float64Array(3);
const _p = new Float64Array(3);

/** A unit vector perpendicular to `a` (towards the north pole where possible), into `out`. */
function perpInto(a: Float64Array, out: Float64Array): Float64Array {
  const ax = a[0] ?? 0;
  const ay = a[1] ?? 0;
  const az = a[2] ?? 0;
  // north minus its component along a; at a pole use the x axis instead
  let x = -ay * ax;
  let y = 1 - ay * ay;
  let z = -ay * az;
  if (y < 1e-12) {
    x = 1 - ax * ax;
    y = -ax * ay;
    z = -ax * az;
  }
  const n = Math.hypot(x, y, z);
  out[0] = x / n;
  out[1] = y / n;
  out[2] = z / n;
  return out;
}

/**
 * The unit vector a fraction `f` of the way along the great circle from unit vector `a` to `b`,
 * which are `ang` radians apart, written into `out` at `offset`. Falls back to a straight segment
 * when the ends coincide and, when they are (nearly) antipodal, to a fixed route that leaves `a`
 * towards the north pole (along x at a pole) and is nudged linearly so it still ends exactly on
 * `b`. Never divides by a vanishing sine, and the result is always renormalised.
 */
export function slerpInto(
  a: Float64Array,
  b: Float64Array,
  ang: number,
  f: number,
  out: Float64Array,
  offset = 0,
): Float64Array {
  const ax = a[0] ?? 0;
  const ay = a[1] ?? 0;
  const az = a[2] ?? 0;
  const bx = b[0] ?? 0;
  const by = b[1] ?? 0;
  const bz = b[2] ?? 0;
  let x: number;
  let y: number;
  let z: number;
  if (ang < SAME) {
    x = ax + (bx - ax) * f;
    y = ay + (by - ay) * f;
    z = az + (bz - az) * f;
  } else if (antipodal(ang)) {
    perpInto(a, _p);
    const px = _p[0] ?? 0;
    const py = _p[1] ?? 0;
    const pz = _p[2] ?? 0;
    const c = Math.cos(f * ang);
    const t = Math.sin(f * ang);
    const c1 = Math.cos(ang);
    const t1 = Math.sin(ang);
    // the fixed route ends at c1*a + t1*p, at most ~1e-6 from b; close that gap linearly
    x = c * ax + t * px + f * (bx - (c1 * ax + t1 * px));
    y = c * ay + t * py + f * (by - (c1 * ay + t1 * py));
    z = c * az + t * pz + f * (bz - (c1 * az + t1 * pz));
  } else {
    const s = Math.sin(ang);
    const wa = Math.sin((1 - f) * ang) / s;
    const wb = Math.sin(f * ang) / s;
    x = wa * ax + wb * bx;
    y = wa * ay + wb * by;
    z = wa * az + wb * bz;
  }
  const n = Math.hypot(x, y, z) || 1;
  out[offset] = x / n;
  out[offset + 1] = y / n;
  out[offset + 2] = z / n;
  return out;
}

/**
 * Great-circle arc between two places as flat xyz in kilometres, lifted by `arc` × distance at
 * its middle above `base` km and pushed sideways by `bend` × distance (positive bends left of the
 * direction of travel). Length is `3 * (segments + 1)`.
 */
export function arcPoints(
  a: LatLon,
  b: LatLon,
  arc: number,
  base: number,
  segments = 160,
  bend = 0,
): Float64Array {
  unitVector(a.lat, a.lon, _a);
  unitVector(b.lat, b.lon, _b);
  const ang = vectorAngle(_a, _b);
  // the side axis is a x b; when that vanishes (antipodes) use a x the fallback route's direction
  const other = antipodal(ang) ? perpInto(_a, _p) : _b;
  let sx = (_a[1] ?? 0) * (other[2] ?? 0) - (_a[2] ?? 0) * (other[1] ?? 0);
  let sy = (_a[2] ?? 0) * (other[0] ?? 0) - (_a[0] ?? 0) * (other[2] ?? 0);
  let sz = (_a[0] ?? 0) * (other[1] ?? 0) - (_a[1] ?? 0) * (other[0] ?? 0);
  const sn = Math.hypot(sx, sy, sz) || 1;
  sx /= sn;
  sy /= sn;
  sz /= sn;
  const pts = new Float64Array(3 * (segments + 1));
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const o = 3 * i;
    slerpInto(_a, _b, ang, t, pts, o);
    let x = pts[o] ?? 0;
    let y = pts[o + 1] ?? 0;
    let z = pts[o + 2] ?? 0;
    const lift = Math.sin(Math.PI * t) * ang;
    if (bend) {
      x += sx * lift * bend;
      y += sy * lift * bend;
      z += sz * lift * bend;
      const n = Math.hypot(x, y, z) || 1;
      x /= n;
      y /= n;
      z /= n;
    }
    const r = EARTH_KM + base + lift * EARTH_KM * arc;
    pts[o] = x * r;
    pts[o + 1] = y * r;
    pts[o + 2] = z * r;
  }
  return pts;
}

/** Cumulative lengths along a flat xyz polyline, for placing a point at a fraction of it. */
export function cumulative(pts: Float64Array): Float64Array {
  const n = Math.floor(pts.length / 3);
  const out = new Float64Array(n);
  for (let i = 1; i < n; i++) {
    const o = 3 * i;
    const d = Math.hypot(
      (pts[o] ?? 0) - (pts[o - 3] ?? 0),
      (pts[o + 1] ?? 0) - (pts[o - 2] ?? 0),
      (pts[o + 2] ?? 0) - (pts[o - 1] ?? 0),
    );
    out[i] = (out[i - 1] ?? 0) + d;
  }
  return out;
}

/**
 * Index of the end point of the segment holding fraction `t` of the polyline: the first `i >= 1`
 * whose cumulative length reaches `t` of the total, capped at the last point. Binary search.
 */
export function segmentAt(cum: Float64Array, t: number): number {
  const last = cum.length - 1;
  const L = (cum[last] ?? 0) * t;
  let lo = 1;
  let hi = Math.max(1, last);
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if ((cum[mid] ?? 0) < L) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

/** The point at fraction `t` of a flat xyz polyline with lengths `cum`, written into `out`. */
export function pointAt(
  pts: Float64Array,
  cum: Float64Array,
  t: number,
  out = new Float64Array(3),
): Float64Array {
  const i = segmentAt(cum, t);
  const c0 = cum[i - 1] ?? 0;
  const seg = (cum[i] ?? 0) - c0 || 1;
  const L = (cum[cum.length - 1] ?? 0) * t;
  const k = Math.min(1, (L - c0) / seg);
  const o = 3 * (i - 1);
  for (let j = 0; j < 3; j++) {
    const p = pts[o + j] ?? 0;
    out[j] = p + ((pts[o + 3 + j] ?? p) - p) * k;
  }
  return out;
}
