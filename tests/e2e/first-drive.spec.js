import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

test.beforeEach(async ({ page }) => {
  await page.route("http://localhost/**", async (route) => {
    const root = resolve("dist");
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(root, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(root + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
  await page.goto("http://localhost/");
});

test("新手从直行减速进入对正倒车和独立入库，返回后仍能重看引导", async ({ page }) => {
  test.setTimeout(60000);
  await page.setViewportSize({ width: 900, height: 650 });
  await page.getByRole("button", { name: "开始驾驶：新手引导" }).click();
  const guide = page.getByRole("complementary", { name: "新手引导" });
  const next = guide.getByRole("button", { name: "下一步" });
  await expect(guide).toContainText("直行并停车");
  await expect(next).toHaveCount(0);
  await expect(page.locator("#road")).toHaveAttribute("data-camera", "cockpit");
  await page.getByRole("button", { name: "切换俯视", exact: true }).click();
  await page.keyboard.down("w");
  await expect
    .poll(async () => Number(await page.locator("#timer").innerText()), { timeout: 15000 })
    .toBeGreaterThan(0.65);
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await expect(next).toBeVisible();
  await page.keyboard.up("s");
  await expect(next).toBeFocused();
  await page.keyboard.press("Enter");

  await expect(guide).toContainText("对正倒车入库");
  await expect(page.locator("#road")).toHaveAttribute("data-camera", "cockpit");
  await page.getByRole("button", { name: "切换俯视", exact: true }).click();
  await page.keyboard.press("e");
  await expect(page.locator("#gear")).toHaveText("R");
  await page.keyboard.down("w");
  await expect(page.locator("#parkState")).toHaveText("车身已进框", { timeout: 15000 });
  await page.keyboard.up("w");
  await page.keyboard.down("s");
  await expect(page.locator("#speed")).toHaveText("00");
  await page.keyboard.up("s");
  await page.getByRole("button", { name: "交卷", exact: true }).click();
  await expect(next).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(guide).toContainText("独立倒车入库");
  await expect(next).toHaveCount(0);
  await expect(page.locator("#gear")).toHaveText("D");
  await guide.getByRole("button", { name: "退出新手引导" }).click();
  await expect(page.getByRole("button", { name: "继续训练：倒车入库" })).toBeVisible();
  await expect(page.getByRole("button", { name: "重看新手引导" })).toBeVisible();
});
