import * as THREE from "three";
import { EARTH_KM } from "../../core";
import type { Patch } from "./terrain";

export const R = EARTH_KM;
export const SUN = new THREE.Vector3(-0.35, 0.75, 0.6).normalize();
export const ROUTE = new THREE.Color("#5ef2d6");
export const HAZE = new THREE.Color("#9fb8d4");
export const HAZE_DAY = new THREE.Color("#cfe6f8");

const D2R = Math.PI / 180;

/** Unit vector pointing at a place (y is north, z is lat 0 lon 0), the same frame as the core maths. */
export function dir(lat: number, lon: number, out = new THREE.Vector3()): THREE.Vector3 {
  const p = lat * D2R;
  const l = lon * D2R;
  return out.set(Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l));
}

/** The fully opaque core of a patch in lon/lat, west south east north. */
export function innerRect(q: Patch): THREE.Vector4 {
  const dx = (q.east - q.west) * q.edge;
  const dy = (q.north - q.south) * q.edge;
  return new THREE.Vector4(q.west + dx, q.south + dy, q.east - dx, q.north - dy);
}

/** Up to eight cut-outs, one per finer patch that sits on `parent` (`undefined` for the roots). */
export function holesFor(patches: readonly Patch[], parent: string | undefined): THREE.Vector4[] {
  return patches
    .filter((q) => q.parent === parent)
    .slice(0, 8)
    .map(innerRect);
}
