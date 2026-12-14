import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";
import { choosePause } from "./pause-controls.js";

const dist = resolve("dist");
test.beforeEach(async ({ page }) => {
  await page.route("http://localhost/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
});

test("七个训练场默认 Three.js，只有一个驾驶舱入口", async ({ page }) => {
  test.setTimeout(100000);
  await page.setViewportSize({ width: 960, height: 660 });
  const courses = [
    ["free", "自由驾驶"],
    ["manual", "手动挡起步"],
    ["practice", "倒车入库"],
    ["side", "侧方停车"],
    ["hill", "坡道起步"],
    ["curve", "曲线行驶"],
    ["corner", "直角转弯"],
  ];
  for (const [course, name] of courses) {
    await page.goto("http://localhost/#" + course);
    const cab = page.getByRole("img", { name: name + " 3D 驾驶舱：前方视野与三面实时后视镜" });
    await expect(cab).toBeVisible();
    await expect(cab).toHaveAttribute("data-look", "0.0");
    await expect.poll(() => cab.boundingBox()).toEqual({ x: 0, y: 0, width: 960, height: 660 });
    await expect(page.locator(".driving-bar")).toHaveCount(0);
    const canvas = await cab.elementHandle();
    const gear = page.locator("#gear");
    const before = await gear.innerText();
    await expect(page.getByRole("button", { name: "3D 驾驶舱", exact: true })).toHaveCount(0);
    await choosePause(page, "切换俯视");
    const road = page.locator("#road");
    await expect(road).toHaveAttribute("aria-label", /3D 俯视/);
    expect(
      await road.evaluate((el, old) => el === old && Boolean(el.getContext("webgl2")), canvas),
    ).toBe(true);
    await page.keyboard.press("v");
    await expect(road).toHaveAttribute("data-camera", "bumper");
    await page.keyboard.press("v");
    await expect(road).toHaveAttribute("data-camera", "chase");
    await page.keyboard.press("v");
    await expect(cab).toBeVisible();
    await expect(cab).toHaveAttribute("data-look", "0.0");
    await expect(gear).toHaveText(before);
  }
});

test("五个考试站自动进入 Three.js，失去 WebGL 暂停而非降级", async ({ page }) => {
  test.setTimeout(100000);
  await page.goto("http://localhost/#exam");
  await page.getByRole("button", { name: "开始模拟考试", exact: true }).click();
  const names = ["倒车入库", "侧方停车", "坡道起步", "曲线行驶", "直角转弯"];
  for (const [i, name] of names.entries()) {
    const canvas = page.getByRole("img", { name: name + " 3D 驾驶舱：前方视野与三面实时后视镜" });
    await expect(canvas).toBeVisible();
    await expect(page.locator("#viewBox")).toBeDisabled();
    await expect(page.locator("#viewBumper")).toBeHidden();
    await expect(page.locator("#viewChase")).toBeHidden();
    await page.keyboard.press("v");
    await expect(page.locator("#road")).toHaveAttribute("data-camera", "cockpit");
    await expect(canvas).toHaveAttribute("data-look", "0.0");
    await expect(page.locator("#hint")).toBeHidden();
    await expect(page.locator("#driveManualSheet")).toBeHidden();
    if (i === 0) {
      await page.keyboard.down("j");
      await expect(canvas).toHaveAttribute("data-look", "-60.0", { timeout: 12000 });
      await page.keyboard.up("j");
      await expect(canvas).toHaveAttribute("data-look", "0.0", { timeout: 12000 });
    }
    if (i === names.length - 1) {
      await canvas.evaluate((el) => el.dispatchEvent(new Event("webglcontextlost")));
      await expect(page.locator("#road")).toHaveCount(0);
      await expect(page.getByText(/当前一轮已暂停/)).toBeVisible();
      await expect(page.locator("#endStation")).toBeDisabled();
      await page.getByRole("button", { name: "重试 3D", exact: true }).click();
      await expect(canvas).toBeVisible();
      await expect(page.locator("#examProgress")).toHaveText(/5 \/ 5/);
    }
    await choosePause(page, "结束本项（记未完成）");
    await page
      .getByRole("button", { name: i === names.length - 1 ? "查看总成绩" : "下一项", exact: true })
      .click();
  }
  await expect(page.locator("#examList li")).toHaveCount(5);
});
