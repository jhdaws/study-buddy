// #142 (Group 3's review of #85, deferred): a signed-out Realtime listener
// learns nothing about who leaves which session.
//
// Realtime does not apply RLS to DELETE events, so the only thing keeping a
// leave's (session_id, user_id) from a signed-out (anon) listener is the
// `revoke all on public.session_attendees from anon` in *_live_roster.sql.
// tests/db/live-roster.test.ts checks that grant is gone; this checks what
// it is for, through a real Realtime server: CI's `e2e` job is the one that
// starts Realtime (the `db` job runs Postgres only).
//
// It drives the database through supabase-js rather than the browser: the
// question is what Realtime sends a listener, and a Node client receives
// exactly the same messages a page would. Students are created with the
// local stack's secret key (playwright.config.ts), so no emailed code is
// needed.
//
// Checked against a full local stack on 2026-12-04, including the failure
// it exists for: with `grant select on public.session_attendees to anon`
// put back, the signed-out listener received the leave's session_id and
// user_id, and this test fails. With the revoke, it receives either
// nothing or a DELETE with an empty record (as *_live_roster.sql notes) --
// so the assertion is "no ids", not "no message".

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { expect, test } from "@playwright/test";

import { FIXTURE_LOCATIONS } from "../../src/lib/fixtures";
import { connect } from "../db/connection";
import { E2E_PASSWORD, newStudentEmail } from "./helpers";

type Change = { eventType: string; new: Record<string, unknown>; old: Record<string, unknown> };

function settings() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const secretKey = process.env.SUPABASE_SECRET_KEY;
  if (!url || !anonKey || !secretKey) {
    throw new Error("No local Supabase settings; see playwright.config.ts.");
  }
  return { url, anonKey, secretKey };
}

function client(key: string): SupabaseClient {
  return createClient(settings().url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** A confirmed student, signed in with a password on their own client. */
async function signedInStudent(admin: SupabaseClient, name: string) {
  const email = newStudentEmail(name);
  const created = await admin.auth.admin.createUser({
    email,
    password: E2E_PASSWORD,
    email_confirm: true,
  });
  if (created.error) throw created.error;
  const student = client(settings().anonKey);
  const signedIn = await student.auth.signInWithPassword({ email, password: E2E_PASSWORD });
  if (signedIn.error) throw signedIn.error;
  // The name step (journey 1): join_session refuses a student without one.
  const named = await student.from("profiles").update({ display_name: name }).eq("id", created.data.user.id);
  if (named.error) throw named.error;
  await student.realtime.setAuth();
  return { client: student, id: created.data.user.id };
}

/**
 * Listens the way the session page does (src/lib/live-roster.ts): joins
 * filtered to the session, every leave unfiltered. Resolves once subscribed.
 */
function listen(listener: SupabaseClient, sessionId: string, into: Change[]) {
  const record = (payload: Change) => into.push(payload);
  return new Promise<() => void>((resolve, reject) => {
    const channel = listener
      .channel(`test-roster:${sessionId}:${crypto.randomUUID()}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "session_attendees",
          filter: `session_id=eq.${sessionId}`,
        },
        record,
      )
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "session_attendees" }, record)
      .subscribe((status, error) => {
        if (status === "SUBSCRIBED") resolve(() => void listener.removeChannel(channel));
        else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          reject(error ?? new Error(`Realtime subscription ${status}`));
        }
      });
  });
}

test("signed-out listener (#142, US-23): a leave reaches a signed-in watcher with its ids, and a signed-out one without", async () => {
  test.setTimeout(60_000);
  const { secretKey, anonKey } = settings();
  const admin = client(secretKey);

  const host = await signedInStudent(admin, "realtime142host");
  const joiner = await signedInStudent(admin, "realtime142join");
  const watcher = await signedInStudent(admin, "realtime142watch");

  // The session, set up as the server would leave it: the host seated first.
  const db = await connect();
  let sessionId: string;
  try {
    const course = await db.query<{ id: string }>("select id from public.courses order by id limit 1");
    const inserted = await db.query<{ id: string }>(
      `insert into public.sessions
         (host_id, course_id, location_id, location_label, room, topic, starts_at, ends_at, capacity)
       values ($1, $2, $3, 'Featheringill Hall', '134', 'Realtime #142',
               now() + interval '1 hour', now() + interval '2 hours', 4)
       returning id`,
      [host.id, course.rows[0].id, FIXTURE_LOCATIONS[0].id],
    );
    sessionId = inserted.rows[0].id;
    await db.query("insert into public.session_attendees (session_id, user_id) values ($1, $2)", [
      sessionId,
      host.id,
    ]);
  } finally {
    await db.end();
  }

  const signedOut = client(anonKey);
  const heardSignedOut: Change[] = [];
  const heardWatcher: Change[] = [];
  const stops = await Promise.all([
    listen(signedOut, sessionId, heardSignedOut),
    listen(watcher.client, sessionId, heardWatcher),
  ]);

  try {
    const joined = await joiner.client.rpc("join_session", { session_id: sessionId });
    expect(joined.error).toBeNull();
    const left = await joiner.client.rpc("leave_session", { session_id: sessionId });
    expect(left.error).toBeNull();

    // The control: Realtime is running and delivered the leave, ids and all,
    // to a signed-in student -- so silence below means "withheld", not "down".
    await expect
      .poll(() => heardWatcher.filter((change) => change.eventType === "DELETE").map((change) => change.old))
      .toContainEqual({ session_id: sessionId, user_id: joiner.id });

    // Give the signed-out listener the same chance, and then some.
    await new Promise((resolve) => setTimeout(resolve, 3_000));

    const leaked = JSON.stringify(heardSignedOut);
    expect(leaked, "a signed-out listener was sent a session id").not.toContain(sessionId);
    expect(leaked, "a signed-out listener was sent a student id").not.toContain(joiner.id);
    expect(leaked, "a signed-out listener was sent a student id").not.toContain(host.id);
    // Anything it does get is an empty record: no join, no ids at all.
    for (const change of heardSignedOut) {
      expect(change.eventType).toBe("DELETE");
      expect(change.old).toEqual({});
    }
  } finally {
    for (const stop of stops) stop();
    await Promise.all([signedOut, host.client, joiner.client, watcher.client].map((c) => c.removeAllChannels()));
  }
});
