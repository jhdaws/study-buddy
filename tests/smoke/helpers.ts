// Helpers for staging smoke tests (V4, #150). UI patterns mirror tests/e2e,
// but nothing here talks to Mailpit, the local database, or a local Next
// server — credentials come from SMOKE_TEST_* env vars.

import { expect, type Locator, type Page } from "@playwright/test";

import { loginPath } from "../../src/lib/safe-next";

/** Staging smoke account email (GitHub `staging` secret / local env). */
export function smokeEmail(): string {
  const email = process.env.SMOKE_TEST_EMAIL?.trim();
  if (!email) throw new Error("SMOKE_TEST_EMAIL is required.");
  return email;
}

/** Staging smoke account password (GitHub `staging` secret / local env). */
export function smokePassword(): string {
  const password = process.env.SMOKE_TEST_PASSWORD;
  if (!password) throw new Error("SMOKE_TEST_PASSWORD is required.");
  return password;
}

/**
 * Pick a <select> option the way a person does: focus it and type the start
 * of the option's text. Same as tests/e2e/helpers.ts (BUG-15).
 */
export async function chooseByKeyboard(
  select: Locator,
  text: string,
  value: string,
): Promise<void> {
  await select.focus();
  await select.page().keyboard.type(text, { delay: 50 });
  await expect(select).toHaveValue(value);
}

/** A `datetime-local` value in campus time, `hoursFromNow` hours from now. */
export function campusTime(hoursFromNow: number): string {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone: "America/Chicago",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(new Date(Date.now() + hoursFromNow * 60 * 60 * 1000))
      .map((part) => [part.type, part.value]),
  );
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

/**
 * Password sign-in via the /login UI. The smoke account must already have a
 * display name and password (no /login/name or /login/password steps).
 */
export async function signInWithPassword(
  page: Page,
  nextPath = "/sessions/new",
): Promise<void> {
  await page.goto(nextPath);
  await expect(page).toHaveURL(loginPath(nextPath));

  await page.getByLabel("Vanderbilt email").fill(smokeEmail());
  await page.getByLabel("Password").fill(smokePassword());
  await page.getByRole("button", { name: "Sign in" }).click();

  await expect(page).toHaveURL(nextPath);
  await expect(page).not.toHaveURL(/\/login\/(name|password)/);
}

/**
 * Choose a place on the create form. Staging without Google keys shows the
 * fixture <select> (e2e path). With Maps keys it shows Places Autocomplete.
 */
export async function choosePlace(page: Page): Promise<void> {
  const place = page.getByLabel("Place");
  const tag = await place.evaluate((el) => el.tagName.toLowerCase());

  if (tag === "select") {
    await chooseByKeyboard(place, "Feath", "ChIJ-FAKE-featheringill-hall");
    return;
  }

  // Places Autocomplete (New): type a campus building and pick a suggestion.
  // Scope to the picker's listbox — bare getByRole("option") also matches
  // hidden <option>s in Department / other <select>s on the same form.
  // CI runners sometimes get an empty Autocomplete reply on the first try
  // (Deploy #10); retry with a fresh query before failing the smoke run.
  const listbox = page.getByRole("listbox", { name: "Suggestions near campus" });
  const queries = ["Featheringill", "Central Library", "Kirkland Hall"];
  let lastError: unknown;

  for (const query of queries) {
    try {
      await place.click();
      await place.fill("");
      const responsePromise = page
        .waitForResponse(
          (res) =>
            res.url().includes("places.googleapis.com") && res.url().includes("autocomplete"),
          { timeout: 25_000 },
        )
        .catch(() => null);
      await place.pressSequentially(query, { delay: 40 });
      const response = await responsePromise;
      if (response && !response.ok()) {
        throw new Error(`Places autocomplete HTTP ${response.status()}`);
      }
      const suggestion = listbox.getByRole("option").first();
      await expect(suggestion).toBeVisible({ timeout: 15_000 });
      await suggestion.click();
      await expect(page.getByLabel("Location name")).not.toHaveValue("");
      return;
    } catch (error) {
      lastError = error;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}
