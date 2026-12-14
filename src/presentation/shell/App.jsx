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
import { lessonFor, routeFromHash } from "./routes.js";
import { installStationNavigation } from "./station-navigation.js";
import { layoutTrainingChrome } from "../gameplay/training-chrome.js";
import { TrainingCatalog } from "../catalog/TrainingCatalog.jsx";
import { FirstDrive, GUIDE_STEPS } from "../home/FirstDrive.jsx";
import { HandbookHome } from "../home/HandbookHome.jsx";
import "./handbook-shell.css";
import "./workshop-game.css";
import "./game-screens.css";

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

const STATIONS = [
  ["lab", "01", "互动实验"],
  ["garage", "02", "车辆图解"],
  ["controller", "03", "手柄校准"],
];

function StationMenu({ mode, onNavigate }) {
  return (
    <nav className="game-station-menu" aria-label="功能站导航">
      <button type="button" className="station-home" onClick={() => onNavigate("home")}>
        <span aria-hidden="true">←</span> 返回首页
      </button>
      <div className="station-switch" role="group" aria-label="选择工位">
        {STATIONS.map(([id, number, label]) => (
          <button
            key={id}
            type="button"
            aria-current={id === mode ? "page" : undefined}
            onClick={() => onNavigate(id)}
          >
            <span aria-hidden="true">{number}</span>
            {label}
          </button>
        ))}
      </div>
    </nav>
  );
}

export default function App() {
  const [view, setView] = useState(() => ({
    mode: routeFromHash(window.location.hash),
    examActive: false,
  }));
  const [guide, setGuide] = useState(null);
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
  const navigate = useCallback((mode, { fromHistory = false, aligned, guided = false } = {}) => {
    if (!controller.current) return;
    if (!guided) setGuide(null);
    focusOnChange.current = true;
    shellNavigation.current = true;
    const changed = controller.current.navigate(
      mode,
      guided ? { aligned, guide: true } : undefined,
    );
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
  const enterGuide = (index) => {
    const step = GUIDE_STEPS[index];
    setGuide({ index, ready: false });
    navigate(step.mode, { guided: true, aligned: step.aligned });
  };
  useLayoutEffect(() => {
    // React owns the shell. A single stable child hosts the existing game views.
    host.current.innerHTML = [exam, training, garage, lab].join("\n");
    const instance = mountGame({
      initialMode: routeFromHash(window.location.hash),
      onControllerChange: setDevice,
      onLessonSignal: ({ type, mode }) => {
        setGuide((current) => {
          if (!current || current.ready) return current;
          const step = GUIDE_STEPS[current.index];
          return step.mode === mode && step.done === type ? { ...current, ready: true } : current;
        });
      },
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
  const activeLesson = !view.examActive ? lessonFor(view.mode) : null;
  const isHome = view.mode === "home";
  const isCatalog = view.mode === "catalog";
  const isHandbook = isHome || isCatalog;
  const isTraining = Boolean(activeLesson);
  const isExam = view.mode === "exam" || view.examActive;
  const isImmersive = isTraining || view.examActive;
  const isWorkshop = ["lab", "garage", "controller"].includes(view.mode);
  const shell = isHandbook
    ? "ui-shell-home"
    : isImmersive
      ? "ui-shell-driving ui-shell-game-hud" +
        (view.examActive ? " ui-shell-exam ui-shell-exam-active" : "")
      : isExam
        ? "ui-shell-exam ui-exam-game-screen"
        : "ui-shell-workshop ui-game-station";
  useLayoutEffect(() => {
    return layoutTrainingChrome(host.current, isImmersive, view.examActive);
  }, [isImmersive, view.examActive]);
  useEffect(() => {
    if (isWorkshop && content.current)
      return installStationNavigation(content.current, () => navigate("home"));
  }, [isWorkshop, view.mode, navigate]);
  return (
    <div className={"ui-shell " + shell}>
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
      <div className="ui-column">
        <main
          id="workspace"
          ref={content}
          tabIndex={-1}
          className={"ui-workspace ui-view-" + view.mode}
        >
          {isHome && (
            <HandbookHome
              last={last}
              device={device}
              onNavigate={navigate}
              onGuide={() => enterGuide(0)}
            />
          )}
          {guide && isTraining && GUIDE_STEPS[guide.index].mode === view.mode && (
            <FirstDrive
              index={guide.index}
              ready={guide.ready}
              host={host.current}
              onExit={() => navigate("home")}
              onNext={() =>
                guide.index + 1 < GUIDE_STEPS.length
                  ? enterGuide(guide.index + 1)
                  : navigate("home")
              }
            />
          )}
          {isCatalog && <TrainingCatalog last={last} device={device} onNavigate={navigate} />}
          {isWorkshop && <StationMenu mode={view.mode} onNavigate={navigate} />}
          {view.mode === "controller" && (
            <ControllerSettings
              profile={profile}
              onApply={applyProfile}
              onDrive={() => navigate("free")}
            />
          )}
          <div className="ui-game-host" ref={host} hidden={STATIC.has(view.mode)} />
        </main>
      </div>
    </div>
  );
}
