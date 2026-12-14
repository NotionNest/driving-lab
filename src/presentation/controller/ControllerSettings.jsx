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

function ControllerDrawing({ pad }) {
  const active = (value) => (Math.abs(value) > 0.025 ? "#a3371d" : "#29495a");
  return (
    <svg className="pad-drawing" viewBox="0 0 600 270" aria-hidden="true">
      <path
        d="M154 66 Q174 38 208 45 L225 59 H377 L395 44 Q427 38 450 66"
        fill="#baaa82"
        stroke="#173443"
        strokeWidth="4"
      />
      <path
        d="M145 86 Q168 55 217 60 H380 Q433 57 458 89 Q483 120 499 208 Q509 259 479 255 Q463 253 445 230 L409 191 Q400 178 377 178 H224 Q205 178 193 192 L157 235 Q125 276 105 245 Q91 226 108 163Z"
        fill="#fdf1d0"
        stroke="#173443"
        strokeWidth="5"
      />
      <path
        d="M108 215 Q114 243 127 241 L168 200 M491 215 Q489 245 475 242 L432 200"
        fill="none"
        stroke="#879e9d"
        strokeWidth="7"
      />
      <path d="M224 69 H375" stroke="#c4b38c" strokeWidth="3" />
      <g fill="#254655" stroke="#173443" strokeWidth="3">
        <circle cx="190" cy="116" r="31" />
        <circle cx="340" cy="153" r="28" />
        <circle cx="245" cy="157" r="23" />
        <circle cx="299" cy="91" r="15" />
      </g>
      <g fill="#57747b" stroke="#a9bcb1" strokeWidth="2">
        <circle cx={190 + pad.steer * 10} cy="116" r="19" />
        <circle cx="340" cy={153 + pad.clutch * 9} r="17" />
      </g>
      <path d="M245 142v30m-15-15h30 M292 97l14-13m-14 0 14 13" stroke="#fbebc9" strokeWidth="3" />
      {[
        [413, 95, "Y", pad.reset],
        [435, 117, "B", pad.lower],
        [413, 139, "A", pad.submit],
        [391, 117, "X", pad.shift],
      ].map(([x, y, label, pressed]) => (
        <g key={label}>
          <circle
            cx={x}
            cy={y}
            r="11"
            fill={active(Number(pressed))}
            stroke="#173443"
            strokeWidth="2"
          />
          <text x={x} y={y + 4} fill="#fff0ce" textAnchor="middle" fontSize="11" fontWeight="800">
            {label}
          </text>
        </g>
      ))}
      <g fill="none" strokeWidth="2">
        <path d="M23 111 H134l17 5h13" stroke={active(pad.steer)} />
        <path d="M577 175 H425l-43-22h-14" stroke={active(pad.clutch)} />
        <path d="M23 43 H116l35 20" stroke={active(pad.brake)} />
        <path d="M577 43 H484l-35 20" stroke={active(pad.gas)} />
      </g>
      <g fill="#173443" fontSize="14" fontWeight="750" fontFamily="system-ui,sans-serif">
        <text x="23" y="36">
          LT 刹车
        </text>
        <text x="23" y="103">
          左摇杆 · 转向
        </text>
        <text x="577" y="36" textAnchor="end">
          RT 油门
        </text>
        <text x="577" y="168" textAnchor="end">
          右摇杆 · 离合
        </text>
      </g>
    </svg>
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
      <div className="pad-monitor-head">
        <h2 id="pad-monitor">实时输入</h2>
        <div className="pad-status" data-ready={ready}>
          <strong role="status">{title}</strong>
          {frame.device && <small title={frame.device.id}>{frame.device.id}</small>}
        </div>
      </div>
      <p className="pad-status-help">{help}</p>
      <ControllerDrawing pad={frame.pad} />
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
  const [panel, setPanel] = useState("monitor");
  const dirty = controls.some(({ key }) => draft[key] !== profile[key]);
  function apply() {
    setNotice(
      onApply(draft)
        ? "已保存。训练和模拟考试都会使用这组参数。"
        : "参数已应用，但浏览器不允许保存，刷新后会丢失。",
    );
  }
  return (
    <section
      className="pad-workspace"
      data-workshop-station="controller"
      aria-labelledby="pad-title"
    >
      <header className="station-heading pad-heading">
        <span className="station-mark" aria-hidden="true">
          03
        </span>
        <div>
          <span className="workshop-kicker">校准工位</span>
          <h1 id="pad-title">手柄校准</h1>
        </div>
      </header>
      <div className="pad-mobile-switch" role="group" aria-label="校准视图">
        <button
          type="button"
          aria-pressed={panel === "monitor"}
          onClick={() => setPanel("monitor")}
        >
          实时输入
        </button>
        <button type="button" aria-pressed={panel === "tuning"} onClick={() => setPanel("tuning")}>
          手感调整
        </button>
        <button type="button" className="pad-mobile-drive" onClick={onDrive}>
          去自由驾驶
        </button>
      </div>
      <div className="pad-grid" data-mobile-panel={panel}>
        <ControllerMonitor profile={draft} />
        <section className="pad-panel" aria-labelledby="pad-tuning">
          <h2 id="pad-tuning">手感调整</h2>
          <p className="pad-intro">拖动滑块，左侧即时对比。保存后才会用于驾驶，键盘不受影响。</p>
          {controls.map(({ key, label, hint }, index) => (
            <div className="pad-slider" key={key}>
              <label htmlFor={"pad-" + key}>
                <span aria-hidden="true">0{index + 1}</span>
                {label}
              </label>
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
            <button type="button" className="ui-outline pad-drive" onClick={onDrive}>
              <Icon name="wheel" size={18} /> 去自由驾驶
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
