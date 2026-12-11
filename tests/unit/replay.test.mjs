import assert from "node:assert/strict";
import { test } from "node:test";
import { createReplayRecorder, REPLAY_WINDOW } from "../../src/domain/replay/recorder.ts";

const pose = () => ({ x: 1, y: 2, a: 0, v: 15, steer: 0, gear: "D", time: 0, contact: false });

test("回放只留最后十秒，结算帧不卡在采样刻度", () => {
  const s = pose();
  const r = createReplayRecorder();
  r.start(s);
  for (let i = 0; i < 3001; i++) {
    s.x++;
    s.time += 1 / 120;
    r.step(s, 1 / 120);
  }
  const clip = r.failure(s, "未入框");
  assert.equal(clip.marker.kind, "result");
  assert.equal(clip.frames.at(-1).x, 3002);
  assert.equal(clip.frames.at(-1).time, s.time);
  assert.ok(clip.frames.length <= 152);
  assert.ok(clip.frames.at(-1).at - clip.frames[0].at <= REPLAY_WINDOW);
  assert.ok(clip.frames.every((frame, i, frames) => i === 0 || frame.at > frames[i - 1].at));
});

test("首个失误保留精确接触点且不会随车辆移动、再次失误或重开改变", () => {
  const s = pose();
  const r = createReplayRecorder();
  r.start(s);
  r.step(s, 1 / 120);
  const point = { x: 9, y: 4 };
  r.incident(s, "碰线", point);
  s.x = 55;
  point.x = 0;
  r.step(s, 1);
  r.incident(s, "后来越界");
  const clip = r.failure(s, "未通过");
  assert.deepEqual(clip.marker, { kind: "incident", x: 9, y: 4, label: "碰线" });
  assert.equal(clip.frames.at(-1).x, 1);
  assert.equal(clip.frames.at(-1).at, 1 / 120);
  r.start(s);
  assert.equal(r.failure(s, "未完成").frames.length, 1);
  assert.equal(clip.marker.x, 9);
  assert.equal(r.failure(s, "未完成").marker.kind, "result");
});

test("侧方阶段和方向盘角度随位姿快照保存，不引用可变的训练状态", () => {
  const s = { ...pose(), side: { stage: 1 } };
  const recorder = createReplayRecorder();
  recorder.start(s);
  s.side.stage = 2;
  s.steer = 0.42;
  recorder.step(s, 1 / 120);
  recorder.incident(s, "碰到前车");
  s.side.stage = 4;
  s.steer = 0;
  const clip = recorder.failure(s, "未通过");
  assert.equal(clip.frames[0].sideStage, 1);
  assert.equal(clip.frames.at(-1).sideStage, 2);
  assert.equal(clip.frames.at(-1).steer, 0.42);
  assert.equal(Object.hasOwn(clip.frames.at(-1), "side"), false);
});
