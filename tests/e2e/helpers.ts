// Shared steps for the end-to-end journeys.

import { expect, type Locator, type Page } from "@playwright/test";

import { loginPath } from "../../src/lib/safe-next";

/** A fresh Vanderbilt address per run, so journeys never collide. */
export function newStudentEmail(name: string): string {
  return `e2e.${name}.${Date.now()}@vanderbilt.edu`;
}

/** The password every e2e student chooses at sign-up (A6). Local only. */
export const E2E_PASSWORD = "study-buddy-e2e";

/** How many emails the local Mailpit inbox holds for `email`. */
export async function emailsTo(email: string): Promise<number> {
  const mailpit = process.env.MAILPIT_URL;
  if (!mailpit) throw new Error("MAILPIT_URL is not set; see playwright.config.ts.");
  const list = (await (await fetch(`${mailpit}/api/v1/messages?limit=200`)).json()) as {
    messages?: { To: { Address: string }[] }[];
  };
  return (list.messages ?? []).filter((item) =>
    item.To.some((to) => to.Address.toLowerCase() === email.toLowerCase()),
  ).length;
}

/**
 * The sign-in code from the newest email to `email` in the local Mailpit
 * inbox (MAILPIT_URL, set by playwright.config.ts). Polls: the email arrives
 * a moment after "Send code".
 */
export async function signInCodeFor(email: string): Promise<string> {
  const mailpit = process.env.MAILPIT_URL;
  if (!mailpit) throw new Error("MAILPIT_URL is not set; see playwright.config.ts.");

  for (let attempt = 0; attempt < 40; attempt += 1) {
    const list = (await (await fetch(`${mailpit}/api/v1/messages?limit=50`)).json()) as {
      messages?: { ID: string; To: { Address: string }[] }[];
    };
    const message = list.messages?.find((item) =>
      item.To.some((to) => to.Address.toLowerCase() === email.toLowerCase()),
    );
    if (message) {
      const detail = (await (await fetch(`${mailpit}/api/v1/message/${message.ID}`)).json()) as {
        Text: string;
      };
      const code = /\b(\d{6,10})\b/.exec(detail.Text)?.[1];
      if (code) return code;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`No sign-in email with a code reached ${email} in Mailpit.`);
}

/**
 * Journey 1's steps: ask for a code, type it, choose a display name, choose
 * a password (E2E_PASSWORD). Starts at `nextPath` signed out and ends back
 * there, signed in.
 */
export async function signInAsNewStudent(
  page: Page,
  email: string,
  displayName: string,
  nextPath = "/sessions/new",
): Promise<void> {
  await page.goto(nextPath);
  // The proxy sends a signed-out visitor to /login, keeping where they were
  // going. Built with the app's own loginPath() rather than spelled out here,
  // because it drops `next` when it is already the default landing path --
  // so hard-coding `?next=` only works for some values of nextPath.
  await expect(page).toHaveURL(loginPath(nextPath));

  // /login opens on email + password (A6); a new student asks for a code.
  await page.getByRole("button", { name: "Get a sign-in code by email" }).click();
  await page.getByLabel("Vanderbilt email").fill(email);
  await page.getByRole("button", { name: "Send code" }).click();
  // Matched by role, not by text: Next's route announcer briefly carries the
  // same words in a <div role="alert">, so getByText finds two elements and
  // fails strict mode -- intermittently, depending on how the announcer and
  // the heading race.
  await expect(page.getByRole("heading", { name: "Check your inbox" })).toBeVisible();

  await page.getByLabel("Sign-in code").fill(await signInCodeFor(email));
  await page.getByRole("button", { name: "Sign in" }).click();

  // First sign-in: the name step comes before anything else (ADR 0008 rule 1).
  await expect(page).toHaveURL(/\/login\/name/);
  await page.getByLabel("Display name").fill(displayName);
  await page.getByRole("button", { name: "Continue" }).click();

  // Then a password, so they never need another email (A6).
  await expect(page).toHaveURL(/\/login\/password/);
  await page.getByLabel("New password").fill(E2E_PASSWORD);
  await page.getByLabel("Type it again").fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page).toHaveURL(nextPath);
}

/**
 * Pick a <select> option the way a person does: focus it and type the start
 * of the option's text. NOT `selectOption()`, which fires `input` and
 * `change` from a single script call -- that hid BUG-15, where a re-render
 * between a real pick's two events undid it. Checks the pick stuck.
 */
export async function chooseByKeyboard(select: Locator, text: string, value: string): Promise<void> {
  await select.focus();
  await select.page().keyboard.type(text, { delay: 50 });
  await expect(select).toHaveValue(value);
}

/**
 * Pick a course from the course box (#115) the way a keyboard user does:
 * type, wait for the suggestion, arrow down to it, Enter. Checks the box
 * then holds the picked course's full text, title included.
 */
export async function chooseCourse(box: Locator, text: string, picked: string): Promise<void> {
  await box.fill("");
  await box.focus();
  await box.page().keyboard.type(text, { delay: 30 });
  const listbox = box.page().getByRole("listbox", { name: "Courses" });
  // The option's name ends with how many sessions used it ("2 sessions").
  const escaped = picked.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const option = listbox.getByRole("option", { name: new RegExp(`^${escaped}( \\d+ sessions?)?$`) });
  await expect(option).toBeVisible();
  // Arrow down until the wanted option is the active one, then Enter.
  for (let i = 0; i < 8; i += 1) {
    await box.press("ArrowDown");
    if ((await box.getAttribute("aria-activedescendant")) === (await option.getAttribute("id"))) break;
  }
  await box.press("Enter");
  await expect(box).toHaveValue(picked);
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
