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
  await page.getByRole("button", { name: "倒车入库", exact: true }).click();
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
  for (let n = 0; n < 5; n++) {
    await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
    await expect(page.locator("#report")).toHaveText("本项未完成。");
    await page.getByRole("button", { name: n === 4 ? "查看总成绩" : "下一项" }).click();
  }
  await expect(page.locator("#examTitle")).toHaveText("考试结算 · 0 / 5 项通过");
  await expect(page.locator("#examList li")).toHaveCount(5);
});
