'use client';

import { Suspense, useCallback, useRef, useState } from 'react';
import { Canvas } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useMotionValueEvent, type MotionValue } from 'framer-motion';
import { cn } from '@/lib/utils';
import GlobeScene from './GlobeScene';
import { AREAS, LEGS, MODES, STOPS, STOP_ICONS, activeLeg, type StopId } from './chapters';

type Props = { c: MotionValue<number>; compact: boolean; onReady?: () => void };

export default function JourneyGlobe({ c, compact, onReady }: Props) {
  const labels = useRef(new Map<string, HTMLElement>());
  const [dpr, setDpr] = useState<[number, number]>([1, compact ? 1.5 : 1.75]);
  const [ready, setReady] = useState(false);
  const [leg, setLeg] = useState(-1);
  // Lowe's was remote, from home: once the story gets there, the home pin carries it
  const [lowes, setLowes] = useState(false);
  useMotionValueEvent(c, 'change', (v) => {
    setLowes(v > 4.5);
    const next = activeLeg(v);
    setLeg((prev) => (prev === next ? prev : next));
  });
  const emoji = MODES[leg < 0 ? 'home' : LEGS[leg].mode].emoji;
  const bind = useCallback(
    (key: string) => (el: HTMLElement | null) => {
      if (el) labels.current.set(key, el);
      else labels.current.delete(key);
    },
    []
  );

  return (
    <div className="absolute inset-0 overflow-hidden bg-[#03060d]">
      <Canvas
        flat
        frameloop="demand"
        dpr={dpr}
        camera={{ fov: 38, near: 0.05, far: 40000, position: [0, 0, 30000] }}
        gl={{ antialias: false, powerPreference: 'high-performance', stencil: false }}
        className="!absolute inset-0"
      >
        <PerformanceMonitor onDecline={() => setDpr([1, 1])} onIncline={() => setDpr([1, compact ? 1.5 : 1.75])} />
        <Suspense fallback={null}>
          <GlobeScene c={c} labels={labels} compact={compact} onReady={() => {
            setReady(true);
            onReady?.();
          }} />
        </Suspense>
      </Canvas>

      {/* labels and the traveller, positioned by the scene each frame */}
      <div className="pointer-events-none absolute inset-0" aria-hidden>
        {AREAS.map((a) => (
          <div key={a.id} ref={bind(`area:${a.id}`)} className="invisible absolute left-0 top-0">
            <span className="block -translate-x-1/2 -translate-y-1/2 whitespace-nowrap text-[11px] font-semibold uppercase tracking-[0.28em] text-white/70 [text-shadow:0_1px_8px_rgb(0_0_0/0.7)] sm:text-xs">
              {a.label}
            </span>
          </div>
        ))}
        {(Object.keys(STOPS) as StopId[]).map((id) => {
          const Pin = STOP_ICONS[id];
          const right = id === 'rekurthi';
          return (
            <div key={id} ref={bind(`stop:${id}`)} className="invisible absolute left-0 top-0">
              {/* a pin standing on the spot, with the place name beside it */}
              <span className="absolute -left-[13px] -top-[34px] flex h-[26px] w-[26px] items-center justify-center rounded-full bg-[#0b1a1f]/85 text-[#5ef2d6] ring-1 ring-[#5ef2d6]/60 backdrop-blur-sm">
                <Pin className="h-[14px] w-[14px]" strokeWidth={2.2} />
              </span>
              <span className="absolute -left-px -top-[8px] h-[8px] w-[2px] rounded-full bg-[#5ef2d6]/70" />
              <span
                className={cn(
                  'absolute -top-[32px] whitespace-nowrap rounded-full bg-black/60 px-2.5 py-1 text-[11px] font-medium text-white ring-1 ring-white/15 backdrop-blur-sm sm:text-xs',
                  right ? 'right-[18px]' : 'left-[18px]'
                )}
              >
                {id === 'rekurthi' && lowes && (
                  <span className="mr-1.5 text-[#5ef2d6]">Lowe&apos;s (remote) ·</span>
                )}
                {STOPS[id].short ? (
                  <>
                    <span className="sm:hidden">{STOPS[id].short}</span>
                    <span className="hidden sm:inline">{STOPS[id].label}</span>
                  </>
                ) : (
                  STOPS[id].label
                )}
              </span>
            </div>
          );
        })}
        <div ref={bind('traveller')} className="invisible absolute left-0 top-0">
          {/* the traveller: the way he got there, riding the head of the route */}
          <span className="absolute -left-[21px] -top-[86px] flex h-[42px] w-[42px] items-center justify-center rounded-full bg-white/95 shadow-[0_0_0_3px_#5ef2d6,0_0_24px_rgb(94_242_214/0.55)] motion-safe:animate-[journey-bob_1.4s_ease-in-out_infinite]">
            <span className="text-[22px] leading-none">{emoji}</span>
          </span>
          <span className="absolute -left-[6px] -top-[41px] h-0 w-0 border-x-[6px] border-t-[8px] border-x-transparent border-t-[#5ef2d6]" />
          {/* the odometer: how far along this trip the traveller is, set by the scene each frame */}
          <span
            ref={bind('odometer')}
            className="absolute -top-[112px] left-0 -translate-x-1/2 whitespace-nowrap rounded-full bg-black/70 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#5ef2d6] ring-1 ring-[#5ef2d6]/40 backdrop-blur-sm"
          />
        </div>
      </div>

      <p
        className={cn(
          'pointer-events-none absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-sm text-white/60 transition-opacity duration-700',
          ready && 'opacity-0'
        )}
      >
        Loading the map
      </p>

      <p className="absolute bottom-2 right-3 hidden max-w-[70%] text-right text-[10px] leading-snug text-white/45 md:block">
        Imagery: Sentinel-2 cloudless 2016 by EOX (CC BY 4.0, modified Copernicus data), NASA Blue Marble. Terrain: AWS Terrain Tiles. Roads © OpenStreetMap contributors.
      </p>
      <p className="absolute right-3 top-[70px] text-right text-[9px] leading-snug text-white/55 [text-shadow:0_1px_4px_rgb(0_0_0/0.7)] md:hidden">
        EOX Sentinel-2 cloudless 2016 (CC BY 4.0) · NASA · © OSM
      </p>
    </div>
  );
}
