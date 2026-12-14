const visible = (el) =>
  Boolean(el && !el.closest("[hidden], [inert]") && el.getClientRects().length);
const padDirection = (pressed) =>
  Number(pressed(13) || pressed(15)) - Number(pressed(12) || pressed(14));

/** One input owner per frame. The driver supplies the same raw pad sample it uses for driving. */
export function installReviewNavigation(dialog, close) {
  const node = (id) => document.getElementById(id);
  let scopeBefore = null;
  let deviceBefore = null;
  let directionBefore = 0;
  let upBefore = false;
  let backBefore = false;
  let armed = false;
  let confirm = false;
  let back = false;
  let quick = null;
  let options = {};

  const actionsIn = (root) => [...root.querySelectorAll("button")];
  const byIds = (...ids) => ids.map(node);
  function scopeFor() {
    if (dialog.open) return { key: dialog, actions: actionsIn(dialog), back: close };
    const handbook = node("driveManualSheet");
    if (handbook?.matches(":popover-open"))
      return { key: handbook, actions: actionsIn(handbook), back: () => handbook.hidePopover() };
    const recovery = node("padRecovery");
    if (visible(recovery))
      return { key: recovery, actions: actionsIn(recovery), canArm: options.recoveryReady };
    if (visible(node("retryScene")))
      return {
        key: "scene-retry",
        actions: byIds("retryScene", "exitScene"),
      };
    const paper = node("examScreen");
    if (visible(paper)) return { key: paper, actions: actionsIn(paper) };
    if (options.examDone)
      return {
        key: "exam-result",
        actions: byIds("nextStation", "openReplay", "exitExam"),
      };
    const tutorial = document.querySelector("[data-guide-result]");
    if (visible(tutorial))
      return {
        key: tutorial,
        actions: [...actionsIn(tutorial), ...byIds("openReplay", "retryTraining", "reset")],
        back: () => tutorial.querySelector("[data-guide-exit]")?.click(),
      };
    if (options.trainingResult)
      return {
        key: "training-result",
        actions: byIds(
          "openReplay",
          "retryTraining",
          "resumeTraining",
          "reviewPath",
          "returnExam",
          "reset",
        ),
        back: options.trainingBack,
      };
    if (quick === "retrain" && visible(node("returnExam")) && options.parked)
      return { key: "retrain-quick", actions: byIds("returnExam"), back: leaveQuick };
    if (quick === "exam" && options.parked && visible(node("endStation")))
      return {
        key: "exam-quick",
        actions: byIds("endStation", "exitExam"),
        back: leaveQuick,
      };
    quick = null;
    return null;
  }
  function leaveQuick() {
    quick = null;
    options.focusDrive?.();
  }
  function enabled(scope) {
    return scope.actions.filter((el) => visible(el) && !el.disabled);
  }
  function move(scope, step) {
    const actions = enabled(scope);
    const i = actions.indexOf(document.activeElement);
    actions[
      i < 0 ? (step > 0 ? 0 : actions.length - 1) : (i + actions.length + step) % actions.length
    ]?.focus({ preventScroll: scope.key === "training-result" || scope.key === "exam-result" });
  }
  function step(device, nextOptions) {
    options = nextOptions;
    if (document.hidden || !document.hasFocus()) {
      scopeBefore = deviceBefore = quick = null;
      upBefore = backBefore = false;
      return false;
    }
    const pressed = (i) => (device?.buttons[i]?.value ?? 0) > 0.5;
    const up = pressed(12);
    let scope = scopeFor();
    const b = pressed(1);
    const exitGuide = document.querySelector("[data-guide-exit]");
    if (!scope && options.guideAuto && b && !backBefore && visible(exitGuide)) {
      backBefore = true;
      exitGuide.click();
      return true;
    }
    backBefore = b;
    if (!scope && up && !upBefore && options.parked) {
      if (visible(node("returnExam"))) quick = "retrain";
      else if (options.examActive && visible(node("endStation"))) quick = "exam";
      scope = scopeFor();
    }
    upBefore = up;
    if (!scope || !device) {
      scopeBefore = deviceBefore = null;
      return Boolean(scope);
    }
    const identity = device.index + ":" + device.id;
    if (scopeBefore !== scope.key || deviceBefore !== identity) {
      const keepFocus = scope.actions.includes(document.activeElement);
      scopeBefore = scope.key;
      deviceBefore = identity;
      directionBefore = 0;
      armed = confirm = back = false;
      if (
        !keepFocus &&
        (typeof scope.key === "string" || scope.key.matches?.("[data-guide-result]"))
      ) {
        enabled(scope)[0]?.focus({ preventScroll: true });
      }
    }
    const direction = padDirection(pressed);
    const a = pressed(0);
    if (!armed) {
      armed = !direction && !a && !b && scope.canArm !== false;
      // Recovery starts with a heading focus; once neutral, show A's default target visibly.
      if (
        armed &&
        scope.key === node("padRecovery") &&
        !enabled(scope).includes(document.activeElement)
      )
        enabled(scope)[0]?.focus({ preventScroll: true });
      return true;
    }
    if (direction && direction !== directionBefore) move(scope, direction);
    directionBefore = direction;
    if (!b && a) confirm = true;
    if (b && scope.back) {
      back = true;
      confirm = false;
    }
    if (!b && back) {
      back = false;
      scope.back?.();
    } else if (!a && confirm) {
      confirm = false;
      if (scope.canArm === false) return true;
      const actions = enabled(scope);
      if (scope.key === "exam-quick" || scope.key === "retrain-quick") quick = null;
      (actions.includes(document.activeElement) ? document.activeElement : actions[0])?.click();
    }
    return true;
  }
  const keydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.target.matches("input")) return;
    const scope = scopeFor();
    if (!scope) return;
    const story = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };
    const direction = story[event.key];
    if (direction) {
      event.preventDefault();
      move(scope, direction);
    }
  };
  window.addEventListener("keydown", keydown);
  const dispose = () => window.removeEventListener("keydown", keydown);
  return Object.assign(dispose, { step });
}
