import assert from "node:assert/strict";
import E from "../../src/domain/vehicle/simulation.js";
import M from "../../src/domain/vehicle/manual.js";
import H from "../../src/domain/training/hill.js";
import { test } from "node:test";

test("坡道起步、坡度和溜车判定", () => {
  const run = (s, t, u = {}) => {
    for (let i = 0; i < Math.round(t * 120); i++)
      E.step(s, { gas: 0, brake: 0, steer: 0, clutch: 0, ...u }, 1 / 120, false);
  };
  const start = (g) => H.init(M.init(E.start("free")), g);
  const a = start(8);
  run(a, 2);
  assert.equal(a.x, H.road.start);
  assert.equal(a.hill.rollback, 0);
  H.toggle(a);
  run(a, 1.2);
  assert.ok(a.x < H.road.start && H.result(a).rolled);
  assert.equal(a.hill.controlled, false);
  H.toggle(a);
  run(a, 0.25);
  assert.equal(a.v, 0);
  const after = a.x;
  run(a, 1);
  assert.equal(a.x, after);
  const b = start(8);
  H.toggle(b);
  run(b, 1.2, { brake: 1 });
  assert.equal(b.x, H.road.start);
  const low = start(5),
    high = start(12);
  H.toggle(low);
  H.toggle(high);
  run(low, 1);
  run(high, 1);
  assert.ok(high.hill.rollback > low.hill.rollback * 2);
  for (const g of H.allowed) {
    const s = start(g);
    run(s, 0.25, { clutch: 1 });
    assert.equal(M.shift(s, 1), null);
    run(s, 0.8, { clutch: 0.44, gas: 0.61 });
    assert.equal(s.v, 0);
    assert.equal(s.hill.ready, true);
    H.toggle(s);
    run(s, 0.38, { clutch: 0.44, gas: 0.61 });
    assert.ok(s.v > 0);
    run(s, 6.2, { gas: 0.61 });
    assert.ok(s.hill.finished);
    assert.equal(H.result(s).pass, true);
    assert.equal(s.hill.rollback, 0);
    assert.equal(s.manual.stalls, 0);
  }
  const fail = start(8);
  H.toggle(fail);
  run(fail, 1.2);
  H.toggle(fail);
  run(fail, 0.3, { clutch: 1 });
  assert.equal(M.shift(fail, 1), null);
  run(fail, 0.8, { clutch: 0.44, gas: 0.65 });
  H.toggle(fail);
  run(fail, 6.5, { gas: 0.65 });
  assert.ok(fail.hill.finished);
  assert.equal(H.result(fail).pass, false);
  assert.ok(H.result(fail).rolled);
  const buttons = Array.from({ length: 17 }, () => ({ value: 0 }));
  buttons[13].value = 1;
  assert.equal(E.readPad({ buttons }).hand, true);
});
