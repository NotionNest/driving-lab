import * as THREE from "three";

// Geometry is in vehicle space (-Z forward), never scaled to fit a viewport.
export function installDriverInterior(car, styles, tools, mirrors) {
  const { dark, denim, cream, piping, blue, black, frame } = styles;
  const { box, mesh, roundedGeometry } = tools;
  const interior = new THREE.Group();
  car.add(interior);

  const point = (x, y, z) => new THREE.Vector3(x, y, z);
  const up = point(0, 1, 0);
  function beam(a, b, width, depth, mat) {
    const delta = b.clone().sub(a);
    const center = a.clone().lerp(b, 0.5);
    const part = box(interior, width, delta.length(), depth, mat, center.x, center.y, center.z);
    part.quaternion.setFromUnitVectors(up, delta.normalize());
    return part;
  }

  const dash = box(interior, 2.02, 0.24, 0.67, dark, 0, 0.89, -1.29);
  dash.rotation.x = -0.12;
  box(interior, 2.02, 0.051, 0.075, cream, 0, 0.995, -0.966);
  box(interior, 2.01, 0.092, 1.14, dark, 0, 1.705, -0.28);
  box(interior, 1.91, 0.074, 0.12, cream, 0, 1.662, -0.88);
  for (const side of [-1, 1]) {
    const x = side * 0.99;
    // Door, sill and B pillar enclose an actual opening; no flat glass mask.
    box(interior, 0.13, 0.5, 1.48, dark, x, 0.77, -0.42);
    box(interior, 0.145, 0.049, 1.48, cream, x, 1.033, -0.42);
    box(interior, 0.026, 0.094, 0.49, denim, x - side * 0.079, 0.855, -0.24);
    box(interior, 0.026, 0.027, 0.18, cream, x - side * 0.095, 0.925, -0.17);
    const top = point(x, 1.68, -0.82);
    const rear = point(x, 1.695, 0.32);
    beam(point(x, 1.025, -1.62), top, 0.089, 0.1, dark);
    beam(
      point(x - side * 0.036, 1.055, -1.585),
      point(x - side * 0.036, 1.65, -0.8),
      0.024,
      0.055,
      piping,
    );
    beam(point(x, 1.02, 0.31), rear, 0.132, 0.14, denim);
    beam(top, rear, 0.11, 0.1, dark);
  }
  const wheel = new THREE.Group();
  wheel.position.set(-0.39, 0.975, -0.89);
  interior.add(wheel);
  mesh(wheel, new THREE.TorusGeometry(0.19, 0.027, 10, 36), black);
  box(wheel, 0.32, 0.036, 0.025, denim, 0, 0, 0);
  box(wheel, 0.04, 0.15, 0.024, denim, 0, -0.065, 0);
  const hub = mesh(wheel, new THREE.CylinderGeometry(0.064, 0.056, 0.042, 18), blue);
  hub.rotation.x = Math.PI / 2;

  for (const mirror of mirrors) {
    const { side, glass } = mirror;
    const housing = new THREE.Group();
    const w = side ? 0.41 : 0.49,
      h = side ? 0.223 : 0.17;
    const { center, mount, yaw } = mirror.rig;
    housing.position.set(center.x, center.y, center.z);
    housing.rotation.y = yaw;
    interior.add(housing);
    if (mount) {
      beam(
        point(mount.x, mount.y, mount.z),
        point(center.x, center.y - h / 2 + 0.008, center.z - 0.054),
        0.042,
        0.05,
        black,
      );
    } else box(interior, 0.055, 0.083, 0.065, black, 0, 1.651, -1.464);
    box(housing, w + 0.027, h + 0.03, 0.06, black, 0, 0, -0.035);
    mirror.rim = mesh(housing, roundedGeometry(w + 0.03, h + 0.03, 0.032), frame);
    mesh(housing, roundedGeometry(w, h, 0.027), glass, 0, 0, 0.003);
  }
  interior.traverse((object) => object.layers.set(1));
  return wheel;
}
