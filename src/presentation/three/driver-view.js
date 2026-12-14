// Driver eye and lens are independent of the camera used for mirrors and exams.
export const DRIVER_EYE = Object.freeze({ x: -0.4, y: 1.35, z: -0.12 });
export const DRIVER_REST_PITCH = -0.105;
const HORIZONTAL_FOV = (92 * Math.PI) / 180;

export function driverVerticalFov(aspect) {
  const vertical = (2 * Math.atan(Math.tan(HORIZONTAL_FOV / 2) / aspect) * 180) / Math.PI;
  return Math.max(39, Math.min(72, vertical));
}
