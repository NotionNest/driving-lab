import { expect, test } from "@playwright/test";
import { resolve, sep } from "node:path";

test("侧方停车的实时与回放右镜同时保留本车侧面和参照车", async ({ page }) => {
  const dist = resolve("dist");
  await page.route("http://localhost/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    const asset = resolve(dist, "." + (path === "/" ? "/index.html" : path));
    if (!asset.startsWith(dist + sep)) return route.abort();
    return route.fulfill({ path: asset });
  });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("http://localhost/#side");
  await expect(page.locator("#road")).toHaveAttribute("data-camera", "cockpit");

  async function mirrorColors(cabin) {
    const png = await cabin.screenshot();
    return page.evaluate(async (data) => {
      const blob = await (await fetch("data:image/png;base64," + data)).blob();
      const frame = await createImageBitmap(blob);
      const canvas = document.createElement("canvas");
      canvas.width = frame.width;
      canvas.height = frame.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(frame, 0, 0);
      const { data: rgba } = ctx.getImageData(
        frame.width * 0.748,
        frame.height * 0.572,
        frame.width * 0.221,
        frame.height * 0.162,
      );
      let green = 0;
      let tan = 0;
      for (let i = 0; i < rgba.length; i += 4) {
        const [r, g, b] = rgba.subarray(i, i + 3);
        if (g > 125 && g - r > 15 && g - b > 55) green++;
        if (r > 110 && r - g > 15 && g - b > 12) tan++;
      }
      return [green, tan].map((count) => (count * 4) / rgba.length);
    }, png.toString("base64"));
  }

  async function expectReference(cabin) {
    await expect(cabin).toBeVisible();
    const [body, reference] = await mirrorColors(cabin);
    expect(body).toBeGreaterThan(0.04);
    expect(reference).toBeGreaterThan(0.018);
  }
  await expectReference(page.getByRole("img", { name: /侧方停车 3D 驾驶舱/ }));
  await page.keyboard.press("i");
  await page
    .getByRole("dialog", { name: "已暂停" })
    .getByRole("button", { name: "交卷", exact: true })
    .click();
  await page.getByRole("button", { name: "看失败回放", exact: true }).click();
  await expectReference(page.getByRole("img", { name: /3D 驾驶舱回放/ }));
});
