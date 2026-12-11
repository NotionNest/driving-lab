import assert from "node:assert/strict";
import { test } from "node:test";
import { createSimulationClock, STEP_SECONDS } from "../../src/application/game/clock.ts";
import Simulation from "../../src/domain/vehicle/simulation.js";

test("相同输入在 30、60、120 Hz 渲染下得到相同模拟结果", () => {
  function drive(hz) {
    const clock = createSimulationClock();
    const car = Simulation.start("free");
    for (let frame = 0; frame < hz * 2; frame++) {
      clock.advance(1 / hz, (dt) => {
        assert.equal(dt, STEP_SECONDS);
        Simulation.step(car, { steer: 0.25, gas: 0.4, brake: 0 }, dt, false);
      });
    }
    return car;
  }
  assert.deepEqual(drive(30), drive(120));
  assert.deepEqual(drive(60), drive(120));
});

test("挂起或卡顿不补跑全部墙钟时间，换关时丢弃零头", () => {
  const clock = createSimulationClock();
  assert.equal(
    clock.advance(90, () => {}),
    6,
  );
  assert.equal(
    clock.advance(NaN, () => {}),
    0,
  );
  assert.equal(
    clock.advance(-1, () => {}),
    0,
  );
  assert.equal(
    clock.advance(STEP_SECONDS / 2, () => {}),
    0,
  );
  clock.reset();
  assert.equal(
    clock.advance(STEP_SECONDS / 2, () => {}),
    0,
  );
});
