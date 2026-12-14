import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

const dist = resolve("dist");
test.beforeEach(async ({ page }) => {
  await page.route("http://localhost/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
});

test("七个训练场地均可切入三面镜 3D 驾驶舱并无损回到 2D", async ({ page }) => {
  test.setTimeout(60000);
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
    await expect(page.locator("#modeTitle")).toHaveText(new RegExp(name));
    const gear = page.locator("#gear");
    const before = await gear.innerText();
    await page.getByRole("button", { name: "3D 驾驶舱", exact: true }).click();
    const canvas = page.getByRole("img", { name: name + " 3D 驾驶舱：前方视野与三面实时后视镜" });
    await expect(canvas).toBeVisible();
    await expect(gear).toHaveText(before);
    await expect(page.locator("#road")).toBeHidden();
    await expect.poll(() => canvas.evaluate((el) => el.width)).toBeGreaterThan(300);
    await page.getByRole("button", { name: "返回 2D 驾驶舱", exact: true }).click();
    await expect(page.locator("#road")).toBeVisible();
    await expect(canvas).toHaveCount(0);
    await expect(gear).toHaveText(before);
  }
});

test("五个考试站点自动进入无教学提示的 3D 驾驶舱，失去 WebGL 回到 2D", async ({ page }) => {
  test.setTimeout(60000);
  await page.goto("http://localhost/#exam");
  await page.getByRole("button", { name: "开始模拟考试", exact: true }).click();
  const names = ["倒车入库", "侧方停车", "坡道起步", "曲线行驶", "直角转弯"];
  for (const [i, name] of names.entries()) {
    const canvas = page.getByRole("img", { name: name + " 3D 驾驶舱：前方视野与三面实时后视镜" });
    await expect(canvas).toBeVisible();
    await expect(page.locator("#view3d")).toBeHidden();
    await expect(page.locator("#view3dCockpit")).toBeHidden();
    await expect(page.locator("#hint")).toBeHidden();
    await page.keyboard.press("i");
    await expect(page.locator("#driveManualSheet")).toBeHidden();
    if (i === names.length - 1) {
      await canvas.evaluate((el) => el.dispatchEvent(new Event("webglcontextlost")));
      await expect(page.locator("#road")).toBeVisible();
      await expect(page.locator("#road")).toHaveAttribute("data-camera", "cockpit");
    }
    await page.getByRole("button", { name: "结束本项（记未完成）" }).click();
    await page
      .getByRole("button", { name: i === names.length - 1 ? "查看总成绩" : "下一项" })
      .click();
  }
  await expect(page.locator("#examList li")).toHaveCount(5);
});
