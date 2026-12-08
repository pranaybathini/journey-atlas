import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { latLon } from "../../core";
import type { Theme } from "../theme";
import { useJourney } from "../useJourney";
import { TerrainPatch } from "./TerrainPatch";
import type { Patch } from "./terrain";
import { R } from "./three";
import {
  MAX_ZOOM,
  MIN_ZOOM,
  TILE_PX,
  type TileWindow,
  tileUrl,
  windowAround,
  windowBox,
  windowHolds,
  windowKey,
  zoomFor,
} from "./tiles";

/** Layers from the finest to the coarsest: how many zooms coarser than the finest, and the block size. */
const SLOTS = [
  { drop: 0, size: 7 },
  { drop: 2, size: 5 },
  { drop: 4, size: 5 },
] as const;
const MESH_N = 32;
/** The most tiles kept decoded in memory at once; older ones are fetched again if needed. */
const CACHE_MAX = 260;
/** The most tiles fetched ahead of time for the story's own chapters. */
const PREFETCH_MAX = 400;

const cache = new Map<string, Promise<HTMLImageElement>>();

/** The tile server throttles a flood of requests, so only a few run at once; the rest wait their turn. */
const MAX_PARALLEL = 6;
const RETRIES = 3;
let running = 0;
const waiting: { run: () => void; urgent: boolean }[] = [];

function pump() {
  while (running < MAX_PARALLEL && waiting.length > 0) {
    const i = waiting.findIndex((w) => w.urgent);
    const next = waiting.splice(i < 0 ? 0 : i, 1)[0];
    if (!next) break;
    running++;
    next.run();
  }
}

function loadOnce(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`tile failed: ${url}`));
    img.src = url;
  });
}

function tileImage(url: string, urgent = true): Promise<HTMLImageElement> {
  const hit = cache.get(url);
  if (hit) return hit;
  const p = new Promise<HTMLImageElement>((resolve, reject) => {
    waiting.push({
      urgent,
      run: () => {
        (async () => {
          for (let attempt = 0; ; attempt++) {
            try {
              resolve(await loadOnce(url));
              return;
            } catch (e) {
              if (attempt >= RETRIES) {
                cache.delete(url);
                reject(e);
                return;
              }
              await new Promise((r) => setTimeout(r, 400 * 2 ** attempt));
            }
          }
        })().finally(() => {
          running--;
          pump();
        });
      },
    });
    pump();
  });
  cache.set(url, p);
  if (cache.size > CACHE_MAX) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) cache.delete(oldest);
  }
  return p;
}

/** Fetch one block of tiles and stitch them into a single canvas; null when any tile is missing. */
async function stitch(template: string, w: TileWindow): Promise<HTMLCanvasElement | null> {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = w.size * TILE_PX;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  const jobs: Promise<void>[] = [];
  for (let j = 0; j < w.size; j++) {
    for (let i = 0; i < w.size; i++) {
      jobs.push(
        tileImage(tileUrl(template, w.z, w.x0 + i, w.y0 + j)).then((img) => {
          ctx.drawImage(img, i * TILE_PX, j * TILE_PX, TILE_PX, TILE_PX);
        }),
      );
    }
  }
  try {
    await Promise.all(jobs);
  } catch {
    return null;
  }
  return canvas;
}

function patchFor(w: TileWindow, slot: number): Patch {
  const b = windowBox(w);
  return {
    id: `stream-${slot}`,
    image: "",
    ...b,
    n: MESH_N,
    heights: "",
    grid: new Int16Array(MESH_N * MESH_N),
    // draw order: the coarse block first, the fine one on top
    level: 3 + (SLOTS.length - 1 - slot),
    lift: 0.004 * (SLOTS.length - slot),
    edge: 0.1,
  };
}

type Live = { key: string; patch: Patch; map: THREE.Texture };

const _o = new THREE.Vector3();
const _d = new THREE.Vector3();
const _hit = new Float64Array(3);

/** Where the camera's view axis meets the globe, and how far away (km); null when it looks at the sky. */
function focus(camera: THREE.Camera): { lat: number; lon: number; dist: number } | null {
  camera.getWorldDirection(_d);
  _o.copy(camera.position);
  const b = _o.dot(_d);
  const c = _o.lengthSq() - R * R;
  const disc = b * b - c;
  if (disc < 0) return null;
  const t = -b - Math.sqrt(disc);
  if (t <= 0) return null;
  _hit[0] = _o.x + _d.x * t;
  _hit[1] = _o.y + _d.y * t;
  _hit[2] = _o.z + _d.z * t;
  return { ...latLon(_hit), dist: t };
}

/**
 * Sharp satellite imagery for the whole planet, streamed as map tiles. Three blocks of tiles
 * (fine, medium, coarse) follow the point the camera is looking at, so the ground under the view
 * is always at about one tile pixel per screen pixel, and the horizon is filled by the coarser
 * blocks. The tiles around each chapter's own spot are fetched when the page opens, so the story
 * lands on pictures that are already there.
 */
export function StreamLayer({ template, theme }: { template: string; theme: Theme }) {
  const journey = useJourney();
  const invalidate = useThree((s) => s.invalidate);
  const [live, setLive] = useState<(Live | null)[]>(() => SLOTS.map(() => null));
  const wanted = useRef<(TileWindow | null)[]>(SLOTS.map(() => null));
  const token = useRef(SLOTS.map(() => 0));
  const textures = useRef<THREE.Texture[]>([]);
  const lastCheck = useRef(0);

  // Tiles around every chapter, fetched at page load. Failures are ignored: they are just not warm.
  useEffect(() => {
    let live = true;
    let budget = PREFETCH_MAX;
    const height = Math.max(600, window.innerHeight);
    const fov = (38 * Math.PI) / 180;
    (async () => {
      for (const v of journey.views) {
        if (!live) return;
        const mpp = (2 * v.range * Math.tan(fov / 2) * 1000) / height;
        const z0 = zoomFor(mpp, v.lat);
        for (const [slot, s] of SLOTS.entries()) {
          const z = z0 - s.drop;
          if (z < MIN_ZOOM || z > MAX_ZOOM) continue;
          const w = windowAround(v.lat, v.lon, z, s.size);
          for (let j = 0; j < w.size && budget > 0; j++) {
            for (let i = 0; i < w.size && budget > 0; i++) {
              budget--;
              tileImage(tileUrl(template, w.z, w.x0 + i, w.y0 + j), false).catch(() => {});
            }
          }
          if (slot === 0) await new Promise((r) => setTimeout(r, 0));
        }
      }
    })();
    return () => {
      live = false;
    };
  }, [journey, template]);

  useEffect(
    () => () => {
      for (const t of textures.current) t.dispose();
      textures.current = [];
    },
    [],
  );

  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());

  const load = (slot: number, w: TileWindow) => {
    const mine = (token.current[slot] ?? 0) + 1;
    token.current[slot] = mine;
    wanted.current[slot] = w;
    stitch(template, w).then((canvas) => {
      if (!canvas || token.current[slot] !== mine) return;
      const map = new THREE.CanvasTexture(canvas);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = anisotropy;
      map.generateMipmaps = true;
      map.minFilter = THREE.LinearMipmapLinearFilter;
      textures.current.push(map);
      setLive((prev) => {
        const old = prev[slot];
        if (old) {
          // let the frame that still holds the old picture finish before it is freed
          setTimeout(() => {
            old.map.dispose();
            textures.current = textures.current.filter((t) => t !== old.map);
          }, 800);
        }
        const next = prev.slice();
        next[slot] = { key: windowKey(w), patch: patchFor(w, slot), map };
        return next;
      });
      invalidate();
    });
  };

  useFrame(({ camera, size }) => {
    const now = performance.now();
    if (now - lastCheck.current < 120) return;
    lastCheck.current = now;
    const f = focus(camera);
    if (!f) return;
    const cam = camera as THREE.PerspectiveCamera;
    const mpp = (2 * f.dist * Math.tan((cam.fov * Math.PI) / 360) * 1000) / size.height;
    const z0 = zoomFor(mpp, f.lat);
    for (const [slot, s] of SLOTS.entries()) {
      const z = z0 - s.drop;
      const have = wanted.current[slot];
      if (z < MIN_ZOOM || z > MAX_ZOOM) {
        if (have) {
          // out of range for this layer: drop it and let the coarser picture show
          token.current[slot] = (token.current[slot] ?? 0) + 1;
          wanted.current[slot] = null;
          setLive((prev) => {
            const next = prev.slice();
            next[slot] = null;
            return next;
          });
        }
        continue;
      }
      if (have && have.z === z && windowHolds(have, f.lat, f.lon)) continue;
      load(slot, windowAround(f.lat, f.lon, z, s.size));
    }
  });

  const noHoles = useMemo<THREE.Vector4[]>(() => [], []);
  return (
    <>
      {live.map((l, slot) =>
        l ? (
          <TerrainPatch
            key={`drop${SLOTS[slot]?.drop}`}
            patch={l.patch}
            map={l.map}
            holes={noHoles}
            theme={theme}
            streamBias={4 + 2 * (SLOTS.length - slot)}
          />
        ) : null,
      )}
    </>
  );
}
