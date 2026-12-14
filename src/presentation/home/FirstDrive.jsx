import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import "./first-drive.css";

export const GUIDE_STEPS = [
  {
    mode: "free",
    done: "drive-stop",
    title: "直行并停车",
    help: "轻按 RT / W，直行一小段。松开油门，再按 LT / S 刹停。",
  },
  {
    mode: "practice",
    aligned: true,
    done: "park-pass",
    title: "对正倒车入库",
    help: "车已对正。用 X / E 挂 R，慢倒进线内，刹停后按 A 或「交卷」。",
  },
  {
    mode: "practice",
    aligned: false,
    done: "park-pass",
    title: "独立倒车入库",
    help: "从普通起点开始，自己找倒车角度。完全入位并停稳，再交卷。",
  },
];

export function FirstDrive({ index, ready, host, onNext, onExit }) {
  const step = GUIDE_STEPS[index];
  const slot = host?.querySelector(".drive-stage");
  const next = useRef(null);
  useEffect(() => {
    if (ready && !host.querySelector(":popover-open") && !document.querySelector("dialog[open]")) {
      next.current?.focus({ preventScroll: true });
    }
  }, [ready, host]);
  if (!slot) return null;
  return createPortal(
    <aside className="first-drive" aria-label="新手引导" data-guide-result={ready || undefined}>
      <div className="first-drive-copy">
        <strong>
          新手引导 {index + 1} / {GUIDE_STEPS.length} · {step.title}
        </strong>
        <span role="status">{ready ? "已完成。按 Enter / A 继续。" : step.help}</span>
      </div>
      {ready && (
        <button type="button" ref={next} data-guide-next="" onClick={onNext}>
          {index === GUIDE_STEPS.length - 1 ? "完成新手引导" : "下一步"}
        </button>
      )}
      <button type="button" data-guide-exit="" onClick={onExit} aria-label="退出新手引导">
        退出 / B
      </button>
    </aside>,
    slot,
  );
}
