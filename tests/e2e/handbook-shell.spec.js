import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";
import { openPause } from "./pause-controls.js";

const dist = resolve("dist");
test.beforeEach(async ({ page }) => {
  await page.route("http://localhost/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
});

test("考试任务简报和三个功能站共用游戏视觉，竖屏无横向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost/#exam");
  const shell = page.locator(".ui-shell");
  const noSidebar = async () => {
    await expect(page.locator(".ui-sidebar")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  };
  await expect(shell).toHaveClass(/ui-exam-game-screen/);
  await expect(page.getByRole("heading", { name: "五项模拟考试" })).toBeVisible();
  await noSidebar();
  await page.getByRole("button", { name: "返回首页" }).click();
  await page.getByRole("button", { name: "车辆实验室" }).click();
  const nav = page.getByRole("navigation", { name: "功能站导航" });
  await expect(nav.getByRole("button", { name: "互动实验" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await noSidebar();
  await nav.getByRole("button", { name: "车辆图解" }).click();
  await expect(page).toHaveURL(/#garage$/);
  await noSidebar();
  await nav.getByRole("button", { name: "手柄校准" }).click();
  await expect(page).toHaveURL(/#controller$/);
  await noSidebar();
  await nav.getByRole("button", { name: "返回首页" }).click();
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
});

test("考试驾驶全屏，无教学或跨页导航；退出询问可取消、单项可继续", async ({ page }) => {
  test.setTimeout(55000);
  await page.setViewportSize({ width: 740, height: 390 });
  await page.goto("http://localhost/#exam");
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  const canvas = page.locator("#road");
  await expect(canvas).toBeVisible();
  expect(await canvas.boundingBox()).toEqual({ x: 0, y: 0, width: 740, height: 390 });
  await expect(page.locator("#driveManualButton")).toBeHidden();
  await expect(page.locator("#hint")).toBeHidden();
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([740, 390]);
  const pause = await openPause(page);
  await expect(pause.getByRole("button", { name: "车辆实验室" })).toHaveCount(0);
  await pause.getByRole("button", { name: "退出本轮", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "结束本轮考试？" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(pause).toBeVisible();
  const end = pause.getByRole("button", { name: "结束本项（记未完成）" });
  await expect(end).toBeInViewport({ ratio: 1 });
  await end.click();
  const next = page.getByRole("button", { name: "下一项", exact: true });
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(page.locator("#examProgress")).toHaveText(/2 \/ 5/);
});

test("手柄从功能站切换实验、调整实参并返回首页", async ({ page }) => {
  await page.setViewportSize({ width: 900, height: 650 });
  await page.addInitScript(() => {
    window.stationPad = {
      id: "Xbox Workshop Test",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.stationPad],
    });
  });
  await page.goto("http://localhost/#lab");
  const set = (index, value) =>
    page.evaluate(
      async ([i, v]) => {
        window.stationPad.buttons[i].value = v;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      },
      [index, value],
    );
  const tap = async (index) => {
    await set(index, 1);
    await set(index, 0);
  };
  const goTo = async (el) => {
    for (
      let count = 0;
      count < 22 && !(await el.evaluate((e) => document.activeElement === e));
      count++
    )
      await tap(13);
    await expect(el).toBeFocused();
  };
  await expect(page.getByRole("heading", { name: "车辆实验室" })).toBeVisible();
  await set(13, 0);
  const brake = page.getByRole("button", { name: "刹车距离", exact: true });
  await goTo(brake);
  await tap(0);
  await expect(brake).toHaveAttribute("aria-pressed", "true");
  const parameters = page.locator("#labParameters > summary");
  await goTo(parameters);
  await tap(0);
  const speed = page.locator("#lab-speed");
  await goTo(speed);
  const prior = +(await speed.inputValue());
  await tap(15);
  expect(+(await speed.inputValue())).toBeGreaterThan(prior);
  await expect(page.locator("#lab-speed-value")).toContainText(await speed.inputValue());
  await tap(1);
  await expect(parameters).toBeFocused();
  await tap(1);
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();

  await page.goto("http://localhost/#controller");
  await set(13, 0);
  const deadzone = page.getByRole("slider", { name: "转向死区" });
  await goTo(deadzone);
  const before = +(await deadzone.inputValue());
  await tap(15);
  const next = +(await deadzone.inputValue());
  expect(next).toBeGreaterThan(before);
  const save = page.getByRole("button", { name: "保存校准", exact: true });
  await goTo(save);
  await tap(0);
  await expect(page.getByText(/已保存。训练/)).toBeVisible();
  await page.reload();
  await expect(deadzone).toHaveValue(String(next));
});
