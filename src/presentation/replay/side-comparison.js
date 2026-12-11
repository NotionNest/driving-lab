import Cockpit from "../gameplay/cockpit.js";

export const comparisonMarkup = `
  <section class="replay-compare" aria-label="侧方停车同帧对照" hidden>
    <div class="replay-views" role="group" aria-label="窄屏回放视角">
      <button type="button" data-view="cockpit" aria-pressed="true" aria-controls="replay-cockpit-figure">驾驶舱</button>
      <button type="button" data-view="outside" aria-pressed="false" aria-controls="replay-outside-figure">外部视角</button>
    </div>
    <div class="replay-compare-grid" data-view="cockpit">
      <figure id="replay-cockpit-figure" class="replay-figure replay-cockpit">
        <figcaption><b>驾驶舱</b><span>观察后视镜里的参照物</span></figcaption>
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
  const host = $(".replay-3d-host");
  const grid = $(".replay-compare-grid");
  const status = $(".replay-render-status");
  const cockpit = $("#replay-cockpit").getContext("2d");
  let scene = null;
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
  const observer = new ResizeObserver(repaintOutside);

  function select(view) {
    grid.dataset.view = view;
    for (const button of root.querySelectorAll("button[data-view]"))
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    repaintOutside();
  }
  root.querySelector(".replay-views").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) select(button.dataset.view);
  });

  function note(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function fallback(message) {
    scene?.dispose();
    scene = null;
    host.hidden = true;
    map.hidden = false;
    $("#replay-outside-title").textContent = "俯视轨迹";
    last?.drawMap();
    note(message);
  }

  function close() {
    serial++;
    observer.disconnect();
    scene?.dispose();
    scene = null;
    last = null;
    host.hidden = true;
    root.hidden = true;
    note("");
    originalSlot.append(map);
    map.hidden = false;
  }

  async function open() {
    const id = ++serial;
    root.hidden = false;
    select("cockpit");
    $(".replay-map-slot").append(map);
    $("#replay-outside-title").textContent = "外部视角";
    note("正在加载 3D，暂时显示俯视轨迹。");
    try {
      const { createSideScene } = await import("../three/side-scene.js");
      if (id !== serial) return;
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
      note("");
      observer.observe(host);
      repaintOutside();
    } catch {
      if (id === serial) fallback("当前浏览器无法播放 3D，已用俯视轨迹对照。");
    }
  }

  return {
    close,
    open,
    draw({ state, frame, marker, drawMap }) {
      state.side.stage = frame.sideStage ?? 0;
      Cockpit.draw(cockpit, state, "side", { teach: true, replay: true });
      $(".replay-focus span").textContent =
        (marker?.kind === "incident" && incidentCues[marker.label]) ||
        cues[frame.sideStage] ||
        cues[0];
      last = { frame, marker, drawMap };
      if (scene) repaintOutside();
      else drawMap();
    },
  };
}
