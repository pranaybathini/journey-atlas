import type { View } from './chapters';

/**
 * The camera's flight maths, kept free of three.js so the story text and the chapter data can use
 * it without pulling the 3D bundle into the page.
 */

const EARTH_KM = 6371;
const D2R = Math.PI / 180;

/** Sine ease in and out, gentler at both ends than a smoothstep, so each flight lifts off and lands softly. */
export const easeFlight = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)));

/** How much ground the camera sees for a given range, with the 38 degree field of view. */
export const WIDTH = 2 * Math.tan(19 * D2R);
/** van Wijk and Nuij's rho, the same value d3 and Mapbox use for flyTo. */
const RHO = 1.42;

/** Angle between two places at the centre of the Earth, in radians. */
function angleBetween(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const dLat = (b.lat - a.lat) * D2R;
  const dLon = (b.lon - a.lon) * D2R;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * D2R) * Math.cos(b.lat * D2R) * Math.sin(dLon / 2) ** 2;
  return 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The optimal zoom and pan path from van Wijk and Nuij (2003), as used by d3.interpolateZoom
 * and Mapbox flyTo. The camera climbs just enough to keep both ends in sight and the speed the
 * reader perceives stays constant, which is what makes a long hop feel like one smooth move
 * instead of a zoom out, a pan and a zoom in. `S` is the path's length and `at(s)` gives the
 * fraction of ground covered and the visible width at a point s along it.
 */
function zoomPath(ground: number, w0: number, w1: number) {
  const r2 = RHO * RHO;
  if (ground < 1e-6 * Math.max(w0, w1)) {
    const S = Math.abs(Math.log(w1 / w0)) / RHO;
    const sign = w1 < w0 ? -1 : 1;
    return { S, at: (s: number) => ({ u: 1, w: w0 * Math.exp(sign * RHO * s) }) };
  }
  const b0 = (w1 * w1 - w0 * w0 + r2 * r2 * ground * ground) / (2 * w0 * r2 * ground);
  const b1 = (w1 * w1 - w0 * w0 - r2 * r2 * ground * ground) / (2 * w1 * r2 * ground);
  const r0 = Math.log(Math.sqrt(b0 * b0 + 1) - b0);
  const r1 = Math.log(Math.sqrt(b1 * b1 + 1) - b1);
  const c0 = Math.cosh(r0);
  return {
    S: (r1 - r0) / RHO,
    at: (s: number) => ({
      u: ((w0 / r2) * (c0 * Math.tanh(RHO * s + r0) - Math.sinh(r0))) / ground,
      w: (w0 * c0) / Math.cosh(RHO * s + r0),
    }),
  };
}

export function flightPath(a: View, b: View) {
  const ang = angleBetween(a, b);
  return { ang, ...zoomPath(ang * EARTH_KM, a.range * WIDTH, b.range * WIDTH) };
}

/** Length of the flight between two views, in van Wijk's units, so a glide can take longer for a longer trip. */
export const flightLength = (a: View, b: View) => flightPath(a, b).S;

/** The fraction of the ground between two views that the camera has covered at time t of the flight. */
export function groundProgress(a: View, b: View, t: number) {
  const k = easeFlight(t);
  if (k <= 0) return 0;
  if (k >= 1) return 1;
  const { S, at } = flightPath(a, b);
  return Math.min(1, Math.max(0, at(k * S).u));
}
