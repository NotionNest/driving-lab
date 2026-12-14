import LabModel from "../../domain/lab/model.js";
import Manual from "../../domain/vehicle/manual.js";
const M = LabModel,
  $ = (id) => document.getElementById(id);
const brick = "#a63d22",
  blue = "#176781",
  amber = "#a15a19",
  pale = "#173746",
  sub = "#44616b";
const settings = {
  turn: { preset: "angle", speed: 10, aAngle: 18, bAngle: 34, aWheel: 2.7, bWheel: 2.7 },
  brake: { preset: "road", speed: 45, reaction: 1, aMu: 0.78, bMu: 0.42 },
  clutch: { preset: "bite", gas: 45, pedal: 44 },
};
const definitions = {
  turn: {
    title: "前轮转过去了，后轮会跟着走同一条线吗？",
    copy: "比较两辆车的内侧前轮、内侧后轮。两边车速、时间和画面比例相同。",
    picks: [
      ["angle", "小角度 / 大角度"],
      ["wheel", "短轴距 / 长轴距"],
    ],
    formula:
      "<code>后轴中心半径 = 轴距 ÷ tan(等效前轮角)</code>。内侧后轮更靠近转弯中心。这里使用低速、无侧滑的几何模型，前轮角不等于方向盘转角。",
  },
  brake: {
    title: "什么决定车能不能在同一个位置停住？",
    copy: "两条车道使用同一比例。琥珀色是反应距离，蓝色是踩下刹车后的距离。",
    picks: [
      ["road", "较高 / 较低抓地"],
      ["speed", "速度翻倍"],
    ],
    formula:
      "<code>反应距离 = v × 反应时间</code>；<code>制动距离 = v² ÷ (2µg)</code>。假设平路、匀减速，µ 是模型参数，不是对某条干湿路的测量。",
  },
  clutch: {
    title: "同样在 1 挡，为什么有时起步，有时会熄火？",
    copy: "设定目标离合深度和油门。播放后，踏板从踩到底的位置缓慢松到目标值。",
    picks: [
      ["bite", "半联动带油"],
      ["stall", "松离合不给油"],
      ["open", "离合踩到底"],
    ],
    formula:
      "使用游戏里的手动挡模型。红线表示转速，蓝线表示车速。两条线的刻度不同；关注它们变化的时机。",
  },
};
let name = "turn",
  t = 0,
  playing = false,
  last = 0,
  raf = 0,
  cacheKey = "",
  clutchData = [];
const format = (n, d = 1) => Number(n).toFixed(d);
const coords = (xy) => xy.map((n) => format(n, 2)).join(",");
const outline = (p, stroke, attr = "") =>
  '<polyline points="' +
  p.map(coords).join(" ") +
  '" fill="none" stroke="' +
  stroke +
  '" stroke-linecap="round" stroke-linejoin="round" ' +
  attr +
  "/>";
const tl = (x, y, word, fill = sub, extra = "") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  fill +
  '" font-size="13" font-family="system-ui, sans-serif" ' +
  extra +
  ">" +
  word +
  "</text>";
const tag = (x, y, r, color) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + color + '"/>';
const grid = (w, h, step = 20) =>
  Array.from(
    { length: Math.ceil(w / step) },
    (_, i) => '<path d="M' + i * step + " 0v" + h + '" stroke="#bfd0cc" stroke-width="1"/>',
  ).join("") +
  Array.from(
    { length: Math.ceil(h / step) },
    (_, i) => '<path d="M0 ' + i * step + "h" + w + '" stroke="#bfd0cc" stroke-width="1"/>',
  ).join("");
const svg = (w, h, title, html) =>
  '<svg viewBox="0 0 ' +
  w +
  " " +
  h +
  '" role="img" aria-label="' +
  title +
  '"><rect width="' +
  w +
  '" height="' +
  h +
  '" fill="#e4ece2"/>' +
  grid(w, h) +
  html +
  "</svg>";
const rows = (data) =>
  '<dl class="benchMetrics">' +
  data
    .map(
      ([key, value, id]) =>
        "<div><dt>" +
        key +
        "</dt><dd" +
        (id ? ' id="' + id + '"' : "") +
        ">" +
        value +
        "</dd></div>",
    )
    .join("") +
  "</dl>";
const card = (token, label, subLabel, body, metrics) =>
  '<article class="benchSample" data-sample="' +
  token +
  '"><h3><span><b>' +
  token +
  "</b>" +
  label +
  '</span><span class="benchSampleSetting">' +
  subLabel +
  "</span></h3>" +
  body +
  rows(metrics) +
  "</article>";
const info = (id, caption, color) =>
  '<span><i style="--key:' + color + '"></i>' + caption + "</span>";
const slider = (k, label, min, max, step, unit) =>
  '<label for="lab-' +
  k +
  '"><span class="labeltext">' +
  label +
  '<output id="lab-' +
  k +
  '-value">' +
  settings[name][k] +
  unit +
  '</output></span><input id="lab-' +
  k +
  '" data-setting="' +
  k +
  '" data-unit="' +
  unit +
  '" type="range" min="' +
  min +
  '" max="' +
  max +
  '" step="' +
  step +
  '" value="' +
  settings[name][k] +
  '"></label>';
function configs() {
  const p = settings.brake;
  return [
    M.stop(p.speed, p.aMu, p.reaction),
    M.stop(
      p.preset === "speed" ? 2 * p.speed : p.speed,
      p.preset === "speed" ? p.aMu : p.bMu,
      p.reaction,
    ),
  ];
}
function end() {
  return name === "turn"
    ? 4.8
    : name === "brake"
      ? Math.max(...configs().map((v) => v.end)) + 0.15
      : 3;
}
function paintRange(input) {
  const ratio = (Number(input.value) - Number(input.min)) / (Number(input.max) - Number(input.min));
  input.style.setProperty("--range-progress", Math.max(0, Math.min(100, 100 * ratio)) + "%");
}
function controls() {
  const p = settings[name],
    f = definitions[name];
  $("labQuestion").textContent = f.title;
  $("labStamp").textContent = ["01 / 03", "02 / 03", "03 / 03"][
    Object.keys(definitions).indexOf(name)
  ];
  $("labDescription").textContent = f.copy;
  $("labFormula").innerHTML = "<p>" + f.formula + "</p>";
  $("labPicks").innerHTML = f.picks
    .map(
      ([v, label]) =>
        '<button type="button" data-preset="' +
        v +
        '" aria-pressed="' +
        (p.preset === v && !p.custom) +
        '">' +
        label +
        "</button>",
    )
    .join("");
  $("labCustom").hidden = !p.custom;
  const field = (title, s) => "<fieldset><legend>" + title + "</legend>" + s + "</fieldset>";
  let html;
  if (name === "turn")
    html =
      field("两车相同", slider("speed", "车速", 6, 14, 1, " km/h")) +
      field(
        "A 车",
        slider("aAngle", "前轮角", 12, 40, 1, "°") + slider("aWheel", "轴距", 2.2, 3.6, 0.1, " m"),
      ) +
      field(
        "B 车",
        slider("bAngle", "前轮角", 12, 40, 1, "°") + slider("bWheel", "轴距", 2.2, 3.6, 0.1, " m"),
      );
  else if (name === "brake")
    html =
      field(
        "初始条件",
        slider(
          "speed",
          p.preset === "speed" ? "A 初速（B 为两倍）" : "两车同速",
          20,
          p.preset === "speed" ? 55 : 100,
          1,
          " km/h",
        ) + slider("reaction", "反应时间", 0.4, 2, 0.1, " s"),
      ) +
      field(
        "抓地系数 µ",
        slider("aMu", p.preset === "speed" ? "A、B 相同" : "A", 0.25, 0.95, 0.01, "") +
          (p.preset === "speed" ? "" : slider("bMu", "B", 0.25, 0.95, 0.01, "")),
      );
  else
    html = field(
      "挂 1 挡",
      slider("pedal", "目标离合深度", 0, 100, 1, "%") + slider("gas", "油门", 0, 75, 1, "%"),
    );
  $("labSettings").innerHTML = html;
  $("labSettings").dataset.experiment = name;
  for (const el of $("labSettings").querySelectorAll("[data-setting]")) {
    paintRange(el);
    el.oninput = () => {
      paintRange(el);
      const value = Number(el.value);
      if (p[el.dataset.setting] !== value) {
        p.custom = true;
        $("labCustom").hidden = false;
        $("labPicks").querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
      }
      p[el.dataset.setting] = value;
      pause();
      $("lab-" + el.dataset.setting + "-value").textContent = el.value + el.dataset.unit;
      t = Math.min(t, end());
      render();
    };
  }
  for (const el of $("labPicks").querySelectorAll("[data-preset]"))
    el.onclick = () => preset(el.dataset.preset);
}
function preset(v) {
  const p = settings[name];
  p.preset = v;
  p.custom = false;
  if (name === "turn")
    Object.assign(
      p,
      v === "angle"
        ? { speed: 10, aAngle: 18, bAngle: 34, aWheel: 2.7, bWheel: 2.7 }
        : { speed: 10, aAngle: 27, bAngle: 27, aWheel: 2.3, bWheel: 3.3 },
    );
  if (name === "brake")
    Object.assign(
      p,
      v === "road"
        ? { speed: 45, reaction: 1, aMu: 0.78, bMu: 0.42 }
        : { speed: 30, reaction: 1, aMu: 0.78, bMu: 0.78 },
    );
  if (name === "clutch")
    Object.assign(
      p,
      v === "bite"
        ? { gas: 45, pedal: 44 }
        : v === "stall"
          ? { gas: 0, pedal: 0 }
          : { gas: 40, pedal: 100 },
    );
  const keep = document.activeElement?.dataset?.preset === v;
  pause();
  t = 0;
  controls();
  render();
  if (keep) $("labPicks").querySelector("[aria-pressed=true]")?.focus();
}
const sample = (n, time, fn) => Array.from({ length: n + 1 }, (_, i) => fn((i / n) * time));
function turn() {
  const p = settings.turn,
    cfg = [M.circle(p.aAngle, p.aWheel), M.circle(p.bAngle, p.bWheel)];
  const d = (p.speed / 3.6) * t,
    D = (p.speed / 3.6) * end(),
    w = 435,
    h = 290;
  const ext = cfg.flatMap((c) =>
    sample(40, D, (d0) => {
      const v = M.pose(c, d0);
      return [v.at(-1.0, -1), v.at(-1.0, 1), v.at(c.L + 0.9, -1), v.at(c.L + 0.9, 1)];
    }).flat(),
  );
  const minX = Math.min(-1.8, ...ext.map((p) => p[0])) - 0.5,
    maxX = Math.max(...ext.map((p) => p[0])) + 0.6;
  const minY = Math.min(-1.8, ...ext.map((p) => p[1])) - 0.5,
    maxY = Math.max(...ext.map((p) => p[1])) + 0.5;
  const z = Math.min((w - 46) / (maxX - minX), (h - 50) / (maxY - minY));
  const ox = (w - (maxX - minX) * z) / 2 - minX * z,
    oy = (h - (maxY - minY) * z) / 2 - minY * z;
  const sc = ([x, y]) => [ox + x * z, oy + y * z];
  const draw = (c, i) => {
    const a = M.pose(c, d);
    const trail = (dur, key) => sample(56, dur, (l) => sc(M.pose(c, l)[key]));
    const [x, y] = sc(a.rear),
      track = M.W * z;
    const full =
      outline(
        trail(D, "insideFront"),
        brick,
        'opacity=".30" stroke-width="2" stroke-dasharray="4 5"',
      ) +
      outline(
        trail(D, "insideRear"),
        blue,
        'opacity=".30" stroke-width="2" stroke-dasharray="4 5"',
      );
    const past =
      outline(trail(d, "insideFront"), brick, 'stroke-width="3"') +
      outline(trail(d, "insideRear"), blue, 'stroke-width="3"');
    const vehicle =
      '<g transform="translate(' +
      x +
      " " +
      y +
      ") rotate(" +
      (a.a * 180) / Math.PI +
      ')"><rect x="' +
      -0.88 * z +
      '" y="' +
      -track * 0.66 +
      '" width="' +
      (c.L + 1.72) * z +
      '" height="' +
      track * 1.32 +
      '" rx="7" fill="#244b61" stroke="#fff4d5" stroke-width="1.8"/><path d="M0 ' +
      -track * 0.52 +
      "v" +
      track * 1.04 +
      "m" +
      c.L * z +
      " " +
      -track * 1.04 +
      "v" +
      track * 1.04 +
      '" stroke="#87a8ac" stroke-width="2"/><path d="M' +
      (c.L * z + 7) +
      ' -4l6 4-6 4" fill="none" stroke="#fff0cf" stroke-width="2"/></g>';
    const [fx, fy] = sc(a.insideFront),
      [rx, ry] = sc(a.insideRear);
    const scale =
      outline(
        [
          [16, h - 19],
          [16 + 2 * z, h - 19],
        ],
        "#214455",
        'stroke-width="2"',
      ) + tl(16, h - 25, "2 m");
    const label = i ? "B" : "A",
      desc = (i ? p.bAngle : p.aAngle) + "° · " + format(c.L, 1) + " m";
    return card(
      label,
      "转向对照",
      desc,
      svg(
        w,
        h,
        label + " 车的内侧前后轮轨迹",
        full + past + vehicle + tag(fx, fy, 4, brick) + tag(rx, ry, 4, blue) + scale,
      ),
      [
        ["后轴中心转弯半径", format(c.R, 2) + " m", "lab-r" + label],
        ["内侧前后轮轨迹半径差", format(c.gap, 2) + " m", "lab-gap" + label],
      ],
    );
  };
  $("labResult").textContent =
    "看蓝线：内侧后轮比内侧前轮更靠里。" +
    (p.aAngle === p.bAngle
      ? "前轮角相同，轴距越长，转弯半径越大。"
      : p.aWheel === p.bWheel
        ? "轴距相同，前轮角越大，转弯半径越小。"
        : "前轮角、轴距都不同。只改一个条件，才能看清它的影响。");
  $("labLegend").innerHTML =
    info("front", "内侧前轮", brick) +
    info("rear", "内侧后轮", blue) +
    info("future", "虚线是随后会走过的轨迹", sub);
  $("labGraphics").innerHTML = cfg.map(draw).join("");
}
function brake() {
  const pair = configs(),
    w = 435,
    h = 230,
    x0 = 34,
    space = 365,
    max = Math.max(...pair.map((p) => p.total)) * 1.1,
    z = space / max;
  const result = pair[1].b / pair[0].b;
  $("labResult").textContent =
    settings.brake.preset === "speed"
      ? "抓地相同、速度翻倍：反应距离是 2 倍，制动距离是 " + format(result, 1) + " 倍。"
      : "这组参数下，两车反应距离相同；B 的制动距离是 A 的 " +
        format(result, 2) +
        " 倍。可以交换抓地系数看看。";
  $("labLegend").innerHTML =
    info("r", "发现情况 → 踩刹车", amber) + info("b", "踩下刹车 → 停稳", blue);
  $("labGraphics").innerHTML = pair
    .map((p, i) => {
      const label = i ? "B" : "A",
        now = M.stopAt(p, t),
        x = x0 + now.x * z,
        mid = x0 + p.r * z,
        last = x0 + p.total * z,
        Y = 133;
      const body =
        '<rect x="11" y="75" width="413" height="95" rx="10" fill="#d1ded3"/>' +
        outline(
          [
            [x0, Y],
            [mid, Y],
          ],
          amber,
          'stroke-width="5"',
        ) +
        outline(
          [
            [mid, Y],
            [last, Y],
          ],
          blue,
          'stroke-width="5"',
        ) +
        outline(
          [
            [mid, 93],
            [mid, 155],
          ],
          amber,
          'stroke-width="1.5" stroke-dasharray="3 4"',
        ) +
        outline(
          [
            [last, 91],
            [last, 154],
          ],
          blue,
          'stroke-width="1.5" stroke-dasharray="3 4"',
        ) +
        '<rect x="' +
        (x - 12) +
        '" y="109" rx="5" width="24" height="14" fill="#fcf0d0" stroke="#142d3d" stroke-width="2"/>' +
        tl(
          16,
          32,
          now.phase + " · " + format(now.speed, now.speed < 0.05 ? 0 : 1) + " km/h",
          pale,
        ) +
        tl(x0, 199, "0 m") +
        tl(last, 199, format(p.total, 1) + " m", pale, 'text-anchor="middle"') +
        tl(mid, 68, "踩刹车", amber, 'text-anchor="middle"') +
        tl(last, 177, "停稳", blue, 'text-anchor="middle"');
      return card(
        label,
        "刹车对照",
        p.speed + " km/h · µ " + format(p.mu, 2),
        svg(w, h, label + " 车反应和制动距离", body),
        [
          ["反应距离", format(p.r, 1) + " m", "lab-reaction" + label],
          ["制动距离", format(p.b, 2) + " m", "lab-brake" + label],
        ],
      );
    })
    .join("");
}
function clutch() {
  const p = settings.clutch,
    k = p.gas + "-" + p.pedal;
  if (k !== cacheKey) {
    clutchData = M.clutch(Manual, p.gas / 100, p.pedal / 100);
    cacheKey = k;
  }
  const i = Math.min(clutchData.length - 1, Math.round(t * 60)),
    d = clutchData[i];
  const bite = M.clamp((0.76 - d.d) / 0.58, 0, 1);
  const current = d.on
    ? d.d >= 0.84
      ? "离合分离"
      : d.d > 0.18
        ? "半联动"
        : "已接合"
    : "发动机熄火";
  const rpmPlot = (v) => [40 + v.t * 236, 211 - (v.rpm / 7000) * 141];
  const speedPlot = (v) => [40 + v.t * 236, 211 - (v.speed / 28) * 141];
  const graph =
    outline(
      clutchData.map(rpmPlot),
      brick,
      'opacity=".25" stroke-width="2" stroke-dasharray="4 4"',
    ) +
    outline(
      clutchData.map(speedPlot),
      blue,
      'opacity=".25" stroke-width="2" stroke-dasharray="4 4"',
    ) +
    outline(clutchData.slice(0, i + 1).map(rpmPlot), brick, 'stroke-width="3"') +
    outline(clutchData.slice(0, i + 1).map(speedPlot), blue, 'stroke-width="3"') +
    outline(
      [
        [40 + t * 236, 67],
        [40 + t * 236, 211],
      ],
      "#456b79",
      'stroke-width="1" stroke-dasharray="4 4"',
    ) +
    tag(...rpmPlot(d), 4, brick) +
    tag(...speedPlot(d), 4, blue) +
    outline(
      [
        [40, 69],
        [40, 211],
        [748, 211],
      ],
      "#587986",
      'stroke-width="1"',
    ) +
    tl(40, 55, "转速 / 车速随时间", pale) +
    tl(40, 235, "0 s") +
    tl(748, 235, "3 s", pale, 'text-anchor="end"');
  const coupling =
    '<rect x="39" y="271" width="180" height="34" rx="7" fill="#cfddd3"/><rect x="308" y="271" width="177" height="34" rx="7" fill="' +
    (bite > 0.05 ? "#b9cec4" : "#cfddd3") +
    '"/><rect x="578" y="271" width="180" height="34" rx="7" fill="#cfddd3"/>' +
    outline(
      [
        [219, 288],
        [308, 288],
      ],
      d.on ? brick : sub,
      'stroke-width="3"',
    ) +
    outline(
      [
        [485, 288],
        [578, 288],
      ],
      d.on && bite > 0.1 ? blue : sub,
      'stroke-width="' + (2 + 6 * bite) + '" ' + (bite < 0.15 ? 'stroke-dasharray="4 4"' : ""),
    ) +
    tl(129, 293, "发动机", pale, 'text-anchor="middle"') +
    tl(396, 293, current, pale, 'text-anchor="middle"') +
    tl(668, 293, "驱动轮", pale, 'text-anchor="middle"');
  $("labResult").textContent = d.stalls
    ? "发动机熄火：低速接合时，发动机没有足够动力带动车轮。试试切回「半联动带油」。"
    : d.d >= 0.84
      ? "离合踩到底，发动机可以升转速，但车轮没有接到驱动力。"
      : "慢抬离合时，发动机与驱动轮逐渐接合。看转速和车速不是同时、同幅度变化。";
  $("labLegend").innerHTML = info("rpm", "发动机转速", brick) + info("speed", "车辆速度", blue);
  $("labGraphics").innerHTML = card(
    "1",
    "起步过程",
    current,
    svg(790, 326, "离合起步期间的转速、车速与动力链", graph + coupling),
    [
      ["发动机转速", Math.round(d.rpm) + " rpm", "lab-rpm"],
      [
        "当前离合深度 / 车速",
        Math.round(d.d * 100) + "% / " + format(d.speed, 1) + " km/h",
        "lab-clutchState",
      ],
    ],
  );
}
function render() {
  const e = end();
  $("labGraphics").classList.toggle("one", name === "clutch");
  $("labSeek").max = e.toFixed(2);
  $("labSeek").value = Math.min(t, e).toFixed(2);
  paintRange($("labSeek"));
  $("labTimeText").textContent = format(t, 1) + " 秒";
  $("labSeek").setAttribute("aria-valuetext", format(t, 1) + " 秒");
  $("labDuration").textContent = format(e, 1) + " 秒";
  $("labPlay").textContent = playing ? "暂停" : t >= e ? "重播" : "播放";
  if (name === "turn") turn();
  else if (name === "brake") brake();
  else clutch();
}
function pause() {
  playing = false;
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
}
function animate(now) {
  if (!playing) return;
  if (now - last < 1000 / 31) {
    raf = requestAnimationFrame(animate);
    return;
  }
  t = Math.min(end(), t + (now - last) / 1000);
  last = now;
  if (t >= end()) {
    pause();
    render();
    return;
  }
  render();
  raf = requestAnimationFrame(animate);
}
function play() {
  if (playing) {
    pause();
    render();
    return;
  }
  if (t >= end()) t = 0;
  last = performance.now();
  playing = true;
  render();
  raf = requestAnimationFrame(animate);
}
function switchLab(v) {
  if (v === name) return;
  pause();
  closeParameters(false);
  name = v;
  t = 0;
  setSample("A");
  $("labComparison").hidden = v === "clutch";
  document
    .querySelectorAll("[data-lab]")
    .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lab === name)));
  controls();
  render();
}
function setSample(sample) {
  $("labGraphics").dataset.sample = sample;
  for (const button of $("labComparison").querySelectorAll("[data-lab-sample]"))
    button.setAttribute("aria-pressed", String(button.dataset.labSample === sample));
}
function closeParameters(returnFocus = true) {
  const sheet = $("labParameters");
  if (!sheet.open) return;
  sheet.open = false;
  if (returnFocus) sheet.querySelector("summary").focus();
}
function init() {
  const sheet = $("labParameters");
  sheet.addEventListener("toggle", () => {
    if (!sheet.open || $("lab").hidden) return;
    pause();
    render();
    sheet.querySelector("[data-setting]")?.focus({ preventScroll: true });
  });
  $("labCloseParameters").onclick = () => closeParameters();
  $("lab").addEventListener("pointerdown", (event) => {
    if (sheet.open && !sheet.contains(event.target)) closeParameters(false);
  });
  for (const button of $("labComparison").querySelectorAll("[data-lab-sample]"))
    button.onclick = () => setSample(button.dataset.labSample);
  document
    .querySelectorAll("[data-lab]")
    .forEach((b) => (b.onclick = () => switchLab(b.dataset.lab)));
  $("labPlay").onclick = play;
  $("labReset").onclick = () => {
    pause();
    t = 0;
    render();
  };
  $("labSeek").oninput = () => {
    pause();
    t = M.clamp(Number($("labSeek").value), 0, end());
    render();
  };
  controls();
  render();
}
function visible(on) {
  $("lab").hidden = !on;
  if (!on) {
    pause();
    closeParameters(false);
  } else render();
}
export default Object.freeze({ init, visible });
