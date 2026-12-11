const gears = ["R", "N", "1", "2", "3", "4", "5"];
const limits = { R: 54, 1: 65, 2: 102, 3: 143, 4: 162, 5: 180 };
const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
const approach = (a, b, step) => a + Math.sign(b - a) * Math.min(Math.abs(b - a), step);
function init(s) {
  s.gear = "N";
  s.v = 0;
  s.manual = { clutch: 0, rpm: 850, on: true, stallLoad: 0, stalls: 0, stage: 0, shifts: 0 };
  return s;
}
function shift(s, dir) {
  const m = s.manual;
  if (!m?.on) return "先踩下离合并重新点火。";
  if (m.clutch < 0.84) return "离合未踩到底，不能换挡。";
  const next = gears[gears.indexOf(s.gear) + dir];
  if (!next) return "已经到挡位末端。";
  if (next === "R" && Math.abs(s.v) > 2) return "停稳后再挂倒挡。";
  if (next !== "N" && next !== "R" && s.v < -3) return "正在倒车，停稳后再挂前进挡。";
  s.gear = next;
  m.shifts++;
  if (next === "1" && m.stage === 0) m.stage = 1;
  return null;
}
function ignition(s) {
  const m = s.manual;
  if (!m || m.on) return "发动机正在运转。";
  if (s.gear !== "N" && m.clutch < 0.84) return "踩下离合，或退到 N 挡，再点火。";
  m.on = true;
  m.rpm = 850;
  m.stallLoad = 0;
  return null;
}
function step(s, u, dt) {
  const m = s.manual,
    pedal = clamp(u.clutch || 0, 0, 1);
  m.clutch = approach(m.clutch, pedal, (pedal > m.clutch ? 5.5 : 1.05) * dt);
  const gas = clamp(u.gas || 0, 0, 1),
    brake = clamp(u.brake || 0, 0, 1);
  const bite = clamp((0.76 - m.clutch) / 0.58, 0, 1),
    gear = s.gear;
  const inGear = gear !== "N",
    dir = gear === "R" ? -1 : 1,
    speed = Math.abs(s.v);
  const wanted = inGear ? limits[gear] : 0,
    wheelRpm = inGear ? (speed / wanted) * 6000 : 0;
  const freeRpm = 850 + gas * 5550;
  const loadedRpm = (wheelRpm + gas * 1450 + 180) * bite + freeRpm * (1 - bite);
  const lowRevLoad = m.on && inGear && bite > 0.64 && loadedRpm < 640;
  m.stallLoad = lowRevLoad ? m.stallLoad + dt : Math.max(0, m.stallLoad - 2 * dt);
  if (m.stallLoad > 0.23) {
    m.on = false;
    m.stalls++;
    m.stallLoad = 0;
  }
  const aim = m.on ? (inGear ? clamp(loadedRpm, 390, 6600) : freeRpm) : 0;
  m.rpm = approach(m.rpm, aim, (m.on ? 9000 : 11000) * dt);
  if (brake > 0.02) {
    s.v = approach(s.v, 0, (115 + 320 * brake) * dt);
  } else if (m.on && inGear && bite > 0.001) {
    const strength = gear === "1" || gear === "R" ? 105 : gear === "2" ? 72 : 54;
    const drive = gas > 0.025 ? gas : wheelRpm > 550 ? 0.09 : 0.015;
    const target = dir * wanted * Math.min(1, drive * 1.15);
    s.v = approach(s.v, target, (strength * drive * bite + speed * 0.22) * dt);
  } else {
    s.v = approach(s.v, 0, (s.hill ? 2.4 : 14) * dt);
  }
  if (m.stage === 1 && s.gear === "1" && s.v > 13 && m.clutch < 0.28 && m.on) m.stage = 2;
  if (m.stage === 2 && s.gear === "2" && s.v > 20 && m.clutch < 0.28 && m.on) m.stage = 3;
  if (
    m.stage === 3 &&
    Math.abs(s.v) < 2 &&
    brake > 0.25 &&
    (m.clutch > 0.8 || s.gear === "N") &&
    m.on
  )
    m.stage = 4;
}
export default Object.freeze({ init, shift, ignition, step });
