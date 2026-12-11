import assert from "node:assert/strict";
import { test } from "node:test";
import DriveCore from "../../src/domain/vehicle/simulation.js";
import Side from "../../src/domain/training/side.js";
import {
  evaluateSideDrill,
  recommendSideDrill,
  SIDE_DRILLS,
} from "../../src/domain/training/side-drill.js";

const failure = { pass: false, stopped: true, inside: false, neat: false, events: [] };
const withHit = (...reason) => ({ ...failure, events: reason.map((reason) => ({ reason })) });

test("侧方失败优先匹配首个失误，否则区分未入位和平行问题", () => {
  assert.equal(recommendSideDrill(withHit("碰到前车", "压到路沿线")), SIDE_DRILLS.turn);
  assert.equal(recommendSideDrill(withHit("压到路沿线", "碰到前车")), SIDE_DRILLS.curb);
  assert.equal(recommendSideDrill(withHit("碰到后车")), SIDE_DRILLS.rear);
  assert.equal(recommendSideDrill(failure), SIDE_DRILLS.entry);
  assert.equal(recommendSideDrill({ ...failure, inside: true }), SIDE_DRILLS.align);
  assert.equal(recommendSideDrill({ ...failure, stopped: false }), null);
  assert.equal(recommendSideDrill({ ...failure, pass: true }), null);
});

test("练入位斜角必须回正、停稳且无接触，不要求整车入框", () => {
  const state = Side.init(DriveCore.start("side"));
  state.side.stage = 2;
  state.steer = 0.2;
  state.v = -5;
  const first = structuredClone(state);
  assert.deepEqual(evaluateSideDrill(SIDE_DRILLS.turn, state).met, [true, false, false, true]);
  assert.deepEqual(state, first);
  state.steer = 0;
  state.v = 0;
  assert.equal(evaluateSideDrill(SIDE_DRILLS.turn, state).status, "achieved");
  state.hits = 1;
  assert.equal(evaluateSideDrill(SIDE_DRILLS.turn, state).status, "incident");
});

test("车尾入框与整车平行按不同目标独立判断", () => {
  const state = Side.init(DriveCore.start("side"));
  Object.assign(state, { x: 414, y: 327, a: 0 });
  assert.equal(evaluateSideDrill(SIDE_DRILLS.entry, state).status, "achieved");
  assert.equal(evaluateSideDrill(SIDE_DRILLS.align, state).status, "active");
  Object.assign(state, { y: 360, a: Math.PI / 2 + 0.24 });
  assert.equal(evaluateSideDrill(SIDE_DRILLS.align, state).status, "active");
  state.a = Math.PI / 2;
  assert.equal(evaluateSideDrill(SIDE_DRILLS.align, state).status, "achieved");
});
