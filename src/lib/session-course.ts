// The shareable course filter on /sessions (US-06, S8).
//
// `?course=CS-3251` is read by the page, handed to listSessions(), and written
// by the course chips in SessionBrowser. Kept in its own module so the page
// (server), the browser component, and the tests can share one parser -- the
// format is the contract a shared link has to keep working.
//
// Client-safe: no server-only imports. Pure functions, unit tested in
// session-course.test.ts.

/** The search-param name. Spelled once so a rename cannot drift. */
export const COURSE_PARAM = "course";

// Normalisers inlined rather than imported from validation.ts: this module
// is imported by SessionBrowser (a Client Component), and validation.ts
// pulls zod -- every locale -- into the browser bundle (see limits.ts).
// Keep these identical to normalizeDepartmentCode / normalizeCourseNumber.
function normalizeDepartmentCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}
function normalizeCourseNumber(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

/** A course as the filter carries it -- no title, just what the URL holds. */
export type CourseFilter = {
  departmentCode: string;
  number: string;
};

/**
 * `CS-3251` from a CourseFilter. Hyphen, not a space: spaces in query
 * strings are awkward to share, and the human-readable `CS 3251` already
 * belongs to formatCourseCode().
 */
export function formatCourseParam(course: CourseFilter): string {
  return `${course.departmentCode}-${course.number}`;
}

/**
 * The create-session form, prefilled with `course`:
 * `/sessions/new?department=CS&course=3251` (#124, read by
 * src/app/sessions/new/page.tsx). Every "Host one"-style link that names a
 * course goes through this, so none of them opens an empty form (BUG-35).
 */
export function hostSessionHref(course: CourseFilter): string {
  const params = new URLSearchParams({ department: course.departmentCode, course: course.number });
  return `/sessions/new?${params.toString()}`;
}

/**
 * Parse `?course=CS-3251` (or a mistyped cousin) into a CourseFilter.
 *
 * Returns null when the value is missing, empty, or not a course: a shared
 * link with a typo should not filter the list into nothing by accident, and
 * the chips only ever write what this accepts. Normalised with S2's
 * normalisers so `cs-3251` and `CS-3251` are the same filter.
 *
 * The split is on the LAST hyphen: department codes are letters/digits after
 * normalisation (no hyphens left), and a course number is four digits plus
 * an optional letter -- neither side contains a hyphen once normalised, so
 * one hyphen is the whole format.
 */
export function parseCourseParam(
  raw: string | null | undefined,
): CourseFilter | null {
  if (raw == null) return null;
  const trimmed = raw.trim();
  if (trimmed === "") return null;

  const separator = trimmed.lastIndexOf("-");
  if (separator <= 0 || separator === trimmed.length - 1) return parseCourseText(trimmed);

  const departmentCode = normalizeDepartmentCode(trimmed.slice(0, separator));
  const number = normalizeCourseNumber(trimmed.slice(separator + 1));

  // Same shape createSessionSchema / get_or_create_course insist on: a
  // department of letters/digits and a four-digit course number. Anything
  // else is not a course we can look up.
  if (departmentCode === "" || !/^[0-9]{4}[A-Z]?$/.test(number)) {
    // The course box's own text (`CS 3251 · Intermediate Software Design`),
    // which is what the filter form submits (#115).
    return parseCourseText(trimmed);
  }

  return { departmentCode, number };
}

// ---------------------------------------------------------------------------
// The course box (#115): one text field for which course, shared by the
// create and edit forms, study requests, the course filter and the profile.
// ---------------------------------------------------------------------------

/** What the course box shows for a picked course: `CS 3251 · Intermediate Software Design`. */
export function formatCourseText(course: {
  departmentCode: string;
  number: string;
  title?: string | null;
}): string {
  const code = `${course.departmentCode} ${course.number}`;
  return course.title ? `${code} · ${course.title}` : code;
}

/**
 * The course in what a student typed or picked in the course box:
 * `CS 3251`, `cs3251`, `C.S.-3251`, or a picked `CS 3251 · Intermediate
 * Software Design` (everything from the first `·` on is the title, and is
 * ignored -- titles are display only).
 *
 * Returns the two halves normalised, or null when the text has no course
 * number at the end. It does not check the department exists: the database
 * does (get_or_create_course refuses an unknown one).
 *
 * This is what lets the box work without JavaScript: the form submits the
 * text, and the server reads it here.
 */
export function parseCourseText(
  raw: string | null | undefined,
): CourseFilter | null {
  if (raw == null) return null;
  const head = raw.split("·")[0];
  const match = /^([^0-9]*?)[\s\-]*([0-9]{4}[a-zA-Z]?)\s*$/.exec(head);
  if (!match) return null;
  const departmentCode = normalizeDepartmentCode(match[1]);
  const number = normalizeCourseNumber(match[2]);
  if (departmentCode === "") return null;
  return { departmentCode, number };
}
