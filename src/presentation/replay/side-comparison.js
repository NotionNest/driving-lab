import Cockpit from "../gameplay/cockpit.js";

export const comparisonMarkup = `
  <section class="replay-compare" aria-label="侧方停车同帧对照" hidden>
    <div class="replay-views" role="group" aria-label="窄屏回放视角">
      <button type="button" data-view="cockpit" aria-pressed="true" aria-controls="replay-cockpit-figure">驾驶舱</button>
      <button type="button" data-view="outside" aria-pressed="false" aria-controls="replay-outside-figure">外部视角</button>
    </div>
    <div class="replay-compare-grid" data-view="cockpit">
      <figure id="replay-cockpit-figure" class="replay-figure replay-cockpit">
        <figcaption><b id="replay-cabin-title">驾驶舱</b><span>观察后视镜里的参照物</span></figcaption>
        <div class="replay-3d-host replay-cabin-host" hidden></div>
        <canvas id="replay-cockpit" role="img" width="880" height="560" aria-label="驾驶舱回放：前窗和三面后视镜"></canvas>
      </figure>
      <figure id="replay-outside-figure" class="replay-figure replay-outside">
        <figcaption><b id="replay-outside-title">3D 外部视角</b><span>橙圈是失误或结算位置</span></figcaption>
        <div class="replay-3d-host" hidden></div>
        <div class="replay-map-slot"></div>
      </figure>
    </div>
    <p class="replay-render-status" role="status" hidden></p>
    <p class="replay-focus"><b>这一帧怎么看</b> <span></span></p>
  </section>`;

const cues = [
  "挂倒挡前，先在右后视镜找路沿和前车后角。",
  "在右后视镜找前车后角，再对照外部视角里的车尾间距。",
  "看右后视镜中路沿与车身的夹角；和外部视角对照，看车尾是否已进位。",
  "看左后视镜里的车身与道路侧，再对照前窗和外部视角的车头位置。",
  "对照两侧后视镜和外部视角，确认车身有没有与路沿平行。",
];

const incidentCues = {
  碰到前车: "在右后视镜找前车后角，再用外部橙圈确认两车的接触位置。",
  碰到后车: "在车内和两侧后视镜找后车前角，再用外部橙圈确认接触位置。",
  压到路沿线: "在右后视镜找路沿，再用外部橙圈确认车身哪里压过了线。",
};

export function createSideComparison(root, map, originalSlot) {
  const $ = (selector) => root.querySelector(selector);
  const host = $(".replay-outside .replay-3d-host");
  const cabinHost = $(".replay-cabin-host");
  const grid = $(".replay-compare-grid");
  const status = $(".replay-render-status");
  const cockpit = $("#replay-cockpit");
  const fallbackContext = cockpit.getContext("2d");
  let scene = null;
  let cabin = null;
  let cabinNote = "";
  let outsideNote = "";
  let serial = 0;
  let last = null;

  function repaintOutside() {
    if (!scene || !last || host.clientWidth === 0) return;
    try {
      scene.draw(last.frame, last.marker);
    } catch {
      fallback("3D 回放中断，已切到同一帧的俯视轨迹。");
    }
  }
  function drawCabinFallback() {
    if (last)
      Cockpit.draw(fallbackContext, last.state, "side", {
        teach: true,
        replay: true,
        trainingHud: true,
      });
  }

  function fallbackCabin(message) {
    cabin?.dispose();
    cabin = null;
    cabinHost.hidden = true;
    cockpit.hidden = false;
    $("#replay-cabin-title").textContent = "2D 驾驶舱";
    cabinNote = message;
    drawCabinFallback();
    note();
  }

  function repaintCabin() {
    if (!cabin || !last || cabinHost.clientWidth === 0) return;
    try {
      cabin.draw(last.state, null, false, true);
    } catch {
      fallbackCabin("3D 驾驶舱回放中断，已保留同一帧的 2D 三面镜。");
    }
  }

  function repaint() {
    repaintOutside();
    repaintCabin();
  }
  const observer = new ResizeObserver(repaint);

  function select(view) {
    grid.dataset.view = view;
    for (const button of root.querySelectorAll("button[data-view]"))
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    repaint();
  }
  root.querySelector(".replay-views").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) select(button.dataset.view);
  });

  function note() {
    status.textContent = [cabinNote, outsideNote].filter(Boolean).join(" ");
    status.hidden = !status.textContent;
  }
  function fallback(message) {
    scene?.dispose();
    scene = null;
    host.hidden = true;
    map.hidden = false;
    $("#replay-outside-title").textContent = "俯视轨迹";
    last?.drawMap();
    outsideNote = message;
    note();
  }

  function close() {
    serial++;
    observer.disconnect();
    scene?.dispose();
    scene = null;
    cabin?.dispose();
    cabin = null;
    cabinHost.hidden = true;
    cockpit.hidden = false;
    last = null;
    host.hidden = true;
    root.hidden = true;
    cabinNote = outsideNote = "";
    note();
    originalSlot.append(map);
    map.hidden = false;
  }

  async function open() {
    const id = ++serial;
    root.hidden = false;
    select("cockpit");
    $(".replay-map-slot").append(map);
    $("#replay-outside-title").textContent = "外部视角";
    $("#replay-cabin-title").textContent = "驾驶舱";
    outsideNote = "正在加载 3D，暂时显示俯视轨迹。";
    note();
    let createSideScene;
    try {
      ({ createSideScene } = await import("../three/side-scene.js"));
    } catch {
      if (id === serial) {
        fallbackCabin("当前浏览器无法播放 3D 驾驶舱，已保留 2D 三面镜。");
        fallback("当前浏览器无法播放 3D，已用俯视轨迹对照。");
      }
      return;
    }
    if (id !== serial) return;
    try {
      cabin = createSideScene(
        cabinHost,
        () => {
          if (id === serial) fallbackCabin("3D 驾驶舱回放中断，已保留同一帧的 2D 三面镜。");
        },
        { replay: true, view: "cockpit" },
      );
      cabinHost.hidden = false;
      cockpit.hidden = true;
      $("#replay-cabin-title").textContent = "3D 驾驶舱";
      observer.observe(cabinHost);
    } catch {
      fallbackCabin("当前浏览器无法播放 3D 驾驶舱，已保留 2D 三面镜。");
    }
    try {
      scene = createSideScene(
        host,
        () => {
          if (id === serial) fallback("3D 回放中断，已切到同一帧的俯视轨迹。");
        },
        { replay: true },
      );
      host.hidden = false;
      map.hidden = true;
      $("#replay-outside-title").textContent = "3D 外部视角";
      outsideNote = "";
      observer.observe(host);
    } catch {
      fallback("当前浏览器无法播放 3D，已用俯视轨迹对照。");
    }
    note();
    repaint();
  }

  return {
    close,
    open,
    draw({ state, frame, marker, drawMap }) {
      state.side.stage = frame.sideStage ?? 0;

      $(".replay-focus span").textContent =
        (marker?.kind === "incident" && incidentCues[marker.label]) ||
        cues[frame.sideStage] ||
        cues[0];
      last = { state, frame, marker, drawMap };
      if (cabin) repaintCabin();
      else drawCabinFallback();
      if (scene) repaintOutside();
      else drawMap();
    },
  };
}
