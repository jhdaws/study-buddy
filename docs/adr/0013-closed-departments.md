# ADR 0013 — The Vanderbilt catalogue: a closed department list, courses still learned from use

**Status:** Proposed · **Date:** 2026-12-04
**Amends:** [ADR 0008](./0008-sprint-2-schema-decisions.md) rule 8
("departments and courses are learned from use"). Create-on-use now applies
to **courses only**.
**Comes from:** #115. Implemented by migration
`20261204221739_s9_closed_departments.sql`, `scripts/import-catalogue.mjs`
and `<CourseBox>`.

## Context

ADR 0008 opened the department list so that a student whose department was
missing could add it. In practice that meant:

- the create form, the study request form and the profile each had a
  department `<select>` with an "Add a department" option, and a second box
  for the number;
- anyone could create a department called anything, so typos and jokes became
  permanent, public rows (SEC-03 had to rate-limit them);
- only 5 departments and a few dozen courses were seeded, so most students
  met the "add it" path on their first session.

The university publishes its whole catalogue (Kuali, `vanderbilt.kuali.co`):
166 subjects and about 3,400 active courses with official titles. With that
list in hand there is no real case left for a student inventing a department.

## Decision

1. **The catalogue is imported, not typed.** `npm run catalogue:import`
   reads the Kuali course list (from the API, or a saved copy of it) and writes
   `data/departments.json` and `data/courses.json`. `scripts/build-seed.mjs`
   turns them into `supabase/seed.sql`, as before. *Amended 2026-12-06
   (BUG-30, #200):* the seed only reaches a
   local or CI database, so the departments and the courses also each go in
   a migration (`*_s9_closed_departments.sql`, `*_s9_catalogue_courses.sql`;
   the second was missed at first, BUG-30).
2. **Departments are a closed list, enforced by the database.** The
   migration inserts all 166 departments itself (hosted projects never get the
   seed automatically), drops the `departments_insert` policy and revokes
   `insert` on `departments` from `authenticated`. `get_or_create_course`
   raises `unknown_department` for a code that is not in the table, and
   `src/lib/errors.ts` maps it to "That department isn't in the Vanderbilt
   catalogue."
3. **Courses are still learned from use.** A real department with a course the
   catalogue lacks (a new special topics number, a grad seminar) is created on
   first use, without a title, exactly as ADR 0006 described. The SEC-03 limit
   still applies to courses.
4. **One course box everywhere.** The create and edit forms, the study
   request form, the `/sessions` filter and the profile use one searchable
   field (`<CourseBox>`, `GET /api/courses?q=`) that shows
   "CS 3251 · Intermediate Software Design". It submits one text field,
   `course`, which the server parses (`parseCourseText`), so it still works
   as a plain text box without JavaScript.
5. **Invented departments already in production are kept, not deleted.**
   A session must never be deleted or lose its course because of this change.
   The migration leaves existing rows alone; the team lists them with the query
   in the PR and either merges each into its real department (`merged_into`,
   after moving its courses) or leaves it. A kept one still works for its
   existing courses; no one can add a new course under it unless it is in the
   catalogue.

## Consequences

**Good.** Nobody has to add a department. Search finds a course by code,
number or title, and the titles are the official ones. A whole class of
junk rows, and the department half of the SEC-03 limit, are gone.

**Bad.** The catalogue goes stale: a new subject next year will be refused
until someone re-runs the import and ships a migration that inserts it.
The import is manual because the Kuali API is not reachable from CI or the
cloud sandboxes we use.

**Watch.** If students report "isn't in the Vanderbilt catalogue" for a
real department, re-run `npm run catalogue:import`, then add the new codes in a
new migration (never by editing this one).

## Rejected

- **Keep departments open and only seed the catalogue.** Cheaper, but leaves
  the typo and abuse problem, and the second form field, in place.
- **Close courses too.** The catalogue lags real offerings (special topics,
  new numbers). Refusing a real course the night before an exam is worse than
  a course row without a title.
- **Delete or rewrite invented departments in the migration.** Their courses
  are referenced by sessions and study requests, and merging needs a human to
  say which real department each one meant.
- **A `<datalist>`.** It works without JavaScript, but its matching and
  screen reader support vary too much between browsers to search 3,400
  courses by title.
