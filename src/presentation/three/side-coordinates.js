// The math lives in game-plane units (x right, y down). Only the view uses X/Z.
export const VIEW_SCALE = 1 / 15;

export function createSideProjection(centerX, centerY) {
  return {
    x: (x) => (x - centerX) * VIEW_SCALE,
    z: (y) => (y - centerY) * VIEW_SCALE,
    length: (n) => n * VIEW_SCALE,
    heading: (a) => -a,
  };
}
