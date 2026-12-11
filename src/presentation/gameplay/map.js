import DriveCore from "../../domain/vehicle/simulation.js";
import Hill from "../../domain/training/hill.js";
import Side from "../../domain/training/side.js";
import Roads from "../../domain/training/roads.js";

export function createMapRenderer(canvas) {
  const c = canvas.getContext("2d");
  const E = DriveCore;
  const mapBackground = document.createElement("canvas");
  mapBackground.width = 880;
  mapBackground.height = 560;
  const b = mapBackground.getContext("2d");
  const line = (g, x1, y1, x2, y2, color, w = 2, dash = []) => {
    g.beginPath();
    g.setLineDash(dash);
    g.moveTo(x1, y1);
    g.lineTo(x2, y2);
    g.strokeStyle = color;
    g.lineWidth = w;
    g.stroke();
    g.setLineDash([]);
  };
  const text = (
    g,
    t,
    x,
    y,
    fill = "#a5bfba",
    font = "700 14px ui-monospace,monospace",
    align = "left",
  ) => {
    g.font = font;
    g.fillStyle = fill;
    g.textAlign = align;
    g.fillText(t, x, y);
  };
  function base() {
    b.fillStyle = "#182527";
    b.fillRect(0, 0, 880, 560);
    b.fillStyle = "#293638";
    b.fillRect(30, 45, 820, 483);
    for (let x = 34; x < 850; x += 14)
      for (let y = 49; y < 528; y += 14) {
        b.fillStyle = (x + y) % 3 === 0 ? "#394749" : "#334043";
        b.fillRect(x, y, 1, 1);
      }
    b.strokeStyle = "#74908a";
    b.lineWidth = 3;
    b.strokeRect(30, 45, 820, 483);
    line(b, 56, 169, 824, 169, "#5b726e", 2, [17, 14]);
    line(b, 56, 315, 824, 315, "#5b726e", 2, [17, 14]);
    line(b, 58, 95, 82, 95, "#9bb4ab");
    line(b, 70, 83, 70, 107, "#9bb4ab");
    text(b, "N", 70, 76, "#c7dcce", "bold 13px ui-monospace,monospace", "center");
    text(b, "DRIVING LAB  /  TRAINING GROUND", 105, 99);
    text(b, "01", 815, 100, "#8eb0a3", "800 25px ui-monospace,monospace", "right");
    for (let j = 0; j < 9; j++) {
      line(b, 215 + j * 10, 121, 215 + j * 10, 148, "#607472", 4);
      line(b, 682 + j * 10, 121, 682 + j * 10, 148, "#607472", 4);
    }
    for (const x of [150, 744]) {
      line(b, x - 26, 246, x + 24, 246, "#647a72", 3);
      line(b, x + 24, 246, x + 9, 238, "#647a72", 3);
      line(b, x + 24, 246, x + 9, 254, "#647a72", 3);
    }
    text(b, "MANEUVER ZONE", 63, 360, "#78948c", "700 12px ui-monospace,monospace");
  }
  base();
  return function draw({ state, mode, sideChallenge, complete, grade, examRunning, replay }) {
    c.drawImage(mapBackground, 0, 0);
    if (state.road) {
      const [a, b] = Roads.edges(mode);
      c.beginPath();
      a.concat([...b].reverse()).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.closePath();
      c.fillStyle = "#415549";
      c.fill();
      for (const edge of [a, b])
        for (let i = 1; i < edge.length; i++) line(c, ...edge[i - 1], ...edge[i], "#dae5c4", 3);
      line(c, ...Roads.goal(mode)[0], ...Roads.goal(mode)[1], "#d2ff8d", 5);
      if (!examRunning && mode === "corner") {
        line(c, 371, 179, 371, 260, "#ffcb8c", 2, [6, 5]);
        text(c, "准备转向", 371, 155, "#f4c994", "bold 14px system-ui", "center");
      }
      if (!replay && (!examRunning || complete)) {
        c.beginPath();
        state.road.path.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.strokeStyle = "#70e8df";
        c.setLineDash([6, 6]);
        c.lineWidth = 2;
        c.stroke();
        c.setLineDash([]);
      }
    } else if (mode === "side") {
      const { x, y, w, h } = Side.bay;
      const clean = Side.score(state, E.shape(state)).inside;
      c.fillStyle = clean ? "#4a6744" : "#364a43";
      c.fillRect(x, y, w, h);
      line(c, x, y, x + w, y, "#adce86", 2, [8, 7]);
      line(c, x, y, x, y + h, "#839f82", 3);
      line(c, x + w, y, x + w, y + h, "#839f82", 3);
      line(c, x, y + h, x + w, y + h, "#839f82", 3);
      line(c, 38, Side.curb, 842, Side.curb, "#e1bb86", 4);
      for (const o of Side.cars) {
        c.fillStyle = o.color;
        c.beginPath();
        c.roundRect(o.x, o.y, o.w, o.h, 9);
        c.fill();
        c.fillStyle = "#263b42";
        c.beginPath();
        c.roundRect(o.x + 24, o.y + 6, o.w - 45, o.h - 12, 5);
        c.fill();
        text(c, o.label, o.x + o.w / 2, o.y + o.h + 18, "#b7c9c4", "bold 12px system-ui", "center");
      }
      text(c, "侧方车位", x + w / 2, y + h - 13, "#e1f6c6", "bold 15px system-ui", "center");
      if (!replay && (!sideChallenge || complete)) {
        const tr = state.side.trail;
        c.beginPath();
        tr.forEach(([a, b], i) => (i ? c.lineTo(a, b) : c.moveTo(a, b)));
        c.strokeStyle = "#6ee4df";
        c.setLineDash([6, 6]);
        c.lineWidth = 2;
        c.stroke();
        c.setLineDash([]);
      }
    } else if (mode === "hill") {
      const q = Hill.road,
        gradient = c.createLinearGradient(q.left, 0, q.right, 0);
      gradient.addColorStop(0, "#2d4040");
      gradient.addColorStop(1, "#4b654e");
      c.fillStyle = gradient;
      c.fillRect(q.left, q.top, q.right - q.left, q.bottom - q.top);
      line(c, q.left, q.top, q.right, q.top, "#97b59a", 3);
      line(c, q.left, q.bottom, q.right, q.bottom, "#97b59a", 3);
      for (let x = q.left + 22; x < q.right - 15; x += 48) {
        line(c, x, q.mid - 14, x + 13, q.mid, "#8caa91", 2);
        line(c, x + 13, q.mid, x, q.mid + 14, "#8caa91", 2);
      }
      line(c, q.start - 37, q.top, q.start - 37, q.bottom, "#ffce86", 3, [6, 6]);
      line(c, q.goal, q.top, q.goal, q.bottom, "#d5ff8d", 5);
      text(c, "起步区", q.start - 37, q.top - 13, "#ffce86", "bold 16px system-ui", "center");
      text(c, "通过线", q.goal, q.top - 13, "#d5ff8d", "bold 16px system-ui", "center");
      text(
        c,
        (state.hill?.grade ?? grade) + "%  上坡 →",
        q.left,
        q.bottom + 29,
        "#c2d9a5",
        "bold 16px system-ui",
      );
    } else if (mode === "manual") {
      c.fillStyle = "#375044";
      c.fillRect(90, 203, 700, 102);
      line(c, 90, 203, 790, 203, "#7c9987");
      line(c, 90, 305, 790, 305, "#7c9987");
      for (let k = 110; k < 786; k += 45) line(c, k, 254, k + 21, 254, "#7a9386", 2);
      text(c, "手动挡起步练习", 112, 194, "#c9e7bc", "bold 18px system-ui");
      text(c, "起步 → 升 2 挡 → 停稳", 112, 339, "#b5c9bf", "bold 15px system-ui");
    } else if (mode === "practice") {
      const { x, y, w, h } = E.bay;
      const qualified = E.score(state).inside;
      c.fillStyle = qualified ? "#485f39" : "#35483c";
      c.fillRect(x, y, w, h);
      for (const u of [x - w, x + w, x + 2 * w]) {
        line(c, u, y, u, y + h, "#70877c", 2);
        line(c, u, y + h, u + w, y + h, "#70877c", 2);
      }
      const tone = state.contact ? "#ffac8b" : qualified ? "#d5ff90" : "#a6d67b";
      line(c, x, y, x, y + h, tone, 3);
      line(c, x + w, y, x + w, y + h, tone, 3);
      line(c, x, y + h, x + w, y + h, tone, 3);
      line(c, x + 3, y, x + w - 3, y, tone, 2, [5, 7]);
      line(c, x + w / 2, y + 14, x + w / 2, y + h - 28, "#647e69", 1, [9, 8]);
      text(c, "01", x + w / 2, y + h - 10, tone, "800 16px ui-monospace,monospace", "center");
      text(c, "目标车位", x + w / 2, y + h + 26, "#b1c7ad", "bold 14px system-ui", "center");
    } else {
      for (const [x, y] of [
        [225, 414],
        [440, 414],
        [655, 414],
      ]) {
        c.beginPath();
        c.arc(x, y, 55, 0, Math.PI * 2);
        c.strokeStyle = "#829781";
        c.lineWidth = 2;
        c.setLineDash([7, 8]);
        c.stroke();
        c.setLineDash([]);
      }
      text(c, "自由练习区", 435, 500, "#a7bbab", "bold 16px system-ui", "center");
    }
    if (replay) {
      c.beginPath();
      replay.trail.forEach(({ x, y }, i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.strokeStyle = "#79ece3";
      c.lineWidth = 3;
      c.stroke();
    }
    c.save();
    c.translate(state.x, state.y);
    c.rotate(state.a);
    const rr = (x, y, w, h, r, fill) => {
      c.fillStyle = fill;
      c.beginPath();
      c.roundRect(x, y, w, h, r);
      c.fill();
    };
    const tire = (x, y, a) => {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      rr(-4, -9, 8, 18, 3, "#101517");
      c.restore();
    };
    rr(-18, -33, 42, 77, 12, "#151f20");
    tire(-19, -21, state.steer);
    tire(19, -21, state.steer);
    tire(-19, 22, 0);
    tire(19, 22, 0);
    rr(
      -18,
      -36,
      36,
      72,
      10,
      state.contact && !(((mode === "side" && sideChallenge) || examRunning) && !complete)
        ? "#ffb992"
        : "#c7f879",
    );
    rr(-13, -20, 26, 32, 6, "#263b37");
    rr(-11, -20, 22, 8, 2, "#608870");
    rr(-11, 9, 22, 7, 2, "#4b6c61");
    rr(-14, -32, 9, 4, 2, "#fbffe8");
    rr(5, -32, 9, 4, 2, "#fbffe8");
    rr(-14, 28, 8, 4, 2, "#eb715f");
    rr(6, 28, 8, 4, 2, "#eb715f");
    c.fillStyle = "#d8edb8";
    c.beginPath();
    c.moveTo(0, -50);
    c.lineTo(-5, -43);
    c.lineTo(5, -43);
    c.fill();
    c.restore();
    if (replay) {
      const { x, y } = replay.marker;
      c.beginPath();
      c.arc(x, y, 15, 0, 2 * Math.PI);
      c.strokeStyle = "#ffb484";
      c.lineWidth = 4;
      c.stroke();
    }
    if (state.road?.first && (!examRunning || complete)) {
      const r = state.road.first;
      c.beginPath();
      c.arc(r.x, r.y, 10, 0, Math.PI * 2);
      c.fillStyle = "#382525";
      c.fill();
      c.strokeStyle = "#ff9e82";
      c.lineWidth = 2.5;
      c.stroke();
    }
    if (state.side && (!sideChallenge || complete)) {
      for (const hit of state.side.events) {
        c.beginPath();
        c.arc(hit.x, hit.y, 10, 0, Math.PI * 2);
        c.fillStyle = "#3b2222";
        c.fill();
        c.strokeStyle = "#ff9c85";
        c.lineWidth = 2.5;
        c.stroke();
        c.beginPath();
        c.arc(hit.x, hit.y, 2.5, 0, Math.PI * 2);
        c.fillStyle = "#fff0d9";
        c.fill();
      }
    }
  };
}
