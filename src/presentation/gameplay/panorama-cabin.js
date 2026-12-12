// Logical cockpit pixels share the viewport's height of 560. Mirrors are live
// projections clipped into the physical housings, not images or DOM panels.
export function panoramaMirrors(width) {
  const sideWidth = Math.min(width * 0.257, 282);
  const sideHeight = Math.min(sideWidth * 0.52, 133);
  const middleWidth = Math.min(width * 0.345, 323);
  const middleHeight = Math.min(middleWidth * 0.32, 94);
  const gap = Math.max(8, width * 0.023);
  return {
    center: { x: (width - middleWidth) / 2, y: 40, w: middleWidth, h: middleHeight },
    left: { x: gap, y: 430 - sideHeight, w: sideWidth, h: sideHeight },
    right: { x: width - gap - sideWidth, y: 430 - sideHeight, w: sideWidth, h: sideHeight },
  };
}

function rounded(ctx, x, y, width, height, radii) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radii);
}

function cabinGradient(ctx, y1, y2, colors) {
  const gradient = ctx.createLinearGradient(0, y1, 0, y2);
  colors.forEach(([offset, color]) => gradient.addColorStop(offset, color));
  return gradient;
}

function frameAndDash(ctx, w) {
  const path = (view) => {
    ctx.beginPath();
    view();
    ctx.closePath();
  };
  const dashTop = () => {
    ctx.moveTo(0, 457);
    ctx.bezierCurveTo(w * 0.18, 446, w * 0.24, 445, w * 0.5, 451);
    ctx.bezierCurveTo(w * 0.77, 445, w * 0.89, 447, w, 457);
  };

  // The shape reaches the edges; no card or letterboxed region surrounds the vehicle.
  ctx.fillStyle = "#142d3c";
  path(() => {
    ctx.moveTo(0, 0);
    ctx.lineTo(w, 0);
    ctx.lineTo(w, 85);
    ctx.quadraticCurveTo(w * 0.91, 36, w * 0.79, 32);
    ctx.quadraticCurveTo(w * 0.5, 12, w * 0.21, 32);
    ctx.quadraticCurveTo(w * 0.09, 36, 0, 85);
  });
  ctx.fill();

  const pillar = (flip) => {
    ctx.save();
    if (flip) {
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
    }
    ctx.fillStyle = "#162e3d";
    path(() => {
      ctx.moveTo(w * 0.031, 26);
      ctx.quadraticCurveTo(w * 0.049, 73, w * 0.081, 172);
      ctx.lineTo(w * 0.159, 460);
      ctx.lineTo(w * 0.201, 468);
      ctx.lineTo(w * 0.113, 162);
      ctx.quadraticCurveTo(w * 0.091, 79, w * 0.112, 37);
    });
    ctx.fill();
    ctx.strokeStyle = "#bcad85";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(w * 0.088, 45);
    ctx.quadraticCurveTo(w * 0.081, 105, w * 0.106, 182);
    ctx.lineTo(w * 0.184, 461);
    ctx.stroke();
    ctx.restore();
  };
  pillar(false);
  pillar(true);

  path(() => {
    dashTop();
    ctx.lineTo(w, 560);
    ctx.lineTo(0, 560);
  });
  ctx.fillStyle = cabinGradient(ctx, 444, 560, [
    [0, "#c5b58e"],
    [0.17, "#857c68"],
    [0.19, "#223b4c"],
    [1, "#122b3c"],
  ]);
  ctx.fill();
  ctx.strokeStyle = "#172e3c";
  ctx.lineWidth = 4;
  ctx.stroke();

  // Lower trim and two near-side window ledges.
  ctx.strokeStyle = "#83918b";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 469);
  ctx.quadraticCurveTo(w * 0.21, 477, w * 0.28, 497);
  ctx.moveTo(w, 469);
  ctx.quadraticCurveTo(w * 0.79, 477, w * 0.72, 497);
  ctx.stroke();
  ctx.fillStyle = "#182c38";
  ctx.strokeStyle = "#79817b";
  const ventWidth = Math.min(w * 0.1, 95);
  for (const x of [w * 0.08, w * 0.92 - ventWidth]) {
    rounded(ctx, x, 497, ventWidth, 21, 3);
    ctx.fill();
    ctx.stroke();
    for (let y = 503; y < 516; y += 5) {
      ctx.beginPath();
      ctx.moveTo(x + 6, y);
      ctx.lineTo(x + ventWidth - 6, y);
      ctx.stroke();
    }
  }
  const pod = Math.min(w * 0.33, 210);
  ctx.fillStyle = "#0e2230";
  rounded(ctx, (w - pod) * 0.5, 479, pod, 75, [24, 24, 8, 8]);
  ctx.fill();
  ctx.strokeStyle = "#586e76";
  ctx.lineWidth = 1.2;
  ctx.stroke();
}

function steeringWheel(ctx, w, steer) {
  const radius = Math.min(w * 0.19, 102);
  ctx.save();
  ctx.translate(w * 0.266, 558 + radius * 0.42);
  ctx.rotate(steer * 1.4);
  ctx.lineWidth = radius * 0.2;
  ctx.strokeStyle = "#102531";
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = Math.max(2, radius * 0.06);
  ctx.strokeStyle = "#8d8d7e";
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.96, Math.PI * 0.97, Math.PI * 1.98);
  ctx.stroke();
  ctx.lineWidth = radius * 0.12;
  ctx.strokeStyle = "#2f4b56";
  ctx.beginPath();
  ctx.moveTo(-radius * 0.8, -radius * 0.18);
  ctx.lineTo(0, 0);
  ctx.lineTo(radius * 0.8, -radius * 0.18);
  ctx.moveTo(0, 0);
  ctx.lineTo(0, radius * 0.76);
  ctx.stroke();
  ctx.restore();
}

function renderMirror(ctx, rect, draw, options = {}) {
  const { x, y, w, h } = rect;
  const rim = Math.max(3, Math.min(8, w * 0.05));
  const round = Math.min(22, h * 0.21);
  ctx.strokeStyle = options.highlight ? "#edaa5f" : "#c5ba95";
  ctx.lineWidth = options.highlight ? 2.5 : 1.2;
  rounded(ctx, x - rim, y - rim, w + 2 * rim, h + 2 * rim, round + rim);
  ctx.fillStyle = "#102736";
  ctx.fill();
  ctx.stroke();
  ctx.save();
  rounded(ctx, x, y, w, h, round);
  ctx.clip();
  draw(rect);
  if (options.side) {
    // The narrow visible edge is the player's own car, not a stationary obstacle.
    const dir = options.side === "left" ? -1 : 1;
    const edge = options.side === "left" ? x + w : x;
    ctx.beginPath();
    ctx.moveTo(edge, y);
    ctx.lineTo(edge + dir * w * 0.09, y);
    ctx.quadraticCurveTo(edge + dir * w * 0.04, y + h * 0.46, edge + dir * w * 0.16, y + h);
    ctx.lineTo(edge, y + h);
    ctx.closePath();
    ctx.fillStyle = "#e6d6a9";
    ctx.fill();
    ctx.strokeStyle = "#375265";
    ctx.lineWidth = 1.7;
    ctx.stroke();
  }
  ctx.restore();
  if (options.highlight) {
    ctx.fillStyle = "#f2b372";
    rounded(ctx, x + w * 0.42, y + h + 3, w * 0.16, 3, 2);
    ctx.fill();
  }
}

export function drawPanoramaCabin(ctx, state, width, scene, teach) {
  const { center, left, right } = panoramaMirrors(width);
  frameAndDash(ctx, width);
  steeringWheel(ctx, width, state.steer);

  ctx.fillStyle = "#172d3c";
  rounded(ctx, width / 2 - 13, 4, 26, center.y + 5, 7);
  ctx.fill();
  const mount = (rect, flipped) => {
    const x = flipped ? rect.x : rect.x + rect.w;
    const d = flipped ? 1 : -1;
    ctx.fillStyle = "#1b3343";
    ctx.beginPath();
    ctx.moveTo(x + d * 17, rect.y + rect.h - 20);
    ctx.lineTo(x - d * Math.min(28, width * 0.04), 456);
    ctx.lineTo(x + d * 28, 469);
    ctx.lineTo(x + d * 43, rect.y + rect.h - 8);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = "#b7ae8f";
    ctx.stroke();
  };
  mount(left, false);
  mount(right, true);

  renderMirror(ctx, center, (r) => scene(r, state.a + Math.PI, true));
  renderMirror(ctx, left, (r) => scene(r, state.a + Math.PI + 0.4, true, -21, 13), {
    side: "left",
    highlight: teach && state.side?.stage === 3,
  });
  renderMirror(ctx, right, (r) => scene(r, state.a + Math.PI - 0.4, true, 21, 13), {
    side: "right",
    highlight: teach && state.side?.stage <= 2,
  });
}
