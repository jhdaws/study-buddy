// V4 (#150): three smoke checks against the deployed staging URL.
// Config: playwright.smoke.config.ts. Run: npm run test:smoke

import { expect, test } from "@playwright/test";

import {
  campusTime,
  choosePlace,
  signInWithPassword,
} from "./helpers";

test.describe.configure({ mode: "serial" });

test("health: /api/health reports the database reachable", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);

  const body = (await response.json()) as {
    status?: string;
    database?: string;
    commit?: string | null;
  };
  expect(body.status).toBe("ok");
  expect(body.database).toBe("reachable");

  // In CI, smoke-tests.yml sets SMOKE_EXPECTED_SHA to inputs.sha so we prove
  // the alias is serving *this* deploy, not a stale one.
  const expectedSha = process.env.SMOKE_EXPECTED_SHA?.trim().toLowerCase();
  if (expectedSha) {
    expect(body.commit?.toLowerCase()).toBe(expectedSha);
  }
});

test("sign-in: the staging smoke account reaches /sessions/new with a password", async ({
  page,
}) => {
  await signInWithPassword(page, "/sessions/new");
  await expect(page.getByRole("button", { name: "Create session" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Account" })).toBeVisible();
});

test("create session: a unique topic is stored and shown on the session page", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await signInWithPassword(page, "/sessions/new");

  const topic = `V4 smoke ${Date.now()}`;
  // #115 replaced Department + Course number with one course box. Type the
  // course rather than pick a suggestion: hosted projects get the closed
  // department list by migration but not the catalogue's course titles (the
  // seed is local only), so staging may offer no "CS 3251" suggestion.
  const courseBox = page.getByLabel("Course", { exact: true });
  await courseBox.fill("CS 3251");
  await page.getByLabel("What are you studying?").fill(topic);
  await choosePlace(page);
  await page.getByLabel("Starts").fill(campusTime(2));
  await page.getByLabel("Ends").fill(campusTime(4));
  await page.getByLabel("How many people, including you?").fill("4");
  await expect(courseBox).toHaveValue("CS 3251");
  await page.getByRole("button", { name: "Create session" }).click();

  await expect(page).toHaveURL("/sessions");
  const card = page.locator("article").filter({ hasText: topic });
  await expect(card).toBeVisible();

  await card.getByRole("link", { name: /^CS 3251/ }).click();
  await expect(page).toHaveURL(/\/sessions\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(topic);

  // Cancel so public staging does not fill with leftover smoke sessions (SEC-18).
  const controls = page.getByRole("region", { name: "Manage your session" });
  await controls.getByRole("button", { name: "Cancel session" }).click();
  await controls.getByRole("button", { name: "Yes, cancel it" }).click();
  await expect(page.getByRole("status")).toContainText("The host cancelled this session.");
});
