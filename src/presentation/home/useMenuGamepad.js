import { useEffect, useEffectEvent } from "react";
import { pollController } from "../../platform/browser/gamepad.ts";

export function useMenuGamepad(onAction) {
  const dispatch = useEffectEvent(onAction);
  useEffect(() => {
    let frame;
    let activeDevice;
    let previousDirection = 0;
    let armed = false;
    let confirming = false;
    const update = () => {
      const { device, status, pad } = pollController(navigator);
      if (status !== "ready" || document.hidden || !document.hasFocus()) {
        activeDevice = undefined;
        previousDirection = 0;
        armed = false;
        confirming = false;
      } else {
        const identity = device.index + ":" + device.id;
        if (identity !== activeDevice) {
          activeDevice = identity;
          previousDirection = 0;
          armed = false;
          confirming = false;
        }
        const up = (device.buttons?.[12]?.value ?? 0) > 0.5;
        const down = (device.buttons?.[13]?.value ?? 0) > 0.5;
        const direction = Number(down) - Number(up);
        if (!armed) {
          // Ignore the button that woke up the browser's controller API.
          armed = !pad.submit && !up && !down;
        } else {
          if (direction && direction !== previousDirection) dispatch(direction);
          if (pad.submit && !confirming) confirming = true;
          if (!pad.submit && confirming) {
            // Enter on release: the same A press must not also submit the exercise.
            confirming = false;
            dispatch("confirm");
          }
        }
        previousDirection = direction;
      }
      frame = requestAnimationFrame(update);
    };
    frame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(frame);
  }, []);
}
