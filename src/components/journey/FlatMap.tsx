'use client';

/**
 * Flat SVG fallback for the journey map, used when WebGL is unavailable.
 * Same chapter positions as the globe; story text lives in ./chapters.ts.
 */
import React, { useEffect, useRef, useState } from 'react';
import { motion, useMotionValue, useMotionValueEvent, useTransform, type MotionValue } from 'framer-motion';
import { Bike, Bus, Footprints, House, Laptop, Plane, TrainFront, type LucideIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { INDIA_PATH, KM_PER_UNIT, project, type Pt } from './indiaGeo';
import places from './places.json';

/* ------------------------------------------------------------------ */
/* Story data                                                          */
/* ------------------------------------------------------------------ */

type Mode = 'home' | 'bicycle' | 'walk' | 'train' | 'flight' | 'remote' | 'bus';

const MODES: Record<Mode, { icon: LucideIcon; label: string; dash?: string; width: number }> = {
  home: { icon: House, label: 'Home', width: 2.5 },
  bicycle: { icon: Bike, label: 'By bicycle', width: 3 },
  walk: { icon: Footprints, label: 'On foot', dash: '0.1 7', width: 3.5 },
  train: { icon: TrainFront, label: 'By train', dash: '9 6', width: 2.5 },
  flight: { icon: Plane, label: 'By flight', dash: '2 7', width: 2.5 },
  remote: { icon: Laptop, label: 'Working from home', width: 2.5 },
  bus: { icon: Bus, label: 'By bus', width: 2.5 },
};

type StopId = 'rekurthi' | 'vindhya' | 'trinity' | 'mnnit' | 'delhi' | 'bangalore';

// Local Karimnagar positions are approximate; they only need to read right at village scale.
const ll = (id: StopId) => ({ lat: places.stops[id].lat, lon: places.stops[id].lon });

const STOPS: Record<StopId, { label: string; lat: number; lon: number; arrive: number; short?: string; local?: boolean; left?: boolean }> = {
  rekurthi: { label: 'Rekurthi', ...ll('rekurthi'), arrive: 0, left: true },
  vindhya: { label: 'Vindhya Valley High School', short: 'Vindhya Valley HS', ...ll('vindhya'), arrive: 1, local: true },
  trinity: { label: 'Trinity Junior College', short: 'Trinity', ...ll('trinity'), arrive: 2, local: true, left: true },
  mnnit: { label: 'Allahabad', ...ll('mnnit'), arrive: 3 },
  delhi: { label: 'Noida, Delhi NCR', ...ll('delhi'), arrive: 4 },
  bangalore: { label: 'Bangalore', ...ll('bangalore'), arrive: 6 },
};

const P = Object.fromEntries(
  Object.entries(STOPS).map(([id, s]) => [id, project(s.lat, s.lon)])
) as Record<StopId, Pt>;

type Leg = { from: StopId; to: StopId; mode: Mode; range: [number, number]; bend: number };

// range is in chapter units: a leg draws while the reader moves between those chapters.
const LEGS: Leg[] = [
  { from: 'rekurthi', to: 'vindhya', mode: 'bicycle', range: [0, 1], bend: 0.28 },
  { from: 'rekurthi', to: 'trinity', mode: 'walk', range: [1, 2], bend: -0.3 },
  { from: 'rekurthi', to: 'mnnit', mode: 'train', range: [2, 3], bend: 0.1 },
  { from: 'mnnit', to: 'rekurthi', mode: 'train', range: [3, 3.45], bend: 0.1 },
  { from: 'rekurthi', to: 'delhi', mode: 'flight', range: [3.45, 4], bend: -0.2 },
  { from: 'delhi', to: 'rekurthi', mode: 'remote', range: [4, 5], bend: 0.16 },
  { from: 'rekurthi', to: 'bangalore', mode: 'bus', range: [5, 6], bend: 0.18 },
];

const INDIA_BOX = { minX: 0, minY: 10, maxX: 815, maxY: 925 };

type Box = { minX: number; minY: number; maxX: number; maxY: number };
const boxOf = (ids: StopId[]): Box => ({
  minX: Math.min(...ids.map((i) => P[i].x)),
  maxX: Math.max(...ids.map((i) => P[i].x)),
  minY: Math.min(...ids.map((i) => P[i].y)),
  maxY: Math.max(...ids.map((i) => P[i].y)),
});

// Extra room either side so the stop labels stay inside the frame.
const LOCAL = (() => {
  const b = boxOf(['rekurthi', 'vindhya', 'trinity']);
  return { ...b, minX: b.minX - 1.3, maxX: b.maxX + 1.3 };
})();

type Chapter = { frame: Box; minSpan: number };

const REGION = boxOf(['rekurthi', 'mnnit']);
const CHAPTERS: Chapter[] = [
  { frame: LOCAL, minSpan: 3.2 },
  { frame: LOCAL, minSpan: 3.2 },
  { frame: LOCAL, minSpan: 3.2 },
  { frame: REGION, minSpan: 40 },
  { frame: boxOf(['mnnit', 'rekurthi', 'delhi']), minSpan: 40 },
  { frame: boxOf(['delhi', 'rekurthi']), minSpan: 40 },
  { frame: boxOf(['rekurthi', 'bangalore']), minSpan: 40 },
  { frame: INDIA_BOX, minSpan: 40 },
];

const N = CHAPTERS.length;

/* ------------------------------------------------------------------ */
/* Camera + geometry helpers (pure)                                    */
/* ------------------------------------------------------------------ */

type Cam = { x: number; y: number; s: number };
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

function frameCam(ch: Chapter, w: number, h: number): Cam {
  const { minX, minY, maxX, maxY } = ch.frame;
  const bw = Math.max(maxX - minX, ch.minSpan);
  const bh = Math.max(maxY - minY, ch.minSpan);
  const fill = ch.frame === INDIA_BOX || ch.frame === LOCAL ? 0.9 : 0.62;
  return { x: (minX + maxX) / 2, y: (minY + maxY) / 2, s: Math.min((w * fill) / bw, (h * fill) / bh) };
}

function cameraAt(c: number, w: number, h: number): Cam {
  if (w === 0 || h === 0) return { x: 0, y: 0, s: 1 };
  const i = Math.min(N - 2, Math.max(0, Math.floor(c)));
  const t = smooth(clamp01(c - i));
  const a = frameCam(CHAPTERS[i], w, h);
  const b = frameCam(CHAPTERS[i + 1], w, h);
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), s: Math.exp(lerp(Math.log(a.s), Math.log(b.s), t)) };
}

const toScreen = (p: Pt, cam: Cam, w: number, h: number): Pt => ({
  x: (p.x - cam.x) * cam.s + w / 2,
  y: (p.y - cam.y) * cam.s + h / 2,
});

function control(leg: Leg): Pt {
  const a = P[leg.from];
  const b = P[leg.to];
  return { x: (a.x + b.x) / 2 - (b.y - a.y) * leg.bend, y: (a.y + b.y) / 2 + (b.x - a.x) * leg.bend };
}

function legT(leg: Leg, c: number) {
  return clamp01((c - leg.range[0]) / (leg.range[1] - leg.range[0]));
}

/** Quadratic bezier from a to b, cut at t, returned as world-space points [start, ctrl, end]. */
function partial(leg: Leg, t: number): [Pt, Pt, Pt] {
  const a = P[leg.from];
  const b = P[leg.to];
  const k = control(leg);
  const q0 = { x: lerp(a.x, k.x, t), y: lerp(a.y, k.y, t) };
  const q1 = { x: lerp(k.x, b.x, t), y: lerp(k.y, b.y, t) };
  return [a, q0, { x: lerp(q0.x, q1.x, t), y: lerp(q0.y, q1.y, t) }];
}

function headAt(c: number): { p: Pt; leg: number } {
  let head = { p: P.rekurthi, leg: -1 };
  LEGS.forEach((leg, i) => {
    const t = legT(leg, c);
    if (t > 0.002) head = { p: partial(leg, t)[2], leg: i };
  });
  return head;
}

/* ------------------------------------------------------------------ */
/* Map                                                                 */
/* ------------------------------------------------------------------ */

type MapProps = { c: MotionValue<number>; w: MotionValue<number>; h: MotionValue<number> };

function LegPath({ leg, c, w, h, ghost }: MapProps & { leg: Leg; ghost?: boolean }) {
  const d = useTransform(() => {
    const W = w.get();
    const H = h.get();
    const cam = cameraAt(c.get(), W, H);
    const t = ghost ? 1 : legT(leg, c.get());
    if (t <= 0) return 'M0 0';
    const [a, k, b] = partial(leg, t).map((p) => toScreen(p, cam, W, H));
    return `M${a.x.toFixed(1)} ${a.y.toFixed(1)}Q${k.x.toFixed(1)} ${k.y.toFixed(1)} ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
  });
  const local = STOPS[leg.from].local !== undefined || STOPS[leg.to].local !== undefined;
  // Long-distance ghosts read as stray lines at village scale, so they fade in as the map zooms out.
  const opacity = useTransform(() => {
    if (!ghost) return 1;
    if (local) return 0.22;
    const s = cameraAt(c.get(), w.get(), h.get()).s;
    return 0.22 * clamp01((40 - s) / 30);
  });
  const style = MODES[leg.mode];
  return (
    <motion.path
      d={d}
      fill="none"
      stroke="hsl(var(--primary))"
      style={{ opacity }}
      strokeWidth={ghost ? 1.5 : style.width}
      strokeDasharray={ghost ? '3 5' : style.dash}
      strokeLinecap="round"
    />
  );
}

function StopMarker({ id, c, w, h }: MapProps & { id: StopId }) {
  const stop = STOPS[id];
  const pos = useTransform(() => toScreen(P[id], cameraAt(c.get(), w.get(), h.get()), w.get(), h.get()));
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const reached = useTransform(c, [stop.arrive - 0.08, stop.arrive], [0, 1]);
  // School and college labels only make sense at village scale.
  const labelOpacity = useTransform(() => {
    const s = cameraAt(c.get(), w.get(), h.get()).s;
    return stop.local ? clamp01((s - 25) / 30) : 1;
  });
  return (
    <motion.div className="pointer-events-none absolute left-0 top-0" style={{ x, y }}>
      <span className="absolute -left-[6px] -top-[6px] block h-3 w-3 rounded-full border-2 border-primary bg-card" />
      <motion.span
        className="absolute -left-[6px] -top-[6px] block h-3 w-3 rounded-full bg-primary"
        style={{ opacity: reached }}
      />
      <motion.span
        style={{ opacity: id === 'rekurthi' ? 1 : labelOpacity }}
        className={cn(
          'absolute top-1 whitespace-nowrap rounded-full bg-background/85 px-2 py-0.5 text-[11px] font-medium text-foreground shadow-sm ring-1 ring-border/70 sm:text-xs',
          stop.left ? 'right-3' : 'left-3'
        )}
      >
        {stop.short ? (
          <>
            <span className="sm:hidden">{stop.short}</span>
            <span className="hidden sm:inline">{stop.label}</span>
          </>
        ) : (
          stop.label
        )}
      </motion.span>
    </motion.div>
  );
}

function AreaLabel({ c, w, h }: MapProps) {
  const at = project(18.416, 79.118);
  const pos = useTransform(() => toScreen(at, cameraAt(c.get(), w.get(), h.get()), w.get(), h.get()));
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const opacity = useTransform(() => clamp01((cameraAt(c.get(), w.get(), h.get()).s - 25) / 30));
  return (
    <motion.div style={{ x, y, opacity }} className="pointer-events-none absolute left-0 top-0">
      <span className="block -translate-x-1/2 font-display text-xl font-semibold uppercase tracking-[0.3em] text-foreground/20 sm:text-2xl">
        Karimnagar
      </span>
    </motion.div>
  );
}

function Traveller({ c, w, h }: MapProps) {
  const pos = useTransform(() => toScreen(headAt(c.get()).p, cameraAt(c.get(), w.get(), h.get()), w.get(), h.get()));
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const [leg, setLeg] = useState(-1);
  useMotionValueEvent(c, 'change', (v) => {
    const next = headAt(v).leg;
    setLeg((prev) => (prev === next ? prev : next));
  });
  const Icon = MODES[leg < 0 ? 'home' : LEGS[leg].mode].icon;
  return (
    <motion.div className="pointer-events-none absolute left-0 top-0" style={{ x, y }}>
      <span className="absolute -left-[18px] -top-[42px] flex h-9 w-9 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-[0_6px_18px_-6px_hsl(var(--primary)/0.7)]">
        <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
      </span>
      <span className="absolute -left-[5px] -top-[10px] h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-primary" />
    </motion.div>
  );
}

function ScaleBar({ c, w, h }: MapProps) {
  const BAR = 72;
  const label = useTransform(() => {
    const km = (BAR / cameraAt(c.get(), w.get(), h.get()).s) * KM_PER_UNIT;
    const nice = km < 10 ? Math.max(1, Math.round(km)) : km < 100 ? Math.round(km / 5) * 5 : Math.round(km / 50) * 50;
    return `about ${nice} km`;
  });
  return (
    <div className="pointer-events-none absolute bottom-4 left-4 flex flex-col gap-1 text-[11px] font-medium text-muted-foreground">
      <motion.span>{label}</motion.span>
      <span className="block h-1.5 border-x-2 border-b-2 border-muted-foreground/70" style={{ width: BAR }} />
    </div>
  );
}

export default function FlatMap({ c }: { c: MotionValue<number> }) {
  const ref = useRef<HTMLDivElement>(null);
  const w = useMotionValue(0);
  const h = useMotionValue(0);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      w.set(entry.contentRect.width);
      h.set(entry.contentRect.height);
      setReady(true);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  const world = useTransform(() => {
    const W = w.get();
    const H = h.get();
    const cam = cameraAt(c.get(), W, H);
    return `translate(${W / 2} ${H / 2}) scale(${cam.s}) translate(${-cam.x} ${-cam.y})`;
  });

  // framer-motion does not drive the SVG transform attribute, so write it directly.
  const worldRef = useRef<SVGGElement>(null);
  useMotionValueEvent(world, 'change', (v) => worldRef.current?.setAttribute('transform', v));
  useEffect(() => {
    worldRef.current?.setAttribute('transform', world.get());
  });

  const props = { c, w, h };

  return (
    <div
      ref={ref}
      role="img"
      aria-label="Map of India tracing the route from Rekurthi in Karimnagar to Allahabad, Delhi and Bangalore"
      className="relative h-full w-full overflow-hidden bg-muted"
    >
      {ready && (
        <>
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <g ref={worldRef}>
              {[10, 15, 20, 25, 30, 35].map((lat) => {
                const y = project(lat, 68).y;
                return (
                  <line key={`lat${lat}`} x1={-200} x2={1000} y1={y} y2={y} stroke="hsl(var(--foreground))" strokeOpacity={0.06} vectorEffect="non-scaling-stroke" />
                );
              })}
              {[70, 75, 80, 85, 90, 95].map((lon) => {
                const x = project(20, lon).x;
                return (
                  <line key={`lon${lon}`} y1={-200} y2={1100} x1={x} x2={x} stroke="hsl(var(--foreground))" strokeOpacity={0.06} vectorEffect="non-scaling-stroke" />
                );
              })}
              <path
                d={INDIA_PATH}
                fill="hsl(var(--card))"
                stroke="hsl(var(--foreground))"
                strokeOpacity={0.28}
                strokeWidth={1}
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </g>
            {LEGS.map((leg, i) => (
              <LegPath key={`g${i}`} leg={leg} ghost {...props} />
            ))}
            {LEGS.map((leg, i) => (
              <LegPath key={`l${i}`} leg={leg} {...props} />
            ))}
          </svg>
          {(Object.keys(STOPS) as StopId[]).map((id) => (
            <StopMarker key={id} id={id} {...props} />
          ))}
          <AreaLabel {...props} />
          <Traveller {...props} />
          <ScaleBar {...props} />
        </>
      )}
    </div>
  );
}

