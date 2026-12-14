import { useEffect, useEffectEvent, useRef, useState } from "react";
import { Icon } from "../shell/Icon.jsx";
import { LESSONS, lessonFor } from "../shell/routes.js";
import { useMenuGamepad } from "../home/useMenuGamepad.js";
import mapArt from "./yard-map.webp";
import "./training-catalog.css";

// Coordinates identify stops on the illustrated menu, not on the simulated courses.
const STOPS = {
  free: [22, 21],
  manual: [48, 17],
  practice: [23, 51],
  side: [49, 43],
  hill: [78, 29],
  curve: [74, 59],
  corner: [42, 77],
};
const STARTS = ["基础控制", "场地项目"];
const number = (i) => String(i + 1).padStart(2, "0");
const directionFor = (key) => ({ ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 })[key];

export function TrainingCatalog({ last, device, onNavigate }) {
  const [selected, setSelected] = useState(lessonFor(last)?.id ?? "practice");
  const lesson = lessonFor(selected);
  const currentIndex = LESSONS.indexOf(lesson);
  const buttons = useRef([]);
  const connected = device.includes("已连接");

  function move(direction) {
    buttons.current[(currentIndex + direction + LESSONS.length) % LESSONS.length]?.focus();
  }

  useMenuGamepad((action) => {
    if (action === "back") onNavigate("home");
    else if (action === "confirm") {
      const target = document.activeElement;
      if (target?.matches("[data-catalog-action]")) target.click();
      else onNavigate(selected);
    } else move(action);
  }, true);

  const handleKey = useEffectEvent((event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target;
    const inCatalog =
      target === document.body || target?.id === "workspace" || target?.closest?.(".mission-book");
    if (!inCatalog) return;
    if (event.key === "Escape") {
      event.preventDefault();
      onNavigate("home");
      return;
    }
    if (directionFor(event.key)) {
      event.preventDefault();
      if (!target?.matches?.(".mission-pin") && !target?.matches?.(".mission-launch")) {
        buttons.current[currentIndex]?.focus();
      } else move(directionFor(event.key));
    } else if (
      event.key === "Enter" &&
      !event.repeat &&
      (target === document.body || target?.id === "workspace" || target?.matches?.(".mission-pin"))
    ) {
      event.preventDefault();
      onNavigate(selected);
    }
  });

  useEffect(() => {
    const listener = (event) => handleKey(event);
    window.addEventListener("keydown", listener);
    return () => window.removeEventListener("keydown", listener);
  }, []);

  return (
    <section className="handbook mission-book" aria-labelledby="catalog-title">
      <div className="mission-page">
        <header className="mission-heading">
          <div>
            <span className="mission-overline">驾校任务手册 / 01</span>
            <h1 id="catalog-title">训练选关</h1>
          </div>
          <button
            type="button"
            className="mission-back"
            data-catalog-action
            onClick={() => onNavigate("home")}
          >
            <Icon name="back" size={18} /> 返回首页
          </button>
        </header>

        <div className="mission-layout">
          <div className="mission-field" role="region" aria-label="训练场地图">
            <img className="mission-field-art" src={mapArt} alt="" />
            <svg
              className="mission-path"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M 22 21 Q 31 13 48 17 Q 26 24 23 51 Q 32 44 49 43 Q 66 43 78 29 Q 88 44 74 59 Q 67 75 42 77" />
            </svg>
            {STARTS.map((group) => (
              <section aria-label={group} className="mission-stop-group" key={group}>
                <h2>{group}</h2>
                {LESSONS.map((item, index) => {
                  if (item.group !== group) return null;
                  const [x, y] = STOPS[item.id];
                  return (
                    <button
                      type="button"
                      className="mission-pin"
                      key={item.id}
                      ref={(node) => {
                        buttons.current[index] = node;
                      }}
                      style={{ "--stop-x": x + "%", "--stop-y": y + "%" }}
                      aria-label={item.label}
                      aria-pressed={item.id === selected}
                      onFocus={() => setSelected(item.id)}
                      onClick={() => setSelected(item.id)}
                    >
                      <span aria-hidden="true">{number(index)}</span>
                      <b>{item.label}</b>
                    </button>
                  );
                })}
              </section>
            ))}
            <span className="mission-map-mark" aria-hidden="true">
              训练场示意图
            </span>
          </div>

          <aside className="mission-brief" aria-label="任务简报">
            <div className="mission-paper">
              <div className="mission-paper-meta">
                <span>
                  任务 {number(currentIndex)} / {number(LESSONS.length - 1)}
                </span>
                <span>{lesson.group}</span>
              </div>
              <div className="mission-summary" aria-live="polite">
                <h2>{lesson.label}</h2>
                <div className="mission-diagram" aria-hidden="true">
                  <Icon name={lesson.icon} size={64} />
                  <span>{number(currentIndex)}</span>
                </div>
                <p>{lesson.description}</p>
                {last === selected && <span className="mission-recent">上次练习</span>}
              </div>
            </div>
            <button
              type="button"
              className="mission-launch"
              aria-label={"开始训练：" + lesson.label}
              data-catalog-action
              onClick={() => onNavigate(selected)}
            >
              <Icon name="arrow" size={25} /> 开始训练
            </button>
          </aside>
        </div>
      </div>
      <footer className="handbook-footer mission-footer">
        <span className="handbook-imprint">
          <b>驾研场</b>
          <span lang="en">DRIVING LAB</span>
        </span>
        <p className="handbook-controls">
          <span>
            <kbd>↑ ↓</kbd> 选关
          </span>
          <span>
            <kbd>{connected ? "A" : "Enter"}</kbd> 开始训练
          </span>
          <span>
            <kbd>{connected ? "B" : "Esc"}</kbd> 返回
          </span>
        </p>
        <button
          type="button"
          className="handbook-controller"
          aria-label={"手柄设置 · " + device}
          data-catalog-action
          onClick={() => onNavigate("controller")}
        >
          <Icon name="pad" size={20} /> 手柄设置
        </button>
      </footer>
    </section>
  );
}
