import {
  D2R,
  EARTH_KM,
  type Fit,
  fitBounds,
  invMercY,
  type Journey,
  type LatLon,
  mercatorY,
  WIDTH,
} from "../../core";

/** Camera ranges (km) from here up show the whole journey rather than one place. */
const WORLD_RANGE_KM = 8000;
/** Margin around the framed places, as a fraction of their extent. */
const PADDING = 0.2;
/** The world frame never shows less than this much height (Mercator radians). */
const WORLD_MIN_SPAN = 1.2;
/** Share of the 3D camera's visible ground the flat map shows at the least. */
const MIN_VIEW_SHARE = 0.5;

/**
 * The part of the screen the story card leaves clear, as fractions of the viewport. On a phone the
 * card fills the bottom half, on a wide screen it sits left of centre, so places are framed in the
 * clear region (the 3D camera shifts its target the same way).
 */
function freeArea(aspect: number) {
  return aspect < 1 ? { w: 1, h: 0.5, x: 0.5, y: 0.25 } : { w: 0.6, h: 1, x: 0.7, y: 0.5 };
}

/** `fitBounds` for the clear region of the viewport rather than the whole of it. */
function fitInFreeArea(points: readonly LatLon[], aspect: number, minSpan: number): Fit {
  const free = freeArea(aspect);
  const fit = fitBounds(points, (aspect * free.w) / free.h, PADDING, minSpan * free.h);
  const scale = fit.scale / free.h;
  const y = mercatorY(fit.center.lat) + (free.y - 0.5) * scale;
  const lon = fit.center.lon - (free.x - 0.5) * scale * aspect * (1 / D2R);
  return { center: { lat: invMercY(y), lon }, scale, aspect };
}

/**
 * One flat-map camera per chapter, derived from the same data as the 3D camera. Far-out chapters
 * frame every stop; closer ones frame the chapter's stop together with both ends of the legs that
 * arrive there, and never zoom in further than the 3D camera would.
 */
export function chapterFits(journey: Journey, aspect: number): Fit[] {
  const stops = Object.values(journey.content.stops);
  return journey.chapters.map((ch, i) => {
    const view = journey.views[i];
    const center: LatLon = view ? { lat: view.lat, lon: view.lon } : { lat: 0, lon: 0 };
    if (!view || view.range >= WORLD_RANGE_KM) {
      return fitInFreeArea(stops.length > 0 ? stops : [center], aspect, WORLD_MIN_SPAN);
    }
    const points: LatLon[] = [center];
    const stop =
      ch.stop !== undefined && Object.hasOwn(journey.content.stops, ch.stop)
        ? journey.content.stops[ch.stop]
        : undefined;
    if (stop) points.push(stop);
    for (const leg of journey.legs) {
      if (leg.range[1] === i) points.push(leg.fromPos, leg.toPos);
    }
    const arc = (view.range * WIDTH * MIN_VIEW_SHARE) / EARTH_KM;
    const minSpan = arc / Math.max(0.2, Math.cos((center.lat * Math.PI) / 180));
    return fitInFreeArea(points, aspect, minSpan);
  });
}
