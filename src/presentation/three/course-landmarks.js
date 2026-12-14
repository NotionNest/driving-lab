import E from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import Side from "../../domain/training/side.js";
import Roads from "../../domain/training/roads.js";

const west = -Math.PI / 2;

// Permanent course furniture, never a cue for when to steer. Keep it off the
// scoring surfaces; the existing dashed practice-only marks remain separate.
export function landmarkBoards(course) {
  const board = (x, z, code, title, yaw = west) => ({ x, z, code, title, yaw });
  switch (course) {
    case "practice":
      return [board(E.bay.x + E.bay.w / 2, E.bay.y + E.bay.h + 26, "01   P", "倒车入库", Math.PI)];
    case "side":
      return [board(Side.bay.x + Side.bay.w / 2, Side.curb + 24, "04   P", "侧方停车", Math.PI)];
    case "hill":
      return [board(Hill.road.right + 22, Hill.road.bottom + 25, "03   SLOPE", "坡道起步")];
    case "curve":
      return [
        board(Roads.bounds.right + 20, 260 + Roads.bounds.half + 23, "05   TRACK", "曲线行驶"),
      ];
    case "corner":
      return [
        board(
          Roads.corner.x + Roads.corner.half + 25,
          Roads.corner.y - Roads.corner.half - 25,
          "06   TRACK",
          "直角转弯",
        ),
      ];
    case "manual":
      return [board(810, 325, "02   BASIC", "手动挡起步")];
    default:
      return [board(810, 335, "00   PRACTICE", "自由驾驶")];
  }
}
