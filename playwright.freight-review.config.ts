import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./tests/freight-review",
  workers: 1,
  fullyParallel: false,
  timeout: 240000,
  expect: { timeout: 20000 },
  reporter: "list",
  outputDir: "artifacts/freight-review",
  use: {
    baseURL: new URL(process.env.LOTI_FREIGHT_REVIEW_URL ?? "http://localhost:3147").origin,
    storageState: process.env.LOTI_FREIGHT_REVIEW_STORAGE_STATE,
    trace: process.env.LOTI_FREIGHT_REVIEW_STORAGE_STATE ? "off" : "retain-on-failure",
    screenshot: "only-on-failure",
  },
});
