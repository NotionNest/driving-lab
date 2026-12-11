import DriveCore from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import Side from "../../domain/training/side.js";
import Roads from "../../domain/training/roads.js";
// Decorative horizon only. It stays behind the scene geometry and out of the mirrors.
const skyline = Array.from({ length: 64 }, (_, i) => ({
  angle: (i * Math.PI) / 32,
  width: 15 + ((i * 37) % 21),
  height: 10 + ((i * 17) % 18),
}));

function drawTrainingHorizon(c, center, horizon, focal, heading) {
  c.fillStyle = "#496c70";
  for (const tree of skyline) {
    const delta = tree.angle - heading;
    if (Math.cos(delta) < 0.18) continue;
    const x = center + focal * Math.tan(delta);
    const y = horizon - tree.height * 0.55;
    c.beginPath();
    c.ellipse(x, y, tree.width, tree.height * 0.6, 0, Math.PI, 2 * Math.PI);
    c.ellipse(
      x + tree.width * 0.52,
      y + 3,
      tree.width * 0.72,
      tree.height * 0.53,
      0,
      Math.PI,
      2 * Math.PI,
    );
    c.lineTo(x + tree.width, horizon);
    c.lineTo(x - tree.width, horizon);
    c.closePath();
    c.fill();
  }
}

let dashboardDots;
function getDashboardDots() {
  if (dashboardDots) return dashboardDots;
  const dots = new Path2D();
  for (let y = 435; y < 560; y += 5) {
    for (let x = 50; x < 830; x += 6) dots.rect(x + (y % 2) * 3, y, 1, 1);
  }
  dashboardDots = dots;
  return dots;
}

function draw(c, s, mode, options = {}) {
  const width = options.width ?? 880;
  const ratio = width / 880;
  const inset = (x) => x * ratio;
  const scaleMirror = Math.min(1.16, ratio);
  const placeMirror = (x, y, w, h) => ({
    x: inset(x + w / 2) - (w * scaleMirror) / 2,
    y,
    w: w * scaleMirror,
    h: h * scaleMirror,
  });
  c.clearRect(0, 0, width, 560);
  const practice = mode === "practice";
  function scene(rect, heading, flipped, lateral = 0, longitudinal = flipped ? -26 : 10) {
    const { x, y, w, h } = rect;
    c.save();
    c.beginPath();
    c.rect(x, y, w, h);
    c.clip();
    const horizon = y + h * (flipped ? 0.39 : width < 680 ? 0.34 : 0.42),
      focal = (flipped ? w : Math.min(w, 880)) * (flipped ? 0.42 : 0.46),
      cameraH = flipped ? 19 : 24;
    const sky = c.createLinearGradient(0, y, 0, horizon);
    sky.addColorStop(0, options.trainingHud ? "#638695" : "#233c47");
    sky.addColorStop(1, options.trainingHud ? "#ddd5aa" : "#647f81");
    c.fillStyle = sky;
    c.fillRect(x, y, w, h);
    if (options.trainingHud && !flipped) {
      drawTrainingHorizon(c, x + w / 2, horizon, focal, heading);
    }
    const floor = c.createLinearGradient(0, horizon, 0, y + h);
    floor.addColorStop(0, options.trainingHud ? "#596967" : "#485958");
    floor.addColorStop(1, options.trainingHud ? "#33444a" : "#202a2e");
    c.fillStyle = floor;
    c.fillRect(x, horizon, w, h);
    const si = Math.sin(heading),
      co = Math.cos(heading);
    const cx = s.x + Math.sin(s.a) * longitudinal + Math.cos(s.a) * lateral,
      cy = s.y - Math.cos(s.a) * longitudinal + Math.sin(s.a) * lateral;
    function world(v) {
      const dx = v[0] - cx,
        dy = v[1] - cy;
      return [
        dx * co + dy * si,
        dx * si - dy * co,
        s.hill ? Hill.height(v[0], s.hill.grade) - Hill.height(cx, s.hill.grade) : 0,
      ];
    }
    const proj = (p, alt = 0) => [
      x + w / 2 + ((flipped ? -1 : 1) * focal * p[0]) / p[1],
      horizon + (focal * (cameraH - p[2] - alt)) / p[1],
    ];
    function mark(a, b, color, width = 2) {
      let p = world(a),
        q = world(b),
        near = 11;
      if (p[1] < near && q[1] < near) return;
      function clip(u, v) {
        const t = (near - u[1]) / (v[1] - u[1]);
        return [u[0] + (v[0] - u[0]) * t, near, u[2] + (v[2] - u[2]) * t];
      }
      if (p[1] < near) p = clip(p, q);
      if (q[1] < near) q = clip(q, p);
      const f = proj(p),
        g = proj(q);
      c.strokeStyle = color;
      c.lineWidth = Math.max(
        0.65,
        Math.min(width * 2, ((focal / (flipped ? 65 : 83)) * width) / (0.5 + (p[1] + q[1]) / 150)),
      );
      c.beginPath();
      c.moveTo(...f);
      c.lineTo(...g);
      c.stroke();
    }
    for (let i = 50; i < 850; i += 40) mark([i, 50], [i, 526], "#435253", 0.5);
    for (let i = 50; i < 530; i += 37) mark([34, i], [846, i], "#435253", 0.5);
    const boundary = DriveCore.boundary;
    const l = boundary.x,
      t = boundary.y,
      r = l + boundary.w,
      b = t + boundary.h;
    mark([l, t], [r, t], "#afc9b9", 2);
    mark([r, t], [r, b], "#afc9b9", 2);
    mark([r, b], [l, b], "#afc9b9", 2);
    mark([l, b], [l, t], "#afc9b9", 2);
    if (!s.road)
      for (let i = 54; i < 824; i += 38) {
        mark([i, 170], [i + 19, 170], "#b2beaf", 1.5);
        mark([i, 315], [i + 19, 315], "#b2beaf", 1.5);
      }
    if (s.road) {
      const [l, r] = Roads.edges(s.road.type);
      for (const edge of [l, r])
        for (let i = 1; i < edge.length; i++) mark(edge[i - 1], edge[i], "#e3e6c3", 3);
      mark(...Roads.goal(s.road.type), "#d7ff90", 5);
      if (options.roadGuide && s.road.type === "corner") mark([371, 181], [371, 252], "#ffce86", 3);
    } else if (s.side) {
      const { x: bx, y: by, w: bw, h: bh } = Side.bay;
      mark([38, Side.curb], [842, Side.curb], "#ecc08d", 3);
      mark([bx, by], [bx + bw, by], "#baca9c", 2);
      mark([bx, by + bh], [bx + bw, by + bh], "#d6f2ab", 3);
      mark([bx, by], [bx, by + bh], "#a9c28e", 2);
      mark([bx + bw, by], [bx + bw, by + bh], "#a9c28e", 2);
      function fillPoly(items, color) {
        const near = 11,
          poly = [];
        for (let i = 0; i < items.length; i++) {
          const a = items[i],
            b = items[(i + 1) % items.length];
          if (a[1] >= near) poly.push(a);
          if (a[1] >= near !== b[1] >= near) {
            const t = (near - a[1]) / (b[1] - a[1]);
            poly.push(a.map((v, j) => v + (b[j] - v) * t));
          }
        }
        if (poly.length < 3) return;
        c.beginPath();
        poly.forEach((p, i) => {
          const q = proj(p, p[3]);
          i ? c.lineTo(...q) : c.moveTo(...q);
        });
        c.closePath();
        c.fillStyle = color;
        c.fill();
      }
      const to = (x, y, h) => [...world([x, y]), h];
      const list = [...Side.cars].sort(
        (a, b) =>
          world([b.x + b.w / 2, b.y + b.h / 2])[1] - world([a.x + a.w / 2, a.y + a.h / 2])[1],
      );
      for (const p of list) {
        const x = p.x,
          y = p.y,
          u = x + p.w,
          v = y + p.h;
        const corners = [
          [x, y],
          [u, y],
          [u, v],
          [x, v],
        ];
        const bottom = corners.map(([a, b]) => to(a, b, 2)),
          top = corners.map(([a, b]) => to(a, b, 16));
        for (let i = 0; i < 4; i++) {
          const j = (i + 1) % 4;
          fillPoly([bottom[i], bottom[j], top[j], top[i]], i % 2 ? "#52666d" : p.color);
        }
        fillPoly(top, p.color);
        fillPoly(
          [
            to(x + 22, y + 5, 17),
            to(u - 22, y + 5, 17),
            to(u - 22, v - 5, 17),
            to(x + 22, v - 5, 17),
          ],
          "#27424a",
        );
        for (const d of [5, p.h - 11])
          fillPoly(
            [
              to(x - 0.3, y + d, 7),
              to(x - 0.3, y + d + 7, 7),
              to(x - 0.3, y + d + 7, 10),
              to(x - 0.3, y + d, 10),
            ],
            "#ffad8b",
          );
      }
    } else if (s.hill) {
      const q = Hill.road;
      mark([q.left, q.top], [q.right, q.top], "#d1e3c3", 3);
      mark([q.left, q.bottom], [q.right, q.bottom], "#d1e3c3", 3);
      mark([q.goal, q.top], [q.goal, q.bottom], "#dbff8c", 4);
      mark([q.start - 37, q.top], [q.start - 37, q.bottom], "#ffce86", 3);
      for (let k = q.left + 10; k < q.right - 20; k += 30)
        mark([k, q.mid], [k + 13, q.mid], "#91a989", 1.5);
    } else if (practice) {
      const { x, y, w, h } = DriveCore.bay,
        tone = "#dafc9d";
      mark([x, y], [x, y + h], tone, 3);
      mark([x + w, y], [x + w, y + h], tone, 3);
      mark([x, y + h], [x + w, y + h], tone, 3);
      mark([x - w, y], [x - w, y + h], "#8ca495");
      mark([x + 2 * w, y], [x + 2 * w, y + h], "#8ca495");
    } else {
      mark([115, 404], [765, 404], "#72999b", 2);
      mark([115, 450], [765, 450], "#72999b", 2);
    }
    c.restore();
  }
  scene({ x: 0, y: 0, w: width, h: 560 }, s.a, false);
  // Shape the cabin to the viewport without stretching the projected road or mirrors.
  c.save();
  c.scale(ratio, 1);
  c.fillStyle = "#131c20";
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(31, 0);
  c.lineTo(121, 433);
  c.lineTo(750, 433);
  c.lineTo(850, 0);
  c.lineTo(880, 0);
  c.lineTo(880, 560);
  c.lineTo(0, 560);
  c.closePath();
  c.fill();
  c.fillStyle = "#23343a";
  c.beginPath();
  c.moveTo(49, 560);
  c.lineTo(121, 436);
  c.quadraticCurveTo(442, 402, 752, 436);
  c.lineTo(827, 560);
  c.closePath();
  c.fill();
  if (options.trainingHud) {
    // A restrained screen-print pattern on the dashboard, never on route markings.
    c.save();
    c.clip();
    c.fillStyle = "#b6b7a013";
    c.fill(getDashboardDots());
    c.restore();
  }
  c.strokeStyle = "#49636a";
  c.lineWidth = 2;
  c.beginPath();
  c.moveTo(122, 435);
  c.quadraticCurveTo(442, 403, 748, 435);
  c.stroke();
  c.restore();
  const mirror = s.side ? placeMirror(353, 18, 174, 78) : placeMirror(564, 25, 229, 103);
  const labelHeight = 20 * Math.min(1, scaleMirror);
  const mirrorFont = "700 " + 12 * Math.min(1, scaleMirror) + "px system-ui";
  c.lineWidth = 7;
  c.strokeStyle = "#142023";
  c.strokeRect(mirror.x - 3, mirror.y - 3, mirror.w + 6, mirror.h + 6);
  scene(mirror, s.a + Math.PI, true);
  c.fillStyle = "#132329d9";
  c.fillRect(mirror.x, mirror.y, mirror.w, labelHeight);
  c.font = mirrorFont;
  c.fillStyle = "#edf4ed";
  c.textAlign = "center";
  c.fillText(
    s.side ? "车内后视镜" : "后视镜",
    mirror.x + mirror.w / 2,
    mirror.y + labelHeight * 0.7,
  );
  c.save();
  c.translate(inset(249), 555);
  if (ratio < 1) c.scale(ratio, ratio);
  c.rotate(s.steer * 1.4);
  c.strokeStyle = "#0e181e";
  c.lineWidth = 19;
  c.beginPath();
  c.arc(0, 0, 76, 0, Math.PI * 2);
  c.stroke();
  c.lineWidth = 10;
  c.beginPath();
  c.moveTo(-65, -25);
  c.lineTo(0, 0);
  c.lineTo(65, -25);
  c.moveTo(0, 0);
  c.lineTo(0, 67);
  c.stroke();
  c.fillStyle = "#41585b";
  c.beginPath();
  c.arc(0, 0, 23, 0, Math.PI * 2);
  c.fill();
  c.restore();
  if (!options.trainingHud) {
    c.fillStyle = "#101c22";
    c.fillRect(484, 454, 247, 70);
    c.textAlign = "left";
    c.font = "bold 15px ui-monospace,monospace";
    c.fillStyle = "#c7f879";
    c.fillText(
      s.gear === "R" ? "R  /  REVERSE" : s.gear === "N" ? "N  /  NEUTRAL" : s.gear + "  /  DRIVE",
      503,
      478,
    );
    c.font = "13px system-ui";
    c.fillStyle = "#b4c9c6";
    const detail = s.road
      ? s.road.type === "curve"
        ? "曲线行驶 · 通过绿线"
        : "直角转弯 · 通过绿线"
      : s.side
        ? options.replay
          ? "侧方停车 · 后视镜回放"
          : "侧方停车 · 两侧后视镜实时更新"
        : s.hill
          ? (s.hill.hand ? "手刹已拉起" : "手刹已松开") + " · 坡度 " + s.hill.grade + "%"
          : practice
            ? "回看后视镜，绿色线是目标车位"
            : "练习车速和换挡";
    c.fillText(detail, 503, 504);
  }
  if (s.side) {
    const sideMirror = (rect, turn, offset, label, active) => {
      c.fillStyle = "#121e23";
      c.beginPath();
      c.roundRect(rect.x - 7, rect.y - 7, rect.w + 14, rect.h + 14, 11);
      c.fill();
      scene(rect, s.a + Math.PI + turn, true, offset, 13);
      if (active) {
        c.strokeStyle = "#bfe887";
        c.lineWidth = 2;
        c.strokeRect(rect.x - 1, rect.y - 1, rect.w + 2, rect.h + 2);
      }
      c.fillStyle = "#132329df";
      c.fillRect(rect.x, rect.y, rect.w, labelHeight);
      c.font = mirrorFont;
      c.fillStyle = active ? "#dafc9d" : "#e6eeee";
      c.textAlign = "center";
      c.fillText(label, rect.x + rect.w / 2, rect.y + labelHeight * 0.73);
    };
    sideMirror(
      placeMirror(37, 344, 185, 99),
      0.4,
      -21,
      "左后视镜",
      options.teach && s.side.stage === 3,
    );
    sideMirror(
      placeMirror(658, 344, 185, 99),
      -0.4,
      21,
      "右后视镜",
      options.teach && s.side.stage <= 2,
    );
  }
}
export default Object.freeze({ draw });
