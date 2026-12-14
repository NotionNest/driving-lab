import { expect } from "@playwright/test";

export async function openPause(page) {
  const pause = page.getByRole("dialog", { name: "已暂停" });
  if (!(await pause.isVisible())) {
    await expect(page.locator("#road")).toBeVisible();
    await page.getByRole("button", { name: "暂停", exact: true }).click();
  }
  return pause;
}

export async function choosePause(page, name) {
  await (await openPause(page)).getByRole("button", { name, exact: true }).click();
}
