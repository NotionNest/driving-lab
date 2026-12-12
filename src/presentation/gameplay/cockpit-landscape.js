import skylineUrl from "./yard-horizon.webp";

let skyline;
const grainByContext = new WeakMap();

export function drawYardHorizon(ctx, x, y, width, height, focal, heading, flipped) {
  skyline ??= new Image();
  if (!skyline.src) skyline.src = skylineUrl;
  if (!skyline.naturalWidth) return;

  const tile = Math.max(width, focal * 4.5);
  const turn = (((heading / (Math.PI * 2)) % 1) + 1) % 1;
  // The band is ornamental only. All course edges, objects and mirror reference
  // lines are projected from the same live world geometry as before.
  const left = -(turn * tile);
  ctx.save();
  ctx.translate(flipped ? x + width : x, y);
  if (flipped) ctx.scale(-1, 1);
  ctx.imageSmoothingQuality = "medium";
  const drawHeight = Math.min(height * 1.46, Math.max(height, tile / 4));
  ctx.drawImage(skyline, left, height - drawHeight, tile, drawHeight);
  ctx.drawImage(skyline, left + tile, height - drawHeight, tile, drawHeight);
  ctx.restore();
}

export function drawAsphaltGrain(ctx, x, y, width, height) {
  let pattern = grainByContext.get(ctx);
  if (!pattern) {
    const tile = document.createElement("canvas");
    tile.width = tile.height = 96;
    const g = tile.getContext("2d");
    let seed = 94731;
    for (let i = 0; i < 2250; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const px = seed % 96;
      const py = (seed >>> 13) % 96;
      g.fillStyle = i % 3 ? "#f2deba28" : "#192e4a43";
      g.fillRect(px, py, i % 9 ? 1 : 2, 1);
    }
    pattern = ctx.createPattern(tile, "repeat");
    grainByContext.set(ctx, pattern);
  }
  if (!pattern) return;
  ctx.fillStyle = pattern;
  ctx.fillRect(x, y, width, height);
}
