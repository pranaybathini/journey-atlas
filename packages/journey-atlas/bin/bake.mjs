// journey-atlas bake: sharp satellite imagery and elevation around every stop, as static files.
//
// Sends ONLY bounding boxes (rectangles of latitude/longitude around your stops) to:
//   tiles.maps.eox.at   Sentinel-2 cloudless 2016 by EOX, CC BY 4.0 (the 2016 layer only: most later
//                       years are non-commercial)
//   s3.amazonaws.com    AWS Terrain Tiles (elevation)
//   assets.science.nasa.gov   NASA Blue Marble: Next Generation, only for the whole-Earth texture
// and writes the results next to your site, so the page makes no map requests at run time.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { planPatches } from "../dist/index.js";

const NASA =
  "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/world.topo.bathy.200407.3x21600x10800.jpg";
const EOX = "https://tiles.maps.eox.at/map";
const DEM = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium";

export const ATTRIBUTION =
  "NASA Earth Observatory. EOxCloudless cloudless.eox.at by EOX (modified Copernicus Sentinel data 2016), CC BY 4.0. Elevation: AWS Terrain Tiles.";

const R = 6378137;
const mx = (lon) => (R * lon * Math.PI) / 180;
const my = (lat) => R * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

async function get(url, what) {
  for (let attempt = 1; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(180_000) });
      const type = res.headers.get("content-type") ?? "";
      if (res.ok && type.startsWith("image/")) return Buffer.from(await res.arrayBuffer());
      if (attempt === 3) throw new Error(`${res.status} ${type}`);
      await new Promise((r) => setTimeout(r, attempt * 1500));
    } catch (e) {
      if (attempt === 3) throw new Error(`could not fetch ${what}: ${e.message}`);
      await new Promise((r) => setTimeout(r, attempt * 1500));
    }
  }
}

async function loadSharp() {
  try {
    return (await import("sharp")).default;
  } catch {
    throw new Error(
      "baking needs the image library sharp. Install it next to your project: npm i -D sharp",
    );
  }
}

/**
 * Bake imagery for `doc`'s stops into `out`. `publicPath` is the URL the files will be served from.
 * `earth` also writes the whole-Earth textures (skipped when they exist, unless `force`).
 */
export async function bake({
  doc,
  out,
  publicPath,
  earth = true,
  force = false,
  log = console.log,
}) {
  const sharp = await loadSharp();
  const stops = doc.stops ?? {};
  const patches = planPatches(stops);
  if (patches.length === 0) throw new Error("the content has no stops to bake");
  mkdirSync(out, { recursive: true });

  log(`${patches.length} patches around ${Object.keys(stops).length} stops.`);
  log("Sending only these bounding boxes (west, south, east, north) to EOX and AWS:");
  for (const p of patches)
    log(
      `  ${p.id.padEnd(22)} ${[p.west, p.south, p.east, p.north].map((v) => v.toFixed(2)).join(", ")}`,
    );

  log("NASA Blue Marble…");
  const nasa = await get(NASA, "the NASA Blue Marble image");

  async function colourMatch(p, image) {
    const W = 21600;
    const H = 10800;
    const crop = await sharp(nasa, { limitInputPixels: false })
      .extract({
        left: Math.max(0, Math.round(((p.west + 180) / 360) * W)),
        top: Math.max(0, Math.round(((90 - p.north) / 180) * H)),
        width: Math.max(2, Math.round(((p.east - p.west) / 360) * W)),
        height: Math.max(2, Math.round(((p.north - p.south) / 180) * H)),
      })
      .png()
      .toBuffer();
    const [want, have] = await Promise.all([sharp(crop).stats(), image.stats()]);
    const gain = [];
    const offset = [];
    for (let k = 0; k < 3; k++) {
      const w = want.channels[k];
      const h = have.channels[k];
      const a = Math.max(0.65, Math.min(1.15, w.stdev / Math.max(1, h.stdev)));
      gain.push(a);
      offset.push(w.mean - a * h.mean);
    }
    return { gain, offset };
  }

  async function imagery(p) {
    const url = `${EOX}?service=WMS&version=1.1.1&request=GetMap&layers=s2cloudless_3857&styles=&srs=EPSG:3857&bbox=${mx(p.west)},${my(p.south)},${mx(p.east)},${my(p.north)}&width=${p.width}&height=${p.height}&format=image/jpeg`;
    const image = sharp(await get(url, `imagery for ${p.id}`));
    const { gain, offset } = await colourMatch(p, image.clone());
    await image
      .linear(gain, offset)
      .webp({ quality: 84 })
      .toFile(join(out, `terrain-${p.id}.webp`));
  }

  const tiles = new Map();
  const tile = (z, x, y) => {
    const key = `${z}/${x}/${y}`;
    if (!tiles.has(key))
      tiles.set(
        key,
        get(`${DEM}/${key}.png`, `elevation tile ${key}`).then((b) =>
          sharp(b).removeAlpha().raw().toBuffer({ resolveWithObject: true }),
        ),
      );
    return tiles.get(key);
  };

  async function heights(p) {
    const n = p.n;
    const z = Math.min(
      12,
      Math.max(1, Math.round(Math.log2((360 * n) / ((p.east - p.west) * 256)))),
    );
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
        // sea floor is clamped to sea level, so the water stays on the globe
        grid[j * n + i] = Math.max(0, Math.min(32767, Math.round(metres)));
      }
    }
    return grid;
  }

  if (earth) {
    for (const [file, width, quality] of [
      ["earth.webp", 4096, 82],
      ["earth-8k.webp", 8192, 80],
    ]) {
      const target = join(out, file);
      if (existsSync(target) && !force) {
        log(`  ${file} exists, keeping it (use --force to redo)`);
        continue;
      }
      await sharp(nasa, { limitInputPixels: false })
        .resize(width, width / 2, { kernel: "lanczos3" })
        .webp({ quality })
        .toFile(target);
      log(`  ${file}`);
    }
  }

  const base = publicPath.replace(/\/$/, "");
  const result = [];
  for (const p of patches) {
    log(`${p.id} (${p.width}x${p.height})…`);
    await imagery(p);
    const grid = await heights(p);
    result.push({
      id: p.id,
      ...(p.parent ? { parent: p.parent } : {}),
      image: `${base}/terrain-${p.id}.webp`,
      west: p.west,
      east: p.east,
      north: p.north,
      south: p.south,
      n: p.n,
      heights: Buffer.from(grid.buffer).toString("base64"),
    });
  }
  writeFileSync(join(out, "terrain.json"), JSON.stringify({ patches: result }));
  log(`terrain.json written with ${result.length} patches.`);
  return { patches: result.length, base };
}
