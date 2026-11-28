import { D2R, mercatorY } from "../../core";

const round = (n: number): number => +n.toFixed(4);

/**
 * SVG path data for land rings of `[lon, lat]` degrees, in the map's own units: x is longitude in
 * radians and y is minus the Mercator y, so north is up. One closed subpath per ring.
 */
export function landPathD(rings: readonly (readonly (readonly [number, number])[])[]): string {
  let d = "";
  for (const ring of rings) {
    ring.forEach(([lon, lat], i) => {
      d += `${i === 0 ? "M" : "L"}${round(lon * D2R)} ${round(-mercatorY(lat))}`;
    });
    d += "Z";
  }
  return d;
}
