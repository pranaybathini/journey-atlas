import {
  type MotionValue,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useTransform,
} from "framer-motion";
import { MapPin } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import land from "../../../assets/land-110m.json";
import {
  activeLeg,
  D2R,
  EARTH_KM,
  type Fit,
  type Journey,
  legT,
  lerpFit,
  mercatorY,
  pointAt,
  project,
  segmentAt,
} from "../../core";
import { cn } from "../cn";
import { resolveIcon } from "../icons";
import { modeOf } from "../modeDef";
import { LAND, LAND_LINE, ROUTE_CSS, SEA, type Theme } from "../theme";
import { useJourney } from "../useJourney";
import { chapterFits } from "./frames";
import { landPathD } from "./landPath";
import { buildFlatLegs, type FlatLeg } from "./legs";

const LAND_D = landPathD(land.rings as [number, number][][]);
const BAR_PX = 72;
/** Area names show once the map is closer in than this many Mercator radians of height. */
const AREA_MAX_SCALE = 0.2;
const TURN = 2 * Math.PI;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (t: number) => t * t * (3 - 2 * t);

function cameraAt(frames: readonly Fit[], c: number): Fit | null {
  const n = frames.length;
  const first = frames[0];
  if (!first) return null;
  if (n === 1) return first;
  const i = Math.min(n - 2, Math.max(0, Math.floor(c)));
  const a = frames[i];
  const b = frames[i + 1];
  if (!a || !b) return first;
  return lerpFit(a, b, smooth(clamp01(c - i)));
}

type Ctx = {
  c: MotionValue<number>;
  w: MotionValue<number>;
  h: MotionValue<number>;
  camera: MotionValue<Fit | null>;
  theme: Theme;
};

const _head = new Float64Array(3);

/** Pixel position of a point of a leg's polyline. */
function onScreen(lon: number, lat: number, leg: FlatLeg, fit: Fit, W: number, H: number) {
  const p = project({ lat, lon }, fit, leg.lon0);
  return { x: p.x * W, y: p.y * H };
}

function legD(leg: FlatLeg, t: number, fit: Fit, W: number, H: number): string {
  const end = segmentAt(leg.cum, t);
  let d = "";
  for (let i = 0; i < end; i++) {
    const p = onScreen(leg.pts[3 * i] ?? 0, leg.pts[3 * i + 1] ?? 0, leg, fit, W, H);
    d += `${i === 0 ? "M" : "L"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`;
  }
  pointAt(leg.pts, leg.cum, t, _head);
  const h = onScreen(_head[0] ?? 0, _head[1] ?? 0, leg, fit, W, H);
  return `${d}L${h.x.toFixed(1)} ${h.y.toFixed(1)}`;
}

function LegPath({
  index,
  leg,
  ghost,
  ctx,
}: {
  index: number;
  leg: FlatLeg;
  ghost?: boolean;
  ctx: Ctx;
}) {
  const journey = useJourney();
  const d = useTransform(() => {
    const fit = ctx.camera.get();
    if (!fit) return "M0 0";
    const t = ghost ? 1 : legT(journey, index, ctx.c.get());
    if (t <= 0.0005) return "M0 0";
    return legD(leg, t, fit, ctx.w.get(), ctx.h.get());
  });
  return (
    <motion.path
      d={d}
      fill="none"
      stroke={ROUTE_CSS[ctx.theme]}
      strokeOpacity={ghost ? 0.22 : 1}
      strokeWidth={ghost ? 1.5 : leg.width}
      strokeDasharray={ghost ? "3 5" : leg.dash}
      strokeLinecap="round"
    />
  );
}

function Pin({ id, journey, ctx }: { id: string; journey: Journey; ctx: Ctx }) {
  const stop = journey.content.stops[id];
  const pos = useTransform(() => {
    const fit = ctx.camera.get();
    if (!stop || !fit) return { x: -9999, y: -9999 };
    const p = project(stop, fit);
    return { x: p.x * ctx.w.get(), y: p.y * ctx.h.get() };
  });
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const arrive = Math.max(
    0,
    journey.chapters.findIndex((ch) => ch.stop === id),
  );
  const reached = useTransform(ctx.c, [arrive - 0.08, arrive], [0, 1]);
  if (!stop) return null;
  const Icon = resolveIcon(stop.icon, MapPin);
  const left = stop.labelSide === "left";
  return (
    <motion.div
      data-stop={id}
      role="img"
      aria-label={stop.label}
      className="pointer-events-none absolute left-0 top-0"
      style={{ x, y }}
    >
      <span className="absolute -left-[6px] -top-[6px] block h-3 w-3 rounded-full border-2 border-[#5ef2d6] bg-[#0b1218]" />
      <motion.span
        data-reached
        className="absolute -left-[6px] -top-[6px] block h-3 w-3 rounded-full bg-[#5ef2d6]"
        style={{ opacity: reached }}
      />
      <span
        className={cn(
          "absolute top-1 flex items-center gap-1 whitespace-nowrap rounded-full bg-black/60 px-2 py-0.5 text-[11px] font-medium text-white ring-1 ring-white/15 sm:text-xs",
          left ? "right-3" : "left-3",
        )}
      >
        <Icon className="h-3 w-3 text-[#5ef2d6]" strokeWidth={2.2} />
        {stop.short ? (
          <>
            <span className="sm:hidden">{stop.short}</span>
            <span className="hidden sm:inline">{stop.label}</span>
          </>
        ) : (
          stop.label
        )}
      </span>
    </motion.div>
  );
}

function AreaLabel({
  area,
  ctx,
}: {
  area: { id: string; label: string; lat: number; lon: number };
  ctx: Ctx;
}) {
  const pos = useTransform(() => {
    const fit = ctx.camera.get();
    if (!fit) return { x: -9999, y: -9999 };
    const p = project(area, fit);
    return { x: p.x * ctx.w.get(), y: p.y * ctx.h.get() };
  });
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const opacity = useTransform(() => ((ctx.camera.get()?.scale ?? 9) < AREA_MAX_SCALE ? 1 : 0));
  return (
    <motion.div
      data-area={area.id}
      style={{ x, y, opacity }}
      className="pointer-events-none absolute left-0 top-0"
    >
      <span
        className={`block -translate-x-1/2 text-xl font-semibold uppercase tracking-[0.3em] sm:text-2xl ${ctx.theme === "day" ? "text-[#0b1218]/30" : "text-white/25"}`}
      >
        {area.label}
      </span>
    </motion.div>
  );
}

function Traveller({ legs, ctx }: { legs: readonly FlatLeg[]; ctx: Ctx }) {
  const journey = useJourney();
  const [leg, setLeg] = useState(-1);
  useMotionValueEvent(ctx.c, "change", (v) => {
    const next = activeLeg(journey, v);
    setLeg((prev) => (prev === next ? prev : next));
  });
  const pos = useTransform(() => {
    const fit = ctx.camera.get();
    const i = activeLeg(journey, ctx.c.get());
    const path = legs[i];
    if (!fit || !path) return { x: -9999, y: -9999 };
    pointAt(path.pts, path.cum, legT(journey, i, ctx.c.get()), _head);
    return onScreen(_head[0] ?? 0, _head[1] ?? 0, path, fit, ctx.w.get(), ctx.h.get());
  });
  const x = useTransform(() => pos.get().x);
  const y = useTransform(() => pos.get().y);
  const mode = journey.legs[leg]?.mode;
  const Icon = resolveIcon(
    mode === undefined ? undefined : modeOf(journey.content, mode)?.icon,
    MapPin,
  );
  if (leg < 0) return null;
  return (
    <motion.div
      data-traveller
      className="pointer-events-none absolute left-0 top-0"
      style={{ x, y }}
    >
      <span className="absolute -left-[18px] -top-[42px] flex h-9 w-9 items-center justify-center rounded-full bg-[#5ef2d6] text-[#0b1218] shadow-[0_6px_18px_-6px_rgb(94_242_214/0.7)]">
        <Icon className="h-[18px] w-[18px]" strokeWidth={2} />
      </span>
      <span className="absolute -left-[5px] -top-[10px] h-0 w-0 border-x-[5px] border-t-[6px] border-x-transparent border-t-[#5ef2d6]" />
    </motion.div>
  );
}

function ScaleBar({ ctx }: { ctx: Ctx }) {
  const day = ctx.theme === "day";
  const label = useTransform(() => {
    const fit = ctx.camera.get();
    const H = ctx.h.get();
    if (!fit || H === 0) return "";
    const radiansPerPx = fit.scale / H;
    const km = BAR_PX * radiansPerPx * EARTH_KM * Math.cos(fit.center.lat * D2R);
    const nice =
      km < 10
        ? Math.max(1, Math.round(km))
        : km < 100
          ? Math.round(km / 5) * 5
          : Math.round(km / 50) * 50;
    return `about ${nice.toLocaleString("en")} km`;
  });
  return (
    <div
      className={`pointer-events-none absolute bottom-4 left-4 flex flex-col gap-1 text-[11px] font-medium ${day ? "text-[#0b1218]/75" : "text-white/60"}`}
    >
      <motion.span>{label}</motion.span>
      <span
        className={`block h-1.5 border-x-2 border-b-2 ${day ? "border-[#0b1218]/55" : "border-white/50"}`}
        style={{ width: BAR_PX }}
      />
    </div>
  );
}

/**
 * The 2D map for browsers without WebGL and for reduced motion: world land, a pin per stop, the
 * legs drawn as the story reaches them, and the traveller riding the head of the current leg.
 * Cameras are derived from the journey, so it works anywhere on Earth.
 */
export function FlatMap({ c, theme = "day" }: { c: MotionValue<number>; theme?: Theme }) {
  const journey = useJourney();
  const ref = useRef<HTMLDivElement>(null);
  const w = useMotionValue(0);
  const h = useMotionValue(0);
  const [aspect, setAspect] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const apply = (width: number, height: number) => {
      if (width <= 0 || height <= 0) return;
      w.set(width);
      h.set(height);
      setAspect(Math.round((width / height) * 100) / 100);
    };
    const rect = el.getBoundingClientRect();
    apply(rect.width, rect.height);
    if (typeof ResizeObserver !== "function") return;
    const ro = new ResizeObserver((entries) => {
      const box = entries[0]?.contentRect;
      if (box) apply(box.width, box.height);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [w, h]);

  const frames = useMemo(() => (aspect > 0 ? chapterFits(journey, aspect) : []), [journey, aspect]);
  const legs = useMemo(() => buildFlatLegs(journey), [journey]);
  const framesMV = useMotionValue<readonly Fit[]>([]);
  useLayoutEffect(() => {
    framesMV.set(frames);
  }, [frames, framesMV]);
  const camera = useTransform(() => cameraAt(framesMV.get(), c.get()));
  const ctx: Ctx = { c, w, h, camera, theme };

  const world = useTransform(() => {
    const fit = camera.get();
    const H = h.get();
    if (!fit || H === 0) return "";
    const k = H / fit.scale;
    const cx = fit.center.lon * D2R;
    const cy = -mercatorY(fit.center.lat);
    return `translate(${w.get() / 2 - cx * k} ${H / 2 - cy * k}) scale(${k})`;
  });
  // framer-motion does not drive the SVG transform attribute, so write it directly
  const worldRef = useRef<SVGGElement>(null);
  useMotionValueEvent(world, "change", (v) => worldRef.current?.setAttribute("transform", v));
  useEffect(() => {
    worldRef.current?.setAttribute("transform", world.get());
  });

  const { stops, areas } = journey.content;
  const label = `Map of ${journey.content.profile.title}: ${Object.values(stops)
    .map((s) => s.label)
    .join(", ")}`;

  return (
    <div
      ref={ref}
      // biome-ignore lint/a11y/useSemanticElements: a map region, not a form group
      role="group"
      aria-label={label}
      className="relative h-full w-full overflow-hidden"
      style={{ backgroundColor: SEA[theme] }}
    >
      {aspect > 0 && (
        <>
          {/* biome-ignore lint/a11y/noSvgWithoutTitle: decorative; the stops carry the accessible names */}
          <svg className="absolute inset-0 h-full w-full" aria-hidden>
            <g ref={worldRef}>
              <defs>
                <path
                  id="journey-land"
                  data-land
                  d={LAND_D}
                  fill={LAND[theme]}
                  stroke={LAND_LINE[theme]}
                  strokeOpacity={theme === "day" ? 0.5 : 0.28}
                  strokeWidth={1}
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              </defs>
              {[-TURN, 0, TURN].map((dx) => (
                <use key={dx} href="#journey-land" x={dx} />
              ))}
            </g>
            {legs.map((leg, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: legs are a fixed ordered list
              <LegPath key={`g${i}`} index={i} leg={leg} ghost ctx={ctx} />
            ))}
            {legs.map((leg, i) => (
              // biome-ignore lint/suspicious/noArrayIndexKey: legs are a fixed ordered list
              <LegPath key={`l${i}`} index={i} leg={leg} ctx={ctx} />
            ))}
          </svg>
          {Object.keys(stops).map((id) => (
            <Pin key={id} id={id} journey={journey} ctx={ctx} />
          ))}
          {areas?.map((a) => (
            <AreaLabel key={a.id} area={a} ctx={ctx} />
          ))}
          <Traveller legs={legs} ctx={ctx} />
          <ScaleBar ctx={ctx} />
        </>
      )}
    </div>
  );
}

export default FlatMap;
