import { useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "framer-motion";
import { type RefObject, useCallback, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { type View, activeLeg, formatKm, latLon, legT, pointAt, viewAt } from "../../core";
import { useJourney } from "../useJourney";
import { type Look, applyLook, dragToLook, returnLook } from "./freeLook";
import { type LabelBox, layoutLabels } from "./labelLayout";
import type { LegPath } from "./legs";
import { type Patch, surfaceRadius } from "./terrain";
import { R, dir } from "./three";
import { phoneJourney } from "./views";

const HEADER = 64;
/** Beyond this camera range (km) no label is shown: the world is too small to read them. */
const LABELS_MAX_RANGE = 9000;
/** Area names appear only once the camera is this close (km). */
const AREA_MAX_RANGE = 70;

/** Initial compass bearing (radians, clockwise from north) of the great circle from a to b. */
function bearing(a: View, b: View): number {
  const f1 = (a.lat * Math.PI) / 180;
  const f2 = (b.lat * Math.PI) / 180;
  const dl = ((b.lon - a.lon) * Math.PI) / 180;
  return Math.atan2(
    Math.sin(dl) * Math.cos(f2),
    Math.cos(f1) * Math.sin(f2) - Math.sin(f1) * Math.cos(f2) * Math.cos(dl),
  );
}

/** Closer than this (km) between two chapter views, the story stays on one spot: keep the last heading. */
const SAME_SPOT_KM = 5;

const _view: View = { lat: 0, lon: 0, range: 0, tilt: 0 };
const _head = new Float64Array(3);
const _headV = new THREE.Vector3();
const _up = new THREE.Vector3();
const _north = new THREE.Vector3();
const _east = new THREE.Vector3();
const _target = new THREE.Vector3();
const _cam = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _p = new THREE.Vector3();

export type LabelMap = RefObject<Map<string, HTMLElement>>;

/** Drives the camera from the chapter position `c` and places the DOM labels over the canvas each frame. */
/** Pill sizes by element, so layout does not measure the DOM every frame. */
const measured = new WeakMap<HTMLElement, { at: number; w: number; h: number }>();
const GAP_PX = 18;

export function Rig({
  c,
  labels,
  patches,
  paths,
  freeLook = false,
}: {
  c: MotionValue<number>;
  labels: LabelMap;
  patches: readonly Patch[];
  paths: readonly LegPath[];
  /** Let a mouse drag turn the globe; it eases back when the story moves on. */
  freeLook?: boolean;
}) {
  const journey = useJourney();
  const phone = useMemo(() => phoneJourney(journey), [journey]);
  const card = useRef<HTMLElement | null>(null);
  const invalidate = useThree((s) => s.invalidate);
  const look = useRef<Look>({ lon: 0, lat: 0 });
  const lastC = useRef(0);
  /** Set while the look is easing back to the story's framing (the story moved, or a double click). */
  const returning = useRef<{ from: Look; t0: number } | null>(null);
  const startReturn = useCallback(() => {
    const { lon, lat } = look.current;
    if (lon !== 0 || lat !== 0) returning.current = { from: { lon, lat }, t0: performance.now() };
  }, []);
  const view_ = useRef({ range: 1000, lat: 0, height: 800 });
  /**
   * The compass heading the camera faces at each chapter: toward the next chapter's view, so the
   * journey runs away from the camera instead of always sideways on a north-up map. The last
   * chapter keeps the heading it arrived with.
   */
  const headings = useMemo(() => {
    const vs = journey.views;
    const out: number[] = [];
    let last = 0;
    for (let i = 0; i < vs.length; i++) {
      const a = vs[i];
      const b = vs[i + 1];
      if (a && b) {
        const dLat = (b.lat - a.lat) * 111;
        const dLon = (b.lon - a.lon) * 111 * Math.cos((a.lat * Math.PI) / 180);
        if (Math.hypot(dLat, dLon) > SAME_SPOT_KM) last = bearing(a, b);
      }
      out.push(last);
    }
    return out;
  }, [journey]);

  // A mouse drag turns the globe. Touch is left alone: a finger drag is how the page scrolls.
  useEffect(() => {
    if (!freeLook) return;
    let last: { x: number; y: number } | null = null;
    const blocked = (t: EventTarget | null) =>
      t instanceof Element &&
      t.closest("[data-narrator-card], a, button, [role='dialog']") !== null;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== "mouse" || e.button !== 0 || blocked(e.target)) return;
      last = { x: e.clientX, y: e.clientY };
      returning.current = null;
      document.documentElement.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!last) return;
      const d = dragToLook(
        e.clientX - last.x,
        e.clientY - last.y,
        view_.current.range,
        view_.current.height,
        view_.current.lat,
      );
      look.current.lon += d.lon;
      look.current.lat += d.lat;
      last = { x: e.clientX, y: e.clientY };
      invalidate();
    };
    const up = () => {
      last = null;
      document.documentElement.style.cursor = "";
    };
    const reset = (e: MouseEvent) => {
      if (blocked(e.target)) return;
      startReturn();
      invalidate();
    };
    window.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    window.addEventListener("pointercancel", up);
    window.addEventListener("dblclick", reset);
    return () => {
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      window.removeEventListener("dblclick", reset);
      document.documentElement.style.cursor = "";
    };
  }, [freeLook, invalidate, startReturn]);

  const anchors = useMemo(() => {
    const m = new Map<string, THREE.Vector3>();
    const at = (lat: number, lon: number) =>
      dir(lat, lon).multiplyScalar(surfaceRadius(patches, lat, lon));
    for (const [id, s] of Object.entries(journey.content.stops))
      m.set(`stop:${id}`, at(s.lat, s.lon));
    for (const a of journey.content.areas ?? []) m.set(`area:${a.id}`, at(a.lat, a.lon));
    return m;
  }, [journey, patches]);

  useEffect(() => c.on("change", invalidate), [c, invalidate]);
  useEffect(() => {
    const el = document.querySelector<HTMLElement>("[data-narrator-card]");
    if (!el) return;
    card.current = el;
    const ro = new ResizeObserver(() => invalidate());
    ro.observe(el);
    return () => ro.disconnect();
  }, [invalidate]);

  useFrame(({ camera, size, clock }) => {
    const cam = camera as THREE.PerspectiveCamera;
    const v0 = c.get();
    const small = size.width < 1024;
    const view = viewAt(small ? phone : journey, v0, _view);

    // Mid-trip the camera drifts toward the traveller, the way map stories follow the thing that
    // moves, because a railway or a highway bends away from the straight line the camera flies.
    // The pull is zero at both ends of the trip, so every chapter still lands on its own framing.
    const li = activeLeg(journey, v0);
    const path = li >= 0 ? paths[li] : undefined;
    const leg = li >= 0 ? journey.legs[li] : undefined;
    let head: THREE.Vector3 | null = null;
    if (path && leg) {
      pointAt(path.pts, path.cum, legT(journey, li, v0), _head);
      head = _headV.set(_head[0] ?? 0, _head[1] ?? 0, _head[2] ?? 0);
      const [r0, r1] = leg.range;
      const t = (v0 - r0) / (r1 - r0);
      // a trip that ends mid-chapter happens while the camera is still close to the last stop,
      // so following it would drag a low camera over empty country
      if (t > 0 && t < 1 && Number.isInteger(r1)) {
        const pull = Math.sin(Math.PI * t) ** 2 * (small ? 0.75 : 0.65);
        const hl = latLon(_head);
        view.lat += (hl.lat - view.lat) * pull;
        view.lon += (hl.lon - view.lon) * pull;
      }
    }
    if (v0 < 1) {
      // the opening Earth turns slowly while the avatar talks; the sway eases out as the dive starts,
      // and is off when the camera starts close: a degree of longitude is a hundred km, enough to slide the first stop out of frame
      const sway = THREE.MathUtils.smoothstep(view.range, 800, 3000);
      view.lon +=
        (1 - THREE.MathUtils.smoothstep(v0, 0, 0.6)) *
        28 *
        sway *
        Math.sin(clock.elapsedTime * 0.09);
      invalidate();
    }

    // The reader's own turn of the globe. It eases back by itself as soon as the story moves
    // (Next, Previous, a dot, scrolling) or on a double click, so every chapter still lands framed.
    if (freeLook) {
      if (Math.abs(v0 - lastC.current) > 1e-4) {
        lastC.current = v0;
        startReturn();
      }
      const l = look.current;
      const back = returning.current;
      if (back) {
        const r = returnLook(back.from, performance.now() - back.t0);
        l.lon = r.lon;
        l.lat = r.lat;
        if (r.done) returning.current = null;
        else invalidate();
      }
      if (l.lon !== 0 || l.lat !== 0) {
        const turned = applyLook(view, l);
        view.lat = turned.lat;
        view.lon = turned.lon;
      }
      view_.current = { range: view.range, lat: view.lat, height: size.height };
    }

    // portrait phones see much less ground side to side: pull back on the close-ups
    if (size.width < 768)
      view.range *= 1 + 0.7 * (1 - THREE.MathUtils.smoothstep(view.range, 60, 400));
    const lat = (view.lat * Math.PI) / 180;
    const lon = (view.lon * Math.PI) / 180;
    dir(view.lat, view.lon, _up);
    _north.set(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon));
    // face the way the journey goes (blended along the flight by the shortest turn), but keep a
    // north-up map from far out, where the whole world or route is in view
    const i0 = Math.min(Math.floor(v0), headings.length - 1);
    const h0 = headings[Math.max(0, i0)] ?? 0;
    const h1 = headings[Math.min(Math.max(0, i0 + 1), headings.length - 1)] ?? h0;
    const turn = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0));
    const heading =
      (h0 + turn * THREE.MathUtils.smoothstep(v0 - i0, 0, 1)) *
      (1 - THREE.MathUtils.smoothstep(view.range, 2500, 6000));
    if (heading !== 0) {
      // east = north x up; the facing direction is north turned clockwise by `heading`
      _east.crossVectors(_north, _up);
      _north.multiplyScalar(Math.cos(heading)).addScaledVector(_east, Math.sin(heading));
    }
    _target.copy(_up).multiplyScalar(surfaceRadius(patches, view.lat, view.lon));
    const tilt = (view.tilt * Math.PI) / 180;
    _cam
      .copy(_up)
      .multiplyScalar(Math.cos(tilt))
      .addScaledVector(_north, -Math.sin(tilt))
      .multiplyScalar(view.range)
      .add(_target);
    cam.position.copy(_cam);
    _dir.copy(_target).sub(_cam).normalize();
    cam.up.copy(_north).addScaledVector(_dir, -_north.dot(_dir)).normalize();
    cam.lookAt(_target);

    const alt = Math.max(0.05, _cam.length() - R);
    cam.near = Math.max(0.02, Math.min(alt, view.range) * 0.02);
    cam.far = _cam.length() + R;
    // keep the subject clear of the story card: right of it on desktop, above it on phones,
    // centred in the strip left above the card, which grows with photos and tool tags
    let dy = 0;
    if (small) {
      card.current ??= document.querySelector<HTMLElement>("[data-narrator-card]");
      const top = card.current?.getBoundingClientRect().top ?? size.height * 0.52;
      dy = size.height / 2 - (HEADER + Math.max(HEADER + 120, top - 12)) / 2;
    }
    cam.setViewOffset(
      size.width,
      size.height,
      small ? 0 : -size.width * 0.16,
      dy,
      size.width,
      size.height,
    );
    cam.updateProjectionMatrix();

    const map = labels.current;
    if (!map) return;
    const range = view.range;
    const place = (
      key: string,
      world: THREE.Vector3 | undefined,
      show: boolean,
    ): { x: number; y: number } | null => {
      const el = map.get(key);
      if (!el) return null;
      if (!world || !show || range > LABELS_MAX_RANGE) {
        el.style.visibility = "hidden";
        return null;
      }
      // hidden behind the horizon
      if (_p.copy(cam.position).sub(world).dot(world) < 0) {
        el.style.visibility = "hidden";
        return null;
      }
      _p.copy(world).project(cam);
      if (_p.z > 1 || Math.abs(_p.x) > 1.1 || Math.abs(_p.y) > 1.1) {
        el.style.visibility = "hidden";
        return null;
      }
      const x = (_p.x * 0.5 + 0.5) * size.width;
      const y = (-_p.y * 0.5 + 0.5) * size.height;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
      el.style.visibility = "visible";
      return { x, y };
    };

    const boxes: LabelBox[] = [];
    for (const [key, world] of anchors) {
      const at = place(key, world, key.startsWith("stop:") || range < AREA_MAX_RANGE);
      if (!at || !key.startsWith("stop:")) continue;
      const pill = map.get(key)?.querySelector<HTMLElement>("[data-label]");
      if (!pill) continue;
      // pill sizes only change with the window, so measure each once per width
      let m = measured.get(pill);
      if (!m || m.at !== size.width) {
        m = { at: size.width, w: pill.offsetWidth, h: pill.offsetHeight };
        measured.set(pill, m);
      }
      boxes.push({
        id: key,
        x: at.x,
        y: at.y,
        w: m.w,
        h: m.h,
        side: pill.dataset.side === "left" ? "left" : "right",
      });
    }
    // names never cover each other or another pin: flip to the other side, or hide as a last resort
    const layout = layoutLabels(boxes);
    for (const b of boxes) {
      const pill = map.get(b.id)?.querySelector<HTMLElement>("[data-label]");
      const l = layout.get(b.id);
      if (!pill || !l) continue;
      pill.style.left = l.side === "left" ? "auto" : `${GAP_PX}px`;
      pill.style.right = l.side === "left" ? `${GAP_PX}px` : "auto";
      pill.style.visibility = l.hidden ? "hidden" : "visible";
    }
    place("traveller", head ?? undefined, head !== null);
    const odo = map.get("odometer");
    if (odo && leg) {
      const text = formatKm(leg.km * legT(journey, li, v0));
      if (odo.textContent !== text) odo.textContent = text;
    }
  });

  return null;
}
