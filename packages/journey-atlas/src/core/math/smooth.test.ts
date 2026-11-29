import { describe, expect, it } from "vitest";
import { type Follow, smoothDamp } from "./smooth";

function run(
  target: number,
  opts: { smoothTime?: number; maxSpeed?: number; seconds?: number; from?: number },
) {
  const s: Follow = { value: opts.from ?? 0, velocity: 0 };
  const dt = 1 / 60;
  const trace: Follow[] = [];
  for (let t = 0; t < (opts.seconds ?? 10); t += dt) {
    smoothDamp(s, target, opts.smoothTime ?? 0.3, opts.maxSpeed ?? 1e9, dt);
    trace.push({ ...s });
  }
  return trace;
}

describe("smoothDamp", () => {
  it("arrives at the target and stops", () => {
    const end = run(5, {}).at(-1);
    expect(end?.value).toBeCloseTo(5, 4);
    expect(Math.abs(end?.velocity ?? 1)).toBeLessThan(1e-3);
  });

  it("never overshoots", () => {
    for (const target of [1, 5, -3]) {
      for (const p of run(target, { from: 0 })) {
        expect(target >= 0 ? p.value <= target + 1e-9 : p.value >= target - 1e-9).toBe(true);
      }
    }
  });

  it("never exceeds the speed limit, however far the target", () => {
    const trace = run(100, { maxSpeed: 0.5, seconds: 20 });
    for (const p of trace) expect(Math.abs(p.velocity)).toBeLessThanOrEqual(0.5 * 1.05);
    // and it really does travel at about that speed in the middle
    expect(Math.max(...trace.map((p) => p.velocity))).toBeGreaterThan(0.45);
  });

  it("starts smoothly: speed ramps up over a visible time instead of jumping to the limit", () => {
    const trace = run(100, { maxSpeed: 2, seconds: 3 });
    expect(trace[0]?.velocity ?? 1).toBeLessThan(0.25 * 2);
    const framesTo90 = trace.findIndex((p) => p.velocity >= 0.9 * 2);
    expect(framesTo90 / 60).toBeGreaterThan(0.15); // seconds
  });

  it("brakes smoothly into the target", () => {
    const trace = run(1, { maxSpeed: 5, seconds: 4 });
    const peak = Math.max(...trace.map((p) => p.velocity));
    const drops = trace.slice(1).map((p, i) => (trace[i]?.velocity ?? 0) - p.velocity);
    expect(Math.max(...drops)).toBeLessThan(0.3 * peak); // no sudden stop
  });

  it("follows backwards the same way", () => {
    const end = run(-4, { from: 2, maxSpeed: 1 }).at(-1);
    expect(end?.value).toBeCloseTo(-4, 3);
  });

  it("ignores a zero or negative step", () => {
    const s: Follow = { value: 1, velocity: 0.5 };
    smoothDamp(s, 9, 0.3, 1, 0);
    expect(s).toEqual({ value: 1, velocity: 0.5 });
  });
});
