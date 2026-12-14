import { createReplaySurface, replaySurfaceMarkup } from "./scene-surface.js";

export const comparisonMarkup = `
  <section class="replay-compare" aria-label="侧方停车同帧对照" hidden>
    <div class="replay-views" role="group" aria-label="窄屏回放视角">
      <button type="button" data-view="cockpit" aria-pressed="true" aria-controls="replay-cockpit-figure">驾驶舱</button>
      <button type="button" data-view="outside" aria-pressed="false" aria-controls="replay-outside-figure">外部视角</button>
    </div>
    <div class="replay-compare-grid" data-view="cockpit">
      <figure id="replay-cockpit-figure" class="replay-figure replay-cockpit">
        <figcaption><b>3D 驾驶舱</b><span>观察后视镜里的参照物</span></figcaption>
        ${replaySurfaceMarkup}
      </figure>
      <figure id="replay-outside-figure" class="replay-figure replay-outside">
        <figcaption><b id="replay-outside-title">3D 外部视角</b><span>橙圈是失误或结算位置</span></figcaption>
        ${replaySurfaceMarkup}
      </figure>
    </div>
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

export function createSideComparison(root, onUnavailable) {
  const $ = (selector) => root.querySelector(selector);
  const grid = $(".replay-compare-grid");
  const cabin = createReplaySurface($(".replay-cockpit"), "cockpit", onUnavailable);
  const outside = createReplaySurface($(".replay-outside"), "outside", onUnavailable);

  function select(view) {
    grid.dataset.view = view;
    for (const button of root.querySelectorAll("button[data-view]"))
      button.setAttribute("aria-pressed", String(button.dataset.view === view));
    cabin.redraw();
    outside.redraw();
  }
  root.querySelector(".replay-views").addEventListener("click", (event) => {
    const button = event.target.closest("button[data-view]");
    if (button) select(button.dataset.view);
  });

  return {
    close() {
      cabin.close();
      outside.close();
      root.hidden = true;
    },
    open() {
      root.hidden = false;
      select("cockpit");
      void cabin.open("side", true);
      void outside.open("side", true);
    },
    draw({ state, frame, marker, trail }) {
      state.side.stage = frame.sideStage ?? 0;
      $(".replay-focus span").textContent =
        (marker?.kind === "incident" && incidentCues[marker.label]) ||
        cues[frame.sideStage] ||
        cues[0];
      cabin.draw(state, null, true);
      outside.draw(state, marker, false, trail);
    },
  };
}
