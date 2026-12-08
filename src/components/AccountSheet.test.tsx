import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import AccountSheet from "./AccountSheet";

// The real action is a "use server" module importing server-only code.
vi.mock("@/app/login/actions", () => ({ signOut: vi.fn() }));

afterEach(cleanup);

async function openSheet() {
  render(<AccountSheet displayName="Alex" />);
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "Account" }));
  });
  return screen.getByRole("dialog", { name: "Sign out of Study Buddy?" });
}

describe("<AccountSheet>", () => {
  it("says students sign back in with their password, not a new code (BUG-36)", async () => {
    const sheet = await openSheet();

    expect(sheet.textContent).toContain("To sign back in, use your Vanderbilt email and your password.");
    expect(sheet.textContent).not.toMatch(/new code/i);
  });

  it("puts focus on Cancel, so Enter straight after opening signs nobody out", async () => {
    await openSheet();

    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Cancel" }));
  });
});
