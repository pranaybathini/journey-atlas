import { useCallback, useEffect, useState } from "react";

/** Typed characters per second. */
const CPS = 44;
/**
 * Characters added per update. Two at half the rate looks the same but halves the re-renders of
 * the card, which compete with the camera for the main thread on a phone.
 */
const PER_TICK = 2;
/** Pause between lines (ms). */
const LINE_GAP = 650;

export type Typewriter = { line: number; chars: number; finished: boolean; skip(): void };

/**
 * Types `lines` out one after another once `ready`, restarting whenever `resetKey` changes.
 * With `reduce` every line is shown at once.
 */
export function useTypewriter(
  lines: readonly string[],
  opts: { ready: boolean; reduce: boolean; resetKey: unknown },
): Typewriter {
  const { ready, reduce, resetKey } = opts;
  const last = lines.length - 1;
  const [line, setLine] = useState(0);
  const [chars, setChars] = useState(0);

  // biome-ignore lint/correctness/useExhaustiveDependencies: restart when the chapter or motion preference changes
  useEffect(() => {
    setLine(reduce ? last : 0);
    setChars(reduce ? (lines[last]?.length ?? 0) : 0);
  }, [resetKey, reduce]);

  useEffect(() => {
    if (!ready || reduce) return;
    // for one render after a chapter change, `line` can still point past this chapter's lines
    const text = lines[line];
    if (text === undefined) return;
    if (chars < text.length) {
      const id = window.setTimeout(
        () => setChars((n) => Math.min(text.length, n + PER_TICK)),
        (1000 * PER_TICK) / CPS,
      );
      return () => window.clearTimeout(id);
    }
    if (line < last) {
      const id = window.setTimeout(() => {
        setLine((l) => l + 1);
        setChars(0);
      }, LINE_GAP);
      return () => window.clearTimeout(id);
    }
  }, [ready, reduce, chars, line, lines, last]);

  const skip = useCallback(() => {
    setLine(last);
    setChars(lines[last]?.length ?? 0);
  }, [lines, last]);

  const finished = line === last && chars >= (lines[line]?.length ?? 0);
  return { line, chars, finished, skip };
}
