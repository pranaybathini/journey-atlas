// The route importer, run the way a user runs it: on real files, through the built CLI.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

const CLI = "packages/journey-atlas/bin/journey-atlas.mjs";
const dir = mkdtempSync(join(tmpdir(), "ja-cli-"));

// a track from Lisbon to Marrakesh with a deliberate bend, plenty of points
const track = [];
for (let i = 0; i <= 400; i++) {
  const t = i / 400;
  track.push([
    38.72 + (31.63 - 38.72) * t,
    -9.14 + (-7.99 + 9.14) * t + Math.sin(t * Math.PI) * 1.5,
  ]);
}
const gpx = join(dir, "t.gpx");
writeFileSync(
  gpx,
  `<gpx><trk><trkseg>${track.map(([a, o]) => `<trkpt lat="${a}" lon="${o}"/>`).join("")}</trkseg></trk></gpx>`,
);
const content = () => ({
  schemaVersion: 1,
  profile: { title: "T" },
  stops: {
    lisbon: { label: "Lisbon", lat: 38.72, lon: -9.14 },
    marrakesh: { label: "Marrakesh", lat: 31.63, lon: -7.99 },
  },
  chapters: [
    { mode: "intro", when: "a", title: "a", where: "a", lines: ["a"], view: "world" },
    {
      stop: "lisbon",
      mode: "home",
      when: "b",
      title: "b",
      where: "b",
      lines: ["b"],
      view: { stop: "lisbon", range: 900, tilt: 40 },
    },
    {
      stop: "marrakesh",
      mode: "train",
      when: "c",
      title: "c",
      where: "c",
      lines: ["c"],
      view: { stop: "marrakesh", range: 900, tilt: 40 },
    },
  ],
  legs: [{ from: "lisbon", to: "marrakesh", mode: "train" }],
});
const run = (...args) => spawnSync("node", [CLI, ...args], { encoding: "utf8" });

test("prints a thinned via list", () => {
  const r = run("route", gpx, "--max", "30");
  assert.equal(r.status, 0, r.stderr);
  const via = JSON.parse(r.stdout);
  assert.ok(via.length > 5 && via.length <= 28, `got ${via.length}`);
  assert.ok(via.every(([lat, lon]) => lat < 38.72 && lat > 31.63 && lon > -10));
});

test("writes the via into the named leg and keeps the content valid", () => {
  const file = join(dir, "j.json");
  writeFileSync(file, JSON.stringify(content()));
  const r = run("route", gpx, "--into", file, "--leg", "lisbon:marrakesh", "--max", "25");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(out.legs[0].via.length > 5);
  assert.equal(out.stops.lisbon.lat, 38.72);
});

test("refuses an unknown leg and leaves the file untouched", () => {
  const file = join(dir, "k.json");
  const before = JSON.stringify(content());
  writeFileSync(file, before);
  const r = run("route", gpx, "--into", file, "--leg", "lisbon:nowhere");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /no leg lisbon:nowhere/);
  assert.equal(readFileSync(file, "utf8"), before);
});

test("gives clear errors for bad input", () => {
  assert.match(run("route", join(dir, "missing.gpx")).stderr, /ENOENT|no such file/i);
  const bad = join(dir, "bad.gpx");
  writeFileSync(bad, "<gpx></gpx>");
  assert.match(run("route", bad).stderr, /No track or route points/);
  assert.match(run("route", gpx, "--max", "1").stderr, /--max/);
  assert.match(run("route", gpx, "--into", "x.json").stderr, /go together/);
  assert.notEqual(run().status, 0);
});

test("reads GeoJSON too", () => {
  const geo = join(dir, "t.geojson");
  writeFileSync(
    geo,
    JSON.stringify({ type: "LineString", coordinates: track.map(([a, o]) => [o, a]) }),
  );
  const via = JSON.parse(
    execFileSync("node", [CLI, "route", geo, "--max", "12"], { encoding: "utf8" }),
  );
  assert.ok(via.length > 3);
});
