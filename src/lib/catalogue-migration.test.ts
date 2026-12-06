// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import coursesJson from "../../data/courses.json";
import departmentsJson from "../../data/departments.json";

// BUG-30: hosted databases never run supabase/seed.sql, so the catalogue has
// to reach them through migrations. These tests fail if data/ is re-imported
// and nobody adds the migration that carries it to staging and production.

const MIGRATIONS = join(__dirname, "../../supabase/migrations");

function migration(suffix: string): string {
  const file = readdirSync(MIGRATIONS).find((name) => name.endsWith(suffix));
  if (!file) throw new Error(`No migration ending in ${suffix}`);
  return readFileSync(join(MIGRATIONS, file), "utf8");
}

/** The `('A', 'B', ...)` tuples of a migration's insert, unquoted. */
function tuples(sql: string): (string | null)[][] {
  const values = /values\n([\s\S]*?)\non conflict/.exec(sql)?.[1] ?? "";
  return values.split(",\n").map((line) =>
    [...line.matchAll(/'((?:[^']|'')*)'|null/g)].map((match) =>
      match[0] === "null" ? null : match[1].replaceAll("''", "'"),
    ),
  );
}

describe("the catalogue reaches hosted databases by migration (BUG-30)", () => {
  it("inserts every course in data/courses.json, with its title", () => {
    const rows = tuples(migration("_s9_catalogue_courses.sql"));
    expect(rows).toEqual(
      coursesJson.courses.map((course) => [course.department_code, course.number, course.title ?? null]),
    );
    expect(rows).toHaveLength(3443);
  });

  it("inserts every department in data/departments.json", () => {
    const codes = tuples(migration("_s9_closed_departments.sql")).map((row) => row[0]);
    expect(codes.sort()).toEqual(departmentsJson.departments.map((d) => d.code).sort());
  });

  it("never overwrites a title or name that is already there", () => {
    expect(migration("_s9_catalogue_courses.sql")).toMatch(
      /on conflict \(department_code, number\) do update\s+set title = coalesce\(public\.courses\.title, excluded\.title\)/,
    );
  });
});
