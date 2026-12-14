import { SIDE_LOOK_LIMIT, VERTICAL_LOOK_LIMIT } from "../../application/game/head-look.ts";

const SENSITIVITY = 0.005;
const limit = (angle, max) => Math.max(-max, Math.min(max, angle));

/** The scene can be rebuilt after WebGL loss. Delegate to its stable host. */
export function installPointerLook(host, canLook, current, signal) {
  let drag = null;
  const matches = (event) => drag && event.pointerId === drag.id;
  function cancel() {
    const old = drag;
    drag = null;
    if (old?.canvas.hasPointerCapture(old.id)) old.canvas.releasePointerCapture(old.id);
  }

  host.addEventListener(
    "pointerdown",
    (event) => {
      if (
        event.pointerType !== "mouse" ||
        event.button !== 2 ||
        !event.target.matches("#road[data-camera=cockpit]") ||
        !canLook()
      )
        return;
      event.preventDefault();
      cancel();
      const canvas = event.target;
      canvas.setPointerCapture(event.pointerId);
      drag = {
        id: event.pointerId,
        canvas,
        x: event.clientX,
        y: event.clientY,
        ...current(),
      };
    },
    { signal },
  );

  host.addEventListener(
    "pointermove",
    (event) => {
      if (!matches(event)) return;
      if (!(event.buttons & 2) || !canLook()) return cancel();
      drag.yaw = limit(drag.yaw + (event.clientX - drag.x) * SENSITIVITY, SIDE_LOOK_LIMIT);
      drag.pitch = limit(drag.pitch - (event.clientY - drag.y) * SENSITIVITY, VERTICAL_LOOK_LIMIT);
      drag.x = event.clientX;
      drag.y = event.clientY;
    },
    { signal },
  );

  for (const eventName of ["pointerup", "pointercancel", "lostpointercapture"]) {
    host.addEventListener(
      eventName,
      (event) => {
        if (matches(event)) cancel();
      },
      { signal },
    );
  }
  host.addEventListener(
    "contextmenu",
    (event) => {
      if (event.target.matches("#road[data-camera=cockpit]") && canLook()) event.preventDefault();
    },
    { signal },
  );
  signal.addEventListener("abort", cancel, { once: true });
  return {
    cancel,
    target() {
      if (drag && (!drag.canvas.isConnected || !canLook())) cancel();
      return drag;
    },
  };
}
