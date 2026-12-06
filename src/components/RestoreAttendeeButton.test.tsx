import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { restoreAttendee } from "@/app/sessions/actions";

import RestoreAttendeeButton from "./RestoreAttendeeButton";

vi.mock("@/app/sessions/actions", () => ({ restoreAttendee: vi.fn() }));
const restoreMock = vi.mocked(restoreAttendee);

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

describe("RestoreAttendeeButton", () => {
  it("calls restoreAttendee with the session and attendee ids", async () => {
    restoreMock.mockResolvedValue({});
    render(<RestoreAttendeeButton sessionId={SESSION} userId={SAM} displayName="Sam" />);

    expect(screen.getByRole("button", { name: "Allow Sam back" })).toBeTruthy();
    await click("Allow Sam back");

    expect(restoreMock).toHaveBeenCalledWith(SESSION, SAM, {}, expect.any(FormData));
  });

  it("names a profile with no name yet generically", () => {
    render(<RestoreAttendeeButton sessionId={SESSION} userId={SAM} displayName={null} />);
    expect(screen.getByRole("button", { name: "Allow this student back" })).toBeTruthy();
  });

  it("shows the database's refusal and refreshes the stale roster", async () => {
    restoreMock.mockResolvedValue({
      error: "That student isn't on the removed list for this session.",
    });
    render(<RestoreAttendeeButton sessionId={SESSION} userId={SAM} displayName="Sam" />);

    await click("Allow Sam back");

    expect((await screen.findByRole("alert")).textContent).toBe(
      "That student isn't on the removed list for this session.",
    );
    expect(router.refresh).toHaveBeenCalled();
  });
});
