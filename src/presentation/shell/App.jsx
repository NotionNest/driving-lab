import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { mountGame } from "../../application/game/controller.js";
import { ControllerSettings } from "../controller/ControllerSettings.jsx";
import {
  loadControllerProfile,
  saveControllerProfile,
} from "../../platform/browser/controller-profile.ts";
import exam from "../layout/exam.html?raw";
import training from "../layout/training.html?raw";
import garage from "../layout/garage.html?raw";
import lab from "../lab/lab.html?raw";
import { CHANNELS, channelFor, lessonFor, routeFromHash } from "./routes.js";
import { Icon } from "./Icon.jsx";
import { DrivingBar } from "../gameplay/DrivingBar.jsx";
import { layoutTrainingChrome } from "../gameplay/training-chrome.js";
import { TrainingCatalog } from "../catalog/TrainingCatalog.jsx";
import { HandbookHome } from "../home/HandbookHome.jsx";
import { version } from "../../../package.json";

const LAST_KEY = "driving-lab:last-lesson:v1";
const STATIC = new Set(["home", "catalog", "controller"]);
const deviceInitial = "手柄未连接 · 键盘可用";
const readLast = () => {
  try {
    return lessonFor(window.localStorage.getItem(LAST_KEY))?.id ?? null;
  } catch {
    return null;
  }
};
const storeLast = (mode) => {
  try {
    window.localStorage.setItem(LAST_KEY, mode);
  } catch {
    // Storage policy must not interfere with navigation.
  }
};

function Sidebar({ active, locked, onNavigate }) {
  return (
    <aside className="ui-sidebar">
      <button
        type="button"
        className="ui-brand"
        onClick={() => onNavigate("home")}
        disabled={locked}
        aria-label="驾研场首页"
      >
        <span className="ui-mark">
          <Icon name="wheel" size={24} />
        </span>
        <span>
          <b>驾研场</b>
          <small>DRIVING LAB</small>
        </span>
      </button>
      <nav className="ui-nav" aria-label="主导航">
        {CHANNELS.map((item) => (
          <button
            type="button"
            key={item.id}
            disabled={locked}
            className={"ui-nav-link" + (active === item.id ? " is-current" : "")}
            aria-current={active === item.id ? "page" : undefined}
            onClick={() => onNavigate(item.id)}
          >
            <Icon name={item.icon} size={20} />
            <span>{item.label}</span>
          </button>
        ))}
      </nav>
      <span className="ui-version">V{version}</span>
    </aside>
  );
}

function WorkspaceBar({ mode, onNavigate }) {
  if (mode !== "lab" && mode !== "garage") return null;
  return (
    <div className="ui-workspace-bar">
      <nav aria-label="车辆学习" className="ui-workspace-tabs">
        <button
          type="button"
          aria-current={mode === "lab" ? "page" : undefined}
          onClick={() => onNavigate("lab")}
        >
          <Icon name="lab" size={17} /> 互动实验
        </button>
        <button
          type="button"
          aria-current={mode === "garage" ? "page" : undefined}
          onClick={() => onNavigate("garage")}
        >
          <Icon name="diagram" size={17} /> 车辆图解
        </button>
      </nav>
    </div>
  );
}

export default function App() {
  const [view, setView] = useState(() => ({
    mode: routeFromHash(window.location.hash),
    examActive: false,
  }));
  const [device, setDevice] = useState(deviceInitial);
  const [last, setLast] = useState(readLast);
  const [profile, setProfile] = useState(loadControllerProfile);
  const activeProfile = useRef(profile);
  const applyProfile = useCallback((next) => {
    activeProfile.current = next;
    setProfile(next);
    return saveControllerProfile(next);
  }, []);
  const host = useRef(null);
  const controller = useRef(null);
  const content = useRef(null);
  const focusOnChange = useRef(false);
  const shellNavigation = useRef(false);
  const navigate = useCallback((mode, { fromHistory = false } = {}) => {
    if (!controller.current) return;
    focusOnChange.current = true;
    shellNavigation.current = true;
    const changed = controller.current.navigate(mode);
    shellNavigation.current = false;
    if (!changed) {
      focusOnChange.current = false;
      if (fromHistory && controller.current.isExamActive())
        window.history.replaceState(null, "", "#exam");
      return;
    }
    if (!fromHistory && routeFromHash(window.location.hash) !== mode) {
      window.history.pushState(null, "", "#" + mode);
    }
  }, []);
  useLayoutEffect(() => {
    // React owns the shell. A single stable child hosts the existing game views.
    host.current.innerHTML = [exam, training, garage, lab].join("\n");
    const instance = mountGame({
      initialMode: routeFromHash(window.location.hash),
      onControllerChange: setDevice,
      getControllerProfile: () => activeProfile.current,
      onModeChange: (next) => {
        if (
          !next.examActive &&
          controller.current &&
          !shellNavigation.current &&
          routeFromHash(window.location.hash) !== next.mode
        ) {
          window.history.pushState(null, "", "#" + next.mode);
          focusOnChange.current = true;
        }
        setView(next);
        if (!next.examActive && lessonFor(next.mode)) {
          setLast(next.mode);
          storeLast(next.mode);
        }
      },
    });
    controller.current = instance;
    return () => {
      instance.dispose();
      controller.current = null;
    };
  }, []);
  useEffect(() => {
    const onHash = () => navigate(routeFromHash(window.location.hash), { fromHistory: true });
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, [navigate]);
  useEffect(() => {
    if (!focusOnChange.current) return;
    focusOnChange.current = false;
    content.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [view.mode]);
  const channel = channelFor(view.mode, view.examActive);
  const section =
    view.mode === "controller"
      ? "设置 / 手柄"
      : CHANNELS.find((item) => item.id === channel)?.label;
  const activeLesson = !view.examActive ? lessonFor(view.mode) : null;
  const isHome = view.mode === "home";
  const isCatalog = view.mode === "catalog";
  const isHandbook = isHome || isCatalog;
  const isTraining = Boolean(activeLesson);
  useLayoutEffect(() => {
    return layoutTrainingChrome(host.current, isTraining);
  }, [isTraining]);
  return (
    <div
      className={
        "ui-shell" + (isHandbook ? " ui-shell-home" : isTraining ? " ui-shell-driving" : "")
      }
    >
      <a
        href="#workspace"
        className="ui-skip"
        onClick={(event) => {
          event.preventDefault();
          content.current?.focus();
        }}
      >
        跳到内容
      </a>
      {!isHandbook && !isTraining && (
        <Sidebar active={channel} locked={view.examActive} onNavigate={navigate} />
      )}
      <div className="ui-column">
        {!isHandbook && !isTraining && (
          <header className="ui-topbar">
            <div className="ui-crumb">
              <span>{section}</span>
              {activeLesson && (
                <>
                  <i>/</i>
                  <b>{activeLesson.label}</b>
                </>
              )}
            </div>
            <button
              type="button"
              className={"ui-device" + (device.includes("已连接") ? " is-connected" : "")}
              disabled={view.examActive}
              aria-current={view.mode === "controller" ? "page" : undefined}
              aria-label={"手柄设置 · " + device}
              onClick={() => navigate("controller")}
            >
              <Icon name="pad" size={19} />
              <span>{device}</span>
            </button>
          </header>
        )}
        <main
          id="workspace"
          ref={content}
          tabIndex={-1}
          className={"ui-workspace ui-view-" + view.mode}
        >
          {isHome && <HandbookHome last={last} device={device} onNavigate={navigate} />}
          {isCatalog && <TrainingCatalog last={last} device={device} onNavigate={navigate} />}
          {view.mode === "controller" && (
            <ControllerSettings
              profile={profile}
              onApply={applyProfile}
              onDrive={() => navigate("free")}
            />
          )}
          {isTraining && <DrivingBar device={device} onNavigate={navigate} />}
          {!isTraining && !STATIC.has(view.mode) && (
            <WorkspaceBar mode={view.mode} onNavigate={navigate} />
          )}
          <div className="ui-game-host" ref={host} hidden={STATIC.has(view.mode)} />
        </main>
      </div>
    </div>
  );
}
