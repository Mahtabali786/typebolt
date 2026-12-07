import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests (docs/TESTING.md §4). They run the production web build and the API
 * on their own ports, against the development database, so they never disturb a running
 * dev server. Test accounts use @example.test addresses and are deleted afterwards.
 */
export const WEB_PORT = 3100;
export const API_PORT = 4100;
const web = `http://localhost:${String(WEB_PORT)}`;
const api = `http://localhost:${String(API_PORT)}`;

export default defineConfig({
  testDir: "./tests",
  outputDir: "./test-results",
  globalTeardown: "./teardown.ts",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI
    ? [["list"], ["html", { open: "never", outputFolder: "./playwright-report" }]]
    : "list",
  use: {
    baseURL: web,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      name: "api",
      cwd: "../apps/server",
      command: "node --import tsx src/server.ts",
      url: `${api}/api/v1/health/ready`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        // "test" relaxes per-IP limits (every browser here is 127.0.0.1) and keeps mail in memory.
        NODE_ENV: "test",
        PORT: String(API_PORT),
        CORS_ORIGINS: web,
        APP_URL: web,
        RATE_LIMIT_MAX: "10000",
      },
    },
    {
      name: "web",
      cwd: "../apps/web",
      // Builds with this run's URLs: the socket URL and CSP are fixed at build time.
      command: `npx next build && npx next start --port ${String(WEB_PORT)}`,
      url: web,
      reuseExistingServer: false,
      timeout: 300_000,
      env: {
        API_URL: api,
        NEXT_PUBLIC_SOCKET_URL: api,
        NEXT_PUBLIC_SITE_URL: web,
      },
    },
  ],
});
