export const STEP_SECONDS = 1 / 120;
const MAX_STEPS = 6;

/** Fixed-step integration; excess wall time is deliberately not replayed. */
export function createSimulationClock() {
  let accumulator = 0;
  return {
    reset(): void {
      accumulator = 0;
    },
    advance(elapsed: number, update: (dt: number) => void): number {
      const sanitized = Number.isFinite(elapsed) ? Math.max(0, elapsed) : 0;
      accumulator += Math.min(sanitized, MAX_STEPS * STEP_SECONDS);
      let steps = 0;
      while (accumulator + 1e-10 >= STEP_SECONDS && steps < MAX_STEPS) {
        update(STEP_SECONDS);
        accumulator = Math.max(0, accumulator - STEP_SECONDS);
        steps++;
      }
      return steps;
    },
  };
}
