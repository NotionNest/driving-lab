import * as THREE from "three";
import { installDriverInterior } from "./driver-interior.js";
import { DRIVER_EYE, DRIVER_REST_PITCH, driverVerticalFov } from "./driver-view.js";

const mirrorSpecs = [
  { name: "left", x: -0.66, y: -0.27, w: 0.42, h: 0.34, side: -1 },
  { name: "center", x: 0, y: 0.74, w: 0.53, h: 0.27, side: 0 },
  { name: "right", x: 0.66, y: -0.27, w: 0.42, h: 0.34, side: 1 },
];
export const mirrorCarLayer = 2;
const DEG = Math.PI / 180;

/** All three mirrors draw the same live world; the cabin is never reflected into itself. */
export function createSideCockpit(renderer, world, car, sideLook = false) {
  const cabin = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(48, 1, 0.05, 155);
  camera.layers.enable(1); // The hood is visible from the driver's seat, not in the rear cameras.
  const interiorEye = new THREE.PerspectiveCamera(48, 1, 0.05, 20);
  const trim = new THREE.Group();
  trim.position.z = -3;
  cabin.add(trim, new THREE.HemisphereLight(0xffefd4, 0x5b727d, 2.1));
  const light = new THREE.DirectionalLight(0xffe3b4, 2.15);
  light.position.set(-3, 5, 3);
  cabin.add(light);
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
  const warm = standard(0xd3945d);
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
  function panel(coords, depth, mat, z = 0) {
    const path = new THREE.Shape();
    coords.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)));
    path.closePath();
    return mesh(
      trim,
      new THREE.ExtrudeGeometry(path, {
        depth,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.007,
        bevelThickness: 0.014,
      }),
      mat,
      0,
      0,
      z,
    );
  }
  // Screen-relative anchors keep the same physical silhouette within the viewport
  // instead of clipping away both door mirrors on a narrow monitor.
  panel(
    [
      [-1.11, 1.09],
      [-1.11, 0.77],
      [-0.84, 0.9],
      [-0.42, 0.955],
      [0.42, 0.955],
      [0.84, 0.9],
      [1.11, 0.77],
      [1.11, 1.09],
    ],
    0.15,
    dark,
  );
  for (const s of [-1, 1]) {
    panel(
      [
        [s * 0.92, 1.07],
        [s * 0.84, 1.06],
        [s * 0.91, -0.18],
        [s * 0.97, -0.72],
        [s * 1.11, -0.81],
        [s * 1.03, -0.25],
      ],
      0.13,
      denim,
    );
    panel(
      [
        [s * 0.863, 1.04],
        [s * 0.847, 1.04],
        [s * 0.901, -0.27],
        [s * 0.99, -0.8],
        [s * 1.02, -0.82],
        [s * 0.915, -0.27],
      ],
      0.025,
      piping,
      0.14,
    );
    panel(
      [
        [s * 0.81, -0.46],
        [s * 0.98, -0.63],
        [s * 1.14, -0.75],
        [s * 0.94, -0.82],
        [s * 0.73, -0.47],
      ],
      0.11,
      black,
    );
  }
  const dash = [
    [-1.13, -1.18],
    [-1.13, -0.73],
    [-0.83, -0.66],
    [-0.42, -0.64],
    [0.04, -0.68],
    [0.49, -0.65],
    [0.87, -0.67],
    [1.13, -0.73],
    [1.13, -1.18],
  ];
  panel(dash, 0.2, dark);
  panel(
    dash.slice(1, -1).concat(
      dash
        .slice(1, -1)
        .reverse()
        .map(([x, y]) => [x, y - 0.065]),
    ),
    0.055,
    cream,
    0.2,
  );
  panel(
    [
      [-0.64, -0.98],
      [-0.61, -0.77],
      [-0.53, -0.69],
      [-0.25, -0.69],
      [-0.17, -0.78],
      [-0.15, -0.99],
    ],
    0.09,
    black,
    0.22,
  );
  for (const x of [0.44, 0.66]) {
    box(trim, 0.17, 0.11, 0.04, black, x, -0.84, 0.23);
    for (let i = -1; i <= 1; i++) box(trim, 0.145, 0.01, 0.013, blue, x, -0.84 + 0.027 * i, 0.26);
  }
  box(trim, 0.035, 0.037, 0.01, warm, 0.1, -0.84, 0.24);

  const column = new THREE.Group();
  column.position.set(-0.39, -0.8, 0.37);
  trim.add(column);
  const wheel = new THREE.Group();
  column.add(wheel);
  mesh(wheel, new THREE.TorusGeometry(0.28, 0.045, 10, 44), black);
  mesh(wheel, new THREE.TorusGeometry(0.284, 0.009, 6, 44), cream, 0, 0, 0.027);
  box(wheel, 0.49, 0.057, 0.035, denim, 0, 0, 0);
  box(wheel, 0.067, 0.24, 0.032, denim, 0, -0.13, 0);
  const cap = mesh(wheel, new THREE.CylinderGeometry(0.088, 0.068, 0.07, 20), blue);
  cap.rotation.x = Math.PI / 2;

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

  box(trim, 0.068, 0.2, 0.1, black, 0, 0.93, 0.1);
  const mirrors = mirrorSpecs.map((spec) => {
    const { x, y, w, h, side } = spec;
    const target = new THREE.WebGLRenderTarget(256, 128, {
      colorSpace: THREE.LinearSRGBColorSpace,
      generateMipmaps: false,
    });
    const reflection = new THREE.PerspectiveCamera(side ? 40 : 29, 2, 0.09, 112);
    if (side) reflection.layers.enable(mirrorCarLayer);
    mesh(trim, roundedGeometry(w + 0.061, h + 0.084, 0.064), black, x, y, 0.21);
    const rim = mesh(trim, roundedGeometry(w + 0.032, h + 0.046, 0.051), frame, x, y, 0.235);
    const glass = material(new THREE.MeshBasicMaterial({ map: target.texture, toneMapped: false }));
    mesh(trim, roundedGeometry(w, h, 0.047), glass, x, y, 0.244);
    return { ...spec, target, reflection, rim, glass };
  });

  const driverWheel = sideLook
    ? installDriverInterior(
        car,
        { dark, denim, cream, piping, blue, black, frame },
        { box, mesh, roundedGeometry },
        mirrors,
      )
    : wheel;
  let mirrorFrame;
  const ahead = new THREE.Vector3();
  const local = new THREE.Vector3();
  function place(eye, x, y, z, yaw, fall) {
    car.localToWorld(local.set(x, y, z));
    eye.position.copy(local);
    car.localToWorld(ahead.set(x + Math.sin(yaw) * 8, y - fall * 8, z - Math.cos(yaw) * 8));
    eye.lookAt(ahead);
  }

  const dimensions = new THREE.Vector2();
  return {
    draw(state, aspect, teach, look = 0, pitch = 0) {
      const tall = aspect < 0.88;
      const fov = sideLook ? driverVerticalFov(aspect) : tall ? 72 : aspect < 1.3 ? 58 : 48;
      if (camera.aspect !== aspect || camera.fov !== fov) {
        camera.aspect = aspect;
        camera.fov = fov;
        camera.updateProjectionMatrix();
        interiorEye.aspect = aspect;
        interiorEye.updateProjectionMatrix();
        const half = 3 * Math.tan((interiorEye.fov * DEG) / 2);
        trim.scale.set(half * aspect, half, 1);
        column.scale.x = Math.min(2.1, 1 / aspect);
        renderer.getDrawingBufferSize(dimensions);
        for (const { target, reflection, w, h, side } of mirrors) {
          const ratio = (aspect * w) / h;
          const slots = Math.min(320, Math.max(100, Math.round((dimensions.x * w) / 2)));
          target.setSize(slots, Math.min(196, Math.round(slots / ratio)));
          reflection.aspect = ratio;
          reflection.fov = Math.min(
            75,
            THREE.MathUtils.radToDeg(
              2 * Math.atan(Math.tan((side ? 22 : 15) * DEG) * Math.max(1, 1.9 / ratio)),
            ),
          );
          reflection.updateProjectionMatrix();
        }
      }
      if (sideLook) {
        place(
          camera,
          DRIVER_EYE.x,
          DRIVER_EYE.y,
          DRIVER_EYE.z,
          look,
          -Math.tan(DRIVER_REST_PITCH + pitch),
        );
      } else {
        place(camera, -0.37, 1.34, -0.55, 0, tall ? 0.13 : 0.1);
      }
      driverWheel.rotation.z = -state.steer * 1.55;
      const frameKey = sideLook
        ? [state.x, state.y, state.a, state.contact, state.steer, aspect].join(":")
        : null;
      if (!sideLook || mirrorFrame !== frameKey)
        for (const { side, target, reflection, rim } of mirrors) {
          const stage = state.side?.stage;
          rim.material =
            teach && ((side === 1 && stage <= 2) || (side === -1 && stage === 3)) ? hint : frame;
          place(
            reflection,
            side * 1.39,
            side ? 1.11 : 1.37,
            side ? -0.61 : 0.4,
            Math.PI - side * 0.34,
            side ? 0.26 : 0.11,
          );
          renderer.setRenderTarget(target);
          renderer.render(world, reflection);
        }
      mirrorFrame = frameKey;
      renderer.setRenderTarget(null);
      renderer.render(world, camera);
      if (sideLook) return;
      renderer.autoClear = false;
      try {
        renderer.clearDepth();
        renderer.render(cabin, interiorEye);
      } finally {
        renderer.autoClear = true;
      }
    },
    dispose() {
      for (const { target } of mirrors) target.dispose();
      for (const shape of shapes) shape.dispose();
      for (const mat of mats) mat.dispose();
    },
  };
}
