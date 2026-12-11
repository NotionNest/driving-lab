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
import { CHANNELS, LESSONS, channelFor, lessonFor, routeFromHash } from "./routes.js";
import { Icon } from "./Icon.jsx";
import { TrackArtwork } from "./TrackArtwork.jsx";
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

function EntryCard({ label, description, icon, onClick }) {
  return (
    <button type="button" className="ui-entry" onClick={onClick}>
      <span className="ui-entry-icon">
        <Icon name={icon} size={23} />
      </span>
      <span className="ui-entry-copy">
        <b>{label}</b>
        <small>{description}</small>
      </span>
      <Icon name="arrow" size={18} className="ui-entry-arrow" />
    </button>
  );
}

function Home({ last, onNavigate }) {
  const resume = lessonFor(last);
  return (
    <div className="ui-home">
      <section className="ui-hero" aria-labelledby="home-title">
        <TrackArtwork />
        <div className="ui-hero-copy">
          <div className="ui-eyebrow">
            <span /> 驾驶训练
          </div>
          <h1 id="home-title">训练基地</h1>
          <p>单项练习、五项模拟考试，也能动手看懂车是怎么转、怎么停的。</p>
          <div className="ui-hero-actions">
            <button
              type="button"
              className="primary ui-cta"
              onClick={() => onNavigate(resume?.id ?? "practice")}
            >
              {resume ? "继续" + resume.label : "开始倒车入库"}
              <Icon name="arrow" size={19} />
            </button>
            <button type="button" className="ui-outline" onClick={() => onNavigate("catalog")}>
              查看训练项目
            </button>
          </div>
        </div>
      </section>
      <section className="ui-section" aria-labelledby="entry-title">
        <div className="ui-section-head">
          <h2 id="entry-title">今天练什么？</h2>
        </div>
        <div className="ui-entry-grid">
          <EntryCard
            label="训练中心"
            icon="track"
            description="先练基础操作，或从任一场地项目开始。"
            onClick={() => onNavigate("catalog")}
          />
          <EntryCard
            label="模拟考试"
            icon="flag"
            description="五个项目连续练，最后一起看结果。"
            onClick={() => onNavigate("exam")}
          />
          <EntryCard
            label="车辆实验室"
            icon="lab"
            description="改变转向、速度或离合条件，看结果怎么变。"
            onClick={() => onNavigate("lab")}
          />
        </div>
      </section>
    </div>
  );
}

function TrainingCatalog({ last, onNavigate }) {
  return (
    <section className="ui-catalog" aria-labelledby="catalog-title">
      <header className="ui-catalog-head">
        <div>
          <div className="ui-eyebrow">
            <span /> 单项练习
          </div>
          <h1 id="catalog-title">训练中心</h1>
        </div>
        {lessonFor(last) && (
          <button className="ui-outline" type="button" onClick={() => onNavigate(last)}>
            继续{lessonFor(last).label}
            <Icon name="arrow" size={17} />
          </button>
        )}
      </header>
      {["基础控制", "场地项目"].map((group) => (
        <section key={group} className="ui-section" aria-label={group}>
          <div className="ui-section-head">
            <h2>{group}</h2>
          </div>
          <div className="ui-entry-grid">
            {LESSONS.filter((item) => item.group === group).map((item) => (
              <EntryCard key={item.id} {...item} onClick={() => onNavigate(item.id)} />
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}

function WorkspaceBar({ mode, examActive, onNavigate }) {
  if (examActive) return null;
  const lesson = lessonFor(mode);
  if (!lesson && mode !== "lab" && mode !== "garage") return null;
  return (
    <div className="ui-workspace-bar">
      {lesson ? (
        <button type="button" className="ui-text-action" onClick={() => onNavigate("catalog")}>
          <Icon name="back" size={18} />
          返回训练中心
        </button>
      ) : (
        <nav aria-label="车辆学习" className="ui-workspace-tabs">
          <button
            type="button"
            aria-current={mode === "lab" ? "page" : undefined}
            onClick={() => onNavigate("lab")}
          >
            <Icon name="lab" size={17} />
            互动实验
          </button>
          <button
            type="button"
            aria-current={mode === "garage" ? "page" : undefined}
            onClick={() => onNavigate("garage")}
          >
            <Icon name="diagram" size={17} />
            车辆图解
          </button>
        </nav>
      )}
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
  return (
    <div className="ui-shell">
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
      <Sidebar active={channel} locked={view.examActive} onNavigate={navigate} />
      <div className="ui-column">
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
        <main
          id="workspace"
          ref={content}
          tabIndex={-1}
          className={"ui-workspace ui-view-" + view.mode}
        >
          {view.mode === "home" && <Home last={last} onNavigate={navigate} />}
          {view.mode === "catalog" && <TrainingCatalog last={last} onNavigate={navigate} />}
          {view.mode === "controller" && (
            <ControllerSettings
              profile={profile}
              onApply={applyProfile}
              onDrive={() => navigate("free")}
            />
          )}
          {!STATIC.has(view.mode) && (
            <WorkspaceBar mode={view.mode} examActive={view.examActive} onNavigate={navigate} />
          )}
          <div className="ui-game-host" ref={host} hidden={STATIC.has(view.mode)} />
        </main>
      </div>
    </div>
  );
}
