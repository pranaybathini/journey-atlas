import assert from "node:assert/strict";
import { test } from "node:test";
import { buildLand, simplifyRing } from "./build-land.mjs";

test("simplifyRing drops points within tolerance and keeps the corners", () => {
  const ring = [
    [0, 0],
    [1, 0.01],
    [2, 0],
    [2, 2],
    [0, 2],
    [0, 0],
  ];
  const out = simplifyRing(ring, 0.1);
  assert.deepEqual(out, [
    [0, 0],
    [2, 0],
    [2, 2],
    [0, 2],
    [0, 0],
  ]);
});

test("simplifyRing leaves a ring that would collapse alone", () => {
  const tiny = [
    [0, 0],
    [0.01, 0],
    [0.01, 0.01],
    [0, 0],
  ];
  assert.deepEqual(simplifyRing(tiny, 0.5), tiny);
});

test("buildLand flattens Polygon and MultiPolygon features and rounds to one decimal", () => {
  const geo = {
    features: [
      {
        geometry: {
          type: "Polygon",
          coordinates: [
            [
              [0.04, 0],
              [10.06, 0],
              [10.06, 10.04],
              [0.04, 10.04],
              [0.04, 0],
            ],
          ],
        },
      },
      {
        geometry: {
          type: "MultiPolygon",
          coordinates: [
            [
              [
                [20, 20],
                [30, 20],
                [30, 30],
                [20, 20],
              ],
            ],
            [
              [
                [40, 40],
                [50, 40],
                [50, 50],
                [40, 40],
              ],
            ],
          ],
        },
      },
    ],
  };
  const land = buildLand(geo, 0.01);
  assert.equal(land.rings.length, 3);
  assert.deepEqual(land.rings[0]?.[0], [0, 0]);
  assert.deepEqual(land.rings[0]?.[1], [10.1, 0]);
});

test("buildLand ignores holes and non-polygon features", () => {
  const geo = {
    features: [{ geometry: { type: "Point", coordinates: [0, 0] } }, { geometry: null }],
  };
  assert.deepEqual(buildLand(geo, 0.1).rings, []);
});
