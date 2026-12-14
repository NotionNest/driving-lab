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

test("三个功能站用同一全屏外壳，大屏不再缩进固定宽度，短横屏主要操作都在视口", async ({ page }) => {
  for (const size of [
    { width: 1900, height: 920 },
    { width: 740, height: 390 },
  ]) {
    await page.setViewportSize(size);
    await page.goto("http://localhost/#lab");
    const nav = page.getByRole("navigation", { name: "功能站导航" });
    for (const [tab, heading, selector, primary] of [
      ["互动实验", "车辆实验室", "#lab", "#labPlay"],
      ["车辆图解", "车辆图解", "#garage", "#tryPart"],
      ["手柄校准", "手柄校准", ".pad-workspace", ".pad-drive"],
    ]) {
      await nav.getByRole("button", { name: tab, exact: true }).click();
      await expect(nav.getByRole("button", { name: tab, exact: true })).toHaveAttribute(
        "aria-current",
        "page",
      );
      const title = page.getByRole("heading", { name: heading, exact: true });
      await expect(title).toBeVisible();
      const titleBox = await title.boundingBox();
      const navBox = await nav.boundingBox();
      expect(titleBox.y).toBeGreaterThanOrEqual(navBox.y + navBox.height);
      const box = await page.locator(selector).boundingBox();
      expect(box.width).toBeGreaterThanOrEqual(size.width - 60);
      const action = await page.locator(primary).boundingBox();
      expect(action.y + action.height).toBeLessThanOrEqual(size.height);
      expect(
        await page.evaluate(() => [
          document.documentElement.scrollWidth,
          document.documentElement.scrollHeight,
        ]),
      ).toEqual([size.width, size.height]);
    }
  }
});

test("车辆图解的图上标记和部件索引同步，浅底说明为深色，能返回练习", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("http://localhost/#garage");
  const brake = page.getByRole("button", { name: "刹车系统", exact: true });
  await page.locator('[data-diagram-part="brake"] circle').click();
  await expect(brake).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator("#partTitle")).toHaveText("刹车系统");
  await expect(page.locator("#partCopy")).toHaveCSS("color", "rgb(48, 73, 85)");
  const clutch = page.getByRole("button", { name: "离合与半联动", exact: true });
  await clutch.press("Enter");
  await expect(page.locator('[data-diagram-part="clutch"]')).toHaveAttribute("data-active", "");
  await page.getByRole("button", { name: "回训练场试试" }).click();
  await expect(page).toHaveURL(/#practice$/);
});

test("窄屏校准按工位切换读数和滑块，草稿保留", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost/#controller");
  await expect(page.getByRole("heading", { name: "实时输入" })).toBeVisible();
  const range = page.getByRole("slider", { name: "转向死区" });
  await expect(range).toBeHidden();
  await page.getByRole("button", { name: "手感调整", exact: true }).click();
  await expect(range).toBeVisible();
  await range.fill("18");
  await page.getByRole("button", { name: "实时输入", exact: true }).click();
  await expect(range).toBeHidden();
  await page.getByRole("button", { name: "手感调整", exact: true }).click();
  await expect(range).toHaveValue("18");
  await expect(page.getByRole("button", { name: "保存校准", exact: true })).toBeEnabled();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});
