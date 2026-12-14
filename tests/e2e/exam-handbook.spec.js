import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";
import { choosePause } from "./pause-controls.js";

test("成绩册用键盘和手柄打开对应回放，关闭后保持单项入口与原成绩", async ({ page }) => {
  test.setTimeout(60000);
  const dist = resolve("dist");
  await page.route("http://localhost/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
  await page.setViewportSize({ width: 790, height: 760 });
  await page.goto("http://localhost/#exam");
  await expect(page.getByRole("heading", { name: "五项模拟考试" })).toBeVisible();
  await expect(page.locator("#examScreen")).toHaveCSS("background-image", /linear-gradient/);
  await page.getByRole("heading", { name: "五项模拟考试" }).focus();
  await page.keyboard.press("ArrowDown");
  const start = page.getByRole("button", { name: "开始模拟考试" });
  await expect(start).toBeFocused();
  await page.keyboard.press("Enter");
  for (let n = 0; n < 5; n++) {
    await expect(page.locator("#road")).toBeVisible();
    await choosePause(page, "结束本项（记未完成）");
    await page.getByRole("button", { name: n === 4 ? "查看总成绩" : "下一项" }).click();
  }
  const title = page.locator("#examTitle");
  await expect(title).toHaveText("考试结算 · 0 / 5 项通过");
  await expect(title).toBeFocused();
  await page.keyboard.press("ArrowDown");
  const first = page.getByRole("button", { name: "看倒车入库失败回放" });
  await expect(first).toBeFocused();
  const pad = await page.evaluateHandle(() => {
    const buttons = Array.from({ length: 17 }, () => ({ value: 0, pressed: false }));
    Object.defineProperty(navigator, "getGamepads", {
      configurable: true,
      value: () => [
        {
          index: 0,
          id: "test pad",
          connected: true,
          mapping: "standard",
          axes: [0, 0, 0, 0],
          buttons,
        },
      ],
    });
    return buttons;
  });
  const set = async (index, value) => {
    await pad.evaluate(
      async (buttons, point) => {
        buttons[point.index].value = point.value;
        buttons[point.index].pressed = point.value === 1;
        await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      },
      { index, value },
    );
  };
  await set(13, 0);
  await set(13, 1);
  await expect(page.getByRole("button", { name: "重练倒车入库" })).toBeFocused();
  await set(13, 0);
  await set(13, 1);
  await set(13, 0);
  const side = page.getByRole("button", { name: "看侧方停车失败回放" });
  await expect(side).toBeFocused();
  await set(0, 1);
  await set(0, 0);
  const review = page.getByRole("dialog", { name: "失败回放" });
  await expect(review.getByRole("region", { name: "侧方停车同帧对照" })).toBeVisible();
  // Unfinished test run records the result position rather than fabricating an incident.
  await expect(review.locator(".replay-detail")).toHaveAttribute("data-marker", "result");
  await set(1, 1);
  await set(1, 0);
  await expect(review).toBeHidden();
  await expect(side).toBeFocused();
  const marks = await page.locator("#examList").innerText();
  await page.getByRole("button", { name: "重练侧方停车" }).click();
  await page.getByRole("button", { name: "返回本轮成绩" }).click();
  expect(await page.locator("#examList").innerText()).toBe(marks);
});
