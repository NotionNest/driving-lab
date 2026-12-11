import assert from "node:assert/strict";
import { test } from "node:test";
import { DEFAULT_PROFILE, normalizeProfile } from "../../src/domain/input/calibration.ts";
import { readPad } from "../../src/domain/input/gamepad.ts";
import { pollController } from "../../src/platform/browser/gamepad.ts";

const sample = (steer, clutch, buttons = {}) => ({
  axes: [steer, 0, 0, clutch],
  buttons: Array.from({ length: 17 }, (_, i) => ({ value: buttons[i] ?? 0 })),
});

test("曲线保留零与满量程，转向对称，灵敏度只改变中间行程", () => {
  const soft = { ...DEFAULT_PROFILE, steering: 50, clutch: 50 };
  const sharp = { ...DEFAULT_PROFILE, steering: 150, clutch: 150 };
  assert.equal(readPad(sample(-0.12, 0.12), soft).steer, 0);
  assert.equal(readPad(sample(0.4, 0), { ...sharp, deadzone: 40 }).steer, 0);
  for (const profile of [soft, DEFAULT_PROFILE, sharp]) {
    const center = readPad(sample(0.6, 0.6), profile);
    assert.equal(readPad(sample(-0.6, 0.6), profile).steer, -center.steer);
    assert.equal(readPad(sample(-1, 1), profile).steer, -1);
    assert.equal(readPad(sample(1, 1), profile).steer, 1);
    assert.equal(readPad(sample(1, 1), profile).clutch, 1);
  }
  assert.ok(readPad(sample(0.6, 0.6), sharp).steer > readPad(sample(0.6, 0.6), soft).steer);
  assert.ok(readPad(sample(0.6, 0.6), sharp).clutch > readPad(sample(0.6, 0.6), soft).clutch);
});

test("默认手感、扳机和 LB 不因校准改变，坏输入回到安全值", () => {
  const baseline = readPad(sample(0.5, 0.5, { 6: 0.2, 7: 0.6, 2: 1 }));
  assert.equal(baseline.steer, (0.5 - 0.12) / 0.88);
  assert.equal(baseline.clutch, baseline.steer);
  assert.equal(baseline.shift, true);
  const tuned = readPad(sample(Infinity, NaN, { 4: 1, 6: 0.2, 7: 0.6 }), {
    ...DEFAULT_PROFILE,
    clutch: 50,
  });
  assert.equal(tuned.steer, 0);
  assert.equal(tuned.clutch, 1);
  assert.equal(tuned.brake, 0.2);
  assert.equal(tuned.gas, 0.6);
  assert.equal(readPad(null).clutch, 0);
});

test("本地配置归一化并拒绝无效值", () => {
  assert.deepEqual(normalizeProfile(null), DEFAULT_PROFILE);
  assert.deepEqual(normalizeProfile({ deadzone: 99, steering: "150", clutch: NaN }), {
    deadzone: 40,
    steering: 100,
    clutch: 100,
  });
  assert.deepEqual(normalizeProfile({ deadzone: -1, steering: 53.8, clutch: 20 }), {
    deadzone: 0,
    steering: 54,
    clutch: 50,
  });
});

test("非标准映射和 API 异常不向车辆传入输入", () => {
  const unsupported = { ...sample(1, 1, { 7: 1 }), connected: true, mapping: "" };
  const supported = { ...sample(0, 0, { 7: 1 }), connected: true, mapping: "standard" };
  const poll = (...pads) => pollController({ getGamepads: () => pads });
  assert.equal(poll(null).status, "waiting");
  assert.equal(poll(unsupported).status, "unsupported");
  assert.equal(poll(unsupported).pad.gas, 0);
  assert.equal(poll(unsupported, supported).pad.gas, 1);
  assert.equal(
    pollController({
      getGamepads() {
        throw new Error();
      },
    }).status,
    "unavailable",
  );
});
