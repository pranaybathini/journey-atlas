import type { MotionValue } from "framer-motion";
import {
  Component,
  type ErrorInfo,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { JourneyProvider } from "./JourneyProvider";
import { cn } from "./cn";
import type { JourneyGlobeProps } from "./globe/JourneyGlobe";
import type { Assets } from "./globe/types";
import { lazyClient } from "./lazy";
import { Narrator } from "./narrator/Narrator";
import type { NarratorAdapter } from "./narrator/adapter";
import { StoryText } from "./story/StoryText";
import { overviewNeedsFlatMap } from "./story/overview";
import { travelSeconds } from "./story/timing";
import { useScrollJourney } from "./story/useScrollJourney";
import { SKY, type Theme } from "./theme";
import { useJourney } from "./useJourney";

const LazyFlat = lazyClient<{ c: MotionValue<number>; theme?: Theme }>(
  () => import("./flat/FlatMap"),
);
const LazyGlobe = lazyClient<JourneyGlobeProps>(() => import("./globe/JourneyGlobe"));

/** Never leave the narrator silent if a texture is slow. */
const READY_TIMEOUT_MS = 6000;

export type JourneyProps = {
  /** A `JourneyContent` document, or a `Journey` from `compileJourney`. Keep it referentially stable. */
  content: unknown;
  assets: Assets;
  /** `auto` draws the 3D globe when WebGL is available. Default `auto`. */
  renderer?: "auto" | "3d" | "flat";
  /** Draws the narrator. Default: an emoji. `null`: no character, text card only. */
  narrator?: NarratorAdapter | null;
  /** The character's width in CSS pixels on a wide screen; smaller screens scale it down. Default 128. */
  narratorWidth?: number;
  /**
   * `day` (default): the whole Earth in sunlight. `night`: lit from one side against a starry sky.
   * Set it in code; the page has no switch.
   */
  theme?: Theme;
  /**
   * Let a mouse drag turn the globe. It holds where the reader leaves it and eases back to the
   * story's framing when the story moves on (or on a double click). Off by default; touch is
   * unaffected, because a finger drag scrolls the page.
   */
  freeLook?: boolean;
  className?: string;
};

function hasWebGL(): boolean {
  try {
    return !!document.createElement("canvas").getContext("webgl2");
  } catch {
    return false;
  }
}

/** Catches a WebGL context that fails to start and tells the page to use the flat map. */
class GlobeBoundary extends Component<
  { onFail(): void; children: ReactNode },
  { failed: boolean }
> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch(_error: unknown, _info: ErrorInfo) {
    this.props.onFail();
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

function Story({
  assets,
  renderer = "auto",
  narrator,
  narratorWidth,
  theme = "day",
  freeLook = false,
  className,
}: Omit<JourneyProps, "content">) {
  const journey = useJourney();
  const listRef = useRef<HTMLDivElement>(null);
  const { c, index, goTo, reduce } = useScrollJourney(listRef);
  const [mode, setMode] = useState<"pending" | "3d" | "flat">("pending");
  const [compact, setCompact] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const webgl = renderer === "3d" || (renderer === "auto" && hasWebGL());
    setMode(webgl ? "3d" : "flat");
    setCompact(window.matchMedia?.("(max-width: 767px)").matches ?? false);
    if (!webgl) setReady(true);
    const id = window.setTimeout(() => setReady(true), READY_TIMEOUT_MS);
    return () => window.clearTimeout(id);
  }, [renderer]);

  const useFlat = useCallback(() => {
    setMode("flat");
    setReady(true);
  }, []);
  const onReady = useCallback(() => setReady(true), []);

  const last = journey.count - 1;
  const step = useCallback(
    (to: number) => {
      const next = Math.max(0, Math.min(last, to));
      if (next !== index) goTo(next, travelSeconds(journey, index, next));
    },
    [goTo, index, journey, last],
  );

  // Nothing moves until the reader asks: the left and right arrow keys step through the chapters.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey || e.defaultPrevented) return;
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      const t = e.target;
      if (
        t instanceof HTMLElement &&
        (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))
      )
        return;
      if (document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      step(index + (e.key === "ArrowRight" ? 1 : -1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [step, index]);
  // mounted one chapter early, so the map is ready when the overview arrives
  const overviewSoon =
    mode === "3d" && [index, index + 1].some((i) => overviewNeedsFlatMap(journey, i));
  const showOverview = mode === "3d" && overviewNeedsFlatMap(journey, index);
  return (
    <div className={cn("relative", className)}>
      {/* `lvh`: sized for the toolbar hidden, so the canvas never resizes as it slides in and out */}
      <div
        className="fixed inset-x-0 top-0 z-0 h-screen supports-[height:100lvh]:h-[100lvh]"
        style={{ backgroundColor: SKY[theme] }}
      >
        {mode === "3d" && (
          <GlobeBoundary onFail={useFlat}>
            <LazyGlobe
              c={c}
              compact={compact}
              assets={assets}
              theme={theme}
              freeLook={freeLook}
              onReady={onReady}
            />
          </GlobeBoundary>
        )}
        {mode === "flat" && <LazyFlat c={c} theme={theme} />}
        {overviewSoon && (
          <div
            data-overview
            className={cn(
              "absolute inset-0 transition-[opacity,visibility] duration-700",
              showOverview ? "visible opacity-100" : "invisible opacity-0",
            )}
            style={{ backgroundColor: SKY[theme] }}
          >
            <LazyFlat c={c} theme={theme} />
          </div>
        )}
      </div>

      <Narrator
        index={index}
        ready={ready}
        reduce={reduce}
        narrator={narrator}
        narratorWidth={narratorWidth}
        onNext={() => step(index + 1)}
        onPrev={() => step(index - 1)}
        onJump={(i) => goTo(i, travelSeconds(journey, index, i))}
        onReplay={() => goTo(0, 3)}
      />

      {/* one screen of scroll per chapter; the text is for screen readers and search */}
      <StoryText listRef={listRef} />
    </div>
  );
}

/**
 * A full-screen globe narrated through a journey. The story starts on its first chapter and stays
 * there: the arrow buttons, the left and right arrow keys, or scrolling move through the chapters
 * (one screen of scroll each). The story is also in the page as plain text, for screen readers and
 * search engines.
 */
export function Journey({ content, ...rest }: JourneyProps) {
  return (
    <JourneyProvider content={content}>
      <Story {...rest} />
    </JourneyProvider>
  );
}
