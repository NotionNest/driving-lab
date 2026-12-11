import { useEffect, useState } from "react";
import { DEFAULT_PROFILE, PROFILE_LIMITS } from "../../domain/input/calibration.ts";
import { pollController } from "../../platform/browser/gamepad.ts";
import { Icon } from "../shell/Icon.jsx";
import "./controller.css";

const controls = [
  { key: "deadzone", label: "转向死区", hint: "松开摇杆时如果还在转向，就慢慢调大。" },
  { key: "steering", label: "转向灵敏度", hint: "数值越高，轻推摇杆时转向越明显。满舵角度不变。" },
  { key: "clutch", label: "离合响应", hint: "数值越高，右摇杆下推时离合踩得越深。LB 仍是踩到底。" },
];

const rows = [
  { id: "steer", label: "转向", source: "左摇杆横向", raw: (pad) => pad.axes[0], signed: true },
  { id: "gas", label: "油门", source: "RT", raw: (pad) => pad.buttons[7]?.value },
  { id: "brake", label: "刹车", source: "LT", raw: (pad) => pad.buttons[6]?.value },
  {
    id: "clutch",
    label: "离合",
    source: "右摇杆下推 / LB",
    raw: (pad) => Math.max(pad.axes[3] ?? 0, pad.buttons[4]?.value ?? 0),
  },
];

const buttons = [
  ["A", "交卷 / 点火", "submit"],
  ["B", "降挡", "lower"],
  ["X", "换挡", "shift"],
  ["Y", "重开", "reset"],
  ["RB", "切换视角", "view"],
  ["↓", "手刹", "hand"],
];

const statuses = {
  ready: ["手柄已连接", "动一动摇杆或按下扳机，看看两列数值怎么变。"],
  waiting: [
    "等待连接",
    "用蓝牙或 USB 连接 Xbox 手柄，在这个页面按任意键唤醒。手柄没连上也能调参数。",
  ],
  unsupported: [
    "已识别，映射不兼容",
    "浏览器没有提供标准键位。当前不会用这只手柄控制车辆，仍可使用键盘。",
  ],
  unavailable: [
    "浏览器无法读取手柄",
    "请在支持手柄的浏览器中打开本机页面，不要使用嵌入预览。键盘操作不受影响。",
  ],
};

function Meter({ value, signed }) {
  const bounded = Number.isFinite(value) ? Math.min(1, Math.max(signed ? -1 : 0, value)) : null;
  const amount = Math.abs(bounded ?? 0) * (signed ? 50 : 100);
  return (
    <div className="pad-meter">
      <span className={"pad-meter-track" + (signed ? " is-signed" : "")} aria-hidden="true">
        <i
          style={{
            left: signed ? (bounded < 0 ? 50 - amount : 50) + "%" : "0%",
            width: amount + "%",
          }}
        />
      </span>
      <span>{bounded === null ? "—" : Math.round(bounded * 100) + "%"}</span>
    </div>
  );
}

function ControllerMonitor({ profile }) {
  const [frame, setFrame] = useState(() => pollController(navigator, profile));
  useEffect(() => {
    const update = () => {
      if (!document.hidden) setFrame(pollController(navigator, profile));
    };
    update();
    // Sample only on this page; React never renders at the simulation rate.
    const timer = window.setInterval(update, 50);
    return () => window.clearInterval(timer);
  }, [profile]);
  const [title, help] = statuses[frame.status];
  const ready = frame.status === "ready";
  return (
    <section className="pad-panel" aria-labelledby="pad-monitor">
      <h2 id="pad-monitor">实时输入</h2>
      <div className="pad-status" data-ready={ready}>
        <strong role="status">{title}</strong>
        {frame.device && <small>{frame.device.id}</small>}
        <p>{help}</p>
      </div>
      <table className="pad-table">
        <thead>
          <tr>
            <th scope="col">操作</th>
            <th scope="col">原始</th>
            <th scope="col">校准后</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ id, label, source, raw, signed }) => (
            <tr key={id}>
              <th scope="row">
                {label}
                <small>{source}</small>
              </th>
              <td>
                <Meter value={ready ? raw(frame.device) : null} signed={signed} />
              </td>
              <td>
                <Meter value={ready ? frame.pad[id] : null} signed={signed} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="pad-keys" aria-label="功能按键">
        {buttons.map(([key, label, id]) => (
          <li key={id} data-pressed={ready && frame.pad[id]} title={label}>
            <kbd>{key}</kbd> {label}
            {ready && frame.pad[id] && <span className="pad-sr"> （按下）</span>}
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ControllerSettings({ profile, onApply, onDrive }) {
  const [draft, setDraft] = useState(profile);
  const [notice, setNotice] = useState("");
  const dirty = controls.some(({ key }) => draft[key] !== profile[key]);
  function apply() {
    setNotice(
      onApply(draft)
        ? "已保存。训练和模拟考试都会使用这组参数。"
        : "参数已应用，但浏览器不允许保存，刷新后会丢失。",
    );
  }
  return (
    <section className="pad-workspace" aria-labelledby="pad-title">
      <header className="ui-catalog-head">
        <div>
          <div className="ui-eyebrow">
            <span /> 设备设置
          </div>
          <h1 id="pad-title">手柄校准</h1>
          <p>先确认手柄读数，再把转向和离合调到顺手。</p>
        </div>
        <button type="button" className="ui-outline" onClick={onDrive}>
          <Icon name="wheel" size={18} /> 去自由驾驶
        </button>
      </header>
      <div className="pad-grid">
        <ControllerMonitor profile={draft} />
        <section className="pad-panel" aria-labelledby="pad-tuning">
          <h2 id="pad-tuning">手感调整</h2>
          <p className="pad-intro">
            「实时输入」会即时预览。保存后才会改变驾驶手感，键盘不受影响。
          </p>
          {controls.map(({ key, label, hint }) => (
            <div className="pad-slider" key={key}>
              <label htmlFor={"pad-" + key}>{label}</label>
              <output htmlFor={"pad-" + key}>{draft[key]}%</output>
              <input
                type="range"
                id={"pad-" + key}
                min={PROFILE_LIMITS[key][0]}
                max={PROFILE_LIMITS[key][1]}
                value={draft[key]}
                aria-valuetext={draft[key] + "%"}
                aria-describedby={"pad-hint-" + key}
                onChange={(event) => {
                  setDraft({ ...draft, [key]: event.target.valueAsNumber });
                  setNotice("");
                }}
              />
              <small id={"pad-hint-" + key}>{hint}</small>
            </div>
          ))}
          <div className="pad-actions">
            <button type="button" className="primary" disabled={!dirty} onClick={apply}>
              保存校准
            </button>
            <button
              type="button"
              className="ui-outline"
              onClick={() => {
                setDraft(DEFAULT_PROFILE);
                setNotice("已预览默认值；如有改动，请保存后再去驾驶。");
              }}
            >
              恢复默认值
            </button>
          </div>
          <p className="pad-notice" role="status">
            {notice || (dirty ? "有未保存的改动。" : "参数保存在当前浏览器。")}
          </p>
        </section>
      </div>
    </section>
  );
}
