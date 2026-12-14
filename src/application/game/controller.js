import DriveCore from "../../domain/vehicle/simulation.js";
import Manual from "../../domain/vehicle/manual.js";
import Hill from "../../domain/training/hill.js";
import { recommendSideDrill } from "../../domain/training/side-drill.js";
import { createSideDrillPanel } from "../../presentation/drills/side-panel.js";
import Side from "../../domain/training/side.js";
import Roads from "../../domain/training/roads.js";
import * as Exam from "../../domain/training/exam.ts";
import { createReplayRecorder } from "../../domain/replay/recorder.ts";
import { createReplayPlayer } from "../../presentation/replay/player.js";
import VehicleLab from "../../presentation/lab/lab-ui.js";
import { createPadRecovery, isNeutral } from "../../domain/input/pad-recovery.ts";
import { readPad } from "../../domain/input/gamepad.ts";
import "../../presentation/release/recovery.css";
import { pollController } from "../../platform/browser/gamepad.ts";
import "../../presentation/three/side-view.css";
import "../../presentation/gameplay/training-hud.css";
import "../../presentation/gameplay/driving-stage.css";
import { createSimulationClock } from "./clock.ts";
import { easeHeadAngle, SIDE_LOOK_LIMIT } from "./head-look.ts";
import { installPointerLook } from "../../presentation/gameplay/pointer-look.js";
import { LESSONS } from "../../presentation/shell/routes.js";

export function mountGame({
  initialMode = "home",
  onModeChange = () => {},
  onLessonSignal = () => {},
  onControllerChange = () => {},
  getControllerProfile = () => undefined,
} = {}) {
  const $ = (id) => document.getElementById(id),
    E = DriveCore;
  const lifecycle = new AbortController();
  const signal = lifecycle.signal;
  let animation = 0;
  const keys = new Set();
  let attempt = null,
    examPriorManual = false,
    sideChallenge = false,
    sideManual = false,
    grade = 8,
    mode = "idle",
    manual = false,
    state = E.start(mode),
    complete = false,
    prevPad = {},
    previous = performance.now(),
    flashUntil = 0,
    impactUntil = 0,
    impactMessage = "",
    shownHits = 0,
    guideActive = false,
    guideStraight = 0,
    guideReported = false,
    part = "steer";
  const nonDriving = new Set(["home", "catalog", "garage", "lab", "exam", "controller"]);
  const isRoad = (m) => m === "curve" || m === "corner";
  const examRun = () => attempt?.screen === "station";
  const clock = createSimulationClock();
  const padRecovery = createPadRecovery();
  const neutralPad = readPad();
  const deviceKey = (device) => JSON.stringify([device.index, device.id]);
  let examReviewMode = null;
  let headAngle = 0;
  let headPitch = 0;
  let pointerLook;
  function clearInputs() {
    keys.clear();
    headAngle = headPitch = 0;
    pointerLook?.cancel();
    document
      .querySelectorAll("[data-hold].isdown")
      .forEach((key) => key.classList.remove("isdown"));
  }
  function focusPadRecovery() {
    $("pad-recovery-title").focus({ preventScroll: true });
  }
  function refreshPadRecovery() {
    const paused = padRecovery.isPaused();
    const panel = $("padRecovery");
    const changed = panel.hidden === paused;
    if (changed) {
      panel.hidden = !paused;
      $("drive").inert = paused;
    }
    if (!paused) return;
    const ready = padRecovery.canResumeWithPad();
    $("resumePad").disabled = !ready;
    const message = ready
      ? "手柄已回中。按 A 或选「用手柄继续」恢复，原车况和计时不变。"
      : padRecovery.hasPad()
        ? "请松开扳机和所有按键，并让摇杆回中。也可以用键盘继续。"
        : "重新连接手柄，或用键盘继续。挡位、车况和计时都已保留。";
    if ($("padRecoveryText").textContent !== message) $("padRecoveryText").textContent = message;
    if (changed) {
      clearInputs();
      if (!manualOpen()) focusPadRecovery();
      if (!$("drive").hasAttribute("data-immersive")) panel.scrollIntoView({ block: "nearest" });
    }
  }
  function resetPadRecovery() {
    padRecovery.reset();
    refreshPadRecovery();
  }
  function resumeDrive(withPad) {
    // Re-check the most recent hardware sample before the clicked action is applied.
    const { pad, device, status } = pollController(navigator, getControllerProfile());
    padRecovery.observe(status === "ready" ? deviceKey(device) : null, pad);
    if (!(withPad ? padRecovery.resumeWithPad() : padRecovery.resumeWithKeyboard())) return;
    clearInputs();
    prevPad = neutralPad;
    clock.reset();
    refreshPadRecovery();
    focusDrive();
  }
  const recorder = createReplayRecorder();
  const replayPlayer = createReplayPlayer();
  const drillPanel = createSideDrillPanel($("sideDrill"), $("sideDrillStrip"));
  let activeDrill = null;
  const usesGameHud = () => !nonDriving.has(mode) && mode !== "idle";
  const inSideTeaching = () => mode === "side" && !examRun() && !sideChallenge;
  const sidePause = $("sidePause");
  const examExitConfirm = $("examExitConfirm");
  let returnToPause = false;
  const drivePaused = () => sidePause.open;
  let pilotHintAt = 0;
  function closeDrivePause(restoreFocus = true) {
    if (!drivePaused()) return;
    sidePause.close();
    clearInputs();
    clock.reset();
    waitForDriveNeutral = true;
    if (restoreFocus) {
      if (padRecovery.isPaused()) focusPadRecovery();
      else $("sideOpenPause").focus({ preventScroll: true });
    }
  }
  function toggleDrivePause() {
    if (drivePaused()) return closeDrivePause();
    if (!usesGameHud() || !scene3d || padRecovery.isPaused() || replayPlayer.isOpen()) return;
    clearInputs();
    clock.reset();
    sidePause.showModal();
  }
  function setDrill(goal) {
    activeDrill = goal;
    drillPanel.reset(goal);
    $("pauseRestartDrill").hidden = $("pauseExitDrill").hidden = !goal;
  }
  function focusDrive() {
    if (usesGameHud()) return $("sideOpenPause").focus({ preventScroll: true });
    const title = $("modeTitle");
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
    title.scrollIntoView({ block: "nearest" });
  }
  const examReplays = new Map();
  let trainingReplay = null;
  let startAligned = false;
  const replayModes = new Set(Exam.courses.map(({ id }) => id));
  const recordsReplay = () => replayModes.has(mode);

  function clearReplay() {
    replayPlayer.close();
    trainingReplay = null;
    $("failureReview").hidden = true;
    $("resumeTraining").hidden = true;
  }
  function captureIncident() {
    if (state.road?.first) {
      recorder.incident(state, "压线或越界 · " + state.road.first.phase, state.road.first);
    } else if (state.side?.events.length) {
      const first = state.side.events[0];
      recorder.incident(state, first.reason, first);
    } else if (state.hill?.leftLane) {
      recorder.incident(state, "驶出坡道车道");
    } else if (state.hill?.rollback > Hill.limit) {
      recorder.incident(state, "溜车超过本关限值");
    } else if (state.hill && state.manual.stalls) {
      recorder.incident(state, "坡道熄火");
    } else if (state.hits) recorder.incident(state, "碰线或越界");
  }
  function showFailure(detail) {
    if (!recordsReplay()) return null;
    trainingReplay = {
      mode,
      grade: state.hill?.grade ?? grade,
      compareSide: inSideTeaching(),
      drill: inSideTeaching() ? recommendSideDrill(Side.score(state, E.shape(state))) : null,
      detail,
      clip: recorder.failure(state, detail),
    };
    $("failureReview").hidden = false;
    $("retryTraining").hidden = Boolean(examRun());
    $("resumeTraining").hidden = complete || Boolean(examRun());
    return trainingReplay;
  }
  function retryTraining(goal = null) {
    if (!examRun() && trainingReplay) {
      keys.clear();
      restart(startAligned, goal);
      focusDrive();
    }
  }
  function openReplay(entry, retry) {
    keys.clear();
    replayPlayer.open(
      entry,
      retry,
      entry.drill && retry ? () => retryTraining(entry.drill) : null,
      true,
    );
  }
  let scene3d = null;
  let loading3d = false;
  const trainingViews = ["cockpit", "overview", "bumper", "chase"];
  let view = "cockpit";
  let viewRequest = 0;
  let waitForDriveNeutral = false;
  const lockedCockpit = () => examRun() || (mode === "side" && sideChallenge);

  function viewNote(text = "", failed = false) {
    const overlay = $("sceneMessage");
    $("side3dStatus").textContent = text;
    $("retryScene").hidden = $("exitScene").hidden = !failed;
    overlay.hidden = !text;
    $("drive").dataset.scene = failed ? "error" : text ? "loading" : scene3d ? "ready" : "off";
    $("endStation").disabled = !scene3d;
    if (failed) $("retryScene").focus({ preventScroll: true });
  }
  function leave3D() {
    viewRequest++;
    loading3d = false;
    scene3d?.dispose();
    scene3d = null;
    viewNote();
    updateViewButton();
  }
  function pauseScene(message) {
    leave3D();
    clearInputs();
    waitForDriveNeutral = true;
    closeDrivePause(false);
    clock.reset();
    viewNote(message, true);
  }
  async function loadScene() {
    if (nonDriving.has(mode) || scene3d || loading3d) return;
    const request = ++viewRequest;
    const course = mode;
    loading3d = true;
    clearInputs();
    viewNote("正在加载 3D 场地，驾驶已暂停。");
    try {
      const { createCourseScene } = await import("../../presentation/three/course-scene.js");
      if (request !== viewRequest) return;
      scene3d = createCourseScene(
        $("side3dSurface"),
        () => {
          if (request === viewRequest)
            pauseScene("3D 画面中断，当前一轮已暂停。重新加载后可继续。");
        },
        { view, course, coaching: !lockedCockpit() },
      );
      loading3d = false;
      clock.reset();
      viewNote();
      updateViewButton();
      draw();
    } catch (error) {
      if (request !== viewRequest) return;
      pauseScene(
        error?.message === "WebGL 2 unavailable"
          ? "无法启动 3D 驾驶：当前浏览器不可用 WebGL 2。请开启图形加速或换一个支持 WebGL 2 的浏览器。"
          : "无法加载 3D 场地，当前一轮已暂停。可重试或离开。",
      );
    }
  }
  function draw() {
    if (!scene3d) return;
    const inspect = complete && view === "overview";
    const trail = inspect ? (state.side?.trail ?? state.road?.trail ?? []) : [];
    const marker = inspect ? (state.side?.events[0] ?? state.road?.first ?? null) : null;
    try {
      scene3d.draw(state, marker, true, inSideTeaching() && !complete, trail, headAngle, headPitch);
    } catch {
      pauseScene("3D 绘制中断，当前一轮已暂停。重新加载后可继续。");
    }
  }
  function paintHint(message, warn = false) {
    const hint = $("hint");
    if (hint.textContent !== message || hint.classList.contains("warn") !== warn) {
      hint.textContent = message;
      pilotHintAt = performance.now();
    }
    hint.classList.toggle("warn", warn);
    hint.toggleAttribute(
      "data-faded",
      mode === "side" && !warn && performance.now() - pilotHintAt > 6500,
    );
  }
  function msg(s, warn = false) {
    paintHint(s, warn);
    flashUntil = performance.now() + 2400;
  }
  function restart(align = false, goal = activeDrill) {
    if (nonDriving.has(mode)) return;
    clock.reset();
    resetPadRecovery();
    clearReplay();
    startAligned = align;
    state = E.start(mode, align || (examRun() && mode === "practice"));
    if (mode === "manual") {
      state.x = 156;
      state.y = 254;
    }
    if (manual) Manual.init(state);
    if (mode === "hill") Hill.init(state, examRun() ? 8 : grade);
    if (mode === "side") Side.init(state);
    if (isRoad(mode)) Roads.init(state, mode);
    setDrill(inSideTeaching() ? goal : null);
    if (recordsReplay()) recorder.start(state);
    complete = false;
    pilotHintAt = performance.now();
    $("hint").removeAttribute("data-faded");
    $("report").hidden = true;
    $("report").textContent = "";
    $("sideReview").hidden = true;
    $("reviewPath").textContent = isRoad(mode) ? "看行驶轨迹" : "看倒车轨迹";
    if (lockedCockpit()) setView("cockpit", true);
    updateViewButton();
    flashUntil = impactUntil = 0;
    impactMessage = "";
    shownHits = 0;
    guideStraight = 0;
    guideReported = false;
    sideControls();
    examChrome();
    if (align)
      msg(
        manual
          ? "车身已对正。踩离合挂 R，带一点油慢抬，入框后踩离合和刹车。"
          : "车头已朝外对正：切到 R，轻踩油门；车身完全进框后刹停。",
      );
    draw();
    stats();
  }
  function shift(dir = 1) {
    if (!scene3d || mode === "garage" || complete) return;
    if (manual) {
      const err = Manual.shift(state, dir);
      msg(err || "已挂 " + state.gear + " 挡。", !!err);
      return;
    }
    if (Math.abs(state.v) > 4) {
      msg("先刹停，再切换 D / R。", true);
      return;
    }
    state.v = 0;
    state.gear = state.gear === "D" ? "R" : "D";
    msg(state.gear === "R" ? "已挂 R 挡。轻踩油门，留意倒车时车尾的方向。" : "已挂 D 挡。");
  }
  function handbrake() {
    if (!scene3d || !state.hill || complete) return;
    Hill.toggle(state);
    if (!state.hill.hand) {
      msg(
        state.hill.ready
          ? "手刹已松，稳住油门，继续慢抬离合。"
          : "手刹已松，注意溜车；踩刹车可以停住。",
        !state.hill.ready,
      );
    } else msg("手刹已拉起。");
  }
  function ignite() {
    if (!scene3d || !manual || mode === "garage" || complete) return;
    const err = Manual.ignition(state);
    msg(err || "已点火。踩离合挂挡，再带油慢抬。", !!err);
  }
  function updateViewButton() {
    const locked = lockedCockpit() && !complete;
    $("driveManualButton").hidden = lockedCockpit();
    $("viewBox").disabled = locked || !scene3d;
    $("drive").toggleAttribute("data-camera-locked", locked);
    $("quickLookHelp").hidden = !scene3d || view !== "cockpit";
    $("viewBox").textContent = locked
      ? examRun()
        ? "考试 · 驾驶舱"
        : "挑战 · 驾驶舱"
      : view === "cockpit"
        ? "切换俯视"
        : "进驾驶舱";
    for (const [id, camera] of [
      ["viewBumper", "bumper"],
      ["viewChase", "chase"],
    ]) {
      const button = $(id);
      button.hidden = lockedCockpit();
      button.disabled = !scene3d;
      button.setAttribute("aria-pressed", String(view === camera));
    }
  }
  function setView(next, force = false) {
    if (lockedCockpit() && !complete && !force) return;
    view = next;
    headAngle = headPitch = 0;
    pointerLook?.cancel();

    scene3d?.setView(next);
    updateViewButton();
    draw();
  }
  function cycleView() {
    if (!scene3d || lockedCockpit()) return;
    const next = (trainingViews.indexOf(view) + 1) % trainingViews.length;
    setView(trainingViews[next]);
  }
  function configureSide(challenge) {
    if (mode !== "side" || examRun() || sideChallenge === challenge) return;
    sideChallenge = challenge;
    leave3D();
    sideControls();
    restart();
    void loadScene();
  }
  function sideControls() {
    const active = mode === "side";
    $("sideTools").hidden = !active || examRun();
    $("hitStat").hidden = ((active && sideChallenge) || examRun()) && !complete;
    $("hint").hidden = (active && sideChallenge) || examRun();
    $("teach").setAttribute("aria-pressed", String(!sideChallenge));
    $("challenge").setAttribute("aria-pressed", String(sideChallenge));
    $("sideRules").textContent = sideChallenge
      ? "只用驾驶舱和后视镜。车身入框、与路沿平行后停车交卷。结果会在交卷后显示。"
      : "驾驶舱里用后视镜。教学可切换俯视、保险杠和车尾跟随视角；切到挑战会重开本轮。";
    updateViewButton();
  }
  function transmission() {
    $("modeBox").hidden = mode === "manual" || mode === "hill" || examRun();
    for (const id of ["hillPanel", "hillTools", "handbrake", "handHelp"])
      $(id).hidden = mode !== "hill" || (id === "hillTools" && examRun());
    $("modeBox").textContent = manual ? "切到自动挡" : "切到手动挡";
    $("modeBox").setAttribute("aria-pressed", String(manual));
    for (const id of [
      "manualHud",
      "downGear",
      "fire",
      "touchClutch",
      "clutchHelp",
      "analogHelp",
      "ignHelp",
    ])
      $(id).hidden = !manual;
    $("shift").textContent = manual ? "升挡" : "切换 D / R";
    $("gearHelpLabel").textContent = manual ? "升挡 · 降挡" : "前进 · 倒车";
    $("gearHelp").textContent = manual ? "X、B / E、Q" : "X / E";
  }
  function examChrome() {
    const active = examRun(),
      station = Exam.current(attempt);
    $("examRibbon").hidden = true;
    $("pauseDestinations").hidden = Boolean(active);
    $("exitExamRequest").hidden = !active;
    $("driveMissionIndex").hidden = $("driveMissionTitle").hidden = Boolean(active);
    $("nextStation").hidden = !active || !complete;
    $("endStation").hidden = !active || complete;
    $("resetHelp").hidden = $("reset").hidden = active;
    $("viewHelp").hidden = active && !complete;
    $("align").hidden = active || mode !== "practice";
    $("hillReadyStat").hidden = $("rollbackStat").hidden = active && !complete;
    if (active) {
      $("examProgress").textContent =
        "模拟考试 · " + (attempt.index + 1) + " / " + Exam.courses.length + "  " + station.name;
    }
    updateViewButton();
  }
  function recordStation(pass, detail) {
    if (pass) clearReplay();
    const replay = pass ? null : showFailure(detail);
    if (examRun() && Exam.record(attempt, mode, pass, detail, state.time) && replay)
      examReplays.set(mode, replay);
    examChrome();
    sideControls();
    $("nextStation").textContent =
      attempt?.index === Exam.courses.length - 1 ? "查看总成绩" : "下一项";
    if (examRun() && complete) $("nextStation").focus();
  }
  function renderExam() {
    const done = attempt?.screen === "summary";
    const list = $("examList");
    list.replaceChildren();
    const results = done ? attempt.results : Exam.courses;
    $("examTitle").textContent = done
      ? "考试结算 · " + results.filter((x) => x.pass).length + " / " + results.length + " 项通过"
      : "五项模拟考试";
    $("examScreen").toggleAttribute("data-exam-summary", done);
    $("examIntro").textContent = done
      ? "共计 " +
        results.reduce((sum, x) => sum + x.time, 0).toFixed(1) +
        " 秒（各项驾驶计时相加）。可回到单项训练重练。"
      : "全程手动挡、驾驶舱视角。前两项停车交卷，后三项越过绿线自动结算。每项独立，未通过也可继续。这里不是正式驾考评分。";
    for (const row of results) {
      const li = document.createElement("li");
      li.textContent =
        row.name +
        (done ? (row.pass ? " · 通过" : " · 未通过") + " · " + row.time.toFixed(1) + " 秒" : "");
      if (done) {
        li.className = row.pass ? "ok" : "bad";
        const small = document.createElement("small");
        small.textContent = row.detail;
        li.append(small);
        const entry = examReplays.get(row.id);
        if (!row.pass && entry) {
          const actions = document.createElement("div");
          actions.className = "reviewbar replay-actions";
          const review = document.createElement("button");
          review.type = "button";
          review.textContent = "看失败回放";
          review.setAttribute("aria-label", "看" + row.name + "失败回放");
          const retry = document.createElement("button");
          retry.type = "button";
          retry.textContent = "去单项重练";
          retry.setAttribute("aria-label", "重练" + row.name);
          const go = () => {
            examReviewMode = row.id;
            select(row.id);
          };
          review.onclick = () => openReplay(entry, go);
          retry.onclick = go;
          actions.append(review, retry);
          li.append(actions);
        }
      }
      list.append(li);
    }
    $("startExam").textContent = done ? "再考一轮" : "开始模拟考试";
  }
  function startStation() {
    const target = Exam.current(attempt).id;
    manual = true;
    if (mode === target) {
      setView("cockpit", true);
      transmission();
      restart();
      void loadScene();
    } else select(target);
  }
  function startExam() {
    examPriorManual = manual;
    examReplays.clear();
    attempt = Exam.create();
    startStation();
  }
  function nextStation() {
    if (!Exam.next(attempt)) return;
    if (attempt.screen === "summary") {
      manual = examPriorManual;
      select("exam");
      $("examTitle").focus();
    } else startStation();
  }
  function endStation() {
    if (!scene3d || !examRun() || complete) return;
    complete = true;
    resetPadRecovery();
    state.v = 0;
    $("report").hidden = false;
    $("report").classList.add("fail");
    $("report").textContent = "本项未完成。";
    recordStation(false, "主动结束本项，未完成");
  }
  function finishRoad() {
    if (complete || !state.road.done) return;
    const r = Roads.result(state);
    complete = true;
    const reasons = [
      r.hits &&
        (r.first
          ? "首次压线：" + r.first.phase + " · " + r.first.time.toFixed(1) + " 秒"
          : "有压线或越界"),
      !r.ordered && "没有按顺序通过车道",
      !r.facing && "车头未沿出口方向",
    ].filter(Boolean);
    const detail = r.pass ? "沿车道通过绿线，未压线" : reasons.join("；");
    $("report").hidden = false;
    $("report").classList.toggle("fail", !r.pass);
    $("report").textContent = r.pass
      ? "通过 · " + state.time.toFixed(1) + " 秒 · 无压线"
      : "未通过：" + detail + "。";
    $("sideReview").hidden = false;
    recordStation(r.pass, detail);
  }
  function submit() {
    if (!scene3d || complete) return;
    if (mode === "side") {
      const result = Side.score(state, E.shape(state));
      $("report").hidden = false;
      if (!result.stopped) {
        $("report").classList.add("fail");
        $("report").textContent = "先把车停稳，再交卷。";
        return;
      }
      complete = true;
      sideControls();
      $("sideReview").hidden = false;
      const errors = [
        !result.inside && "车身未完全入框",
        !result.neat && "车身未与路沿平行",
        ...result.events.map(
          (i) => i.time.toFixed(1) + " 秒 · " + Side.lesson[i.stage] + "阶段：" + i.reason,
        ),
      ].filter(Boolean);
      $("report").classList.toggle("fail", !result.pass);
      $("report").textContent = result.pass
        ? "通过 · " + state.time.toFixed(1) + " 秒 · 无碰线或碰车"
        : "未通过：" + errors.join("；") + "。";
      recordStation(result.pass, result.pass ? "车身入框、平行且无接触" : errors.join("；"));
      return;
    }
    if (mode !== "practice") return;
    const a = E.score(state),
      errors = [
        !a.stopped && "先把车停稳",
        !a.inside && "车身还没完全进框",
        !a.facing && "车头应朝向车位开口",
        !a.clean && "本轮有碰线或越界",
      ].filter(Boolean);
    const passed = errors.length === 0;
    complete = passed || (examRun() && a.stopped);
    $("report").hidden = false;
    $("report").classList.toggle("fail", !passed);
    $("report").textContent = passed
      ? "通过 · " + state.time.toFixed(1) + " 秒 · 无碰线或越界"
      : "未通过：" + errors.join("；") + "。";
    if (complete) recordStation(passed, passed ? "车身入框、车头朝外、未压线" : errors.join("；"));
    else if (a.stopped && !examRun()) showFailure(errors.join("；"));
    if (passed && !examRun() && guideActive && !guideReported) {
      guideReported = true;
      onLessonSignal({ type: "park-pass", mode });
    }
  }
  function stats() {
    if (activeDrill) drillPanel.draw(state, complete);
    $("speed").textContent = String(Math.round(Math.abs(state.v) * 0.24)).padStart(2, "0");
    $("gear").textContent = state.gear;
    $("hits").textContent = state.hits;
    $("timer").textContent = state.time.toFixed(1);
    const a = E.score(state);
    if (manual) {
      const m = state.manual;
      $("rpm").textContent = Math.round(m.rpm);
      $("rpmMeter").value = m.rpm;
      $("clutchVal").textContent = Math.round(m.clutch * 100) + "%";
      $("clutchMeter").value = m.clutch;
      $("engine").textContent = m.on ? "运转" : "熄火";
      $("engineLed").classList.toggle("off", !m.on);
      $("bite").textContent =
        m.clutch >= 0.84
          ? "已分离"
          : m.clutch > 0.18 && m.clutch < 0.76 && state.gear !== "N"
            ? "半联动区"
            : "";
      if (mode === "manual") {
        [...$("lessonSteps").children].forEach((el, i) => {
          el.classList.toggle("done", i < m.stage);
          el.classList.toggle("now", i === m.stage);
        });
        if (m.stage === 4 && !complete) {
          complete = true;
          $("report").hidden = false;
          $("report").classList.remove("fail");
          $("report").textContent = "练习完成 · " + m.stalls + " 次熄火。";
          msg("起步、升挡和停车都完成了。");
        }
      }
    }
    const h = state.hill;
    if (h) {
      $("hillBrake").textContent = h.hand ? "已拉起" : "已松开";
      $("handbrake").textContent = h.hand ? "松手刹" : "拉手刹";
      if ($("handbrake").getAttribute("aria-pressed") !== String(h.hand))
        $("handbrake").setAttribute("aria-pressed", String(h.hand));
      $("rollback").textContent = h.rollback.toFixed(2) + " m";
      $("rollback").classList.toggle("roll-warn", h.rollback > Hill.limit);
      const launch = h.ready && h.hand;
      $("hillReady").textContent = launch
        ? "可松手刹"
        : !state.manual.on
          ? "已熄火"
          : h.hand
            ? "未就绪"
            : "手刹已松";
      $("hillReady").classList.toggle("go", launch);
      if (h.finished && !complete) {
        const f = Hill.result(state);
        complete = true;
        const reasons = [
          f.rolled && "溜车超过 0.35 m",
          f.stalled && "本轮有熄火",
          f.uncontrolled && "松手刹前未找到半联动动力",
          f.leftLane && "驶出坡道车道",
          f.hit && "有碰线或越界",
        ].filter(Boolean);
        $("report").hidden = false;
        $("report").classList.toggle("fail", !f.pass);
        $("report").textContent = f.pass
          ? "通过 · " + h.grade + "% 坡 · 最大溜车 " + h.rollback.toFixed(2) + " m"
          : "已到线，未通过：" + reasons.join("；") + "。";
        recordStation(
          f.pass,
          f.pass ? "8% 坡 · 最大溜车 " + h.rollback.toFixed(2) + " m" : reasons.join("；"),
        );
        msg(f.pass ? "坡道起步完成。可以换一个坡度再试。" : "点「重开」再练一次。", !f.pass);
      }
    }
    if (state.road) finishRoad();
    $("parkState").textContent = examRun()
      ? complete
        ? "本项已结束"
        : "考试中"
      : state.road
        ? Roads.phase(state.road)
        : mode === "side"
          ? sideChallenge
            ? "侧方挑战"
            : Side.lesson[state.side.stage]
          : mode === "hill"
            ? grade + "% 坡道"
            : mode === "manual"
              ? "熄火 " + state.manual.stalls + " 次"
              : mode === "free"
                ? "自由练习"
                : complete
                  ? "已通过"
                  : a.inside
                    ? "车身已进框"
                    : "车位 01";
    const now = performance.now();
    const m = state.manual;
    const hint = $("hint");
    hint.hidden = Boolean(
      examRun() || (mode === "side" && sideChallenge) || complete || trainingReplay,
    );
    $("check").hidden =
      (mode !== "side" && mode !== "practice") || complete || Boolean(trainingReplay);
    if (state.hits > shownHits) {
      shownHits = state.hits;
      const reason = state.side?.events.at(-1)?.reason ?? "碰线或越界";
      impactMessage = reason + "。先刹停，再继续调整或交卷看回放。";
      impactUntil = now + 4200;
    }
    if (hint.hidden) return;
    if (m && !m.on) {
      paintHint("已熄火：踩住离合，按 F / A 重新点火。", true);
      return;
    }
    if (impactMessage && (state.contact || now < impactUntil)) {
      paintHint(impactMessage, true);
      return;
    }
    if (now >= flashUntil) {
      const s = state.side
        ? view === "cockpit"
          ? [
              "先挂 R。看右镜：找到本车绿色车侧和前车后角。",
              "向右打方向倒车，留意车尾与前车的间距。",
              "回正后继续低速倒，让车尾进入车位。",
              "向左修正，观察车头和前车的间距。",
              "车身平行后回正、刹停，确认整车入框再交卷。",
            ][state.side.stage]
          : Side.hints[state.side.stage]
        : state.road
          ? complete
            ? "可以切回俯视查看行驶轨迹和首次压线点。"
            : mode === "curve"
              ? "低速沿车道走，提前看下一段弯。通过绿线后自动结算。"
              : state.road.gate === 0
                ? "直行至黄色标记附近再向右转。"
                : state.road.gate === 1
                  ? "低速向右转，留意内侧车轮别切角。"
                  : "车头朝向出口时回正，直行通过绿线。"
          : h
            ? h.finished
              ? "已到达绿线。"
              : h.rollback > Hill.limit
                ? "已超过本关溜车限值，踩刹车或拉手刹停住。"
                : !h.hand
                  ? "稳住油门，慢抬离合，直行越过绿线。"
                  : state.gear !== "1"
                    ? "手刹先别松。踩离合，挂 1 挡。"
                    : h.ready
                      ? "动力足够，保持油门，松手刹。"
                      : "带一点油，慢抬离合，等状态显示「可松手刹」。"
            : mode === "manual"
              ? [
                  "按住 C / LB，等离合到底，再按 E / X 挂 1 挡。",
                  "带一点油，松开 C / LB。观察离合百分比和转速。",
                  "稳住车速，踩离合，按 E / X 升到 2 挡，再抬离合。",
                  "同时踩下离合和刹车，把车停稳。",
                  "练习完成。",
                ][m.stage]
              : mode === "free"
                ? "先试直行、转向和刹停，再换 R 挡感受倒车。"
                : a.inside
                  ? "车身已进框。刹停、确认车头朝外，再交卷。"
                  : state.gear === "R"
                    ? "已挂 R 挡。低速倒车，观察车尾与两侧车位线。"
                    : "停稳后挂 R（E / X）。第一次可先点「对正起步」。";
      paintHint(s);
    }
  }
  const parts = {
    steer: [
      "方向盘与前轮",
      "方向盘改变前轮指向。倒车时，车尾先往转向一侧移动，车头向另一侧摆。这个原型会把前轮角度画出来。",
    ],
    drive: [
      "油门与动力",
      "踩油门不是直接设定车速，而是请求更多动力。原型里 RT 可以逐渐加深；键盘 W 是全油门。松开后车辆会先滑行再慢下来。",
    ],
    brake: [
      "刹车系统",
      "制动让车轮减速。实际汽车通常四轮都参与制动；图里高亮后轮只为指示位置。试试在 R 挡保持低速，再踩 LT 刹停。",
    ],
    clutch: [
      "离合与半联动",
      "离合踩到底时，发动机与驱动轮分离。慢抬到半联动时，车轮逐渐吃到动力。低速挂挡、不给油又松得太快，可能熄火。",
    ],
    gear: [
      "D / R 挡",
      "D 让车向前，R 让车向后。先踩刹车停稳再换挡；油门在两种挡位里都是加速，不是换方向。",
    ],
  };
  function showPart(p) {
    part = p;
    for (const node of document.querySelectorAll("[data-part]")) {
      const active = node.dataset.part === p;
      node.setAttribute("aria-pressed", active);
      $("svg-" + node.dataset.part).style.opacity = active ? 1 : 0.33;
    }
    for (const marker of $("garage").querySelectorAll("[data-diagram-part]"))
      marker.toggleAttribute("data-active", marker.dataset.diagramPart === p);
    $("partTitle").textContent = parts[p][0];
    $("partCopy").textContent = parts[p][1];
  }
  function select(m, { aligned = false, guide = false } = {}) {
    if (m === mode) return;
    closeDrivePause(false);
    if (examExitConfirm.open) examExitConfirm.close();
    guideActive = guide && (m === "free" || m === "practice");
    clearReplay();
    setDrill(null);
    resetPadRecovery();
    mode = m;
    if (m !== examReviewMode) examReviewMode = null;
    $("examReviewReturn").hidden = !examReviewMode || attempt?.screen !== "summary";
    leave3D();
    view = "cockpit";
    headAngle = headPitch = 0;
    pointerLook?.cancel();

    waitForDriveNeutral = false;
    keys.clear();
    $("garage").hidden = m !== "garage";
    $("drive").hidden = nonDriving.has(m);
    $("examScreen").hidden = m !== "exam";
    VehicleLab.visible(m === "lab");
    onModeChange({ mode: m, examActive: Boolean(examRun()) });
    if (m === "home" || m === "catalog" || m === "controller") {
      state.v = 0;
      examChrome();
      return;
    }
    if (m === "exam") {
      state.v = 0;
      renderExam();
      examChrome();
      return;
    }
    if (m === "lab") {
      state.v = 0;
      examChrome();
      return;
    }
    if (m === "garage") {
      state.v = 0;
      showPart(part);
      examChrome();
      return;
    }
    if (examRun()) {
      manual = true;
    } else if (m === "side") {
      manual = sideManual;
    }
    if (m === "manual" || m === "hill") {
      manual = true;
    }
    sideControls();
    $("lessonSteps").hidden = m !== "manual";
    transmission();
    const index = LESSONS.findIndex((lesson) => lesson.id === m);
    const lesson = LESSONS[index];
    const station = String(index + 1).padStart(2, "0");
    $("modeTitle").textContent = "场地 " + station + " / " + lesson.label;
    $("driveMissionIndex").textContent = "练习场 " + station;
    $("driveMissionTitle").textContent = lesson.label;
    $("drivePauseCourse").textContent =
      (examRun() ? "模拟考试 / " : "练习场 " + station + " / ") + lesson.label;
    $("briefNo").textContent = "TRAINING / " + station;
    $("briefTitle").textContent = lesson.label;
    $("brief").textContent = isRoad(m)
      ? "沿车道走完，从绿线驶出。车身碰到边线算压线。"
      : m === "side"
        ? "从车位前方倒入，停在两车之间。"
        : m === "hill"
          ? "用 1 挡找半联动，松手刹后让车平稳越过绿线。"
          : m === "manual"
            ? "从 N 挡起步，换到 2 挡，再踩离合和刹车停稳。"
            : m === "practice"
              ? "把车尾倒进 01 车位，车身全部进框、车头朝外，停车后交卷。"
              : "熟悉起步、低速转向、停车和倒车，不进行车位评分。";
    $("align").hidden = m !== "practice";
    $("check").hidden = $("submitKey").hidden = m !== "practice" && m !== "side";
    if (guideActive) {
      manual = false;
      transmission();
    }
    restart(m === "practice" && aligned);
    void loadScene();
  }
  $("startExam").onclick = startExam;
  $("resumePad").onclick = () => resumeDrive(true);
  $("resumeKeys").onclick = () => resumeDrive(false);
  $("resumeTraining").onclick = () => {
    if (complete || examRun()) return;
    clearReplay();
    $("report").hidden = true;
    flashUntil = 0;
    focusDrive();
    stats();
  };
  $("returnExam").onclick = () => {
    if (attempt?.screen !== "summary") return;
    select("exam");
    $("examTitle").focus({ preventScroll: true });
  };
  $("nextStation").onclick = nextStation;
  $("endStation").onclick = () => {
    closeDrivePause(false);
    endStation();
  };
  function requestExamExit() {
    if (!examRun() || examExitConfirm.open) return;
    returnToPause = drivePaused();
    closeDrivePause(false);
    clearInputs();
    clock.reset();
    examExitConfirm.showModal();
  }
  function cancelExamExit() {
    if (!examExitConfirm.open) return;
    examExitConfirm.close();
    waitForDriveNeutral = true;
    if (returnToPause) toggleDrivePause();
    else if (scene3d) focusDrive();
    else $("retryScene").focus({ preventScroll: true });
  }
  $("exitExam").onclick = $("exitExamRequest").onclick = requestExamExit;
  $("cancelExamExit").onclick = cancelExamExit;
  $("confirmExamExit").onclick = () => {
    examExitConfirm.close();
    attempt = null;
    manual = examPriorManual;
    select("exam");
  };
  examExitConfirm.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      cancelExamExit();
    },
    { signal },
  );
  $("examBackHome").onclick = () => select("home");
  document
    .querySelectorAll("[data-part]")
    .forEach((x) => (x.onclick = () => showPart(x.dataset.part)));
  for (const marker of $("garage").querySelectorAll("[data-diagram-part]"))
    marker.addEventListener("click", () => showPart(marker.dataset.diagramPart), { signal });
  $("tryPart").onclick = () => select("practice");
  $("openReplay").onclick = () => {
    if (trainingReplay) openReplay(trainingReplay, examRun() ? null : () => retryTraining());
  };
  $("retryTraining").onclick = () => retryTraining();
  $("restartDrill").onclick = () => {
    if (!activeDrill) return;
    keys.clear();
    restart(startAligned);
    focusDrive();
  };
  $("exitDrill").onclick = () => {
    setDrill(null);
    focusDrive();
  };
  $("reset").onclick = () => {
    closeDrivePause();
    restart();
  };
  $("align").onclick = () => {
    closeDrivePause();
    restart(true);
  };
  $("shift").onclick = () => shift();
  $("check").onclick = () => {
    closeDrivePause();
    submit();
  };
  $("sideOpenPause").onclick = toggleDrivePause;
  $("sideResume").onclick = () => closeDrivePause();
  $("sidePauseExit").onclick = () => select("catalog");
  document.querySelectorAll("[data-pause-route]").forEach((button) => {
    button.onclick = () => {
      if (!examRun()) select(button.dataset.pauseRoute);
    };
  });
  $("pauseRestartDrill").onclick = () => {
    closeDrivePause();
    $("restartDrill").click();
  };
  $("pauseExitDrill").onclick = () => {
    closeDrivePause();
    $("exitDrill").click();
  };
  sidePause.addEventListener(
    "cancel",
    (event) => {
      event.preventDefault();
      closeDrivePause();
    },
    { signal },
  );
  $("modeBox").onclick = () => {
    manual = !manual;
    if (mode === "side") sideManual = manual;
    transmission();
    restart();
  };
  $("downGear").onclick = () => shift(-1);
  $("fire").onclick = ignite;
  $("viewBox").onclick = () => {
    closeDrivePause();
    setView(view === "cockpit" ? "overview" : "cockpit");
  };
  for (const [id, camera] of [
    ["viewBumper", "bumper"],
    ["viewChase", "chase"],
  ]) {
    $(id).onclick = () => {
      closeDrivePause();
      if (!lockedCockpit()) setView(camera);
    };
  }
  $("retryScene").onclick = () => void loadScene();
  $("exitScene").onclick = () => {
    if (examRun()) $("exitExam").click();
    else select("catalog");
  };
  $("teach").onclick = () => {
    closeDrivePause();
    configureSide(false);
  };
  $("challenge").onclick = () => {
    closeDrivePause();
    configureSide(true);
  };
  $("reviewPath").onclick = () => setView("overview");
  $("handbrake").onclick = handbrake;
  const grades = [...document.querySelectorAll("[data-grade]")];
  grades.forEach(
    (btn) =>
      (btn.onclick = () => {
        if (mode !== "hill" || Number(btn.dataset.grade) === grade) return;
        grade = Number(btn.dataset.grade);
        grades.forEach((b) =>
          b.setAttribute("aria-pressed", String(Number(b.dataset.grade) === grade)),
        );
        restart();
      }),
  );
  const manualSheet = $("driveManualSheet");
  const handbookOpen = () => manualSheet.matches(":popover-open");
  const manualOpen = () => handbookOpen() || drivePaused() || examExitConfirm.open;
  $("driveManualButton").addEventListener(
    "click",
    (event) => {
      if (!usesGameHud()) return;
      event.preventDefault();
      closeDrivePause(false);
      manualSheet.showPopover();
    },
    { signal },
  );
  const toggleManual = () => {
    if (examExitConfirm.open) return;
    if (handbookOpen()) return manualSheet.hidePopover();
    toggleDrivePause();
  };
  manualSheet.addEventListener(
    "beforetoggle",
    (event) => {
      clearInputs();
      if (usesGameHud() && event.newState === "closed") waitForDriveNeutral = true;
    },
    { signal },
  );
  manualSheet.addEventListener(
    "toggle",
    () => {
      if (padRecovery.isPaused() && !manualOpen()) focusPadRecovery();
    },
    { signal },
  );
  const drivingKeys = new Set([
    "KeyW",
    "KeyS",
    "KeyA",
    "KeyD",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
    "KeyE",
    "KeyR",
    "KeyC",
    "KeyQ",
    "KeyF",
    "KeyV",
    "KeyH",
    "KeyJ",
    "KeyL",
  ]);
  addEventListener(
    "keydown",
    (e) => {
      if (e.defaultPrevented) return;
      if (
        e.code === "KeyI" &&
        !e.repeat &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.altKey &&
        $("drive").hasAttribute("data-immersive") &&
        !replayPlayer.isOpen()
      ) {
        e.preventDefault();
        toggleManual();
        return;
      }
      if (
        !scene3d ||
        manualOpen() ||
        replayPlayer.isOpen() ||
        padRecovery.isPaused() ||
        nonDriving.has(mode) ||
        !drivingKeys.has(e.code) ||
        ((e.code === "KeyJ" || e.code === "KeyL") && view !== "cockpit") ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey
      )
        return;
      e.preventDefault();
      if (e.repeat && !keys.has(e.code)) return;
      if (!e.repeat) {
        if (e.code === "KeyE") shift();
        if (e.code === "KeyQ" && manual) shift(-1);
        if (e.code === "KeyR" && !examRun()) restart();
        if (e.code === "KeyV") cycleView();
        if (e.code === "KeyF") ignite();
        if (e.code === "KeyH") handbrake();
      }
      keys.add(e.code);
    },
    { signal },
  );
  addEventListener("keyup", (e) => keys.delete(e.code), { signal });
  pointerLook = installPointerLook(
    $("side3dSurface"),
    () =>
      view === "cockpit" &&
      !!scene3d &&
      !manualOpen() &&
      !replayPlayer.isOpen() &&
      !padRecovery.isPaused() &&
      !waitForDriveNeutral &&
      !document.hidden,
    () => ({ yaw: headAngle, pitch: headPitch }),
    signal,
  );
  addEventListener("blur", clearInputs, { signal });
  document.addEventListener("visibilitychange", clearInputs, { signal });
  addEventListener(
    "gamepaddisconnected",
    (event) => {
      if (!complete && !nonDriving.has(mode)) padRecovery.deviceLost(deviceKey(event.gamepad));
    },
    { signal },
  );
  document.querySelectorAll("[data-hold]").forEach((el) => {
    const down = (e) => {
      el.setPointerCapture(e.pointerId);
      keys.add(el.dataset.hold);
      el.classList.add("isdown");
    };
    const up = () => {
      keys.delete(el.dataset.hold);
      el.classList.remove("isdown");
    };
    el.addEventListener("pointerdown", down);
    ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => el.addEventListener(t, up));
  });
  let lastPadLabel = "";
  let previousMenu = false;
  function frame(now) {
    const {
      pad: sample,
      label,
      device,
      status,
    } = pollController(navigator, getControllerProfile());
    $("drive").toggleAttribute("data-pad-ready", status === "ready");
    if (label !== lastPadLabel) {
      lastPadLabel = label;
      onControllerChange(label);
    }
    const dt = (now - previous) / 1000;
    previous = now;
    const visibleDrive = !replayPlayer.isOpen() && !nonDriving.has(mode) && !document.hidden;
    let pad = sample;
    if (visibleDrive) {
      const id = status === "ready" ? deviceKey(device) : null;
      if (!padRecovery.observe(id, sample, !complete)) pad = neutralPad;
      refreshPadRecovery();
    }
    // Observe disconnects even while the handbook is open; both pauses gate the drive clock.
    const menu = status === "ready" && (device?.buttons?.[9]?.value ?? 0) > 0.5;
    if (
      visibleDrive &&
      menu &&
      !previousMenu &&
      (manualOpen() || (!padRecovery.isPaused() && pad !== neutralPad))
    )
      toggleManual();
    previousMenu = menu;
    const menuOwnsInput = replayPlayer.navigatePad(status === "ready" ? device : null, {
      parked: visibleDrive && Math.abs(state.v) < 2,
      closePause: () => closeDrivePause(),
      cancelExamExit,
      openExamActions: () => {
        toggleDrivePause();
        if (drivePaused()) $("endStation").focus();
      },
      examBack: () => select("home"),
      gameHud: usesGameHud(),
      examActive: examRun(),
      examDone: examRun() && complete,
      trainingResult: visibleDrive && !examRun() && (complete || Boolean(trainingReplay)),
      recoveryReady: padRecovery.canResumeWithPad(),
      guideAuto: guideActive && !manual,
      trainingBack: () => {
        if (examReviewMode && !$("examReviewReturn").hidden) $("returnExam").click();
        else select("catalog");
      },
      focusDrive,
    });
    if (waitForDriveNeutral && isNeutral(sample)) waitForDriveNeutral = false;
    if (
      visibleDrive &&
      scene3d &&
      !waitForDriveNeutral &&
      !padRecovery.isPaused() &&
      !manualOpen() &&
      !menuOwnsInput
    ) {
      if (pad.reset && !prevPad.reset && !examRun()) restart();
      if (pad.shift && !prevPad.shift) shift();
      if (manual && pad.lower && !prevPad.lower) shift(-1);
      if (pad.view && !prevPad.view) cycleView();
      if (view === "cockpit") {
        const keyboardLook = Number(keys.has("KeyL")) - Number(keys.has("KeyJ"));
        const direction = keyboardLook || pad.look;
        if (direction) pointerLook.cancel();
        const mouse = pointerLook.target();
        headAngle = easeHeadAngle(headAngle, mouse?.yaw ?? direction * SIDE_LOOK_LIMIT, dt);
        headPitch = easeHeadAngle(headPitch, mouse?.pitch ?? 0, dt);
      }
      if (pad.hand && !prevPad.hand) handbrake();
      if (pad.submit && !prevPad.submit) {
        if (manual && !state.manual.on) ignite();
        else submit();
      }
      if (!complete) {
        const has = (a, b) => keys.has(a) || keys.has(b);
        const keyboardSteer = Number(has("KeyD", "ArrowRight")) - Number(has("KeyA", "ArrowLeft"));
        clock.advance(dt, (stepSeconds) => {
          if (!state.hill?.finished && !state.road?.done) {
            const brake = Math.max(Number(has("KeyS", "ArrowDown")), pad.brake);
            const steer = keyboardSteer || pad.steer;
            E.step(
              state,
              {
                steer,
                gas: Math.max(Number(has("KeyW", "ArrowUp")), pad.gas),
                brake,
                clutch: Math.max(Number(keys.has("KeyC")), pad.clutch),
              },
              stepSeconds,
              mode === "practice",
            );
            if (guideActive && mode === "free" && !guideReported) {
              if (state.gear === "D" && state.v > 13 && Math.abs(steer) < 0.24)
                guideStraight += stepSeconds;
              if (guideStraight >= 0.2 && brake > 0.25 && Math.abs(state.v) < 2) {
                guideReported = true;
                onLessonSignal({ type: "drive-stop", mode });
              }
            }
            if (recordsReplay()) {
              recorder.step(state, stepSeconds);
              captureIncident();
            }
          }
        });
      }
      if (mode !== "exam") {
        draw();
        stats();
      }
    } else {
      clock.reset();
      // Also keep the view and HUD fresh while a result/guide is in control.
      if (
        visibleDrive &&
        !nonDriving.has(mode) &&
        !padRecovery.isPaused() &&
        !manualOpen() &&
        !replayPlayer.isOpen()
      ) {
        draw();
        stats();
      }
      if (menuOwnsInput) clearInputs();
    }
    prevPad = pad;
    animation = requestAnimationFrame(frame);
  }
  VehicleLab.init();
  select(initialMode);
  animation = requestAnimationFrame(frame);
  return {
    navigate(next, options = {}) {
      if (examRun()) return false;
      if (next === mode) {
        if (next !== "practice" || typeof options.aligned !== "boolean") return false;
        guideActive = options.guide === true;
        if (guideActive) {
          manual = false;
          transmission();
        }
        restart(options.aligned);
        return true;
      }
      select(next, options);
      return true;
    },
    isExamActive: () => Boolean(examRun()),
    dispose() {
      lifecycle.abort();
      closeDrivePause(false);
      leave3D();
      replayPlayer.dispose();
      cancelAnimationFrame(animation);
      VehicleLab.visible(false);
    },
  };
}
