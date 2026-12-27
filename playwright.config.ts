import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "./tests/browser",
  workers: 1,
  retries: 0,
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL: "http://127.0.0.1:4173",
    serviceWorkers: "block",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "phone", use: { browserName: "chromium", viewport: { width: 320, height: 568 } } },
    { name: "landscape", use: { browserName: "chromium", viewport: { width: 844, height: 390 } } },
    {
      name: "desktop-dark",
      use: { browserName: "chromium", viewport: { width: 1280, height: 800 }, colorScheme: "dark" },
    },
  ],
  webServer: {
    command: "pnpm --filter @APPNAME/web preview --host 127.0.0.1 --port 4173 --strictPort",
    url: "http://127.0.0.1:4173",
    reuseExistingServer: false,
  },
});
