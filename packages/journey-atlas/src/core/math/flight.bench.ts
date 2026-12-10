import { test } from "vitest";
import { planFlight, sampleFlight, type View } from "../index";

const a: View = { lat: 38.72, lon: -9.14, range: 900, tilt: 40 };
const b: View = { lat: -1.29, lon: 36.82, range: 600, tilt: 55 };
const plan = planFlight(a, b);
const out: View = { lat: 0, lon: 0, range: 0, tilt: 0 };
let t = 0;

test("sampleFlight with a reused out", async ({ bench }) => {
  await bench("sampleFlight with a reused out", () => {
    t = t >= 1 ? 0 : t + 0.001;
    sampleFlight(plan, a, b, t, out);
  }).run();
});
