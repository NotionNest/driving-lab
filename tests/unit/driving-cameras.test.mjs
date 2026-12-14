import test from "node:test";
import assert from "node:assert/strict";
import { Group, Vector3 } from "three";
import { createDrivingCamera } from "../../src/presentation/three/driving-cameras.js";

test("保险杠镜头跟随车头和坡度、隐藏本车；车尾镜头保持水平且包括整车", () => {
  const aim = createDrivingCamera(2, 3);
  const car = new Group();
  car.position.set(12, 1.2, 5);
  car.rotation.set(0.09, Math.PI / 2, 0, "YXZ");
  const front = aim("bumper", car, 16 / 9);
  const expected = car.localToWorld(new Vector3(0, 0.62, -2.1));
  assert.ok(front.position.distanceTo(expected) < 1e-9);
  assert.equal(front.layers.isEnabled(3), false);
  assert.ok(front.getWorldDirection(new Vector3()).x < -0.98);

  const trailing = aim("chase", car, 16 / 9);
  assert.ok(Math.abs(trailing.position.x - 18.7) < 1e-9);
  assert.ok(Math.abs(trailing.position.y - 5.3) < 1e-9);
  assert.ok(Math.abs(trailing.position.z - 5) < 1e-9);
  assert.equal(trailing.layers.isEnabled(3), true);
  assert.ok(trailing.getWorldDirection(new Vector3()).x < -0.92);
  assert.deepEqual(trailing.up.toArray(), [0, 1, 0]);
});

test("窄屏扩大垂直视野，恢复宽屏时重设投影；返到保险杠不留本车图层", () => {
  const aim = createDrivingCamera(2, 3);
  const car = new Group();
  const wide = aim("chase", car, 16 / 9).fov;
  assert.ok(aim("chase", car, 0.8).fov > wide);
  assert.equal(aim("chase", car, 16 / 9).fov, wide);
  assert.equal(aim("bumper", car, 16 / 9).layers.isEnabled(3), false);
});
