import { type Journey, glideSeconds } from "../../core";

/**
 * Seconds the opening dive from the whole-Earth view to the first place takes. The generic glide
 * time is far too short for it (it covers the largest change of scale in the story).
 */
export const DIVE_SECONDS = 3.6;

/** Seconds a flight over the leg from chapter `leg` to the next should take. */
export function legSeconds(journey: Journey, leg: number): number {
  const natural = glideSeconds(journey, leg, leg + 1);
  return leg === 0 ? Math.max(DIVE_SECONDS, natural) : natural;
}

/** Seconds to glide from chapter `from` to chapter `to`: the sum of the legs on the way. */
export function travelSeconds(journey: Journey, from: number, to: number): number {
  if (from === to) return 0;
  const lo = Math.min(from, to);
  const hi = Math.max(from, to);
  const total = glideSeconds(journey, lo, hi);
  return lo === 0 ? Math.max(total, DIVE_SECONDS) : total;
}
