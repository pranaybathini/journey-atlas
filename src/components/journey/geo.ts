import * as THREE from 'three';
import type { View } from './chapters';
import { WIDTH, easeFlight, flightPath } from './flightPath';

/** The highest the camera climbs on a flight, a little under the opening shot of the whole Earth. */
const MAX_RANGE = 16000;

/** World units are kilometres. */
export const R = 6371;
/** Vertical exaggeration for terrain, so hills read at an oblique angle. */
export const EXAG = 2.5;

const D2R = Math.PI / 180;

export function dir(lat: number, lon: number, out = new THREE.Vector3()) {
  const p = lat * D2R;
  const l = lon * D2R;
  return out.set(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
}

export function toLatLon(v: THREE.Vector3) {
  const n = v.clone().normalize();
  return { lat: Math.asin(n.y) / D2R, lon: Math.atan2(n.x, n.z) / D2R };
}

export const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2));
export const invMercY = (y: number) => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;

/* ------------------------------------------------------------------ */
/* Baked data                                                          */
/* ------------------------------------------------------------------ */

export type PatchData = {
  id: string;
  image: string;
  west: number;
  east: number;
  north: number;
  south: number;
  n: number;
  heights: string;
};
export type RouteData = { from: string; to: string; profile: string; coords: [number, number][] };
export type JourneyData = { patches: PatchData[]; routes: RouteData[] };

export type Patch = PatchData & { grid: Int16Array; level: number; lift: number; edge: number };

/** india is the base; `<place>-region` patches sit on it, and `<place>` close-ups on those. */
const levelOf = (id: string) => (id === 'india' ? 0 : id.endsWith('-region') ? 1 : 2);
const EDGE = [0.05, 0.16, 0.14];
const LIFT = [0, 0.03, 0.06];

export function decodePatch(p: PatchData): Patch {
  const bin = atob(p.heights);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const level = levelOf(p.id);
  return { ...p, grid: new Int16Array(bytes.buffer), level, lift: LIFT[level], edge: EDGE[level] };
}

/** Metres above sea level from one patch, or null when outside it. */
export function sampleHeight(p: Patch, lat: number, lon: number) {
  if (lon < p.west || lon > p.east || lat < p.south || lat > p.north) return null;
  const u = ((lon - p.west) / (p.east - p.west)) * (p.n - 1);
  const v = ((mercY(p.north) - mercY(lat)) / (mercY(p.north) - mercY(p.south))) * (p.n - 1);
  const i = Math.min(p.n - 2, Math.floor(u));
  const j = Math.min(p.n - 2, Math.floor(v));
  const tx = u - i;
  const ty = v - j;
  const g = p.grid;
  const a = g[j * p.n + i], b = g[j * p.n + i + 1], c = g[(j + 1) * p.n + i], d = g[(j + 1) * p.n + i + 1];
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

/** Radius of the visible surface at a point: the finest patch that covers it wins. */
export function surfaceRadius(patches: Patch[], lat: number, lon: number) {
  let best: Patch | null = null;
  for (const p of patches) {
    if (sampleHeight(p, lat, lon) !== null && (!best || p.level > best.level)) best = p;
  }
  if (!best) return R;
  return R + ((sampleHeight(best, lat, lon) ?? 0) * EXAG) / 1000 + best.lift;
}

/* ------------------------------------------------------------------ */
/* Camera flight                                                        */
/* ------------------------------------------------------------------ */

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();

/**
 * Fly between two views along the van Wijk path. The target slides along the great circle by the
 * ground the path has covered, the range follows the path's width and the camera levels out while
 * it is above both ends, then tilts back down as it lands.
 */
export function flight(a: View, b: View, t: number): View {
  const k = easeFlight(t);
  const { ang, S, at } = flightPath(a, b);
  dir(a.lat, a.lon, _a);
  dir(b.lat, b.lon, _b);
  const { u, w } = at(k * S);
  const f = k >= 1 ? 1 : Math.min(1, Math.max(0, u));
  const range = Math.min(Math.max(MAX_RANGE, a.range, b.range), w / WIDTH);
  const target = ang < 1e-9 ? _a.clone() : _a.clone().multiplyScalar(Math.sin((1 - f) * ang)).addScaledVector(_b, Math.sin(f * ang)).divideScalar(Math.sin(ang));
  const ll = toLatLon(target);
  // how far above the higher end the camera is, 0 at either end
  const lift = Math.min(1, Math.max(0, Math.log(range / Math.max(a.range, b.range)) / 3));
  const tilt = lerp(a.tilt, b.tilt, k) * (1 - 0.75 * lift);
  return { lat: ll.lat, lon: ll.lon, range: k >= 1 ? b.range : range, tilt };
}

export function viewAt(views: View[], c: number): View {
  const i = Math.min(views.length - 2, Math.max(0, Math.floor(c)));
  return flight(views[i], views[i + 1], c - i);
}

/* ------------------------------------------------------------------ */
/* Paths                                                                */
/* ------------------------------------------------------------------ */

/**
 * Great-circle arc between two points, lifted by `arc` × distance at its middle and pushed
 * sideways by `bend` × distance (positive bends left of the direction of travel).
 */
export function arcPoints(a: { lat: number; lon: number }, b: { lat: number; lon: number }, arc: number, base: number, segments = 160, bend = 0) {
  dir(a.lat, a.lon, _a);
  dir(b.lat, b.lon, _b);
  const ang = _a.angleTo(_b);
  const side = new THREE.Vector3().crossVectors(_a, _b).normalize();
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const v = _a.clone().multiplyScalar(Math.sin((1 - t) * ang)).addScaledVector(_b, Math.sin(t * ang)).divideScalar(Math.sin(ang));
    if (bend) v.addScaledVector(side, Math.sin(Math.PI * t) * ang * bend).normalize();
    const h = base + Math.sin(Math.PI * t) * ang * R * arc;
    pts.push(v.multiplyScalar(R + h));
  }
  return pts;
}

/** Cumulative lengths, for placing a point at a fraction of a polyline. */
export function cumulative(pts: THREE.Vector3[]) {
  const out = [0];
  for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return out;
}

export function pointAt(pts: THREE.Vector3[], cum: number[], t: number, out = new THREE.Vector3()) {
  const L = cum[cum.length - 1] * t;
  let i = 1;
  while (i < cum.length - 1 && cum[i] < L) i++;
  const seg = cum[i] - cum[i - 1] || 1;
  return { point: out.copy(pts[i - 1]).lerp(pts[i], Math.min(1, (L - cum[i - 1]) / seg)), index: i };
}
