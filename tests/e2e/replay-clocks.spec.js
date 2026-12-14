import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

test("失误复盘明确区分三种计时，重练提示可读，退出还原焦点", async ({ page }, testInfo) => {
  test.setTimeout(45000);
  const dist = resolve("dist");
  await page.route("http://localhost/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
  await page.goto("http://localhost/#side");
  await expect(page.locator("#road")).toBeVisible();
  await page.keyboard.press("v");
  await expect(page.locator("#road")).toHaveAttribute("data-camera", "overview");
  await page.keyboard.press("e");
  await page.keyboard.down("d");
  await page.keyboard.down("w");
  await expect(page.locator("#hits")).toHaveText("1", { timeout: 12000 });
  await page.keyboard.up("w");
  await page.keyboard.up("d");
  await page.keyboard.press("i");
  await page
    .getByRole("dialog", { name: "已暂停" })
    .getByRole("button", { name: "交卷", exact: true })
    .click();
  const launcher = page.getByRole("button", { name: "看失败回放", exact: true });
  await launcher.click();
  const dialog = page.getByRole("dialog", { name: "失败回放" });
  await expect(dialog.getByText(/首个记录点/)).toBeVisible();
  await expect(dialog.locator(".replay-clocks")).toContainText("片段进度");
  await expect(dialog.locator(".replay-clocks")).toContainText("本关驾驶用时");
  await expect(dialog.locator("#replay-offset")).toHaveText("0.00 秒 · 标记帧");
  await dialog.getByRole("button", { name: "标记前 1 秒" }).click();
  await expect(dialog.locator("#replay-offset")).toHaveText(/−1\.\d{2} 秒/);
  const ink = dialog.locator(".replay-drill");
  await expect(ink).toHaveCSS("background-color", "rgb(232, 218, 185)");
  await expect(ink.locator("h3")).toHaveCSS("color", "rgb(25, 50, 62)");
  await expect(ink.locator("p")).toHaveCSS("color", "rgb(56, 77, 87)");
  await dialog.screenshot({ path: testInfo.outputPath("replay-contrast.png") });
  await page.keyboard.press("Escape");
  await expect(launcher).toBeFocused();
});
