#!/usr/bin/env node
/**
 * Generates the demo's synthetic test assets (nothing here is real data):
 *  - public/journey/terrain.json + terrain-*.webp: two nested terrain patches around Marrakesh,
 *    heights from a smooth made-up function, imagery cropped from the demo earth texture.
 *  - public/journey/photos/medina-360.webp: a made-up equirectangular 360 degree picture.
 */
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const OUT = new URL("../apps/demo/public/journey/", import.meta.url).pathname;
const EARTH = `${OUT}earth.webp`;

const patches = [
  {
    id: "region",
    image: "/journey/terrain-region.webp",
    west: -14,
    east: 2,
    south: 24,
    north: 38,
    n: 64,
  },
  {
    id: "city",
    parent: "region",
    image: "/journey/terrain-city.webp",
    west: -9.2,
    east: -6.8,
    south: 30.6,
    north: 32.6,
    n: 64,
  },
];

function heights(p) {
  const g = new Int16Array(p.n * p.n);
  for (let j = 0; j < p.n; j++) {
    for (let i = 0; i < p.n; i++) {
      const x = i / (p.n - 1);
      const y = j / (p.n - 1);
      g[j * p.n + i] = Math.round(
        900 + 700 * Math.sin(x * 9) * Math.cos(y * 7) + 400 * Math.sin((x + y) * 16),
      );
    }
  }
  return Buffer.from(g.buffer).toString("base64");
}

async function crop(p, file) {
  const W = 4096;
  const H = 2048;
  const left = Math.round(((p.west + 180) / 360) * W);
  const width = Math.round(((p.east - p.west) / 360) * W);
  const top = Math.round(((90 - p.north) / 180) * H);
  const height = Math.round(((p.north - p.south) / 180) * H);
  await sharp(EARTH)
    .extract({ left, top, width, height })
    .resize(1024, null, { kernel: "lanczos3" })
    .webp({ quality: 70 })
    .toFile(`${OUT}${file}`);
}

for (const p of patches) await crop(p, p.image.split("/").pop());
writeFileSync(
  `${OUT}terrain.json`,
  JSON.stringify({ patches: patches.map((p) => ({ ...p, heights: heights(p) })) }),
);

const pano = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a8c"/><stop offset="0.5" stop-color="#f4c27a"/><stop offset="0.5" stop-color="#8a5a2b"/><stop offset="1" stop-color="#3b2a1a"/></linearGradient></defs><rect width="2048" height="1024" fill="url(#s)"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 128 + 20}" y="${380 + (i % 3) * 40}" width="90" height="${130 - (i % 3) * 40}" fill="${["#c8372d", "#2a9d8f", "#e76f51", "#264653"][i % 4]}"/><text x="${i * 128 + 30}" y="${360}" font-size="40" fill="#fff">${i + 1}</text>`).join("")}</svg>`;
await sharp(Buffer.from(pano)).webp({ quality: 70 }).toFile(`${OUT}photos/medina-360.webp`);
console.log("terrain.json, terrain-*.webp, medina-360.webp written");
