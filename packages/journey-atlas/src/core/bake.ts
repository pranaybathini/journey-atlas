import { mercY } from "./math/mercator";

/** A place to draw sharp imagery around: only its position matters here. */
export type BakeStop = { lat: number; lon: number };

/** One rectangle of satellite imagery and elevation, with the pixel size to fetch it at. */
export type BakePatch = {
  id: string;
  parent?: string;
  west: number;
  south: number;
  east: number;
  north: number;
  /** Image size in pixels. */
  width: number;
  height: number;
  /** Elevation grid is `n * n` samples. */
  n: number;
};

/** The renderer cuts at most this many finer patches out of one parent (and out of the globe). */
export const MAX_CHILDREN = 8;

type Level = {
  prefix: string;
  /** Half the box height in degrees of latitude (the width is the same ground distance). */
  half: number;
  /** Degrees of longitude per pixel the image is fetched at. */
  degPerPx: number;
  /** Longest image side in pixels (graphics memory on phones is the limit). */
  cap: number;
  n: number;
};

/** Region around a trip, a city's surroundings, and the close-up the camera lands on. */
const REGION_PAD = 1.2;
const CITY: Level = { prefix: "city", half: 1.15, degPerPx: 0.0013, cap: 2048, n: 160 };
const CLOSE: Level = { prefix: "close", half: 0.3, degPerPx: 0.0002, cap: 3072, n: 192 };
const REGION: Level = { prefix: "region", half: 0, degPerPx: 0.0045, cap: 4096, n: 128 };

type Box = { west: number; south: number; east: number; north: number; stops: number[] };

const clampLat = (lat: number) => Math.max(-80, Math.min(80, lat));
const clampLon = (lon: number) => Math.max(-180, Math.min(180, lon));

function around(s: BakeStop, half: number, i: number): Box {
  // a box of about the same ground distance each way, whatever the latitude
  const halfLon = half / Math.max(0.2, Math.cos((clampLat(s.lat) * Math.PI) / 180));
  return {
    west: clampLon(s.lon - halfLon),
    east: clampLon(s.lon + halfLon),
    south: clampLat(s.lat - half),
    north: clampLat(s.lat + half),
    stops: [i],
  };
}

const overlaps = (a: Box, b: Box) =>
  a.west < b.east && b.west < a.east && a.south < b.north && b.south < a.north;

const union = (a: Box, b: Box): Box => ({
  west: Math.min(a.west, b.west),
  east: Math.max(a.east, b.east),
  south: Math.min(a.south, b.south),
  north: Math.max(a.north, b.north),
  stops: [...a.stops, ...b.stops],
});

/** Merge boxes that overlap, until none do. Patches at one level must not overlap. */
function mergeOverlapping(boxes: Box[]): Box[] {
  const out = [...boxes];
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < out.length && !again; i++) {
      for (let j = i + 1; j < out.length && !again; j++) {
        const a = out[i];
        const b = out[j];
        if (a && b && overlaps(a, b)) {
          out[i] = union(a, b);
          out.splice(j, 1);
          again = true;
        }
      }
    }
  }
  return out;
}

/** Keep at most `max` boxes by joining the two nearest; the union may then overlap, so merge again. */
function limit(boxes: Box[], max: number): Box[] {
  let out = boxes;
  while (out.length > max) {
    let best: [number, number] = [0, 1];
    let bestD = Number.POSITIVE_INFINITY;
    for (let i = 0; i < out.length; i++) {
      for (let j = i + 1; j < out.length; j++) {
        const a = out[i];
        const b = out[j];
        if (!a || !b) continue;
        const d =
          (a.west + a.east - b.west - b.east) ** 2 + (a.south + a.north - b.south - b.north) ** 2;
        if (d < bestD) {
          bestD = d;
          best = [i, j];
        }
      }
    }
    const a = out[best[0]];
    const b = out[best[1]];
    if (!a || !b) break;
    out = out.filter((_, k) => k !== best[0] && k !== best[1]);
    out.push(union(a, b));
    out = mergeOverlapping(out);
  }
  return out;
}

const grow = (b: Box, by: number): Box => ({
  ...b,
  west: clampLon(b.west - by),
  east: clampLon(b.east + by),
  south: clampLat(b.south - by),
  north: clampLat(b.north + by),
});

function size(b: Box, lvl: Level): { width: number; height: number } {
  const lonSpan = b.east - b.west;
  const w = lonSpan; // degrees of longitude are proportional to Mercator x
  const h = mercY(b.north) - mercY(b.south); // radians; lon in radians for the same scale
  const aspect = h / ((w * Math.PI) / 180);
  let width = Math.round(lonSpan / lvl.degPerPx);
  let height = Math.round(width * aspect);
  const longest = Math.max(width, height);
  if (longest > lvl.cap) {
    width = Math.round((width * lvl.cap) / longest);
    height = Math.round((height * lvl.cap) / longest);
  }
  return { width: Math.max(256, width), height: Math.max(256, height) };
}

/**
 * Decide which patches of imagery to bake for a set of stops: a region around each cluster of
 * places (at most eight), a city-sized patch around each stop, and a close-up the camera lands on.
 * Patches at one level never overlap (stops that are close share a patch), each finer patch sits
 * inside its parent, and the pixel size gives about the same sharpness whatever the patch's size.
 * Pure: it fetches nothing.
 */
export function planPatches(stops: Readonly<Record<string, BakeStop>>): BakePatch[] {
  const ids = Object.keys(stops);
  const list = ids.map((id) => stops[id] as BakeStop);
  if (list.length === 0) return [];

  const close = mergeOverlapping(list.map((s, i) => around(s, CLOSE.half, i)));
  const city = limit(
    mergeOverlapping(list.map((s, i) => around(s, CITY.half, i))),
    MAX_CHILDREN * MAX_CHILDREN,
  );
  const region = limit(mergeOverlapping(city.map((c) => grow(c, REGION_PAD))), MAX_CHILDREN);

  const out: BakePatch[] = [];
  const taken = new Set<string>();
  const name = (prefix: string, box: Box, fallback: number) => {
    let id = `${prefix}-${ids[box.stops[0] ?? 0] ?? fallback}`;
    for (let k = 2; taken.has(id); k++) id = `${prefix}-${ids[box.stops[0] ?? 0] ?? fallback}-${k}`;
    taken.add(id);
    return id;
  };
  const inside = (outer: Box, b: Box) => b.stops.every((s) => outer.stops.includes(s));

  region.forEach((r, ri) => {
    const regionId = name(REGION.prefix, r, ri + 1);
    out.push({ id: regionId, ...box(r), ...size(r, REGION), n: REGION.n });
    for (const c of city.filter((c) => inside(r, c))) {
      // a city patch may not poke out of its region
      const fitted = clipTo(c, r);
      const cityId = name(CITY.prefix, c, 0);
      out.push({ id: cityId, parent: regionId, ...box(fitted), ...size(fitted, CITY), n: CITY.n });
      for (const z of close.filter((z) => inside(c, z))) {
        const zf = clipTo(z, fitted);
        out.push({
          id: name(CLOSE.prefix, z, 0),
          parent: cityId,
          ...box(zf),
          ...size(zf, CLOSE),
          n: CLOSE.n,
        });
      }
    }
  });
  return out;
}

const box = (b: Box) => ({ west: b.west, south: b.south, east: b.east, north: b.north });

function clipTo(b: Box, outer: Box): Box {
  return {
    ...b,
    west: Math.max(b.west, outer.west),
    east: Math.min(b.east, outer.east),
    south: Math.max(b.south, outer.south),
    north: Math.min(b.north, outer.north),
  };
}
