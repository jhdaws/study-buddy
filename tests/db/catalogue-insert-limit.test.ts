import { randomUUID } from "node:crypto";

import type { Client, DatabaseError } from "pg";
import { afterEach, describe, expect, it } from "vitest";

import { CATALOGUE_INSERTS_PER_DAY, CATALOGUE_INSERTS_PER_HOUR } from "../../src/lib/limits";
import { createUser, signInAs } from "./auth-fixtures";
import { connect } from "./connection";

/**
 * SEC-03 (threat model T5) -- the per-student cap on new catalogue rows
 * (supabase/migrations/*_catalogue_insert_limit.sql).
 *
 * Since #115 (*_s9_closed_departments.sql) students cannot add departments
 * at all, so the cap that matters is the one on COURSES. Each course insert
 * here is what a direct `POST /rest/v1/courses` does: the signed-in
 * student's own INSERT, through S2's policy. Rows commit (other files share
 * this database), so every test gets its own department -- inserted as the
 * database owner, the way a catalogue migration would -- and fresh students,
 * whose counts start at zero.
 */

const open: Client[] = [];

async function connection(): Promise<Client> {
  const client = await connect();
  open.push(client);
  return client;
}

afterEach(async () => {
  await Promise.all(open.splice(0).map((client) => client.end()));
});

/**
 * A department no earlier run has used (Q + 7 hex digits), added as the
 * owner. Attributed to a throwaway student, like one invented before #115:
 * tests/db/seed.test.ts holds every department WITHOUT a creator to be
 * exactly the seeded set.
 */
async function newDepartment(): Promise<string> {
  const code = `Q${randomUUID().replaceAll("-", "").slice(0, 7).toUpperCase()}`;
  const admin = await connection();
  const owner = await createUser(admin, { displayName: "Old Department Owner" });
  await admin.query("insert into public.departments (code, created_by) values ($1, $2)", [
    code,
    owner,
  ]);
  return code;
}

/** A new student, and a connection signed in as them. */
async function student(): Promise<{ id: string; db: Client }> {
  const id = await createUser(await connection(), { displayName: "Limit Tester" });
  const db = await connection();
  await signInAs(db, id);
  return { id, db };
}

function addCourse(db: Client, createdBy: string, departmentCode: string, number: string) {
  return db.query(
    "insert into public.courses (department_code, number, created_by) values ($1, $2, $3)",
    [departmentCode, number, createdBy],
  );
}

async function addCourses(
  db: Client,
  createdBy: string,
  departmentCode: string,
  count: number,
  first = 1000,
): Promise<void> {
  for (let i = 0; i < count; i++) {
    await addCourse(db, createdBy, departmentCode, String(first + i));
  }
}

/** Moves every course `createdBy` added back in time, as an admin. */
async function backdateCourses(createdBy: string, interval: string): Promise<void> {
  const admin = await connection();
  await admin.query(
    "update public.courses set created_at = now() - $2::interval where created_by = $1",
    [createdBy, interval],
  );
}

function getOrCreateCourse(db: Client, departmentCode: string, courseNumber: string) {
  return db.query<{ id: string }>("select public.get_or_create_course($1, $2) as id", [
    departmentCode,
    courseNumber,
  ]);
}

async function refusal(promise: Promise<unknown>): Promise<DatabaseError> {
  const error = await promise.then(
    () => null,
    (reason: DatabaseError) => reason,
  );
  expect(error, "expected the insert to be refused").not.toBeNull();
  return error as DatabaseError;
}

async function courseCount(createdBy: string): Promise<number> {
  const admin = await connection();
  const { rows } = await admin.query<{ n: number }>(
    "select count(*)::int as n from public.courses where created_by = $1",
    [createdBy],
  );
  return rows[0].n;
}

describe("catalogue insert limit: per hour (SEC-03)", () => {
  it(`allows ${CATALOGUE_INSERTS_PER_HOUR} new courses an hour and refuses the next with catalogue_limit_reached`, async () => {
    const { id, db } = await student();
    const department = await newDepartment();
    await addCourses(db, id, department, CATALOGUE_INSERTS_PER_HOUR);

    const error = await refusal(addCourse(db, id, department, "1999"));
    expect(error.message).toBe("catalogue_limit_reached");
    expect(error.code).toBe("PT429"); // PostgREST answers HTTP 429
    expect(await courseCount(id)).toBe(CATALOGUE_INSERTS_PER_HOUR);
  });

  it("refuses a student's department insert outright: there is no grant to count (#115)", async () => {
    const { id, db } = await student();
    const error = await refusal(
      db.query("insert into public.departments (code, created_by) values ($1, $2)", [
        `Q${randomUUID().replaceAll("-", "").slice(0, 7).toUpperCase()}`,
        id,
      ]),
    );
    expect(error.code).toBe("42501");
  });

  it("counts each student separately", async () => {
    const department = await newDepartment();
    const first = await student();
    await addCourses(first.db, first.id, department, CATALOGUE_INSERTS_PER_HOUR);
    await refusal(addCourse(first.db, first.id, department, "1999"));

    const second = await student();
    await expect(addCourse(second.db, second.id, department, "1998")).resolves.toMatchObject({
      rowCount: 1,
    });
  });

  it("does not count rows older than the hour", async () => {
    const { id, db } = await student();
    const department = await newDepartment();
    await addCourses(db, id, department, CATALOGUE_INSERTS_PER_HOUR);
    await backdateCourses(id, "61 minutes");

    await expect(addCourse(db, id, department, "1999")).resolves.toMatchObject({ rowCount: 1 });
  });

  it("ignores a created_at the student sends: a row cannot be backdated out of the window", async () => {
    const { id, db } = await student();
    const department = await newDepartment();
    for (let i = 0; i < CATALOGUE_INSERTS_PER_HOUR; i++) {
      await db.query(
        "insert into public.courses (department_code, number, created_by, created_at) values ($1, $2, $3, '2000-01-01')",
        [department, String(1000 + i), id],
      );
    }

    const error = await refusal(addCourse(db, id, department, "1999"));
    expect(error.message).toBe("catalogue_limit_reached");
  });
});

describe("catalogue insert limit: per day (SEC-03)", () => {
  it(`refuses course ${CATALOGUE_INSERTS_PER_DAY + 1} within a day, even spread over hours, and forgets rows a day old`, async () => {
    const { id, db } = await student();
    const department = await newDepartment();
    // Three hours' worth, each moved out of the hourly window in turn.
    for (let added = 0; added < CATALOGUE_INSERTS_PER_DAY; added += CATALOGUE_INSERTS_PER_HOUR) {
      await addCourses(db, id, department, CATALOGUE_INSERTS_PER_HOUR, 1000 + added);
      await backdateCourses(id, "2 hours");
    }

    const error = await refusal(addCourse(db, id, department, "1999"));
    expect(error.message).toBe("catalogue_limit_reached");

    await backdateCourses(id, "25 hours");
    await expect(addCourse(db, id, department, "1999")).resolves.toMatchObject({ rowCount: 1 });
  });
});

describe("catalogue insert limit and get_or_create_course (SEC-03, S2)", () => {
  it("still creates a new course under a catalogue department, attributed to the caller", async () => {
    const { id, db } = await student();
    const department = await newDepartment();

    const { rows } = await getOrCreateCourse(db, department.toLowerCase(), "2100w");

    const admin = await connection();
    const course = await admin.query(
      "select department_code, number, created_by from public.courses where id = $1",
      [rows[0].id],
    );
    expect(course.rows).toEqual([{ department_code: department, number: "2100W", created_by: id }]);
  });

  it("lets a student at the limit still pick a course that already exists", async () => {
    const { db } = await student();
    const department = await newDepartment();
    for (let i = 0; i < CATALOGUE_INSERTS_PER_HOUR; i++) {
      await getOrCreateCourse(db, department, String(2000 + i));
    }

    // Seeded (data/courses.json): ON CONFLICT DO NOTHING, nothing new to count.
    const existing = await getOrCreateCourse(db, "cs", "3251");
    expect(existing.rows[0].id).toBeTruthy();
    // One this student added earlier in the hour, too.
    const own = await getOrCreateCourse(db, department, "2000");
    expect(own.rows[0].id).toBeTruthy();

    const error = await refusal(getOrCreateCourse(db, department, "2999"));
    expect(error.message).toBe("catalogue_limit_reached");
  });

  it("refuses an unknown department before anything is counted (#115)", async () => {
    const { id, db } = await student();
    const error = await refusal(getOrCreateCourse(db, "QNOTREAL", "1000"));
    expect(error.message).toBe("unknown_department");
    expect(await courseCount(id)).toBe(0);
  });
});

describe("catalogue insert limit under concurrency (SEC-03)", () => {
  it("lets only one of two simultaneous inserts take the last slot", async () => {
    const { id, db: a } = await student();
    const department = await newDepartment();
    await addCourses(a, id, department, CATALOGUE_INSERTS_PER_HOUR - 1);

    const b = await connection();
    await signInAs(b, id);
    const bPid = (await b.query<{ pid: number }>("select pg_backend_pid() as pid")).rows[0].pid;

    // A takes the last slot and holds its transaction open...
    await a.query("begin");
    await addCourse(a, id, department, "1998");

    // ...while B tries for one more. B must wait for A, not count without it.
    await b.query("begin");
    const bInsert = addCourse(b, id, department, "1999").then(
      () => null,
      (reason: DatabaseError) => reason,
    );

    const watcher = await connection();
    await expect
      .poll(
        async () =>
          (
            await watcher.query<{ n: number }>(
              `select count(*)::int as n from pg_locks
               where pid = $1 and locktype = 'advisory' and not granted`,
              [bPid],
            )
          ).rows[0].n,
        { timeout: 2_000 },
      )
      .toBeGreaterThan(0);

    await a.query("commit");
    const error = await bInsert;
    await b.query("rollback");

    expect(error?.message).toBe("catalogue_limit_reached");
    expect(await courseCount(id)).toBe(CATALOGUE_INSERTS_PER_HOUR);
  });
});
