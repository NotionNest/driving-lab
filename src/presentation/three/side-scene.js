import * as THREE from "three";
import Side from "../../domain/training/side.js";
import DriveCore from "../../domain/vehicle/simulation.js";
import { createSideProjection } from "./side-coordinates.js";

const { bay, cars, curb } = Side;
const plane = createSideProjection(bay.x + bay.w / 2, bay.y + bay.h / 2);
const ratio = 880 / 560;
const color = (tone, roughness = 0.72) =>
  new THREE.MeshStandardMaterial({ color: tone, roughness });

export function createSideScene(host, onLost, { replay = false } = {}) {
  const screen = document.createElement("canvas");
  screen.setAttribute("role", "img");
  screen.setAttribute(
    "aria-label",
    replay
      ? "3D 外部回放：练习车、参照车辆和橙色标记"
      : "侧方停车 3D 外部视角：绿色练习车、两辆参照车和车位",
  );
  const context = screen.getContext("webgl2", { alpha: false, antialias: true });
  if (!context) throw new Error("WebGL 2 unavailable");

  const renderer = new THREE.WebGLRenderer({ canvas: screen, context, antialias: true });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  renderer.setClearColor(0x243331);
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x243331, 34, 90);
  const camera = new THREE.PerspectiveCamera(45, ratio, 0.1, 110);
  const offset = new THREE.Vector3(11, 16, 19);
  const focus = new THREE.Vector3();
  const geometries = new Set();
  const materials = new Set();
  const paint = (tone, roughness) => {
    const material = color(tone, roughness);
    materials.add(material);
    return material;
  };
  const rubber = paint(0x101817);
  const glass = paint(0x264549, 0.34);
  const chrome = paint(0x93a9a5);
  const dark = paint(0x19302f);
  const lamps = paint(0xf0f5d9);
  const tail = paint(0xed6e55);
  const trim = paint(0x5e7668);
  const curbTop = paint(0xa48e6e);
  const white = paint(0xa4b9ad);
  const painted = paint(0xb1dc73);
  const asphalt = paint(0x303f3e);
  const apron = paint(0x3f5149);
  const base = paint(0x172625);
  const bodyPaint = paint(0xc6f478, 0.43);
  const parking = paint(0x425447);
  const shadowMaterial = new THREE.MeshBasicMaterial({
    color: 0x101a19,
    opacity: 0.4,
    transparent: true,
    depthWrite: false,
  });
  materials.add(shadowMaterial);

  function mesh(parent, geometry, material, x, y, z) {
    geometries.add(geometry);
    const m = new THREE.Mesh(geometry, material);
    m.position.set(x, y, z);
    parent.add(m);
    return m;
  }
  function box(parent, w, h, d, material, x, y, z) {
    return mesh(parent, new THREE.BoxGeometry(w, h, d), material, x, y, z);
  }

  function floorRect(x, z, w, d, material, elevation = 0.016) {
    return box(
      scene,
      plane.length(w),
      0.022,
      plane.length(d),
      material,
      plane.x(x + w / 2),
      elevation,
      plane.z(z + d / 2),
    );
  }
  function vehicle(width, length, material, player = false) {
    const root = new THREE.Group();
    scene.add(root);
    const shadow = mesh(
      root,
      new THREE.PlaneGeometry(width * 1.06, length * 1.04),
      shadowMaterial,
      0,
      0.028,
      0,
    );
    shadow.rotation.x = -Math.PI / 2;
    box(root, width * 0.88, 0.33, length * 0.96, dark, 0, 0.31, 0);
    box(root, width, 0.52, length, material, 0, 0.61, 0);
    box(root, width * 0.91, 0.12, length * 0.92, material, 0, 0.92, 0);
    box(root, width * 0.79, 0.44, length * 0.51, glass, 0, 1.13, length * 0.015);
    box(root, width * 0.75, 0.105, length * 0.35, material, 0, 1.4, length * 0.02);
    box(root, width * 0.105, 0.15, length * 0.61, material, 0, 0.79, 0);
    const frontWheels = [];
    for (const sign of [-1, 1]) {
      box(root, width * 0.26, 0.105, 0.055, lamps, sign * width * 0.3, 0.78, -length * 0.5 + 0.03);
      box(root, width * 0.22, 0.1, 0.055, tail, sign * width * 0.32, 0.74, length * 0.5 - 0.03);
      for (const front of [true, false]) {
        const pivot = new THREE.Group();
        root.add(pivot);
        pivot.position.set(sign * (width / 2 - 0.14), 0.29, (front ? -1 : 1) * length * 0.31);
        if (front) frontWheels.push(pivot);
        const wheel = mesh(
          pivot,
          new THREE.CylinderGeometry(0.29, 0.29, 0.24, 18),
          rubber,
          0,
          0,
          0,
        );
        wheel.rotation.z = Math.PI / 2;
        const rim = mesh(
          pivot,
          new THREE.CylinderGeometry(0.17, 0.17, 0.018, 12),
          chrome,
          sign * 0.126,
          0,
          0,
        );
        rim.rotation.z = Math.PI / 2;
      }
    }
    if (player) {
      box(root, width * 0.24, 0.012, length * 0.12, dark, 0, 1.46, -length * 0.055);
      box(root, width * 0.09, 0.016, length * 0.09, lamps, 0, 1.47, -length * 0.055);
    }
    return { root, frontWheels };
  }

  scene.add(new THREE.HemisphereLight(0xe0f8f1, 0x586151, 2.35));
  const sun = new THREE.DirectionalLight(0xffe6bb, 2.05);
  sun.position.set(-14, 22, 12);
  scene.add(sun);
  box(scene, 130, 0.24, 120, base, 0, -0.22, 0);
  floorRect(30, 45, 820, 483, asphalt);
  floorRect(30, curb, 820, 114, apron, 0.036);
  floorRect(30, curb, 820, 5, curbTop, 0.084);
  floorRect(bay.x, bay.y, bay.w, bay.h, parking, 0.024);
  floorRect(bay.x, bay.y, 2.6, bay.h, painted, 0.052);
  floorRect(bay.x + bay.w - 2.6, bay.y, 2.6, bay.h, painted, 0.052);
  floorRect(bay.x, bay.y + bay.h - 2.6, bay.w, 2.6, painted, 0.052);
  for (let x = bay.x; x + 8 < bay.x + bay.w; x += 17) floorRect(x, bay.y, 8, 2.2, painted, 0.052);
  for (let x = 45; x < 820; x += 48) floorRect(x, 192, 23, 2.6, white, 0.046);
  for (const y of [57, 514]) floorRect(33, y, 813, 2.3, trim, 0.045);
  for (let x = 50; x <= 810; x += 46) {
    box(scene, 0.21, 0.34, 0.35, trim, plane.x(x), 0.22, plane.z(430));
    floorRect(x, 456, 20, 2, white, 0.054);
  }
  for (const parked of cars) {
    const { root } = vehicle(plane.length(parked.h), plane.length(parked.w), paint(parked.color));
    root.position.set(plane.x(parked.x + parked.w / 2), 0, plane.z(parked.y + parked.h / 2));
    root.rotation.y = plane.heading(Math.PI / 2);
  }

  const { halfWidth, halfLength } = DriveCore.footprint;
  const car = vehicle(plane.length(2 * halfWidth), plane.length(2 * halfLength), bodyPaint, true);
  let pin = null;
  if (replay) {
    pin = new THREE.Group();
    scene.add(pin);
    const ring = (inside, outside, color, order) => {
      const material = new THREE.MeshBasicMaterial({
        color,
        depthTest: false,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      materials.add(material);
      const band = mesh(pin, new THREE.RingGeometry(inside, outside, 28), material, 0, 0, 0);
      band.rotation.x = -Math.PI / 2;
      band.renderOrder = order;
    };
    ring(0.35, 0.82, 0x271a15, 5);
    ring(0.46, 0.71, 0xffba74, 6);
    pin.visible = false;
  }
  let lastWidth = 0;
  let lastHeight = 0;
  let disposed = false;

  screen.addEventListener("webglcontextlost", onLost);
  host.append(screen);
  return {
    draw({ x, y, a, steer, contact }, marker = null, immersive = false) {
      if (disposed) return;
      const width = Math.max(1, Math.min(immersive ? 1920 : 1100, host.clientWidth));
      const height = immersive
        ? Math.max(1, Math.round((host.clientHeight * width) / Math.max(1, host.clientWidth)))
        : Math.round(width / ratio);
      if (lastWidth !== width || lastHeight !== height) {
        renderer.setSize(width, height, false);
        camera.aspect = width / Math.max(1, height);
        camera.fov =
          immersive && camera.aspect < ratio
            ? Math.min(
                105,
                THREE.MathUtils.radToDeg(
                  2 * Math.atan((Math.tan(Math.PI / 8) * ratio) / camera.aspect),
                ),
              )
            : 45;
        camera.updateProjectionMatrix();
        lastWidth = width;
        lastHeight = height;
      }
      car.root.position.set(plane.x(x), 0, plane.z(y));
      car.root.rotation.y = plane.heading(a);
      bodyPaint.color.setHex(contact ? 0xffa87c : 0xc6f478);
      for (const wheel of car.frontWheels) wheel.rotation.y = plane.heading(steer);
      // Keep the parking bay in frame around the useful part of the maneuver.
      const xMix = THREE.MathUtils.clamp(car.root.position.x, -8, 12);
      const zMix = THREE.MathUtils.clamp(car.root.position.z, -10, 4);
      focus.set(
        car.root.position.x * 0.38 + xMix * 0.24 - 1.35,
        0.15,
        car.root.position.z * 0.42 + zMix * 0.19,
      );
      camera.position.copy(focus).add(offset);
      camera.lookAt(focus);
      if (pin) {
        pin.visible = Boolean(marker);
        if (marker) pin.position.set(plane.x(marker.x), 0.14, plane.z(marker.y));
      }
      renderer.render(scene, camera);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      screen.removeEventListener("webglcontextlost", onLost);
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      screen.remove();
    },
  };
}
