#!/usr/bin/env node
// journey-atlas route <track.gpx|track.geojson> [--max 200] [--into journey.json --leg from:to]
// journey-atlas check <journey.json> [--strict]
// journey-atlas bake <journey.json> [--out public/journey] [--public-path /journey] [--no-earth]
// journey-atlas init [--dir .]
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { extname } from "node:path";
import { parseArgs } from "node:util";
import {
  JourneyContentError,
  RouteImportError,
  compileJourney,
  defaultLegs,
  lintJourney,
  parseContent,
  parseGeoJson,
  parseGpx,
  parseOsrmRoute,
  routeToVia,
} from "../dist/index.js";

const USAGE = `Usage:
  journey-atlas route <track.gpx|track.geojson> [--max 200]
      Print a "via" list for a leg, thinned from a real route.
  journey-atlas route <track> --into journey.json --leg from:to [--max 200]
      Write that list into the leg that goes from stop "from" to stop "to".
  journey-atlas route --into journey.json --leg from:to --profile car|foot|bike [--server URL]
      Ask a routing service for the real road, path or cycle route between the leg's two stops.
      Sends ONLY those two coordinates to the server, and says where before it does. The default is
      the public OpenStreetMap routing service (fair use only); --server takes your own OSRM.
      There is no rail profile: export a GPX for trains.
  journey-atlas check <journey.json> [--strict]
      Validate the content and list things that look wrong but are valid (a written distance
      that disagrees with its leg, unused stops). --strict exits 1 if there is anything to report.
  journey-atlas bake <journey.json> [--out public/journey] [--public-path /journey] [--no-earth] [--force]
      Download sharp satellite imagery and elevation around every stop and write it as static files
      (terrain.json, terrain-*.webp, and the earth textures), so close-ups are crisp and the page
      calls no map service. Sends ONLY the bounding boxes it lists to EOX and AWS (and downloads the
      NASA Blue Marble). Needs: npm i -D sharp. Imagery: Sentinel-2 cloudless 2016 by EOX, CC BY 4.0.
  journey-atlas init [--dir .] [--content src/journey.json] [--public public]
      Set up a project: copies the earth texture into public/journey/, writes a starter journey if
      you have none, and prints the few lines to paste into your app.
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

function check(file, strict) {
  let doc;
  try {
    doc = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    fail(`cannot read ${file}: ${e.message}`);
  }
  let journey;
  try {
    journey = compileJourney(doc);
  } catch (e) {
    if (e instanceof JourneyContentError) {
      for (const issue of e.issues) console.error(`  ${issue.path}: ${issue.message}`);
      fail(`${file} is not valid content`);
    }
    throw e;
  }
  const warnings = lintJourney(journey);
  for (const w of warnings) console.error(`  warning: ${w.message}`);
  console.error(
    `journey-atlas: ${file}: valid, ${warnings.length} warning${warnings.length === 1 ? "" : "s"}`,
  );
  if (strict && warnings.length > 0) process.exit(1);
}

const PROFILES = {
  car: { osrm: "driving", server: "https://routing.openstreetmap.de/routed-car" },
  foot: { osrm: "foot", server: "https://routing.openstreetmap.de/routed-foot" },
  bike: { osrm: "bike", server: "https://routing.openstreetmap.de/routed-bike" },
};
const MAX_RESPONSE_CHARS = 50_000_000;

async function fetchRoute(from, to, profile, server) {
  const p = PROFILES[profile];
  if (!p) fail(`--profile must be one of ${Object.keys(PROFILES).join(", ")}`);
  let base;
  try {
    base = new URL(server ?? p.server);
  } catch {
    fail("--server must be a URL");
  }
  if (base.protocol !== "https:" && base.protocol !== "http:")
    fail("--server must be http or https");
  const path = `${base.pathname.replace(/\/$/, "")}/route/v1/${p.osrm}/${from.lon},${from.lat};${to.lon},${to.lat}`;
  const url = `${base.origin}${path}?overview=full&geometries=geojson`;
  console.error(
    `journey-atlas: asking ${base.host} for a ${profile} route (sending only the two stop coordinates)`,
  );
  let res;
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(30_000), redirect: "error" });
  } catch (e) {
    fail(`could not reach ${base.host}: ${e.cause?.code ?? e.message}`);
  }
  const text = await res.text();
  if (text.length > MAX_RESPONSE_CHARS) fail("the routing service answer is too large");
  try {
    return parseOsrmRoute(text);
  } catch (e) {
    fail(e instanceof RouteImportError ? `${e.message} (HTTP ${res.status})` : String(e));
  }
}

function readDoc(into) {
  try {
    return JSON.parse(readFileSync(into, "utf8"));
  } catch (e) {
    fail(`cannot read ${into}: ${e.message}`);
  }
}

function findLeg(doc, into, leg) {
  const [from, to] = leg.split(":");
  // a story without a `legs` list draws one leg per pair of chapters; use those, and write them out
  // together with the route so the file says what the page draws
  const legs = doc.legs ?? defaultLegs(doc.chapters ?? []);
  const target = legs.find((l) => l.from === from && l.to === to);
  if (!target) {
    const have = legs.map((l) => `${l.from}:${l.to}`).join(", ") || "none";
    fail(`no leg ${leg} in ${into} (legs: ${have})`);
  }
  doc.legs = legs;
  return { target, from, to };
}

function writeVia(doc, into, leg, found, points, maxPoints) {
  const via = routeToVia(points, { maxPoints });
  for (const [end, id] of [
    [points[0], found.from],
    [points.at(-1), found.to],
  ]) {
    const s = doc.stops?.[id];
    if (s && km(end, [s.lat, s.lon]) > 5) {
      console.error(
        `journey-atlas: warning: the route's end is ${Math.round(km(end, [s.lat, s.lon]))} km from stop "${id}"`,
      );
    }
  }
  found.target.via = via;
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

async function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        max: { type: "string" },
        into: { type: "string" },
        leg: { type: "string" },
        profile: { type: "string" },
        server: { type: "string" },
        strict: { type: "boolean" },
        out: { type: "string" },
        "public-path": { type: "string" },
        "no-earth": { type: "boolean" },
        force: { type: "boolean" },
        dir: { type: "string" },
        content: { type: "string" },
        public: { type: "string" },
      },
    });
  } catch (e) {
    fail(`${e.message}\n${USAGE}`);
  }
  const [command, file] = parsed.positionals;
  const { max, into, leg, profile, server } = parsed.values;
  if (command === "check" && file) return check(file, parsed.values.strict);
  if (command === "bake" && file) {
    const v = parsed.values;
    const doc = readDoc(file);
    const out = v.out ?? "public/journey";
    const publicPath =
      v["public-path"] ?? `/${out.replace(/^\.?\/?public\/?/, "")}`.replace(/\/$/, "");
    const { bake } = await import("./bake.mjs");
    const done = await bake({
      doc,
      out,
      publicPath,
      earth: !v["no-earth"],
      force: Boolean(v.force),
    });
    const { ATTRIBUTION } = await import("./bake.mjs");
    console.log(`\nDone. Use it like this:\n
  assets={{
    earthTexture: "${done.base}/earth.webp",
    earthTextureLarge: "${done.base}/earth-8k.webp",
    terrain: "${done.base}/terrain.json",
    attribution: ${JSON.stringify(ATTRIBUTION)},
  }}`);
    return;
  }
  if (command === "init") {
    const { init } = await import("./init.mjs");
    return init(parsed.values);
  }
  if (command !== "route") fail(`expected: route, check, bake or init\n${USAGE}`);
  if (Boolean(into) !== Boolean(leg)) fail("--into and --leg go together");
  const maxPoints = max === undefined ? 200 : Number(max);
  if (!Number.isInteger(maxPoints) || maxPoints < 3)
    fail("--max must be a whole number of at least 3");

  if (!file) {
    // no track file: ask a routing service for the leg
    if (!profile || !into) fail(`give a track file, or --into, --leg and --profile\n${USAGE}`);
    const doc = readDoc(into);
    const found = findLeg(doc, into, leg);
    const a = doc.stops?.[found.from];
    const b = doc.stops?.[found.to];
    if (!a || !b) fail("the leg refers to a stop that does not exist");
    const points = await fetchRoute(a, b, profile, server);
    return writeVia(doc, into, leg, found, points, maxPoints);
  }
  if (profile || server)
    fail("--profile and --server are for asking a routing service, not for a file");

  let points;
  try {
    const text = readFileSync(file, "utf8");
    points = extname(file).toLowerCase() === ".gpx" ? parseGpx(text) : parseGeoJson(text);
  } catch (e) {
    fail(e instanceof RouteImportError || e.code === "ENOENT" ? e.message : String(e));
  }
  if (!into) {
    console.log(JSON.stringify(routeToVia(points, { maxPoints })));
    return;
  }
  const doc = readDoc(into);
  writeVia(doc, into, leg, findLeg(doc, into, leg), points, maxPoints);
}

main().catch((e) => fail(e.message));
