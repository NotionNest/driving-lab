export const SIDE_LOOK_LIMIT = Math.PI / 3;

/** A render-only angle. It never enters the fixed-step vehicle simulation. */
export function advanceHeadLook(angle: number, direction: number, elapsed: number): number {
  const target = Math.sign(direction) * SIDE_LOOK_LIMIT;
  const dt = Math.max(0, Math.min(0.05, elapsed));
  const next = target + (angle - target) * Math.exp(-13 * dt);
  return Math.abs(next - target) < 0.002 ? target : next;
}
