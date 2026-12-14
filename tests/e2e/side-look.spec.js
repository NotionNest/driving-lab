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

test("短横屏十字键快看；暂停时按住不透传，其他训练不开启", async ({ page }) => {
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
  await expect(road).not.toHaveAttribute("data-look");
  await expect(page.locator("#quickLookHelp")).toBeHidden();
});
