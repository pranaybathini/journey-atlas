import {
  type MotionValue,
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
} from "framer-motion";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { useJourney } from "../useJourney";
import { chapterPosition } from "./position";

export type ScrollJourney = {
  /** Camera position in chapters: eased, or whole numbers under reduced motion. */
  c: MotionValue<number>;
  /** The chapter the page is nearest to. */
  index: number;
  /** Scroll to a chapter: glide over `seconds` (default 2), or jump under reduced motion. */
  goTo(i: number, seconds?: number): void;
  reduce: boolean;
};

type Playback = { stop(): void };

/** Scroll gaps this small (px) are our own glide's rounding, not someone else moving the page. */
const SLACK = 2;

/**
 * Turns page scroll into a position along the journey. `listRef` is an element whose children
 * are one full-height block per chapter; a chapter is current when its block fills the viewport.
 */
export function useScrollJourney(
  listRef: RefObject<HTMLElement | null>,
  options: { reduce?: boolean } = {},
): ScrollJourney {
  const count = useJourney().count;
  const system = useReducedMotion() ?? false;
  const reduce = options.reduce ?? system;
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;

  const raw = useMotionValue(0);
  // a tiny restDelta: at village scale 1% of a 1,000 km leg is a visible gap
  const sprung = useSpring(raw, {
    stiffness: 90,
    damping: 26,
    mass: 0.6,
    restDelta: 0.00001,
    restSpeed: 0.00001,
  });
  const c = useMotionValue(0);
  const [index, setIndex] = useState(0);
  const tops = useRef<number[]>([]);
  const glide = useRef<Playback | null>(null);
  /** Where the glide last put the page; any other position means someone else moved it. */
  const glideAt = useRef<number | null>(null);

  const sync = useCallback(() => {
    const pos = chapterPosition(window.scrollY, tops.current, count);
    raw.set(pos);
    const nearest = Math.round(pos);
    setIndex((prev) => (prev === nearest ? prev : nearest));
    if (reduceRef.current) c.set(nearest);
  }, [count, raw, c]);

  // Reduced motion: no flights, the camera cuts from chapter to chapter.
  useMotionValueEvent(sprung, "change", (v) => {
    if (!reduceRef.current) c.set(v);
  });
  useEffect(() => {
    sync();
    if (!reduce) c.set(sprung.get());
  }, [reduce, sync, c, sprung]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const measure = () => {
      tops.current = Array.from(
        list.children,
        (el) => el.getBoundingClientRect().top + window.scrollY,
      );
      sync();
    };
    measure();
    const ro = typeof ResizeObserver === "function" ? new ResizeObserver(measure) : null;
    ro?.observe(list);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", sync, { passive: true });
    return () => {
      ro?.disconnect();
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", sync);
    };
  }, [listRef, sync]);

  // the reader taking over the scroll cancels any glide in progress
  useEffect(() => {
    const stop = () => {
      glide.current?.stop();
      glideAt.current = null;
    };
    const events = ["wheel", "touchstart", "keydown"] as const;
    for (const e of events) window.addEventListener(e, stop, { passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, stop);
      glide.current?.stop();
    };
  }, []);

  const goTo = useCallback((i: number, seconds = 2) => {
    const top = tops.current[i];
    if (top === undefined) return;
    glide.current?.stop();
    glideAt.current = null;
    if (reduceRef.current) {
      window.scrollTo({ top, behavior: "instant" });
      return;
    }
    glide.current = animate(window.scrollY, top, {
      duration: seconds,
      // linear on purpose: each camera flight already eases in and out, and easing the scroll
      // as well would make every trip crawl at both ends and rush through the middle
      ease: "linear",
      onUpdate: (v) => {
        if (glideAt.current !== null && Math.abs(window.scrollY - glideAt.current) > SLACK) {
          glide.current?.stop();
          glideAt.current = null;
          return;
        }
        window.scrollTo({ top: v, behavior: "instant" });
        glideAt.current = window.scrollY;
      },
      onComplete: () => {
        glideAt.current = null;
      },
    });
  }, []);

  return { c, index, goTo, reduce };
}
