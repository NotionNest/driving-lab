import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceHeadLook, SIDE_LOOK_LIMIT } from "../../src/application/game/head-look.ts";
import { readPad } from "../../src/domain/input/gamepad.ts";
import { isNeutral } from "../../src/domain/input/pad-recovery.ts";

test("转头渐进、限制在 60°，松开回到正中", () => {
  let yaw = advanceHeadLook(0, -1, 1 / 60);
  assert.ok(yaw < 0 && yaw > -SIDE_LOOK_LIMIT);
  for (let i = 0; i < 50; i++) yaw = advanceHeadLook(yaw, -1, 1 / 60);
  assert.equal(yaw, -SIDE_LOOK_LIMIT);
  for (let i = 0; i < 70; i++) yaw = advanceHeadLook(yaw, 1, 1 / 60);
  assert.equal(yaw, SIDE_LOOK_LIMIT);
  for (let i = 0; i < 70; i++) yaw = advanceHeadLook(yaw, 0, 1 / 60);
  assert.equal(yaw, 0);
});

test("十字键快看不改转向或右摇杆离合，快看未回中不能恢复驾驶", () => {
  const buttons = Array.from({ length: 17 }, () => ({ value: 0 }));
  buttons[15].value = 1;
  const pad = readPad({ axes: [0, 0, 0, 0.6], buttons });
  assert.equal(pad.look, 1);
  assert.equal(pad.steer, 0);
  assert.equal(pad.clutch, readPad({ axes: [0, 0, 0, 0.6] }).clutch);
  assert.equal(isNeutral(readPad({ buttons })), false);
  buttons[14].value = 1;
  assert.equal(readPad({ buttons }).look, 0);
});

test("宽屏不因比例变大把镜头拉成超广角；窄屏有合理上下界", async () => {
  const { driverVerticalFov, DRIVER_EYE } =
    await import("../../src/presentation/three/driver-view.js");
  assert.ok(DRIVER_EYE.z > -0.3);
  const horizontal = (aspect) =>
    2 * Math.atan(Math.tan((driverVerticalFov(aspect) * Math.PI) / 360) * aspect);
  assert.ok(Math.abs(horizontal(16 / 9) - horizontal(1911 / 924)) < 1e-8);
  assert.ok(driverVerticalFov(740 / 390) < 61);
  assert.equal(driverVerticalFov(390 / 844), 72);
});
