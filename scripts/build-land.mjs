#!/usr/bin/env node
/**
 * Builds packages/journey-atlas/assets/land-110m.json from Natural Earth 110m land (public domain).
 * Usage: node scripts/build-land.mjs [input.geojson] [output.json]
 * With no input it downloads ne_110m_land.geojson from the Natural Earth vector repository.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

export const SOURCE =
  "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_110m_land.geojson";
const TOLERANCE_DEG = 0.25;
const DECIMALS = 1;

const round = (n) => Number(n.toFixed(DECIMALS));

function distToSegment(p, a, b) {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len2 = dx * dx + dy * dy;
  const t =
    len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2));
  return Math.hypot(p[0] - (a[0] + t * dx), p[1] - (a[1] + t * dy));
}

/** Douglas-Peucker on a closed ring; rings that would collapse below four points are kept as they are. */
export function simplifyRing(ring, tolerance) {
  const keep = new Array(ring.length).fill(false);
  keep[0] = true;
  keep[ring.length - 1] = true;
  const stack = [[0, ring.length - 1]];
  while (stack.length) {
    const [lo, hi] = stack.pop();
    let worst = -1;
    let at = -1;
    for (let i = lo + 1; i < hi; i++) {
      const d = distToSegment(ring[i], ring[lo], ring[hi]);
      if (d > worst) {
        worst = d;
        at = i;
      }
    }
    if (worst > tolerance) {
      keep[at] = true;
      stack.push([lo, at], [at, hi]);
    }
  }
  const out = ring.filter((_, i) => keep[i]);
  return out.length < 4 ? ring : out;
}

/** Outer rings of every polygon, rounded and simplified. Holes (lakes) are dropped: the map is a backdrop. */
export function buildLand(geojson, tolerance = TOLERANCE_DEG) {
  const rings = [];
  for (const f of geojson.features ?? []) {
    const g = f.geometry;
    if (!g) continue;
    const polygons =
      g.type === "Polygon" ? [g.coordinates] : g.type === "MultiPolygon" ? g.coordinates : [];
    for (const poly of polygons) {
      const outer = poly[0];
      if (!outer) continue;
      const rounded = [];
      for (const [lon, lat] of outer) {
        const p = [round(lon), round(lat)];
        const prev = rounded[rounded.length - 1];
        if (!prev || prev[0] !== p[0] || prev[1] !== p[1]) rounded.push(p);
      }
      if (rounded.length >= 4) rings.push(simplifyRing(rounded, tolerance));
    }
  }
  return { rings };
}

async function main() {
  const [input, output = "packages/journey-atlas/assets/land-110m.json"] = process.argv.slice(2);
  const text = input ? readFileSync(input, "utf8") : await (await fetch(SOURCE)).text();
  const land = buildLand(JSON.parse(text));
  const json = JSON.stringify(land);
  writeFileSync(output, json);
  console.log(`${output}: ${land.rings.length} rings, ${(json.length / 1024).toFixed(1)} KB`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
