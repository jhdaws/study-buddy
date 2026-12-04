import type { Client, DatabaseError } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { connect } from "./connection";

/**
 * N2 · US-10 -- "a reminder 30 minutes before a session you joined"
 * (supabase/migrations/*_n2_us_10_session_reminders.sql).
 *
 *   - count_due_session_reminders(): read-only count, for the nav badge.
 *   - due_session_reminders(): the list shown to the student; records every
 *     row returned as shown in the same statement.
 *
 * Both are SECURITY DEFINER and the only way to touch session_reminders at
 * all -- the table has RLS on, no policy and no client grant, not even for
 * the row's own student (see the migration's section 1, and BUG-27 for why
 * it is a table and not a column on session_attendees). That is checked
 * directly below, alongside the reminder logic itself.
 *
 * Harness as in new-in-your-courses.test.ts: one connection, each test in a
 * rolled-back transaction, asUser() for SET LOCAL ROLE plus the JWT claims
 * auth.uid() reads.
 */

let db: Client;

beforeAll(async () => {
  db = await connect();
});

afterAll(async () => {
  await db?.end();
});

beforeEach(async () => {
  await db.query("begin");
});

afterEach(async () => {
  await db.query("rollback");
});

type Attempt = { error?: DatabaseError; rowCount: number | null; rows: Record<string, unknown>[] };

/** Run a statement that may fail without aborting the test's transaction. */
async function attempt(sql: string, params: unknown[] = []): Promise<Attempt> {
  await db.query("savepoint attempt");
  try {
    const result = await db.query(sql, params);
    await db.query("release savepoint attempt");
    return { rowCount: result.rowCount, rows: result.rows };
  } catch (error) {
    await db.query("rollback to savepoint attempt");
    return { error: error as DatabaseError, rowCount: null, rows: [] };
  }
}

/** Run `fn` as the Data API would for this user (null: signed out, `anon`). */
async function asUser<T>(userId: string | null, fn: () => Promise<T>): Promise<T> {
  const role = userId ? "authenticated" : "anon";
  const claims = userId ? { sub: userId, role } : { role };
  await db.query(`set local role ${role}`);
  await db.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)]);
  try {
    return await fn();
  } finally {
    await db.query("reset role");
  }
}

/** An auth user (A2's trigger makes the profile) with a display name. */
async function createStudent(name: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id",
    [`${name}.n2test.${Math.random().toString(36).slice(2, 10)}@vanderbilt.edu`],
  );
  await db.query("update public.profiles set display_name = $2 where id = $1", [rows[0].id, name]);
  return rows[0].id;
}

let locationId: string;
let courseId: string;

beforeAll(async () => {
  const setup = await connect();
  try {
    const { rows: loc } = await setup.query<{ id: string }>(
      `insert into public.locations (place_id, lat, lng)
       values ('ChIJ-test-n2-featheringill-hall', 36.1447, -86.8027)
       on conflict (place_id) do update set lat = excluded.lat
       returning id`,
    );
    locationId = loc[0].id;

    const { rows: owner } = await setup.query<{ id: string }>(
      "insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id",
      [`n2-test-owner.${Math.random().toString(36).slice(2, 10)}@vanderbilt.edu`],
    );

    const department = `ZZ${Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z]/g, "Q")}`;
    await setup.query("insert into public.departments (code, created_by) values ($1, $2)", [
      department,
      owner[0].id,
    ]);
    const { rows: course } = await setup.query<{ id: string }>(
      `insert into public.courses (department_code, number, title, created_by)
       values ($1, '3251', 'Test Course', $2)
       returning id`,
      [department, owner[0].id],
    );
    courseId = course[0].id;
  } finally {
    await setup.end();
  }
});

type SessionOptions = { status?: "open" | "cancelled"; startsInMinutes?: number };

/**
 * A session hosted by `hostId`, with the host already on its roster --
 * create_session()'s own behaviour (S1), reproduced by hand because this
 * runs as the connection's own role (not `authenticated`), bypassing RLS so
 * a test can pick starts_at freely.
 */
async function hostSession(hostId: string, options: SessionOptions = {}): Promise<string> {
  const startsAt = new Date(Date.now() + (options.startsInMinutes ?? 25) * 60 * 1000);
  const endsAt = new Date(startsAt.getTime() + 60 * 60 * 1000);

  const { rows } = await db.query<{ id: string }>(
    `insert into public.sessions
       (host_id, course_id, location_id, location_label, room, topic,
        starts_at, ends_at, capacity, status)
     values ($1, $2, $3, 'Featheringill Hall', '134', 'N2 test session', $4, $5, 4, $6)
     returning id`,
    [hostId, courseId, locationId, startsAt.toISOString(), endsAt.toISOString(), options.status ?? "open"],
  );
  await db.query("insert into public.session_attendees (session_id, user_id) values ($1, $2)", [
    rows[0].id,
    hostId,
  ]);
  return rows[0].id;
}

/** Adds `userId` to `sessionId`'s roster, bypassing join_session(). */
async function addAttendee(sessionId: string, userId: string): Promise<void> {
  await db.query("insert into public.session_attendees (session_id, user_id) values ($1, $2)", [
    sessionId,
    userId,
  ]);
}

async function countDue(studentId: string): Promise<number> {
  const { rows } = await asUser(studentId, () =>
    db.query<{ count_due_session_reminders: number }>("select public.count_due_session_reminders()"),
  );
  return rows[0].count_due_session_reminders;
}

async function listDue(studentId: string): Promise<{ session_id: string; topic: string }[]> {
  const { rows } = await asUser(studentId, () =>
    db.query<{ session_id: string; topic: string }>("select * from public.due_session_reminders()"),
  );
  return rows;
}

describe("count_due_session_reminders / due_session_reminders", () => {
  it("counts a session the student joined, starting in 25 minutes", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });
    await addAttendee(sessionId, me);

    expect(await countDue(me)).toBe(1);
    const list = await listDue(me);
    expect(list.map((row) => row.session_id)).toEqual([sessionId]);
  });

  it("counts a session the student is hosting themselves", async () => {
    const host = await createStudent("Host");
    await hostSession(host, { startsInMinutes: 25 });

    expect(await countDue(host)).toBe(1);
  });

  it("does not count a session more than 30 minutes out", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 45 });
    await addAttendee(sessionId, me);

    expect(await countDue(me)).toBe(0);
    expect(await listDue(me)).toEqual([]);
  });

  it("does not count a session that has already started", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: -5 });
    await addAttendee(sessionId, me);

    expect(await countDue(me)).toBe(0);
  });

  it("does not count a cancelled session", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 25, status: "cancelled" });
    await addAttendee(sessionId, me);

    expect(await countDue(me)).toBe(0);
  });

  it("does not count a session the student is not on the roster of", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    await hostSession(host, { startsInMinutes: 25 });

    expect(await countDue(me)).toBe(0);
  });

  it("due_session_reminders() marks it shown: the same session is not returned twice", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });
    await addAttendee(sessionId, me);

    expect(await listDue(me)).toHaveLength(1);
    expect(await listDue(me)).toEqual([]);
    expect(await countDue(me)).toBe(0);
  });

  it("one student's reminder does not mark it shown for another student on the same roster", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });
    await addAttendee(sessionId, me);

    await listDue(host);
    expect(await countDue(me)).toBe(1);
  });
});

describe("session_reminders has no client grant -- not even for its own row", () => {
  it("refuses a signed-in student reading the table directly, even their own reminder", async () => {
    const host = await createStudent("Host");
    await hostSession(host, { startsInMinutes: 25 });
    await listDue(host);

    const result = await asUser(host, () => attempt("select * from public.session_reminders"));
    expect(result.error?.code).toBe("42501");
  });

  it("refuses a signed-in student writing it, so they cannot mark or unmark a reminder", async () => {
    const host = await createStudent("Host");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });

    const insert = await asUser(host, () =>
      attempt("insert into public.session_reminders (session_id, user_id) values ($1, $2)", [sessionId, host]),
    );
    expect(insert.error?.code).toBe("42501");

    await listDue(host);
    const remove = await asUser(host, () => attempt("delete from public.session_reminders"));
    expect(remove.error?.code).toBe("42501");
  });

  it("refuses a signed-out visitor", async () => {
    const result = await asUser(null, () => attempt("select * from public.session_reminders"));
    expect(result.error?.code).toBe("42501");
  });
});

describe("session_attendees is untouched (BUG-27)", () => {
  it("select * still returns exactly the three roster columns", async () => {
    const host = await createStudent("Host");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });

    const result = await asUser(host, () =>
      attempt("select * from public.session_attendees where session_id = $1", [sessionId]),
    );
    expect(result.error).toBeUndefined();
    expect(Object.keys(result.rows[0] ?? {}).sort()).toEqual(["joined_at", "session_id", "user_id"]);
  });

  it("a whole-row read still works -- what PostgREST's `session_attendees (count)` embed builds", async () => {
    const host = await createStudent("Host");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });

    const result = await asUser(host, () =>
      attempt(
        `select s.id, (select json_agg(sa) from public.session_attendees sa where sa.session_id = s.id) as roster
         from public.sessions s where s.id = $1`,
        [sessionId],
      ),
    );
    expect(result.error).toBeUndefined();
    expect(result.rows).toHaveLength(1);
  });
});

describe("a reminder belongs to the roster row", () => {
  it("leaving the session deletes the reminder, so rejoining reminds again", async () => {
    const host = await createStudent("Host");
    const me = await createStudent("Me");
    const sessionId = await hostSession(host, { startsInMinutes: 25 });
    await addAttendee(sessionId, me);

    expect(await listDue(me)).toHaveLength(1);
    await db.query("delete from public.session_attendees where session_id = $1 and user_id = $2", [sessionId, me]);
    await addAttendee(sessionId, me);
    expect(await countDue(me)).toBe(1);
  });

  it("returns several due sessions soonest first", async () => {
    const host = await createStudent("Host");
    const later = await hostSession(host, { startsInMinutes: 25 });
    const sooner = await hostSession(host, { startsInMinutes: 10 });

    expect((await listDue(host)).map((row) => row.session_id)).toEqual([sooner, later]);
  });
});

describe("both functions refuse a signed-out caller", () => {
  it("count_due_session_reminders", async () => {
    const result = await asUser(null, () => attempt("select public.count_due_session_reminders()"));
    expect(result.error?.code).toBe("42501");
  });

  it("due_session_reminders", async () => {
    const result = await asUser(null, () => attempt("select * from public.due_session_reminders()"));
    expect(result.error?.code).toBe("42501");
  });
});
