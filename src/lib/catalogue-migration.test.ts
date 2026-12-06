// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import coursesJson from "../../data/courses.json";
import departmentsJson from "../../data/departments.json";

// BUG-30: hosted databases never run supabase/seed.sql, so the catalogue has
// to reach them through migrations. These tests fail if data/ is re-imported
// and nobody adds the migration that carries it to staging and production.
//
// A later import adds a NEW migration (an applied one is never edited), so
// what is checked is the union of every catalogue migration, oldest first:
// departments in files ending `_closed_departments.sql` or
// `_catalogue_departments.sql`, courses in files ending
// `_catalogue_courses.sql` (data/README.md).

const MIGRATIONS = join(__dirname, "../../supabase/migrations");

function migrations(pattern: RegExp): string[] {
  const files = readdirSync(MIGRATIONS)
    .filter((name) => pattern.test(name))
    .sort();
  if (files.length === 0) throw new Error(`No migration matches ${pattern}`);
  return files.map((name) => readFileSync(join(MIGRATIONS, name), "utf8"));
}

const DEPARTMENT_MIGRATIONS = migrations(/_(closed|catalogue)_departments\.sql$/);
const COURSE_MIGRATIONS = migrations(/_catalogue_courses\.sql$/);

/** The `('A', 'B', ...)` tuples of a migration's first insert, unquoted. */
function tuples(sql: string): (string | null)[][] {
  const values = /values\n([\s\S]*?)\non conflict/.exec(sql)?.[1] ?? "";
  return values.split(",\n").map((line) =>
    [...line.matchAll(/'((?:[^']|'')*)'|null/g)].map((match) =>
      match[0] === "null" ? null : match[1].replaceAll("''", "'"),
    ),
  );
}

/**
 * What the migrations leave behind, keyed by `key`: an earlier non-null value
 * is kept, as the `coalesce` conflict rule keeps it.
 */
function union(sqls: string[], key: (row: (string | null)[]) => string): Map<string, string | null> {
  const result = new Map<string, string | null>();
  for (const row of sqls.flatMap(tuples)) {
    const value = row[row.length - 1];
    result.set(key(row), result.get(key(row)) ?? value);
  }
  return result;
}

describe("the catalogue reaches hosted databases by migration (BUG-30)", () => {
  it("inserts every course in data/courses.json, with its title", () => {
    const courses = union(COURSE_MIGRATIONS, ([code, number]) => `${code} ${number}`);
    const expected = new Map(
      coursesJson.courses.map((c) => [`${c.department_code} ${c.number}`, c.title ?? null]),
    );
    expect(courses.size).toBe(coursesJson.courses.length);
    expect(Object.fromEntries(courses)).toEqual(Object.fromEntries(expected));
  });

  it("inserts every department in data/departments.json, with its name", () => {
    const departments = union(DEPARTMENT_MIGRATIONS, ([code]) => code ?? "");
    const expected = new Map(departmentsJson.departments.map((d) => [d.code, d.name ?? null]));
    expect(departments.size).toBe(departmentsJson.departments.length);
    expect(Object.fromEntries(departments)).toEqual(Object.fromEntries(expected));
  });

  it("never overwrites a course title that is already there", () => {
    for (const sql of COURSE_MIGRATIONS) {
      expect(sql).toMatch(
        /on conflict \(department_code, number\) do update\s+set title = coalesce\(public\.courses\.title, excluded\.title\)/,
      );
    }
  });

  it("never overwrites a department name that is already there", () => {
    for (const sql of DEPARTMENT_MIGRATIONS) {
      expect(sql).toMatch(
        /on conflict \(code\) do update\s+set name = coalesce\((public\.)?departments\.name, excluded\.name\)/,
      );
    }
  });
});
