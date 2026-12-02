import { defineConfig, devices } from "@playwright/test";

// Read-only smoke test, no sign-in. With SMOKE_URL it checks that deployment;
// without it, it checks the local app (reusing `npm run dev` if it's running).
const url = process.env.SMOKE_URL;

export default defineConfig({
  testDir: "e2e",
  testMatch: /smoke\.spec\.ts/,
  reporter: "list",
  use: {
    baseURL: url ?? "http://localhost:3000",
    ...devices["Desktop Chrome"],
  },
  webServer: url
    ? undefined
    : {
        command: "npm run dev",
        url: "http://localhost:3000",
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
