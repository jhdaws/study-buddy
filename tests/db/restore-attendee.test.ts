import type { Client, DatabaseError } from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

import { connect } from "./connection";

/**
 * S11 follow-up · Host can undo a removal (US-13),
 * *_s11_us_13_undo_remove_attendee.sql.
 *
 *   - restore_attendee: host only; deletes the session_removals row so the
 *     student can join again; refuses non-host, anon, non-removed student,
 *     cancelled/ended sessions.
 *   - list_session_removals: host only; returns removed students with display
 *     names; refuses non-host and anon.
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

async function createStudent(name: string | null): Promise<string> {
  const slug = name ?? "unnamed";
  const { rows } = await db.query<{ id: string }>(
    "insert into auth.users (id, email) values (gen_random_uuid(), $1) returning id",
    [`${slug}.s11undo.${Math.random().toString(36).slice(2, 10)}@vanderbilt.edu`],
  );
  if (name !== null) {
    await db.query("update public.profiles set display_name = $2 where id = $1", [rows[0].id, name]);
  }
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
       values ('ChIJ-test-s11-undo-featheringill', 36.1447, -86.8027)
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
        "Undo removal test session",
        startsAt.toISOString(),
        endsAt.toISOString(),
        4,
      ],
    ),
  );
  return rows[0].id;
}

async function join(userId: string, sessionId: string) {
  return asUser(userId, () => attempt("select public.join_session($1)", [sessionId]));
}

async function remove(hostId: string, sessionId: string, userId: string) {
  return asUser(hostId, () => attempt("select public.remove_attendee($1, $2)", [sessionId, userId]));
}

async function restore(hostId: string, sessionId: string, userId: string) {
  return asUser(hostId, () =>
    attempt("select public.restore_attendee($1, $2)", [sessionId, userId]),
  );
}

describe("restore_attendee (S11 follow-up, US-13)", () => {
  it("denies anon (no execute grant)", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await join(student, sessionId);
    await remove(host, sessionId, student);

    const result = await asUser(null, () =>
      attempt("select public.restore_attendee($1, $2)", [sessionId, student]),
    );
    expect(result.error?.code).toBe("42501");
  });

  it("refuses a non-host", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const other = await createStudent("Other");
    const sessionId = await hostSession(host);
    await join(student, sessionId);
    await remove(host, sessionId, student);

    const result = await restore(other, sessionId, student);
    expect(result.error?.message).toBe("not_session_host");
  });

  it("restores a removed student so they can join again", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await join(student, sessionId);
    await remove(host, sessionId, student);

    const blockedJoin = await join(student, sessionId);
    expect(blockedJoin.error?.message).toBe("cannot_join_session");

    const restored = await restore(host, sessionId, student);
    expect(restored.error).toBeUndefined();

    const rejoined = await join(student, sessionId);
    expect(rejoined.error).toBeUndefined();
  });

  it("refuses to restore a student who was not removed", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);

    const result = await restore(host, sessionId, student);
    expect(result.error?.message).toBe("not_removed");
  });

  it("refuses on a cancelled session", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await join(student, sessionId);
    await remove(host, sessionId, student);
    await asUser(host, () => db.query("select public.cancel_session($1)", [sessionId]));

    const result = await restore(host, sessionId, student);
    expect(result.error?.message).toBe("session_cancelled");
  });

  it("refuses on an ended session", async () => {
    const host = await createStudent("Host");
    const student = await createStudent("Student");
    const sessionId = await hostSession(host);
    await join(student, sessionId);
    await remove(host, sessionId, student);
    await db.query(
      `update public.sessions
       set starts_at = now() - interval '2 hours', ends_at = now() - interval '1 hour'
       where id = $1`,
      [sessionId],
    );

    const result = await restore(host, sessionId, student);
    expect(result.error?.message).toBe("session_ended");
  });
});

describe("list_session_removals (S11 follow-up, US-13)", () => {
  it("denies anon and refuses a non-host", async () => {
    const host = await createStudent("Host");
    const other = await createStudent("Other");
    const sessionId = await hostSession(host);

    const anonResult = await asUser(null, () =>
      attempt("select * from public.list_session_removals($1)", [sessionId]),
    );
    expect(anonResult.error?.code).toBe("42501");

    const otherResult = await asUser(other, () =>
      attempt("select * from public.list_session_removals($1)", [sessionId]),
    );
    expect(otherResult.error?.message).toBe("not_session_host");
  });

  it("returns removed students for the host and drops them after restore", async () => {
    const host = await createStudent("Host");
    const sam = await createStudent("Sam");
    const unnamed = await createStudent("Temp");
    const sessionId = await hostSession(host);
    expect((await join(sam, sessionId)).error).toBeUndefined();
    expect((await join(unnamed, sessionId)).error).toBeUndefined();
    expect((await remove(host, sessionId, sam)).error).toBeUndefined();
    expect((await remove(host, sessionId, unnamed)).error).toBeUndefined();
    // Simulate a profile whose display_name is null.
    await db.query("update public.profiles set display_name = null where id = $1", [unnamed]);

    const listed = await asUser(host, () =>
      attempt("select user_id, display_name from public.list_session_removals($1)", [sessionId]),
    );
    expect(listed.error).toBeUndefined();
    expect(listed.rows).toEqual(
      expect.arrayContaining([
        { user_id: sam, display_name: "Sam" },
        { user_id: unnamed, display_name: null },
      ]),
    );

    expect((await restore(host, sessionId, sam)).error).toBeUndefined();
    const afterRestore = await asUser(host, () =>
      attempt("select user_id from public.list_session_removals($1)", [sessionId]),
    );
    expect(afterRestore.rows.map((r) => r.user_id)).toEqual([unnamed]);
  });
});
