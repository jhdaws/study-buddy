# Acceptance criteria (Given / When / Then)

Every case cites a story ID from [`backlog.md`](./backlog.md) and names how it
will be verified. In the report's Part C these IDs did not match Part A — that
is fixed here.

Once tests exist, the "Verified by" column should name the actual file, so the
mapping stays honest as the code changes.

Status: ⬜ not yet written · 🚧 partially covered · ✅ automated and passing

**Everything is ⬜ except the rows marked 🚧 or ✅ below.** None of the sign-in rows has run against
Supabase: the A3 tests mock it, and US-01b's database test has not yet run on
a Supabase database. An earlier scaffold had 15 passing unit tests; it was
stripped back so the schema can be designed first. The tests in the repo
today cover environment configuration, the form validation rules, the W4
fixtures and the location picker's props, the W5 screens as components
(session card, list, empty state, create form, header) and their time
formatting, M3's location rules (distance, excluded place types, reading
Google's responses), join_session()/leave_session()'s rules including the
US-07b race (S5, unverified — no Docker), guard that every table has Row
Level Security enabled, and check the starter data loaded. Only the
validation tests and the W5 component tests touch a row below, and neither
completes one: **the UI runs on fixture stubs, so no acceptance criterion is
verified end to end.**

| ID | Status | Given | When | Then | Verified by |
| --- | --- | --- | --- | --- | --- |
| US-01 | ✅ | An unregistered student is on the sign-in screen | They submit a valid `@vanderbilt.edu` address | A one-time sign-in code is emailed (code only since 2026-11-11: no link); non-Vanderbilt addresses are rejected with a specific message. A returning student who signs in by code is not asked for a password again unless they chose "Forgot your password?" (BUG-22, e2e "returning student by code") | Unit test + a database-level domain check. **So far (A3, mocked Supabase):** `src/app/login/actions.test.ts` — `signIn` refuses other domains before calling Supabase, sends with `emailRedirectTo` back to `/auth/confirm` on the same origin, maps errors; `verifyCode` signs in with the emailed code; `src/app/auth/confirm/route.test.ts` — the link's token is verified and the redirect never leaves the site; `src/components/SignInForm.test.tsx` — the form, its errors and the code step. A4: `src/lib/supabase/server.test.ts` (`requireUser`, the name step), `src/lib/supabase/proxy.test.ts` (signed-out visitors leave `/sessions*` with `?next=`, cookies kept), `DisplayNameForm.test.tsx` and `saveDisplayName` in `actions.test.ts`. **End to end (2026-10-17):** `tests/e2e/journeys.spec.ts`, journey 1 — a real code from local Supabase Auth, read from Mailpit, then the name step, then the page the student was going to (CI's `e2e` job). **Not yet:** a real email on production — the hosted templates need custom SMTP (A1, A5). The database half is US-01b **Passwords (A6):** `tests/e2e/journeys.spec.ts`, "returning student (A6)" — signs out, is refused with a wrong password, signs in with the right one, and Mailpit shows **no new email**; every journey's sign-up now chooses a password after the name step. Unit: `signInWithPassword`/`setPassword` in `src/app/login/actions.test.ts`, the password schemas, error mapping, both forms, and `requireUser()` sending a student without a password to `/login/password` **Sprint 4:** verified on production by the team (code-only email, 2026-11-11) and end to end by journeys 1, "returning student (A6)" and "returning student by code (BUG-22)". |
| US-01b | ✅ | An attacker calls the auth API directly with a non-Vanderbilt address | The request bypasses our sign-in form | The database trigger rejects it | `tests/db/profiles.test.ts`, "signup is Vanderbilt-only" — a direct insert into `auth.users` stands in for the auth API; also covers look-alike domains and changing the address later (A2). Runs on a real Supabase database in CI's `db` job. Not tested: the trigger through the real Supabase Auth API |
| US-21 | ✅ | A student is signed in on a shared computer | They tap Sign out | Their session ends on that device and the header offers "Sign in" again | `src/app/login/actions.test.ts` — `signOut` ends this device's session (`scope: "local"`) and redirects home; `SiteHeader.test.tsx` — the sign-out form. **End to end:** `tests/e2e/journeys.spec.ts`, "sign-out (US-21)" — signs out through the account sheet, lands home, and `/sessions` then redirects to sign-in |
| US-02 | ✅ | A signed-in student is on Create Session | They submit course, topic, a place (from Google Places — there is no building list, ADR 0008), room, time range, capacity | The session is saved, the host is added to the roster, and a pin appears on the map | Unit test + integration test. **Unit:** `src/app/sessions/actions.test.ts` (`createSession`: the order of the steps, the RPC arguments, every error path), `src/lib/places.test.ts` (`resolvePlace`, Google mocked), `geo.test.ts`, `place-policy.test.ts`. **Database:** `tests/db/session-rules.test.ts`, `course-normalization.test.ts`, `session-text-limits.test.ts`, `locations.test.ts`, on real Postgres in CI. **End to end:** `tests/e2e/journeys.spec.ts`, journey 2 — the form through the server action and both RPCs into Postgres, then the saved row checked: capacity, one attendee, the host's name. **Not yet:** a pin on the map (M4), and creating on production, where the stub picker's places have no location rows (BUG-09, M5); `resolvePlace` has never called Google (no key, M1) **Sprint 4:** journey 2 saves a real session; on production, creating a session with a real Google place works since BUG-19 (#129) and the server Maps key. |
| US-02c | ✅ | A signed-in student is on Create Session, the study request form, the course filter or their profile | They search for a course by code or title, or type a department that is not in the Vanderbilt catalogue | The catalogue course is offered with its official title; an invented department is refused with a message and nothing is created; a real department's missing course is created without a title | **Database:** `tests/db/course-normalization.test.ts` (unknown department refused and nothing created; catalogue course found with its title; missing course created under CS; a direct department insert gets 42501) and `catalogue-insert-limit.test.ts`. **Unit:** `src/lib/sessions.test.ts` (`searchCourses` over the whole catalogue, ranking, filter injection), `session-course.test.ts` (`parseCourseText`), `validation.test.ts` (`withCourseText`), `errors.test.ts` (`unknown_department`). **Component:** `CreateSessionForm.test.tsx` (the course box: keyboard pick, debounce, cancel, no match, failed search, 44px options), `ProfileForm.test.tsx`, `StudyRequests.test.tsx`. **End to end:** journey 2 (refused department, then a keyboard pick), the course filter journey (the box with and without JavaScript), academic profile. **Not yet:** checked against the hosted database, where invented departments from before #115 may exist (the PR lists the query). |
| US-02b | ✅ | A signed-in student is on Create Session | They submit an end time before the start, or a time in the past | Submission is blocked with a field-level error | Unit test: `src/lib/validation.test.ts`, the "US-02b" block — the rule and its field-level messages. Component test: `src/components/CreateSessionForm.test.tsx` — the form shows a `startsAt`/`endsAt` error beside its input (`role="alert"`, `aria-describedby`) and keeps what was typed (W5). **Not yet:** the database refusing them (S1) **Sprint 4:** the database half is `tests/db/session-rules.test.ts` (S1), and journey 2 submits through the real form. |
| US-03 | ✅ | Three upcoming sessions and one ended session exist | A signed-in student opens the map | Three pins appear, the ended one does not; tapping a pin shows course, time, and seats left | Manual on staging — Sprint 3. **So far (list half, not the map):** `SessionBrowser.test.tsx` renders course, time and seats left per card; the ended/cancelled filter is only the fixture stub's (`fixtures.test.ts`) until S4 **Sprint 4:** the map (M4, #95) has its own journey ("map view (M4, US-03)"); pins come only from open, not-ended sessions (`listSessions()` filters, unit tested). **BUG-33:** a throw from Google while the map draws leaves the page up and shows "Map unavailable" (`SessionMap.test.tsx`, `MapErrorBoundary.test.tsx`, with a stand-in for Google). Google's real throw on a refused host was reproduced in a browser on 12/7; the fix itself is not yet checked on a deployment. |
| US-04 | ✅ | A signed-in student views an open session with space | They tap Join | Attendee count increases by one, their name appears on the roster, and the chat unlocks | E2E — Sprint 3. **So far (S5):** `join_session()` seats the caller and holds the row lock that makes the count correct; `joinSession()` server action unit-tested (`src/app/sessions/actions.test.ts`) with Supabase mocked. **Not yet:** the tap itself — no Join button exists until S6 wires `<SessionRoster>`; chat is a later sprint **End to end (S6):** `tests/e2e/journeys.spec.ts`, journey 4 — a second student opens the session from its card, taps Join, sees their name on the roster and the count go from 1 to 2 of 4, and the list agree. `SessionRoster.test.tsx` checks the button calls `joinSession` for this session. **Not yet:** "the chat unlocks" — chat is US-05, a later sprint **Sprint 4:** journey 4 joins and leaves through the real page. |
| US-05 | ✅ | A student has joined a session with at least one other attendee | They type a message and send | It appears for every attendee within a second, tagged with sender and timestamp | Two-client manual test, then E2E **Sprint 4 (C1, #140):** e2e "session chat (US-05, C1)": two students in one session exchange messages live. `tests/db/session-chat.test.ts`: attendees post as themselves and read each other; nobody can edit, delete or backdate; the chat closes a week after the session ends or when it is cancelled. |
| US-05b | ✅ | A student has **not** joined a session | They query the messages table for it | No rows are returned | Database authorization rule — needs a DB test **Sprint 4 (#140):** `tests/db/session-chat.test.ts` ("everyone else (US-05b)"): a student who has not joined gets no rows and cannot post; leaving closes the chat; signed out has no privilege; no leak between sessions. The e2e chat journey checks a non-attendee sees none. |
| US-07 | ✅ | A session has reached capacity | A new student attempts to join | The join is rejected, the button reads "Session full", and the count does not change | Unit test on message mapping. **So far (S5):** `join_session()` refuses a full roster with `session_full`, mapped to "This session is full." (`errors.test.ts`). **The button (S6):** `SessionRoster.test.tsx` — on a full session it reads "Session full", is disabled and says why; `roster.test.ts` — `rosterAction()` offers it instead of Join, but still offers Leave to someone on the roster. A refused join shows the message and refreshes the stale roster |
| **US-07b** | ✅ | A session has exactly one seat left | **Two students attempt to join at the same moment** | Exactly one succeeds; the other is told the session is full; the roster never exceeds capacity | **DB concurrency test — see below.** `tests/db/join-leave-session.test.ts` (S5) replaces `tests/db/harness.test.ts`'s advisory-lock stand-in with two real `join_session()` calls. **Not yet run against a real database — no Docker when written; see HANDOFF.md** **Sprint 4:** the race test is the one described: two connections take the last seat at once and exactly one wins. |
| US-08 | ✅ | A student has joined a session | They tap Leave | They disappear from the roster and the seat is released | E2E — Sprint 3. **So far (S5):** `leave_session()` removes the caller and refuses the host; `leaveSession()` server action unit-tested. **End to end (S6):** journey 4 in `tests/e2e/journeys.spec.ts` — after joining, the student taps Leave, disappears from the roster, and the count returns to 1 of 4 |
| US-13 | 🚧 | A host is viewing their open session's roster | They tap Remove on an attendee | That student leaves the roster, the seat frees, and a later join by them is refused with the same generic message as a block ("You can't join this session."), never one that says "removed" | `tests/db/remove-attendee.test.ts` (host only, self-remove refused, seat freed, rejoin banned, no client grants on `session_removals`); `removeAttendee()` in `actions.test.ts`; `RemoveAttendeeButton.test.tsx`; `SessionRoster.test.tsx` (Remove only while hosting). **Allow back (undo removal, #195):** after Remove, the host sees the student under Removed and can tap Allow back; that deletes the `session_removals` row so they can join again (it does not put them back on the roster). `tests/db/restore-attendee.test.ts` (anon denied, non-host refused, restore then rejoin, `not_removed`, cancelled/ended refused, `list_session_removals` host-only); `restoreAttendee()` in `actions.test.ts`; `RestoreAttendeeButton.test.tsx`; `SessionRoster.test.tsx` (Removed list only while hosting). **Not yet:** an e2e journey |
| US-09 | ✅ | A host owns an open session | They cancel it | Attendees see a cancellation notice and new joins are rejected | E2E — Sprint 4 E2E journeys 5 and 6 (US-09, #123): the host edits; another student sees the edit; a stranger cannot edit; the host cancels and it leaves the list. `tests/db/edit-cancel-session.test.ts` (host only, capacity never below the roster, the row lock); `src/app/sessions/actions.test.ts`. |
| US-06 | ✅ | Several sessions exist across courses *(campus zones no longer exist, ADR 0008; US-12 became "near me", #160)* | A student applies a course filter | Only matching sessions remain; clearing the filter restores all | Component test — Sprint 3. **So far (US-06, client side only):** `src/lib/session-filters.test.ts` and `SessionBrowser.test.tsx` — search by course code (any spelling), title, topic or place, plus Today / This week / Has seats chips, over the sessions already loaded. **Not yet:** filtering in `listSessions()` (sessions not loaded) **Sprint 4 (S8, #125):** the filter runs in `listSessions()` and lives in the link (`?course=CS-3251`); e2e "course filter (US-06, S8)"; `src/lib/session-course.test.ts`. US-12 is now a separate "near me" sort (row below, #160). |
| US-12 | 🚧 | A student is on the session list with sessions at different places | They tap **Near me** and allow location | Sessions are listed nearest first, each with its distance; sessions with no usable place come last; search and the other chips still apply; tapping again restores the day order | Component test: `SessionBrowser.test.tsx` ("near me", with a mocked `navigator.geolocation`: granted, denied, unavailable, timeout, unsupported, toggle off, combined with search and Has seats, nothing sent or put in the URL); unit test: `src/lib/session-distance.test.ts`. Checked once in a real browser (Chromium, faked locations, phone width; #204); not on a real phone. **Not yet:** an e2e journey (#160). |
| US-16 | ✅ | No sessions exist for a student's course | They open the session list | The empty state invites them to start one or post a request | Component test: `src/components/SessionBrowser.test.tsx` — an empty list shows an invitation linking to `/sessions/new`. **Not yet:** "for a student's course" needs the course filter (US-06); "post a request" needs study requests (later sprint) **Sprint 4 (R1, #124):** e2e "study requests (US-16, R1)": a student asks, a host picks it up, the ask is withdrawn. `tests/db/study-requests.test.ts` (own rows only, server-set expiry, one per student per course). |
| US-17 | ✅ | A student has a course on their academic profile (US-11) | Another student creates a session for it | Home shows it under "New in your courses", with a count badge on the Sessions tab, until they open Home or Sessions again | `supabase/migrations/20261111013021_n1_new_in_your_courses.sql`'s three `SECURITY DEFINER` functions are the only way to read or advance `profiles.last_seen_sessions_at` — there is no SELECT or UPDATE grant on the column at all, not even for its own owner (`tests/db/new-in-your-courses.test.ts`: the count and list exclude a session the student hosts themselves, one outside their courses, one cancelled or ended, or one created before they last checked; a second call right after the first returns nothing new; every function refuses a signed-out caller). `src/lib/course-notifications.test.ts` unit-tests the three RPC wrappers with the database mocked. **End to end:** `tests/e2e/journeys.spec.ts`, "new in your courses (N1, US-17)" — a second student's real session, created after the reader enrolled in its course, appears on Home and opens the session page, then is gone on a second visit. **Not yet:** a badge on the desktop nav (`NavLinks`/`SidebarNav`) — only the phone tab bar has one |
| US-10 | 🚧 | A student has joined a session, or is hosting one, starting in under 30 minutes | They open Home | It appears under "Starting soon", with a count badge on the Home tab, until it is shown once | `supabase/migrations/*_n2_us_10_session_reminders.sql`'s two `SECURITY DEFINER` functions are the only way to read or record a reminder: `session_reminders` has RLS on, no policy and no client grant, not even for its own student. `tests/db/session-reminders.test.ts` (17 tests, run against a local stack 2026-12-04): due counts an attendee and a host, excludes a session more than 30 minutes out, already started, cancelled, or not on the caller's roster; `due_session_reminders()` records what it returns so a second call returns nothing; returns several soonest first; one student's call never marks another's; leaving deletes the reminder so rejoining reminds again; the table refuses direct reads and writes from a student and from a signed-out visitor; `session_attendees` still allows `select *` and a whole-row read (BUG-27); both functions refuse a signed-out caller. `src/lib/session-reminders.test.ts` unit-tests the two RPC wrappers with the database mocked; `HomeSignedIn.test.tsx` covers the section rendering. **Not yet:** an end-to-end journey that waits for a reminder (the existing journeys only prove Home and the session list still load) |
| US-23 | ✅ | A student is deciding whether to walk across campus | They open a session | They see who is already attending before joining | **End to end (S6):** journey 4 in `tests/e2e/journeys.spec.ts` — before joining, the session page lists the host by name and "1 of 4 going". `SessionRoster.test.tsx` — names in roster order, host marked, the viewer marked "(you)"; `sessions.test.ts` — `getSession()` orders the host first and never selects an email (US-25). **Live (2026-10-26):** journey 5 — a student watching the session page sees another student's join and leave arrive without reloading; `src/lib/live-roster.test.ts` (joins filtered to this session, leaves matched on `old.session_id`, a catch-up refresh on every SUBSCRIBED, the token resolved before the first join); `tests/db/live-roster.test.ts` (the publication allowlist, the primary key a DELETE carries, no `anon` grant). **Signed-out listener (#142, 2026-12-04):** `tests/e2e/realtime-signed-out.spec.ts`, through a real Realtime server in CI's `e2e` job — a signed-in watcher receives the leave with its session and student ids (the control), while a signed-out listener receives nothing or an empty record, never an id. Confirmed it fails when `anon`'s SELECT on `session_attendees` is put back |
| US-11b | ✅ | A signed-in student queries another student's profile row | They request the `email` column | The request is denied; name, major, and year are returned | `tests/db/academic-profile.test.ts`, "US-11b": another student's row returns name, major and year with no email field; `auth.users` gets 42501 for `authenticated`; no `%mail%` column exists in `public` or `graphql_public`. `tests/db/idor.test.ts` pins the readable `profiles` columns as an allow-list. |
| US-11 | ✅ | A signed-in student is on `/profile` | They fill in major, year and a current course, and save | It is saved and shown again after a reload, and their major and year appear next to their name on rosters | E2E "academic profile (US-11)" in `tests/e2e/journeys.spec.ts`; `tests/db/academic-profile.test.ts` (grants, CHECKs, RLS, the 8-course limit, cascade); `src/app/profile/actions.test.ts`, `ProfileForm.test.tsx`, `SessionRoster.test.tsx` |
| US-24 | ✅ | A signed-in student hosts an upcoming session | They confirm "Delete my account" | Their auth user, profile, roster rows and study requests are gone; the hosted session is cancelled and shows "Deleted user" as host; they are signed out with a confirmation; their old password no longer signs in | E2E "delete my account (US-24)" in `tests/e2e/journeys.spec.ts`; `tests/db/delete-account.test.ts` (cascade, hosted-session cancel in the same statement, only the auth server can delete); `src/app/account/actions.test.ts` (only the caller's id) |
| US-18 (users) | ✅ | A signed-in student is on a session page | They press Report on another attendee, choose a reason and send it | The report is stored as theirs and they see a confirmation; nobody but the team can read it; a report about themselves, a forged reporter, and a sixth report in a day are all refused | E2E "report a user (US-18)" in `tests/e2e/journeys.spec.ts`; `tests/db/reports.test.ts`; `src/app/reports/actions.test.ts`, `ReportUserForm.test.tsx`, `SessionRoster.test.tsx` |
| US-18 (messages) | ✅ | A student on a session's roster sees another student's chat message | They press Report on it, choose a reason and send it | The report is stored as theirs, against the message's real author and session (the form's hidden fields are not trusted); their own and a deleted user's messages have no Report; someone not on the roster, a report pinning the message on someone else or naming another session, a second report of the same message, and a sixth report in a day are all refused | E2E: the session chat journey ends with the host reporting the guest's message, in `tests/e2e/journeys.spec.ts`; `tests/db/reports.test.ts` ("reporting a chat message (P5)"); `src/app/reports/actions.test.ts`, `ReportUserForm.test.tsx`, `SessionChat.test.tsx`, `errors.test.ts` |
| US-22 | ✅ | Student A blocks student B from a roster | B later tries to join a session A hosts, and A opens the session list | B's join is refused with the same generic message any refusal shows ("You can't join this session."), never one that says "blocked"; A no longer sees sessions B hosts or B's study requests; B is never told | `tests/db/blocks.test.ts` -- RLS lets only the blocker read, insert or delete their own row (nobody can read a row where they're blocked_id); self-block refused; join_session() refuses only when the HOST blocked the caller, leaving another student's join and the reverse direction (caller blocks host) alone; cascades on either account's deletion. `src/lib/blocks.test.ts`, `src/app/blocks/actions.test.ts`, `BlockButton.test.tsx`, `BlockedStudentsList.test.tsx`; `sessions.test.ts`/`study-requests.test.ts` cover the list filters. **End to end:** `tests/e2e/journeys.spec.ts`, "block a user (US-22)" -- B joins A's session, A blocks them from that roster (nobody is removed), A's next session refuses B's join, and A stops seeing a session B goes on to host |
| US-15 | ✅ | A student was on a session that has ended or been cancelled | They open Home | It is listed under "Your past sessions", newest first (at most 10), cancelled ones marked, with "Host it again", which opens the create form with the course filled in | E2E "home (H1, US-15)" in `tests/e2e/journeys.spec.ts` (host, cancel, see it under past, Host it again prefills CS 3251); `src/lib/sessions.test.ts` (`listPastSessions`: ended-or-cancelled filter, order, cap, a deleted host); `HomeSignedIn.test.tsx`. No new policy: it reads through the existing session and roster read policies. |
| US-20 | ✅ | A host is creating a session | They tick "Repeat weekly" for 3 weeks | Three independent sessions are created a week apart, at the same campus wall-clock time across a daylight-saving change, each editable and cancellable on its own | E2E "repeat weekly (US-20, S10)"; `tests/db/repeat-weekly.test.ts` (N rows in one transaction, the 2–8 cap in the database, host from the session, the November DST change) |

## US-07b is the one to write first

The report called concurrent seat claims the project's most serious risk. We
disagree about the *schedule* impact (see
[ADR 0005](./adr/0005-ci-in-sprint-one.md)) — but the correctness claim still
needs proving, and it is the only acceptance criterion here that cannot be
verified by clicking around.

The test needs two database connections, not two browser tabs:

```sql
-- Connection A                     -- Connection B
begin;                              begin;
<join the session>;                 <join the session>;   -- must block
commit;                             -- unblocks, must fail as "full"
```

The exact call depends on the schema decision (TASK-00). What matters is that
B blocks until A commits, and then fails — rather than reading a stale count
and succeeding.

**Written (S5), real shape, not yet run for real.**
`tests/db/join-leave-session.test.ts` races two `join_session()` calls for a
session with exactly one seat left (`Promise.allSettled`, not
`Promise.all` — both results, win or lose, are checked); `harness.test.ts`'s
advisory-lock stand-in is deleted now that the real thing exists. No Docker
in the environment that wrote it, so this has only been checked for shape
(types, no connection-time errors) — not for the actual race. **Run
`npm run db:start && npm run test:db` before trusting it.** Note what the
test does *not* need: a browser, a running app, or two people clicking. Two
connections and a transaction are enough.

**Why Vitest with two `pg` clients rather than pgTAP.** pgTAP runs each test
file inside a single database session, so one connection cannot block on
another without `dblink` workarounds. US-07b is precisely a two-session test.
Vitest also keeps database tests in the same language and runner as the unit
tests. pgTAP remains a good fit for single-session checks such as RLS policies,
and can be added alongside if the team prefers it there.

**Database tests run in CI** (the `db` job in `ci.yml`), not only locally.

## Coverage, stated plainly

**Pieces of two rows, none complete.** `npm test` covers `src/lib/env.ts` — missing and
malformed configuration — since W4, the form validation rules in
`src/lib/validation.ts`, and since W5 the screens as components (below). `npm run test:db` proves the database harness can connect and
make one connection wait on another, and runs one permanent structural guard:
`tests/db/rls.test.ts` fails if any table in `public` has Row Level Security
switched off (checked to fail when a table without RLS was added). Nothing in
this table is verified.

The RLS guard is not authorization coverage. It proves RLS is *on*, not that
any policy is *right* — and today there are no policies at all, so every
table is simply closed. US-05b, US-11b, and every other access rule still
need their own tests once their policies exist.

The schema skeleton (W2) exists, but no acceptance criterion depends on
structure alone, so W2 verifies none of them.

The starter data (W3) verifies none of them either. `tests/db/seed.test.ts`
checks that the seeded departments and courses match `data/` exactly and are
in normalised form (checked to fail when a JSON title was changed, and when
non-normalised rows were inserted). CI also fails if `supabase/seed.sql` or
`src/lib/database.types.ts` has drifted from its source (both commands
checked locally to fail on a deliberate change). That is data hygiene, not behaviour: nothing yet
normalises what a *student* types — that is S2, and it needs its own tests.

W4's `src/lib/validation.test.ts` is the half of US-02b that exists: the
schema rejects an end at or before the start and a start more than five
minutes in the past, each with a message on the right field, and reports
both at once. Each of those tests was checked to fail when its rule was
broken. The other half — the form rendering those errors (W5) and
`create_session` rejecting the same input (S1) — does not exist yet. The
same file tests the sign-in domain rule and, since A3, the emailed-code rule.
US-01 is 🚧, not ✅: A3's tests (actions, confirm route, form) run against a
mocked Supabase, so no email has been sent or link followed, and the
database trigger (US-01b) has not run on Supabase's database. `src/lib/fixtures.test.ts` and
`src/components/LocationPicker.test.tsx` check that the stubs' fixtures are
consistent and that the picker keeps its props contract — scaffolding, not
behaviour a student sees.

W5's component tests (`SessionBrowser.test.tsx`, `CreateSessionForm.test.tsx`,
`SiteHeader.test.tsx`) render the screens in jsdom with fixture data and a
mocked `createSession`: a card's seats text and "Full" state, the empty
state's link, each field error rendered and linked, values kept across two
failed submits, the typeahead (debounce, cancelling the previous request,
"create it?"). `src/lib/format.test.ts` checks times print in campus time
whatever the machine's zone, and `src/lib/datetime-local.test.ts` that the
form reads the times a student types as campus time too, across both
daylight-saving changes. They prove the screens render what they are
given. They do not prove anything is saved, read from the database, or
protected — every call below the UI is still a stub. The form was also
clicked through once on the dev server at 375px (errors shown and kept, a
valid submit landing on `/sessions`); that is a manual check, not a test.

M3's unit tests (`src/lib/geo.test.ts`, `src/lib/place-policy.test.ts`)
check the distance maths against a published haversine value and against
points just inside and just outside the radius; that residences, lodging and
bare addresses are refused even alongside an allowed type, and a place with
no types is refused; that a malformed or path-changing place id is rejected
before any request; and how each Google error status maps to a student-facing
reason. `resolvePlace()` itself is server-only, so Vitest cannot import it:
its glue (request URL and headers, field mask, the upsert, the fixture-id
rule) was exercised once with a mocked `fetch` and database in a throwaway
test that is not in the repo. **Not verified at all:** a real Place Details
response (no key exists until M1) — the error mapping rests partly on
Google's generic error codes, not on documented Places behaviour — and the
`locations` policies: `tests/db/locations.test.ts` was written without a
running database and has never run. The known gap stays open: Google has
no dormitory type, so a residence hall labelled `university` would pass.

The green CI badge certifies that the code compiles, lints, reaches a
database, has RLS switched on everywhere, that the generated files are
current, that the form rules behave, and that the screens render fixture
data as intended — nothing more. Say that plainly in the report rather than letting
"CI passing" do unearned work.

## Security fixes (Sprint 4, #129)

What each fix is proven to do, and what is still assumed. Severity, threat and
evidence are in [`security/findings.md`](./security/findings.md).

- **SEC-03 (T5), catalogue insert limit.** *Verified* in real Postgres
  (`tests/db/catalogue-insert-limit.test.ts`): a direct insert past 10 an hour
  or 30 a day is refused with `PT429`; students are counted separately; the
  window rolls; backdating `created_at` is ignored; `get_or_create_course` still
  resolves existing courses at the limit; two concurrent inserts cannot share
  the last slot. HTTP 429 through PostgREST was checked by hand once.
- **SEC-05 (T8), place lookup limit.** *Verified* in real Postgres
  (`tests/db/place-lookup-rate-limit.test.ts`): the 21st call in 10 minutes is
  refused, students are counted separately, the window rolls, unknown buckets
  are refused. Unit tests: `createSession()` and `editSession()` never call
  Google once refused, or when the check itself fails.
- **SEC-09 (T12), security log.** *Verified* by unit tests at every call site
  (password, code and link sign-in; join; create; edit; cancel): one line is
  written, and the password, code, token hash, address and Postgres text never
  appear. Seen in a real server log during `npm run test:e2e`.
  *Not covered:* alerting, and how long Vercel keeps the logs.
- **SEC-10 (T13), security headers.** *Verified* by unit tests
  (`security-headers.test.ts`, `src/proxy.test.ts`) and e2e: the headers are
  present, and every journey fails on a CSP refusal (mutation-checked). The live
  map, the place picker and realtime were checked by hand in Chromium under the
  production CSP. *Assumed:* Safari and Firefox, Vercel's own headers (HSTS),
  and Maps features we did not open (Street View, user photos).
- **BUG-19, Google key pair.** *Verified* by running `next.config.ts` with each
  combination of the two keys; a Vercel production build with only one fails.

## Release pipeline (Sprint 5)

- **V3 (#149), staging and production deploys.** *Verified* by unit tests
  (`src/lib/release-pipeline.test.ts`): the production gate
  (`scripts/release-gate.mjs`) refuses a commit whose staging smoke run failed,
  is pending or never happened, a tag on a commit not on main, a tag that
  disagrees with `package.json`, and a non-version tag, and reports every
  problem at once; `vercel.json` turns off Vercel's Git deploys; the staging
  job never passes `--prod`; production needs the gate and the `production`
  environment. `src/lib/auth-settings.test.ts` keeps SEC-13's main-only guards
  on both deploy workflows. The gate script was also run by hand with failing
  and passing inputs (exit 1 with three `::error::` lines; exit 0).
  *Verified on real staging* (Deploy run #7, 2026-11-30, commit `c460f38`):
  migrations ran against the staging project, `vercel alias set` to a
  `*.vercel.app` name works on Hobby, the placeholder smoke check got 200,
  and the commit got a green "staging smoke" status. `smoke-tests.yml` no
  longer needs the bypass secret now that staging is public (SEC-18); unit
  tests check it fails on 401/403 and passes without the secret, and the
  step was run locally against a stub server (200 without and with a
  secret: pass; 401: fail). *Not verified yet:* that `deploy --prebuilt --env`
  reaches the functions at runtime (V5 reads `APP_COMMIT_SHA`); and the whole
  production path (gate, approval, `--prod`), which first runs on a release
  tag. The workflows were parsed as YAML but not linted with actionlint.

- **V5, `/api/health` (#151).** *Verified* by unit tests
  (`src/lib/health.test.ts`, `src/app/api/health/route.test.ts`): 200 with
  every key when the database answers; 503 when it refuses, does not answer
  within 3 s, or the deployment has no Supabase settings; `no-store`; the
  failure reason goes to the log as a code and never into the body.
  `tests/db/health-check.test.ts` checks against real Postgres that anon can
  run `health_check()` and still reads no table. *Assumed until the first
  staging deploy:* that `APP_COMMIT_SHA`, set by `deploy.yml` on the
  deployment, reaches the function at run time (V3 flags this as unchecked);
  if it does not, `commit` is `null` and the body says so.
- **V7, monitoring (#153).** *Verified* by unit tests
  (`src/lib/monitoring.test.ts`, `src/instrumentation.test.ts`,
  `src/instrumentation-client.test.ts`, `src/lib/monitoring-client.test.ts`,
  `security-headers.test.ts`, `src/proxy.test.ts`): without a DSN Sentry is
  never started and the CSP is unchanged; with one, errors only, no default
  PII, cookies/headers/bodies/query strings/emails stripped before sending,
  and the browser may reach only Sentry's ingest origin. The uptime check's
  probe step was run against a stand-in server: 200 passes, 503 and no answer
  fail after three tries. *Not verified until the accounts exist:* an event
  reaching Sentry, the `outage` issue being opened and closed, and the chat
  webhook (docs/ops/monitoring.md, "Proving it works").

- **V6, structured logs (#152).** *Verified* by unit tests
  (`src/lib/log.test.ts`, `security-log.test.ts`, `src/proxy.test.ts`, and the
  call sites in `sessions/actions.test.ts` and `places.test.ts`): every server
  log is one JSON line with `level`, `event`, `message`, `requestId` and `at`;
  the proxy gives each request a fresh ID on the request and the response and
  overwrites one the client sent; a field cannot overwrite those keys; email
  addresses, newlines and long strings are cut; Postgres's own text no longer
  reaches the log (the SQLSTATE and mapped name do). *Assumed until the first
  staging deploy:* that Vercel's log view finds a line by its `requestId`.

- **V9 (#155), changelog and version.** *Verified* by `src/lib/changelog.test.ts`:
  `CHANGELOG.md` keeps an `[Unreleased]` section, dates every numbered
  version, and mentions `package.json`'s version (mutation-checked: a version
  missing from the changelog fails it). *Not verified:* that each line matches
  what students see; it was written from merged PR titles and the backlog.
