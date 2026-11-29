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
import { DIVE_SECONDS, travelSeconds } from "./story/timing";
import { useScrollJourney } from "./story/useScrollJourney";
import { useJourney } from "./useJourney";

const LazyFlat = lazyClient<{ c: MotionValue<number> }>(() => import("./flat/FlatMap"));
const LazyGlobe = lazyClient<JourneyGlobeProps>(() => import("./globe/JourneyGlobe"));

/** How long the narrator holds after the intro before diving in. */
const DIVE_DELAY_MS = 2600;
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
  className,
}: Omit<JourneyProps, "content">) {
  const journey = useJourney();
  const listRef = useRef<HTMLDivElement>(null);
  const { c, index, goTo, reduce } = useScrollJourney(listRef);
  const [mode, setMode] = useState<"pending" | "3d" | "flat">("pending");
  const [compact, setCompact] = useState(false);
  const [ready, setReady] = useState(false);
  const autoDived = useRef(false);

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

  // The intro ends with the narrator pointing at the Earth: hold a beat, then dive in.
  const onIntroDone = useCallback(() => {
    if (autoDived.current || reduce) return;
    autoDived.current = true;
    window.setTimeout(() => {
      if (window.scrollY < 8) goTo(1, DIVE_SECONDS);
    }, DIVE_DELAY_MS);
  }, [goTo, reduce]);

  const last = journey.count - 1;
  // mounted one chapter early, so the map is ready when the overview arrives
  const overviewSoon =
    mode === "3d" && [index, index + 1].some((i) => overviewNeedsFlatMap(journey, i));
  const showOverview = mode === "3d" && overviewNeedsFlatMap(journey, index);
  return (
    <div className={cn("relative", className)}>
      {/* `lvh`: sized for the toolbar hidden, so the canvas never resizes as it slides in and out */}
      <div className="fixed inset-x-0 top-0 z-0 h-screen bg-[#03060d] supports-[height:100lvh]:h-[100lvh]">
        {mode === "3d" && (
          <GlobeBoundary onFail={useFlat}>
            <LazyGlobe c={c} compact={compact} assets={assets} onReady={onReady} />
          </GlobeBoundary>
        )}
        {mode === "flat" && <LazyFlat c={c} />}
        {overviewSoon && (
          <div
            data-overview
            className={cn(
              "absolute inset-0 bg-[#03060d] transition-[opacity,visibility] duration-700",
              showOverview ? "visible opacity-100" : "invisible opacity-0",
            )}
          >
            <LazyFlat c={c} />
          </div>
        )}
      </div>

      <Narrator
        index={index}
        ready={ready}
        reduce={reduce}
        narrator={narrator}
        narratorWidth={narratorWidth}
        onNext={() => goTo(Math.min(last, index + 1), travelSeconds(journey, index, index + 1))}
        onJump={(i) => goTo(i, travelSeconds(journey, index, i))}
        onIntroDone={onIntroDone}
        onReplay={() => {
          autoDived.current = false;
          goTo(0, 3);
        }}
      />

      {/* one screen of scroll per chapter; the text is for screen readers and search */}
      <StoryText listRef={listRef} />
    </div>
  );
}

/**
 * A full-screen globe narrated through a journey. Scrolling moves through the chapters (one screen
 * of scroll each); the Next button and the end of the intro glide the scroll for you. The story is
 * also in the page as plain text, for screen readers and search engines.
 */
export function Journey({ content, ...rest }: JourneyProps) {
  return (
    <JourneyProvider content={content}>
      <Story {...rest} />
    </JourneyProvider>
  );
}
