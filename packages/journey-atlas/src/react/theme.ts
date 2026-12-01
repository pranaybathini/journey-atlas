/** `day`: the whole Earth in sunlight (the default). `night`: lit from one side, against a starry sky. */
export type Theme = "day" | "night";

export const SKY: Record<Theme, string> = { day: "#a8d2f4", night: "#03060d" };
export const SEA: Record<Theme, string> = { day: "#a8d2f4", night: "#06101a" };
export const LAND: Record<Theme, string> = { day: "#eae6d3", night: "#12212b" };
export const LAND_LINE: Record<Theme, string> = { day: "#5b6b7a", night: "#ffffff" };
/** The route colour: the bright mint reads on a dark sky, a deeper teal on a light one. */
export const ROUTE_CSS: Record<Theme, string> = { day: "#0b8f7a", night: "#5ef2d6" };
