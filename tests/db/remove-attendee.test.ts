import type { Client, DatabaseError } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { connect } from "./connection";

/**
 * S11 · Host can remove a disruptive attendee (US-13),
 * *_s11_us_13_remove_attendee.sql.
 *
 *   - remove_attendee: host only; frees the seat; records the removal;
 *     refuses self, non-host, cancelled/ended, not on roster.
 *   - join_session refuses a removed student with cannot_join_session
 *     (same family as a block), never advertising "removed".
 *   - session_removals: no client grants (SECURITY DEFINER only).
 *
 * Harness as in blocks.test.ts: one connection, each test in a rolled-back
 * transaction, asUser() for SET LOCAL ROLE plus the JWT claims auth.uid()
 * reads.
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

async function createStudent(name: string): Promise<string> {
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id",
    [`${name}.s11test.${Math.random().toString(36).slice(2, 10)}@vanderbilt.edu`],
  );
  await db.query("update public.profiles set display_name = $2 where id = $1", [rows[0].id, name]);
  return rows[0].id;
}

async function createCourse(): Promise<string> {
  const department = `ZZ${Math.random().toString(36).slice(2, 8).toUpperCase().replace(/[^A-Z]/g, "Q")}`;
  await db.query("insert into public.departments (code) values ($1)", [department]);
  const { rows } = await db.query<{ id: string }>(
    `insert into public.courses (department_code, number, title) values ($1, '3251', 'Test Course')
     returning id`,
    [department],
  );
  return rows[0].id;
}

let locationId: string;
let courseId: string;

beforeAll(async () => {
  const setup = await connect();
  try {
    const { rows } = await setup.query<{ id: string }>(
      `insert into public.locations (place_id, lat, lng)
       values ('ChIJ-test-s11-featheringill-hall', 36.1447, -86.8027)
       on conflict (place_id) do update set lat = excluded.lat
       returning id`,
    );
    locationId = rows[0].id;
  } finally {
    await setup.end();
  }
});

beforeEach(async () => {
  courseId = await createCourse();
});

async function hostSession(hostId: string): Promise<string> {
  const startsAt = new Date(Date.now() + 60 * 60 * 1000);
  const endsAt = new Date(Date.now() + 120 * 60 * 1000);
  const { rows } = await asUser(hostId, () =>
    db.query<{ id: string }>(
      `select (public.create_session(
         $1::uuid, $2::uuid, $3::text, $4::text, $5::text,
         $6::timestamptz, $7::timestamptz, $8::integer
       )).id`,
      [
        courseId,
        locationId,
        "Featheringill Hall",
        "134",
        "S11 test session",
        startsAt.toISOString(),
        endsAt.toISOString(),
        4,
      ],
    ),
  );
  return rows[0].id;
}

async function joinSession(studentId: string, sessionId: string) {
  return asUser(studentId, () => attempt("select * from public.join_session($1)", [sessionId]));
}

async function removeAttendee(hostId: string, sessionId: string, userId: string) {
  return asUser(hostId, () =>
    attempt("select public.remove_attendee($1, $2)", [sessionId, userId]),
  );
}

describe("session_removals grants", () => {
  it("gives authenticated and anon no privileges", async () => {
    const { rows } = await db.query<{ grantee: string; privilege: string }>(`
      select grantee, privilege_type as privilege
      from information_schema.role_table_grants
      where table_schema = 'public'
        and table_name = 'session_removals'
        and grantee in ('anon', 'authenticated', 'PUBLIC')
    `);
    expect(rows).toEqual([]);
  });
});

describe("remove_attendee (S11, US-13)", () => {
  it("refuses anon with permission denied (no EXECUTE grant)", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);

    // asUser(null) is SET ROLE anon — the grant never lets the call in, so
    // the body never raises not_signed_in (same pattern as BUG-08 / N1).
    const result = await asUser(null, () =>
      attempt("select public.remove_attendee($1, $2)", [sessionId, student]),
    );
    expect(result.error?.code).toBe("42501");
    expect(result.error?.message).toMatch(/permission denied for function remove_attendee/);
  });

  it("rejects authenticated with no JWT (auth.uid() null) as not_signed_in", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);

    await db.query("set local role authenticated");
    await db.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify({ role: "authenticated" }),
    ]);
    try {
      const result = await attempt("select public.remove_attendee($1, $2)", [
        sessionId,
        student,
      ]);
      expect(result.error?.message).toMatch(/not_signed_in/);
    } finally {
      await db.query("reset role");
    }
  });

  it("rejects a non-host", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const other = await createStudent("Other");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);

    const result = await removeAttendee(other, sessionId, student);
    expect(result.error?.message).toBe("not_session_host");
  });

  it("rejects removing yourself", async () => {
    const host = await createStudent("Host");
    const sessionId = await hostSession(host);

    const result = await removeAttendee(host, sessionId, host);
    expect(result.error?.message).toBe("cannot_remove_self");
  });

  it("rejects a student not on the roster", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);

    const result = await removeAttendee(host, sessionId, student);
    expect(result.error?.message).toBe("not_joined");
  });

  it("removes the attendee, frees the seat, and records the removal", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);

    const result = await removeAttendee(host, sessionId, student);
    expect(result.error).toBeUndefined();

    const roster = await db.query(
      "select 1 from public.session_attendees where session_id = $1 and user_id = $2",
      [sessionId, student],
    );
    expect(roster.rows).toEqual([]);

    const seats = await db.query<{ count: string }>(
      "select count(*) from public.session_attendees where session_id = $1",
      [sessionId],
    );
    expect(Number(seats.rows[0].count)).toBe(1);

    const removals = await db.query(
      "select user_id, removed_by from public.session_removals where session_id = $1",
      [sessionId],
    );
    expect(removals.rows).toEqual([{ user_id: student, removed_by: host }]);
  });

  it("refuses a cancelled session", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);
    await db.query(`update public.sessions set status = 'cancelled' where id = $1`, [sessionId]);

    const result = await removeAttendee(host, sessionId, student);
    expect(result.error?.message).toBe("session_cancelled");
  });
});

describe("join_session refuses a removed student", () => {
  it("refuses with cannot_join_session, never seating them again", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await joinSession(student, sessionId);
    await removeAttendee(host, sessionId, student);

    const result = await joinSession(student, sessionId);
    expect(result.error?.message).toBe("cannot_join_session");

    const roster = await db.query(
      "select 1 from public.session_attendees where session_id = $1 and user_id = $2",
      [sessionId, student],
    );
    expect(roster.rows).toEqual([]);
  });

  it("leaves another student's join alone after a removal", async () => {
    const host = await createStudent("Host");
    const removed = await createStudent("Removed");
    const other = await createStudent("Other");
    const sessionId = await hostSession(host);
    await joinSession(removed, sessionId);
    await removeAttendee(host, sessionId, removed);

    const result = await joinSession(other, sessionId);
    expect(result.error).toBeUndefined();
  });
});
