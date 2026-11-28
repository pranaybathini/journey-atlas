import { type Journey, type View, normalizeLon, planFlight } from "../../core";

/** Fraction of the way a phone view leans from the chapter's view onto its stop. */
const NEAR_LEAN = 0.4;
const FAR_LEAN = 0.8;
/** Views closer than this (km) are short hops: both ends stay in the strip above the card. */
const NEAR_RANGE = 10;

/**
 * The same journey as seen on a phone. Phones see the map only in the strip between the header
 * and the story card, too little for a whole leg, so each chapter's camera leans onto the
 * chapter's own stop, keeping it in frame. Returns a new `Journey`; the input is untouched.
 */
export function phoneJourney(j: Journey): Journey {
  const views: View[] = j.views.map((v, i) => {
    const id = j.chapters[i]?.stop;
    const stop =
      id !== undefined && Object.hasOwn(j.content.stops, id) ? j.content.stops[id] : undefined;
    if (!stop) return v;
    const k = v.range < NEAR_RANGE ? NEAR_LEAN : FAR_LEAN;
    return {
      ...v,
      lat: v.lat + (stop.lat - v.lat) * k,
      lon: normalizeLon(v.lon + normalizeLon(stop.lon - v.lon) * k),
    };
  });
  const segments: { plan: ReturnType<typeof planFlight>; cumulativeS: number }[] = [];
  let sum = 0;
  for (let i = 0; i + 1 < views.length; i++) {
    const a = views[i];
    const b = views[i + 1];
    if (!a || !b) break;
    const plan = planFlight(a, b);
    sum += plan.S;
    segments.push({ plan, cumulativeS: sum });
  }
  return { ...j, views, segments };
}
