const g = 9.81,
  W = 1.58;
const clamp = (x, a, b) => Math.max(a, Math.min(x, b));
function circle(angle, L) {
  const delta = (clamp(angle, 1, 60) * Math.PI) / 180;
  const R = L / Math.tan(delta),
    ri = R - W / 2,
    fi = Math.hypot(ri, L);
  return { R, L, delta, ri, fi, gap: fi - ri };
}
function pose(c, d) {
  const a = Math.max(0, d) / c.R,
    sa = Math.sin(a),
    ca = Math.cos(a);
  const rear = [c.R * sa, c.R * (1 - ca)],
    along = [ca, sa],
    right = [-sa, ca];
  const at = (u, v) => [
    rear[0] + along[0] * u + right[0] * v,
    rear[1] + along[1] * u + right[1] * v,
  ];
  return { a, rear, front: at(c.L, 0), insideRear: at(0, W / 2), insideFront: at(c.L, W / 2), at };
}
function stop(speed, mu, reaction) {
  const v = speed / 3.6,
    a = clamp(mu, 0.05, 1.2) * g;
  const r = v * reaction,
    b = (v * v) / (2 * a);
  return { speed, mu, reaction, v, a, r, b, total: r + b, end: reaction + v / a };
}
function stopAt(s, t) {
  const e = clamp(t, 0, s.end),
    braking = Math.max(0, e - s.reaction);
  return {
    x: s.v * Math.min(e, s.reaction) + s.v * braking - 0.5 * s.a * braking * braking,
    speed: Math.max(0, s.v - s.a * braking) * 3.6,
    phase: t >= s.end ? "已停稳" : t < s.reaction ? "反应中" : "制动中",
  };
}
function clutch(Manual, gas, pedal) {
  const car = Manual.init({ v: 0 });
  car.gear = "1";
  car.manual.clutch = 1;
  const data = [],
    dt = 1 / 60;
  const add = (i) =>
    data.push({
      t: i * dt,
      rpm: car.manual.rpm,
      d: car.manual.clutch,
      speed: Math.abs(car.v) * 0.24,
      on: car.manual.on,
      stalls: car.manual.stalls,
    });
  add(0);
  for (let i = 1; i <= 180; i++) {
    Manual.step(car, { gas, clutch: pedal, brake: 0 }, dt);
    add(i);
  }
  return data;
}
export default Object.freeze({ W, clamp, circle, pose, stop, stopAt, clutch });
