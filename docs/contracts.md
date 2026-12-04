# Contracts — the seams between tracks

W4 ([#11](https://github.com/jhdaws/study-buddy/issues/11)) fixed every
function and component signature that tracks A, S and M build against, and
gave each a stub body returning fixtures from `src/lib/fixtures.ts`. The app
clicks through end to end on fixtures; each track then replaces its own
bodies. How that works is in [`tickets.md`](./tickets.md#how-the-stubs-work).

**Replace the body, keep the signature.** Adding an optional parameter or a
field to a returned type breaks no caller and needs no ceremony. Renaming or
removing something does: change every caller in the same PR and tell Jack.

Every stub's comment in the code says what the real body must do, in more
detail than the table below. Read it before you start.

## The seams

| Seam | File | Signature | Owner | The stub | The real body must |
| --- | --- | --- | --- | --- | --- |
| Current user | `src/lib/supabase/server.ts` | `requireUser(): Promise<CurrentUser>` (now `cache(...)`-wrapped; same call) | A4 [#17](https://github.com/jhdaws/study-buddy/issues/17) | **Replaced by A4.** | Done: `getUser()` (never `getSession()`); signed out → `/login?next=<this path>` (the proxy forwards the path in `REQUEST_PATH_HEADER`); no display name → `/login/name?next=…`; returns `{ id, displayName }`. Also new in the same file: `fetchDisplayName(supabase, userId)`, `pathAfterSignIn(supabase, userId, next)`, `type ServerClient`; `createClient()` is now typed with `Database` |
| Sign in | `src/app/login/actions.ts` | `signIn(prev: SignInState, formData: FormData): Promise<SignInState>` | A3 [#16](https://github.com/jhdaws/study-buddy/issues/16) | **Replaced by A3.** | Done: `signInSchema` → `signInWithOtp` with `emailRedirectTo` = `<this origin>/auth/confirm?next=<safe next or /sessions>` (always with a query string — the email template appends `&token_hash=…`); errors via `signInErrorMessage()`; `{ sentTo }` whether or not the account existed. The email carries a code **and** a link |
| Sign in with the code | `src/app/login/actions.ts` | `verifyCode(prev: VerifyCodeState, formData: FormData): Promise<VerifyCodeState>`; `type VerifyCodeState = FormState<VerifyCodeField>` | A3 [#16](https://github.com/jhdaws/study-buddy/issues/16) — **new, not a W4 seam** | — | `verifyCodeSchema` (`email`, `code`: 6–10 digits, spaces and hyphens dropped) → `verifyOtp({ email, token, type: "email" })` → errors via `verifyCodeErrorMessage()` → `redirect()` via `pathAfterSignIn(…, { choosePassword: true })`: the name step if needed (A4), then the password step (A6). Fields: `email` and `next` hidden, `code`. Added at the user's request (Outlook's Safe Links scanning; cross-device sign-in). Link and code are **one token**: whichever is used first works, so a scanner that opens the link spends the code too |
| Sign in with a password | `src/app/login/actions.ts` | `signInWithPassword(prev: PasswordSignInState, formData: FormData): Promise<PasswordSignInState>` | A6 — **new** | — | `passwordSignInSchema` (`email`, `password`: not trimmed) → `signInWithPassword` → errors via `passwordSignInErrorMessage()` (never says whether the account exists) → `redirect()` via `pathAfterSignIn()`. Sends **no email**. Sets the `has_password` flag for an account given its password outside the app. The password is never echoed back in `values` |
| Choose a password | `src/app/login/actions.ts` | `setPassword(prev: SetPasswordState, formData: FormData): Promise<SetPasswordState>` | A6 — **new** | — | The step at `/login/password`, after every code sign-in and for anyone `requireUser()` finds without a password. `setPasswordSchema` (`password` 8–72, `confirmPassword` equal) → `updateUser({ password, data: { has_password: true } })` → errors via `setPasswordErrorMessage()` → `redirect()` to the safe `next`. Uses `getCurrentUser()`, not `requireUser()` |
| Magic-link landing | `src/app/auth/confirm/route.ts` | `GET /auth/confirm?next=…&token_hash=…&type=email` → `303` | A3 [#16](https://github.com/jhdaws/study-buddy/issues/16) | **Replaced by A3** (was an empty TODO) | `verifyOtp({ type, token_hash })`; success → the safe `next` (A4: or the name step); failure or a bad request → `/login?error=link&next=…`. Only `email`, `magiclink`, `signup` types |
| Safe `next` | `src/lib/safe-next.ts` | `safeNextPath(value: unknown): string \| null`, `safeNext(value): string`, `loginPath(next?)`, `displayNamePath(next?)`, `firstParam()`, `DEFAULT_NEXT_PATH`, `LINK_ERROR` | A3 — not a stub | — | Every redirect to a URL that came from outside goes through `safeNextPath()`: a path starting with one `/`, no backslash, whitespace or control characters, still same-origin when parsed |
| Display name | `src/app/login/actions.ts` | `saveDisplayName(prev: DisplayNameState, formData: FormData): Promise<DisplayNameState>` | A4 [#17](https://github.com/jhdaws/study-buddy/issues/17) | **Replaced by A4.** | Done: `getCurrentUser()` (signed out → `/login`); `displayNameSchema`; updates the caller's own `profiles` row through their client (A2's RLS and column grant); database errors via `databaseErrorMessage()`; no row updated is an error; `redirect()` to the safe `next`, else `/sessions`. The form is `<DisplayNameForm>` on **`/login/name`** |
| Route protection | `src/lib/supabase/proxy.ts` | `updateSession(request)`, `isProtectedPath(pathname)` | A4 [#17](https://github.com/jhdaws/study-buddy/issues/17) | — | Signed-out `GET`/`HEAD` of `/sessions` or `/sessions/*` → `307 /login?next=<path+query>`, carrying every refreshed cookie and no-cache header; POSTs (Server Actions) and `/api/*` are never redirected. Sets `REQUEST_PATH_HEADER` on every request |
| Sign out | `src/app/login/actions.ts` | `signOut(): Promise<void>` | A3 [#16](https://github.com/jhdaws/study-buddy/issues/16) | **Replaced by A3.** | Done: `supabase.auth.signOut({ scope: "local" })` — this device only (US-21: a shared device) — then `redirect("/")` |
| Create a session | `src/app/sessions/actions.ts` | `createSession(prev: CreateSessionState, formData: FormData): Promise<CreateSessionState>` | S3 [#20](https://github.com/jhdaws/study-buddy/issues/20) | `requireUser()`; validates with `createSessionSchema()`; checks the place with `resolvePlace()`; redirects to `/sessions`. **Saves nothing** — the new session does not appear | `requireUser()` → validate → `consumeRateLimit("place_lookup")` (SEC-05: refused, or failing, means no lookup) → `resolvePlace()` → S2's create-on-use course → S1's `create_session` → database errors via `errors.ts` → `redirect("/sessions")` outside any `try` |
| Session list | `src/lib/sessions.ts` | `listSessions(): Promise<SessionListItem[]>` | S4 [#21](https://github.com/jhdaws/study-buddy/issues/21) | **Replaced by S4.** | Done: one query through the cookie-bound client, so S1's policies apply; `status = 'open'` and `ends_at=gt.now` (`now` is a Postgres literal, so the comparison uses the **database's** clock); `session_attendees (count)` for `attendeeCount`, so Postgres counts the roster; `starts_at` ascending; since M4, `locations!inner (lat, lng)` for the map's pins (M3's read policy lets any signed-in user see them). No view, so no `security_invoker` to get wrong. The host embed **must** be `profiles!sessions_host_id_fkey` — a plain `profiles` is ambiguous (host_id, or a many-to-many hop through `session_attendees`) and fails at runtime with `PGRST201` |
| Session page | `src/lib/sessions.ts` | `getSession(id: string): Promise<SessionDetail \| null>` | S6 [#52](https://github.com/jhdaws/study-buddy/issues/52) | **New in S6.** | One session with its roster: `SessionListItem` (without M4's `lat`/`lng` — the page has no map) plus `status`, `hostId` and `attendees` (`{ userId, displayName, isHost, major, classYear }` — the last two from the academic profile, US-11 — the host first, then by `joined_at`). Null for no such session, and for an id that is not a uuid without querying (Postgres would raise 22P02). Unlike `listSessions()` it does **not** drop cancelled or ended sessions: the page says what happened. Same named host embed as `listSessions()`; the roster's own `profiles (display_name)` is unambiguous. Never selects an email (US-25) |
| Departments | — | `listDepartments()` | S4 [#21](https://github.com/jhdaws/study-buddy/issues/21) | **Removed by #115.** | No form lists departments any more: the course box searches courses, and the department list is closed (ADR 0013) |
| Course search | `src/lib/sessions.ts` | `searchCourses(query: string): Promise<CourseSuggestion[]>` | S4 [#21](https://github.com/jhdaws/study-buddy/issues/21), whole catalogue since [#115](https://github.com/jhdaws/study-buddy/issues/115) | **Replaced by S4.** | Done: one query over the whole catalogue. `cs 3251` is read as a department prefix and a number prefix (normalised), or as a title substring; words that cannot be a code search titles only; `[]` for an empty query. `merged_into is null`; `sessions (count)` for `sessionCount`. **Ranked in TypeScript, not SQL**: the count is an embedded aggregate and PostgREST cannot `ORDER BY` one, so up to 200 rows come back unordered, are sorted by typed department, exact number, count, then code, and cut to `COURSE_SUGGESTION_LIMIT`. The query is reduced to letters, digits and spaces first: it reaches PostgREST's `or=(…)` as a **string**, so a comma or bracket would be read as filter syntax, and a `%` would match every course |
| Course search over HTTP | `src/app/api/courses/route.ts` | `GET /api/courses?q=cs%203251` → `200 CourseSuggestion[]` (`[]` for an empty `q`; no `department` parameter since #115) | S4 [#21](https://github.com/jhdaws/study-buddy/issues/21) | Calls `searchCourses()` — not itself a stub | Should not need to change. If signed-out callers should get `401` rather than `[]`, check `getCurrentUser()` here; never make the proxy redirect `/api/*` |
| Health check | `src/app/api/health/route.ts`, body in `src/lib/health.ts` | `GET /api/health` → `200` or `503 { status, version, commit, environment, database, checkedAt }`, `Cache-Control: no-store` | V5 [#151](https://github.com/jhdaws/study-buddy/issues/151) — **new** | — | Public, no sign-in (the uptime check and smoke tests have no account). `503` whenever `database` is `unreachable`. Keep the keys: V4's smoke test and the runbook read them. Never add a key, a project URL, a user or error text; the failure reason goes to the server log |
| Course search from the client | `src/lib/course-search.ts` | `fetchCourseSuggestions(departmentCode: string, query: string, options?: { signal?: AbortSignal }): Promise<CourseSuggestion[]>` | W4 — not a stub | Works as is | — |
| Resolve a place | `src/lib/places.ts` | `resolvePlace(placeId: string, options?: { sessionToken?: string }): Promise<ResolvedPlace>`; throws `PlaceError` | M3 [#24](https://github.com/jhdaws/study-buddy/issues/24) | **Replaced by M3** (rules in `geo.ts` and `place-policy.ts`, unit tested; run against Google and a local database once, in M2's manual check). Without a browser Maps key the picker still offers the fixture places: a fixture ID (`ChIJ-FAKE-…`) still returns its fixture location ID, with no Google call and no write — but only outside a production build, or while the deployment has no `GOOGLE_MAPS_SERVER_API_KEY`. A production build with the key refuses them as `unknown_place`. Any other ID, in a production build, is refused as `lookup_failed` before Google is called unless `getCurrentUser()` finds a signed-in user — so the real path stays closed in production until A4 | Place Details (New) with the server key; check distance from `CAMPUS_CENTER` and place type; upsert `locations` on `place_id` with Google's coordinates, using `SUPABASE_SECRET_KEY`; `PlaceError` for every refusal, never Google's or Postgres's text. M2 passes its Autocomplete session token as `options.sessionToken` (the form field `placeSessionToken`, via `createSession()`) |
| Location picker | `src/components/LocationPicker.tsx` | `<LocationPicker name? id? defaultValue? onSelect? required? disabled? aria-invalid? aria-describedby? />` | M2 [#23](https://github.com/jhdaws/study-buddy/issues/23) | **Replaced by M2** when `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is set (`PlacesPicker.tsx`, over `src/lib/place-search.ts`; also submits `placeSessionToken`, and shows `LocationMap` once a place is chosen). Without the key — CI, previews — it is still the `<select>` of the three fixture places | Places Autocomplete (New) with `locationRestriction` (circle of `CAMPUS_RADIUS_METERS` around `CAMPUS_CENTER`), `includedPrimaryTypes` excluding residences, session tokens; submits a place ID, never coordinates; calls `onSelect({ placeId, label })` |
| Form rules | `src/lib/validation.ts` | `signInSchema`, `displayNameSchema`, `createSessionSchema(now?: Date)` | W4; S2 [#19](https://github.com/jhdaws/study-buddy/issues/19) replaces the two course placeholders | Real, not stubs — unit tested in `validation.test.ts` | S2 swaps the `departmentCode` and `courseNumber` placeholder rules for its normalisers. Every rule here should have a database twin (S1, A2) |
| Delete my account | `src/app/account/actions.ts` | `deleteAccount(prev: DeleteAccountState, formData: FormData): Promise<DeleteAccountState>`; `type DeleteAccountState = FormState<DeleteAccountField>` | P2 (US-24) — **new** | — | `requireUser()` → `deleteAccountSchema` (the `confirm` checkbox, `"yes"`) → `createAdminClient().auth.admin.deleteUser(<the caller's id>)` — a hard delete; the id is never read from the form (ADR 0010) → `signOut({ scope: "local" })` → `redirect("/?account=deleted")`, where the home page confirms it. The database does the rest (ADR 0008 rule 5; `*_delete_account.sql`'s trigger cancels hosted sessions that have not ended). Errors via `deleteAccountErrorMessage()`; `user_not_found` counts as done. The form is `<DeleteAccountForm>` on **`/account/delete`** (proxy-protected) |
| Report a user | `src/app/reports/actions.ts` | `reportUser(prev: ReportUserState, formData: FormData): Promise<ReportUserState>`; `type ReportUserState = FormState<ReportUserField> & { sent? }` | P3 (US-18) — **new** | — | `requireUser()` → `reportUserSchema` (`reportedUserId` and `sessionId` hidden, from the roster; `reason`: the `report_reason` enum; `note`: trimmed, blank → null, ≤ 500) → refuses yourself → `insert` into `reports` **without** `.select()` (students cannot read reports, their own included) and **without** a reporter: the database sets `reporter_id` from `auth.uid()`, and clients have no privilege to name it → `{ sent: true }`. At most `REPORTS_PER_DAY` (5) per rolling day, enforced by a trigger (`report_limit_reached`, HTTP 429). Errors via `databaseErrorMessage()`. The form is `<ReportUserForm>`, opened from each roster entry but your own in `<SessionRoster>`. **P5 (#156):** a `messageId` makes it a report of that chat message, opened from each message but your own and a deleted user's in `<SessionChat>`; the action then reads the message through the caller's client and takes the reported student and the session from it, and the database checks the same (`reports_insert_message_seen`), once per student per message (`reports_reporter_message_key`). The team reads reports in the Supabase dashboard |

`createSession`, `signIn`, `verifyCode`, `signInWithPassword`, `setPassword`, `saveDisplayName` and `signOut` live in
`"use server"` files, so they are Server Functions: a form can use them
directly, and each is also a public POST endpoint. `sessions.ts` and
`places.ts` are `import "server-only"`: importing a *value* from them into a
Client Component fails the build (checked). `import type` from them is fine —
types are erased — and `course-search.ts` relies on that.

## Types, verbatim

From `src/lib/supabase/server.ts`:

```ts
export type CurrentUser = {
  id: string;          // auth.users.id, which is also profiles.id
  displayName: string; // never empty; requireUser() guarantees it
};
```

From `src/lib/validation.ts`:

```ts
export type FieldErrors<Field extends string> = Partial<Record<Field, string[]>>;
export type FormState<Field extends string> = {
  fieldErrors?: FieldErrors<Field>;
  formError?: string;
  values?: Partial<Record<Field, string>>;
};
export type SignInField = "email";
export type DisplayNameField = "displayName";
export type CreateSessionField =
  | "departmentCode" | "courseNumber" | "topic" | "room" | "placeId"
  | "locationLabel" | "startsAt" | "endsAt" | "capacity";
// plus SignInValues, DisplayNameValues, CreateSessionValues (z.output of each
// schema), CreateSessionSchema, formValues(), invalidFormState(), and the
// constants DISPLAY_NAME_MAX_LENGTH, TOPIC_MAX_LENGTH,
// LOCATION_LABEL_MAX_LENGTH, ROOM_MAX_LENGTH, MIN_CAPACITY, MAX_CAPACITY,
// START_GRACE_MINUTES
```

From the action files:

```ts
export type SignInState = FormState<SignInField> & { sentTo?: string };
export type VerifyCodeState = FormState<VerifyCodeField>; // "email" | "code"
export type DisplayNameState = FormState<DisplayNameField>;
export type CreateSessionState = FormState<CreateSessionField>;
```

From `src/lib/sessions.ts`:

```ts
export type CourseLabel = { departmentCode: string; number: string; title: string | null };
export type SessionListItem = {
  id: string;
  course: CourseLabel;
  topic: string;
  locationLabel: string;
  room: string | null;
  lat: number;           // added by M4: the `locations` row's, for the map
  lng: number;
  startsAt: string;      // ISO 8601, UTC
  endsAt: string;        // ISO 8601, UTC
  capacity: number;      // host included, >= 2
  attendeeCount: number; // host included, >= 1
  seatsLeft: number;     // max(0, capacity - attendeeCount); 0 = full
  hostDisplayName: string | null; // null = deleted account
};
export type Department = { code: string; name: string | null };
export type CourseSuggestion = CourseLabel & { id: string; sessionCount: number };
export const COURSE_SUGGESTION_LIMIT = 8;
```

From `src/lib/places.ts`:

```ts
export type ResolvedPlace = { locationId: string };
export type ResolvePlaceOptions = { sessionToken?: string }; // added by M3; optional
export type PlaceErrorReason = "unknown_place" | "outside_campus" | "excluded_type" | "lookup_failed";
export class PlaceError extends Error {
  readonly reason: PlaceErrorReason;
  readonly placeId: string; // message is safe to show a student
}
```

From `src/components/LocationPicker.tsx`:

```ts
export type PickedPlace = { placeId: string; label: string };
export type LocationPickerProps = {
  name?: string;              // default "placeId"
  id?: string;
  defaultValue?: PickedPlace; // read once, on mount
  onSelect?: (place: PickedPlace | null) => void;
  required?: boolean;
  disabled?: boolean;
  "aria-invalid"?: boolean;
  "aria-describedby"?: string;
};
```

## For W5: using the seams from a form

- **Field names are the schema keys.** Sign-in: `email`. Name step:
  `displayName` (plus an optional hidden `next`). Create session:
  `departmentCode`, `courseNumber`, `topic`, `room`, `placeId` (the picker
  submits it, and with a Maps key `placeSessionToken` too), `locationLabel`,
  `startsAt`, `endsAt`, `capacity`.
- **`useActionState(action, {})`.** Every state type accepts `{}` as the
  initial state. A `"use server"` file can export only async functions, so
  there is no exported initial-state constant.
- **Errors.** Show `fieldErrors[name]?.[0]` beside each field, with
  `role="alert"` and `aria-describedby`; `formError` above the button.
- **Refilling after an error.** React resets the form after every action.
  Pass `values?.name` as each input's `defaultValue`. **A `<select>` also
  needs `key={values?.name}`**, or it resets to its first option anyway —
  React applies a select's `defaultValue` only on mount. (Checked in jsdom
  with React 19.2; `<LocationPicker>` handles its own.)
- **Times in.** `startsAt` and `endsAt` must be ISO 8601 **with** an offset
  or `Z`. A bare `datetime-local` value is rejected on purpose — it has no
  time zone and the server runs in UTC. Convert it with `localInputToIso()`
  from `src/lib/datetime-local.ts`, which reads the value as **campus time**
  (`CAMPUS_TIME_ZONE`, America/Chicago) whatever the device's zone — not
  `new Date(localValue)`, which would use the device's. A start up to
  `START_GRACE_MINUTES` (5) in the past is accepted.
- **Times out.** `SessionListItem.startsAt`/`endsAt` are UTC. Format them
  with `timeZone: "America/Chicago"` when rendering on the server.
- **The location label.** Prefill the `locationLabel` input from
  `onSelect`'s `label`; the host may edit it.
- **The course typeahead.** Call `fetchCourseSuggestions()`, aborting the
  previous call on each keystroke. Suggestions are hints: the host may type a
  course that does not exist yet, and S2 creates it on use.

## What W5 added on top

W5 ([#12](https://github.com/jhdaws/study-buddy/issues/12)) built the screens
against the seams above without changing any of them. What it added that is
worth knowing when you build next to it:

- **`src/lib/limits.ts`** — the numeric limits (`TOPIC_MAX_LENGTH`,
  `MIN_CAPACITY`, …) now live here, in a module with no imports.
  `@/lib/validation` still exports every one of them, so nothing above
  changes. **Client Components should import them from `@/lib/limits`:**
  importing a value from `validation.ts` ships zod with all its locales to
  the browser (a 405 KB client chunk, 95 KB gzipped, in W5's first build of
  `/sessions/new`; gone from the client chunks after the move). Types
  from `validation.ts` are fine with `import type`.
- **Times out:** `CAMPUS_TIME_ZONE` (`"America/Chicago"`) in
  `src/lib/env.ts`, and the formatters in `src/lib/format.ts`
  (`formatSessionTime`, `formatSeatsLeft`, …). Use them rather than
  `toLocaleString()` wherever a session time is shown.
- **Times in:** `localInputToIso(local, timeZone = CAMPUS_TIME_ZONE)` and
  `isoToLocalInput(iso, timeZone = CAMPUS_TIME_ZONE)` in
  `src/lib/datetime-local.ts`. The create form reads its `datetime-local`
  inputs as **campus time**, not the device's, so what a student types and
  what the list shows are the same clock; each time input carries a
  "Nashville time (Central)" hint. Tested under several machine zones and
  across both daylight-saving changes.
- **The list for M4:** `<SessionBrowser sessions now />` renders one
  `<SessionCard session now />` per `SessionListItem`. `SessionCard` has no
  hooks, so M4's list/map toggle can make `SessionBrowser` a Client Component
  and keep the cards as they are; the comment in `SessionBrowser.tsx`
  describes the seam. The page does not need to change.
- **Selects and the post-action reset, refined:** `key` + `defaultValue`
  works for an *uncontrolled* select, including a second submit with the
  same value (checked in jsdom). A *controlled* select — the department
  picker, which the typeahead reads — needs its value mirrored into
  `defaultSelected` instead, as `<LocationPicker>` does; see
  `CreateSessionForm.tsx`.

## Why `searchCourses` goes through a Route Handler

W5's typeahead is a Client Component, so it cannot call a server-only module
directly. The two options in Next 16 are a Server Function (a `"use server"`
export the client can import) or a Route Handler. W4 chose a **GET Route
Handler**:

- The Next 16 docs say Server Functions are "designed for server-side
  mutations" and that the client "dispatches and awaits them one at a time"
  (`node_modules/next/dist/docs/01-app/01-getting-started/07-mutating-data.md`);
  the backend-for-frontend guide adds that using them for data fetching
  "introduces sequential execution". A lookup per keystroke would queue
  behind the previous one, and behind a `createSession` submit.
- A GET handler runs concurrently, can be cancelled with an `AbortController`
  when the next keystroke arrives, and can be tested with `curl`.
- The cost — no end-to-end types over HTTP — is paid back by
  `fetchCourseSuggestions()`, which is typed with `CourseSuggestion`.

## The fixtures

`src/lib/fixtures.ts`; `src/lib/fixtures.test.ts` keeps them consistent with
`data/` and with each other.

- **User:** `FIXTURE_USER` — "Fixture Student", who hosts the host-only
  session and attends CS 4278. Four more profiles host the rest.
- **Departments and courses:** CHEM, CS, ECON, MATH, PHYS and eight courses,
  verbatim from `data/` (including `CHEM 1601L`, for the letter suffix).
- **Places:** three, with fake IDs (`ChIJ-FAKE-…`) and approximate
  coordinates inside the campus radius: Featheringill Hall, Central Library,
  and a café in Hillsboro Village. Each has a matching `locations` row.
- **Sessions,** relative to now, deliberately stored out of order:

  | Course | Starts | Seats | Listed? |
  | --- | --- | --- | --- |
  | CS 3251 | in about an hour | 2 of 4 taken | yes |
  | MATH 2410 | in about two hours | 3 of 3 — **full** | yes |
  | CHEM 1601L | tomorrow | 1 of 5 — **only the host**; café, no room | yes |
  | CS 4278 | in two days | 3 of 6 | yes |
  | ECON 1010 | yesterday | — | no: ended |
  | PHYS 1601 | tomorrow | — | no: cancelled |

## Not yet a contract

- **`src/lib/errors.ts`** — A2/A3 wrote the first mappings:
  `databaseErrorMessage(error: { code?, message?, details? }): string` maps a
  PostgREST error by **constraint name** first (`CONSTRAINT_MESSAGES`), then
  by SQLSTATE (`SQLSTATE_MESSAGES`), else `GENERIC_ERROR_MESSAGE`;
  `signInErrorMessage(error: { code?, status?, message? }): string` maps a
  Supabase `AuthError` by its `code`. S3 adds `create_session`'s constraint
  names and SQLSTATEs to the two tables; it should not need a new function.
- **The display-name route** is `/login/name?next=…` (A4). `/auth/confirm`,
  `verifyCode()` and `requireUser()` send nameless students there.
- **Cancelling** (S7) and **chat** (C1) have landed; chat's seam is below.

## Joining and leaving (S5), for S6 to wire up

`src/app/sessions/actions.ts`:

```ts
export type SessionActionState = { error?: string };
export async function joinSession(
  sessionId: string,
  prev: SessionActionState,
  formData: FormData,
): Promise<SessionActionState>;
export async function leaveSession(
  sessionId: string,
  prev: SessionActionState,
  formData: FormData,
): Promise<SessionActionState>;
```

Both call `requireUser()` first (redirects a signed-out or nameless student),
then `join_session(session_id)` / `leave_session(session_id)` over
`supabase.rpc()` — the only way a row is ever written to or removed from
`session_attendees` after a session is created. Neither redirects on
success: they `revalidatePath()` the session's own path and `/sessions`, and
return `{}`, so the caller's own page (not a different one) shows the fresh
roster and seat count.

**Bind the session id**, the way the
[Next.js docs](https://nextjs.org/docs/app/getting-started/updating-data#passing-additional-arguments)
describe for a Server Action that needs more than `(prevState, formData)`:

```tsx
const [state, action] = useActionState(joinSession.bind(null, session.id), {});
// <form action={action}><button>Join</button></form>
```

**Errors.** `state.error` is set, never thrown, for every rule `join_session`/
`leave_session` raise — `session_full`, `session_cancelled`, `session_ended`,
`already_joined`, `not_joined`, `host_cannot_leave`, `session_not_found` —
mapped to copy in `src/lib/errors.ts`. US-07 ("Session full" disables the
button) and the cancellation notice (US-09, later) read off these, not off a
separate status computed in the component: the database is still the
authority on whether a join would succeed, because only it holds the lock
that makes that answer correct under concurrency (US-07b).

**Not this track's job:** disabling the Join button at capacity before the
click (a UX nicety — the function refuses it either way), showing "You're
hosting" instead of a button for the host, and the roster itself. All S6
(`src/components/SessionRoster.tsx`, `src/app/sessions/[id]/page.tsx`), which
has landed: `rosterAction()` in `src/lib/roster.ts` picks the button.

**Live roster (2026-10-26).** `subscribeToRoster(client, sessionId, onChange)`
in `src/lib/live-roster.ts` returns a function that stops listening. It calls
`onChange` — coalesced, at most once per 250 ms — when anyone joins or leaves
that session, and once each time the channel (re)subscribes, to catch up on
anything missed. It never says *what* changed: `<SessionRoster>` answers with
`router.refresh()`, so the roster on screen is always `getSession()`'s. It
waits for `client.realtime.setAuth()` before joining the channel; without
that, a freshly loaded page joins signed out and receives nothing. A future
Realtime feature (US-05's chat) should do the same, and add its table to
`tests/db/live-roster.test.ts`'s publication allowlist on purpose.

## Session chat (C1, US-05)

**Database.** `session_messages (id, session_id, author_id, body, created_at)`
(`*_session_chat.sql`). Attendees — the host included — SELECT a session's
messages and INSERT `(session_id, body)`; `author_id` is the database's
default, `auth.uid()`, and no client can name it or `created_at`. No UPDATE or
DELETE for anyone. Posting is refused (RLS, `42501`) once the session is
cancelled or ended more than `CHAT_OPEN_DAYS_AFTER_END` (7) days ago. A
deleted account leaves its messages with `author_id` null ("Deleted user").
The table is in the `supabase_realtime` publication; anon has no privilege.

**Reading.** `listMessages(sessionId): Promise<ChatMessage[]>` in
`src/lib/messages.ts` (server only): the latest `CHAT_HISTORY_LIMIT` (200),
oldest first. Returns `[]` for a non-attendee (RLS), so the page asks
`chatAccess(session, viewerId, now)` (`src/lib/chat.ts`: `"hidden"`,
`"open"` or `"closed"`) first and does not call it for `"hidden"`.

**Writing.** `sendMessage(sessionId, prev, formData)` in
`src/app/sessions/actions.ts`, bound like `joinSession`. One field, `body`
(`chatMessageSchema`: trimmed, 1–1000). Returns `{}` on success, or
`FormState` with the typed text back in `values.body`. A refusal is mapped by
`chatErrorMessage()` in `src/lib/errors.ts`.

**Live.** `subscribeToChat(client, sessionId, onChange)` in
`src/lib/live-roster.ts`, the same contract as `subscribeToRoster`: INSERTs
for that session only, coalesced, once more on each (re)subscribe, after
`realtime.setAuth()`. `<SessionChat>` answers with `router.refresh()`.
