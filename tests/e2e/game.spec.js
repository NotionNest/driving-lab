import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";
import { panoramaMirrors } from "../../src/presentation/gameplay/panorama-cabin.js";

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

async function openParking(page) {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "倒车入库", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：倒车入库", exact: true }).click();
}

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
  await openParking(page);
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
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await expect(page.getByRole("region", { name: "基础控制" }).getByRole("button")).toHaveCount(2);
  await expect(page.getByRole("region", { name: "场地项目" }).getByRole("button")).toHaveCount(5);
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await expect(page.locator("#modeTitle")).toHaveText("场地 04 / 侧方停车");
  await expect(page).toHaveURL(/#side$/);
  await page.getByRole("button", { name: "返回训练中心" }).click();
  await page.goBack();
  await expect(page.locator("#modeTitle")).toHaveText("场地 04 / 侧方停车");
  await nav.getByText("更多", { exact: true }).click();
  await nav.getByRole("button", { name: "首页", exact: true }).click();
  await page.reload();
  await expect(page.getByRole("button", { name: "继续训练：侧方停车" })).toBeVisible();
});

test("手册首页不显示工作台侧栏，键盘可选关并打开手柄设置", async ({ page }) => {
  await expect(page.locator(".ui-sidebar")).toHaveCount(0);
  const first = page.getByRole("button", { name: "开始驾驶：新手引导", exact: true });
  await page.keyboard.press("ArrowDown");
  await expect(first).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("button", { name: "训练选关", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#catalog$/);
  await expect(page.getByRole("heading", { name: "训练选关" })).toBeVisible();
  await page.goBack();
  await expect(first).toBeVisible();
  await first.focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("button", { name: /^手柄设置/ })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { name: "手柄校准" })).toBeVisible();
});

test("手册首页 Xbox 十字键可移动，A 松开只进入训练、不交卷", async ({ page }) => {
  await page.evaluate(() => {
    window.homePad = {
      id: "Xbox Test Controller",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.homePad],
    });
  });
  const press = (index, value) =>
    page.evaluate(
      ([i, v]) => {
        window.homePad.buttons[i].value = v;
      },
      [index, value],
    );
  await expect(page.getByRole("button", { name: /手柄设置 · 手柄已连接/ })).toBeVisible();
  await press(13, 1);
  await expect(page.getByRole("button", { name: "训练选关", exact: true })).toBeFocused();
  await press(13, 0);
  await press(12, 1);
  await expect(page.getByRole("button", { name: "开始驾驶：新手引导", exact: true })).toBeFocused();
  await press(12, 0);
  await press(0, 1);
  // Give the held button time to be sampled before release.
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
  await press(0, 0);
  await expect(page).toHaveURL(/#free$/);
  await expect(page.getByRole("complementary", { name: "新手引导" })).toContainText("直行并停车");
  await expect(page.locator("#report")).toBeHidden();
});

test("场地图预览七项任务，返回选关恢复上次项目", async ({ page }) => {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  const briefing = page.getByRole("complementary", { name: "任务简报" });
  await expect(page.locator(".ui-sidebar")).toHaveCount(0);
  const side = page.getByRole("button", { name: "侧方停车", exact: true });
  await side.click();
  await expect(side).toHaveAttribute("aria-pressed", "true");
  await expect(briefing.getByRole("heading", { name: "侧方停车" })).toBeVisible();
  await expect(page).toHaveURL(/#catalog$/);
  await page.keyboard.press("ArrowDown");
  await expect(briefing.getByRole("heading", { name: "坡道起步" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#hill$/);
  await page.getByRole("button", { name: "返回训练中心" }).click();
  await expect(briefing.getByRole("heading", { name: "坡道起步" })).toBeVisible();
  await expect(briefing.getByText("上次练习")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
});

test("Xbox 在选关页可确认课程或取消返回", async ({ page }) => {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.evaluate(() => {
    const buttons = Array.from({ length: 17 }, () => ({ value: 0 }));
    window.catalogPad = buttons;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          id: "Xbox Test Controller",
          index: 0,
          connected: true,
          mapping: "standard",
          axes: [0, 0, 0, 0],
          buttons,
        },
      ],
    });
  });
  const press = (index, value) =>
    page.evaluate(
      ([i, v]) => {
        window.catalogPad[i].value = v;
        return new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
      },
      [index, value],
    );
  await expect(page.getByRole("button", { name: /手柄设置 · 手柄已连接/ })).toBeVisible();
  await press(13, 1);
  await expect(page.getByRole("button", { name: "侧方停车", exact: true })).toBeFocused();
  await press(13, 0);
  await press(0, 1);
  await expect(page).toHaveURL(/#catalog$/);
  await press(0, 0);
  await expect(page).toHaveURL(/#side$/);
  await expect(page.getByRole("button", { name: "交卷", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "返回训练中心" }).click();
  await press(1, 0);
  await press(1, 1);
  await press(1, 0);
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
});

test("训练 HUD 提示靠近画面，挡位与速度在切换视角时保留", async ({ page }) => {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await expect(page.locator(".ui-sidebar")).toHaveCount(0);
  const road = page.locator("#road");
  const gauges = page.locator(".drive-gauges");
  await expect(road).toHaveAttribute("data-camera", "cockpit");
  const picture = await road.boundingBox();
  const speedGear = await gauges.boundingBox();
  expect(speedGear.y).toBeGreaterThan(picture.y + picture.height * 0.79);
  expect(speedGear.y + speedGear.height).toBeLessThan(picture.y + picture.height);
  await expect(page.locator(".board #hint")).toBeVisible();
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.getByRole("button", { name: "回到俯视", exact: true }).click();
  await expect(road).toHaveAttribute("data-camera", "map");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "进驾驶舱", exact: true }).click();
  const narrowRoad = await road.boundingBox();
  const narrowGauges = await gauges.boundingBox();
  expect(narrowGauges.y).toBeGreaterThan(narrowRoad.y + narrowRoad.height * 0.79);
  expect(narrowGauges.y + narrowGauges.height).toBeLessThanOrEqual(
    narrowRoad.y + narrowRoad.height,
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  await page.getByRole("button", { name: "挑战", exact: true }).click();
  await expect(page.locator("#hint")).toBeHidden();
  await expect(page.locator("#hitStat")).toBeHidden();
  await expect(page.getByRole("button", { name: "挑战 · 驾驶舱" })).toBeDisabled();
});

test("驾驶页占满可视区，手册在原位打开并暂停计时", async ({ page }) => {
  await page.setViewportSize({ width: 1898, height: 930 });
  await page.goto("http://localhost/#manual");
  const road = page.locator("#road");
  const shell = page.locator(".ui-shell-driving");
  const action = page.getByRole("button", { name: "升挡", exact: true });
  const inspectViewport = async (width, height) => {
    const outer = await shell.boundingBox();
    expect(outer.x).toBe(0);
    expect(outer.y).toBe(0);
    expect(outer.width).toBe(width);
    expect(outer.height).toBe(height);
    expect((await road.boundingBox()).width).toBeGreaterThanOrEqual(width - 1);
    const controls = await action.boundingBox();
    expect(controls.y + controls.height).toBeLessThanOrEqual(height);
    const [w, h, y] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
      window.scrollY,
    ]);
    expect([w, h, y]).toEqual([width, height, 0]);
  };
  await inspectViewport(1898, 930);
  await expect.poll(() => road.evaluate((el) => el.width / el.height)).toBeGreaterThan(2);
  await page.mouse.wheel(0, 1200);
  await inspectViewport(1898, 930);

  const sheet = page.getByRole("region", { name: "训练任务手册" });
  await page.keyboard.press("i");
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText("踩离合，挂 1 挡")).toBeVisible();
  const time = await page.locator("#timer").innerText();
  await page.clock.install();
  await page.keyboard.down("w");
  await page.clock.runFor(500);
  await page.keyboard.up("w");
  await expect(page.locator("#timer")).toHaveText(time);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();

  await page.setViewportSize({ width: 390, height: 844 });
  await inspectViewport(390, 844);
  await page.setViewportSize({ width: 740, height: 390 });
  await inspectViewport(740, 390);
  await page.getByRole("button", { name: "回到俯视", exact: true }).click();
  await expect(road).toHaveAttribute("data-camera", "map");
  await inspectViewport(740, 390);
});

test("Xbox 菜单键可在驾驶中开关任务手册", async ({ page }) => {
  await page.goto("http://localhost/#manual");
  await page.evaluate(() => {
    window.trainingMenu = Array.from({ length: 17 }, () => ({ value: 0 }));
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          id: "Xbox Test Controller",
          connected: true,
          index: 0,
          mapping: "standard",
          axes: [0, 0, 0, 0],
          buttons: window.trainingMenu,
        },
      ],
    });
  });
  const pressMenu = async (value) => {
    await page.evaluate((v) => {
      window.trainingMenu[9].value = v;
      return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }, value);
  };
  const book = page.getByRole("region", { name: "训练任务手册" });
  await pressMenu(1);
  await expect(book).toBeVisible();
  await pressMenu(0);
  await expect(book).toBeVisible();
  await pressMenu(1);
  await expect(book).toBeHidden();
});

test("自由驾驶倒车时三面镜都能追踪边线，窄屏不滚动", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  const start = new Date("2026-01-01T00:00:00Z");
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 1000));
  await page.goto("http://localhost/#free");
  await page.getByRole("button", { name: "进驾驶舱", exact: true }).click();
  await page.clock.runFor(100);
  const road = page.locator("#road");
  await expect(road).toHaveAttribute("aria-label", /三面实时后视镜/);
  await expect.poll(() => road.evaluate((el) => el.width)).toBeGreaterThan(1200);

  const { width, height } = await road.evaluate((canvas) => ({
    width: canvas.width,
    height: canvas.height,
  }));
  const scale = height / 560;
  const mirrors = panoramaMirrors(width / scale);
  const boundaryRow = (rect) =>
    road.evaluate(
      (canvas, { rect, scale }) => {
        // Read the ground inside the glass: ignore the artwork, housing and car edge.
        const left = Math.ceil((rect.x + rect.w * 0.18) * scale);
        const top = Math.ceil((rect.y + rect.h * 0.39) * scale);
        const w = Math.floor(rect.w * 0.64 * scale);
        const h = Math.floor(rect.h * 0.54 * scale);
        const { data } = canvas.getContext("2d").getImageData(left, top, w, h);
        const rows = [];
        for (let i = 0; i < data.length; i += 4) {
          // Pale green boundary paint (#afc9b9); other lane stripes have different colors.
          if (data[i] === 175 && data[i + 1] === 201 && data[i + 2] === 185) {
            rows.push(top + Math.floor(i / (4 * w)));
          }
        }
        return rows.length > 8 ? rows[Math.floor(rows.length / 2)] : null;
      },
      { rect, scale },
    );

  await page.keyboard.press("e");
  await page.clock.runFor(34);
  await expect(page.locator("#gear")).toHaveText("R");
  const before = {};
  for (const [name, rect] of Object.entries(mirrors)) {
    before[name] = await boundaryRow(rect);
    expect(before[name], `${name}: boundary visible before reversing`).not.toBeNull();
  }

  // Reverse straight toward the same known line. Simulate a fixed interval rather than
  // sampling a steering maneuver at whichever frame happens to arrive on CI.
  await page.keyboard.down("w");
  try {
    await page.clock.runFor(1300);
    await expect(page.locator("#speed")).not.toHaveText("00");
    for (const [name, rect] of Object.entries(mirrors)) {
      const after = await boundaryRow(rect);
      expect(after, `${name}: boundary visible after reversing`).not.toBeNull();
      expect(
        after - before[name],
        `${name}: boundary moves down as it gets closer`,
      ).toBeGreaterThan(2 * scale);
    }
  } finally {
    await page.keyboard.up("w");
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(road).toHaveAttribute("aria-label", /三面实时后视镜/);
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([390, 844]);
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
  await expect(page.locator("#modeTitle")).toHaveText("场地 03 / 倒车入库");
  await expect(page).toHaveURL(/#practice$/);
});

test("390px 窄屏各主要入口没有横向溢出", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const nav = page.getByRole("navigation", { name: "主导航" });
  const assertWidth = async () => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      390,
    );
  };
  await assertWidth();
  await nav.getByRole("button", { name: "训练选关", exact: true }).click();
  await assertWidth();
  await page.getByRole("button", { name: "返回首页" }).click();
  await nav.getByRole("button", { name: "模拟考试", exact: true }).click();
  await assertWidth();
  await nav.getByRole("button", { name: "车辆实验室", exact: true }).click();
  await assertWidth();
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
  await page.getByRole("button", { name: "手动挡起步", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：手动挡起步", exact: true }).click();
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

test("失败回放定位首次接触，可拖动，重练回到原起点", async ({ page }) => {
  await openParking(page);
  await page.getByRole("button", { name: "对正起步" }).click();
  await page.keyboard.down("w");
  await expect(page.locator("#hits")).not.toHaveText("0", { timeout: 10000 });
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  const replay = page.getByRole("dialog", { name: "失败回放" });
  await expect(replay.getByText(/首个记录点：碰线或越界/)).toBeVisible();
  const slider = replay.getByRole("slider", { name: "回放进度" });
  await expect(slider).not.toHaveValue("0");
  await slider.press("Home");
  await expect(slider).toHaveValue("0");
  await slider.press("ArrowRight");
  await expect(slider).toHaveValue("1");
  await replay.getByRole("button", { name: "跳到标记" }).click();
  await expect(slider).not.toHaveValue("0");
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("D");
  await replay.getByRole("button", { name: "重练本项" }).click();
  await expect(replay).toBeHidden();
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#hits")).toHaveText("0");
  await expect(page.locator("#hint")).toHaveText(/车头已朝外对正/);
});

test("考试回放不能重开当前考站，结算后可回放并进入单项训练", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "模拟考试", exact: true }).click();
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  const replay = page.getByRole("dialog", { name: "失败回放" });
  await expect(replay.getByText(/圆圈标记结算位置/)).toBeVisible();
  await expect(replay.getByRole("button", { name: "重练本项" })).toBeHidden();
  const bounds = await replay.boundingBox();
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
  await page.keyboard.press("Escape");
  await expect(replay).toBeHidden();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: i === 4 ? "查看总成绩" : "下一项" }).click();
    if (i < 4) await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
  }
  await expect(page.locator("#examTitle")).toHaveText("考试结算 · 0 / 5 项通过");
  await page.getByRole("button", { name: "看倒车入库失败回放" }).click();
  await replay.getByRole("button", { name: "重练本项" }).click();
  await expect(page).toHaveURL(/#practice$/);
  await expect(page.locator("#examRibbon")).toBeHidden();
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "模拟考试" })
    .click();
  await expect(page.locator("#examTitle")).toHaveText("考试结算 · 0 / 5 项通过");
});

test("侧方教学按需加载真实 3D，原车继续驾驶并可切回驾驶舱", async ({ page }) => {
  const requested = [];
  page.on("request", (request) => {
    if (/\/side-scene-.*\.js$/.test(request.url())) requested.push(request.url());
  });
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  const original = page.locator("#road");
  await expect(original).toHaveAttribute("aria-label", /驾驶舱/);
  expect(requested).toHaveLength(0);
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");

  const toggle = page.getByRole("button", { name: "3D 外部视角", exact: true });
  const surface = page.getByRole("img", { name: /侧方停车 3D 外部视角/ });
  await toggle.click();
  await expect(surface).toBeVisible({ timeout: 15000 });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await expect(original).toBeHidden();
  await expect(page.locator("#gear")).toHaveText("R");
  expect(requested).toHaveLength(1);
  const before = await surface.screenshot({ timeout: 15000 });
  await page.keyboard.down("w");
  await expect(page.locator("#speed")).not.toHaveText("00");
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.keyboard.up("s");
  const after = await surface.screenshot({ timeout: 15000 });
  expect(after.equals(before)).toBe(false);
  await page.getByRole("button", { name: "返回驾驶舱", exact: true }).click();
  await expect(original).toBeVisible();
  await expect(surface).toHaveCount(0);
  await expect(page.locator("#gear")).toHaveText("R");
  await expect(page.locator("#timer")).not.toHaveText("0.0");
  await toggle.click();
  await expect(surface).toBeVisible();
  await surface.evaluate((canvas) => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.getByText(/3D 连接中断/)).toBeVisible();
  await expect(original).toBeVisible();
  await expect(page.locator("#gear")).toHaveText("R");
  await toggle.click();
  await expect(surface).toBeVisible();
  await page.getByRole("button", { name: "挑战", exact: true }).click();
  await expect(toggle).toBeHidden();
  await expect(page.getByRole("button", { name: "挑战 · 驾驶舱" })).toBeDisabled();
});

test("侧方 3D 驾驶舱的三面镜独立更新，可原位回退到 2D", async ({ page }) => {
  await page.setViewportSize({ width: 1080, height: 760 });
  await page.goto("http://localhost/#side");
  const original = page.locator("#road");
  const cockpit = page.getByRole("img", { name: /侧方停车 3D 驾驶舱/ });
  const toggle = page.getByRole("button", { name: "3D 驾驶舱", exact: true });
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.evaluate(() => {
    const pad = {
      id: "Xbox Cockpit Test Controller",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    window.cockpitPad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [pad],
    });
    pad.buttons[5].value = 1;
  });

  await expect(cockpit).toBeVisible({ timeout: 15000 });
  await expect(toggle).toHaveAttribute("aria-pressed", "true");
  await page.evaluate(() => (window.cockpitPad.buttons[5].value = 0));
  await expect(page.locator("#gear")).toHaveText("R");
  await expect(original).toBeHidden();

  const bounds = await cockpit.boundingBox();
  const crops = [
    ["left", 0.14, 0.64],
    ["center", 0.5, 0.11],
    ["right", 0.86, 0.64],
  ];
  const capture = (x, y) =>
    page.screenshot({
      clip: {
        x: Math.round(bounds.x + bounds.width * x - 33),
        y: Math.round(bounds.y + bounds.height * y - 19),
        width: 66,
        height: 38,
      },
      timeout: 12000,
    });
  const before = [];
  for (const [, x, y] of crops) before.push(await capture(x, y));
  await page.keyboard.down("w");
  try {
    await expect
      .poll(async () => Number((await page.locator("#timer").innerText()).match(/[\d.]+/)?.[0]))
      .toBeGreaterThan(0.95);
  } finally {
    await page.keyboard.up("w");
  }
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.keyboard.up("s");
  for (const [i, [name, x, y]] of crops.entries()) {
    expect((await capture(x, y)).equals(before[i]), `${name} mirror updates after reversing`).toBe(
      false,
    );
  }

  await page.setViewportSize({ width: 740, height: 390 });
  await expect(cockpit).toBeVisible();
  const short = await cockpit.boundingBox();
  expect(short.x).toBe(0);
  expect(short.width).toBe(740);
  expect(short.y + short.height).toBeLessThanOrEqual(390);
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([740, 390]);

  await cockpit.evaluate((canvas) => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(page.getByText(/3D 连接中断/)).toBeVisible();
  await expect(original).toBeVisible();
  await expect(original).toHaveAttribute("data-camera", "cockpit");
  await expect(page.locator("#gear")).toHaveText("R");
});

test("窄屏无 WebGL 2 时保留原驾驶舱和挡位，考试不提供 3D 外部视角", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return kind === "webgl2" ? null : native.call(this, kind, options);
    };
  });
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  const toggle = page.getByRole("button", { name: "3D 驾驶舱", exact: true });
  await toggle.click();
  await expect(page.getByText(/当前浏览器无法启用 3D/)).toBeVisible();
  await expect(page.locator("#road")).toBeVisible();
  await expect(page.locator("#gear")).toHaveText("R");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page
    .getByRole("navigation", { name: "主导航" })
    .getByRole("button", { name: "模拟考试", exact: true })
    .click();
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
  await page.getByRole("button", { name: "下一项" }).click();
  await expect(page.locator("#examProgress")).toHaveText(/2 \/ 5.*侧方停车/);
  await expect(toggle).toBeHidden();
});

test("侧方失败时驾驶舱和真实 3D 同步回放，跳帧没有改变原训练", async ({ page }) => {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await page.keyboard.press("e");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await expect(page.locator("#hits")).toHaveText("1", { timeout: 12000 });
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "失败回放" });
  const cockpit = dialog.getByRole("img", { name: /3D 驾驶舱回放/ });
  const outside = dialog.getByRole("img", { name: /3D 外部回放/ });
  await expect(cockpit).toBeVisible();
  await expect(outside).toBeVisible({ timeout: 15000 });
  await expect(dialog.getByText(/首个记录点：碰到前车/)).toBeVisible();
  await expect(dialog.getByText(/右后视镜找前车后角/)).toBeVisible();
  const [a, b] = await Promise.all([cockpit.boundingBox(), outside.boundingBox()]);
  expect(Math.abs(a.y - b.y)).toBeLessThan(4);
  expect(b.x).toBeGreaterThan(a.x + a.width - 1);
  const slider = dialog.getByRole("slider", { name: "回放进度" });
  const final = await slider.inputValue();
  const endCab = await cockpit.screenshot();
  const end3D = await outside.screenshot();
  await dialog.getByRole("button", { name: "标记前 1 秒" }).click();
  expect(Number(await slider.inputValue())).toBeLessThan(Number(final));
  expect((await cockpit.screenshot()).equals(endCab)).toBe(false);
  expect((await outside.screenshot()).equals(end3D)).toBe(false);
  await dialog.getByRole("button", { name: "跳到标记" }).click();
  await expect(slider).toHaveValue(final);
  expect((await cockpit.screenshot()).equals(endCab)).toBe(true);
  await outside.evaluate((canvas) => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(dialog.getByText(/已切到同一帧的俯视轨迹/)).toBeVisible();
  await expect(slider).toHaveValue(final);
  await cockpit.evaluate((canvas) => canvas.dispatchEvent(new Event("webglcontextlost")));
  await expect(dialog.getByText(/已保留同一帧的 2D 三面镜/)).toBeVisible();
  await expect(dialog.locator("#replay-cockpit")).toBeVisible();
  await expect(slider).toHaveValue(final);
  await dialog.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(outside).toHaveCount(0);
  await expect(page.locator("#gear")).toHaveText("R");
  await expect(page.locator("#hits")).toHaveText("1");
});

test("窄屏单键换同一帧，无 WebGL 时保持驾驶舱和俯视对照", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => {
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, options) {
      return kind === "webgl2" ? null : native.call(this, kind, options);
    };
  });
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "失败回放" });
  const cockpit = dialog.getByRole("img", { name: /驾驶舱回放/ });
  await expect(cockpit).toBeVisible();
  const slider = dialog.getByRole("slider", { name: "回放进度" });
  const value = await slider.inputValue();
  await dialog.getByRole("button", { name: "外部视角", exact: true }).click();
  await expect(dialog.getByText(/已用俯视轨迹对照/)).toBeVisible();
  await expect(dialog.locator("#replay-map")).toBeVisible();
  await expect(cockpit).toBeHidden();
  await expect(slider).toHaveValue(value);
  await dialog.getByRole("button", { name: "驾驶舱", exact: true }).click();
  await expect(cockpit).toBeVisible();
  await expect(slider).toHaveValue(value);
  const bounds = await dialog.boundingBox();
  expect(bounds.x + bounds.width).toBeLessThanOrEqual(390);
});

test("从侧方失败进入目标重练，用同一套驾驶输入达成目标", async ({ page }) => {
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  await page.keyboard.press("e");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await expect(page.locator("#hits")).toHaveText("1", { timeout: 12000 });
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  const replay = page.getByRole("dialog", { name: "失败回放" });
  await expect(replay.getByRole("heading", { name: "绕开前车后角" })).toBeVisible();
  await replay.getByRole("button", { name: "开始目标重练" }).click();
  const goal = page.getByRole("region", { name: "绕开前车后角" });
  const status = goal.getByRole("status");
  await expect(goal).toBeVisible();
  await expect(page.locator("#hits")).toHaveText("0");
  await expect(page.locator("#report")).toBeHidden();
  await expect(status).toHaveText(/开始练习/);

  // The real simulation consumes a standard Xbox-style input sample here.
  await page.evaluate(() => {
    window.drillTestPad = {
      id: "Xbox Test Controller",
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [window.drillTestPad],
    });
  });
  await page.keyboard.press("e");
  await page.evaluate(() => {
    window.drillTestPad.axes[0] = 0.648;
    window.drillTestPad.buttons[7].value = 0.7;
  });
  await expect(goal.getByRole("listitem").filter({ hasText: "倒出了入位斜角" })).toHaveText(
    /倒出了入位斜角已达成/,
    { timeout: 12000 },
  );
  await expect(status).toHaveText(/开始练习/);
  await page.evaluate(() => {
    window.drillTestPad.axes[0] = 0;
    window.drillTestPad.buttons[7].value = 0;
    window.drillTestPad.buttons[6].value = 1;
  });
  await expect(status).toHaveText(/本次目标已达成/);
  await expect(page.locator("#report")).toBeHidden();
  await goal.getByRole("button", { name: "重来这段" }).click();
  await expect(status).toHaveText(/开始练习/);
  await expect(page.locator("#gear")).toHaveText("D");
  await expect(goal.getByRole("listitem").filter({ hasText: "倒出了入位斜角" })).toHaveText(
    /倒出了入位斜角待完成/,
  );
  await page.evaluate(() => {
    window.drillTestPad.buttons[6].value = 0;
  });
  await page.keyboard.press("e");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await expect(status).toHaveText(/碰到前车。本次目标未达成/, { timeout: 12000 });
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await goal.getByRole("button", { name: "退出目标" }).click();
  await expect(goal).toBeHidden();
  await expect(page.locator("#gear")).toHaveText("R");
  await expect(page.locator("#hits")).toHaveText("1");
});

test("窄屏保留普通重练，挑战不显示目标重练推荐", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "训练选关", exact: true }).click();
  await page.getByRole("button", { name: "侧方停车", exact: true }).click();
  await page.getByRole("button", { name: "开始训练：侧方停车", exact: true }).click();
  const replay = page.getByRole("dialog", { name: "失败回放" });
  const submit = page.getByRole("button", { name: "交卷", exact: true });
  const view = page.getByRole("button", { name: "看失败回放", exact: true });
  await submit.click();
  await view.click();
  await expect(replay.getByRole("heading", { name: "让车尾入框" })).toBeVisible();
  await replay.getByRole("button", { name: "重练本项", exact: true }).click();
  await expect(page.locator("#sideDrillStrip")).toBeHidden();
  await page.getByRole("button", { name: "挑战", exact: true }).click();
  await submit.click();
  await view.click();
  await expect(replay.getByRole("button", { name: "开始目标重练" })).toBeHidden();
  await expect(replay.locator("#replay-map")).toBeVisible();
});

test("使用中的手柄断连暂停，重连须回中且不重置本轮", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openParking(page);
  await page.evaluate(() => {
    const pad = {
      id: "Xbox Test Controller",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    window.releasePad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => (pad.connected ? [pad] : [null]),
    });
  });
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.evaluate(() => {
    window.releasePad.buttons[7].value = 0.75;
  });
  await expect(page.locator("#speed")).not.toHaveText("00");
  await page.evaluate(() => {
    window.releasePad.connected = false;
  });
  const recovery = page.getByRole("region", { name: "手柄中断，当前驾驶已暂停" });
  const resume = recovery.getByRole("button", { name: "用手柄继续" });
  await expect(recovery).toBeVisible();
  const time = await page.locator("#timer").textContent();
  const speed = await page.locator("#speed").textContent();
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await expect(resume).toBeDisabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  await page.evaluate(() => {
    window.releasePad.connected = true;
  });
  await expect(recovery.getByText(/请松开扳机/)).toBeVisible();
  await expect(resume).toBeDisabled();
  await expect(page.locator("#timer")).toHaveText(time);
  await expect(page.locator("#speed")).toHaveText(speed);
  await page.evaluate(() => {
    window.releasePad.buttons[7].value = 0;
  });
  await expect(resume).toBeEnabled();
  await resume.click();
  await expect(recovery).toBeHidden();
  await expect(page.locator("#gear")).toHaveText("R");
  await page.evaluate(() => {
    window.releasePad.connected = false;
  });
  await expect(recovery).toBeVisible();
  await page.evaluate(() => {
    window.releasePad.connected = true;
    window.releasePad.buttons[2].value = 1;
  });
  await recovery.getByRole("button", { name: "用键盘继续" }).click();
  await expect(recovery).toBeHidden();
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.keyboard.up("s");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.evaluate(() => {
    window.releasePad.buttons[2].value = 0;
  });
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("D");
});

test("发布验收主流程：训练、考试、复盘、重练后可直接回同一份成绩", async ({ page }) => {
  const nav = page.getByRole("navigation", { name: "主导航" });
  await openParking(page);
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "重练本项" }).click();
  await expect(page.locator("#report")).toBeHidden();
  await nav.getByRole("button", { name: "模拟考试", exact: true }).click();
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  for (let i = 0; i < 5; i++) {
    await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
    await page.getByRole("button", { name: i === 4 ? "查看总成绩" : "下一项" }).click();
  }
  const scores = await page.locator("#examList").innerText();
  await page.getByRole("button", { name: "看侧方停车失败回放" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "重练本项" }).click();
  await expect(page).toHaveURL(/#side$/);
  await expect(page.getByText(/不会改动刚才的考试成绩/)).toBeVisible();
  await expect(page.locator("#examRibbon")).toBeHidden();
  await page.getByRole("button", { name: "返回本轮成绩" }).click();
  await expect(page).toHaveURL(/#exam$/);
  expect(await page.locator("#examList").innerText()).toBe(scores);
  await expect(page.getByRole("button", { name: "返回本轮成绩" })).toBeHidden();
});

test("任务手册与手柄恢复分别保持暂停，短横屏不需要滚动", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 390 });
  await page.goto("http://localhost/#side");
  await page.evaluate(() => {
    const pad = {
      id: "Xbox Cockpit Recovery",
      index: 0,
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    window.cockpitRecoveryPad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => (pad.connected ? [pad] : [null]),
    });
  });
  const button = (i, value) =>
    page.evaluate(([i, value]) => (window.cockpitRecoveryPad.buttons[i].value = value), [i, value]);
  const connected = (value) =>
    page.evaluate((value) => (window.cockpitRecoveryPad.connected = value), value);
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await button(7, 0.75);
  await expect(page.locator("#speed")).not.toHaveText("00");
  const handbook = page.getByRole("region", { name: "训练任务手册" });
  await button(9, 1);
  await expect(handbook).toBeVisible();
  await button(9, 0);
  // Keep RT held through the disconnect and reconnect.
  await connected(false);
  const recovery = page.getByRole("region", { name: "手柄中断，当前驾驶已暂停" });
  const resume = recovery.getByRole("button", { name: "用手柄继续" });
  await expect(recovery).toBeVisible();
  const timer = page.locator("#timer");
  const speed = page.locator("#speed");
  const time = await timer.innerText();
  const velocity = await speed.innerText();
  const canvas = page.locator("#road");
  const snapshot = () => canvas.evaluate((el) => el.toDataURL());
  const stopped = await snapshot();
  await connected(true);
  await expect(recovery.getByText(/请松开扳机/)).toBeVisible();
  await expect(resume).toBeDisabled();
  await expect(handbook).toBeVisible();
  await handbook.getByRole("button", { name: "关闭", exact: true }).click();
  await expect(handbook).toBeHidden();
  await expect(recovery.getByRole("heading")).toBeFocused();
  await expect(resume).toBeDisabled();
  await expect(recovery.getByRole("button", { name: "用键盘继续" })).toBeInViewport({ ratio: 1 });
  await expect(resume).toBeInViewport({ ratio: 1 });
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
      window.scrollY,
    ]),
  ).toEqual([740, 390, 0]);
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await button(7, 0);
  await expect(resume).toBeEnabled();
  await expect(recovery).toBeVisible();
  await expect(timer).toHaveText(time);
  await expect(speed).toHaveText(velocity);
  expect(await snapshot()).toBe(stopped);
  await resume.click();
  await expect(recovery).toBeHidden();
  await button(7, 0.75);
  await expect(timer).not.toHaveText(time);
  await expect(page.locator("#gear")).toHaveText("R");
});
