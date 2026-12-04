// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from "vitest";

import { countDueSessionReminders, listDueSessionReminders } from "./session-reminders";

// The two RPCs (N2/US-10) with the database replaced. The policies and
// functions themselves are tested against real Postgres in
// tests/db/session-reminders.test.ts.

const server = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ rpc: server.rpc }),
}));

beforeEach(() => {
  server.rpc.mockReset();
});

describe("countDueSessionReminders", () => {
  it("returns the count the database gives back", async () => {
    server.rpc.mockResolvedValue({ data: 2, error: null });

    expect(await countDueSessionReminders()).toBe(2);
    expect(server.rpc).toHaveBeenCalledWith("count_due_session_reminders");
  });

  it("throws rather than hiding a database error behind a count", async () => {
    server.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(countDueSessionReminders()).rejects.toThrow(/could not count/i);
  });

  it("treats a null count as zero", async () => {
    server.rpc.mockResolvedValue({ data: null, error: null });

    expect(await countDueSessionReminders()).toBe(0);
  });
});

describe("listDueSessionReminders", () => {
  it("maps each row from the database's snake_case shape", async () => {
    server.rpc.mockResolvedValue({
      data: [
        {
          session_id: "s1",
          topic: "Midterm review",
          starts_at: "2026-11-12T18:00:00.000Z",
          ends_at: "2026-11-12T19:00:00.000Z",
          location_label: "Central Library",
        },
      ],
      error: null,
    });

    expect(await listDueSessionReminders()).toEqual([
      {
        sessionId: "s1",
        topic: "Midterm review",
        startsAt: "2026-11-12T18:00:00.000Z",
        endsAt: "2026-11-12T19:00:00.000Z",
        locationLabel: "Central Library",
      },
    ]);
    expect(server.rpc).toHaveBeenCalledWith("due_session_reminders");
  });

  it("returns an empty list rather than null", async () => {
    server.rpc.mockResolvedValue({ data: null, error: null });

    expect(await listDueSessionReminders()).toEqual([]);
  });

  it("throws on a database error", async () => {
    server.rpc.mockResolvedValue({ data: null, error: { message: "boom" } });

    await expect(listDueSessionReminders()).rejects.toThrow(/could not load/i);
  });
});
