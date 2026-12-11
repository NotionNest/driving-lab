import assert from "node:assert/strict";
import E from "../../src/domain/vehicle/simulation.js";
import S from "../../src/domain/training/side.js";
import { test } from "node:test";

test("侧方停车与碰撞记录", () => {
  const init = () => {
    const s = S.init(E.start("free"));
    s.gear = "R";
    return s;
  };
  const until = (s, fn, u, safety = 17) => {
    for (let n = 0; n < safety * 120 && !fn(); n++)
      E.step(s, { steer: 0, gas: 0, brake: 0, ...u }, 1 / 120, false);
  };
  const s = init();
  assert.equal(S.score(s, E.shape(s)).pass, false);
  until(s, () => s.side.stage >= 2, { gas: 0.65, steer: 1 });
  assert.equal(s.side.stage, 2);
  until(s, () => s.side.stage >= 3, { gas: 0.65 });
  assert.equal(s.side.stage, 3);
  until(s, () => S.angle(s.a) > -0.06, { gas: 0.65, steer: -1 });
  assert.equal(s.side.stage, 4);
  assert.equal(S.score(s, E.shape(s)).stopped, false);
  until(s, () => s.v === 0, { brake: 1 });
  assert.equal(S.score(s, E.shape(s)).pass, true);
  assert.ok(s.side.trail.length > 12);
  const bad = init();
  until(bad, () => bad.hits > 0, { gas: 0.65, steer: 1 });
  assert.equal(bad.side.events[0].reason, "碰到前车");
  assert.equal(bad.side.events[0].stage, 2);
  assert.equal(S.score(bad, E.shape(bad)).pass, false);
  const curb = init();
  until(curb, () => curb.side.events.some((e) => e.reason === "压到路沿线"), {
    gas: 0.65,
    steer: 0.7,
  });
  assert.equal(curb.side.events[0].reason, "压到路沿线");
  const crooked = init();
  crooked.x = 430;
  crooked.y = 365;
  crooked.a = Math.PI / 2 - 0.26;
  assert.equal(S.score(crooked, E.shape(crooked)).inside, true);
  assert.equal(S.score(crooked, E.shape(crooked)).neat, false);
});
