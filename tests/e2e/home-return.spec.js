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

test("三个场景的首页入口用同一尺寸并置于标题左上", async ({ page }) => {
  for (const size of [
    { width: 1600, height: 900 },
    { width: 740, height: 390 },
  ]) {
    await page.setViewportSize(size);
    const heights = [];
    for (const [route, title] of [
      ["lab", "车辆实验室"],
      ["catalog", "训练选关"],
      ["exam", "五项模拟考试"],
    ]) {
      await page.goto("http://localhost/#" + route);
      const button = page.getByRole("button", { name: "返回首页", exact: true });
      const heading = page.getByRole("heading", { name: title, exact: true });
      await expect(button).toBeVisible();
      await expect(button).toHaveClass(/home-return/);
      const box = await button.boundingBox();
      const headingBox = await heading.boundingBox();
      expect(box.x).toBeLessThanOrEqual(headingBox.x);
      expect(box.y + box.height).toBeLessThanOrEqual(headingBox.y);
      heights.push(box.height);
      await button.press("Enter");
      await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
    }
    expect(new Set(heights).size).toBe(1);
  }
});

test("返回键先关闭实验参数，考试简报可直接返回，驾驶中不常驻首页按钮", async ({ page }) => {
  await page.goto("http://localhost/#lab");
  const parameters = page.locator("#labParameters > summary");
  await parameters.click();
  await expect(page.getByRole("region", { name: "参数调整" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(parameters).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
  await page.goto("http://localhost/#exam");
  await expect(page.getByRole("heading", { name: "五项模拟考试" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
  await page.goto("http://localhost/#free");
  await expect(page.locator("#road")).toBeVisible();
  await expect(page.getByRole("button", { name: "返回首页", exact: true })).toHaveCount(0);
});
