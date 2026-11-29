#!/usr/bin/env node
/**
 * Bakes real imagery and elevation for the demo into static files, so the site calls no map service
 * at run time:
 *  - earth-8k.webp / earth.webp   NASA Blue Marble: Next Generation (July)
 *  - terrain-*.webp               Sentinel-2 cloudless 2016 by EOX, CC BY 4.0 (the 2016 layer only:
 *                                 most later years are non-commercial)
 *  - terrain.json heights         AWS Terrain Tiles (terrarium encoding)
 * Only the bounding boxes below are sent to those services.
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const OUT = new URL("../apps/demo/public/journey/", import.meta.url).pathname;
const NASA =
  "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg";
const EOX = "https://tiles.maps.eox.at/map";
const DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

const box = (id, west, south, east, north, parent) => ({ id, west, south, east, north, parent });
/** A close-up around a stop: a quarter of a regional box. */
const city = (id, lat, lon, parent) => box(id, lon - 1.3, lat - 1.1, lon + 1.3, lat + 1.1, parent);

// at most four top-level boxes, and none may overlap another at the same level
const patches = [
  box("atlantic", -16, 27, -1, 42.5),
  box("kenya", 31, -7, 43, 4),
  box("konkan", 67, 14, 79, 24),
  box("aotearoa", 169, -42, 179.5, -32),
  city("lisbon", 38.72, -9.14, "atlantic"),
  city("marrakesh", 31.63, -7.99, "atlantic"),
  city("nairobi", -1.29, 36.82, "kenya"),
  city("mumbai", 19.08, 72.88, "konkan"),
  city("auckland", -36.85, 174.76, "aotearoa"),
];

const R = 6378137;
const mx = (lon) => (R * lon * Math.PI) / 180;
const my = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

async function get(url) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
    const type = res.headers.get("content-type") ?? "";
    if (res.ok && type.startsWith("image/")) return Buffer.from(await res.arrayBuffer());
    if (attempt === 3) throw new Error(`${res.status} ${type} for ${url}`);
  }
}

console.log("NASA Blue Marble…");
const nasa = await get(NASA);

/**
 * The per-channel gain and offset that give a patch the same average colour and contrast as the
 * globe texture beneath it, so patches do not stand out as brighter rectangles.
 */
async function colourMatch(p, patch) {
  const W = 21600;
  const H = 10800;
  const crop = await sharp(nasa, { limitInputPixels: false })
    .extract({
      left: Math.round(((p.west + 180) / 360) * W),
      top: Math.round(((90 - p.north) / 180) * H),
      width: Math.round(((p.east - p.west) / 360) * W),
      height: Math.round(((p.north - p.south) / 180) * H),
    })
    .png()
    .toBuffer();
  const [want, have] = await Promise.all([sharp(crop).stats(), patch.stats()]);
  const gain = [];
  const offset = [];
  for (let k = 0; k < 3; k++) {
    const w = want.channels[k];
    const h = have.channels[k];
    // contrast is only eased, never boosted much: the sharp picture's detail is the point
    const a = Math.max(0.65, Math.min(1.15, w.stdev / Math.max(1, h.stdev)));
    gain.push(a);
    offset.push(w.mean - a * h.mean);
  }
  return { gain, offset };
}

async function imagery(p) {
  const w = mx(p.east) - mx(p.west);
  const h = my(p.north) - my(p.south);
  const long = 2048;
  const width = w >= h ? long : Math.round((long * w) / h);
  const height = w >= h ? Math.round((long * h) / w) : long;
  const url = `${EOX}?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless_3857&styles=&srs=EPSG:3857&bbox=${mx(p.west)},${my(p.south)},${mx(p.east)},${my(p.north)}&width=${width}&height=${height}&format=image/jpeg`;
  const sharpImage = sharp(await get(url));
  const { gain, offset } = await colourMatch(p, sharpImage.clone());
  await sharpImage.linear(gain, offset).webp({ quality: 82 }).toFile(`${OUT}terrain-${p.id}.webp`);
}

const tiles = new Map();
async function tile(z, x, y) {
  const key = `${z}/${x}/${y}`;
  if (!tiles.has(key))
    tiles.set(
      key,
      get(`${DEM}/${key}.png`).then((b) =>
        sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
      ),
    );
  return tiles.get(key);
}

/** An n x n grid of metres, north row first, rows evenly spaced in Mercator like the renderer's. */
async function heights(p, n) {
  // the zoom at which one tile pixel is about one grid step
  const z = Math.min(12, Math.max(1, Math.round(Math.log2((360 * n) / ((p.east - p.west) * 256)))));
  const world = 2 ** z * 256;
  const px = (lon) => ((lon + 180) / 360) * world;
  const py = (m) => (0.5 - m / (2 * Math.PI * R)) * world;
  const grid = new Int16Array(n * n);
  for (let j = 0; j < n; j++) {
    const y = Math.floor(py(my(p.north) + ((my(p.south) - my(p.north)) * j) / (n - 1)));
    for (let i = 0; i < n; i++) {
      const x = Math.floor(px(p.west + ((p.east - p.west) * i) / (n - 1)));
      const { data, info } = await tile(z, Math.floor(x / 256), Math.floor(y / 256));
      const o = ((y % 256) * 256 + (x % 256)) * info.channels;
      const metres = data[o] * 256 + data[o + 1] + data[o + 2] / 256 - 32768;
      // the sea floor is clamped to sea level, so the water stays on the globe
      grid[j * n + i] = Math.max(0, Math.min(32767, Math.round(metres)));
    }
  }
  return grid;
}

for (const [file, width, quality] of [
  ["earth-8k.webp", 8192, 80],
  ["earth.webp", 4096, 82],
]) {
  await sharp(nasa, { limitInputPixels: false })
    .resize(width, width / 2, { kernel: "lanczos3" })
    .webp({ quality })
    .toFile(OUT + file);
  console.log(" ", file);
}

const out = [];
for (const p of patches) {
  await imagery(p);
  const grid = await heights(p, p.parent ? 160 : 128);
  let max = 0;
  for (const v of grid) max = Math.max(max, v);
  console.log(`${p.id}: highest ${max} m`);
  out.push({
    id: p.id,
    ...(p.parent ? { parent: p.parent } : {}),
    image: `/journey/terrain-${p.id}.webp`,
    west: p.west,
    east: p.east,
    north: p.north,
    south: p.south,
    n: p.parent ? 160 : 128,
    heights: Buffer.from(grid.buffer).toString("base64"),
  });
}
writeFileSync(`${OUT}terrain.json`, JSON.stringify({ patches: out }));
console.log(`terrain.json written with ${out.length} patches`);
