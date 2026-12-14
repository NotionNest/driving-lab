import { pollController } from "../../platform/browser/gamepad.ts";

/** Only active on the review dialog or exam paper, never in live driving. */
export function installReviewNavigation(dialog, close) {
  let frame;
  let scopeBefore;
  let deviceBefore;
  let previousDirection = 0;
  let armed = false;
  let confirm = false;
  let back = false;
  function scopeForReview() {
    const exam = document.getElementById("examScreen");
    return dialog.open ? dialog : exam && !exam.hidden ? exam : null;
  }
  function buttons(scope) {
    return [...scope.querySelectorAll("button:not(:disabled)")].filter(
      (el) => !el.closest("[hidden]") && el.getClientRects().length,
    );
  }
  function move(scope, step) {
    const actions = buttons(scope);
    const i = actions.indexOf(document.activeElement);
    actions[
      i < 0 ? (step > 0 ? 0 : actions.length - 1) : (i + actions.length + step) % actions.length
    ]?.focus();
  }
  function update() {
    frame = requestAnimationFrame(update);
    const scope = scopeForReview();
    if (!scope || document.hidden || !document.hasFocus()) {
      scopeBefore = null;
      return;
    }
    const { status, device, pad } = pollController(navigator);
    if (status !== "ready") {
      deviceBefore = null;
      return;
    }
    const identity = device.index + ":" + device.id;
    if (scopeBefore !== scope || deviceBefore !== identity) {
      scopeBefore = scope;
      deviceBefore = identity;
      previousDirection = 0;
      armed = confirm = back = false;
    }
    const pressed = (i) => (device.buttons[i]?.value ?? 0) > 0.5;
    const direction = Number(pressed(13) || pressed(15)) - Number(pressed(12) || pressed(14));
    const leave = scope === dialog && pressed(1);
    if (!armed) {
      armed = !direction && !pad.submit && !leave;
      return;
    }
    if (direction && direction !== previousDirection) move(scope, direction);
    previousDirection = direction;
    if (!leave && pad.submit) confirm = true;
    if (leave) {
      back = true;
      confirm = false;
    }
    if (!leave && back) {
      back = false;
      close();
    } else if (!pad.submit && confirm) {
      confirm = false;
      const actions = buttons(scope);
      const active = actions.includes(document.activeElement) ? document.activeElement : actions[0];
      active?.click();
    }
  }
  const keydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches("input")) return;
    const directions = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };
    const step = directions[event.key];
    const scope = scopeForReview();
    if (!scope || !step) return;
    event.preventDefault();
    move(scope, step);
  };
  window.addEventListener("keydown", keydown);
  frame = requestAnimationFrame(update);
  return () => {
    window.removeEventListener("keydown", keydown);
    cancelAnimationFrame(frame);
  };
}
