const bay = { x: 328, y: 325, w: 196, h: 81 };
const curb = 414;
const cars = [
  { x: 236, y: 346, w: 83, h: 42, label: "后车", color: "#76a2bd" },
  { x: 532, y: 346, w: 88, h: 42, label: "前车", color: "#d3a16f" },
];
const east = Math.PI / 2;
const angle = (a) => Math.atan2(Math.sin(a - east), Math.cos(a - east));
const lesson = ["准备挂倒挡", "向右打方向", "回正方向", "向左修正", "回正并停车"];
const hints = [
  "先挂 R。起点已摆好，右后视镜里找前车后角和车位开口。",
  "低速往后，向右打方向。看右后视镜，别让车尾扫到前车。",
  "车身已形成斜角。回正方向，继续低速倒，看右镜的路沿。",
  "车尾已往里走。向左打方向，注意左镜里的车头和道路侧。",
  "车身接近平行。松方向、刹停，确认整车在框内再交卷。",
];
function init(s) {
  s.x = 603;
  s.y = 266;
  s.a = east;
  s.v = 0;
  s.side = { stage: 0, events: [], trail: [[s.x, s.y]] };
  return s;
}
function intersects(points, r) {
  const rect = [
    [r.x, r.y],
    [r.x + r.w, r.y],
    [r.x + r.w, r.y + r.h],
    [r.x, r.y + r.h],
  ];
  const axis = [
    [1, 0],
    [0, 1],
    ...points.slice(0, 2).map((p, i) => [points[i + 1][1] - p[1], p[0] - points[i + 1][0]]),
  ];
  return axis.every(([x, y]) => {
    const a = points.map((p) => p[0] * x + p[1] * y),
      b = rect.map((p) => p[0] * x + p[1] * y);
    return Math.max(...a) >= Math.min(...b) && Math.max(...b) >= Math.min(...a);
  });
}
function touch(points) {
  const car = cars.find((r) => intersects(points, r));
  if (car) return "碰到" + car.label;
  return points.some(([, y]) => y >= curb) ? "压到路沿线" : null;
}
function step(s) {
  const d = s.side;
  if (!d) return;
  const prev = d.trail.at(-1);
  if (Math.hypot(s.x - prev[0], s.y - prev[1]) >= 4 && d.trail.length < 1800)
    d.trail.push([s.x, s.y]);
  const rad = angle(s.a);
  if (d.stage === 0 && s.gear === "R") d.stage = 1;
  if (d.stage === 1 && s.v < 0 && rad <= -0.68) d.stage = 2;
  if (d.stage === 2 && s.v < 0 && s.y >= 341) d.stage = 3;
  if (d.stage === 3 && rad >= -0.14) d.stage = 4;
}
function hit(s, reason, next) {
  const car = cars.find((r) => reason === "碰到" + r.label);
  const pin = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
  const x = car ? pin(next.x, car.x, car.x + car.w) : next.x;
  const y = car ? pin(next.y, car.y, car.y + car.h) : reason === "压到路沿线" ? curb : next.y;
  const prev = s.side.events.at(-1);
  if (
    prev &&
    prev.reason === reason &&
    s.time - prev.time < 1.2 &&
    Math.hypot(x - prev.x, y - prev.y) < 8
  )
    return false;
  if (s.side.events.length >= 10) return true;
  s.side.events.push({ reason, stage: s.side.stage, time: s.time, x, y });
  return true;
}
function score(s, points) {
  const inside = points.every(
    ([x, y]) => x > bay.x + 1 && x < bay.x + bay.w - 1 && y > bay.y + 1 && y < bay.y + bay.h - 1,
  );
  const neat = Math.abs(angle(s.a)) < Math.PI / 18;
  const stopped = Math.abs(s.v) < 2;
  const events = s.side.events;
  return { inside, neat, stopped, events, pass: inside && neat && stopped && !s.hits };
}
export default Object.freeze({
  bay,
  cars,
  curb,
  lesson,
  hints,
  angle,
  init,
  touch,
  step,
  hit,
  score,
});
