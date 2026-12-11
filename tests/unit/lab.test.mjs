import assert from "node:assert/strict";
import L from "../../src/domain/lab/model.js";
import M from "../../src/domain/vehicle/manual.js";
import { test } from "node:test";

test("车辆实验的几何和动力学对照", () => {
  const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, `${a} ≠ ${b}`);
  const a = L.circle(18, 2.7),
    b = L.circle(34, 2.7);
  assert.ok(a.R > b.R);
  assert.ok(a.ri < a.fi && b.ri < b.fi);
  assert.ok(L.circle(27, 3.3).R > L.circle(27, 2.3).R);
  for (const t of [0, 1, 4, 13]) {
    const p = L.pose(a, t);
    const r = ([x, y]) => Math.hypot(x, y - a.R);
    near(r(p.rear), a.R);
    near(r(p.insideRear), a.ri);
    near(r(p.insideFront), a.fi);
    near(Math.hypot(p.front[0] - p.rear[0], p.front[1] - p.rear[1]), 2.7);
  }
  const x = L.stop(30, 0.8, 1),
    y = L.stop(60, 0.8, 1),
    z = L.stop(30, 0.4, 1);
  near(y.r / x.r, 2);
  near(y.b / x.b, 4);
  near(z.b / x.b, 2);
  near(L.stopAt(x, 0).speed, 30);
  near(L.stopAt(x, 1).x, x.r);
  near(L.stopAt(x, 20).x, x.total);
  near(L.stopAt(x, 20).speed, 0);
  assert.equal(L.stopAt(x, 20).phase, "已停稳");
  const good = L.clutch(M, 0.45, 0.44),
    stall = L.clutch(M, 0, 0),
    open = L.clutch(M, 0.4, 1);
  assert.ok(good.at(-1).on && good.at(-1).speed > 0);
  assert.equal(stall.at(-1).on, false);
  assert.equal(stall.at(-1).stalls, 1);
  assert.equal(open.at(-1).speed, 0);
  assert.ok(open.at(-1).rpm > 850);
});
