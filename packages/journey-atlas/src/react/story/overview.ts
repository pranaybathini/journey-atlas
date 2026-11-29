import { D2R, EARTH_KM, type Journey, angleBetween } from "../../core";

/**
 * Whether chapter `i` is an overview that the 3D globe cannot show: one of the stops is over the
 * horizon from the chapter's camera. The page then shows the flat map, which has every stop on it.
 */
export function overviewNeedsFlatMap(journey: Journey, i: number): boolean {
  const view = journey.views[i];
  if (journey.chapters[i]?.mode !== "overview" || !view) return false;
  // angles at the Earth's centre, in radians
  const horizon = Math.acos(EARTH_KM / (EARTH_KM + view.range));
  // a stop right on the limb is squashed to a sliver, so it counts as hidden a little early
  const clear = horizon - 8 * D2R;
  return Object.values(journey.content.stops).some((s) => angleBetween(view, s) > clear);
}
