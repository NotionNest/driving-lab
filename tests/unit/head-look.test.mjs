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
