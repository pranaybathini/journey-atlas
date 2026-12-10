import { animate, type MotionValue, useMotionValue, useReducedMotion } from "framer-motion";
import { type RefObject, useCallback, useEffect, useRef, useState } from "react";
import { type Follow, smoothDamp } from "../../core";
import { useJourney } from "../useJourney";
import { chapterPosition } from "./position";
import { legSeconds } from "./timing";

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

/** How long the camera takes to close a gap to the scroll position (seconds). */
const FOLLOW_TIME = 0.35;
/**
 * The camera never flies a leg faster than its natural time (`glideSeconds`) divided by this, so a
 * hard flick through several chapters flies them one after another instead of in a blink.
 */
const SPEED_MARGIN = 1.15;
/**
 * A frame longer than this (the tab was hidden) is treated as this long. It is generous on purpose:
 * the speed limit already stops the camera lurching, and a tighter clamp would run the camera in
 * slow motion on any device that renders below 1 / MAX_STEP_S frames a second.
 */
const MAX_STEP_S = 0.25;
/** Position and speed below which the camera is at rest (chapters). */
const REST = 1e-5;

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
  const journey = useJourney();
  const count = journey.count;
  const system = useReducedMotion() ?? false;
  const reduce = options.reduce ?? system;
  const reduceRef = useRef(reduce);
  reduceRef.current = reduce;

  const raw = useMotionValue(0);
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

  // Reduced motion: no flights, the camera cuts from chapter to chapter (`sync` sets `c`).
  useEffect(() => {
    sync();
  }, [sync]);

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

  // The camera follows the scroll position smoothly, at a speed limited per leg. Runs only while
  // it is moving; any change of scroll position wakes it.
  useEffect(() => {
    if (reduce) return;
    const state: Follow = { value: raw.get(), velocity: 0 };
    c.set(state.value);
    let frame = 0;
    let last = 0;
    const step = (now: number) => {
      const target = raw.get();
      const dt = Math.min(MAX_STEP_S, (now - last) / 1000);
      last = now;
      const rising = target >= state.value;
      const leg = Math.max(
        0,
        Math.min(count - 2, rising ? Math.floor(state.value) : Math.ceil(state.value) - 1),
      );
      const speed = SPEED_MARGIN / legSeconds(journey, leg);
      smoothDamp(state, target, FOLLOW_TIME, speed, dt);
      if (Math.abs(target - state.value) < REST && Math.abs(state.velocity) < REST) {
        state.value = target;
        state.velocity = 0;
        c.set(target);
        frame = 0;
        return;
      }
      c.set(state.value);
      frame = requestAnimationFrame(step);
    };
    const wake = () => {
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(step);
    };
    const off = raw.on("change", wake);
    wake();
    return () => {
      off();
      cancelAnimationFrame(frame);
    };
  }, [reduce, raw, c, count, journey]);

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
