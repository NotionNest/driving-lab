import { pollController } from "../../platform/browser/gamepad.ts";

const SELECTOR = 'button, summary, input[type="range"], select';
const available = (el) => {
  if (el.disabled || el.closest("[hidden], [inert]") || !el.getClientRects().length) return false;
  const closedSheet = el.closest("details:not([open])");
  return !closedSheet || el === closedSheet.querySelector(":scope > summary");
};
const adjust = (el, direction) => {
  const old = el.value;
  if (el.matches('input[type="range"]')) {
    const steps = Number(el.dataset.stationSteps) || 1;
    if (direction > 0) el.stepUp(steps);
    else el.stepDown(steps);
    if (el.value === old) return true;
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  if (el.matches("select")) {
    el.selectedIndex = Math.min(el.length - 1, Math.max(0, el.selectedIndex + direction));
    if (el.value !== old) el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }
  return false;
};

export function installStationNavigation(root, back) {
  let raf;
  let last = "";
  let lastDevice = null;
  let nextRepeat = 0;
  let armed = false;
  let confirm = false;
  let cancel = false;

  function goBack() {
    const sheet = root.querySelector("details[data-station-sheet][open]");
    if (!sheet) return back();
    sheet.open = false;
    sheet.querySelector("summary")?.focus();
  }
  function inputs() {
    const activeSheet = root.querySelector("details[data-station-sheet][open]");
    const scope = activeSheet ?? root;
    return [...scope.querySelectorAll(SELECTOR)].filter(available);
  }
  function move(direction, horizontal) {
    const choices = inputs();
    if (!choices.length) return;
    const current = document.activeElement;
    const index = choices.indexOf(current);
    if (horizontal && index >= 0 && adjust(current, direction)) return;
    const start = direction > 0 ? 0 : choices.length - 1;
    choices[index < 0 ? start : (index + direction + choices.length) % choices.length].focus();
  }
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const { device, status } = pollController(navigator);
    if (status !== "ready" || !root.isConnected || document.hidden || !document.hasFocus()) {
      lastDevice = null;
      return;
    }
    const pressed = (i) => (device.buttons[i]?.value ?? 0) > 0.5;
    // Calibration measures the stick; only the D-pad moves its menu focus.
    const calibrating = root.classList.contains("ui-view-controller");
    const x = calibrating ? 0 : (device.axes?.[0] ?? 0);
    const y = calibrating ? 0 : (device.axes?.[1] ?? 0);
    const stick =
      Math.max(Math.abs(x), Math.abs(y)) >= 0.6
        ? Math.abs(x) > Math.abs(y)
          ? x > 0
            ? "right"
            : "left"
          : y > 0
            ? "down"
            : "up"
        : "";
    const direction = pressed(12)
      ? "up"
      : pressed(13)
        ? "down"
        : pressed(14)
          ? "left"
          : pressed(15)
            ? "right"
            : stick;
    const a = pressed(0);
    const b = pressed(1);
    const identity = device.index + ":" + device.id;
    if (identity !== lastDevice) {
      lastDevice = identity;
      armed = confirm = cancel = false;
      last = "";
    }
    if (!armed) {
      armed = !direction && !a && !b;
      return;
    }
    if (direction && (direction !== last || now >= nextRepeat)) {
      move(
        direction === "left" || direction === "up" ? -1 : 1,
        ["left", "right"].includes(direction),
      );
      nextRepeat = now + (direction === last ? 110 : 380);
    }
    last = direction;
    if (b) {
      cancel = true;
      confirm = false;
    } else if (cancel) {
      cancel = false;
      goBack();
      return;
    } else if (a) confirm = true;
    else if (confirm) {
      confirm = false;
      const choices = inputs();
      const active = document.activeElement;
      if (choices.includes(active)) {
        if (active.matches("button, summary")) active.click();
      } else choices[0]?.focus();
    }
  }
  function keydown(event) {
    const activeSheet = root.querySelector("details[data-station-sheet][open]");
    if (event.key === "Tab" && activeSheet) {
      const choices = inputs();
      const i = choices.indexOf(document.activeElement);
      if (i === -1 || (event.shiftKey ? i === 0 : i === choices.length - 1)) {
        event.preventDefault();
        choices[event.shiftKey ? choices.length - 1 : 0]?.focus();
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      goBack();
    } else if (
      ["ArrowDown", "ArrowUp"].includes(event.key) &&
      !event.altKey &&
      !event.ctrlKey &&
      !event.metaKey &&
      !event.target.matches("select")
    ) {
      event.preventDefault();
      move(event.key === "ArrowDown" ? 1 : -1, false);
    }
  }
  root.addEventListener("keydown", keydown);
  raf = requestAnimationFrame(frame);
  return () => {
    cancelAnimationFrame(raf);
    root.removeEventListener("keydown", keydown);
  };
}
