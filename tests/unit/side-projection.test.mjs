import assert from "node:assert/strict";
import { test } from "node:test";
import DriveCore from "../../src/domain/vehicle/simulation.js";
import Side from "../../src/domain/training/side.js";
import { createSideProjection } from "../../src/presentation/three/side-coordinates.js";

test("3D 的车头方向和投影尺寸与同一套侧方车位及碰撞模型一致", () => {
  const { x, y, w, h } = Side.bay;
  const view = createSideProjection(x + w / 2, y + h / 2);
  assert.equal(view.x(x), -view.length(w) / 2);
  assert.equal(view.z(y + h), view.length(h) / 2);
  for (const a of [0, Math.PI / 2, -0.72, Math.PI]) {
    const state = { x: 600, y: 266, a };
    const [corner] = DriveCore.shape(state);
    // Transform the front-left corner with the scene rotation, then compare its
    // projection to the actual point used for collision and scoring.
    const { halfWidth, halfLength } = DriveCore.footprint;
    const angle = view.heading(a);
    const dx = -halfWidth * Math.cos(angle) - halfLength * Math.sin(angle);
    const dz = halfWidth * Math.sin(angle) - halfLength * Math.cos(angle);
    assert.ok(Math.abs(view.x(state.x) + view.length(dx) - view.x(corner[0])) < 1e-9);
    assert.ok(Math.abs(view.z(state.y) + view.length(dz) - view.z(corner[1])) < 1e-9);
  }
});
