/** Web-Mercator map tiles: the maths for picking and placing the ones the camera needs. */

export const TILE_PX = 256;
/** Finest zoom the free Sentinel-2 layer has real pixels for. */
export const MAX_ZOOM = 13;
/** Coarsest zoom the streamed layer draws; from further out the 8k world picture is enough. */
export const MIN_ZOOM = 5;
/** Metres per pixel of a 256 px tile at zoom 0 on the equator. */
const M_PER_PX_Z0 = 156543.03;

const D2R = Math.PI / 180;

export function lonToX(lon: number, z: number): number {
  return ((lon + 180) / 360) * 2 ** z;
}

export function latToY(lat: number, z: number): number {
  const s = Math.sin(Math.max(-85.05, Math.min(85.05, lat)) * D2R);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z;
}

export function xToLon(x: number, z: number): number {
  return (x / 2 ** z) * 360 - 180;
}

export function yToLat(y: number, z: number): number {
  const n = Math.PI - (2 * Math.PI * y) / 2 ** z;
  return Math.atan(Math.sinh(n)) / D2R;
}

/** The zoom whose tile pixels are about as big as a screen pixel looking at ground `mpp` metres per pixel. */
export function zoomFor(mpp: number, lat: number): number {
  const cos = Math.max(0.05, Math.cos(lat * D2R));
  const z = Math.ceil(Math.log2((M_PER_PX_Z0 * cos) / Math.max(mpp, 0.01)));
  return Math.max(0, Math.min(MAX_ZOOM, z));
}

/** A square block of `size` x `size` tiles, whose top-left tile is (x0, y0). x may run past the world's edge. */
export type TileWindow = { z: number; x0: number; y0: number; size: number };

export function windowKey(w: TileWindow): string {
  return `${w.z}/${w.x0}/${w.y0}/${w.size}`;
}

/** The block centred on the point. Rows are kept inside the world; columns wrap, so x0 may be negative. */
export function windowAround(lat: number, lon: number, z: number, size: number): TileWindow {
  const n = 2 ** z;
  const s = Math.min(size, n);
  const x0 = Math.floor(lonToX(lon, z) - s / 2 + 0.5);
  const y0 = Math.max(0, Math.min(n - s, Math.floor(latToY(lat, z) - s / 2 + 0.5)));
  return { z, x0, y0, size: s };
}

/** True while the point is still inside the middle part of the block, so it need not be re-centred. */
export function windowHolds(w: TileWindow, lat: number, lon: number): boolean {
  const n = 2 ** w.z;
  let x = lonToX(lon, w.z);
  // columns wrap: bring the point to the copy of the world nearest the block
  const mid = w.x0 + w.size / 2;
  while (x - mid > n / 2) x -= n;
  while (x - mid < -n / 2) x += n;
  const y = latToY(lat, w.z);
  const m = w.size * 0.3;
  const inX = x >= w.x0 + m && x <= w.x0 + w.size - m;
  const atTop = w.y0 === 0;
  const atBottom = w.y0 + w.size === n;
  const inY = (atTop || y >= w.y0 + m) && (atBottom || y <= w.y0 + w.size - m);
  return inX && inY;
}

/** Geographic box (degrees) of the block. */
export function windowBox(w: TileWindow): {
  west: number;
  east: number;
  north: number;
  south: number;
} {
  return {
    west: xToLon(w.x0, w.z),
    east: xToLon(w.x0 + w.size, w.z),
    north: yToLat(w.y0, w.z),
    south: yToLat(w.y0 + w.size, w.z),
  };
}

/** Fill `{z}`, `{x}` and `{y}` in a tile URL template; x wraps around the world. */
export function tileUrl(template: string, z: number, x: number, y: number): string {
  const n = 2 ** z;
  const wx = ((x % n) + n) % n;
  return template.replace("{z}", String(z)).replace("{x}", String(wx)).replace("{y}", String(y));
}
