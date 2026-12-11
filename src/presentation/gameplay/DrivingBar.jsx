import { Icon } from "../shell/Icon.jsx";
import "./training-hud.css";

export function DrivingBar({ device, onNavigate }) {
  return (
    <nav className="driving-bar" aria-label="主导航">
      <button type="button" className="driving-back" onClick={() => onNavigate("catalog")}>
        <Icon name="back" size={17} /> 返回训练中心
      </button>
      <div className="driving-links">
        <button type="button" onClick={() => onNavigate("exam")}>
          模拟考试
        </button>
        <button
          type="button"
          aria-label={"手柄设置 · " + device}
          title={device}
          onClick={() => onNavigate("controller")}
        >
          <Icon name="pad" size={17} /> 手柄设置
        </button>
        <details className="driving-more">
          <summary>更多</summary>
          <div>
            <button type="button" onClick={() => onNavigate("home")}>
              首页
            </button>
            <button type="button" onClick={() => onNavigate("lab")}>
              车辆实验室
            </button>
          </div>
        </details>
      </div>
    </nav>
  );
}

// Keep a single live message node for both layouts so training feedback and exam visibility
// remain owned by the game controller.
export function positionTrainingHint(host, active) {
  const hint = host.querySelector("#hint");
  const slot = host.querySelector(active ? "#driveHintSlot" : "#driveHintAnchor");
  if (hint && slot && hint.parentElement !== slot) slot.append(hint);
  const help = host.querySelector(".drive-help");
  if (help) help.open = !active;
}
