import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

test.beforeEach(async ({ page }) => {
  const root = resolve("dist");
  await page.route("http://localhost/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(root, "." + (path === "/" ? "/index.html" : path));
    return asset.startsWith(root + sep) ? route.fulfill({ path: asset }) : route.abort();
  });
});

test("手机 A/B 共用时间点，切到离合试验时回到开头", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost/#lab");
  const a = page.locator("#labGraphics [data-sample=A]");
  const b = page.locator("#labGraphics [data-sample=B]");
  const seek = page.getByRole("slider", { name: "实验时间" });
  await expect(a).toBeVisible();
  await expect(b).toBeHidden();
  await seek.fill("2.1");
  await page.getByRole("button", { name: "看 B" }).click();
  await expect(a).toBeHidden();
  await expect(b).toBeVisible();
  await expect(seek).toHaveAttribute("aria-valuetext", "2.1 秒");
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "离合起步", exact: true }).click();
  await expect(page.getByRole("group", { name: "选择对照画面" })).toBeHidden();
  await expect(seek).toHaveAttribute("aria-valuetext", "0.0 秒");
  await expect(page.getByRole("img", { name: /转速、车速与动力链/ })).toBeVisible();
  await page.getByRole("button", { name: "松离合不给油" }).click();
  await seek.press("End");
  await expect(page.locator("#labResult")).toContainText("发动机熄火");
});

test("调参暂停，键盘调整实参，关闭后归还焦点；宽屏两块画布不被盖住", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 850 });
  await page.goto("http://localhost/#lab");
  await page.getByRole("button", { name: "播放", exact: true }).click();
  const opener = page.locator("#labParameters > summary");
  await opener.click();
  const speed = page.locator("#lab-speed");
  await expect(speed).toBeFocused();
  await expect(page.getByRole("button", { name: "暂停", exact: true })).toHaveCount(0);
  const panelBox = await page.getByRole("region", { name: "参数调整" }).boundingBox();
  const plotsBox = await page.locator("#labGraphics").boundingBox();
  expect(plotsBox.x + plotsBox.width).toBeLessThan(panelBox.x);
  await speed.press("ArrowRight");
  await expect(page.locator("#lab-speed-value")).toContainText("11");
  await expect(page.getByText("参数已调整")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
  await expect(speed).toBeHidden();
  await page.getByRole("button", { name: "短轴距 / 长轴距" }).click();
  await expect(page.getByText("参数已调整")).toBeHidden();
  await expect(page.getByRole("button", { name: "短轴距 / 长轴距" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
});

test("短横屏保留双图和播放控制，无横向滚动", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 390 });
  await page.goto("http://localhost/#lab");
  await expect(page.locator("#labGraphics [data-sample=A]")).toBeVisible();
  await expect(page.locator("#labGraphics [data-sample=B]")).toBeVisible();
  await expect(page.getByRole("button", { name: "播放", exact: true })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(740);
  const title = await page.getByRole("heading", { name: "车辆实验室" }).boundingBox();
  const navigation = await page.getByRole("navigation", { name: "功能站导航" }).boundingBox();
  expect(navigation.y + navigation.height).toBeLessThanOrEqual(title.y);
});
