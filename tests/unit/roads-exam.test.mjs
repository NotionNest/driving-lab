import assert from "node:assert/strict";
import E from "../../src/domain/vehicle/simulation.js";
import R from "../../src/domain/training/roads.js";
import * as X from "../../src/domain/training/exam.ts";
import { test } from "node:test";

test("曲线、直角和考试结算", () => {
  const diff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function drive(mode, wrong = false) {
    const s = R.init(E.start("free"), mode);
    for (let i = 0; i < 4000 && !s.road.done; i++) {
      const t = s.x + 58;
      const a = Math.atan2(t - s.x, s.y - R.curveY(t));
      const steer = wrong
        ? 0
        : mode === "curve"
          ? Math.max(-1, Math.min(1, diff(a, s.a) * 2.5))
          : s.x >= 373 && s.a < Math.PI - 0.1
            ? 1
            : 0;
      E.step(s, { steer, gas: 0.7, brake: 0 }, 1 / 120, false);
    }
    return s;
  }
  for (const mode of ["curve", "corner"]) {
    const s = drive(mode);
    assert.deepEqual(R.result(s), {
      pass: true,
      done: true,
      ordered: true,
      facing: true,
      hits: 0,
      first: null,
    });
    assert.ok(s.road.path.length > 20);
  }
  const miss = drive("curve", true);
  assert.equal(R.result(miss).pass, false);
  assert.ok(miss.hits > 0);
  assert.ok(miss.road.first.time > 0);
  const miss2 = drive("corner", true);
  assert.equal(R.result(miss2).done, false);
  assert.ok(miss2.road.first);
  const x = X.create();
  assert.equal(X.next(x), false);
  assert.equal(X.record(x, "side", true, "wrong", 1), false);
  for (const [i, course] of X.courses.entries()) {
    assert.deepEqual(X.current(x), course);
    assert.equal(X.record(x, course.id, i !== 1, "detail", i + 1), true);
    assert.equal(X.record(x, course.id, true, "duplicate", 99), false);
    assert.equal(X.next(x), true);
  }
  assert.equal(x.screen, "summary");
  assert.equal(X.current(x), null);
  assert.equal(X.next(x), false);
  assert.equal(x.results.length, 5);
  assert.equal(x.results.filter((r) => r.pass).length, 4);
  assert.equal(
    x.results.reduce((a, b) => a + b.time, 0),
    15,
  );
});
