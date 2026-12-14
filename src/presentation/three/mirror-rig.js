// Vehicle-local space: the front doors are at x ±0.99 and local -Z is forward.
export function mirrorRig(side) {
  if (!side) {
    return {
      center: { x: 0, y: 1.55, z: -1.48 },
      eye: { x: 0, y: 1.37, z: 0.4 },
      yaw: -0.24,
    };
  }
  const center = { x: side * 1.37, y: 1.135, z: -1.27 };
  return {
    center,
    mount: { x: side * 1.055, y: 1.04, z: -1.065 },
    eye: { x: center.x + side * 0.05, y: center.y, z: center.z + 0.06 },
    yaw: side * -0.4,
  };
}

// The fixed replay seat looks right to retain the parking reference in a split pane.
export const SIDE_REPLAY_LOOK = (38 * Math.PI) / 180;
