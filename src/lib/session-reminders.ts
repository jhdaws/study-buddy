// N2 · US-10: a reminder 30 minutes before a session you joined or are
// hosting starts. Owner: Tapan.
//
// Same mechanism as N1/US-17 (course-notifications.ts): SERVER ONLY, reads
// go through the cookie-bound client so they run as the signed-in student,
// and both calls are RPCs rather than table reads -- `session_reminders` has
// RLS on, no policy and no client grant at all
// (*_n2_us_10_session_reminders.sql), so these two SECURITY DEFINER
// functions are the only way to read or record a reminder.
//
// Each function throws on a database error -- callers decide at the call
// site whether a failed read is a silent 0 (the nav badge) or should surface.

import "server-only";

import { createClient } from "@/lib/supabase/server";

/** One session the nav badge or Home's "Starting soon" section has to show. */
export type DueSessionReminder = {
  sessionId: string;
  topic: string;
  /** ISO 8601 in UTC, like SessionListItem's. */
  startsAt: string;
  endsAt: string;
  locationLabel: string;
};

/**
 * How many of the student's sessions (joined or hosted) start within 30
 * minutes and have not been shown yet. No side effect -- safe to call on
 * every page's render, not only Home, for the nav badge.
 */
export async function countDueSessionReminders(): Promise<number> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("count_due_session_reminders");
  if (error) {
    throw new Error(`Could not count due reminders: ${error.message}`);
  }
  return data ?? 0;
}

/**
 * The reminders due right now, soonest first. Side effect: records every one
 * returned as shown, so the next call -- the next time the student opens
 * Home -- does not repeat it.
 */
export async function listDueSessionReminders(): Promise<DueSessionReminder[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("due_session_reminders");
  if (error) {
    throw new Error(`Could not load due reminders: ${error.message}`);
  }
  return (data ?? []).map((row) => ({
    sessionId: row.session_id,
    topic: row.topic,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    locationLabel: row.location_label,
  }));
}
