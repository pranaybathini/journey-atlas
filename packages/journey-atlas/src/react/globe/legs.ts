import { arcPoints, cumulative, EARTH_KM, type Journey, type LatLon, unitVector } from "../../core";

export type Vec3 = [number, number, number];

/** A leg's route as geometry: flat xyz in km, cumulative lengths, and a copy recentred on its mean. */
export type LegPath = {
  pts: Float64Array;
  cum: Float64Array;
  center: Vec3;
  local: Vec3[];
  dash?: [number, number];
};

type LonLat = [number, number];

/** Metres-scale lift (km) of a path that hugs the ground. */
const GROUND = 0.014;
/** How high a long railway rises between its ends (km), so it clears terrain seen from far away. */
const RAIL_TOP = 0.35;
/** Degrees over which the rise tapers in at each end. */
const TAPER = 0.25;
/**
 * Stations further apart than this (degrees, on average) are hand-placed and get their corners
 * rounded. Closer ones come from a recorded route and are drawn exactly as given.
 */
const SMOOTH_ABOVE = 0.1;
/** Rail steps are cut to about this many degrees so the line hugs the curve of the Earth. */
const STEP = 0.03;
const LIFT_OVER_STOP = 0.3;

const smooth01 = (x: number, lo: number, hi: number): number => {
  if (x <= lo) return 0;
  if (x >= hi) return 1;
  const t = (x - lo) / (hi - lo);
  return t * t * (3 - 2 * t);
};

/** Corner-cutting: keeps the shape of a polyline but softens its corners. */
function chaikin(pts: LonLat[], rounds: number): LonLat[] {
  let out = pts;
  for (let r = 0; r < rounds; r++) {
    const first = out[0];
    const last = out[out.length - 1];
    if (!first || !last) return out;
    const next: LonLat[] = [first];
    for (let i = 0; i < out.length - 1; i++) {
      const [x0, y0] = out[i] ?? first;
      const [x1, y1] = out[i + 1] ?? last;
      next.push(
        [0.75 * x0 + 0.25 * x1, 0.75 * y0 + 0.25 * y1],
        [0.25 * x0 + 0.75 * x1, 0.25 * y0 + 0.75 * y1],
      );
    }
    next.push(last);
    out = next;
  }
  return out;
}

function averageStep(pts: LonLat[]): number {
  let total = 0;
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1] ?? [0, 0];
    const [x1, y1] = pts[i] ?? [0, 0];
    total += Math.hypot(x1 - x0, y1 - y0);
  }
  return total / Math.max(1, pts.length - 1);
}

/** Height above ground along a line: on the ground at both ends (the close-ups), raised in between. */
function taperedLift(coords: LonLat[], top: number): number[] {
  const along = [0];
  for (let i = 1; i < coords.length; i++) {
    const [x0, y0] = coords[i - 1] ?? [0, 0];
    const [x1, y1] = coords[i] ?? [0, 0];
    along.push((along[i - 1] ?? 0) + Math.hypot(x1 - x0, y1 - y0));
  }
  const total = along[along.length - 1] ?? 0;
  return along.map((d) => GROUND + (top - GROUND) * smooth01(Math.min(d, total - d), 0, TAPER));
}

function dashFor(mode: string, length: number): [number, number] | undefined {
  if (mode === "walk") return [length / 140, length / 110];
  if (mode === "train") return [length / 70, length / 110];
  if (mode === "flight") return [length / 160, length / 90];
  return undefined;
}

function railPoints(
  from: LatLon,
  via: readonly (readonly [number, number])[],
  to: LatLon,
  ground: (lat: number, lon: number) => number,
): Float64Array {
  const stations: LonLat[] = [
    [from.lon, from.lat],
    ...via.map(([lat, lon]): LonLat => [lon, lat]),
    [to.lon, to.lat],
  ];
  const smooth = averageStep(stations) > SMOOTH_ABOVE ? chaikin(stations, 4) : stations;
  const dense: LonLat[] = [];
  for (let i = 0; i < smooth.length - 1; i++) {
    const [x0, y0] = smooth[i] ?? [0, 0];
    const [x1, y1] = smooth[i + 1] ?? [0, 0];
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / STEP));
    for (let k = 0; k < n; k++) dense.push([x0 + ((x1 - x0) * k) / n, y0 + ((y1 - y0) * k) / n]);
  }
  const end = smooth[smooth.length - 1];
  if (end) dense.push(end);
  const lift = taperedLift(dense, RAIL_TOP);
  const pts = new Float64Array(dense.length * 3);
  const u = new Float64Array(3);
  dense.forEach(([lon, lat], i) => {
    unitVector(lat, lon, u);
    const r = ground(lat, lon) + (lift[i] ?? GROUND);
    pts[3 * i] = (u[0] ?? 0) * r;
    pts[3 * i + 1] = (u[1] ?? 0) * r;
    pts[3 * i + 2] = (u[2] ?? 0) * r;
  });
  return pts;
}

function describe(pts: Float64Array, mode: string): LegPath {
  const cum = cumulative(pts);
  const n = pts.length / 3;
  const center: Vec3 = [0, 0, 0];
  for (let i = 0; i < pts.length; i++) center[i % 3] = (center[i % 3] ?? 0) + (pts[i] ?? 0) / n;
  const local: Vec3[] = [];
  for (let i = 0; i < n; i++) {
    local.push([
      (pts[3 * i] ?? 0) - center[0],
      (pts[3 * i + 1] ?? 0) - center[1],
      (pts[3 * i + 2] ?? 0) - center[2],
    ]);
  }
  const dash = dashFor(mode, cum[cum.length - 1] ?? 0);
  return dash ? { pts, cum, center, local, dash } : { pts, cum, center, local };
}

/**
 * One path per leg of the journey. `ground(lat, lon)` is the surface radius in km (the Earth's
 * radius when there is no terrain). Legs with `via` follow their stations like a railway;
 * the rest are great-circle arcs lifted by the leg's `arc`.
 */
export function buildLegPaths(j: Journey, ground: (lat: number, lon: number) => number): LegPath[] {
  return j.legs.map((leg) => {
    const pts = leg.via
      ? railPoints(leg.fromPos, leg.via, leg.toPos, ground)
      : arcPoints(
          leg.fromPos,
          leg.toPos,
          leg.arc,
          ground(leg.fromPos.lat, leg.fromPos.lon) - EARTH_KM + LIFT_OVER_STOP,
          160,
          leg.bend,
        );
    return describe(pts, leg.mode);
  });
}
