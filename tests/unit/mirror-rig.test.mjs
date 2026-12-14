import test from "node:test";
import assert from "node:assert/strict";
import { PerspectiveCamera, Vector3 } from "three";
import {
  DRIVER_EYE,
  DRIVER_REST_PITCH,
  driverVerticalFov,
} from "../../src/presentation/three/driver-view.js";
import { mirrorRig, SIDE_REPLAY_LOOK } from "../../src/presentation/three/mirror-rig.js";

function project(center, aspect, yaw) {
  const camera = new PerspectiveCamera(driverVerticalFov(aspect), aspect, 0.05, 155);
  camera.position.set(DRIVER_EYE.x, DRIVER_EYE.y, DRIVER_EYE.z);
  camera.lookAt(
    DRIVER_EYE.x + Math.sin(yaw) * 8,
    DRIVER_EYE.y + Math.tan(DRIVER_REST_PITCH) * 8,
    DRIVER_EYE.z - Math.cos(yaw) * 8,
  );
  camera.updateMatrixWorld();
  return new Vector3(center.x, center.y, center.z).project(camera);
}

test("外镜锚在前门窗沿外侧，反射视点随镜壳定义", () => {
  for (const side of [-1, 1]) {
    const { center, mount, eye } = mirrorRig(side);
    assert.equal(Math.sign(mount.x), side);
    assert.ok(Math.abs(center.x) > Math.abs(mount.x));
    assert.ok(mount.z > -1.2 && mount.y > 1 && mount.y < 1.08);
    assert.ok(center.y > mount.y && center.y < 1.2);
    assert.ok(Math.hypot(eye.x - center.x, eye.y - center.y, eye.z - center.z) < 0.1);
  }
});

test("宽屏正视不强塞右镜，环顾时两侧镜都在视口，侧方回放可看右镜", () => {
  for (const aspect of [16 / 9, 740 / 390, 21 / 9]) {
    const right = mirrorRig(1).center;
    assert.ok(project(right, aspect, 0).x > 1);
    for (const side of [-1, 1]) {
      const p = project(mirrorRig(side).center, aspect, (side * Math.PI) / 3);
      assert.ok(Math.abs(p.x) < 0.65 && Math.abs(p.y) < 0.65);
    }
    const replay = project(right, aspect, SIDE_REPLAY_LOOK);
    assert.ok(Math.abs(replay.x) < 0.65 && Math.abs(replay.y) < 0.65);
  }
});
