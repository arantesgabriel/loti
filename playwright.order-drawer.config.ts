import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/order-drawer", workers: 1, timeout: 60000,
  expect: { timeout: 15000 }, reporter: [["list"]],
  outputDir: "artifacts/qa/order-drawer/test-output",
  use: { baseURL: "http://127.0.0.1:3162", trace: "retain-on-failure", screenshot: "only-on-failure", launchOptions: process.env.LOTI_QA_BROWSER_CHANNEL === "msedge" ? { channel: "msedge" } : undefined },
  webServer: { command: "node --conditions=react-server --import tsx scripts/qa-order-drawer.ts", url: "http://127.0.0.1:3162/login", timeout: 120000, reuseExistingServer: false },
});
