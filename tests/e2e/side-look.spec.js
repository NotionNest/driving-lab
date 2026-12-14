import { test, expect } from "@playwright/test";
import { resolve, sep } from "node:path";

test.beforeEach(async ({ page }) => {
  const root = resolve("dist");
  await page.route("http://localhost/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(root + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
});

test("停稳时左右窗视野不同，松开平滑回正；换到俯视不转动", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 900, height: 650 });
  await page.goto("http://localhost/#free");
  const road = page.locator("#road");
  await expect(road).toHaveAttribute("data-look", "0.0");
  const turn = async (key, pattern) => {
    await page.keyboard.down(key);
    await expect(road).toHaveAttribute("data-look", pattern, { timeout: 12000 });
    const pixels = await road.screenshot();
    await page.keyboard.up(key);
    await expect(road).toHaveAttribute("data-look", "0.0", { timeout: 12000 });
    return pixels;
  };
  const forward = await road.screenshot();
  const left = await turn("j", /^-60\.0$/);
  const right = await turn("l", /^60\.0$/);
  expect(left.equals(forward)).toBe(false);
  expect(right.equals(forward)).toBe(false);
  expect(left.equals(right)).toBe(false);
  await expect(page.locator("#gear")).toHaveText("D");
  await expect(page.locator("#speed")).toHaveText("00");
  await expect(page.locator("#timer")).toHaveText("0.0");
  await page.keyboard.press("v");
  await expect(road).toHaveAttribute("data-camera", "overview");
  await page.keyboard.press("j");
  await expect(road).not.toHaveAttribute("data-look");
});

test("短横屏十字键快看；暂停时按住不透传，手动挡训练同样能环顾", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 740, height: 390 });
  await page.addInitScript(() => {
    window.lookPad = {
      id: "Xbox Look",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.lookPad],
    });
  });
  const set = (index, value) =>
    page.evaluate(([i, v]) => (window.lookPad.buttons[i].value = v), [index, value]);
  await page.goto("http://localhost/#free");
  const road = page.locator("#road");
  await expect(road).toHaveAttribute("data-look", "0.0");
  await expect(page.locator("#quickLookHelp")).toBeVisible();
  await set(15, 1);
  await expect(road).toHaveAttribute("data-look", "60.0", { timeout: 12000 });
  await page.keyboard.press("i");
  const pause = page.getByRole("dialog", { name: "已暂停" });
  await expect(pause).toBeVisible();
  await page.keyboard.press("i");
  await expect(pause).toBeHidden();
  await expect(road).toHaveAttribute("data-look", "0.0");
  await set(15, 0);
  await page.waitForTimeout(250);
  await set(14, 1);
  await expect(road).toHaveAttribute("data-look", "-60.0", { timeout: 12000 });
  await set(14, 0);
  await page.goto("http://localhost/#manual");
  await expect(road).toHaveAttribute("aria-label", /手动挡起步/);
  await expect(road).toHaveAttribute("data-look", "0.0");
  await expect(page.locator("#quickLookHelp")).toBeVisible();
  await page.keyboard.down("l");
  await expect(road).toHaveAttribute("data-look", "60.0", { timeout: 12000 });
  await page.keyboard.up("l");
  await expect(road).toHaveAttribute("data-look", "0.0", { timeout: 12000 });
  await page.mouse.move(390, 205);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(500, 125, { steps: 4 });
  await expect(road).toHaveAttribute("data-look-pitch", "15.0", { timeout: 12000 });
  await page.mouse.up({ button: "right" });
  await expect(road).toHaveAttribute("data-look-pitch", "0.0", { timeout: 12000 });
});

test("自由驾驶右键拖动可横看和抬头，左键不接管，松开回正", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 1000, height: 620 });
  await page.goto("http://localhost/#free");
  const road = page.locator("#road");
  await expect(road).toHaveAttribute("data-look-pitch", "0.0");
  await expect(page.getByText(/鼠标右键拖动/)).toBeVisible();
  await page.mouse.move(490, 320);
  await page.mouse.down();
  await page.mouse.move(630, 220, { steps: 4 });
  await page.mouse.up();
  await expect(road).toHaveAttribute("data-look", "0.0");

  await page.mouse.move(490, 320);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(710, 180, { steps: 6 });
  await expect(road).toHaveAttribute("data-look", "60.0", { timeout: 12000 });
  await expect(road).toHaveAttribute("data-look-pitch", "15.0");
  await page.mouse.up({ button: "right" });
  await expect(road).toHaveAttribute("data-look", "0.0", { timeout: 12000 });
  await expect(road).toHaveAttribute("data-look-pitch", "0.0");

  // Menu takes input ownership; moving with the old button held can't resume the drag.
  await page.mouse.move(490, 320);
  await page.mouse.down({ button: "right" });
  await page.mouse.move(320, 380, { steps: 5 });
  await expect.poll(async () => Number(await road.getAttribute("data-look"))).toBeLessThan(-15);
  await page.keyboard.press("i");
  await expect(page.getByRole("dialog", { name: "已暂停" })).toBeVisible();
  await page.keyboard.press("i");
  await page.mouse.move(720, 170);
  await expect(road).toHaveAttribute("data-look", "0.0");
  await expect(road).toHaveAttribute("data-look-pitch", "0.0");
  await page.mouse.up({ button: "right" });
  await expect(page.locator("#gear")).toHaveText("D");
  await expect(page.locator("#speed")).toHaveText("00");
});

test("自由驾驶用 RB 循环四个机位，短横屏仍全屏且相机切换不重置车况", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 740, height: 390 });
  await page.addInitScript(() => {
    window.cameraPad = {
      id: "Xbox Camera",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.cameraPad],
    });
  });
  await page.goto("http://localhost/#free");
  const road = page.locator("#road");
  await expect(road).toHaveAttribute("data-camera", "cockpit");
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  const setRB = (value) => page.evaluate((v) => (window.cameraPad.buttons[5].value = v), value);
  const screenshots = [];
  for (const view of ["overview", "bumper", "chase", "cockpit"]) {
    await setRB(1);
    await expect(road).toHaveAttribute("data-camera", view);
    await expect(page.locator("#gear")).toHaveText("R");
    await expect(page.locator("#timer")).toHaveText("0.0");
    expect(await road.boundingBox()).toEqual({ x: 0, y: 0, width: 740, height: 390 });
    if (view === "bumper" || view === "chase") screenshots.push(await road.screenshot());
    await setRB(0);
    // The loop must observe a released sample before another press is a new action.
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }
  expect(screenshots[0].equals(screenshots[1])).toBe(false);
  await page.keyboard.press("i");
  await page
    .getByRole("dialog", { name: "已暂停" })
    .getByRole("button", { name: "保险杠视角" })
    .click();
  await expect(road).toHaveAttribute("data-camera", "bumper");
  await expect(road).not.toHaveAttribute("data-look");
});
