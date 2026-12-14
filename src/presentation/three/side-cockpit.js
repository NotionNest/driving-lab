import * as THREE from "three";
import { mirrorRig } from "./mirror-rig.js";
import { installDriverInterior } from "./driver-interior.js";
import { DRIVER_EYE, DRIVER_REST_PITCH, driverVerticalFov } from "./driver-view.js";

export const mirrorCarLayer = 2;
const DEG = Math.PI / 180;

/** All three mirrors draw the same live world; the cabin is never reflected into itself. */
export function createSideCockpit(renderer, world, car) {
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 155);
  camera.layers.enable(1); // The hood is visible from the driver's seat, not in the rear cameras.
  const mats = new Set();
  const shapes = new Set();
  const standard = (color, roughness = 0.75) =>
    material(new THREE.MeshStandardMaterial({ color, roughness }));
  function material(m) {
    mats.add(m);
    return m;
  }
  const dark = standard(0x192936);
  const denim = standard(0x304753);
  const blue = standard(0x45616a);
  const cream = standard(0x9e8a64);
  const piping = standard(0x756c54);
  const black = standard(0x0d181f);
  const frame = material(new THREE.MeshBasicMaterial({ color: 0xa79770 }));
  const hint = material(new THREE.MeshBasicMaterial({ color: 0xf1a052 }));
  function mesh(parent, geometry, mat, x = 0, y = 0, z = 0) {
    shapes.add(geometry);
    const node = new THREE.Mesh(geometry, mat);
    node.position.set(x, y, z);
    parent.add(node);
    return node;
  }
  function box(parent, w, h, d, mat, x, y, z) {
    return mesh(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  }
  function roundedGeometry(w, h, r) {
    const path = new THREE.Shape();
    const x = -w / 2,
      y = -h / 2;
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    path.lineTo(x + w, y + h - r);
    path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    const geometry = new THREE.ShapeGeometry(path, 10);
    const uv = geometry.getAttribute("uv");
    const points = geometry.getAttribute("position");
    for (let i = 0; i < uv.count; i++) {
      // Rearward camera right becomes mirror left, as on a physical mirror.
      uv.setXY(i, 0.5 - points.getX(i) / w, 0.5 + points.getY(i) / h);
    }
    return geometry;
  }

  const mirrors = [-1, 0, 1].map((side) => {
    const target = new THREE.WebGLRenderTarget(side ? 320 : 288, side ? 174 : 124, {
      colorSpace: THREE.LinearSRGBColorSpace,
      generateMipmaps: false,
    });
    const reflection = new THREE.PerspectiveCamera(
      side ? 42 : 30,
      target.width / target.height,
      0.09,
      112,
    );
    if (side) reflection.layers.enable(mirrorCarLayer);
    const glass = material(new THREE.MeshBasicMaterial({ map: target.texture, toneMapped: false }));
    return { side, target, reflection, glass, rig: mirrorRig(side) };
  });
  const driverWheel = installDriverInterior(
    car,
    { dark, denim, cream, piping, blue, black, frame },
    { box, mesh, roundedGeometry },
    mirrors,
  );
  let mirrorFrame;
  const ahead = new THREE.Vector3();
  const local = new THREE.Vector3();
  function place(eye, x, y, z, yaw, fall) {
    car.localToWorld(local.set(x, y, z));
    eye.position.copy(local);
    car.localToWorld(ahead.set(x + Math.sin(yaw) * 8, y - fall * 8, z - Math.cos(yaw) * 8));
    eye.lookAt(ahead);
  }

  return {
    draw(state, aspect, teach, look = 0, pitch = 0) {
      const fov = driverVerticalFov(aspect);
      if (camera.aspect !== aspect || camera.fov !== fov) {
        camera.aspect = aspect;
        camera.fov = fov;
        camera.updateProjectionMatrix();
      }
      place(
        camera,
        DRIVER_EYE.x,
        DRIVER_EYE.y,
        DRIVER_EYE.z,
        look,
        -Math.tan(DRIVER_REST_PITCH + pitch),
      );
      driverWheel.rotation.z = -state.steer * 1.55;
      const frameKey = [
        state.x,
        state.y,
        state.a,
        state.contact,
        state.steer,
        state.hill?.grade,
      ].join(":");
      for (const { side, target, reflection, rim, rig } of mirrors) {
        const stage = state.side?.stage;
        rim.material =
          teach && ((side === 1 && stage <= 2) || (side === -1 && stage === 3)) ? hint : frame;
        if (mirrorFrame === frameKey) continue;
        place(
          reflection,
          rig.eye.x,
          rig.eye.y,
          rig.eye.z,
          Math.PI - side * 0.34,
          side ? 0.26 : 0.11,
        );
        renderer.setRenderTarget(target);
        renderer.render(world, reflection);
      }
      mirrorFrame = frameKey;
      renderer.setRenderTarget(null);
      renderer.render(world, camera);
    },
    dispose() {
      for (const { target } of mirrors) target.dispose();
      for (const shape of shapes) shape.dispose();
      for (const mat of mats) mat.dispose();
    },
  };
}
