import { EARTH_KM, mercY } from "../../core";

/** Vertical exaggeration for terrain, so hills read at an oblique angle. */
export const EXAG = 2.5;

/** Baked terrain tile. `heights` is base64 of an `n * n` row-major Int16 grid in metres, north row first. */
export type PatchData = {
  id: string;
  parent?: string;
  image: string;
  west: number;
  east: number;
  north: number;
  south: number;
  n: number;
  heights: string;
};

export type Patch = PatchData & { grid: Int16Array; level: number; lift: number; edge: number };

/** Fraction of a patch's width that fades out at each edge, by level. */
const EDGE = [0.16, 0.16, 0.14] as const;
/** How far a finer layer sits above the one beneath it (km), so it never z-fights. */
const LIFT = [0, 0.03, 0.06] as const;

function depthOf(
  id: string,
  byId: ReadonlyMap<string, PatchData>,
  depths: Map<string, number>,
  visiting: Set<string>,
): number {
  const known = depths.get(id);
  if (known !== undefined) return known;
  if (visiting.has(id)) throw new Error(`Terrain patches form a cycle at "${id}"`);
  visiting.add(id);
  const patch = byId.get(id);
  const parent = patch?.parent;
  let depth = 0;
  if (parent !== undefined) {
    if (!byId.has(parent))
      throw new Error(`Terrain patch "${id}" names missing parent "${parent}"`);
    depth = depthOf(parent, byId, depths, visiting) + 1;
  }
  visiting.delete(id);
  depths.set(id, depth);
  return depth;
}

/** Parents before children, taken from `parent` links rather than from how ids are named. */
export function orderPatches(patches: readonly PatchData[]): PatchData[] {
  const byId = new Map<string, PatchData>();
  for (const p of patches) {
    if (byId.has(p.id)) throw new Error(`Duplicate terrain patch "${p.id}"`);
    byId.set(p.id, p);
  }
  const depths = new Map<string, number>();
  const visiting = new Set<string>();
  for (const p of patches) depthOf(p.id, byId, depths, visiting);
  return [...patches].sort((a, b) => (depths.get(a.id) ?? 0) - (depths.get(b.id) ?? 0));
}

export function decodePatch(p: PatchData, level = 0): Patch {
  const bin = atob(p.heights);
  if (bin.length !== p.n * p.n * 2) {
    throw new Error(
      `Terrain patch "${p.id}": grid is ${bin.length} bytes, expected ${p.n * p.n * 2}`,
    );
  }
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const at = Math.min(level, EDGE.length - 1);
  return {
    ...p,
    grid: new Int16Array(bytes.buffer),
    level,
    lift: LIFT[at] ?? 0,
    edge: EDGE[at] ?? 0.1,
  };
}

/** Order, then decode, so each patch knows how deep in the tree it sits. */
export function decodePatches(data: readonly PatchData[]): Patch[] {
  const ordered = orderPatches(data);
  const levels = new Map<string, number>();
  return ordered.map((p) => {
    const level = p.parent === undefined ? 0 : (levels.get(p.parent) ?? 0) + 1;
    levels.set(p.id, level);
    return decodePatch(p, level);
  });
}

/** Metres above sea level from one patch, or null when outside it. */
export function sampleHeight(p: Patch, lat: number, lon: number): number | null {
  if (lon < p.west || lon > p.east || lat < p.south || lat > p.north) return null;
  const top = mercY(p.north);
  const u = ((lon - p.west) / (p.east - p.west)) * (p.n - 1);
  const v = ((top - mercY(lat)) / (top - mercY(p.south))) * (p.n - 1);
  const i = Math.min(p.n - 2, Math.floor(u));
  const j = Math.min(p.n - 2, Math.floor(v));
  const tx = u - i;
  const ty = v - j;
  const g = p.grid;
  const a = g[j * p.n + i] ?? 0;
  const b = g[j * p.n + i + 1] ?? 0;
  const c = g[(j + 1) * p.n + i] ?? 0;
  const d = g[(j + 1) * p.n + i + 1] ?? 0;
  return (a * (1 - tx) + b * tx) * (1 - ty) + (c * (1 - tx) + d * tx) * ty;
}

/** Radius (km) of the visible surface at a point: the finest patch that covers it wins. */
export function surfaceRadius(patches: readonly Patch[], lat: number, lon: number): number {
  let best: Patch | null = null;
  let bestHeight = 0;
  for (const p of patches) {
    const h = sampleHeight(p, lat, lon);
    if (h !== null && (best === null || p.level > best.level)) {
      best = p;
      bestHeight = h;
    }
  }
  if (best === null) return EARTH_KM;
  return EARTH_KM + (bestHeight * EXAG) / 1000 + best.lift;
}

/**
 * The patches a device should draw. A phone skips the third, closest level: those textures are
 * the biggest (up to 3072 px each) and graphics memory on a phone is what runs out first. Its
 * parents still cover the area, so the globe stays sharp, just a little less so at the closest range.
 */
export function usablePatches(patches: readonly Patch[], compact: boolean): Patch[] {
  return compact ? patches.filter((p) => p.level < 2) : [...patches];
}

/** Camera altitudes (km) between which each level fades from fully drawn to gone. */
const FADE = [
  [1800, 3800],
  [500, 1100],
  [200, 480],
] as const;

/**
 * How strongly a patch of `level` is drawn from `altitude` km up. Detail fades out as the camera
 * climbs: from far away its pixels are smaller than the screen's and it only reads as a rectangle
 * laid over the globe.
 */
export function detailFade(level: number, altitude: number): number {
  const [from, to] = FADE[Math.min(level, FADE.length - 1)] ?? FADE[0];
  const t = Math.max(0, Math.min(1, (altitude - from) / (to - from)));
  return 1 - t * t * (3 - 2 * t);
}
