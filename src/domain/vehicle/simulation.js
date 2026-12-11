import RoadDrive from "../training/roads.js";
import SideDrive from "../training/side.js";
import HillDrive from "../training/hill.js";
import ManualDrive from "./manual.js";
import { readPad } from "../input/gamepad.ts";

const bay = { x: 445, y: 333, w: 82, h: 143 },
  boundary = { x: 30, y: 45, w: 820, h: 483 },
  PI = Math.PI;
const footprint = Object.freeze({ halfWidth: 18, halfLength: 36 });
const clamp = (n, l, h) => Math.max(l, Math.min(h, n));
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const approach = (a, b, d) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), d);
function start(mode, align = false) {
  return {
    x: align ? 486 : mode === "practice" ? 585 : 215,
    y: align ? 279 : mode === "practice" ? 244 : 270,
    a: align ? 0 : mode === "practice" ? PI / 2 : PI / 2,
    v: 0,
    steer: 0,
    gear: "D",
    hits: 0,
    time: 0,
    started: false,
    contact: false,
  };
}
function shape(s) {
  const si = Math.sin(s.a),
    co = Math.cos(s.a);
  const { halfWidth: w, halfLength: l } = footprint;
  return [
    [-w, -l],
    [w, -l],
    [w, l],
    [-w, l],
  ].map(([x, y]) => [s.x + x * co - y * si, s.y + x * si + y * co]);
}
function segment(a, b, c, d) {
  const cross = (u, v, w) => (v[0] - u[0]) * (w[1] - u[1]) - (v[1] - u[1]) * (w[0] - u[0]);
  return (
    Math.max(Math.min(a[0], b[0]), Math.min(c[0], d[0])) <=
      Math.min(Math.max(a[0], b[0]), Math.max(c[0], d[0])) &&
    Math.max(Math.min(a[1], b[1]), Math.min(c[1], d[1])) <=
      Math.min(Math.max(a[1], b[1]), Math.max(c[1], d[1])) &&
    cross(a, b, c) * cross(a, b, d) <= 0 &&
    cross(c, d, a) * cross(c, d, b) <= 0
  );
}
function violation(points, practice) {
  if (
    points.some(
      ([x, y]) =>
        x < boundary.x ||
        x > boundary.x + boundary.w ||
        y < boundary.y ||
        y > boundary.y + boundary.h,
    )
  )
    return true;
  if (!practice) return false;
  const a = [bay.x, bay.y],
    b = [bay.x, bay.y + bay.h],
    c = [bay.x + bay.w, bay.y + bay.h],
    d = [bay.x + bay.w, bay.y];
  return points.some((u, i) =>
    [
      [a, b],
      [b, c],
      [c, d],
    ].some(([j, k]) => segment(u, points[(i + 1) % 4], j, k)),
  );
}
function score(s) {
  const inside = shape(s).every(
    ([x, y]) => x > bay.x + 2 && x < bay.x + bay.w - 2 && y > bay.y + 2 && y < bay.y + bay.h - 2,
  );
  return {
    inside,
    facing: Math.abs(wrap(s.a)) <= Math.PI / 18,
    stopped: Math.abs(s.v) < 2,
    clean: s.hits === 0,
  };
}
function step(s, u, dt, practice) {
  dt = clamp(dt, 0, 0.04);
  s.steer = approach(s.steer, clamp(u.steer, -1, 1) * 0.63, 2.4 * dt);
  if (u.gas > 0.025) s.started = true;
  if (s.started) s.time += dt;
  const dir = s.gear === "D" ? 1 : -1;
  if (s.manual) ManualDrive.step(s, u, dt);
  else if (u.brake > 0.025) {
    s.v = approach(s.v, 0, (115 + 320 * u.brake) * dt);
  } else if (u.gas > 0.025) {
    s.v = approach(
      s.v,
      dir *
        (s.road ? 52 : s.side ? (dir > 0 ? 65 : 43) : practice ? (dir > 0 ? 98 : 57) : 125) *
        u.gas,
      105 * dt,
    );
  } else {
    s.v = approach(s.v, 0, 28 * dt);
  }
  if (s.hill) HillDrive.drive(s, u, dt);
  if (s.side) s.v = clamp(s.v, -43, 65);
  if (s.road) s.v = clamp(s.v, -36, 54);
  const v = s.v;
  const nextAngle = wrap(s.a + (v * Math.tan(s.steer) * dt) / 53);
  const mid = s.a + wrap(nextAngle - s.a) / 2;
  const next = {
    ...s,
    a: nextAngle,
    x: s.x + Math.sin(mid) * v * dt,
    y: s.y - Math.cos(mid) * v * dt,
  };
  const points = shape(next),
    outside = violation(points, false);
  const damage = s.side ? SideDrive.touch(points) : null;
  const roadContact = s.road && RoadDrive.touch(s, points);
  const contact = outside || !!damage || roadContact || (practice && violation(points, true));
  if (contact && !s.contact && (!s.side || SideDrive.hit(s, damage || "越过场地边界", next))) {
    s.hits++;
    if (s.road) RoadDrive.hit(s, points);
  }
  s.contact = contact;
  if (outside || damage) s.v = 0;
  else {
    s.x = next.x;
    s.y = next.y;
    s.a = next.a;
  }
  if (s.hill) HillDrive.observe(s, shape(s));
  if (s.side) SideDrive.step(s);
  if (s.road) RoadDrive.advance(s);
  return s;
}
export default Object.freeze({ bay, boundary, footprint, start, step, shape, score, readPad });
