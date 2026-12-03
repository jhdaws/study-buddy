import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { removeAttendee } from "@/app/sessions/actions";

import RemoveAttendeeButton from "./RemoveAttendeeButton";

vi.mock("@/app/sessions/actions", () => ({ removeAttendee: vi.fn() }));
const removeMock = vi.mocked(removeAttendee);

const router = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

const SESSION = "11111111-1111-4111-8111-111111111111";
const SAM = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

async function click(name: string) {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name }));
  });
}

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("RemoveAttendeeButton", () => {
  it("calls removeAttendee with the session and attendee ids", async () => {
    removeMock.mockResolvedValue({});
    render(
      <RemoveAttendeeButton sessionId={SESSION} userId={SAM} displayName="Sam" />,
    );

    expect(screen.getByRole("button", { name: "Remove Sam" })).toBeTruthy();
    await click("Remove Sam");

    expect(removeMock).toHaveBeenCalledWith(SESSION, SAM, {}, expect.any(FormData));
  });

  it("names a profile with no name yet generically", () => {
    render(
      <RemoveAttendeeButton sessionId={SESSION} userId={SAM} displayName={null} />,
    );
    expect(screen.getByRole("button", { name: "Remove this student" })).toBeTruthy();
  });

  it("shows the database's refusal and refreshes the stale roster", async () => {
    removeMock.mockResolvedValue({ error: "You're not on the roster for this session." });
    render(
      <RemoveAttendeeButton sessionId={SESSION} userId={SAM} displayName="Sam" />,
    );

    await click("Remove Sam");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "You're not on the roster for this session.",
    );
    expect(router.refresh).toHaveBeenCalled();
  });
});
