export const CHANNELS = [
  { id: "home", label: "首页", icon: "home" },
  { id: "catalog", label: "训练中心", icon: "track" },
  { id: "exam", label: "模拟考试", icon: "flag" },
  { id: "lab", label: "车辆实验室", icon: "lab" },
];

export const LESSONS = [
  {
    id: "free",
    label: "自由驾驶",
    icon: "wheel",
    group: "基础控制",
    description: "熟悉转向、油门、刹车和换挡。",
  },
  {
    id: "manual",
    label: "手动挡起步",
    icon: "gear",
    group: "基础控制",
    description: "从空挡起步，升到 2 挡，再平稳停下。",
  },
  {
    id: "practice",
    label: "倒车入库",
    icon: "park",
    group: "场地项目",
    description: "练习找正车身，把车尾倒进车位。",
  },
  {
    id: "side",
    label: "侧方停车",
    icon: "mirror",
    group: "场地项目",
    description: "用三面后视镜判断前后距离。",
  },
  {
    id: "hill",
    label: "坡道起步",
    icon: "hill",
    group: "场地项目",
    description: "练习半联动、手刹和控制溜车。",
  },
  {
    id: "curve",
    label: "曲线行驶",
    icon: "curve",
    group: "场地项目",
    description: "低速穿过 S 弯，保持车身不压线。",
  },
  {
    id: "corner",
    label: "直角转弯",
    icon: "corner",
    group: "场地项目",
    description: "选准打方向的时机，转弯后回正。",
  },
];

export const lessonFor = (mode) => LESSONS.find((lesson) => lesson.id === mode);

export function routeFromHash(hash) {
  const key = hash.replace(/^#\/?/, "");
  return CHANNELS.some((entry) => entry.id === key) ||
    lessonFor(key) ||
    ["garage", "controller"].includes(key)
    ? key
    : "home";
}

export function channelFor(mode, examActive = false) {
  if (examActive) return "exam";
  if (lessonFor(mode)) return "catalog";
  if (mode === "garage") return "lab";
  return mode;
}
