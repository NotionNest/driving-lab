import * as THREE from "three";
import Side from "../../domain/training/side.js";
import DriveCore from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import { courseGeometry, courseNames } from "./course-geometry.js";
import { createDrivingCamera } from "./driving-cameras.js";
import { SIDE_REPLAY_LOOK } from "./mirror-rig.js";
import { createSideProjection } from "./side-coordinates.js";

import { landmarkBoards } from "./course-landmarks.js";
import { createSideCockpit, mirrorCarLayer } from "./side-cockpit.js";

const { bay, cars, curb } = Side;
const plane = createSideProjection(bay.x + bay.w / 2, bay.y + bay.h / 2);
const ratio = 880 / 560;
const color = (tone, roughness = 0.72) =>
  new THREE.MeshStandardMaterial({ color: tone, roughness });

export function createCourseScene(
  host,
  onLost,
  { replay = false, view = "outside", course = "side", coaching = true } = {},
) {
  let activeView = view;
  const slope = course === "hill";
  const side = course === "side";
  const screen = document.createElement("canvas");
  screen.id = replay ? (view === "overview" ? "replay-map" : "replay-" + view) : "road";
  screen.setAttribute("role", "img");
  const context = screen.getContext("webgl2", { alpha: false, antialias: true });
  if (!context) throw new Error("WebGL 2 unavailable");

  const renderer = new THREE.WebGLRenderer({ canvas: screen, context, antialias: true });
  renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, 1.5));
  const sky = 0xa0c9cd;
  renderer.setClearColor(sky);
  const scene = new THREE.Scene();
  const fog = new THREE.Fog(sky, 51, 123);
  scene.fog = fog;
  const camera = new THREE.PerspectiveCamera(45, ratio, 0.1, 110);
  const overhead = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 160);
  overhead.up.set(0, 0, -1);
  const offset = new THREE.Vector3(11, 16, 19);
  const focus = new THREE.Vector3();
  const geometries = new Set();
  const materials = new Set();
  const textures = new Set();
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
  const asphalt = paint(0x53595a);
  const apron = paint(0x3f5149);
  const base = paint(0x827b67);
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
      box(root, width * 0.22, 0.1, 0.055, tail, sign * width * 0.32, 0.74, length * 0.5 + 0.02);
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

  const { x: left, y: top, w: span, h: depth } = DriveCore.boundary;
  let syncSlope = () => {};
  const gradeFollowers = [];
  if (!slope) floorRect(left, top, span, depth, asphalt);
  if (side) {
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
  } else {
    const { panels, lines } = courseGeometry(course, coaching);
    const slopes = [];
    function surface(points, indices, material, elevation) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          points.flatMap(([x, y]) => [plane.x(x), elevation, plane.z(y)]),
          3,
        ),
      );
      geo.setIndex(indices);
      geo.computeVertexNormals();
      if (slope) {
        const position = geo.getAttribute("position");
        slopes.push((grade) => {
          points.forEach(([x], i) =>
            position.setY(i, elevation + plane.length(Hill.height(x, grade))),
          );
          position.needsUpdate = true;
          geo.computeVertexNormals();
          geo.computeBoundingSphere();
        });
      }
      return mesh(scene, geo, material, 0, 0, 0);
    }
    function rectangle(x, y, w, h, material, elevation) {
      surface(
        [
          [x, y],
          [x + w, y],
          [x + w, y + h],
          [x, y + h],
        ],
        [0, 2, 1, 0, 3, 2],
        material,
        elevation,
      );
    }
    if (slope) {
      let lastGrade;
      for (const [a, b] of [
        [left, Hill.road.left],
        [Hill.road.left, Hill.road.right],
        [Hill.road.right, left + span],
      ])
        rectangle(a, top, b - a, depth, asphalt, 0.015);
      const q = Hill.road;
      for (const z of [top, top + depth]) {
        const topEdge = [];
        for (const x of [left, q.left, q.right, left + span]) topEdge.push([x, z]);
        for (let i = 1; i < topEdge.length; i++) {
          const [a, b] = [topEdge[i - 1], topEdge[i]];
          const skirt = box(
            scene,
            plane.length(b[0] - a[0]),
            1,
            0.07,
            apron,
            plane.x((a[0] + b[0]) / 2),
            -0.5,
            plane.z(z),
          );
          slopes.push((grade) => {
            const aY = plane.length(Hill.height(a[0], grade));
            const bY = plane.length(Hill.height(b[0], grade));
            const average = (aY + bY) / 2;
            skirt.scale.y = average + 0.03;
            skirt.position.y = average / 2;
            skirt.rotation.z = Math.atan2(bY - aY, plane.length(b[0] - a[0]));
          });
        }
      }
      syncSlope = (grade) => {
        if (grade === lastGrade) return;
        lastGrade = grade;
        for (const update of [...slopes, ...gradeFollowers]) update(grade);
      };
    }
    const fill = paint(0x404d4e);
    fill.side = THREE.DoubleSide;
    for (const panel of panels) {
      const polygon = panel.map(([x, z]) => new THREE.Vector2(x, z));
      surface(panel, THREE.ShapeUtils.triangulateShape(polygon, []).flat(), fill, 0.036);
    }
    const palette = { lime: 0xbde683, ivory: 0xd4ddcb, quiet: 0x8ea99d, amber: 0xe1ac6d };
    const outline = [
      [left, top],
      [left + span, top],
      [left + span, top + depth],
      [left, top + depth],
    ];
    outline.forEach((a, i) => lines.quiet.push([a, outline[(i + 1) % outline.length], 2.8]));
    for (const [color, segments] of Object.entries(lines)) {
      if (!segments.length) continue;
      const points = [];
      const indices = [];
      for (const [a, b, width] of segments) {
        const dx = b[0] - a[0],
          dz = b[1] - a[1];
        const half = width / (2 * Math.hypot(dx, dz));
        const offX = -dz * half,
          offY = dx * half;
        const k = points.length;
        points.push(
          [a[0] - offX, a[1] - offY],
          [b[0] - offX, b[1] - offY],
          [b[0] + offX, b[1] + offY],
          [a[0] + offX, a[1] + offY],
        );
        indices.push(k, k + 2, k + 1, k, k + 3, k + 2);
      }
      surface(points, indices, paint(palette[color]), 0.057);
    }
  }
  {
    // A low, quiet perimeter leaves the parking lines and reference cars easy to read.
    const wall = paint(0x9b997b);
    for (const { x, z, title, code, yaw } of landmarkBoards(course)) {
      const sign = new THREE.Group();
      sign.position.set(plane.x(x), 0, plane.z(z));
      if (slope)
        gradeFollowers.push((grade) => (sign.position.y = plane.length(Hill.height(x, grade))));
      sign.rotation.y = yaw;
      scene.add(sign);
      const backing = paint(0x243e49);
      box(sign, 1.95, 0.75, 0.09, backing, 0, 1.08, 0);
      for (const leg of [-0.75, 0.75]) box(sign, 0.08, 0.72, 0.09, wall, leg, 0.36, 0);
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="384" height="144" viewBox="0 0 384 144">
        <rect width="384" height="144" fill="#203944"/>
        <rect x="8" y="8" width="368" height="128" fill="none" stroke="#d8c59f" stroke-width="4"/>
        <text x="22" y="47" font-family="monospace" font-size="24" font-weight="700" fill="#dbc8a2">${code}</text>
        <text x="22" y="104" font-family="sans-serif" font-size="38" font-weight="700" fill="#dbc8a2">${title}</text>
      </svg>`;
      const texture = new THREE.TextureLoader().load(
        "data:image/svg+xml," + encodeURIComponent(svg),
        () => {
          if (!disposed) lastSignature = null;
        },
      );
      texture.colorSpace = THREE.SRGBColorSpace;
      textures.add(texture);
      const mat = new THREE.MeshBasicMaterial({ map: texture });
      materials.add(mat);
      mesh(sign, new THREE.PlaneGeometry(1.92, 0.72), mat, 0, 1.08, 0.046);
    }
    const pale = paint(0xb2ad91);
    const roof = paint(0x5d726d);
    const tree = paint(0x526e60);
    const distant = paint(0x637f7e);
    box(scene, 92, 0.9, 0.4, wall, 0, 0.4, -35);
    box(scene, 92, 0.9, 0.4, wall, 0, 0.4, 28);
    box(scene, 0.4, 0.9, 63, wall, 38, 0.4, -3.5);
    box(scene, 0.4, 0.9, 63, wall, -42, 0.4, -3.5);
    for (let i = 0; i < 12; i++) {
      const angle = i * (Math.PI / 6);
      const x = Math.cos(angle) * (58 + (i % 3) * 5);
      const z = Math.sin(angle) * (52 + (i % 4) * 4);
      const hill = mesh(scene, new THREE.SphereGeometry(10, 10, 6), distant, x, -2.1, z);
      hill.scale.set(2.3, 0.42 + (i % 4) * 0.1, 0.78);
    }
    for (let i = 0; i < 15; i++) {
      const x = -38 + i * 5.4;
      const z = i % 2 ? 28.9 : -36;
      box(scene, 0.2, 1.65, 0.2, wall, x, 0.82, z);
      mesh(scene, new THREE.DodecahedronGeometry(1.24 + (i % 3) * 0.24), tree, x, 2.13, z);
    }
    for (const [x, z] of [
      [44, -8],
      [-47, 12],
      [22, 32],
    ]) {
      box(scene, 8.2, 2.95, 4.5, pale, x, 1.44, z);
      box(scene, 8.45, 0.26, 4.7, roof, x, 3.02, z);
      for (let j = -1; j <= 1; j++)
        box(scene, 1.22, 0.76, 0.08, glass, x + j * 2.3, 1.76, z + 2.26);
    }
  }

  const { halfWidth, halfLength } = DriveCore.footprint;
  const car = vehicle(plane.length(2 * halfWidth), plane.length(2 * halfLength), bodyPaint, true);
  let hood;
  {
    // Reflections use the same moving geometry as the exterior view. Keep it
    // out of the forward and cabin-center cameras so it does not obstruct them.
    car.root.traverse((object) => object.layers.set(mirrorCarLayer));
    hood = new THREE.Group();
    scene.add(hood);
    const enamel = paint(0x6d8c54, 0.38);
    const hoodTop = box(hood, 2.22, 0.1, 1.27, enamel, 0, 0.76, -1.7);
    hoodTop.rotation.x = -0.075;
    const ridge = box(hood, 0.12, 0.025, 0.95, enamel, 0, 0.816, -1.72);
    ridge.rotation.x = hoodTop.rotation.x;
    hood.traverse((object) => object.layers.set(1));
  }
  const cabin = createSideCockpit(renderer, scene, car.root);
  camera.layers.enable(mirrorCarLayer);
  overhead.layers.enable(mirrorCarLayer);
  const aimDrivingCamera = createDrivingCamera(plane.length(halfLength), mirrorCarLayer);
  let pin = null;
  {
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
  let lastSignature = null;
  const maxTrail = 1800;
  const trailGeometry = new THREE.BufferGeometry();
  const trailCoordinates = new THREE.BufferAttribute(new Float32Array(maxTrail * 3), 3);
  trailCoordinates.setUsage(THREE.DynamicDrawUsage);
  trailGeometry.setAttribute("position", trailCoordinates);
  const trailMaterial = new THREE.LineBasicMaterial({ color: 0x79f3d1, depthTest: false });
  const trailLine = new THREE.Line(trailGeometry, trailMaterial);
  trailLine.frustumCulled = false;
  trailLine.renderOrder = 3;
  scene.add(trailLine);
  geometries.add(trailGeometry);
  materials.add(trailMaterial);
  const heightAt = (x, grade) => (slope ? plane.length(Hill.height(x, grade)) : 0);

  function setView(next) {
    activeView = next;
    lastSignature = null;
    screen.dataset.camera = next;
    delete screen.dataset.look;
    delete screen.dataset.lookPitch;
    screen.removeAttribute("data-looking");
    if (!replay && next === "cockpit")
      screen.setAttribute(
        "aria-description",
        "按住十字键左右或 J / L 看侧窗，也可按住鼠标右键拖动环顾。",
      );
    else screen.removeAttribute("aria-description");
    screen.setAttribute(
      "aria-label",
      replay
        ? next === "cockpit"
          ? "3D 驾驶舱回放：从驾驶座观察右侧后视镜"
          : next === "overview"
            ? "3D 俯视回放：青色为轨迹，橙圈为标记"
            : "3D 外部回放：练习车、参照车辆和橙色标记"
        : next === "cockpit"
          ? `${courseNames[course]} 3D 驾驶舱：前方视野与三面实时后视镜`
          : next === "overview"
            ? `${courseNames[course]} 3D 俯视：场地和车辆位置`
            : next === "bumper"
              ? `${courseNames[course]} 3D 保险杠视角：贴近路面的车头视野`
              : `${courseNames[course]} 3D 车尾跟随视角：整车与前方道路`,
    );
  }
  setView(view);

  const lost = () => onLost();
  screen.addEventListener("webglcontextlost", lost);
  host.append(screen);
  return {
    setView,
    draw(state, marker = null, immersive = false, teach = false, trail = [], look = 0, pitch = 0) {
      const { x, y, a, steer, contact } = state;
      if (disposed || host.clientWidth === 0) return;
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
      const grade = state.hill?.grade ?? 0;
      syncSlope(grade);
      const elevation = slope ? plane.length(Hill.height(x, grade)) : 0;
      const gradient = slope && x > Hill.road.left && x < Hill.road.right ? grade / 100 : 0;
      car.root.position.set(plane.x(x), elevation, plane.z(y));
      car.root.rotation.set(
        Math.atan(gradient * Math.sin(a)),
        plane.heading(a),
        Math.atan(gradient * Math.cos(a)),
        "YXZ",
      );
      const lastPoint = trail.at(-1);
      const signature = [
        activeView,
        !replay && activeView === "cockpit" ? look : 0,
        !replay && activeView === "cockpit" ? pitch : 0,
        width,
        height,
        x,
        y,
        a,
        steer,
        contact,
        state.side?.stage,
        teach,
        grade,
        marker?.x,
        marker?.y,
        trail.length,
        lastPoint,
      ];
      if (lastSignature && signature.every((value, i) => value === lastSignature[i])) return;
      lastSignature = signature;
      bodyPaint.color.setHex(contact ? 0xffa87c : 0xc6f478);
      for (const wheel of car.frontWheels) wheel.rotation.y = plane.heading(steer);
      const direct = activeView === "cockpit";
      const followsCar = activeView === "bumper" || activeView === "chase";
      scene.fog = direct || followsCar ? fog : null;
      renderer.setClearColor(direct || followsCar ? sky : 0x243331);
      pin.visible = !direct && Boolean(marker);
      if (pin.visible)
        pin.position.set(plane.x(marker.x), heightAt(marker.x, grade) + 0.14, plane.z(marker.y));
      trailLine.visible = !direct && trail.length > 1;
      if (trailLine.visible) {
        const count = Math.min(maxTrail, trail.length);
        for (let i = 0; i < count; i++) {
          const point = trail[trail.length - count + i];
          const x = point.x ?? point[0];
          const y = point.y ?? point[1];
          trailCoordinates.setXYZ(i, plane.x(x), heightAt(x, grade) + 0.13, plane.z(y));
        }
        trailCoordinates.needsUpdate = true;
        trailGeometry.setDrawRange(0, count);
      }
      if (direct) {
        hood.position.copy(car.root.position);
        hood.rotation.copy(car.root.rotation);
        if (!replay) {
          screen.dataset.look = ((look * 180) / Math.PI).toFixed(1);
          screen.dataset.lookPitch = ((pitch * 180) / Math.PI).toFixed(1);
          screen.toggleAttribute("data-looking", Math.abs(look) > 0.38 || pitch > 0.18);
        }
        cabin.draw(state, width / height, teach, replay && side ? SIDE_REPLAY_LOOK : look, pitch);
        return;
      }
      if (activeView === "overview") {
        const aspect = width / height;
        const halfZ = Math.max(
          plane.length(depth) / 2 + 2.0,
          (plane.length(span) / 2 + 2.0) / aspect,
        );
        overhead.left = -halfZ * aspect;
        overhead.right = halfZ * aspect;
        overhead.top = halfZ;
        overhead.bottom = -halfZ;
        overhead.updateProjectionMatrix();
        const x = plane.x(left + span / 2),
          z = plane.z(top + depth / 2);
        overhead.position.set(x, 96, z);
        overhead.lookAt(x, 0, z);
        renderer.render(scene, overhead);
        return;
      }
      if (followsCar) {
        renderer.render(scene, aimDrivingCamera(activeView, car.root, width / height));
        return;
      }
      // Only the side-parking replay uses this fixed framing around the bay.
      const xMix = THREE.MathUtils.clamp(car.root.position.x, -8, 12);
      const zMix = THREE.MathUtils.clamp(car.root.position.z, -10, 4);
      focus.set(
        car.root.position.x * 0.38 + xMix * 0.24 - 1.35,
        0.15,
        car.root.position.z * 0.42 + zMix * 0.19,
      );
      camera.position.copy(focus).add(offset);
      camera.lookAt(focus);
      renderer.render(scene, camera);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      screen.removeEventListener("webglcontextlost", lost);
      cabin?.dispose();
      for (const geometry of geometries) geometry.dispose();
      for (const material of materials) material.dispose();
      for (const texture of textures) texture.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      screen.remove();
    },
  };
}
