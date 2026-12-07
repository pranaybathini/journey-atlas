/** A reader's drag away from the story's framing, in degrees of longitude and latitude. */
export type Look = { lon: number; lat: number };

/** Ground seen per unit of camera range, for the 38 degree field of view. */
const SPAN = 2 * Math.tan((19 * Math.PI) / 180);
const KM_PER_DEG = 111.195;
/** Latitude the free look never crosses, so the globe cannot be flipped over a pole. */
const MAX_LAT = 85;
/** How long the globe takes to return to the story's framing (ms). */
export const RETURN_MS = 450;

/**
 * How far a drag of `dx`, `dy` pixels turns the globe. The ground under the pointer follows the
 * pointer: dragging right shows what is to the west. Scaled by how much ground the screen covers
 * at `range` km, so it feels the same from orbit and from a low camera.
 */
export function dragToLook(
  dx: number,
  dy: number,
  range: number,
  screenHeight: number,
  lat: number,
): Look {
  const degPerPx = (range * SPAN) / Math.max(1, screenHeight) / KM_PER_DEG;
  const across = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  return { lon: (-dx * degPerPx) / across, lat: dy * degPerPx };
}

/** Add a look to a camera position, keeping latitude short of the poles and longitude in range. */
export function applyLook(
  view: { lat: number; lon: number },
  look: Look,
): { lat: number; lon: number } {
  const lat = Math.max(-MAX_LAT, Math.min(MAX_LAT, view.lat + look.lat));
  let lon = view.lon + look.lon;
  lon = ((((lon + 180) % 360) + 360) % 360) - 180;
  return { lat, lon };
}

/**
 * The look at `elapsedMs` into a return that started from `from`: it eases out to exactly zero at
 * `RETURN_MS`. Driven by wall-clock time, not by frame deltas, which can be huge after an idle gap.
 */
export function returnLook(from: Look, elapsedMs: number): Look & { done: boolean } {
  const t = Math.max(0, Math.min(1, elapsedMs / RETURN_MS));
  if (t >= 1) return { lon: 0, lat: 0, done: true };
  const f = (1 - t) ** 3;
  return { lon: from.lon * f, lat: from.lat * f, done: false };
}
