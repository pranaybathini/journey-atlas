import { PerformanceMonitor } from "@react-three/drei";
import { Canvas } from "@react-three/fiber";
import { type MotionValue, useMotionValueEvent } from "framer-motion";
import { Suspense, useCallback, useRef, useState } from "react";
import { activeLeg } from "../../core";
import { SKY, type Theme } from "../theme";
import { JourneyContext, useJourney } from "../useJourney";
import { GlobeScene } from "./GlobeScene";
import { Labels } from "./Labels";
import type { Assets } from "./types";

export type JourneyGlobeProps = {
  c: MotionValue<number>;
  compact: boolean;
  assets: Assets;
  theme?: Theme;
  freeLook?: boolean;
  onReady?: () => void;
};

export function JourneyGlobe({
  c,
  compact,
  assets,
  theme = "day",
  freeLook = false,
  onReady,
}: JourneyGlobeProps) {
  const journey = useJourney();
  const labels = useRef(new Map<string, HTMLElement>());
  const top = compact ? 1.5 : 2;
  // One way only: after a slow patch drop to 1x and stay there. Going back up when frames recover
  // makes a borderline phone flip between two resolutions, and every flip is a visible stutter.
  const [dpr, setDpr] = useState<[number, number]>([1, top]);
  const [ready, setReady] = useState(false);
  const [leg, setLeg] = useState(-1);
  useMotionValueEvent(c, "change", (v) => {
    const next = activeLeg(journey, v);
    setLeg((prev) => (prev === next ? prev : next));
  });
  const bind = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) labels.current.set(key, el);
      else labels.current.delete(key);
    },
    [],
  );
  const onFirst = useCallback(() => {
    setReady(true);
    onReady?.();
  }, [onReady]);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ backgroundColor: SKY[theme] }}>
      <Canvas
        flat
        frameloop="demand"
        dpr={dpr}
        camera={{ fov: 38, near: 0.05, far: 40000, position: [0, 0, 30000] }}
        gl={{ antialias: !compact, powerPreference: "high-performance", stencil: false }}
        className="!absolute inset-0"
      >
        <PerformanceMonitor onDecline={() => setDpr([1, 1])} />
        <JourneyContext.Provider value={journey}>
          <Suspense fallback={null}>
            <GlobeScene
              c={c}
              labels={labels}
              assets={assets}
              theme={theme}
              compact={compact}
              freeLook={freeLook}
              onReady={onFirst}
            />
          </Suspense>
        </JourneyContext.Provider>
      </Canvas>

      <div className="pointer-events-none absolute inset-0" aria-hidden>
        <Labels bind={bind} leg={leg} />
      </div>

      <p
        className={`pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm ${theme === "day" ? "text-[#0b1218]/70" : "text-white/60"} transition-opacity duration-700 ${ready ? "opacity-0" : ""}`}
      >
        Loading the map
      </p>

      {assets.attribution && assets.showAttribution !== false && (
        <p className="absolute right-3 top-[70px] max-w-[70%] rounded bg-black/45 px-1.5 py-0.5 text-right text-[9px] leading-snug text-white/70 md:bottom-2 md:top-auto md:bg-transparent md:p-0 md:text-[10px] md:text-white/45">
          {assets.attribution}
        </p>
      )}
    </div>
  );
}

export default JourneyGlobe;
