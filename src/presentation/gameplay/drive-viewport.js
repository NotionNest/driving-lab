const WIDTH = 880;
const HEIGHT = 560;
const noop = () => {};

/** Size the backing buffer from the slot, not from the world or one fixed CSS aspect. */
export function createDriveViewport(canvas, drive) {
  let width = 0;
  let height = 0;
  const observer = new ResizeObserver(([entry]) => {
    width = entry.contentRect.width;
    height = entry.contentRect.height;
  });
  observer.observe(canvas.parentElement);

  return {
    begin(ctx, cockpit) {
      if (!drive.hasAttribute("data-immersive") || !width || !height) {
        if (canvas.width !== WIDTH) canvas.width = WIDTH;
        if (canvas.height !== HEIGHT) canvas.height = HEIGHT;
        return { width: WIDTH, end: noop };
      }
      const density = Math.min(window.devicePixelRatio || 1, 1.75, 2600 / width, 1600 / height);
      const pixelsX = Math.max(1, Math.round(width * density));
      const pixelsY = Math.max(1, Math.round(height * density));
      if (canvas.width !== pixelsX) canvas.width = pixelsX;
      if (canvas.height !== pixelsY) canvas.height = pixelsY;
      ctx.save();
      if (cockpit) {
        const scale = pixelsY / HEIGHT;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
        return { width: pixelsX / scale, end: () => ctx.restore() };
      }
      // The overhead field keeps its scale in both axes; the surrounding floor fills the frame.
      ctx.fillStyle = "#182527";
      ctx.fillRect(0, 0, pixelsX, pixelsY);
      const scale = Math.min(pixelsX / WIDTH, pixelsY / HEIGHT);
      ctx.setTransform(
        scale,
        0,
        0,
        scale,
        (pixelsX - WIDTH * scale) / 2,
        (pixelsY - HEIGHT * scale) / 2,
      );
      return { width: WIDTH, end: () => ctx.restore() };
    },
    dispose() {
      observer.disconnect();
    },
  };
}
