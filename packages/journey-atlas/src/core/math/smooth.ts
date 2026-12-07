export type Follow = { value: number; velocity: number };

/**
 * One step of a critically damped follower with a speed limit: moves `current` toward `target`
 * without overshoot, accelerating and braking smoothly, and never faster than `maxSpeed` units per
 * second. `smoothTime` is roughly how long it takes to close the gap (seconds); `dt` is the step.
 * Writes into `state` (value and velocity) so a frame loop allocates nothing.
 * After Game Programming Gems 4, "Critically damped ease-in/ease-out smoothing".
 */
export function smoothDamp(
  state: Follow,
  target: number,
  smoothTime: number,
  maxSpeed: number,
  dt: number,
): void {
  if (dt <= 0) return;
  const time = Math.max(1e-4, smoothTime);
  const omega = 2 / time;
  const x = omega * dt;
  const decay = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);

  const maxChange = maxSpeed * time;
  const change = Math.max(-maxChange, Math.min(maxChange, state.value - target));
  const aim = state.value - change;
  const temp = (state.velocity + omega * change) * dt;
  state.velocity = (state.velocity - omega * temp) * decay;
  let value = aim + (change + temp) * decay;

  // never overshoot the real target
  if (target - state.value > 0 === value > target) {
    value = target;
    state.velocity = 0;
  }
  state.value = value;
}
