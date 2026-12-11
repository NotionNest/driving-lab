import { evaluateSideDrill, SIDE_DRILL_LABELS } from "../../domain/training/side-drill.js";
import "./side-panel.css";

export function createSideDrillPanel(root, strip) {
  const $ = (selector) => root.querySelector(selector);
  const list = $("[data-drill-checks]");
  const heading = $("#side-drill-title");
  const status = $("[data-drill-status]");
  const short = strip.querySelector("[data-drill-short]");
  const name = strip.querySelector("[data-drill-name]");
  let goal = null;
  let terminal = false;
  let rows = [];

  return {
    reset(next) {
      goal = next;
      terminal = false;
      root.hidden = strip.hidden = !goal;
      if (!goal) return;
      name.textContent = heading.textContent = goal.title;
      short.textContent = "练习中";
      $("[data-drill-hint]").textContent = goal.hint;
      status.textContent = "开始练习，按下方条件检验这一段。";
      root.dataset.status = "active";
      rows = goal.checks.map((key) => {
        const row = document.createElement("li");
        const label = document.createElement("span");
        label.textContent = SIDE_DRILL_LABELS[key];
        const badge = document.createElement("b");
        row.append(label, badge);
        return { row, badge };
      });
      list.replaceChildren(...rows.map(({ row }) => row));
    },
    draw(state, finished) {
      if (!goal || terminal) return;
      const progress = evaluateSideDrill(goal, state);
      progress.met.forEach((met, i) => {
        const { row, badge } = rows[i];
        const flag = String(met);
        if (row.dataset.met === flag) return;
        row.dataset.met = flag;
        badge.textContent = met ? "已达成" : "待完成";
      });
      if (progress.status !== "active") {
        root.dataset.status = progress.status;
        terminal = true;
        short.textContent = progress.status === "achieved" ? "已达成" : "未达成";
        status.textContent =
          progress.status === "achieved"
            ? "本次目标已达成。可继续完成停车，或重来再巩固一次。"
            : progress.reason + "。本次目标未达成，可重来这段。";
      } else if (finished) {
        terminal = true;
        root.dataset.status = "ended";
        short.textContent = "未达成";
        status.textContent = "本轮已交卷，目标还没达成。可重来这段。";
      }
    },
  };
}
