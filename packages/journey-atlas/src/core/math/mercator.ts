import { D2R } from "./units";

/** Web Mercator y (radians-scaled) for a latitude in degrees. */
export const mercY = (lat: number): number => Math.log(Math.tan(Math.PI / 4 + (lat * D2R) / 2));

/** The latitude in degrees for a Web Mercator y. */
export const invMercY = (y: number): number => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / D2R;
