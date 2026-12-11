import { defineConfig } from "@playwright/test";

const executablePath = process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE;
const sandboxArgs =
  process.env.PLAYWRIGHT_LOCAL_SANDBOX === "1"
    ? ["--no-zygote", "--single-process", "--disable-dev-shm-usage"]
    : [];

export default defineConfig({
  testDir: "./tests/e2e",
  workers: process.env.CI ? 2 : 1,
  timeout: 25000,
  reporter: "line",
  use: {
    browserName: "chromium",
    headless: true,
    viewport: { width: 1280, height: 900 },
    launchOptions: { ...(executablePath ? { executablePath } : {}), args: sandboxArgs },
    trace: "retain-on-failure",
  },
});
