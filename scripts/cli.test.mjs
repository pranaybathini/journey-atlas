// The route importer, run the way a user runs it: on real files, through the built CLI.
import assert from "node:assert/strict";
import { execFile, execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { promisify } from "node:util";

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

test("works on a story that has no explicit legs, as a fresh `init` file does", () => {
  const file = join(dir, "derived.json");
  const doc = content();
  doc.legs = undefined;
  writeFileSync(file, JSON.stringify(doc));
  const r = run("route", gpx, "--into", file, "--leg", "lisbon:marrakesh", "--max", "25");
  assert.equal(r.status, 0, r.stderr);
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(out.legs.length, 1);
  assert.equal(out.legs[0].mode, "train");
  assert.ok(out.legs[0].via.length > 5);
  assert.equal(run("check", file).status, 0);
});

test("lists the legs it derived when the one asked for does not exist", () => {
  const file = join(dir, "derived2.json");
  const doc = content();
  doc.legs = undefined;
  writeFileSync(file, JSON.stringify(doc));
  const r = run("route", gpx, "--into", file, "--leg", "lisbon:nowhere");
  assert.notEqual(r.status, 0);
  assert.match(r.stderr, /legs: lisbon:marrakesh/);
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

test("check: a consistent journey is valid; a contradicting distance is reported; --strict fails", () => {
  const good = join(dir, "good.json");
  const bad = join(dir, "bad.json");
  const doc = content();
  doc.chapters[2].distance = "800 km";
  writeFileSync(good, JSON.stringify(doc));
  const ok = run("check", good, "--strict");
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stderr, /valid, 0 warnings/);

  doc.chapters[2].distance = "9,000 km";
  writeFileSync(bad, JSON.stringify(doc));
  const soft = run("check", bad);
  assert.equal(soft.status, 0);
  assert.match(soft.stderr, /9,000 km.*leg measures/);
  assert.equal(run("check", bad, "--strict").status, 1);
});

test("check: invalid content lists the problems and fails", () => {
  const broken = join(dir, "broken.json");
  writeFileSync(broken, JSON.stringify({ schemaVersion: 1 }));
  const r = run("check", broken);
  assert.equal(r.status, 1);
  assert.match(r.stderr, /not valid content/);
});

// --- asking a routing service: always against a local fake server, never the real network ---

const execAsync = promisify(execFile);
const runAsync = (...args) =>
  execAsync("node", [CLI, ...args]).then(
    ({ stdout, stderr }) => ({ status: 0, stdout, stderr }),
    (e) => ({ status: e.code, stdout: e.stdout, stderr: e.stderr }),
  );

async function withServer(handler, fn) {
  const requests = [];
  const server = createServer((req, res) => {
    requests.push(req.url);
    handler(req, res);
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  try {
    await fn(`http://127.0.0.1:${server.address().port}`, requests);
  } finally {
    await new Promise((r) => server.close(r));
  }
}

const osrmOk = (_req, res) => {
  const coordinates = track.map(([a, o]) => [o, a]);
  res.setHeader("content-type", "application/json");
  res.end(
    JSON.stringify({ code: "Ok", routes: [{ geometry: { type: "LineString", coordinates } }] }),
  );
};

test("service: asks only for the leg's two coordinates and writes the route into the leg", async () => {
  const file = join(dir, "svc.json");
  writeFileSync(file, JSON.stringify(content()));
  await withServer(osrmOk, async (server, requests) => {
    const r = await runAsync(
      "route",
      "--into",
      file,
      "--leg",
      "lisbon:marrakesh",
      "--profile",
      "foot",
      "--server",
      server,
      "--max",
      "30",
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(
      r.stderr,
      /asking 127\.0\.0\.1:\d+ for a foot route \(sending only the two stop coordinates\)/,
    );
    assert.deepEqual(requests, [
      "/route/v1/foot/-9.14,38.72;-7.99,31.63?overview=full&geometries=geojson",
    ]);
  });
  const out = JSON.parse(readFileSync(file, "utf8"));
  assert.ok(out.legs[0].via.length > 5);
});

test("service: 'no route' is reported and the file is left untouched", async () => {
  const file = join(dir, "svc2.json");
  const before = JSON.stringify(content());
  writeFileSync(file, before);
  await withServer(
    (_req, res) =>
      res.end(JSON.stringify({ code: "NoRoute", message: "Impossible route between points" })),
    async (server) => {
      const r = await runAsync(
        "route",
        "--into",
        file,
        "--leg",
        "lisbon:marrakesh",
        "--profile",
        "car",
        "--server",
        server,
      );
      assert.equal(r.status, 1);
      assert.match(r.stderr, /found no route \(NoRoute: Impossible route/);
    },
  );
  assert.equal(readFileSync(file, "utf8"), before);
});

test("service: refuses to follow a redirect to somewhere else", async () => {
  const file = join(dir, "svc3.json");
  writeFileSync(file, JSON.stringify(content()));
  await withServer(
    (_req, res) => {
      res.statusCode = 302;
      res.setHeader("location", "http://127.0.0.1:1/elsewhere");
      res.end();
    },
    async (server) => {
      const r = await runAsync(
        "route",
        "--into",
        file,
        "--leg",
        "lisbon:marrakesh",
        "--profile",
        "foot",
        "--server",
        server,
      );
      assert.equal(r.status, 1);
      assert.match(r.stderr, /could not reach/);
    },
  );
});

test("service: an unreachable server and bad options give clear errors", async () => {
  const file = join(dir, "svc4.json");
  writeFileSync(file, JSON.stringify(content()));
  const down = await runAsync(
    "route",
    "--into",
    file,
    "--leg",
    "lisbon:marrakesh",
    "--profile",
    "foot",
    "--server",
    "http://127.0.0.1:1",
  );
  assert.equal(down.status, 1);
  assert.match(down.stderr, /could not reach 127\.0\.0\.1:1/);
  assert.match(
    (await runAsync("route", "--into", file, "--leg", "lisbon:marrakesh", "--profile", "rail"))
      .stderr,
    /--profile must be one of/,
  );
  assert.match(
    (
      await runAsync(
        "route",
        "--into",
        file,
        "--leg",
        "lisbon:marrakesh",
        "--profile",
        "foot",
        "--server",
        "ftp://x",
      )
    ).stderr,
    /http or https/,
  );
  assert.match((await runAsync("route", gpx, "--profile", "foot")).stderr, /not for a file/);
});
