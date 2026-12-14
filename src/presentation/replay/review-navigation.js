const visible = (el) =>
  Boolean(el && !el.closest("[hidden], [inert]") && el.getClientRects().length);
function padDirection(pressed, axes) {
  if (pressed(12)) return "ArrowUp";
  if (pressed(13)) return "ArrowDown";
  if (pressed(14)) return "ArrowLeft";
  if (pressed(15)) return "ArrowRight";
  const x = axes?.[0] ?? 0;
  const y = axes?.[1] ?? 0;
  if (Math.max(Math.abs(x), Math.abs(y)) < 0.6) return null;
  return Math.abs(x) > Math.abs(y)
    ? x > 0
      ? "ArrowRight"
      : "ArrowLeft"
    : y > 0
      ? "ArrowDown"
      : "ArrowUp";
}

/** One input owner per frame. The driver supplies the same raw pad sample it uses for driving. */
export function installReviewNavigation(dialog, close, replayShoulder) {
  const node = (id) => document.getElementById(id);
  let scopeBefore = null;
  let deviceBefore = null;
  let directionBefore = 0;
  let upBefore = false;
  let backBefore = false;
  let armed = false;
  let confirm = false;
  let back = false;
  let shoulderBefore = 0;
  let quick = null;
  let options = {};

  const actionsIn = (root) => [...root.querySelectorAll("button")];
  const byIds = (...ids) => ids.map(node);
  function scopeFor() {
    if (dialog.open)
      return { key: dialog, actions: actionsIn(dialog), back: close, shoulder: replayShoulder };
    const exit = node("examExitConfirm");
    if (exit?.open) return { key: exit, actions: actionsIn(exit), back: options.cancelExamExit };
    const pause = node("sidePause");
    if (pause?.open) return { key: pause, actions: actionsIn(pause), back: options.closePause };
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
    if (visible(paper)) {
      // Keep the home control last for directional navigation, regardless of its visual position.
      const home = node("examBackHome");
      const actions = actionsIn(paper).filter((action) => action !== home);
      return { key: paper, actions: [...actions, home], back: options.examBack };
    }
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
  function move(scope, direction) {
    const actions = enabled(scope);
    const i = actions.indexOf(document.activeElement);
    const step = direction === "ArrowRight" || direction === "ArrowDown" ? 1 : -1;
    if (i >= 0 && scope.key === node("sidePause")) {
      const horizontal = direction === "ArrowRight" || direction === "ArrowLeft";
      const center = (el) => {
        const { x, y, width, height } = el.getBoundingClientRect();
        return [x + width / 2, y + height / 2];
      };
      const [a, b] = center(actions[i]);
      let best = Infinity;
      let target;
      for (const action of actions) {
        const [x, y] = center(action);
        const primary = step * (horizontal ? x - a : y - b);
        if (primary < 3) continue;
        const across = Math.abs(horizontal ? y - b : x - a);
        const score = primary + across * 4;
        if (score >= best) continue;
        best = score;
        target = action;
      }
      target?.focus();
      return;
    }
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
      else if (options.examActive && !node("endStation").hidden) options.openExamActions?.();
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
    const hudInputs =
      scope.key === node("sidePause") ||
      (options.gameHud && !dialog.open) ||
      scope.key === node("examScreen") ||
      (scope.key === dialog && dialog.classList.contains("game-hud-replay"));
    const direction = padDirection(pressed, hudInputs ? device.axes : null);
    const shoulder = hudInputs ? Number(pressed(5)) - Number(pressed(4)) : 0;
    const a = pressed(0);
    if (!armed) {
      armed = !direction && !a && !b && !shoulder && scope.canArm !== false;
      shoulderBefore = shoulder;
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
    if (shoulder && !shoulderBefore) scope.shoulder?.(shoulder);
    shoulderBefore = shoulder;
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
    if (event.key === "Escape" && scope.key === node("examScreen")) {
      event.preventDefault();
      scope.back?.();
    } else if (["ArrowUp", "ArrowLeft", "ArrowDown", "ArrowRight"].includes(event.key)) {
      event.preventDefault();
      move(scope, event.key);
    }
  };
  window.addEventListener("keydown", keydown);
  const dispose = () => window.removeEventListener("keydown", keydown);
  return Object.assign(dispose, { step });
}
