import test from "node:test";
import assert from "node:assert/strict";
import E from "../../src/domain/vehicle/simulation.js";
import Roads from "../../src/domain/training/roads.js";
import Hill from "../../src/domain/training/hill.js";
import { courseGeometry } from "../../src/presentation/three/course-geometry.js";

test("3D 场地复用模拟的车位、车道和坡道终点", () => {
  const { x, y, w, h } = E.bay;
  assert.deepEqual(courseGeometry("practice").panels[0], [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]);
  for (const road of ["curve", "corner"])
    assert.deepEqual(courseGeometry(road).lines.lime[0].slice(0, 2), Roads.goal(road));
  const { goal, top, bottom } = Hill.road;
  assert.deepEqual(courseGeometry("hill").lines.lime[0].slice(0, 2), [
    [goal, top],
    [goal, bottom],
  ]);
});

test("教学用黄色起步线和转向线在考试不渲染", () => {
  for (const course of ["corner", "hill"]) {
    assert.ok(courseGeometry(course, true).lines.amber.length > 0);
    assert.equal(courseGeometry(course, false).lines.amber.length, 0);
  }
});
