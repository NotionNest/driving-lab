import type { GamepadControls } from "./gamepad.ts";

export function isNeutral(pad: GamepadControls): boolean {
  return (
    Math.abs(pad.steer) <= 0.02 &&
    pad.gas <= 0.02 &&
    pad.brake <= 0.02 &&
    pad.clutch <= 0.02 &&
    !pad.shift &&
    !pad.reset &&
    !pad.submit &&
    !pad.lower &&
    !pad.view &&
    !pad.hand &&
    !pad.look
  );
}

/** Stops accepting a controller if the pad used for this run vanishes or is replaced. */
export function createPadRecovery() {
  let active: string | null = null;
  let paused = false;
  let waitForNeutral = false;
  let observed: string | null = null;
  let neutral = false;

  return {
    observe(device: string | null, controls: GamepadControls, driving = true) {
      observed = device;
      neutral = device !== null && isNeutral(controls);
      if (active !== null && device !== active) {
        if (driving) paused = true;
        else {
          active = null;
          waitForNeutral = true;
        }
      }
      if (paused) return false;
      if (waitForNeutral && neutral) waitForNeutral = false;
      if (waitForNeutral || device === null) return false;
      if (driving && !neutral) active = device;
      return true;
    },
    deviceLost(device: string) {
      if (device === active) paused = true;
    },
    isPaused: () => paused,
    canResumeWithPad: () => paused && neutral,
    hasPad: () => observed !== null,
    resumeWithPad() {
      if (!paused || !neutral) return false;
      active = observed;
      paused = false;
      waitForNeutral = false;
      return true;
    },
    resumeWithKeyboard() {
      if (!paused) return false;
      paused = false;
      active = null;
      waitForNeutral = true;
      return true;
    },
    reset() {
      waitForNeutral ||= paused;
      active = observed = null;
      neutral = paused = false;
    },
  };
}
