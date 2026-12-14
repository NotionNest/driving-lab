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
    // These tests assert view/control ownership, independent of the GPU.
    const native = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return kind === "webgl2" ? null : native.call(this, kind, ...args);
    };
  });
  await page.goto("http://localhost/#" + route);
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
  const pad = await launch(page, "exam");
  await pad.tap(13);
  await expect(button(page, "开始模拟考试")).toBeFocused();
  await pad.tap(0);
  for (let i = 1; i <= 5; i++) {
    await expect(page.locator("#examProgress")).toHaveText(new RegExp(i + " / 5"));
    await pad.tap(12);
    await expect(button(page, "结束本项（记未完成）")).toBeFocused();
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
  await launch(page, "practice");
  await page.clock.install();
  await page.keyboard.press("e");
  await page.clock.runFor(2550);
  await expect(page.locator("#hint")).toHaveText(/已挂 R 挡.*低速倒车/);
  await page.goto("http://localhost/#side");
  await page.clock.runFor(100);
  await page.keyboard.press("e");
  await page.keyboard.down("w");
  await page.keyboard.down("d");
  await page.clock.runFor(3000);
  await page.keyboard.up("d");
  await page.keyboard.up("w");
  await page.clock.runFor(200);
  await expect(page.locator("#hint")).toHaveText(/碰到前车.*先刹停/);
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await page.clock.runFor(50);
  await expect(page.locator("#report")).toContainText("碰到前车");
  await expect(page.locator("#hint")).toBeHidden();
});
