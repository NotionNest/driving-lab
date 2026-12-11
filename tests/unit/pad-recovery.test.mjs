import assert from "node:assert/strict";
import { test } from "node:test";
import { createPadRecovery, isNeutral } from "../../src/domain/input/pad-recovery.ts";
import { readPad } from "../../src/domain/input/gamepad.ts";

const rest = readPad();
const throttle = { ...rest, gas: 0.8 };
const gear = { ...rest, shift: true };

test("从未驾驶的手柄断连不暂停；用过的设备断连或更换会暂停", () => {
  const gate = createPadRecovery();
  gate.observe("A", rest);
  gate.observe(null, rest);
  assert.equal(gate.isPaused(), false);
  gate.observe("A", throttle);
  gate.observe("A", rest);
  assert.equal(gate.observe("B", gear), false);
  assert.equal(gate.isPaused(), true);
  assert.equal(gate.resumeWithPad(), false);
  assert.equal(gate.observe("B", rest), false);
  assert.equal(gate.canResumeWithPad(), true);
  assert.equal(gate.resumeWithPad(), true);
  assert.equal(gate.observe("B", gear), true);
});

test("键盘继续后不接收重连手柄的旧输入，直到全部松开", () => {
  const gate = createPadRecovery();
  gate.observe("A", throttle);
  gate.observe(null, rest);
  assert.equal(gate.resumeWithKeyboard(), true);
  assert.equal(gate.observe(null, rest), false);
  assert.equal(gate.observe("A", throttle), false);
  assert.equal(gate.observe("A", gear), false);
  gate.reset();
  assert.equal(gate.observe("A", gear), false);
  assert.equal(gate.observe("A", rest), true);
  assert.equal(gate.observe("A", throttle), true);
  gate.reset();
  gate.observe(null, rest);
  assert.equal(gate.isPaused(), false);
});

test("松开确认覆盖方向、踏板和所有离散功能键", () => {
  assert.equal(isNeutral(rest), true);
  for (const [key, value] of Object.entries(rest)) {
    assert.equal(isNeutral({ ...rest, [key]: typeof value === "number" ? 0.5 : true }), false, key);
  }
});

test("断连事件能捕捉两次采样之间的掉线，结算后替换设备不会误触下一项", () => {
  const gate = createPadRecovery();
  gate.observe("A", throttle);
  gate.deviceLost("B");
  assert.equal(gate.isPaused(), false);
  gate.deviceLost("A");
  assert.equal(gate.observe("A", rest), false);
  assert.equal(gate.isPaused(), true);
  assert.equal(gate.resumeWithPad(), true);
  assert.equal(gate.observe("B", gear, false), false);
  assert.equal(gate.isPaused(), false);
  assert.equal(gate.observe("B", rest, false), true);
  assert.equal(gate.observe("B", gear, false), true);
});
