// Reading sessions, departments and courses. Owner: Track S -- S4 (#21).
//
// SERVER ONLY. The real bodies read Supabase through the cookie-bound client
// in @/lib/supabase/server, so RLS applies as the signed-in user. `import
// "server-only"` makes importing this from a Client Component a build error
// rather than a confusing runtime one. (Next.js resolves "server-only" itself
// -- the npm package is optional and not installed; vitest.config.mts maps it
// to an empty module so tests can import this file. The stub logic lives in
// fixtures.ts, where it is tested.)
//
// Client code that needs these TYPES may `import type` them: type imports are
// erased before bundling. Client code that needs the DATA gets it one of two
// ways:
//   - from a Server Component, as props (listSessions);
//   - searchCourses only: through GET /api/courses, via
//     fetchCourseSuggestions() in @/lib/course-search. Why a Route Handler and
//     not a Server Function: see src/app/api/courses/route.ts.
//
// S4 (#21) replaced the W4 stub bodies here with real queries; the signatures
// are unchanged -- see docs/contracts.md. The fixtures they used to return
// still exist, and fixtures.test.ts still holds them to the same behaviour
// these queries implement, which is what makes the two comparable.

import "server-only";

import type { ClassYear } from "@/lib/academic";
import { listBlockedUserIds } from "@/lib/blocks";
import { databaseErrorFields, log } from "@/lib/log";
import type { CourseFilter } from "@/lib/session-course";
import { createClient } from "@/lib/supabase/server";
import { normalizeCourseNumber, normalizeDepartmentCode } from "@/lib/validation";

export type { CourseFilter };

// ---------------------------------------------------------------------------
// Types -- what the UI reads. Deliberately not database rows: camelCase,
// joined, and with the derived fields already derived.
// ---------------------------------------------------------------------------

/** A course as a session card shows it: `CS 3251 · Intermediate Software Design`. */
export type CourseLabel = {
  /** `departments.code`, normalised: `CS` */
  departmentCode: string;
  /** `courses.number`, normalised: `3251`, `1601L` */
  number: string;
  /** Crowdsourced and optional (ADR 0006): render without it when null. */
  title: string | null;
};

/**
 * One card in the session list (US-03), and one pin on its map (M4). Everything
 * the card and the map need, and nothing they do not -- no host id, no roster.
 */
export type SessionListItem = {
  /** `sessions.id` -- for the link to /sessions/[id] (S6). */
  id: string;
  course: CourseLabel;
  topic: string;
  /** The host's own label, prefilled from Places (ADR 0008 rule 14). */
  locationLabel: string;
  /** Null when the host left it blank -- normal for a cafe. */
  room: string | null;
  /**
   * Where the map puts the pin (M4): the coordinates resolvePlace() validated
   * and stored in `locations` -- Google's, never the host's. Degrees, WGS 84.
   */
  lat: number;
  /** Degrees, like `lat`. */
  lng: number;
  /**
   * ISO 8601 in UTC (`2026-10-01T19:30:00.000Z`), as Supabase returns
   * `timestamptz`. FORMAT WITH AN EXPLICIT TIME ZONE: a Server Component on
   * Vercel runs in UTC, so `toLocaleTimeString()` there is five or six hours
   * off. Use `timeZone: "America/Chicago"`, or format in a Client Component.
   */
  startsAt: string;
  /** ISO 8601 in UTC, like `startsAt`. */
  endsAt: string;
  /** Seats in total, the host's included. At least 2. */
  capacity: number;
  /** People on the roster, the host included -- so never less than 1. */
  attendeeCount: number;
  /**
   * `capacity - attendeeCount`, floored at 0. **0 means full** -- give it the
   * "Full" treatment. Derived from the roster, never stored (ADR 0008 rule 9).
   */
  seatsLeft: number;
  /** The host's display name; null if they deleted their account ("Deleted user"). */
  hostDisplayName: string | null;
};

/** One person on a session's roster (US-23). */
export type Attendee = {
  /** `profiles.id` -- a React key, and how the page spots the viewer. */
  userId: string;
  /** Never an email (US-25). Null only for a profile with no name yet. */
  displayName: string | null;
  isHost: boolean;
  /**
   * From their academic profile (US-11); null when they have not said.
   * getSession() always sets both; optional so a roster built by hand (a
   * test, a fixture) need not.
   */
  major?: string | null;
  classYear?: ClassYear | null;
  /**
   * US-22: the VIEWER has blocked this attendee (never the reverse -- the
   * viewer cannot read whether they themselves are blocked). getSession()
   * always sets it; optional for the same reason major/classYear are.
   */
  isBlocked?: boolean;
};

/**
 * The session page (S6, #52): a list item, plus what only the page shows --
 * whether it was cancelled, who hosts it, and who is going. Unlike the list,
 * cancelled and ended sessions are returned too: someone holding a link to
 * one should be told what happened, not shown a 404. No coordinates: the page
 * has no map, so getSession() does not embed `locations`.
 */
export type SessionDetail = Omit<SessionListItem, "lat" | "lng"> & {
  status: "open" | "cancelled";
  /** Null when the host deleted their account. */
  hostId: string | null;
  /** The host first, then everyone else in the order they joined. */
  attendees: Attendee[];
  /**
   * The Google Places id behind `locationLabel`. Only the edit form uses it
   * (S7, US-09): <LocationPicker> needs the current place to prefill, or a
   * host who edits the topic would silently clear their own location.
   */
  placeId: string;
  /**
   * `locations.id` for that place. editSession() reuses it when the host
   * leaves the place alone, instead of asking Google again (S7 review).
   */
  locationId: string;
};

/** A typeahead suggestion for the course-number field. */
export type CourseSuggestion = CourseLabel & {
  /** `courses.id` -- a stable React key. The form submits `number`, not this. */
  id: string;
  /**
   * How many sessions have used this course, ever. Suggestions arrive sorted
   * by it, most used first -- usage ranking is what floats the real course
   * above a typo'd duplicate (ADR 0008). The UI may show it ("12 sessions").
   */
  sessionCount: number;
};

/** The most suggestions searchCourses() returns. */
export const COURSE_SUGGESTION_LIMIT = 8;

// ===========================================================================
// listSessions (S4, #21)
//
// Five things in this query are less obvious than they look:
//
//   - `profiles!sessions_host_id_fkey`. Plain `profiles` is AMBIGUOUS and
//     fails at runtime with PGRST201: PostgREST finds two ways to get from a
//     session to a profile -- the host_id foreign key, and a many-to-many hop
//     through session_attendees. Only the first is wanted. Naming the
//     constraint is the documented fix, and it is the reason this is not
//     simply `profiles(display_name)`.
//
//   - `ends_at=gt.now`. `now` is a Postgres special timestamp literal, so the
//     comparison happens with the DATABASE's clock, as the stub required. If
//     this passed an ISO string from the server instead, a laptop with a
//     skewed clock would hide or show sessions that are not actually over.
//
//   - `session_attendees(count)` makes Postgres count the roster, rather than
//     this process fetching every attendee row and measuring the array.
//     attendeeCount is never read from a stored counter (ADR 0008 rule 9).
//     PostgREST returns the aggregate as `[{ count: n }]`.
//
//   - `locations!inner (lat, lng)` gives the map its pins (M4). Reading it
//     needs M3's read policy on `locations`, which allows any signed-in user
//     -- the same reader this query already requires. `!inner`, like
//     `courses!inner`, because `sessions.location_id` is NOT NULL: the only
//     way the embed comes back empty is a broken policy, and then the session
//     is left out rather than handed to the mapping below without
//     coordinates. tests/db/session-rules.test.ts checks that a signed-in
//     student who is not the host can read both halves.
//
//   - No view, so no `security_invoker` question to get wrong (ADR 0008,
//     "Watch"). The query runs through the cookie-bound client, so S1's
//     policies apply as the signed-in user; signed out it returns nothing,
//     which is checked in tests/db/session-lists.test.ts.
//
//   - The optional course filter (US-06) is applied HERE, on the embedded
//     `courses` columns, not afterwards in the browser. Filtering a result
//     the page already has cannot drop sessions that were never loaded; the
//     URL is what makes a filtered view shareable. `courses.department_code`
//     / `courses.number` are PostgREST's embed filters -- they need the
//     `!inner` above or a missing course would quietly leave the session in.
// ===========================================================================

/** Options for listSessions(). All optional; omit for the unfiltered list. */
export type ListSessionsOptions = {
  /**
   * Restrict to one course (US-06). From `?course=CS-3251` via
   * parseCourseParam(); never a free-text string -- the parser has already
   * normalised and validated it.
   */
  course?: CourseFilter;
};

/**
 * Every course with an open session that has not ended, sorted by code (US-06).
 *
 * The course chips on /sessions are built from the loaded list, which is
 * fine until a course is picked: then the list holds only that course and
 * every other chip would vanish. The page asks for this only while a course
 * filter is active. Same filters as listSessions(), so a chip never leads to
 * an empty list.
 */
export async function listSessionCourses(): Promise<CourseFilter[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("sessions")
    .select("courses!inner (department_code, number)")
    .eq("status", "open")
    .gt("ends_at", "now");

  if (error) {
    throw new Error(`Could not load the session courses: ${error.message}`);
  }

  const byKey = new Map<string, CourseFilter>();
  for (const row of data ?? []) {
    const course = { departmentCode: row.courses.department_code, number: row.courses.number };
    byKey.set(`${course.departmentCode}-${course.number}`, course);
  }
  return [...byKey.values()].sort(
    (a, b) => a.departmentCode.localeCompare(b.departmentCode) || a.number.localeCompare(b.number),
  );
}

/** Open sessions that have not ended, soonest first (US-03). */
export async function listSessions(
  options: ListSessionsOptions = {},
): Promise<SessionListItem[]> {
  const supabase = await createClient();

  let query = supabase
    .from("sessions")
    .select(SESSION_LIST_SELECT)
    .eq("status", "open")
    .gt("ends_at", "now");

  if (options.course) {
    // Embed filters: PostgREST applies these to the joined courses row.
    // Two eq() calls, not an or(), because both halves of the course must
    // match -- "CS" alone would return every CS session.
    query = query
      .eq("courses.department_code", options.course.departmentCode)
      .eq("courses.number", options.course.number);
  }

  // US-22: filtered here, in JS, rather than as a `host_id=not.in.(...)`
  // PostgREST filter -- a NOT IN list drops a NULL host_id (a deleted
  // account) too, since `NULL IN (...)` is neither true nor false in SQL. A
  // plain Set membership check in the map below has no such trap, and
  // blockedIds is typically empty, so the common case costs nothing extra.
  const [blockedIds, { data, error }] = await Promise.all([
    listBlockedUserIds(),
    query.order("starts_at", { ascending: true }),
  ]);

  if (error) {
    throw new Error(`Could not load the session list: ${error.message}`);
  }

  const blocked = new Set(blockedIds);

  return (data ?? [])
    .filter((row) => row.host_id === null || !blocked.has(row.host_id))
    .map(toListItem);
}

/**
 * What listSessions() and the Home readers below select: one card's worth.
 * The host is embedded through the NAMED foreign key -- a bare `profiles`
 * embed is ambiguous (PGRST201): sessions also reach profiles through
 * session_attendees.
 */
const SESSION_LIST_SELECT = `id, topic, location_label, room, starts_at, ends_at, capacity, host_id, status,
       courses!inner (department_code, number, title),
       locations!inner (lat, lng),
       profiles!sessions_host_id_fkey (display_name),
       session_attendees (count)`;

type SessionListRow = {
  id: string;
  topic: string;
  location_label: string;
  room: string | null;
  starts_at: string;
  ends_at: string;
  capacity: number;
  host_id: string | null;
  status: "open" | "cancelled";
  courses: { department_code: string; number: string; title: string | null };
  locations: { lat: number; lng: number };
  profiles: { display_name: string | null } | null;
  session_attendees: { count: number }[];
};

function toListItem(row: SessionListRow): SessionListItem {
  const attendeeCount = row.session_attendees[0]?.count ?? 0;
  return {
    id: row.id,
    course: {
      departmentCode: row.courses.department_code,
      number: row.courses.number,
      title: row.courses.title,
    },
    topic: row.topic,
    locationLabel: row.location_label,
    room: row.room,
    lat: row.locations.lat,
    lng: row.locations.lng,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    capacity: row.capacity,
    attendeeCount,
    seatsLeft: Math.max(0, row.capacity - attendeeCount),
    // A deleted account leaves host_id null, so the embed yields null and
    // the card shows "Deleted user".
    hostDisplayName: row.profiles?.display_name ?? null,
  };
}

// ===========================================================================
// Home (H1, #128; US-15, #133): the student's own sessions.
//
// "Their own" means on the roster -- the host included, since create_session
// seats the host. Read in two steps, the roster rows then the sessions, rather
// than one `session_attendees!inner` embed filtered on user_id: that inner
// embed would also replace the `session_attendees (count)` the card needs.
// Both reads go through the same policies as the session list (any signed-in
// student may read sessions and rosters), so nothing new is exposed.
// ===========================================================================

/** A session on the student's own roster, with whether they host it. */
export type MySession = SessionListItem & {
  /** The student hosts it (and so may edit or cancel it, US-09). */
  hosting: boolean;
};

/** A past session for "Host it again" (US-15). */
export type PastSession = MySession & {
  /** Cancelled by its host, rather than simply over. */
  cancelled: boolean;
};

/** How many past sessions Home lists. */
export const PAST_SESSIONS_LIMIT = 10;

/** The ids of every session `userId` is on the roster of. */
async function rosterSessionIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  userId: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from("session_attendees")
    .select("session_id")
    .eq("user_id", userId);
  if (error) {
    throw new Error(`Could not load your sessions: ${error.message}`);
  }
  return (data ?? []).map((row) => row.session_id);
}

/**
 * Open sessions `userId` is going to or hosting that have not ended,
 * soonest first. Cancelled and ended ones are listPastSessions()'s.
 */
export async function listMySessions(userId: string): Promise<MySession[]> {
  const supabase = await createClient();
  const ids = await rosterSessionIds(supabase, userId);
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from("sessions")
    .select(SESSION_LIST_SELECT)
    .in("id", ids)
    .eq("status", "open")
    .gt("ends_at", "now")
    .order("starts_at", { ascending: true });
  if (error) {
    throw new Error(`Could not load your sessions: ${error.message}`);
  }
  return (data ?? []).map((row) => ({ ...toListItem(row), hosting: row.host_id === userId }));
}

/**
 * Sessions `userId` was on that have ended or been cancelled, most recent
 * first, at most PAST_SESSIONS_LIMIT (US-15). Nothing is deleted when a
 * session ends ("ended" is derived, ADR 0008 rule 3), so this is a read.
 */
export async function listPastSessions(userId: string): Promise<PastSession[]> {
  const supabase = await createClient();
  const ids = await rosterSessionIds(supabase, userId);
  if (ids.length === 0) return [];

  const { data, error } = await supabase
    .from("sessions")
    .select(SESSION_LIST_SELECT)
    .in("id", ids)
    .or("status.eq.cancelled,ends_at.lte.now")
    .order("starts_at", { ascending: false })
    .limit(PAST_SESSIONS_LIMIT);
  if (error) {
    throw new Error(`Could not load your past sessions: ${error.message}`);
  }
  return (data ?? []).map((row) => ({
    ...toListItem(row),
    hosting: row.host_id === userId,
    cancelled: row.status === "cancelled",
  }));
}

// ===========================================================================
// getSession (S6, #52)
//
// The same embeds as listSessions -- including the NAMED host foreign key,
// for the same PGRST201 reason -- plus the roster itself. The roster's own
// `profiles (display_name)` needs no name: from session_attendees there is
// only one way to reach a profile, its user_id.
//
// Reading the roster needs S1's session_attendees_select policy and A2's
// profiles read policy; both allow any signed-in user, so a student can see
// who is going before they join (US-23). Emails are never selected (US-25).
// Each attendee's major and year come from the same profile row (US-11), so
// they cost nothing extra.
// ===========================================================================

/** A session id is a uuid; anything else cannot match a row. */
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** One session with its roster, or null when there is no such session. */
export async function getSession(id: string): Promise<SessionDetail | null> {
  // Asked about a malformed id, Postgres fails with 22P02 rather than finding
  // nothing -- and a mistyped URL is a 404, not an error page.
  if (!UUID.test(id)) return null;

  const supabase = await createClient();

  // US-22: run alongside the session query, not after -- the roster needs
  // the viewer's own blocks to mark which attendees are blocked (never the
  // reverse: nobody can read whether they themselves are blocked).
  const [{ data, error }, blockedIds] = await Promise.all([
    supabase
      .from("sessions")
      .select(
        `id, topic, location_label, room, starts_at, ends_at, capacity, status, host_id,
       location_id,
       courses!inner (department_code, number, title),
       locations!inner (place_id),
       profiles!sessions_host_id_fkey (display_name),
       session_attendees (user_id, joined_at, profiles (display_name, major, class_year))`,
      )
      .eq("id", id)
      .maybeSingle(),
    listBlockedUserIds(),
  ]);

  if (error) {
    throw new Error(`Could not load the session: ${error.message}`);
  }
  if (!data) return null;

  const blocked = new Set(blockedIds);

  const attendees: Attendee[] = [...data.session_attendees]
    .sort((a, b) => {
      const hostFirst = Number(b.user_id === data.host_id) - Number(a.user_id === data.host_id);
      return hostFirst || Date.parse(a.joined_at) - Date.parse(b.joined_at);
    })
    .map((row) => ({
      userId: row.user_id,
      displayName: row.profiles?.display_name ?? null,
      isHost: row.user_id === data.host_id,
      major: row.profiles?.major ?? null,
      classYear: row.profiles?.class_year ?? null,
      isBlocked: blocked.has(row.user_id),
    }));

  return {
    id: data.id,
    course: {
      departmentCode: data.courses.department_code,
      number: data.courses.number,
      title: data.courses.title,
    },
    topic: data.topic,
    locationLabel: data.location_label,
    room: data.room,
    startsAt: data.starts_at,
    endsAt: data.ends_at,
    capacity: data.capacity,
    attendeeCount: attendees.length,
    seatsLeft: Math.max(0, data.capacity - attendees.length),
    hostDisplayName: data.profiles?.display_name ?? null,
    status: data.status,
    hostId: data.host_id,
    attendees,
    placeId: data.locations.place_id,
    locationId: data.location_id,
  };
}

/**
 * The longest query this will look for. The Route Handler already caps what
 * it forwards; this is here so a direct caller cannot send a pasted essay
 * either.
 */
const MAX_QUERY_LENGTH = 50;

/**
 * The query, reduced to something safe to put in a PostgREST `or=(...)`
 * filter.
 *
 * That filter is a STRING, parsed as filter syntax -- so a comma, bracket or
 * quote inside it would be read as structure rather than as text, which is a
 * filter injection from a public GET endpoint. `%` and `_` matter too: they
 * are LIKE wildcards, and a bare `%` would quietly match every course.
 * Keeping only letters, digits and single spaces makes all of that
 * impossible, and costs nothing -- course titles are words, and the
 * punctuation a student types is not what distinguishes one course from
 * another.
 */
function titleNeedle(query: string): string {
  return query
    .slice(0, MAX_QUERY_LENGTH)
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

// ===========================================================================
// searchCourses (S4, #21; one box across the whole catalogue since #115)
//
// The course box sends whatever the student has typed: a code (`cs 32`,
// `CS3251`), a title word (`software`), or both run together. The query is
// split into a leading department part and a trailing number part, and a
// course matches on code (department starts with the letters, number with
// the digits) OR on title (contains the whole needle).
//
// Why the ranking happens here and not in SQL: the session count is an
// embedded aggregate, and PostgREST cannot ORDER BY one. So at most
// SEARCH_FETCH_LIMIT matching rows come back unordered and are ranked below:
// an exact department first, then most used, then by code. With the whole
// catalogue (3,443 courses) loaded, a one-letter query can match more than
// that; the limit keeps the response small, and typing one more character
// narrows it. If that is ever not good enough, this is the line to replace
// with a database function.
//
// The query is untrusted -- it arrives from GET /api/courses -- and every
// piece of it that reaches the `or=(...)` filter has been through
// titleNeedle() or the normalisers, which leave only letters and digits.
// ===========================================================================

/** How many matching rows searchCourses() ranks before cutting to COURSE_SUGGESTION_LIMIT. */
const SEARCH_FETCH_LIMIT = 200;

/**
 * Course suggestions for the course box, best first. Called by
 * GET /api/courses -- client components use fetchCourseSuggestions().
 * An empty query is an empty list: the box asks the student to type.
 */
export async function searchCourses(query: string): Promise<CourseSuggestion[]> {
  const needle = titleNeedle(query);
  if (needle === "") return [];

  // `CS 3251`, `cs32`, `3251`, `BSCI`: letters, then digits and an optional
  // trailing letter. Anything else (`software design`) is a title search only.
  const code = /^(\p{L}*)\s*([0-9]{1,4}[A-Za-z]?)?$/u.exec(needle);
  const department = code ? normalizeDepartmentCode(code[1] ?? "") : "";
  const number = code ? normalizeCourseNumber(code[2] ?? "") : "";

  const byCode = [
    department !== "" ? `department_code.ilike.${department}%` : null,
    number !== "" ? `number.ilike.${number}%` : null,
  ].filter((part): part is string => part !== null);

  const alternatives = [`title.ilike.%${needle}%`];
  if (byCode.length === 1) alternatives.push(byCode[0]);
  if (byCode.length === 2) alternatives.push(`and(${byCode.join(",")})`);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .select("id, department_code, number, title, sessions (count)")
    .is("merged_into", null)
    .or(alternatives.join(","))
    .limit(SEARCH_FETCH_LIMIT);

  if (error) {
    throw new Error(`Could not search courses: ${error.message}`);
  }

  return (data ?? [])
    .map((row) => ({
      id: row.id,
      departmentCode: row.department_code,
      number: row.number,
      title: row.title,
      // Every session counts, ended and cancelled included: this measures how
      // used a course is (ADR 0008).
      sessionCount: row.sessions[0]?.count ?? 0,
    }))
    .sort(
      (a, b) =>
        Number(b.departmentCode === department) - Number(a.departmentCode === department) ||
        Number(b.number === number) - Number(a.number === number) ||
        b.sessionCount - a.sessionCount ||
        a.departmentCode.localeCompare(b.departmentCode) ||
        a.number.localeCompare(b.number),
    )
    .slice(0, COURSE_SUGGESTION_LIMIT);
}

/** One student removed from a session (US-13 follow-up), shown only to the host. */
export type RemovedAttendee = {
  userId: string;
  displayName: string | null;
  removedAt: string;
};

/**
 * Students removed from one session (US-13 follow-up). Calls the host-only
 * `list_session_removals` SECURITY DEFINER function; `session_removals` has no
 * client grants. A failed call is logged and returns [] so the host's session
 * page still renders.
 */
export async function listSessionRemovals(sessionId: string): Promise<RemovedAttendee[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("list_session_removals", {
    p_session_id: sessionId,
  });

  if (error) {
    // The removed list is secondary: if it cannot load, the host should still
    // get the session page (roster, chat, edit), so log it and show an empty
    // list instead of throwing.
    await log.error(
      "list_session_removals_failed",
      "listSessionRemovals: list_session_removals failed",
      databaseErrorFields(error),
    );
    return [];
  }

  return (data ?? []).map((row) => ({
    userId: row.user_id,
    displayName: row.display_name,
    removedAt: row.removed_at,
  }));
}
