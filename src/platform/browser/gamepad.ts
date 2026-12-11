import { readPad, type GamepadControls } from "../../domain/input/gamepad.ts";

export function pollController(source: Pick<Navigator, "getGamepads">): {
  pad: GamepadControls;
  label: string;
} {
  let devices: Gamepad[] = [];
  try {
    devices = Array.from(source.getGamepads?.() ?? []).filter((pad): pad is Gamepad =>
      Boolean(pad?.connected),
    );
  } catch {
    // Browser focus or permission may prevent access; keyboard remains usable.
  }
  const standard = devices.find((pad) => pad.mapping === "standard");
  return {
    pad: readPad(standard),
    label: standard
      ? "手柄已连接 · 标准映射"
      : devices.length
        ? "手柄映射不标准 · 请用键盘"
        : "手柄未连接 · 键盘可用",
  };
}
