import { D2R, EARTH_KM } from "./math/units";

/** A point on a route as `[lat, lon]`, the order the `via` field of a leg uses. */
export type RoutePoint = [number, number];

/** Thrown for a route file that cannot be read. The message says what is wrong with it. */
export class RouteImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RouteImportError";
  }
}

/** Refuse absurd inputs rather than hang: a day's GPS track is well under a million points. */
const MAX_INPUT_CHARS = 50_000_000;
const MAX_POINTS = 2_000_000;

function point(lat: number, lon: number, where: string): RoutePoint {
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) {
    throw new RouteImportError(`${where}: coordinates out of range (lat ${lat}, lon ${lon})`);
  }
  return [lat, lon];
}

function checkSize(text: string): void {
  if (text.length > MAX_INPUT_CHARS) throw new RouteImportError("The file is too large to import");
}

function push(out: RoutePoint[], p: RoutePoint): void {
  if (out.length >= MAX_POINTS) throw new RouteImportError("The route has too many points");
  out.push(p);
}

/**
 * The points of a GPX file: every track point (`trkpt`) and route point (`rtept`), in file order,
 * with all segments joined. Waypoints are ignored. The file is scanned for point tags only; it is
 * never run through an XML parser, so entity tricks have nothing to expand.
 */
export function parseGpx(xml: string): RoutePoint[] {
  checkSize(xml);
  const out: RoutePoint[] = [];
  const tag = /<(?:trkpt|rtept)\b([^>]*)>/gi;
  const attr = (attrs: string, name: string): number =>
    Number(new RegExp(`\\b${name}\\s*=\\s*["']([^"']+)["']`, "i").exec(attrs)?.[1]);
  for (let m = tag.exec(xml); m; m = tag.exec(xml)) {
    const attrs = m[1] ?? "";
    push(out, point(attr(attrs, "lat"), attr(attrs, "lon"), "GPX point"));
  }
  if (out.length === 0)
    throw new RouteImportError("No track or route points found in the GPX file");
  return out;
}

type Json = { [key: string]: unknown };
const isObject = (v: unknown): v is Json => typeof v === "object" && v !== null;

function collect(node: unknown, out: RoutePoint[]): void {
  if (!isObject(node)) return;
  const type = node.type;
  if (type === "FeatureCollection" && Array.isArray(node.features)) {
    for (const f of node.features) collect(f, out);
  } else if (type === "Feature") {
    collect(node.geometry, out);
  } else if (type === "GeometryCollection" && Array.isArray(node.geometries)) {
    for (const g of node.geometries) collect(g, out);
  } else if (type === "LineString" && Array.isArray(node.coordinates)) {
    for (const c of node.coordinates) addPosition(c, out);
  } else if (type === "MultiLineString" && Array.isArray(node.coordinates)) {
    for (const line of node.coordinates) {
      if (Array.isArray(line)) for (const c of line) addPosition(c, out);
    }
  }
}

function addPosition(c: unknown, out: RoutePoint[]): void {
  if (!Array.isArray(c) || typeof c[0] !== "number" || typeof c[1] !== "number") {
    throw new RouteImportError("GeoJSON position must be [lon, lat]");
  }
  push(out, point(c[1], c[0], "GeoJSON position"));
}

/**
 * The points of a GeoJSON document, as `[lat, lon]`. Reads `LineString` and `MultiLineString`
 * geometries wherever they sit (feature, collection or bare geometry); other shapes are skipped.
 */
export function parseGeoJson(input: string | unknown): RoutePoint[] {
  let doc: unknown = input;
  if (typeof input === "string") {
    checkSize(input);
    try {
      doc = JSON.parse(input);
    } catch {
      throw new RouteImportError("The file is not valid JSON");
    }
  }
  const out: RoutePoint[] = [];
  collect(doc, out);
  if (out.length === 0) throw new RouteImportError("No LineString found in the GeoJSON");
  return out;
}

type Vec = [number, number, number];
const vec = ([lat, lon]: RoutePoint): Vec => {
  const p = lat * D2R;
  const l = lon * D2R;
  return [Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)];
};
const dot = (a: Vec, b: Vec): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec, b: Vec): Vec => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const norm = (a: Vec): number => Math.hypot(a[0], a[1], a[2]);
const angle = (a: Vec, b: Vec): number => Math.atan2(norm(cross(a, b)), dot(a, b));

/** Distance (km) from `p` to the great-circle segment `a`-`b`. */
function distanceToSegment(p: Vec, a: Vec, b: Vec): number {
  const n = cross(a, b);
  const len = norm(n);
  if (len < 1e-12) return angle(p, a) * EARTH_KM;
  const unit: Vec = [n[0] / len, n[1] / len, n[2] / len];
  // the foot of the perpendicular lies on the segment when it is on b's side of a and a's side of b
  const foot = cross(cross(unit, p), unit);
  const onSegment = dot(cross(a, foot), unit) >= 0 && dot(cross(foot, b), unit) >= 0;
  if (!onSegment) return Math.min(angle(p, a), angle(p, b)) * EARTH_KM;
  return Math.abs(Math.asin(Math.max(-1, Math.min(1, dot(p, unit))))) * EARTH_KM;
}

export type SimplifyOptions = {
  /** Most points to keep, ends included. Default 200. */
  maxPoints?: number;
  /** Stop adding points once none is further than this from the line (km). Default 0.05. */
  toleranceKm?: number;
};

/**
 * Thins a route to its most important points (Douglas-Peucker order: always the point furthest
 * from the line drawn so far), keeping the first and last. It stops at `maxPoints`, or earlier when
 * the line is within `toleranceKm` of every dropped point.
 */
export function simplifyRoute(
  points: readonly RoutePoint[],
  options: SimplifyOptions = {},
): RoutePoint[] {
  const maxPoints = Math.max(2, Math.floor(options.maxPoints ?? 200));
  const tolerance = options.toleranceKm ?? 0.05;
  const n = points.length;
  if (n <= 2) return points.map((p) => [p[0], p[1]]);
  const v = points.map(vec);

  type Span = { from: number; to: number; at: number; dist: number };
  const furthest = (from: number, to: number): Span => {
    let at = from;
    let dist = -1;
    for (let i = from + 1; i < to; i++) {
      const d = distanceToSegment(v[i] as Vec, v[from] as Vec, v[to] as Vec);
      if (d > dist) {
        dist = d;
        at = i;
      }
    }
    return { from, to, at, dist };
  };

  const keep = new Set<number>([0, n - 1]);
  const spans: Span[] = n > 2 ? [furthest(0, n - 1)] : [];
  while (keep.size < maxPoints && spans.length > 0) {
    let best = 0;
    for (let i = 1; i < spans.length; i++)
      if ((spans[i] as Span).dist > (spans[best] as Span).dist) best = i;
    const span = spans.splice(best, 1)[0] as Span;
    if (span.dist <= tolerance) break;
    keep.add(span.at);
    if (span.at - span.from > 1) spans.push(furthest(span.from, span.at));
    if (span.to - span.at > 1) spans.push(furthest(span.at, span.to));
  }
  return [...keep]
    .sort((a, b) => a - b)
    .map((i) => [(points[i] as RoutePoint)[0], (points[i] as RoutePoint)[1]]);
}

/**
 * The `via` list for a leg from a full route: the route thinned to `maxPoints`, without its first
 * and last points (those are the leg's own stops), rounded to about a metre.
 */
export function routeToVia(
  points: readonly RoutePoint[],
  options: SimplifyOptions = {},
): RoutePoint[] {
  const thin = simplifyRoute(points, options);
  const round = (x: number): number => Math.round(x * 1e5) / 1e5;
  return thin.slice(1, -1).map(([lat, lon]) => [round(lat), round(lon)]);
}

/**
 * The route in an OSRM `route` response (the format of OSRM, and of services built on it): the
 * first route's geometry, requested with `geometries=geojson`. Throws with the service's own
 * message when it found no route.
 */
export function parseOsrmRoute(response: string | unknown): RoutePoint[] {
  let doc: unknown = response;
  if (typeof response === "string") {
    checkSize(response);
    try {
      doc = JSON.parse(response);
    } catch {
      throw new RouteImportError("The routing service did not answer with JSON");
    }
  }
  if (!isObject(doc)) throw new RouteImportError("The routing service answer is not an object");
  if (doc.code !== "Ok") {
    const why = typeof doc.message === "string" ? `: ${doc.message}` : "";
    throw new RouteImportError(`The routing service found no route (${String(doc.code)}${why})`);
  }
  const first = Array.isArray(doc.routes) ? doc.routes[0] : undefined;
  if (!isObject(first)) throw new RouteImportError("The routing service returned no route");
  return parseGeoJson(first.geometry);
}
