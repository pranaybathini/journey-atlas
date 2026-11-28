/**
 * Chapter position for a scroll offset: the chapter number plus how far through the scroll to the
 * next chapter you are. `tops` are the page offsets of each chapter's block, ascending. Binary
 * search, so it costs nothing per scroll event however many chapters there are. Stays at 0 until
 * all `count` chapters have been measured.
 */
export function chapterPosition(
  y: number,
  tops: readonly number[],
  count: number = tops.length,
): number {
  const first = tops[0];
  if (count < 1 || tops.length < count || first === undefined || y <= first) return 0;
  const last = count - 1;
  let lo = 0;
  let hi = last;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if ((tops[mid] ?? 0) <= y) lo = mid;
    else hi = mid - 1;
  }
  if (lo >= last) return last;
  const top = tops[lo] ?? 0;
  const next = tops[lo + 1] ?? top;
  return lo + (y - top) / (next - top || 1);
}
