export const replaySurfaceMarkup = `
  <div class="replay-surface">
    <div class="replay-3d-host"></div>
    <div class="replay-surface-message" hidden>
      <p role="status"></p>
      <button type="button" hidden>重试 3D 回放</button>
    </div>
  </div>`;

/** Keep the selected replay frame even when the WebGL surface is unavailable. */
export function createReplaySurface(root, view, onUnavailable) {
  const host = root.querySelector(".replay-3d-host");
  const panel = root.querySelector(".replay-surface-message");
  const status = panel.querySelector("p");
  const retry = panel.querySelector("button");
  let scene = null;
  let epoch = 0;
  let request = null;
  let last = null;

  function note(text, failed = false) {
    status.textContent = text;
    panel.hidden = !text;
    retry.hidden = !failed;
    if (failed) onUnavailable?.();
  }

  function dispose() {
    scene?.dispose();
    scene = null;
  }

  function pause(text) {
    dispose();
    note(text, true);
  }

  function redraw() {
    if (!last || !scene || host.clientWidth === 0) return;
    try {
      const { state, marker, teach, trail } = last;
      scene.draw(state, marker, false, teach, trail);
    } catch {
      pause("3D 回放中断，仍保留当前时间点。");
    }
  }
  const observer = new ResizeObserver(redraw);

  async function open(course, coaching) {
    request = { course, coaching };
    const id = ++epoch;
    dispose();
    note("正在加载 3D 回放。");
    observer.observe(host);
    try {
      const { createCourseScene } = await import("../three/course-scene.js");
      if (id !== epoch) return;
      scene = createCourseScene(
        host,
        () => {
          if (id === epoch) pause("3D 回放中断，仍保留当前时间点。");
        },
        { replay: true, view, course, coaching },
      );
      note("");
      redraw();
    } catch (error) {
      if (id !== epoch) return;
      pause(
        error?.message === "WebGL 2 unavailable"
          ? "此浏览器不可用 WebGL 2，无法显示 3D 回放。"
          : "无法加载 3D 回放，可以重试。",
      );
    }
  }
  retry.onclick = () => {
    if (request) void open(request.course, request.coaching);
  };

  return {
    open,
    redraw,
    draw(state, marker = null, teach = false, trail = []) {
      last = { state, marker, teach, trail };
      redraw();
    },
    close() {
      epoch++;
      observer.disconnect();
      dispose();
      request = last = null;
      note("");
    },
  };
}
