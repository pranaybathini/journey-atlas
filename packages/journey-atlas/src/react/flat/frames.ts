import { EARTH_KM, type Fit, type Journey, type LatLon, WIDTH, fitBounds } from "../../core";

/** Camera ranges (km) from here up show the whole journey rather than one place. */
const WORLD_RANGE_KM = 8000;
/** Margin around the framed places, as a fraction of their extent. */
const PADDING = 0.2;
/** The world frame never shows less than this much height (Mercator radians). */
const WORLD_MIN_SPAN = 1.2;
/** Share of the 3D camera's visible ground the flat map shows at the least. */
const MIN_VIEW_SHARE = 0.5;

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
      return fitBounds(stops.length > 0 ? stops : [center], aspect, PADDING, WORLD_MIN_SPAN);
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
    return fitBounds(points, aspect, PADDING, minSpan);
  });
}
