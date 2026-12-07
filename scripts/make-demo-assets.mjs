#!/usr/bin/env node
/** Generates the demo's made-up 360 degree picture. Real imagery comes from bake-imagery.mjs. */
import sharp from "sharp";

const OUT = new URL("../apps/demo/public/journey/", import.meta.url).pathname;

const pano = `<svg xmlns="http://www.w3.org/2000/svg" width="2048" height="1024"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2b4a8c"/><stop offset="0.5" stop-color="#f4c27a"/><stop offset="0.5" stop-color="#8a5a2b"/><stop offset="1" stop-color="#3b2a1a"/></linearGradient></defs><rect width="2048" height="1024" fill="url(#s)"/>${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 128 + 20}" y="${380 + (i % 3) * 40}" width="90" height="${130 - (i % 3) * 40}" fill="${["#c8372d", "#2a9d8f", "#e76f51", "#264653"][i % 4]}"/><text x="${i * 128 + 30}" y="${360}" font-size="40" fill="#fff">${i + 1}</text>`).join("")}</svg>`;
await sharp(Buffer.from(pano)).webp({ quality: 70 }).toFile(`${OUT}photos/medina-360.webp`);
console.log("medina-360.webp written");
