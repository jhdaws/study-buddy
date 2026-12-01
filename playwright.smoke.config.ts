// Staging smoke tests (V4, #150): Playwright against the *deployed* staging
// URL. No local Next server, no `supabase status`, no Mailpit.
//
//   export PLAYWRIGHT_BASE_URL=https://study-buddy-staging-jdaws.vercel.app
//   export SMOKE_TEST_EMAIL=…
//   export SMOKE_TEST_PASSWORD=…
//   # optional in CI: assert /api/health.commit matches the deployed SHA
//   # export SMOKE_EXPECTED_SHA=<40-hex>
//   # optional, only if Vercel Authentication is on for previews:
//   export VERCEL_AUTOMATION_BYPASS_SECRET=…
//   npx playwright install chromium   # once
//   npm run test:smoke
//
// smoke-tests.yml runs the same config after every staging deploy; this file
// stays runnable from a laptop with the env vars above.

import { defineConfig } from "@playwright/test";

const baseURL = process.env.PLAYWRIGHT_BASE_URL?.trim();
if (!baseURL) {
  throw new Error(
    "PLAYWRIGHT_BASE_URL is required (e.g. https://study-buddy-staging-jdaws.vercel.app).",
  );
}

const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET?.trim();

export default defineConfig({
  testDir: "tests/smoke",
  // One shared staging account: run the checks one at a time.
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  timeout: 90_000,
  reporter: process.env.CI
    ? [["github"], ["list"], ["html", { open: "never" }]]
    : "list",
  use: {
    baseURL,
    browserName: "chromium",
    viewport: { width: 375, height: 812 },
    trace: "retain-on-failure",
    ...(bypass
      ? {
          extraHTTPHeaders: {
            "x-vercel-protection-bypass": bypass,
            "x-vercel-set-bypass-cookie": "true",
          },
        }
      : {}),
  },
});
