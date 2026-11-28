/** Locale used when none is given, so output does not depend on the host's settings. */
export const DEFAULT_LOCALE = "en";

/**
 * A distance for the odometer: one decimal under 10 km (the short hops), whole kilometres with
 * grouping from there up, both in `locale`'s number format.
 */
export function formatKm(km: number, locale: string = DEFAULT_LOCALE): string {
  const short = km < 10;
  const n = short ? km : Math.round(km);
  const digits = short ? 1 : 0;
  return `${n.toLocaleString(locale, { minimumFractionDigits: digits, maximumFractionDigits: digits })} km`;
}
