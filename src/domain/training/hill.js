const road = { left: 108, right: 742, top: 189, bottom: 318, start: 335, goal: 465, mid: 253 };
const allowed = [5, 8, 12],
  limit = 0.35,
  unitsPerM = 15;
const gradeForce = (g) => g * 0.01 * 9.81 * unitsPerM;
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const height = (x, g) => (clamp(x - road.left, 0, road.right - road.left) * g) / 100;
function init(s, g) {
  s.x = road.start;
  s.y = road.mid;
  s.a = Math.PI / 2;
  s.hill = {
    grade: allowed.includes(g) ? g : 8,
    hand: true,
    launched: false,
    controlled: false,
    rollback: 0,
    peak: road.start,
    finished: false,
    leftLane: false,
    ready: false,
    gas: 0,
  };
  return s;
}
function toggle(s) {
  const h = s.hill;
  if (!h || h.finished) return;
  h.hand = !h.hand;
  if (!h.hand) {
    h.launched = true;
    h.controlled ||= h.ready;
  }
}
function drive(s, u, dt) {
  const h = s.hill,
    m = s.manual;
  if (!h) return;
  h.gas = clamp(u.gas || 0, 0, 1);
  const bite = clamp((0.76 - m.clutch) / 0.58, 0, 1);
  h.ready =
    m.on &&
    s.gear === "1" &&
    m.clutch > 0.18 &&
    m.clutch < 0.76 &&
    105 * h.gas * bite > gradeForce(h.grade) + 2.5;
  if (h.hand) {
    s.v = Math.sign(s.v) * Math.max(0, Math.abs(s.v) - 285 * dt);
    return;
  }
  if (s.x >= road.left && s.x <= road.right) {
    if (u.brake > 0.12 && Math.abs(s.v) < 0.9) s.v = 0;
    else s.v -= gradeForce(h.grade) * Math.sin(s.a) * dt;
  }
}
function observe(s, points) {
  const h = s.hill;
  if (!h || !h.launched || h.finished) return;
  h.peak = Math.max(h.peak, s.x);
  h.rollback = Math.max(h.rollback, (h.peak - s.x) / unitsPerM);
  if (points.some(([, y]) => y < road.top || y > road.bottom)) h.leftLane = true;
  if (s.x >= road.goal) {
    h.finished = true;
  }
}
function result(s) {
  const h = s.hill;
  return {
    pass:
      h.finished &&
      h.controlled &&
      h.rollback <= limit &&
      !h.leftLane &&
      !s.manual.stalls &&
      !s.hits,
    rolled: h.rollback > limit,
    uncontrolled: !h.controlled,
    leftLane: h.leftLane,
    stalled: s.manual.stalls > 0,
    hit: s.hits > 0,
  };
}
export default Object.freeze({
  road,
  allowed,
  limit,
  init,
  toggle,
  drive,
  observe,
  result,
  height,
  gradeForce,
});
