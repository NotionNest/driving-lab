export const SIDE_LOOK_LIMIT = Math.PI / 3;
export const VERTICAL_LOOK_LIMIT = Math.PI / 12;

/** Render-only angles never enter the fixed-step vehicle simulation. */
export function easeHeadAngle(angle: number, target: number, elapsed: number): number {
  const dt = Math.max(0, Math.min(0.05, elapsed));
  const next = target + (angle - target) * Math.exp(-13 * dt);
  return Math.abs(next - target) < 0.002 ? target : next;
}

export function advanceHeadLook(angle: number, direction: number, elapsed: number): number {
  return easeHeadAngle(angle, Math.sign(direction) * SIDE_LOOK_LIMIT, elapsed);
}
