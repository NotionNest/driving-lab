import DriveCore from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import Side from "../../domain/training/side.js";
import Roads from "../../domain/training/roads.js";
import { createReplaySurface, replaySurfaceMarkup } from "./scene-surface.js";
import { comparisonMarkup, createSideComparison } from "./side-comparison.js";
import { installReviewNavigation } from "./review-navigation.js";
import "./replay.css";
import "./exam-handbook.css";

export function createReplayPlayer() {
  const dialog = document.createElement("dialog");
  dialog.className = "replay-dialog";
  dialog.setAttribute("aria-labelledby", "replay-title");
  dialog.innerHTML = `
    <header class="replay-header">
      <div><div class="overline">驾校任务手册 · 失误复盘</div><h2 id="replay-title">失败回放</h2></div>
      <button type="button" data-replay="close">关闭</button>
    </header>
    <p class="replay-detail" data-marker=""></p>
    <div class="replay-original">
      ${replaySurfaceMarkup}
    </div>
    ${comparisonMarkup}
    <div class="replay-scrubber">
      <label id="replay-position" for="replay-timeline">回放进度</label>
      <div class="replay-clocks">
        <span>片段进度 <output id="replay-elapsed" for="replay-timeline"></output></span>
        <span>本关驾驶用时 <output id="replay-drive-time" for="replay-timeline"></output></span>
        <span>距标记 <output id="replay-offset" for="replay-timeline"></output></span>
      </div>
      <small class="pilot-replay-help" hidden>LB 标记前 · RB 标记 · B 返回</small>
      <span class="replay-mark" aria-hidden="true">◆ <span></span></span>
      <input id="replay-timeline" type="range" min="0" value="0" step="1" />
    </div>
    <p class="replay-telemetry"></p>
    <section class="replay-drill" aria-labelledby="replay-drill-title" hidden>
      <div class="overline">下一次只练这一点</div>
      <h3 id="replay-drill-title"></h3>
      <p data-replay-drill-hint></p>
    </section>
    <div class="replay-actions">
      <button type="button" data-replay="play">从头播放</button>
      <button type="button" data-replay="before">标记前 1 秒</button>
      <button type="button" data-replay="jump">跳到标记</button>
      <button type="button" class="primary" data-replay="target" hidden>开始目标重练</button>
      <button type="button" class="primary" data-replay="retry" hidden>重练本项</button>
    </div>`;
  document.body.append(dialog);
  const $ = (selector) => dialog.querySelector(selector);
  const original = $(".replay-original");
  const overview = createReplaySurface(original, "overview", stop);
  const comparison = createSideComparison($(".replay-compare"), stop);
  const slider = $("#replay-timeline");
  const play = $('[data-replay="play"]');
  const before = $('[data-replay="before"]');
  const jump = $('[data-replay="jump"]');
  const target = $('[data-replay="target"]');
  const retry = $('[data-replay="retry"]');
  const disposeNavigation = installReviewNavigation(dialog, close, (direction) => {
    if (!dialog.classList.contains("side-pilot-replay")) return;
    (direction < 0 && !before.hidden ? before : jump).click();
  });
  let launcher;
  let item,
    staged,
    retryAction,
    targetAction,
    index = 0,
    timer = 0,
    request = 0;

  function render(i) {
    index = i;
    slider.value = String(i);
    const { frames, marker } = item.clip;
    const frame = frames[i];
    const relative = frame.at - frames[0].at;
    const end = frames.at(-1);
    const elapsed = relative.toFixed(2) + " / " + (end.at - frames[0].at).toFixed(2) + " 秒";
    const driveTime = frame.time.toFixed(2) + " 秒";
    const offset = frame.at - end.at;
    const markerOffset =
      i === frames.length - 1
        ? "0.00 秒 · 标记帧"
        : (offset < 0 ? "−" : "+") + Math.abs(offset).toFixed(2) + " 秒";
    $("#replay-elapsed").textContent = elapsed;
    $("#replay-drive-time").textContent = driveTime;
    $("#replay-offset").textContent = markerOffset;
    slider.setAttribute(
      "aria-valuetext",
      "片段进度 " + elapsed + "，本关驾驶用时 " + driveTime + "，距标记 " + markerOffset,
    );
    $(".replay-telemetry").textContent =
      "车速 " +
      Math.round(Math.abs(frame.v) * 0.24) +
      " km/h · " +
      frame.gear +
      " 挡" +
      " · " +
      (frame.steer > 0.03 ? "向右转" : frame.steer < -0.03 ? "向左转" : "方向接近回正");
    Object.assign(staged, frame);
    const trail = frames.slice(0, i + 1);
    const pin = i === frames.length - 1 ? marker : null;
    if (item.compareSide) comparison.draw({ state: staged, frame, marker: pin, trail });
    else overview.draw(staged, pin, false, trail);
  }

  function stop() {
    cancelAnimationFrame(request);
    request = 0;
    play.textContent = !item || index >= item.clip.frames.length - 1 ? "从头播放" : "播放";
  }

  const sceneReady = () =>
    item?.compareSide
      ? Boolean($("#replay-cockpit") && $("#replay-outside"))
      : Boolean($("#replay-map"));

  function advance(now) {
    if (!sceneReady()) return stop();
    const { frames } = item.clip;
    const at = (now - timer) / 1000;
    let i = index;
    while (i + 1 < frames.length && frames[i + 1].at <= at) i++;
    if (i !== index) render(i);
    if (i === frames.length - 1 || !sceneReady()) stop();
    else request = requestAnimationFrame(advance);
  }
  play.onclick = () => {
    if (request) return stop();
    if (!sceneReady()) return;
    const { frames } = item.clip;
    if (index === frames.length - 1) render(0);
    timer = performance.now() - frames[index].at * 1000;
    play.textContent = "暂停";
    request = requestAnimationFrame(advance);
  };
  jump.onclick = () => {
    render(item.clip.frames.length - 1);
    stop();
  };
  function frameBeforeMarker(frames) {
    const targetTime = frames.at(-1).at - 1;
    return Math.max(
      0,
      frames.findLastIndex(({ at }) => at <= targetTime),
    );
  }
  before.onclick = () => {
    render(frameBeforeMarker(item.clip.frames));
    stop();
  };
  slider.oninput = () => {
    render(Number(slider.value));
    stop();
  };
  function close() {
    stop();
    comparison.close();
    overview.close();
    if (dialog.open) {
      dialog.close();
      const origin = launcher;
      launcher = null;
      if (origin?.isConnected) origin.focus({ preventScroll: true });
    }
  }
  $('[data-replay="close"]').onclick = close;
  dialog.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  retry.onclick = () => {
    const action = retryAction;
    close();
    action?.();
  };

  target.onclick = () => {
    const action = targetAction;
    close();
    action?.();
  };

  return {
    open(entry, onRetry, onTarget = null, sidePilot = false) {
      stop();
      comparison.close();
      overview.close();
      if (!dialog.open) launcher = document.activeElement;
      const exam = document.getElementById("examScreen");
      const fromScorecard = Boolean(exam && !exam.hidden && exam.querySelector(".examList .bad"));
      item = {
        ...entry,
        compareSide: entry.compareSide || (fromScorecard && entry.mode === "side"),
      };
      retryAction = onRetry;
      targetAction = onTarget;
      const hasDrill = Boolean(onTarget && entry.drill);
      $(".replay-drill").hidden = target.hidden = !hasDrill;
      retry.classList.toggle("primary", !hasDrill);
      if (hasDrill) {
        $("#replay-drill-title").textContent = entry.drill.title;
        $("[data-replay-drill-hint]").textContent = entry.drill.hint;
      }
      const { mode, grade, clip, detail } = item;
      staged = DriveCore.start(mode);
      if (mode === "side") Side.init(staged);
      else if (mode === "hill") Hill.init(staged, grade);
      else if (mode === "curve" || mode === "corner") Roads.init(staged, mode);
      const last = clip.frames.length - 1;
      const marker = clip.marker;
      $(".replay-detail").textContent =
        marker.kind === "incident"
          ? "首个记录点：" +
            marker.label +
            "（驾驶计时 " +
            clip.frames[last].time.toFixed(1) +
            " 秒）。结算：" +
            detail
          : "结算：" + detail + "。圆圈标记结算位置。";
      $(".replay-detail").dataset.marker = marker.kind;
      $(".replay-mark span").textContent = marker.kind === "incident" ? "首次失误" : "结算";
      slider.max = String(last);
      slider.disabled = play.disabled = jump.disabled = last === 0;
      retry.hidden = !onRetry;
      original.hidden = Boolean(item.compareSide);
      before.hidden = !(sidePilot || item.compareSide || marker.kind === "incident");
      before.disabled = last === 0;
      dialog.classList.toggle("is-comparing", Boolean(item.compareSide));
      dialog.classList.toggle("side-pilot-replay", sidePilot);
      $(".pilot-replay-help").hidden = !sidePilot;
      if (!dialog.open) dialog.showModal();
      if (item.compareSide) comparison.open();
      else void overview.open(mode, false);
      render(fromScorecard && marker.kind === "incident" ? frameBeforeMarker(clip.frames) : last);
      stop();
      (play.disabled ? $('[data-replay="close"]') : play).focus({ preventScroll: true });
    },
    isOpen: () => dialog.open,
    navigatePad: disposeNavigation.step,
    close,
    dispose() {
      close();
      disposeNavigation();
      dialog.remove();
    },
  };
}
