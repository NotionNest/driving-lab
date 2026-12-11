import DriveCore from "../vehicle/simulation.js";
import Side from "./side.js";

const goal = (title, hint, checks) => Object.freeze({ title, hint, checks: Object.freeze(checks) });

export const SIDE_DRILLS = Object.freeze({
  turn: goal(
    "绕开前车后角",
    "在右后视镜盯住前车后角，慢倒形成斜角。接着回正方向并停稳，先不用把整车停进车位。",
    ["diagonal", "centered", "stopped", "clean"],
  ),
  entry: goal(
    "让车尾入框",
    "对照右后视镜和车位边线：让车尾两角先进框，再刹停。车头可以先留在外面。",
    ["rearInside", "stopped", "clean"],
  ),
  curb: goal(
    "车尾入框，不压路沿",
    "看右后视镜里的路沿。车尾两角进框后就停下来，先练控制车尾与路沿的间距。",
    ["rearInside", "stopped", "clean"],
  ),
  rear: goal(
    "车尾入框，避开后车",
    "对照后视镜里后车的前角。让车尾两角进框，再在碰到后车之前停稳。",
    ["rearInside", "stopped", "clean"],
  ),
  align: goal(
    "车身与路沿平行",
    "车尾入框后再修正车头。用两侧后视镜对照车身和路沿，确认整车入框、平行后停车。",
    ["inside", "parallel", "stopped", "clean"],
  ),
});

export const SIDE_DRILL_LABELS = Object.freeze({
  diagonal: "倒出了入位斜角",
  centered: "方向已回正",
  rearInside: "车尾两角已入框",
  inside: "整车已入框",
  parallel: "车身与路沿平行",
  stopped: "车辆已停稳",
  clean: "未碰车或压线",
});

/** Select just one goal. The first recorded incident takes priority over parking position. */
export function recommendSideDrill(result) {
  if (result.pass || !result.stopped) return null;
  const first = result.events[0]?.reason;
  if (first === "碰到前车") return SIDE_DRILLS.turn;
  if (first === "压到路沿线") return SIDE_DRILLS.curb;
  if (first === "碰到后车") return SIDE_DRILLS.rear;
  if (first || !result.inside) return SIDE_DRILLS.entry;
  if (!result.neat) return SIDE_DRILLS.align;
  return null;
}

/** Read only: drill criteria never feed the main simulator or the exam score. */
export function evaluateSideDrill(drill, state) {
  const points = DriveCore.shape(state);
  const result = Side.score(state, points);
  const { x, y, w, h } = Side.bay;
  const facts = {
    diagonal: state.side.stage >= 2,
    centered: Math.abs(state.steer) <= 0.08,
    rearInside: points
      .slice(2)
      .every(([px, py]) => px > x + 1 && px < x + w - 1 && py > y + 1 && py < y + h - 1),
    inside: result.inside,
    parallel: result.neat,
    stopped: result.stopped,
    clean: state.hits === 0,
  };
  const met = drill.checks.map((check) => facts[check]);
  return {
    met,
    status: !facts.clean ? "incident" : met.every(Boolean) ? "achieved" : "active",
    reason: result.events[0]?.reason ?? "发生接触或越界",
  };
}
