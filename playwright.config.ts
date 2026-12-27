import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    serviceWorkers: "block",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: { browserName: "chromium", viewport: { width: 393, height: 852 } } },
    { name: "landscape", use: { browserName: "chromium", viewport: { width: 844, height: 390 } } },
    { name: "ipad", use: { browserName: "chromium", viewport: { width: 1024, height: 768 } } },
  ],
  webServer: {
    command: "pnpm --filter @guandan/web preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
  },
});
