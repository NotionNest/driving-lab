import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

const dist = resolve("dist");
test.beforeEach(async ({ page }) => {
  // Serve only the build output. No mock of the game logic and no open port.
  await page.route("http://localhost/**", async (route) => {
    const p = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (p === "/" ? "/index.html" : p));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
  await page.goto("http://localhost/");
});

test("车辆实验能切换对照、更新图表并播放", async ({ page }) => {
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "车辆实验室" })
    .click();
  await expect(page.getByRole("heading", { name: "车辆实验室" })).toBeVisible();
  await page.getByRole("button", { name: "短轴距 / 长轴距" }).click();
  const a = parseFloat(await page.locator("#lab-rA").innerText());
  const b = parseFloat(await page.locator("#lab-rB").innerText());
  expect(b).toBeGreaterThan(a);
  await page.getByRole("button", { name: "播放", exact: true }).click();
  await expect(page.getByRole("button", { name: "暂停", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "暂停", exact: true }).click();
  await page.getByRole("button", { name: "刹车距离", exact: true }).click();
  await page.getByRole("button", { name: "速度翻倍", exact: true }).click();
  await expect(page.locator("#labResult")).toHaveText(/制动距离是 4.0 倍/);
});

test("自动挡完成一次倒车入库", async ({ page }) => {
  await page.getByRole("button", { name: "开始倒车入库", exact: true }).click();
  await page.getByRole("button", { name: "对正起步" }).click();
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.keyboard.down("w");
  await expect(page.locator("#parkState")).toHaveText("车身已进框");
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.keyboard.up("s");
  await expect(page.locator("#report")).toHaveText(/通过 · /);
});

test("模拟考试记录五项的未完成结果，考试时不能切走", async ({ page }) => {
  await page.getByRole("button", { name: "模拟考试", exact: true }).click();
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  await expect(page.locator("#examProgress")).toHaveText(/1 \/ 5/);
  await expect(page.getByRole("button", { name: "车辆实验室", exact: true })).toBeDisabled();
  await expect(page.locator("#hint")).toBeHidden();
  await expect(page.getByRole("button", { name: /^手柄设置/ })).toBeDisabled();
  for (let n = 0; n < 5; n++) {
    await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
    await expect(page.locator("#report")).toHaveText("本项未完成。");
    await page.getByRole("button", { name: n === 4 ? "查看总成绩" : "下一项" }).click();
  }
  await expect(page.locator("#examTitle")).toHaveText("考试结算 · 0 / 5 项通过");
  await expect(page.locator("#examList li")).toHaveCount(5);
});

test("首页首层四个入口，训练分类及上次练习可恢复", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "主导航" });
  await expect(nav.getByRole("button")).toHaveCount(4);
  await expect(page.getByRole("heading", { name: "训练基地" })).toBeVisible();
  await page.getByRole("button", { name: "查看训练项目" }).click();
  await expect(page.getByRole("region", { name: "基础控制" }).getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "场地项目" }).getByRole("button")).toHaveCount(5);
  await page.getByRole("button", { name: /^侧方停车/ }).click();
  await expect(page.locator("#modeTitle")).toHaveText("场地 04 / 侧方停车");
  await expect(page).toHaveURL(/#side$/);
  await page.getByRole("button", { name: "返回训练中心" }).click();
  await page.goBack();
  await expect(page.locator("#modeTitle")).toHaveText("场地 04 / 侧方停车");
  await nav.getByRole("button", { name: "首页" }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "继续侧方停车" })).toBeVisible();
});

test("车辆图解返回实操，链接与实际画面同步", async ({ page }) => {
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "车辆实验室" })
    .click();
  await page
    .getByRole("navigation", { name: "车辆学习" })
    .getByRole("button", { name: "车辆图解" })
    .click();
  await expect(page.getByRole("heading", { name: "一辆车怎么转、怎么停？" })).toBeVisible();
  await page.getByRole("button", { name: "回训练场试试" }).click();
  await expect(page.locator("#modeTitle")).toHaveText("场地 01 / 倒车入库");
  await expect(page).toHaveURL(/#practice$/);
});

test("390px 窄屏各主要入口没有横向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const nav = page.getByRole("navigation", { name: "主导航" });
  for (const label of ["首页", "训练中心", "模拟考试", "车辆实验室"]) {
    await nav.getByRole("button", { name: label, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  }
});

test("手柄校准实时预览，保存后进入驾驶并可刷新恢复", async ({ page }) => {
  await page.evaluate(() => {
    const pad = {
      id: "Xbox Test Controller",
      connected: true,
      mapping: "standard",
      axes: [0.2, 0, 0, 0.56],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", { configurable: true, value: () => [pad] });
  });
  await page.getByRole("button", { name: /^手柄设置/ }).click();
  await expect(page.getByRole("heading", { name: "手柄校准" })).toBeVisible();
  await expect(page.getByText("Xbox Test Controller")).toBeVisible();
  const steer = page.getByRole("row", { name: /^转向/ });
  const clutch = page.getByRole("row", { name: /^离合/ });
  await expect(steer.getByRole("cell").nth(0)).toHaveText("20%");
  await expect(steer.getByRole("cell").nth(1)).toHaveText("9%");
  await page.getByRole("slider", { name: "转向死区" }).press("End");
  await expect(steer.getByRole("cell").nth(1)).toHaveText("0%");
  await page.getByRole("slider", { name: "离合响应" }).press("Home");
  await expect(clutch.getByRole("cell").nth(1)).toHaveText("25%");

  // Leaving without saving must not alter the controller input used by the simulation.
  await page.getByRole("button", { name: "去自由驾驶" }).click();
  await page.getByRole("button", { name: /^手柄设置/ }).click();
  await expect(clutch.getByRole("cell").nth(1)).toHaveText("50%");
  await page.getByRole("slider", { name: "离合响应" }).press("Home");
  await page.getByRole("button", { name: "保存校准" }).click();
  await expect(page.getByText(/已保存。训练/)).toBeVisible();

  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "训练中心" })
    .click();
  await page.getByRole("button", { name: /^手动挡起步/ }).click();
  await expect(page.locator("#clutchVal")).toHaveText("25%");

  await page.getByRole("button", { name: /^手柄设置/ }).click();
  await page.reload();
  await expect(page.getByRole("slider", { name: "离合响应" })).toHaveValue("50");
  await page.getByRole("button", { name: "恢复默认值" }).click();
  await page.getByRole("button", { name: "保存校准" }).click();
  await page.reload();
  await expect(page.getByRole("slider", { name: "离合响应" })).toHaveValue("100");
});

test("窄屏显示非标准映射与断开状态，键盘仍可驾驶", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: /^手柄设置/ }).click();
  await expect(page.getByText("等待连接", { exact: true })).toBeVisible();
  await page.evaluate(() => {
    window.testPad = { id: "Test Controller", mapping: "", connected: true };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.testPad],
    });
  });
  await expect(page.getByText("已识别，映射不兼容")).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.evaluate(() => {
    window.testPad.connected = false;
  });
  await expect(page.getByText("等待连接", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "去自由驾驶" }).click();
  await page.keyboard.down("w");
  await expect(page.locator("#speed")).not.toHaveText("00");
  await page.keyboard.up("w");
});
