import { JourneyContentError } from "./errors";
import { type FlightPlan, groundProgress, planFlight, WIDTH } from "./math/flight";
import { slerpInto } from "./math/greatCircle";
import {
  angleBetween,
  D2R,
  EARTH_KM,
  type LatLon,
  latLon,
  unitVector,
  type View,
  vectorAngle,
} from "./math/units";
import {
  type Chapter,
  type JourneyContent,
  type Leg,
  parseContent,
  type Stop,
  type ViewSpec,
} from "./schema";

/** Range (km) of the opening `'world'` view, far enough out to show the whole Earth. */
export const WORLD_RANGE = 21000;
/** Latitude of the `'world'` view: a little north of the equator, where most land sits. */
export const WORLD_LAT = 14;
/** The `'world'` view looks this many degrees west of the first stop, so it swings in from the east. */
export const WORLD_LON_OFFSET = -60;
/**
 * Arc lift (fraction of the leg's length) for non-`via` legs that omit `arc` and are at least
 * `ARC_MIN_KM` long. `via` legs default to 0: a rail or road polyline follows the ground.
 */
export const DEFAULT_ARC = 0.08;
/** Legs shorter than this (chord, km) default to `arc: 0`: a lift would look silly on a short walk. */
export const ARC_MIN_KM = 100;
/** A leg becomes active this fraction of its span after it starts (the original engine's rule). */
export const LEG_START_SLACK = 0.002;

/** A leg with every default filled in. `range` is in chapter units; `km` is real-world length. */
export type CompiledLeg = Leg & {
  index: number;
  range: [number, number];
  km: number;
  arc: number;
  bend: number;
  fromPos: LatLon;
  toPos: LatLon;
};

export type CompiledChapter = Chapter & { resolvedView: View };

/** Precomputed lookup tables for the per-frame timeline functions. Internal; do not rely on it. */
export type TimelineTables = {
  /** Activation thresholds `range[0] + LEG_START_SLACK * span`, sorted ascending. */
  readonly legThreshold: Float64Array;
  /** `legMaxIndex[k]` is the highest leg index among the first `k + 1` sorted thresholds. */
  readonly legMaxIndex: Int32Array;
  /** Per leg (by index): the flight segment it rides, ground progress at its start, and the span. */
  readonly legSeg: Int32Array;
  readonly legU0: Float64Array;
  readonly legSpan: Float64Array;
};

/**
 * A compiled journey: validated content plus everything the per-frame functions need, precomputed.
 * `segments[i]` is the flight from chapter `i` to `i + 1`; `cumulativeS` sums `S` up to and
 * including it. This is a client-side runtime object: `FlightPlan` holds closures, so a `Journey`
 * is NOT serialisable. Send `content` across a server/client boundary and compile on each side.
 */
export type Journey = {
  readonly content: JourneyContent;
  readonly chapters: readonly CompiledChapter[];
  readonly views: readonly View[];
  readonly legs: readonly CompiledLeg[];
  readonly segments: readonly { plan: FlightPlan; cumulativeS: number }[];
  readonly count: number;
  readonly tables: TimelineTables;
};

/** Longitude mapped into [-180, 180). */
export function normalizeLon(lon: number): number {
  return ((((lon + 180) % 360) + 360) % 360) - 180;
}

function stopOf(content: JourneyContent, id: string): Stop {
  const s = Object.hasOwn(content.stops, id) ? content.stops[id] : undefined;
  // parseContent already checked every reference, so this only fires on a broken invariant
  if (!s) throw new JourneyContentError([{ path: "stops", message: `Unknown stop "${id}"` }]);
  return s;
}

const _a = new Float64Array(3);
const _b = new Float64Array(3);
const _p = new Float64Array(3);

/** How much wider than the places themselves a `'fit'` view is, to leave room for the card and labels. */
const FIT_PADDING = 2.4;
/** A `'fit'` view never comes closer than this (km), so one stop or a few neighbours stay in context. */
const FIT_MIN_RANGE = 400;
/** Past this spread (radians at the Earth's centre) the places no longer sit on one face of the globe. */
const FIT_MAX_SPREAD = 70 * D2R;

/** Centre the camera on all the stops and back off just far enough to see every one of them. */
function fitView(content: JourneyContent, worldLon: number): View {
  const world: View = { lat: WORLD_LAT, lon: worldLon, range: WORLD_RANGE, tilt: 0 };
  const stops = Object.values(content.stops);
  const sum = new Float64Array(3);
  for (const s of stops) {
    unitVector(s.lat, s.lon, _a);
    sum[0] = (sum[0] ?? 0) + (_a[0] ?? 0);
    sum[1] = (sum[1] ?? 0) + (_a[1] ?? 0);
    sum[2] = (sum[2] ?? 0) + (_a[2] ?? 0);
  }
  const length = Math.hypot(sum[0] ?? 0, sum[1] ?? 0, sum[2] ?? 0);
  if (length < 1e-6) return world;
  const centre = latLon([(sum[0] ?? 0) / length, (sum[1] ?? 0) / length, (sum[2] ?? 0) / length]);
  let spread = 0;
  for (const s of stops) spread = Math.max(spread, angleBetween(centre, s));
  if (spread > FIT_MAX_SPREAD) return world;
  const range = (2 * spread * EARTH_KM * FIT_PADDING) / WIDTH;
  return {
    lat: centre.lat,
    lon: centre.lon,
    range: Math.min(WORLD_RANGE, Math.max(FIT_MIN_RANGE, range)),
    tilt: 0,
  };
}

function resolveView(content: JourneyContent, spec: ViewSpec, worldLon: number): View {
  if (spec === "world") return { lat: WORLD_LAT, lon: worldLon, range: WORLD_RANGE, tilt: 0 };
  if (spec === "fit") return fitView(content, worldLon);
  if (!("stop" in spec))
    return { lat: spec.lat, lon: spec.lon, range: spec.range, tilt: spec.tilt };
  const s = stopOf(content, spec.stop);
  if (!spec.offset) return { lat: s.lat, lon: s.lon, range: spec.range, tilt: spec.tilt };
  const t = stopOf(content, spec.offset.toward);
  unitVector(s.lat, s.lon, _a);
  unitVector(t.lat, t.lon, _b);
  slerpInto(_a, _b, vectorAngle(_a, _b), spec.offset.fraction, _p);
  const p = latLon(_p);
  return { lat: p.lat, lon: p.lon, range: spec.range, tilt: spec.tilt };
}

/** Great-circle length (km) from `from` through each `via` point to `to`. */
function polylineKm(from: LatLon, via: readonly (readonly [number, number])[], to: LatLon): number {
  let km = 0;
  let prev = from;
  for (const [lat, lon] of via) {
    const p = { lat, lon };
    km += angleBetween(prev, p) * EARTH_KM;
    prev = p;
  }
  return km + angleBetween(prev, to) * EARTH_KM;
}

/**
 * The chapter range of a leg that omits `chapters`: `[i - 1, i]` for the first chapter `i >= 1`
 * at `to` whose predecessor is at `from`; failing that, the first chapter `i >= 1` at `to`.
 */
function deriveRange(chapters: readonly Chapter[], from: string, to: string): [number, number] {
  let fallback = -1;
  for (let i = 1; i < chapters.length; i++) {
    if (chapters[i]?.stop !== to) continue;
    if (chapters[i - 1]?.stop === from) return [i - 1, i];
    if (fallback < 0) fallback = i;
  }
  if (fallback < 0) {
    throw new JourneyContentError([{ path: "legs", message: `No chapter at stop "${to}"` }]);
  }
  return [fallback - 1, fallback];
}

/**
 * One leg per consecutive pair of chapters that both have a stop and whose stops differ. This is
 * what the page draws when `legs` is omitted; the `route` command uses it to find a leg to fill.
 */
export function defaultLegs(chapters: readonly Chapter[]): Leg[] {
  const legs: Leg[] = [];
  for (let i = 1; i < chapters.length; i++) {
    const from = chapters[i - 1]?.stop;
    const ch = chapters[i];
    if (from === undefined || ch?.stop === undefined || from === ch.stop) continue;
    legs.push({ from, to: ch.stop, mode: ch.mode, chapters: [i - 1, i] });
  }
  return legs;
}

/** The arc of a leg that omits one: flat for `via` polylines and short hops, else `DEFAULT_ARC`. */
function defaultArc(leg: Leg, chordKm: number): number {
  if (leg.via !== undefined || chordKm < ARC_MIN_KM) return 0;
  return DEFAULT_ARC;
}

function compileLeg(content: JourneyContent, leg: Leg, index: number): CompiledLeg {
  const f = stopOf(content, leg.from);
  const t = stopOf(content, leg.to);
  const fromPos = { lat: f.lat, lon: f.lon };
  const toPos = { lat: t.lat, lon: t.lon };
  const chord = angleBetween(fromPos, toPos) * EARTH_KM;
  const range: [number, number] = leg.chapters
    ? [leg.chapters[0], leg.chapters[1]]
    : deriveRange(content.chapters, leg.from, leg.to);
  return {
    ...leg,
    index,
    range,
    km: leg.km ?? (leg.via ? polylineKm(fromPos, leg.via, toPos) : chord),
    arc: leg.arc ?? defaultArc(leg, chord),
    bend: leg.bend ?? 0,
    fromPos,
    toPos,
  };
}

function buildTables(
  legs: readonly CompiledLeg[],
  views: readonly View[],
  plans: readonly FlightPlan[],
): TimelineTables {
  const n = legs.length;
  const legSeg = new Int32Array(n);
  const legU0 = new Float64Array(n);
  const legSpan = new Float64Array(n);
  const thr = legs.map((l) => l.range[0] + LEG_START_SLACK * (l.range[1] - l.range[0]));
  for (const l of legs) {
    const [r0, r1] = l.range;
    const seg = Math.max(0, Math.min(plans.length - 1, Math.floor(r0)));
    const plan = plans[seg];
    const a = views[seg];
    const b = views[seg + 1];
    legSeg[l.index] = seg;
    if (!plan || !a || !b) continue;
    // planFlight's pure-zoom branch (no ground to cover): span 0 makes legT ease by the clock
    const zoom = plan.ang * EARTH_KM < 1e-6 * WIDTH * Math.max(a.range, b.range);
    const u0 = groundProgress(plan, r0 - seg);
    legU0[l.index] = u0;
    legSpan[l.index] = zoom ? 0 : groundProgress(plan, r1 - seg) - u0;
  }
  // sort by threshold (ties by index) and keep a running max of the original index, so that
  // "the highest-index leg whose threshold is below c" is one binary search plus one lookup
  const order = legs.map((l) => l.index).sort((p, q) => (thr[p] ?? 0) - (thr[q] ?? 0) || p - q);
  const legThreshold = new Float64Array(n);
  const legMaxIndex = new Int32Array(n);
  let max = -1;
  order.forEach((li, k) => {
    legThreshold[k] = thr[li] ?? 0;
    max = Math.max(max, li);
    legMaxIndex[k] = max;
  });
  return { legThreshold, legMaxIndex, legSeg, legU0, legSpan };
}

const compiled = new WeakSet<object>();

/** True only for objects returned by `compileJourney` (not for copies or raw content). */
export function isJourney(x: unknown): x is Journey {
  return typeof x === "object" && x !== null && compiled.has(x);
}

/** Validate content (via `parseContent`) and precompute everything the timeline needs. */
export function compileJourney(input: unknown): Journey {
  const content = parseContent(input);
  const firstStop = content.chapters.find((c) => c.stop !== undefined)?.stop;
  const worldLon =
    firstStop === undefined ? 0 : normalizeLon(stopOf(content, firstStop).lon + WORLD_LON_OFFSET);
  const views = content.chapters.map((c) => resolveView(content, c.view, worldLon));
  const chapters = content.chapters.map((c, i) => ({
    ...c,
    resolvedView: views[i] ?? resolveView(content, c.view, worldLon),
  }));

  const plans: FlightPlan[] = [];
  const segments: { plan: FlightPlan; cumulativeS: number }[] = [];
  let sum = 0;
  for (let i = 0; i + 1 < views.length; i++) {
    const a = views[i];
    const b = views[i + 1];
    if (!a || !b) break;
    const plan = planFlight(a, b);
    sum += plan.S;
    plans.push(plan);
    segments.push({ plan, cumulativeS: sum });
  }

  const legs = (content.legs ?? defaultLegs(content.chapters)).map((l, i) =>
    compileLeg(content, l, i),
  );

  const journey: Journey = {
    content,
    chapters,
    views,
    legs,
    segments,
    count: views.length,
    tables: buildTables(legs, views, plans),
  };
  compiled.add(journey);
  return journey;
}
