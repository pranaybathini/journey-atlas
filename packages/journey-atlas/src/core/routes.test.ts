import { describe, expect, it } from "vitest";
import {
  RouteImportError,
  parseGeoJson,
  parseGpx,
  parseOsrmRoute,
  routeToVia,
  simplifyRoute,
} from "./routes";

const gpx = `<?xml version="1.0"?><gpx><wpt lat="1" lon="1"/><trk><trkseg>
  <trkpt lat="38.7" lon="-9.1"><ele>3</ele></trkpt>
  <trkpt lon='-8.9' lat='38.9'/>
  </trkseg><trkseg><trkpt lat="39.1" lon="-8.7"></trkpt></trkseg></trk></gpx>`;

describe("parseGpx", () => {
  it("reads track points in order, any attribute order and quote, across segments", () => {
    expect(parseGpx(gpx)).toEqual([
      [38.7, -9.1],
      [38.9, -8.9],
      [39.1, -8.7],
    ]);
  });
  it("reads route points and ignores waypoints", () => {
    expect(parseGpx('<rte><rtept lat="1" lon="2"/></rte><wpt lat="9" lon="9"/>')).toEqual([[1, 2]]);
  });
  it("rejects a file with no points", () => {
    expect(() => parseGpx("<gpx></gpx>")).toThrow(RouteImportError);
  });
  it.each([
    ['<trkpt lat="91" lon="0"/>'],
    ['<trkpt lat="0" lon="181"/>'],
    ['<trkpt lat="abc" lon="0"/>'],
    ['<trkpt lon="0"/>'],
  ])("rejects bad coordinates: %s", (xml) => {
    expect(() => parseGpx(xml)).toThrow(RouteImportError);
  });
  it("does not expand XML entities (no XML parser is involved)", () => {
    const bomb =
      '<!DOCTYPE x [<!ENTITY a "aaaa">]><gpx><trkpt lat="1" lon="2">&a;&a;</trkpt></gpx>';
    expect(parseGpx(bomb)).toEqual([[1, 2]]);
  });
});

describe("parseGeoJson", () => {
  const line = {
    type: "LineString",
    coordinates: [
      [-9.1, 38.7],
      [-8.9, 38.9, 12],
    ],
  };
  it("reads a bare LineString, swapping to [lat, lon]", () => {
    expect(parseGeoJson(line)).toEqual([
      [38.7, -9.1],
      [38.9, -8.9],
    ]);
  });
  it("reads features, collections and multi-lines from a string", () => {
    const doc = {
      type: "FeatureCollection",
      features: [
        { type: "Feature", geometry: line },
        {
          type: "Feature",
          geometry: {
            type: "MultiLineString",
            coordinates: [
              [
                [1, 2],
                [3, 4],
              ],
            ],
          },
        },
        { type: "Feature", geometry: { type: "Point", coordinates: [5, 6] } },
      ],
    };
    expect(parseGeoJson(JSON.stringify(doc))).toHaveLength(4);
  });
  it("rejects invalid JSON, no lines, and malformed positions", () => {
    expect(() => parseGeoJson("{nope")).toThrow(/not valid JSON/);
    expect(() => parseGeoJson({ type: "Point", coordinates: [1, 2] })).toThrow(/No LineString/);
    expect(() => parseGeoJson({ type: "LineString", coordinates: [["x", 1]] })).toThrow(
      RouteImportError,
    );
    expect(() => parseGeoJson({ type: "LineString", coordinates: [[200, 0]] })).toThrow(
      /out of range/,
    );
  });
});

describe("simplifyRoute", () => {
  // a straight line along the equator with one clear detour in the middle
  const detour: [number, number][] = [];
  for (let i = 0; i <= 100; i++) detour.push([i === 50 ? 1 : 0, i * 0.01]);

  it("drops the straight run and keeps the ends and the spike", () => {
    // the spike's two neighbours stay too: without them the spike would be a different shape
    expect(simplifyRoute(detour)).toEqual([
      [0, 0],
      [0, 0.49],
      [1, 0.5],
      [0, 0.51],
      [0, 1],
    ]);
  });
  it("never exceeds maxPoints and keeps order", () => {
    const wiggle: [number, number][] = Array.from({ length: 500 }, (_, i) => [
      Math.sin(i / 7),
      i * 0.01,
    ]);
    const out = simplifyRoute(wiggle, { maxPoints: 40 });
    expect(out).toHaveLength(40);
    const lons = out.map((p) => p[1]);
    expect(lons).toEqual([...lons].sort((a, b) => a - b));
    expect(out[0]).toEqual(wiggle[0]);
    expect(out.at(-1)).toEqual(wiggle.at(-1));
  });
  it("handles tiny inputs and closed loops", () => {
    expect(simplifyRoute([])).toEqual([]);
    expect(simplifyRoute([[1, 2]])).toEqual([[1, 2]]);
    const loop: [number, number][] = [
      [0, 0],
      [0, 1],
      [1, 1],
      [0, 0],
    ];
    expect(simplifyRoute(loop)).toHaveLength(4);
  });
  it("works across the date line without jumping", () => {
    const route: [number, number][] = [
      [10, 179],
      [10.5, 179.5],
      [11, -179.5],
      [10.5, -179],
    ];
    expect(simplifyRoute(route, { maxPoints: 4, toleranceKm: 0 })).toHaveLength(4);
  });
});

describe("routeToVia", () => {
  it("drops the ends and rounds to five decimals", () => {
    const via = routeToVia([
      [0, 0],
      [1.2345678, 0.5],
      [0, 1],
    ]);
    expect(via).toEqual([[1.23457, 0.5]]);
  });
  it("gives an empty list for a straight two-point route", () => {
    expect(
      routeToVia([
        [0, 0],
        [1, 1],
      ]),
    ).toEqual([]);
  });
});

describe("parseOsrmRoute", () => {
  const ok = {
    code: "Ok",
    routes: [
      {
        geometry: {
          type: "LineString",
          coordinates: [
            [-9.1, 38.7],
            [-8.9, 38.9],
          ],
        },
      },
    ],
  };
  it("reads the first route's geometry as [lat, lon]", () => {
    expect(parseOsrmRoute(ok)).toEqual([
      [38.7, -9.1],
      [38.9, -8.9],
    ]);
    expect(parseOsrmRoute(JSON.stringify(ok))).toHaveLength(2);
  });
  it("reports the service's own reason when there is no route", () => {
    expect(() =>
      parseOsrmRoute({ code: "NoRoute", message: "Impossible route between points" }),
    ).toThrow(/NoRoute: Impossible route/);
  });
  it("rejects anything that is not a route answer", () => {
    expect(() => parseOsrmRoute("<html>")).toThrow(/did not answer with JSON/);
    expect(() => parseOsrmRoute(null)).toThrow(RouteImportError);
    expect(() => parseOsrmRoute({ code: "Ok", routes: [] })).toThrow(/no route/);
    expect(() =>
      parseOsrmRoute({
        code: "Ok",
        routes: [{ geometry: { type: "Point", coordinates: [1, 2] } }],
      }),
    ).toThrow(/No LineString/);
  });
});
