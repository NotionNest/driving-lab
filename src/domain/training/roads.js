const bounds = { left: 105, right: 805, half: 55 };
const corner = { x: 450, y: 224, head: 105, tail: 510, half: 63 };
const marks = [260, 430, 590];
const PI = Math.PI;
const clamp = (v, l, h) => Math.max(l, Math.min(h, v));
const diff = (x, a) => Math.atan2(Math.sin(x - a), Math.cos(x - a));
function curveY(x) {
  const u = clamp((x - 174) / 540, 0, 1);
  return 260 + 76 * Math.sin(2 * PI * u) * Math.sin(PI * u) ** 0.7;
}
function inside(type, x, y) {
  if (type === "curve")
    return x >= bounds.left && x <= bounds.right && Math.abs(y - curveY(x)) <= bounds.half;
  const a = corner;
  return (
    x >= a.head &&
    x <= a.x + a.half &&
    y >= a.y - a.half &&
    y <= a.tail &&
    (x >= a.x - a.half || y <= a.y + a.half)
  );
}
function init(s, type) {
  s.x = type === "curve" ? 155 : 151;
  s.y = type === "curve" ? 260 : 224;
  s.a = PI / 2;
  s.v = 0;
  s.road = { type, gate: 0, done: false, first: null, path: [[s.x, s.y]] };
  return s;
}
const edgeMemo = {};
function edges(type) {
  if (edgeMemo[type]) return edgeMemo[type];
  if (type === "curve") {
    const sample = (side) =>
      Array.from({ length: 101 }, (_, i) => {
        const x = bounds.left + ((bounds.right - bounds.left) * i) / 100;
        return [x, curveY(x) + side * bounds.half];
      });
    return (edgeMemo[type] = [sample(-1), sample(1)]);
  }
  const a = corner;
  return (edgeMemo[type] = [
    [
      [a.head, a.y - a.half],
      [a.x + a.half, a.y - a.half],
      [a.x + a.half, a.tail],
    ],
    [
      [a.head, a.y + a.half],
      [a.x - a.half, a.y + a.half],
      [a.x - a.half, a.tail],
    ],
  ]);
}
function goal(type) {
  return type === "curve"
    ? [
        [746, 260 - bounds.half],
        [746, 260 + bounds.half],
      ]
    : [
        [corner.x - corner.half, 455],
        [corner.x + corner.half, 455],
      ];
}
function phase(r) {
  return r.type === "curve"
    ? ["入口", "第一弯", "反向弯", "出口"][r.gate]
    : ["进入直道", "车头转弯", "转正出弯"][r.gate];
}
function touch(s, points) {
  const type = s.road.type;
  return points.some((a, i) => {
    const b = points[(i + 1) % points.length];
    return [0, 0.25, 0.5, 0.75].some(
      (t) => !inside(type, a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t),
    );
  });
}
function hit(s, points) {
  const o = s.road;
  if (o.first) return;
  const bad = points.find(([x, y]) => !inside(o.type, x, y));
  o.first = { phase: phase(o), time: s.time, x: bad?.[0] ?? s.x, y: bad?.[1] ?? s.y };
}
function advance(s) {
  const r = s.road;
  if (r.done) return;
  const last = r.path.at(-1);
  if (r.path.length < 1800 && Math.hypot(s.x - last[0], s.y - last[1]) > 5) r.path.push([s.x, s.y]);
  if (r.type === "curve") {
    if (r.gate < 3 && s.x >= marks[r.gate] && Math.abs(s.y - curveY(s.x)) < bounds.half)
      s.road.gate++;
    if (s.x >= 746 && Math.abs(s.y - 260) <= bounds.half) r.done = true;
  } else {
    if (r.gate === 0 && s.x >= 369 && s.y < corner.y + 38) r.gate = 1;
    if (r.gate === 1 && s.y >= 333 && Math.abs(s.x - corner.x) < corner.half) r.gate = 2;
    if (s.y >= 455 && Math.abs(s.x - corner.x) <= corner.half) r.done = true;
  }
}
function result(s) {
  const r = s.road,
    expected = r.type === "curve" ? PI / 2 : PI;
  const ordered = r.gate === (r.type === "curve" ? 3 : 2),
    facing = Math.abs(diff(s.a, expected)) < 0.45;
  return {
    pass: r.done && ordered && facing && !s.hits,
    done: r.done,
    ordered,
    facing,
    hits: s.hits,
    first: r.first,
  };
}
export default Object.freeze({
  init,
  edges,
  goal,
  phase,
  touch,
  hit,
  advance,
  result,
  curveY,
  corner,
  bounds,
});
