#!/usr/bin/env node
// journey-atlas route <track.gpx|track.geojson> [--max 200] [--into journey.json --leg from:to]
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { parseArgs } from "node:util";
import {
  RouteImportError,
  parseContent,
  parseGeoJson,
  parseGpx,
  routeToVia,
} from "../dist/index.js";

const USAGE = `Usage:
  journey-atlas route <track.gpx|track.geojson> [--max 200]
      Print a "via" list for a leg, thinned from a real route.
  journey-atlas route <track> --into journey.json --leg from:to [--max 200]
      Write that list into the leg that goes from stop "from" to stop "to".
`;

const fail = (message) => {
  console.error(`journey-atlas: ${message}`);
  process.exit(1);
};

const km = (a, b) => {
  const r = Math.PI / 180;
  const h =
    Math.sin(((b[0] - a[0]) * r) / 2) ** 2 +
    Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(((b[1] - a[1]) * r) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
};

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: { max: { type: "string" }, into: { type: "string" }, leg: { type: "string" } },
    });
  } catch (e) {
    fail(`${e.message}\n${USAGE}`);
  }
  const [command, file] = parsed.positionals;
  const { max, into, leg } = parsed.values;
  if (command !== "route" || !file) fail(`expected: route <file>\n${USAGE}`);
  if (Boolean(into) !== Boolean(leg)) fail("--into and --leg go together");
  const maxPoints = max === undefined ? 200 : Number(max);
  if (!Number.isInteger(maxPoints) || maxPoints < 3)
    fail("--max must be a whole number of at least 3");

  let points;
  try {
    const text = readFileSync(file, "utf8");
    points = extname(file).toLowerCase() === ".gpx" ? parseGpx(text) : parseGeoJson(text);
  } catch (e) {
    fail(e instanceof RouteImportError || e.code === "ENOENT" ? e.message : String(e));
  }
  const via = routeToVia(points, { maxPoints });

  if (!into) {
    console.log(JSON.stringify(via));
    return;
  }

  const [from, to] = leg.split(":");
  let doc;
  try {
    doc = JSON.parse(readFileSync(into, "utf8"));
  } catch (e) {
    fail(`cannot read ${into}: ${e.message}`);
  }
  const target = (doc.legs ?? []).find((l) => l.from === from && l.to === to);
  if (!target) {
    const have = (doc.legs ?? []).map((l) => `${l.from}:${l.to}`).join(", ") || "none";
    fail(`no leg ${leg} in ${into} (legs: ${have})`);
  }
  for (const [end, id] of [
    [points[0], from],
    [points.at(-1), to],
  ]) {
    const s = doc.stops?.[id];
    if (s && km(end, [s.lat, s.lon]) > 5) {
      console.error(
        `journey-atlas: warning: the route's end is ${Math.round(km(end, [s.lat, s.lon]))} km from stop "${id}"`,
      );
    }
  }
  target.via = via;
  try {
    parseContent(doc);
  } catch (e) {
    fail(`the result is not valid content, nothing written: ${e.message}`);
  }
  const tmp = `${into}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(doc, null, 2)}\n`);
  renameSync(tmp, into);
  console.error(
    `journey-atlas: wrote ${via.length} points into leg ${leg} of ${into} (from ${points.length})`,
  );
}

main();
