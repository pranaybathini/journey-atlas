import { type Journey, type LatLon, cumulative } from "../../core";

/** A leg as a polyline of `[lon, lat, 0]` triples. Longitudes run on past 180 rather than wrapping. */
export type FlatLeg = {
  pts: Float64Array;
  cum: Float64Array;
  /** The longitude the polyline starts from, to keep it continuous when projected. */
  lon0: number;
  dash: string | undefined;
  width: number;
};

const SAMPLES = 48;
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

const DASH: Readonly<Record<string, string | undefined>> = {
  walk: "0.1 7",
  train: "9 6",
  flight: "2 7",
};
const WIDTH: Readonly<Record<string, number | undefined>> = { walk: 3.5, bicycle: 3 };

/** Stations as continuous longitude/latitude pairs, each longitude within 180 degrees of the last. */
function unwrapped(stations: readonly LatLon[]): [number, number][] {
  const out: [number, number][] = [];
  let lon = stations[0]?.lon ?? 0;
  stations.forEach((s, i) => {
    if (i > 0) lon += wrap(s.lon - lon);
    out.push([lon, s.lat]);
  });
  return out;
}

function quadratic(a: [number, number], b: [number, number], bend: number): [number, number][] {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  // control point pushed to the left of the direction of travel by `bend` x the chord
  const k: [number, number] = [(a[0] + b[0]) / 2 - dy * bend, (a[1] + b[1]) / 2 + dx * bend];
  const out: [number, number][] = [];
  for (let i = 0; i <= SAMPLES; i++) {
    const t = i / SAMPLES;
    const u = 1 - t;
    out.push([
      u * u * a[0] + 2 * u * t * k[0] + t * t * b[0],
      u * u * a[1] + 2 * u * t * k[1] + t * t * b[1],
    ]);
  }
  return out;
}

/** One polyline per leg: through its `via` stations when it has them, else a curve bent by `bend`. */
export function buildFlatLegs(journey: Journey): FlatLeg[] {
  return journey.legs.map((leg) => {
    const stations: LatLon[] = [
      leg.fromPos,
      ...(leg.via ?? []).map(([lat, lon]) => ({ lat, lon })),
      leg.toPos,
    ];
    const run = unwrapped(stations);
    const first = run[0] ?? [0, 0];
    const last = run[run.length - 1] ?? first;
    const line = leg.via ? run : quadratic(first, last, leg.bend);
    const pts = new Float64Array(line.length * 3);
    line.forEach(([lon, lat], i) => {
      pts[3 * i] = lon;
      pts[3 * i + 1] = lat;
    });
    return {
      pts,
      cum: cumulative(pts),
      lon0: first[0],
      dash: DASH[leg.mode],
      width: WIDTH[leg.mode] ?? 2.5,
    };
  });
}
