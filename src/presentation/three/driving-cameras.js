import { PerspectiveCamera, Vector3 } from "three";

const up = new Vector3(0, 1, 0);

export function createDrivingCamera(carHalfLength, carLayer) {
  const camera = new PerspectiveCamera(54, 1, 0.07, 110);
  const target = new Vector3();
  const lastLens = { aspect: 0, view: null };
  return function aim(view, car, aspect) {
    const bumper = view === "bumper";
    if (view !== lastLens.view || aspect !== lastLens.aspect) {
      // Keep both sides of the road (or the entire car) in frame on narrower screens.
      const horizontal = ((bumper ? 85 : 69) * Math.PI) / 180;
      const vertical = (Math.atan(Math.tan(horizontal / 2) / aspect) * 360) / Math.PI;
      camera.aspect = aspect;
      camera.fov = Math.min(90, Math.max(bumper ? 48 : 45, vertical));
      if (bumper) camera.layers.disable(carLayer);
      else camera.layers.enable(carLayer);
      camera.updateProjectionMatrix();
      lastLens.aspect = aspect;
      lastLens.view = view;
    }
    if (bumper) {
      // Local -Z is the nose. Attach the bumper lens to the vehicle pitch on ramps.
      car.localToWorld(camera.position.set(0, 0.62, -carHalfLength - 0.1));
      car.localToWorld(target.set(0, -0.04, -carHalfLength - 13));
    } else {
      // Follow body heading, not gear or direction of travel. Keep the horizon level.
      camera.position
        .set(0, 4.1, carHalfLength + 5.5)
        .applyAxisAngle(up, car.rotation.y)
        .add(car.position);
      target.set(0, 0.8, -2.2).applyAxisAngle(up, car.rotation.y).add(car.position);
    }
    camera.lookAt(target);
    return camera;
  };
}
