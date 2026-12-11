import { type ControllerProfile } from "../../domain/input/calibration.ts";
import { readPad, type GamepadControls } from "../../domain/input/gamepad.ts";

export type ControllerStatus = "ready" | "unsupported" | "waiting" | "unavailable";
export interface ControllerFrame {
  pad: GamepadControls;
  status: ControllerStatus;
  label: string;
  device: Gamepad | null;
}

const LABELS: Record<ControllerStatus, string> = {
  ready: "手柄已连接 · 标准映射",
  unsupported: "手柄映射不标准 · 请用键盘",
  waiting: "手柄未连接 · 键盘可用",
  unavailable: "无法读取手柄 · 键盘可用",
};

export function pollController(
  source: Pick<Navigator, "getGamepads">,
  profile?: ControllerProfile,
): ControllerFrame {
  let status: ControllerStatus;
  let device: Gamepad | null = null;
  try {
    if (typeof source.getGamepads !== "function") {
      status = "unavailable";
    } else {
      const devices = Array.from(source.getGamepads()).filter((pad): pad is Gamepad =>
        Boolean(pad?.connected),
      );
      const standard = devices.find((pad) => pad.mapping === "standard");
      status = standard ? "ready" : devices.length ? "unsupported" : "waiting";
      device = standard ?? devices[0] ?? null;
    }
  } catch {
    status = "unavailable";
  }
  return {
    pad: readPad(status === "ready" ? device : null, profile),
    status,
    label: LABELS[status],
    device,
  };
}
