import E from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import Roads from "../../domain/training/roads.js";

export const courseNames = Object.freeze({
  free: "自由驾驶",
  practice: "倒车入库",
  manual: "手动挡起步",
  hill: "坡道起步",
  side: "侧方停车",
  curve: "曲线行驶",
  corner: "直角转弯",
});

// Read-only visual geometry. Parking, road and slope dimensions come from the
// same domain objects used by the collision and score logic.
export function courseGeometry(mode, coaching) {
  const lines = { lime: [], ivory: [], quiet: [], amber: [] };
  const line = (color, a, b, width = 2.3) => lines[color].push([a, b, width]);
  const path = (color, points, width) => {
    for (let i = 1; i < points.length; i++) line(color, points[i - 1], points[i], width);
  };
  const dashes = (color, a, b, dash = 15, gap = 13) => {
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const length = Math.hypot(dx, dy);
    const at = (d) => [a[0] + (d * dx) / length, a[1] + (d * dy) / length];
    for (let t = 0; t < length; t += dash + gap) line(color, at(t), at(Math.min(t + dash, length)));
  };
  const panels = [];
  if (mode === "practice") {
    const { x, y, w, h } = E.bay;
    panels.push([
      [x, y],
      [x + w, y],
      [x + w, y + h],
      [x, y + h],
    ]);
    path(
      "lime",
      [
        [x, y],
        [x, y + h],
        [x + w, y + h],
        [x + w, y],
      ],
      3,
    );
    dashes("lime", [x, y], [x + w, y], 6, 7);
    if (coaching) dashes("quiet", [x + w / 2, y + 14], [x + w / 2, y + h - 28], 9, 8);
    for (const start of [x - w, x + w]) {
      path("quiet", [
        [start, y],
        [start, y + h],
        [start + w, y + h],
        [start + w, y],
      ]);
    }
  } else if (mode === "hill") {
    const q = Hill.road;
    panels.push([
      [q.left, q.top],
      [q.right, q.top],
      [q.right, q.bottom],
      [q.left, q.bottom],
    ]);
    for (const y of [q.top, q.bottom]) line("ivory", [q.left, y], [q.right, y], 3);
    line("lime", [q.goal, q.top], [q.goal, q.bottom], 5);
    if (coaching) dashes("amber", [q.start - 37, q.top], [q.start - 37, q.bottom], 6, 6);
    for (let x = q.left + 24; x < q.right - 15; x += 44)
      path("quiet", [
        [x, q.mid - 12],
        [x + 11, q.mid],
        [x, q.mid + 12],
      ]);
  } else if (mode === "curve" || mode === "corner") {
    const [left, right] = Roads.edges(mode);
    panels.push([...left, ...right.slice().reverse()]);
    path("ivory", left, 3);
    path("ivory", right, 3);
    line("lime", ...Roads.goal(mode), 5);
    if (coaching && mode === "corner") dashes("amber", [371, 179], [371, 260], 6, 5);
  } else if (mode === "manual") {
    panels.push([
      [90, 203],
      [790, 203],
      [790, 305],
      [90, 305],
    ]);
    for (const y of [203, 305]) line("ivory", [90, y], [790, y], 3);
    dashes("quiet", [110, 254], [790, 254], 21, 24);
  } else if (mode === "free") {
    for (const x of [225, 440, 655]) {
      const points = Array.from({ length: 36 }, (_, i) => {
        const a = (i * Math.PI) / 18;
        return [x + 55 * Math.cos(a), 414 + 55 * Math.sin(a)];
      });
      points.forEach((point, i) => {
        if (i % 2 === 0) line("quiet", point, points[i + 1]);
      });
    }
  }
  return { panels, lines };
}
