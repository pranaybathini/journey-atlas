import { slerpInto } from "./greatCircle";
import { D2R, EARTH_KM, type View, unitVector, vectorAngle } from "./units";

/** Sine ease in and out, gentler at both ends than a smoothstep, so each flight lifts off and lands softly. */
export const easeFlight = (t: number): number =>
  0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/** How much ground the camera sees for a given range, with the 38 degree field of view. */
export const WIDTH = 2 * Math.tan(19 * D2R);

/** The highest the camera climbs on a flight, a little under the opening shot of the whole Earth. */
export const MAX_RANGE = 16000;

/** van Wijk and Nuij's rho, the same value d3 and Mapbox use for flyTo. */
const RHO = 1.42;

/**
 * A precomputed flight between two views. `S` is the van Wijk path length; `u(s)` is the fraction
 * of ground covered and `w(s)` the visible width (km) at a point `s` along it, and `at(s)` returns
 * both as an object (allocates; prefer `u`/`w` per frame). `a` and `b` are the ends' unit vectors.
 */
export type FlightPlan = {
  readonly ang: number;
  readonly S: number;
  at(s: number): { u: number; w: number };
  u(s: number): number;
  w(s: number): number;
  readonly a: Float64Array;
  readonly b: Float64Array;
};

/**
 * Plan the optimal zoom and pan path from van Wijk and Nuij (2003), as used by d3.interpolateZoom
 * and Mapbox flyTo. The camera climbs just enough to keep both ends in sight and the speed the
 * reader perceives stays constant. Call once per pair of views, not per frame.
 */
export function planFlight(a: View, b: View): FlightPlan {
  const ua = unitVector(a.lat, a.lon);
  const ub = unitVector(b.lat, b.lon);
  const ang = vectorAngle(ua, ub);
  const ground = ang * EARTH_KM;
  const w0 = a.range * WIDTH;
  const w1 = b.range * WIDTH;
  const r2 = RHO * RHO;
  let S: number;
  let u: (s: number) => number;
  let w: (s: number) => number;
  if (ground < 1e-6 * Math.max(w0, w1)) {
    const sign = w1 < w0 ? -1 : 1;
    S = Math.abs(Math.log(w1 / w0)) / RHO;
    u = () => 1;
    w = (s) => w0 * Math.exp(sign * RHO * s);
  } else {
    const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * ground * ground) / (2 * w0 * r2 * ground);
    const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * ground * ground) / (2 * w1 * r2 * ground);
    // log(sqrt(b^2 + 1) - b) written as -asinh(b), which does not cancel when b is large
    const r0 = -Math.asinh(b0);
    const r1 = -Math.asinh(b1);
    const c0 = Math.cosh(r0);
    const sh0 = Math.sinh(r0);
    S = (r1 - r0) / RHO;
    u = (s) => ((w0 / r2) * (c0 * Math.tanh(RHO * s + r0) - sh0)) / ground;
    w = (s) => (w0 * c0) / Math.cosh(RHO * s + r0);
  }
  return {
    ang,
    S,
    u,
    w,
    at: (s) => ({ u: u(s), w: w(s) }),
    a: ua,
    b: ub,
  };
}

/** The fraction of the ground between the plan's two views covered at time `t` of the flight. */
export function groundProgress(plan: FlightPlan, t: number): number {
  const k = easeFlight(t);
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  return Math.min(1, Math.max(0, plan.u(k * plan.S)));
}

const _target = new Float64Array(3);

/**
 * The camera view at time `t` of the flight from `a` to `b` (the views the plan was made from).
 * The target slides along the great circle by the ground the path has covered, the range follows
 * the path's width (capped at `MAX_RANGE` unless an end sits higher) and the camera levels out
 * while it is above both ends, then tilts back down as it lands. Writes into `out` when given and
 * then allocates nothing.
 */
export function sampleFlight(
  plan: FlightPlan,
  a: View,
  b: View,
  t: number,
  out: View = { lat: 0, lon: 0, range: 0, tilt: 0 },
): View {
  const k = easeFlight(t);
  const s = k * plan.S;
  const f = k >= 1 ? 1 : Math.min(1, Math.max(0, plan.u(s)));
  const top = Math.max(a.range, b.range);
  const range = Math.min(Math.max(MAX_RANGE, top), plan.w(s) / WIDTH);
  slerpInto(plan.a, plan.b, plan.ang, f, _target);
  const x = _target[0] ?? 0;
  const y = _target[1] ?? 0;
  const z = _target[2] ?? 0;
  // how far above the higher end the camera is, 0 at either end
  const lift = Math.min(1, Math.max(0, Math.log(range / top) / 3));
  out.lat = Math.atan2(y, Math.hypot(x, z)) / D2R;
  out.lon = Math.atan2(x, z) / D2R;
  out.range = k >= 1 ? b.range : range;
  out.tilt = (a.tilt + (b.tilt - a.tilt) * k) * (1 - 0.75 * lift);
  return out;
}
