/**
 * Shared units for the flight maths: degrees in, kilometres for distance, and unit vectors on a
 * sphere whose y axis points at the north pole and whose z axis points at lat 0, lon 0.
 */

/** A camera view: where it looks (degrees), how far away it sits (km) and how far it tips (degrees). */
export type View = { lat: number; lon: number; range: number; tilt: number };
export type LatLon = { lat: number; lon: number };
export type Vec3 = readonly [number, number, number];

/** Radius of the Earth in kilometres; world units are kilometres. */
export const EARTH_KM = 6371;
export const D2R = Math.PI / 180;

/** The unit vector pointing at a place, written into `out` when given. */
export function unitVector(lat: number, lon: number, out = new Float64Array(3)): Float64Array {
  const p = lat * D2R;
  const l = lon * D2R;
  const c = Math.cos(p);
  out[0] = c * Math.sin(l);
  out[1] = Math.sin(p);
  out[2] = c * Math.cos(l);
  return out;
}

/** The place a vector points at; the vector need not be unit length. */
export function latLon(v: ArrayLike<number>): LatLon {
  const x = v[0] ?? 0;
  const y = v[1] ?? 0;
  const z = v[2] ?? 0;
  // atan2 rather than asin keeps full precision near the poles
  return { lat: Math.atan2(y, Math.hypot(x, z)) / D2R, lon: Math.atan2(x, z) / D2R };
}

/**
 * Angle between two unit vectors in radians, as atan2(|a x b|, a . b): accurate across the whole
 * range, including near 0 and near pi where acos and haversine lose about half their digits.
 */
export function vectorAngle(a: ArrayLike<number>, b: ArrayLike<number>): number {
  const ax = a[0] ?? 0;
  const ay = a[1] ?? 0;
  const az = a[2] ?? 0;
  const bx = b[0] ?? 0;
  const by = b[1] ?? 0;
  const bz = b[2] ?? 0;
  const cross = Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx);
  return Math.atan2(cross, ax * bx + ay * by + az * bz);
}

const _u = new Float64Array(3);
const _v = new Float64Array(3);

/** Angle between two places at the centre of the Earth, in radians. */
export function angleBetween(a: LatLon, b: LatLon): number {
  return vectorAngle(unitVector(a.lat, a.lon, _u), unitVector(b.lat, b.lon, _v));
}
