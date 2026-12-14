import { Icon } from "./Icon.jsx";
import { CHANNELS } from "./routes.js";
import "./handbook-shell.css";

/** Shared station navigation; Home, the map, and single training have their own entrances. */
export function HandbookBar({ active, device, locked, mode, onNavigate }) {
  return (
    <header className="handbook-station-bar">
      <div className="handbook-station-sign" aria-hidden="true">
        <Icon name="wheel" size={22} />
        <b>驾研场</b>
      </div>
      <nav className="handbook-station-links" aria-label="主导航">
        {CHANNELS.map((item) => (
          <button
            type="button"
            key={item.id}
            disabled={locked}
            aria-current={active === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon name={item.icon} size={17} />
            {item.label}
          </button>
        ))}
      </nav>
      <button
        type="button"
        className="handbook-station-pad"
        disabled={locked}
        aria-current={mode === "controller" ? "page" : undefined}
        aria-label={"手柄设置 · " + device}
        title={device}
        onClick={() => onNavigate("controller")}
      >
        <Icon name="pad" size={19} />
        <span>手柄设置</span>
      </button>
    </header>
  );
}
