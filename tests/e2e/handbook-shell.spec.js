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

test("考试、车库和手柄设置共用手册导航，窄屏不用横向滚动", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("http://localhost/#exam");
  const nav = page.getByRole("navigation", { name: "主导航" });
  const noSidebar = async () => {
    await expect(nav).toBeVisible();
    await expect(page.locator(".ui-sidebar")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
  };
  await noSidebar();
  await expect(nav.getByRole("button", { name: "模拟考试" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await nav.getByRole("button", { name: "车辆实验室" }).click();
  await expect(page).toHaveURL(/#lab$/);
  await noSidebar();
  await page
    .getByRole("navigation", { name: "车辆学习" })
    .getByRole("button", { name: "车辆图解" })
    .click();
  await expect(page).toHaveURL(/#garage$/);
  await noSidebar();
  await page.getByRole("button", { name: /^手柄设置/ }).click();
  await expect(page).toHaveURL(/#controller$/);
  await noSidebar();
  await nav.getByRole("button", { name: "首页" }).click();
  await expect(page.getByRole("heading", { name: "驾研场", exact: true })).toBeVisible();
});

test("考试开跑后锁定导航，短横屏保留驾驶、结束本项与下一项", async ({ page }) => {
  await page.setViewportSize({ width: 740, height: 390 });
  await page.goto("http://localhost/#exam");
  await page.getByRole("button", { name: "开始模拟考试" }).click();
  const nav = page.getByRole("navigation", { name: "主导航" });
  await expect(nav.getByRole("button", { name: "车辆实验室" })).toBeDisabled();
  await expect(page.locator("#driveManualButton")).toBeHidden();
  await expect(page.locator("#hint")).toBeHidden();
  const end = page.getByRole("button", { name: "结束本项（记未完成）" });
  await expect(end).toBeInViewport({ ratio: 1 });
  const driving = page.getByRole("region", { name: "驾驶场地" });
  const size = await driving.boundingBox();
  expect(size.x).toBe(0);
  expect(size.width).toBe(740);
  expect(size.y + size.height).toBeLessThanOrEqual(390);
  expect(
    await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.scrollHeight,
    ]),
  ).toEqual([740, 390]);
  await end.click();
  const next = page.getByRole("button", { name: "下一项", exact: true });
  await expect(next).toBeInViewport({ ratio: 1 });
  await next.click();
  await expect(page.locator("#examProgress")).toHaveText(/2 \/ 5/);
});
