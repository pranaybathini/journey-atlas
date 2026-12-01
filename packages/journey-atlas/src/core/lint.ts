import type { Journey } from "./compile";

/** A problem worth a look in valid content. Not an error: the journey still plays. */
export type ContentWarning = { chapter?: number; stop?: string; message: string };

const KM_PER_MILE = 1.609344;
/** A written distance within this fraction of the computed one is fine ("about 800 km"). */
const TOLERANCE = 0.1;
/** ...or within this many km, so short hops are not flagged for rounding. */
const SLACK_KM = 25;

/** The kilometres in a text like "800 km", "12,500 km" or "1,200 miles", or undefined. */
export function parseDistanceKm(text: string): number | undefined {
  const m = /(\d[\d,]*(?:\.\d+)?)\s*(km|kilomet(?:er|re)s?|mi|miles?)\b/i.exec(text);
  if (!m) return undefined;
  const n = Number((m[1] ?? "").replace(/,/g, ""));
  if (!Number.isFinite(n)) return undefined;
  return /^k/i.test(m[2] ?? "") ? n : n * KM_PER_MILE;
}

/**
 * Looks for things that are valid but probably not what the author meant: a chapter's written
 * distance that disagrees with the route actually drawn (the odometer would contradict the card),
 * a distance on a chapter no leg arrives at, and stops no chapter or leg uses.
 */
export function lintJourney(journey: Journey): ContentWarning[] {
  const warnings: ContentWarning[] = [];

  journey.chapters.forEach((ch, i) => {
    if (ch.distance === undefined) return;
    const written = parseDistanceKm(ch.distance);
    if (written === undefined) return;
    const leg = journey.legs.find((l) => l.range[1] === i);
    if (!leg) {
      warnings.push({
        chapter: i,
        message: `Chapter ${i} says "${ch.distance}" but no leg arrives here, so the odometer shows nothing`,
      });
      return;
    }
    const gap = Math.abs(written - leg.km);
    if (gap > SLACK_KM && gap > TOLERANCE * leg.km) {
      warnings.push({
        chapter: i,
        message: `Chapter ${i} says "${ch.distance}" but the ${leg.from} to ${leg.to} leg measures ${Math.round(leg.km).toLocaleString("en-US")} km`,
      });
    }
  });

  const used = new Set<string>();
  for (const ch of journey.content.chapters) if (ch.stop) used.add(ch.stop);
  for (const leg of journey.content.legs ?? []) {
    used.add(leg.from);
    used.add(leg.to);
  }
  for (const id of Object.keys(journey.content.stops)) {
    if (!used.has(id))
      warnings.push({ stop: id, message: `Stop "${id}" is never used by a chapter or a leg` });
  }

  return warnings;
}
