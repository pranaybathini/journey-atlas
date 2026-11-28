import { invMercY, mercY } from "./mercator";
import { D2R, type LatLon } from "./units";

/** Mercator stretches without limit at the poles, so latitudes are held inside this. */
const MAX_LAT = 85;
/** Smallest visible height (Mercator radians) when the caller gives no minimum: about 3 km. */
const DEFAULT_MIN_SPAN = 5e-4;

/**
 * A flat-map camera: the point at the centre of the viewport and how much of the map it shows.
 * The map is Mercator; `scale` is the height of the viewport in Mercator radians (one radian of
 * longitude at the equator is one unit) and the width is `scale * aspect`.
 */
export type Fit = { center: LatLon; scale: number; aspect: number };

const clampLat = (lat: number): number => Math.max(-MAX_LAT, Math.min(MAX_LAT, lat));
/** Mercator y (radians) of a latitude, held inside the map's limit so the poles stay finite. */
export const mercatorY = (lat: number): number => mercY(clampLat(lat));
const my = mercatorY;
/** Longitude difference wrapped into [-180, 180). */
const wrap = (d: number): number => ((((d + 180) % 360) + 360) % 360) - 180;

/**
 * The camera that frames `points` in a viewport of the given `aspect` (width / height), with
 * `paddingFraction` of the framed extent as margin on every side. The longitude span is the
 * narrower way round the globe, so points either side of the antimeridian frame tightly. The
 * visible height is never below `minSpan` Mercator radians, which keeps a single point finite.
 */
export function fitBounds(
  points: readonly LatLon[],
  aspect: number,
  paddingFraction: number,
  minSpan: number = DEFAULT_MIN_SPAN,
): Fit {
  const ratio = aspect > 0 && Number.isFinite(aspect) ? aspect : 1;
  if (points.length === 0) return { center: { lat: 0, lon: 0 }, scale: Math.PI, aspect: ratio };

  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  for (const p of points) {
    const y = my(p.lat);
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }

  // the covered arc is the circle minus the widest gap between neighbouring longitudes
  const lons = points.map((p) => wrap(p.lon)).sort((a, b) => a - b);
  let gap = -1;
  let gapEnd = 0;
  lons.forEach((lon, i) => {
    const next = i + 1 < lons.length ? (lons[i + 1] ?? lon) : (lons[0] ?? lon) + 360;
    if (next - lon > gap) {
      gap = next - lon;
      gapEnd = next;
    }
  });
  const span = 360 - gap;
  const centerLon = wrap(gapEnd + span / 2);

  const height = maxY - minY;
  const width = span * D2R;
  const scale = Math.max(height, width / ratio, minSpan) * (1 + 2 * paddingFraction);
  return { center: { lat: invMercY((minY + maxY) / 2), lon: centerLon }, scale, aspect: ratio };
}

/**
 * Where a place falls in the viewport, as fractions of its width and height from the top left.
 * Longitude wraps to the nearest copy of the world. Pass `near`, a longitude the place's own
 * `lon` continues from (it may run past 180), to keep a path from jumping across the map.
 */
export function project(p: LatLon, fit: Fit, near?: number): { x: number; y: number } {
  const dLon =
    near === undefined
      ? wrap(p.lon - fit.center.lon)
      : wrap(near - fit.center.lon) + (p.lon - near);
  const x = 0.5 + (dLon * D2R) / (fit.scale * fit.aspect);
  const y = 0.5 - (my(p.lat) - my(fit.center.lat)) / fit.scale;
  return { x, y };
}

/** A camera part of the way from `a` to `b`: the short way round in longitude, geometric in scale. */
export function lerpFit(a: Fit, b: Fit, t: number): Fit {
  if (t <= 0) return { ...a, center: { ...a.center } };
  if (t >= 1) return { ...b, center: { ...b.center } };
  const lon = wrap(a.center.lon + wrap(b.center.lon - a.center.lon) * t);
  const y = my(a.center.lat) + (my(b.center.lat) - my(a.center.lat)) * t;
  return {
    center: { lat: invMercY(y), lon },
    scale: Math.exp(Math.log(a.scale) + (Math.log(b.scale) - Math.log(a.scale)) * t),
    aspect: a.aspect + (b.aspect - a.aspect) * t,
  };
}
