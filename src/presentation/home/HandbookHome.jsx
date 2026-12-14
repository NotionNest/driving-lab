import { useEffect, useEffectEvent, useRef, useState } from "react";
import { version } from "../../../package.json";
import { Icon } from "../shell/Icon.jsx";
import { lessonFor } from "../shell/routes.js";
import { useMenuGamepad } from "./useMenuGamepad.js";
import artwork from "./training-yard.webp";
import "./handbook-home.css";

export function HandbookHome({ last, device, onNavigate }) {
  const resume = lessonFor(last);
  const items = [
    {
      id: resume?.id ?? "practice",
      label: (resume ? "继续训练：" : "开始训练：") + (resume?.label ?? "倒车入库"),
      title: resume ? "继续训练" : "开始训练",
      note: resume?.label ?? "倒车入库",
      icon: "arrow",
    },
    { id: "catalog", label: "训练选关", title: "训练选关", icon: "track" },
    { id: "exam", label: "模拟考试", title: "模拟考试", icon: "flag" },
    { id: "lab", label: "车辆实验室", title: "车辆实验室", icon: "lab" },
  ];
  const buttons = useRef([]);
  const focused = useRef(0);
  const [selected, setSelected] = useState(0);
  const count = items.length + 1; // The footer's controller settings is also reachable.
  const connected = device.includes("已连接");
  const focusAt = (index) => {
    const next = (index + count) % count;
    buttons.current[next]?.focus();
  };
  const menuInput = (action) => {
    if (action === "confirm") buttons.current[focused.current]?.click();
    else focusAt(focused.current + action);
  };
  useMenuGamepad(menuInput);
  const moveInitialFocus = useEffectEvent((event) => {
    const target = event.target;
    if (target !== document.body && target?.id !== "workspace") return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    focusAt(event.key === "ArrowDown" ? 0 : count - 1);
  });
  useEffect(() => {
    const listener = (event) => moveInitialFocus(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  function menuButton(index) {
    return {
      ref: (button) => {
        buttons.current[index] = button;
      },
      onFocus: () => {
        focused.current = index;
        setSelected(index);
      },
      onKeyDown: (event) => {
        if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        const direction = { ArrowUp: -1, ArrowDown: 1 }[event.key];
        if (!direction) return;
        event.preventDefault();
        focusAt(index + direction);
      },
      "data-selected": selected === index || undefined,
    };
  }

  return (
    <section className="handbook" aria-labelledby="home-title">
      <div className="handbook-cover">
        <img className="handbook-art" src={artwork} alt="" fetchPriority="high" />
        <div className="handbook-print" aria-hidden="true" />
        <div className="handbook-content">
          <div className="handbook-wordmark">
            <h1 id="home-title">驾研场</h1>
            <p lang="en">DRIVING LAB</p>
            <span className="handbook-edition">驾校任务手册</span>
          </div>
          <nav className="handbook-menu" aria-label="主导航">
            {items.map(({ id, label, title, note, icon }, index) => (
              <button
                key={id}
                type="button"
                className="handbook-item"
                aria-label={label}
                onClick={() => onNavigate(id)}
                {...menuButton(index)}
              >
                <Icon name={icon} size={22} />
                <span className="handbook-item-title">{title}</span>
                {note && <small>{note}</small>}
              </button>
            ))}
          </nav>
        </div>
      </div>
      <footer className="handbook-footer">
        <span className="handbook-imprint">
          <b>驾研场</b>
          <span lang="en">DRIVING LAB</span>
          <small>V{version}</small>
        </span>
        <p className="handbook-controls">
          <span>
            <kbd>↑ ↓</kbd> 选择
          </span>
          <span>
            <kbd>{connected ? "A" : "Enter"}</kbd> 确认
          </span>
        </p>
        <button
          type="button"
          className="handbook-controller"
          aria-label={"手柄设置 · " + device}
          onClick={() => onNavigate("controller")}
          {...menuButton(items.length)}
        >
          <Icon name="pad" size={20} />
          <span>手柄设置</span>
          <span className="handbook-device">{device}</span>
        </button>
      </footer>
    </section>
  );
}
