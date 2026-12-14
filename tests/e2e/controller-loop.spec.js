import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

async function launch(page, route, compact = false) {
  const root = resolve("dist");
  if (compact) await page.setViewportSize({ width: 740, height: 390 });
  await page.route("http://localhost/**", async (r) => {
    const path = new URL(r.request().url()).pathname;
    const asset = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(root + sep)) return r.abort();
    return r.fulfill({ path: asset });
  });
  await page.addInitScript(() => {
    const pad = {
      index: 0,
      id: "Xbox Controller Playtest",
      connected: true,
      mapping: "standard",
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ value: 0 })),
    };
    window.loopPad = pad;
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => (pad.connected ? [pad] : [null]),
    });
  });
  await page.goto("http://localhost/#" + route);
  if (route !== "exam" && route !== "catalog") await expect(page.locator("#road")).toBeVisible();
  const set = (index, value) =>
    page.evaluate(
      async ([i, n]) => {
        window.loopPad.buttons[i].value = n;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      },
      [index, value],
    );
  await set(0, 0);
  return {
    set,
    axis: async (index, value) =>
      page.evaluate(
        async ([i, n]) => {
          window.loopPad.axes[i] = n;
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        },
        [index, value],
      ),
    tap: async (index) => {
      await set(index, 1);
      await set(index, 0);
    },
    connected: (connected) =>
      page.evaluate((value) => {
        window.loopPad.connected = value;
      }, connected),
  };
}
const button = (page, name) => page.getByRole("button", { name, exact: true });

test("单项交卷后只用手柄打开回放、返回焦点并重练，不透传本次 A", async ({ page }) => {
  const pad = await launch(page, "practice", true);
  const replay = button(page, "看失败回放");
  await pad.set(0, 1);
  await expect(replay).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();
  await pad.set(0, 0);
  await expect(replay).toBeFocused();
  await expect(replay).toBeInViewport({ ratio: 1 });
  await pad.tap(0);
  await expect(page.getByRole("dialog")).toBeVisible();
  await pad.tap(1);
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(replay).toBeFocused();
  await pad.tap(15);
  await expect(button(page, "重练本项")).toBeFocused();
  await pad.tap(0);
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#gear")).toHaveText("D");
  await pad.tap(0);
  await expect(replay).toBeVisible();
  await pad.tap(1);
  await expect(page).toHaveURL(/#catalog$/);
});

test("按住 RT 重连仍暂停，回中后的新 A 确认才恢复且不交卷", async ({ page }) => {
  const pad = await launch(page, "practice", true);
  await pad.tap(2);
  await expect(page.locator("#gear")).toHaveText("R");
  await pad.set(7, 0.7);
  await expect(page.locator("#speed")).not.toHaveText("00");
  await pad.connected(false);
  const recovery = page.getByRole("region", { name: /手柄中断/ });
  const resume = button(page, "用手柄继续");
  await expect(recovery).toBeVisible();
  const time = await page.locator("#timer").innerText();
  const pose = await page.locator("#road").evaluate((canvas) => canvas.toDataURL());
  await pad.connected(true);
  await expect(recovery.getByText(/请松开扳机/)).toBeVisible();
  await expect(resume).toBeDisabled();
  await pad.set(0, 1);
  await pad.set(7, 0);
  await expect(recovery).toBeVisible();
  await pad.set(0, 0);
  await expect(resume).toBeEnabled();
  await expect(resume).toBeInViewport({ ratio: 1 });
  await expect(recovery).toBeVisible();
  await expect(page.locator("#timer")).toHaveText(time);
  expect(await page.locator("#road").evaluate((canvas) => canvas.toDataURL())).toBe(pose);
  await pad.tap(0);
  await expect(recovery).toBeHidden();
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#gear")).toHaveText("R");
});

test("从考试入口到成绩回放、重练和返回均无需鼠标", async ({ page }) => {
  test.setTimeout(60000);
  const pad = await launch(page, "exam", true);
  await pad.tap(13);
  await expect(button(page, "开始模拟考试")).toBeFocused();
  await pad.tap(0);
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator("#examProgress")).toHaveText(new RegExp(i + " / 5"));
    const end = button(page, "结束本项（记未完成）");
    await expect(page.locator("#endStation")).toBeEnabled();
    await pad.tap(12);
    await expect(page.getByRole("dialog", { name: "已暂停" })).toBeVisible();
    await expect(end).toBeFocused();
    await pad.tap(0);
    const next = button(page, i === 5 ? "查看总成绩" : "下一项");
    await expect(next).toBeFocused();
    await pad.tap(0);
  }
  const scores = await page.locator("#examList").innerText();
  await pad.tap(13);
  await expect(button(page, "看倒车入库失败回放")).toBeFocused();
  await pad.tap(0);
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  const retry = dialog.getByRole("button", { name: "重练本项" });
  for (let i = 0; i < 6 && !(await retry.evaluate((el) => el === document.activeElement)); i++)
    await pad.tap(12);
  await expect(retry).toBeFocused();
  await pad.tap(0);
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/#practice$/);
  await pad.tap(12);
  await expect(button(page, "返回本轮成绩")).toBeFocused();
  await pad.tap(0);
  await expect(page).toHaveURL(/#exam$/);
  expect(await page.locator("#examList").innerText()).toBe(scores);
});

test("挡位提示不会回退到旧动作，碰车提示持续到本轮结果", async ({ page }) => {
  test.setTimeout(45000);
  await launch(page, "practice", true);
  await page.keyboard.press("e");
  await expect(page.locator("#hint")).toHaveText(/已挂 R 挡.*低速倒车/);
  await page.goto("http://localhost/#side");
  await expect(page.locator("#road")).toHaveAttribute("aria-label", /侧方停车/);
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await page.keyboard.down("d");
  await expect(page.locator("#hint")).toHaveText(/碰到前车.*先刹停/, { timeout: 15000 });
  await page.keyboard.up("d");
  await page.keyboard.up("w");
  await expect(page.locator("#hint")).toHaveText(/碰到前车.*先刹停/);
  await page.keyboard.press("i");
  await page
    .getByRole("dialog", { name: "已暂停" })
    .getByRole("button", { name: "交卷", exact: true })
    .click();
  await expect(page.locator("#report")).toContainText("碰到前车");
  await expect(page.locator("#hint")).toBeHidden();
});

test("侧方样板用手柄完成选关、暂停、交卷、标记复盘与重练", async ({ page }) => {
  test.setTimeout(70000);
  const pad = await launch(page, "catalog", true);
  await pad.tap(13);
  await expect(button(page, "侧方停车")).toBeFocused();
  await pad.tap(0);
  await expect(page).toHaveURL(/#side$/);
  const cockpit = page.locator("#road");
  await expect(cockpit).toHaveAttribute("data-camera", "cockpit");
  const viewport = await cockpit.boundingBox();
  expect(viewport).toEqual({ x: 0, y: 0, width: 740, height: 390 });
  await expect(page.locator(".driving-bar")).toHaveCount(0);
  await expect(page.locator("#drive .controls")).toBeHidden();

  await pad.tap(2); // X: reverse
  const gear = page.locator("#gear");
  const timer = page.locator("#timer");
  await expect(gear).toHaveText("R");
  await pad.tap(9); // Menu
  const pause = page.getByRole("dialog", { name: "已暂停" });
  await expect(pause).toBeVisible();
  await expect(pause.getByRole("button", { name: "继续驾驶" })).toBeFocused();
  const time = await timer.innerText();
  await pad.set(7, 1); // holding throttle through resume cannot move the car
  await pad.axis(1, 1);
  await expect(pause.getByRole("button", { name: "交卷" })).toBeFocused();
  await pad.axis(1, 0);
  await pad.tap(1); // B
  await expect(pause).toBeHidden();
  await expect(timer).toHaveText(time);
  await expect(gear).toHaveText("R");
  await expect(page.locator("#report")).toBeHidden();
  await pad.set(7, 0);

  await pad.tap(5); // RB: same 3D scene, top camera for the deliberate contact
  await expect(cockpit).toHaveAttribute("data-camera", "overview");
  await pad.axis(0, 1);
  await pad.set(7, 1);
  await expect(page.locator("#hits")).toHaveText("1", { timeout: 15000 });
  await pad.set(7, 0);
  await pad.axis(0, 0);
  await pad.set(6, 1);
  await expect(page.locator("#speed")).toHaveText("00");
  await pad.set(6, 0);
  await pad.tap(0);
  const replayButton = button(page, "看失败回放");
  await expect(replayButton).toBeFocused();
  await pad.tap(0);
  const replay = page.getByRole("dialog", { name: "失败回放" });
  await expect(replay.getByText(/首个记录点：碰到前车/)).toBeVisible();
  const slider = replay.getByRole("slider");
  const finalFrame = Number(await slider.inputValue());
  await pad.tap(4); // LB: go before the marker
  expect(Number(await slider.inputValue())).toBeLessThan(finalFrame);
  await pad.tap(5); // RB: exact marker
  await expect(slider).toHaveValue(String(finalFrame));
  await pad.tap(1);
  await expect(replay).toBeHidden();
  await expect(replayButton).toBeFocused();
  await pad.tap(15);
  await expect(button(page, "重练本项")).toBeFocused();
  await pad.tap(0);
  await expect(page.locator("#report")).toBeHidden();
  await expect(page.locator("#hits")).toHaveText("0");
  await expect(gear).toHaveText("D");
  expect(await page.evaluate(() => [document.documentElement.scrollHeight, scrollY])).toEqual([
    390, 0,
  ]);
});
