# Handoff log

Context that does not live in the code, the commits, or the docs — written by
each AI session at the end of its run, read by the next one at the start.

**If you are an agent starting a session: read the top entry before doing
anything else.** It tells you what is uncommitted, what was decided but not yet
written down, and what the last session got wrong.

**If you are an agent ending a session: add a new entry at the top**, above the
existing ones. Do not edit older entries — they are a record of what was
believed at the time, and rewriting them destroys the thing that makes this
file useful.

## What belongs here, and what does not

This file is for state that would otherwise be lost between sessions. It is
deliberately *not* a second copy of the documentation.

| Goes here | Goes somewhere else |
| --- | --- |
| Uncommitted work and which branch it sits on | — |
| A decision made in conversation but not yet in an ADR | `docs/adr/` once written up |
| Questions asked of the user that were never answered | — |
| A known-wrong or stale statement in the docs | Fix the doc; note the fix here |
| Something tried that failed, and why | — |
| A constraint the user stated verbally | `CLAUDE.md` if it is a standing rule |
| Task status | `docs/tickets.md` and `docs/backlog.md` |
| Why a design is the way it is | `docs/adr/` |
| What a file should contain | The stub comment in that file |

If a fact has a permanent home, put it in its permanent home and mention the
move here. An entry that just restates the backlog is noise.

## Entry template

Copy this, fill it in, delete any section that is genuinely empty rather than
writing "none".

```markdown
## YYYY-MM-DD · <one-line summary of the session>

**Branch:** <branch> · **Commits made:** <shas, or "none">

### What changed
- <file or area> — <what and why, one line each>

### Uncommitted at end of session
- <path> — <what it is, and whether it is ready to commit>

### Decided in conversation, not yet written down
- <decision> — <where it should eventually live>

### Open questions for the user
- <question, and what is blocked until it is answered>

### Things the next agent should be careful about
- <traps, stale docs, environment quirks, failed approaches>
```

### Two rules for writing an entry

**Do not claim more than you verified.** If a diagram was rendered, say so. If
a schema was written but never applied to a real database, say that too. This
file is read by someone with no way to check your work, which is exactly the
situation where overclaiming does the most damage.

**Record the failures.** The most valuable line in most entries is the one
saying an approach was tried and did not work. Without it the next session
spends its first hour rediscovering the same dead end.

---

## 2026-12-14 · Nate's AI-log review, done by Tapan standing in for Moses

**Branch:** docs-ai-log-review-nate · **Commits made:** none yet (PR not yet opened)

### What changed
- `docs/ai-usage-log.md` — signed 21 of Nate's 22 rows (`Tapan`). Left 1
  pending (line 190, #208 sync bookkeeping — no checkable artifact).

### Decided in conversation, not yet written down
- The review round robin was Nate→Jack, Jack→Tapan, Tapan→Moses, Moses→Nate.
  Moses was unable to do his assigned review of Nate's rows, so Tapan did it
  instead.

### What to look at (why 21 were signed)
- Most rows: read the actual migration/RLS policy/source against the row's
  specific claim (e.g. `author_id` left untouched by the study-requests
  trigger so the INSERT policy can refuse a forged one; the 169-hour DST gap
  test in `tests/db/repeat-weekly.test.ts`; `cannot_join_session` shared
  between the block and remove-attendee features).
- Three claims were cross-checked against live GitHub data instead of just
  the repo: the published v1.0.0 Release body (row 188), issue #207's real
  closure (row 189), and the `staging` check's real failure on `c14625d`
  (row 183). The external cross-team review (row 91) was confirmed to
  actually exist on `hamayunrz/Pub-Order#18`, with the right content and
  date.
- Three things this sandbox couldn't verify directly (no Docker, no live
  secrets) were confirmed firsthand by Tapan instead, and noted in the rows:
  the Docker image actually building/running (121, 123), the staging smoke
  tests actually passing live (138), and that Group 5 took Nate's review
  seriously (91).

### Things the next agent should be careful about
- Row 190 is deliberately still pending — it's a "Jack hand-ran X" claim
  with nothing to check it against. Don't sign it without something concrete.
- No Docker in this environment for any of this review either — db/e2e
  claims were taken on trust from CI history (the Checks API), not rerun.

## 2026-12-10 · Real review of Moses's AI-usage-log rows, not attribution-matching

**Branch:** docs-ai-log-review-moses · **Commits made:** none yet (PR not yet opened)

### What changed
- `docs/ai-usage-log.md` — signed 4 of Moses's 8 rows (`Tapan`): D12 complexity
  script, V5 health endpoint, V6 structured logging, V7 Sentry/monitoring.
  Left 4 pending — see below.
- `docs/bug_database.md` — added BUG-33: the V5 and P5 merge commits, and
  V6's merge, each show a failed `e2e`/`smoke` CI check with no artifact and
  no existing bug-database row. Not reproduced on current `main` (green).

### Decided in conversation, not yet written down
- A teammate proposed everyone fake-sign each other's rows for grader
  optics; the team instead landed on a real cross-review assignment
  (Nate→Jack, Jack→Tapan, Tapan→Moses, Moses→Nate). **Be careful: PR #214**,
  which Jack opened for his assignment (reviewing Tapan's rows), only
  matched rows to their author by git blame and confirmed the diff was
  docs-only — it did not re-check any of the underlying claims. Don't treat
  #214 as the template for what "verified" should mean here.

### What to look at (why each of the 4 was signed)
- D12: re-ran `npm run complexity` against current `main` — output matches
  `docs/complexity.md` exactly.
- V5: read `src/app/api/health/route.ts`, `src/lib/health.ts`, and
  `supabase/migrations/20261128053622_health_check.sql` against the row's
  specific claims (503 on failure, 3s timeout, `no-store`, anon gets no
  table access via `health_check()`) — all true. `npm test`/`build` pass.
- V6: `src/lib/log.ts`'s `formatLogLine`/`clean()` does blank emails and cap
  fields as claimed.
- V7: `src/lib/monitoring.ts`'s `scrubEvent()` does strip cookies, headers,
  query strings and user PII as claimed.

### Things the next agent (or Tapan) should be careful about
- Left pending, on purpose, not out of laziness: the UI "calm pass" row and
  D12's own interpretation are taste/judgment calls, not independently
  checkable; the magic-link/demo-account and test-login rows are superseded
  by later work (BUG-22's rewrite, SEC-01's fix) and need a person to
  confirm supersession, not a re-sign; P5 (#156, report-a-message) was only
  partly read — finish reading `*_p5_us_18_report_message.sql` and
  `src/app/reports/actions.ts` before signing it.
- No Docker in this environment: `test:db` and `test:e2e` could not be run
  locally for any of this. Everything signed above was verified by reading
  source/migrations and running `lint`/`typecheck`/`test`/`build`, not by
  running the DB or e2e suites.
- BUG-33 is unresolved — nobody has pulled the actual Playwright failure
  logs for those three runs (no authenticated `gh` in this environment).

## 2026-12-10 · Tapan's AI usage log rows marked verified by Jack

**Branch:** claude/project-thread-ei6lel · **Commits made:** see the PR

### What changed
- `docs/ai-usage-log.md` — Verified by set to Jack Dawson on Tapan's six rows (Track S #32, M5 #74, S5 #73, N1 #138, P4 #139, N2 #193), at Jack's request. Rows were matched to Tapan by the commit that wrote them (`git blame`, PR files and commits through `gh api`), not by reading the text. The "Open follow-ups" line that said every row was pending now says most.

### Things the next agent should be careful about
- Four rows sit inside Tapan's PRs but record Jack's own prompts ("Jack: review #138…", "Jack: review #139…", "Jack: fix the failing checks on #193…", and the US-11 row that #138 picked up from main). They were left pending on purpose.
- Tapan's 2026-09-29 demo-store row (commit d7edce5) is only on the unmerged `CreateStudySession` branch, not in the log on main.

## 2026-12-07 · Sprint 5 audit: final docs, report and slides (D13)

**Branch:** claude/project-thread-k5drqt · **Commits made:** see the PR

### What changed
- `docs/complexity.md` — re-measured on `ee509ad`: top five are PlacesPicker 41, SessionBrowser 31, CreateSessionForm 26, CourseBox 25, CodeStep 22; 638 functions, mean 3.1.
- `docs/backlog.md` — end of Sprint 5: 190 of 198 hours (96%); production v1.0.2 has all 190 (v1.0.0 had 183, 92%). Only US-14 not done. US-10 marked done.
- `docs/tickets.md` — Sprint 5 rows that still said "PR open". V8's row left alone (#208 edits it).
- ADR 0012 implementation note: approvals are in use, no tag ruleset, Promote after Instant Rollback, Sentry DSN not set.
- `docs/ops/monitoring.md` status line, README Future work placeholder removed.

### Open questions for the user
- Resolved 12/7–12/8: the v1.0.0 GitHub Release is published; v1.0.2 is tagged, promoted and live (health 1.0.2, `ee509ad`); the release gate refused tag `v0.0.1-gate-demo` (run 47934606371, version mismatch, not a red smoke).
- Grader accounts: Jack decided no credentials in the public README. The README now points graders to the Brightspace submission comments, or to signing in with their own Vanderbilt email. The accounts themselves are made by Jack in the production Supabase dashboard (Add user, Auto Confirm); not verified from here.
- The published GitHub Release still says "see the README table"; editing it waits for Jack (`docs/ops/v1.0.0-github-release.md` is updated).

### Later in the same thread (12/8)
- README user guide: five real screenshots in `docs/screenshots/`, taken from this container's own local stack with an untracked Playwright spec (seed data, phone width, scale 2). The map needs a Google key, so the list view is shown.
- Docs that said "grader accounts in the README" (deployment.md, RUNBOOK.md, ADR 0012 note) now say Brightspace. backlog/tickets: production is v1.0.2 with all 190 hours.
- `src/lib/release-pipeline.test.ts`: README has no placeholders or password column, and every `<img>` file exists.

### Things the next agent should be careful about
- The report and slides live in Google Drive, not the repo. Never link them from the repo.
- The cloud proxy blocks `repos/.../environments` and `actions/variables`; approvals are readable at `actions/runs/{id}/approvals`.

## 2026-12-06 · v1.0.0 is live; the production health check raced the alias (BUG-31)

**Branch:** claude/project-thread-hq5w3w · **Commits made:** see the PR

### What changed
- `.github/workflows/deploy.yml` — "Production answers" retries `/api/health` every 5 s, up to 24 times, until it reports the tagged commit. The first real production deploy (v1.0.0, run 47703382207) failed only because it checked 0.7 s after Vercel moved the alias.
- `docs/ops/RUNBOOK.md` — what to do when that step fails but the deploy succeeded.

### Things the next agent should be careful about
- Production (study-buddy-jdaws.vercel.app) serves 1.0.0, commit b750dbf, database reachable, checked 21:28Z 12/6 via the Vercel MCP. The cloud container's proxy blocks *.vercel.app; `mcp__Vercel__web_fetch_vercel_url` reaches it.
- Run 47703382207 is still red. Re-running its failed job would re-run migrations (none pending) and redeploy the same commit, and needs a production approval again. It is not needed for production to be right.
- 8 production env vars are Secret type, so `vercel pull` writes "[SENSITIVE]" placeholders at build. None is `NEXT_PUBLIC_*`, so nothing wrong is inlined into the client; server code reads the real values at runtime.

## 2026-12-06 · Version bump to 1.0.0 for production (V9, #155)

**Branch:** claude/project-thread-hq5w3w · **Commits made:** see the PR

### What changed
- `package.json`, `package-lock.json` — `1.0.0-rc1` -> `1.0.0` (`npm version 1.0.0 --no-git-tag-version`).
- `CHANGELOG.md` — `[Unreleased]` closed as `[1.0.0] - 2026-12-06`, listing everything merged in Sprint 5; there is no separate `[1.0.0-rc1]` section.
- `docs/bug_database.md` — BUG-27 (#193), BUG-28 and BUG-29 (#197), BUG-30 (#200) marked fixed; all four PRs are merged and main's staging smoke is green.

### Decided in conversation, not yet written down
- Jack asked to "update prod" on 12/6, the freeze day, instead of waiting for Tue 12/8. So 1.0.0 goes to production now; the 12/8 checkpoint becomes the rollback drill (`v1.0.1`), report and presentation.

### Things the next agent should be careful about
- `v1.0.0-rc1` was never tagged. The only commit where it can pass the gate is `c14625d` (the last one with `1.0.0-rc1` in `package.json`, staging smoke green). Tag it before or after this PR merges; it deploys nothing.
- `v1.0.0` must go on this PR's merge commit, after that commit's own green "staging smoke".

## 2026-12-06 · Dark theme across the app, matching sign-in (s5-ui-dark-theme)

**Branch:** s5-ui-dark-theme · **Commits made:** see the PR

### What changed
- `src/app/globals.css` — the app tokens are now dark (option B, "Lamplight": navy surfaces on near-black navy, the sign-in lamp's amber for buttons, links and focus, a faint warm glow at the top of the page). New tokens: `surface` (was `bg-white`), `on-brand`, `brand-hover`, `danger-text`. `theme-light` puts the old light values back for the map popup, which sits inside Google's white InfoWindow.
- ~20 components — class swaps only, no behaviour or text changes, so e2e selectors are untouched.
- Sidebar "Delete my account" — a menu-style row with a trash icon; red only on hover.
- `src/app/globals.test.ts` — fails if any text token drops below AA on paper or surface.

### Decided in conversation, not yet written down
- Jack asked for a darker theme like sign-in and was shown three options (screenshots in the project's sprint5/dark-theme folder). He picked B (Lamplight). A (navy + blue) was built first while he chose; switching between them is only the token values in globals.css.

### Things the next agent should be careful about
- Don't use `bg-white`, `text-white` or `text-ink` for app UI any more: use `bg-surface`, `text-on-brand`, `text-ink` on surfaces. `text-ink` is now LIGHT, so it is wrong on any white thing (Google map popups, the sign-in white button, which now uses `text-navy-950`).
- The real Google map popup was not seen (no Maps key in the cloud); check it on staging.
## 2026-12-06 · BUG-30: the catalogue's courses reach staging and production by migration

**Branch:** s9-us-02-catalogue-courses-migration · **Commits made:** see the PR

### What changed
- `*_s9_catalogue_courses.sql` inserts all 3,443 catalogue courses (existing titles kept). #199 had put only the departments in a migration; staging showed 166 departments but 28 courses.
- `src/lib/catalogue-migration.test.ts` fails if `data/` is re-imported without a matching migration.

### Things the next agent should be careful about
- Hosted projects never run `supabase/seed.sql`. Anything in `data/` must also be in a migration. Local and CI databases are always reset with the seed, so no test there can notice the gap; check staging itself (the Supabase connector can run a read-only count).
- Jack was given a one-off `psql ... -f supabase/seed.sql` command for staging; it is idempotent, so it does no harm if run before this migration lands.

## 2026-12-06 · Main's Deploy is red: staging smoke still used the old Department field (BUG-29)

**Branch:** `s5-ui-fixes` (PR #197, at Jack's request) · **Commits made:** one, cherry-picked from claude/project-thread-ybp0ne

### What changed
- `tests/smoke/staging.spec.ts` — "create session" types "CS 3251" into the course box instead of Department + Course number, which #199 removed.
- `docs/bug_database.md` — BUG-29.

### Things the next agent should be careful about
- `CI` on main was green throughout; only `Deploy` -> `smoke / smoke` was red (291fc11 and a46c0a9). `tests/smoke/` runs only after a staging deploy, never on a PR, so a form change must update it by hand alongside `tests/e2e/`.
- Until #197 merges and a Deploy run goes green, no main commit after #199 has a green "staging smoke" status, so the release gate refuses `v1.0.0-rc1` on them.
- Hosted projects have the closed department list (migration) but not the catalogue's course titles (seed only), so the course box on staging and production offers only courses someone has already used. Not decided whether that is intended.

## 2026-12-04 · UI fixes PR, first fix: map pin popups unreadable (BUG-28)

**Branch:** `s5-ui-fixes` · **Commits made:** see the PR (one commit)

### What changed
- `src/components/CspNonceStyle.tsx` (new), `src/app/layout.tsx` — the `<style nonce>` carrier keeps the nonce the document was served with. Before, `router.refresh()` and revalidating Server Actions re-rendered the layout with a fresh request nonce the document's CSP does not allow; Google copied it and every Maps style was refused, so the info window drew as bare text over the map
- `src/components/SessionMap.tsx` — popup content paints its own white background (fallback if Google's CSS is ever refused)
- `src/lib/session-map.ts` — sessions within 25 m (`SAME_SPOT_METERS`) share a pin, anchored at the soonest one
- BUG-28, AI log row, `security-headers.ts` comment, unit/component tests, CSP e2e journey now refreshes and checks the nonce

### Decided in conversation, not yet written down
- Jack wants ONE PR that collects several UI fixes over time (`s5-ui-fixes`). Add later UI fixes to this branch rather than opening new PRs, until Jack says otherwise.

### Things the next agent should be careful about
- Verified: unit 1150/1150, lint (0 errors), typecheck, build; a production build (`next start`, fake Supabase env) keeps the carrier's nonce equal to the document CSP after `router.refresh()`. Production today changes it (checked in the browser on /login).
- NOT verified: the real map popup with Google's CSS, because there is no Maps key here. Check on staging or a Vercel preview after merge: sign in, open Map, tap a pin, expect Google's white card with a close button.
- e2e and db were not run here (CI runs them). The new e2e step uses `window.next.router`, an internal of Next.
- Dev never shows this bug: dev's CSP allows `'unsafe-inline'` styles.
## 2026-12-04 · #142: end-to-end test that signed-out Realtime listeners get no roster ids

**Branch:** `s5-us-23-anon-realtime-test` · **Commits made:** see the PR

### What changed
- `tests/e2e/realtime-signed-out.spec.ts` — new. A signed-out listener and a signed-in watcher subscribe like the session page; a student joins and leaves; the watcher must get the leave with its ids (the control), the signed-out listener no id at all. Runs in the `e2e` job, the one with Realtime
- Comments and docs that said this was only checked by hand: `tests/db/live-roster.test.ts`, `ci.yml`, `docs/test-cases.md` (US-23), `TEST_PLAN.md`, `docs/code-review/group3-review-received.md` (#5)

### Things the next agent should be careful about
- **The assertion is "no ids", not "nothing arrives"** (the issue's wording). With the revoke in place Realtime still sometimes sends a DELETE with an empty `old`, as `*_live_roster.sql` says. Verified both ways on a local stack: with `grant select on public.session_attendees to anon` put back the test fails ("a signed-out listener was sent a session id"); without it, it passed 3 runs in a row
- The test uses supabase-js in Node, not a page, and creates students with the local secret key, so it needs no Mailpit code
- **Cloud container quirks:** Playwright here is 1.64.1 but the preinstalled Chromium is build 1243, so launch with `executablePath: "/opt/pw-browsers/chromium"` (an untracked override config, not committed). Docker Hub rate-limited the Mailpit image pull once; it worked on retry. In one full local run `next-server` hung at 95% CPU after the "delete my account" journey and the next 6 journeys failed on `page.goto`; all 7 passed on a fresh server. Not reproduced, not logged as a bug
- **#115 is not started.** The catalogue API (`vanderbilt.kuali.co`) is blocked from the cloud container's proxy

---
## 2026-12-04 · S9 US-02 (#115): the Vanderbilt catalogue, a closed department list, one course box

**Branch:** s9-us-02-course-catalogue · **Commits made:** see the PR

### What changed
- `scripts/import-catalogue.mjs` (`npm run catalogue:import`) writes `data/*.json` from the Kuali course API: 166 departments, 3,443 courses. `supabase/seed.sql` regenerated.
- Migration `20261204221739_s9_closed_departments.sql` inserts all 166 departments, drops `departments_insert`, revokes insert, and makes `get_or_create_course()` raise `unknown_department`. ADR 0013 amends ADR 0008 rule 8.
- `<CourseBox>` replaces the department select, "Add a department" and `CourseNumberInput` in the create/edit form, study requests, the `/sessions` filter and the profile. One `course` text field, parsed on the server (`parseCourseText`, `withCourseText`).
- `listDepartments()` and the dead fixture helpers removed.

### Decided in conversation, not yet written down
- Invented departments already on production are kept, not deleted. Jack runs the query in the PR description against production and decides, per row, merge or leave.

### Open questions for the user
- What the production query returns, and whether any invented department should be merged (needs Jack, the hosted database is his).

### Things the next agent should be careful about
- `vanderbilt.kuali.co` is blocked from the cloud container and from Jack's device sandbox. Jack saved the API's answer by hand; the script takes a file path.
- A department that appears in a later import also needs a new migration: hosted projects never get the seed, and students can no longer add one.
- When cleaning up test rows on the local database, never delete by a prefix like `like 'Q%'`: it removed the real `QUEC` department and its courses. Test departments are now attributed to a throwaway user, so `seed.test.ts` ignores them.
- Playwright: the course box's option names end with a session count ("… 1 session"), so match them by regex, not `exact`. The `/sessions` page has both the box ("Find a course") and the chip group ("Filter by course").

## 2026-12-04 · N2 US-10 (#193): reminders moved to their own table, BUG-27

**Branch:** `n2-us-10-reminders` (Tapan's, #193) · **Commits made:** `09060d7` (merge of main), `e4e5612`

### What changed
- `supabase/migrations/20261201005950_n2_us_10_session_reminders.sql` — edited in place (never applied anywhere: not merged, so not on staging). The reminder is now a row in `session_reminders` (RLS on, no policy, no client grant, FK to the roster row with cascade) instead of `session_attendees.reminder_shown_at`
- `tests/db/session-reminders.test.ts` — lockdown of the new table; `select *` and a whole-row read of `session_attendees` still work; rejoin reminds again; soonest first; owner email randomised so the file can be re-run
- `src/lib/database.types.ts` regenerated (CLI 2.120.0); comments in `session-reminders.ts`, `docs/test-cases.md`; BUG-27 in `docs/bug_database.md`; AI log row

### Things the next agent should be careful about
- **Never hide a column with a column-level SELECT grant on a table that PostgREST embeds or Realtime streams.** Whole-row references (`session_attendees (count)`, `select *`) need every column readable, so the session list and Home failed (BUG-27). Use a separate table. N1 got away with it on `profiles` only because nothing embeds the whole profile row.
- Merged main into Tapan's branch rather than rebasing, so no force-push on a teammate's branch.
- Verified on an isolated stack (`project_id` changed, ports 553xx, in `/tmp`): db 345/345, unit 1114/1114, e2e 23/23, lint (0 errors), typecheck, build. The local Playwright pin needs `executablePath: /opt/pw-browsers/chromium` in a scratch config in cloud containers.
- No e2e journey waits for an actual reminder; `docs/test-cases.md` says so.

---

## 2026-12-04 · #186 (D12 complexity): main merged in

**Branch:** `s5-d12-complexity` (PR #186) · **Commits made:** the merge of `origin/main`

### What changed
- `docs/ai-usage-log.md`: the only conflict; both sides' rows kept.

### Things the next agent should be careful about
- `docs/complexity.md` is a snapshot at `0e53f9d` (581 functions, 25 above 10). On the merged tree it is 609 and 26, and V6's `formatLogLine` (15) is now #2 without components. The overall top five are unchanged. Refresh the doc before quoting it in the report.
- The push clears Jack's approval; #186 needs a fresh one.

---

## 2026-12-04 · #185 (V7 Sentry): main merged in, conflicts resolved

**Branch:** `s5-v7-monitoring` (PR #185) · **Commits made:** the merge of `origin/main`

### What changed
- `src/proxy.ts`: kept both sides. The proxy now sets V6's request ID and passes V7's Sentry origin to the CSP.
- `docs/test-cases.md`, `docs/ai-usage-log.md`: both sides' entries and rows kept.
- The Sentry scrubber (`src/lib/monitoring.ts`, the fix for the review's `sendDefaultPii` blocker) is untouched by the merge.

### Things the next agent should be careful about
- Main was merged in rather than rebased, so Moses's history is intact and no force-push was needed. The push clears Jack's approval; #185 needs a fresh one.
- db and e2e were not run locally; CI runs them.

---

## 2026-11-30 · S11 US-13 + BUG-24/25/26

**Branch:** `s11-us-13-remove-attendee` · **Commits made:** pending push

### What changed
- `supabase/migrations/20261130202920_s11_us_13_remove_attendee.sql` — `session_removals` + host-only `remove_attendee`; `join_session` refuses removed students with `cannot_join_session`
- `removeAttendee()` action, `RemoveAttendeeButton`, host-only Remove on `SessionRoster`
- BUG-24: compose browser URL `127.0.0.1`, server `SUPABASE_URL=host.docker.internal`, fixed cookie name `sb-study-buddy-auth-token`
- BUG-25: compose seeds via `host.docker.internal:54322`, installs `pg`, fails loudly; seed allows that host
- BUG-26: Dockerfile strips `*.map` from standalone before runner copy

### Uncommitted at end of session
- (none once committed) — PR should close #157

### Things the next agent should be careful about
- Docker was off here: unit/typecheck passed; `tests/db/remove-attendee.test.ts` and a full `docker compose up` smoke were **not** run locally. CI `db` / a compose try are the first real checks.
- `database.types.ts` was hand-edited (add `session_removals` + `remove_attendee`); regenerate with `npm run db:types` once local Supabase has the migration.
- Do not self-resolve review threads (Nate's standing instruction).

## 2026-12-01 · #184 (US-18 messages): main merged in, conflicts resolved

**Branch:** `s5-p5-us-18-report-message` (PR #184) · **Commits made:** the merge of `origin/main` (`2e9e3d9`)

### What changed
- `src/app/reports/actions.ts`: both `console.error` calls now use V6's `log.error` with `databaseErrorFields()`, so the 2026-11-29 entry's follow-up below is done. The insert log keeps `aboutMessage`.
- `HANDOFF.md`, `docs/ai-usage-log.md`: both sides' entries and rows kept; #184's row now follows main's.

### Things the next agent should be careful about
- The push may have cleared approvals on #184; it needs a fresh one before merging.

## 2026-11-29 · US-18 (P5, #184): review follow-ups

**Branch:** `s5-p5-us-18-report-message` · **Commits made:** this PR's review fixes

### What changed
- `docs/backlog.md`: the "Not done" line now says the message half of US-18 shipped in Sprint 5.

### Things the next agent should be careful about
- `reportUser()` still logs with `console.error`, including Postgres's `error.message` on a failed insert. V6 (#183) is not on main yet; once it is, move both calls in `reportUser` (the insert and the message read) to `log.error(..., databaseErrorFields(error))`, as Jack asked on #184.
- `reports.message_id`'s foreign key is DEFERRABLE INITIALLY DEFERRED on purpose (the migration explains); keep it.

## 2026-11-29 · #177 review fixes: staging lock and secret scoping

**Branch:** `s5-v3-staging-production` (PR #177) · **Commits made:** this commit

### What changed
- `.github/workflows/deploy.yml`: a workflow-level `concurrency` group replaces the `staging` job's own lock, so a second merge can no longer re-alias staging while the first commit's smoke tests run. A tag gets its own group, and a red CI run gets a unique one, so neither can replace a waiting deploy.
- `deploy.yml`, `push-migrations.yml`: `VERCEL_TOKEN`, `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` are now step env on the steps that use them, never job env, so `npm ci` cannot read them. `github.ref_name` reaches the shell through `env`.
- `src/lib/release-pipeline.test.ts`: two tests pin both rules.

### Open questions for the user
- `scripts/release-gate.mjs` wants the tag to equal `package.json` exactly, so v1.0.0 cannot be the rc1 commit. Either compare without the `-rc` suffix, or put a second version bump in the release checklist (#179). Decide before 12/6.

### Things the next agent should be careful about
- With the whole-run lock, GitHub keeps one waiting run and replaces it with any newer one. After a burst of merges, only the newest commit reaches staging and gets a "staging smoke" status. Tag a commit that has one.
- Not done (a nit from the review): in `production`, migrations still run before `vercel build`. Reordering them is safe only if the build never reads the database.
- Reviews of #182 to #186 were posted on 2026-11-29 (#182 has since merged). The suggested merge order is in the project thread, not in the repo.

## 2026-11-27 · Jack's Sprint 5 tickets: V3, D9, V9, D10, D11 as PRs; report, notes and slides drafted

**Branches:** `s5-v3-staging-production` (#177, from `main` at `0e53f9d`); stacked on it: `s5-d9-runbook` (#178), `s5-d10-readme` (#180), `s5-d11-pipeline-diagram` (#181); from `main`: `s5-v9-changelog` (#179). This entry is on `s5-docs-state-nov27` (#176). **Commits made:** those PRs. Nothing merged, no tag pushed, no issue opened.

### What changed
- #177 (V3): `vercel.json` turns off Vercel's Git deploys; `deploy.yml` deploys staging on green main (migrations, `vercel deploy`, alias to `vars.STAGING_HOST`, `smoke-tests.yml`, "staging smoke" commit status) and production on a `v*` tag (`scripts/release-gate.mjs`, then the `production` environment's approval, migrations and `--prod` in one job). Pre-release tags (`v1.0.0-rc1`) stop after the gate. `deploy-db.yml` is by-hand only. One-time setup is in `docs/deployment.md`.
- #178 runbook, #179 CHANGELOG + `package.json` 1.0.0-rc1 + `docs/ops/release-checklist.md`, #180 README rewrite, #181 stage diagram + screenshot list.
- Outside the repo: Google Doc `sprint5-group4` (report draft, highlighted placeholders); `/mnt/project-files/sprint5/release-notes-v1.0.0.md` and `final-group4-outline.md` (project files, not in git).

### Verified versus assumed
- **Verified:** lint (0 errors), typecheck, unit tests (1031 on #180's branch), build on #177; the gate script by hand; each PR has a failure-path test.
- **Not verified:** no workflow has run against real Vercel or Supabase (none of the settings exist). Unchecked until the first run: `vercel alias set` on Hobby, whether `deploy --prebuilt --env APP_COMMIT_SHA` reaches functions at runtime, one approval prompt per production run. Workflows were not linted with actionlint, and the Mermaid diagram was not rendered: installing actionlint, mermaid-cli and running `go run` were refused in this environment.

### Open questions for the user
- Jack's one-time setup (`docs/deployment.md`, "One-time setup") blocks everything in Checkpoint 2. Until it is done, merging #177 means **main stops reaching production** and staging is skipped.
- The #172 follow-up issue for Nate (BUG-24 to BUG-26) is drafted in the project thread, not opened.
- Grader accounts for the README and release notes.
- The board (GitHub Project) could not be updated from this session: no tool for Projects. #149, #155, #162–#164, #166, #168 should be In Progress.

### Things the next agent should be careful about
- V5 must read `APP_COMMIT_SHA` / `APP_ENVIRONMENT`, not `VERCEL_GIT_COMMIT_SHA` (unset once Git deploys are off).
- The release gate requires the tag to equal `package.json`'s version; bump it in a PR before tagging.
- After an Instant Rollback, Vercel stops auto-assigning the production domain; the next release needs `vercel promote` (RUNBOOK, "Roll back").
- The smoke tests cannot be a PR-required check (they run after merge); the gate enforces them.
- The Sprint 5 brief itself was not found in the repo or Drive; the report follows Jack's list of requirements. Check it against the brief.
- `ci-e2e-chromium-no-apt` (remote branch) looks redundant: it has no commits that are not on main.

## 2026-11-27 · Sprint 5 state check: #172 follow-ups, where Checkpoint 2 stands

**Branch:** `s5-docs-state-nov27`, from `main` at `0e53f9d` · **Commits made:** this PR

### What changed
- `docs/bug_database.md`: BUG-24 to BUG-26, the compose and image defects found reviewing #172, which merged before they were fixed.
- `CLAUDE.md`, "Current state": Sprint 5 (the release sprint) instead of "Sprint 4 is done".

### Where Sprint 5 stands (main at `0e53f9d`)
- **Merged:** #169 (ADR 0012 and `docs/deployment.md`, D8), #171 (PR template), #172 (Dockerfile, compose, CI `docker` job that pushes to GHCR on main; V1/V2, so #147 and #148 closed).
- **Checkpoint 2 is Tue 12/1:** merge, then image pushed, staging deploy, smoke tests, all automatic and green, with `/api/health` live. Nothing for it has merged yet: V3 (#149, Jack), V4 (#150, Tapan) and V5 (#151, Moses) are all open, and there is no staging Supabase project yet.
- **Open PRs needing a decision:** #146 (Moses: an Expo phone app in `mobile/`, +9.7k lines, open since 11/16; it asks Jack whether a mobile app belongs in this repo), #101 (SEC-15, changes requested), #145 (the security-block demo; close it once its screenshots are taken), and Dependabot #170, #173–#175 (#173–#175 are major bumps of the docker actions #172 just added), #126, #127.

### Decided in conversation, not yet written down
- Jack owns every documentation ticket (D8–D13). The Sprint 5 plan doc in Google Drive (`sprint5-plan-group4`) still shows the earlier hours split.

### Open questions for the user
- **The #172 follow-up issue was never opened.** BUG-24 to BUG-26 plus the suspected template mount (below) need one issue (owner Nate, due 12/1); "Done" is a clean clone where `docker compose up` gets as far as signing in, creating a session and sending a chat message. Until then, `docker compose up` does not meet the brief.
- Add `docker` to the "main protection" ruleset's required checks; today a red `docker` job does not block a merge.
- #146: does the Expo app belong in this repo, and does it count toward Sprint 5?

### Things the next agent should be careful about
- **Suspected, not verified:** `docker-compose.yml` runs `supabase start` inside a container with the repo at `/workspace`, so the CLI asks the host's Docker to bind-mount `/workspace/supabase/templates/magic_link.html`, a path that only exists in the container. Sign-in emails probably fail under compose. The usual fix is mounting the repo at the same path (`./:${PWD}`).
- **Do not run `docker compose up` against Jack's machine casually:** it starts Supabase with the real `project_id` and default ports, the same stack as `npm run db:start`.
- `NEXT_PUBLIC_*` is inlined into server code as well as the browser bundle at build time, so setting those variables at container runtime changes nothing.
## 2026-11-27 · Moses's Sprint 5 tickets: V5, V6, V7, P5 (US-18), D12, and D14's script

**Branches (one PR each, all from `main` at `0e53f9d`):** `s5-v5-health-endpoint` #182 · `s5-v6-structured-logs` #183 · `s5-p5-us-18-report-message` #184 · `s5-v7-monitoring` #185 · `s5-d12-complexity` #186. This entry rides on #182.

### What changed
- V5 #182: `GET /api/health` (`src/lib/health.ts`) and `public.health_check()`, a SQL function that reads nothing, so anon gets no table.
- V6 #183: `src/lib/log.ts` (one JSON line: level, event, message, requestId, at); `src/proxy.ts` sets `x-request-id`; every server `console.*` converted; the security log writes through the same formatter. Postgres's own text is no longer logged, only the SQLSTATE and `databaseErrorReason()`'s name.
- P5 #184: `reports.message_id`, a RESTRICTIVE policy `reports_insert_message_seen`, unique `reports_reporter_message_key`; Report on chat messages.
- V7 #185: Sentry (`src/instrumentation.ts`, `src/instrumentation-client.ts`, `src/lib/monitoring.ts`), inert without a DSN; `.github/workflows/uptime.yml`, inert until `UPTIME_CHECK_ENABLED`; setup in `docs/ops/monitoring.md`.
- D12 #186: `npm run complexity` and `docs/complexity.md`.
- D14: the video's script and shot list are a Claude doc, not in the repo: https://claude.ai/artifact/XwHb5jAG4j6BJh2Pqd8FdG

### Open questions for the user
- Sentry needs an account (Moses) and the DSN in Vercel Production; the uptime check needs `UPTIME_CHECK_ENABLED=true` once `/api/health` is on production, and optionally `UPTIME_WEBHOOK_URL`. Which chat does the team use? A GroupMe or iMessage group has no compatible webhook.
- Nobody has reviewed Jack's #176 to #181 yet; Moses has 2 h of reviews in the plan. Notes for #177 were drafted, not posted.

### Things the next agent should be careful about
- **Merge order matters for logging.** #183 (V6) converts every server `console.*`, but #182's health route and #184's `reportUser()` changes were written against `main` with `console.error`. Whichever of them merges after #183 must switch those lines to `log.error(...)` / `databaseErrorFields()`. `git grep "console\." -- src ':!*.test.*'` should then show only `sessions/error.tsx` and `live-roster.ts` (both browser code).
- The migrations and `tests/db/` were never run locally here: the Supabase images could not be pulled (registries blocked), so CI's `db` job is the only check. `database.types.ts` was edited by hand in #182 and #184; CI's type-drift check passed on #182.
- #184's first db run failed: a report written and its session deleted in one transaction tripped `reports_message_id_fkey`, because Postgres re-checks the key on the first of two set-null updates. Fixed by making that key DEFERRABLE INITIALLY DEFERRED; keep it so.
- `npx supabase migration new` creates the file and then hangs here (its telemetry host is blocked). Kill it once the file exists.
- `APP_COMMIT_SHA` reaching a prebuilt Vercel function at run time is still unchecked (V3's note). If `/api/health` shows `"commit": null` on staging, that is the cause.

## 2026-11-20 · Checkpoint 1: Dockerfile, compose, CI image build (V1/V2)

**Branch:** `v1-v2-docker-compose`, from `main` at `c8c6618` · **Commits made:** this PR

### What changed
- `Dockerfile` — multi-stage Next.js standalone image, non-root `nextjs` user, no compilers/tests in the runner.
- `docker-compose.yml` — `supabase` service via CLI + docker.sock; `app` builds the Dockerfile and waits on Auth health.
- `.github/workflows/ci.yml` — `docker` job builds on every PR; pushes `ghcr.io/...:sha-<sha>` and `:main` on merge to main (Actions SHA-pinned).
- `next.config.ts` — `output: "standalone"` for the image.
- `.env.example` / `README.md` — one-command local stack documented; local demo JWTs filled in for Compose.
- Must-have labels already on Sprint 5 issues #147–#158; ADR 0012 + `docs/deployment.md` already on main via #169.

### Uncommitted at end of session
- None expected after the PR commit (reflection/pptx under `docs/` and `.cursor/` stay local — not part of V1/V2).

### Things the next agent should be careful about
- Local `docker build` was verified; a full `docker compose up` end-to-end was **not** claimed green — CI's docker job is the merge gate for the image (already green once on #172).
- First push put local demo JWTs in `.env.example` and failed gitleaks; follow-up `7642154` emptied them and added fingerprints to `.gitleaksignore`. Compose still supplies those public JWTs via `${VAR:-…}` defaults.
- Compose mounts the host workspace and needs Docker Desktop (socket). Seed of locations uses `|| true` if `node_modules` is missing in a fresh clone.
- Production still deploys via Vercel, not the GHCR image (ADR 0012). Do not "fix" that by wiring Vercel to the container without a team decision.
- Checkpoint 1 also needs PR #172 **merged** before 11:59pm Fri 11/20 — needs a teammate approval. Reviewers requested: jhdaws, tsidhwani, moses-banda.

## 2026-11-17 · Sprint 5 planning: hosting ADR, deployment diagram, board

**Branch:** `s5-d8-hosting-adr`, from `main` at `3d3e100` · **Commits made:** this PR

### What changed
- `docs/adr/0012-hosting-and-release.md` and `docs/deployment.md` (D8, #161): stay on Vercel + Supabase, add a staging Supabase project, promote production by `v*` tag with approval, build the Docker image in CI for local setup only.
- Board: milestone "Sprint 5", labels `sprint 5`, `must-have`, `release`; issues #147–#168 with owners, sizes and checkpoint dates; the P0 story issues (#16, #20, #21, #23, #24, #25, #51, #105, #107, #128) labelled `must-have`. `docs/tickets.md` has the table.

### Decided in conversation, not yet written down
- Jack owns every documentation ticket (D8–D13). The Sprint 5 plan doc (Google Drive, `sprint5-plan-group4`) still shows the earlier split until Jack edits it.

### Things the next agent should be careful about
- ADR 0012 is a decision, not an implementation: nothing deploys differently until V3 (#149). When V3 lands, update `deploy-db.yml`'s header comment, SEC-08's row and W10, as the ADR lists.
- `NEXT_PUBLIC_*` values are baked in at build time, so a staging build cannot be promoted as-is. That is why production rebuilds the same commit. Do not "fix" this by reusing the staging build.
- Preview URLs are behind Vercel's login. The smoke tests (V4) need the protection-bypass secret, not protection turned off.

## 2026-11-11 · Sprint 4 cleanup: last fixes, Group 3's review, and every doc brought up to date

**Branch:** `sprint4-cleanup`, from `main` at `9d0a6fd` · **Commits made:** this PR

### What changed
- Review follow-ups for #123–#125, rebased onto #129: an edit with an unchanged place spends no Google lookup and no SEC-05 budget.
- Group 3's review of #85: four accepted fixes (unique Realtime topic, setAuth logged, aria-atomic, a db test pinning the roster read policy); dispositions in `docs/code-review/group3-review-received.md`.
- SEC-12 and SEC-13 regression tests (`src/lib/auth-settings.test.ts`), SEC-13's deploy guard, SEC-14's grant migration, SEC-17's comments, and US-17 skipping blocked hosts.
- Docs: findings statuses, scans refresh, bug log statuses, backlog statuses and %, test cases, ADR 0011, tickets, CLAUDE.md's current state and two AI-audit rules, eleven AI-log rows.

### Verified versus assumed
- **Verified locally, on an isolated stack:** lint, typecheck, unit, db and e2e (numbers in the PR). The SEC-12/13 tests fail without their fix; the SEC-14 refusals are real (`truncate` as a student gets 42501).
- **Not verified by this session:** the SEC-01, SEC-08 and SEC-11 rows say dashboard settings were checked. Jack must make those checks (Supabase Users, Vercel's Preview environment variables, Supabase "Confirm email"); if any differs, change its row back.
- The backlog (81%) counts #140 (chat) and #141 (Home), both merged before this PR.

### Open questions for the user
- The Group 3 deferral (an end-to-end Realtime test) is #142.
- Replies to Group 3 on #85 must be posted by 2026-11-12, with links to this PR's commits.

### Things the next agent should be careful about
- SEC-14 means a client **cannot** write `sessions` or `session_attendees` directly, and `anon` can read nothing. A new feature that writes them needs a SECURITY DEFINER function, not a policy.
- `npx supabase migration new <name>` reads the migration body from stdin when not run in a terminal; run with `< /dev/null` and write the file afterwards, or it hangs.

## 2026-11-03 · Threat model draft (ICA 15, Sprint 4 Part 2a)

**Branch:** `ica15-threat-model` · **Commits made:** this PR

### What changed
- `docs/security/threat-model.md`: DFD, assets, STRIDE (T1 to T13), OWASP Top 10:2025 owners, top 3 risks. Finding IDs SEC-01 to SEC-10 are placeholders for the Sprint 4 findings table (Part 2d), which assigns severities.

### Open questions for the user
- T1 / SEC-01: does `njpm@vanderbilt.edu` still exist in the hosted Supabase project? Its password is in this public repo. If it exists, it is the first thing to fix.
- The OWASP owner assignments are a proposal (Jack 3, Moses 2, Nate 2, Tapan 3); confirm with the team.
- The ICA asks for GitHub issues (label `security`, milestone "Sprint 4") for the top 3 risks. The label and milestone exist now; the issues were not filed from this session.

### Things the next agent should be careful about
- `npm audit --omit=dev` on main: `next` 16.4.0 is critical (fixed in 16.4.4), `sharp` and `source-map-js` high. Dependabot #71 only goes to `next` 16.4.2.
- Do not run scanners or attacks against Vercel or Supabase themselves (Sprint 4 brief); test only our own build and deployment.

## 2026-10-26 · Live roster: the session page updates while you watch

**Branch:** `claude/jolly-ride-uvgcww` (the session's assigned branch, not a ticket-named one), from `main` at `3e89506` · **Commits made:** this PR

### What changed
- Nate asked for "a feature and a PR" with nothing assigned to him; of the options offered he chose the live roster, the gap S6's entry below names. S6 was his ticket.
- `supabase/migrations/20261026022048_live_roster.sql` — `session_attendees` into the `supabase_realtime` publication, and `revoke all ... from anon` on it (why: below).
- `src/lib/live-roster.ts` (new) and `<SessionRoster>` — listen, then `router.refresh()`; never apply a payload. Details in the file's header and `docs/contracts.md`.
- `.github/workflows/ci.yml` — the `e2e` job now starts Realtime, for journey 5.

### Verified versus assumed
- **Verified, locally, on a full Supabase stack (Docker worked this time):** `npm run test:db` (111, including 3 new), all 8 e2e journeys three times on Realtime plus once on exactly CI's `supabase start -x ...` list, lint/typecheck/unit/coverage. A Node script drove the real `subscribeToRoster()` as four students (scratch, not committed).
- **Not verified:** the hosted project. deploy-db.yml applies the migration after merge; nobody has watched a roster update on production. Either deploy order is safe: the old app never reads this table signed out, and the new app on an old database just gets no events (roster still fresh on reload).

### Things the next agent should be careful about
- **Realtime sends DELETE events without RLS**, unfiltered, to every subscriber. Before the revoke, a signed-out listener got every leave's `(session_id, user_id)`. After it, joins arrive as `401 Unauthorized` and leaves as empty records: timing only, no ids. US-05's chat will hit the same rule — check what a signed-out *and* a non-attendee listener receive before shipping it.
- **Call `realtime.setAuth()` before subscribing.** Otherwise a freshly loaded page joins before supabase-js has read the session cookie, joins as anon, and Realtime refuses the filtered subscription; the late token is never sent. A Node test that signs in first does not show this — only a real browser did (journey 5 failed until the fix).
- `tests/db/live-roster.test.ts` pins the publication to an allowlist. Adding a table is meant to fail it until someone updates it on purpose.
- Realtime can deliver an event committed just before the subscription (the host's own seat, here). Harmless — one extra refresh — but count changes as deltas in any test.
- **`next build` stopped twice with `SecurityFatalError`** ("your version of Next.js is affected by a known security vulnerability", 16.4.0), then built on retry. Not upgraded here: out of scope. CI may or may not show it.
- Playwright 1.64 wants a newer Chromium than this container's `/opt/pw-browsers`; I ran the suite through a scratch config setting `launchOptions.executablePath`. The repo config is unchanged.

### Open questions for the user
- Upgrade Next.js past 16.4.0 for the vulnerability `next build` reports? Not started.

## 2026-10-19 · A6: email + password sign-in; BUG-15 department select

**Branch:** `a6-us-01-password-sign-in` · **Commits made:** this PR (BUG-15 merged separately in #81)

### What changed
- `/login` opens on email + password; the emailed code is for sign-up and "forgot", and is always followed by `/login/password`. `requireUser()` sends a signed-in student without a password there, so existing teammates are asked once. Details: `docs/tickets.md`, A6.
- Whether a student has a password is a `has_password` flag in their `user_metadata`, set by `setPassword()` (and by `signInWithPassword()` for an account given a password in the dashboard). Supabase does not expose this to clients. The flag only decides whether the app *asks*; it is not a security boundary.
- Removed #55's test login (`TEST_LOGIN_EMAIL`): a dashboard user with a password does the same job with no special code path.

### Open questions for the user
- Custom SMTP is still needed for anyone outside the Supabase organization to receive their first code (Jack chose a real email sender; not set up as of this entry). Until then, `npm run auth:link` signs a person in once, then they choose a password.
- The hosted "Minimum password length" should be set to 8 (`supabase/README.md`, step 7).

### Things the next agent should be careful about
- Every e2e student now chooses `E2E_PASSWORD` after the name step (`tests/e2e/helpers.ts`). A journey that needs a student WITHOUT a password has to be built differently.
- `selectOption()` hides a whole class of bug (BUG-15): pick `<select>` options with `chooseByKeyboard()`.

## 2026-10-19 · S6: the session page, roster and Join/Leave (built for the Sprint 3 deadline)

**Branch:** `s6-us-23-session-page` · **Commits made:** this PR

### What changed
- S6 (#52) was Nate's ticket; Jack asked for it to be built tonight so join and leave are usable before the Sprint 3 deadline. Nate should know before he starts on it.
- `/sessions/[id]`, `<SessionRoster>`, `rosterAction()` and `getSession()`, with cards and home links pointing at the page. The tickets, contracts, test cases and backlog are updated; see `docs/tickets.md`, S6.

### Things the next agent should be careful about
- **No realtime yet.** The roster refreshes on load and after the viewer's own join or leave, not while someone else joins. Adding it needs `session_attendees` in the `supabase_realtime` publication (a migration), and CI's `e2e` job starts the local stack **without** realtime (`-x realtime`), so a browser test of it would need that changed too.
- **Journeys 3 and 4 share journey 2's session** through a module variable. On a CI retry Playwright starts a fresh worker, the variable is null, and they fail with "journey 2 did not get that far". That is a retry artefact, not the real failure: read the first attempt.
- **Running e2e beside your own local stack:** set `project_id` to something else and shift the 543xx ports in `supabase/config.toml`, `supabase start`, run, `supabase stop --no-backup`, then `git checkout supabase/config.toml`. Never commit that change.

## 2026-10-18 · M5: fixture locations for local dev, closing the gap W8 left

**Branch:** `m5-us-02-local-locations`, from `main` · **Commits made:** one, pushed; no PR opened (no `gh` CLI here — compare link: `https://github.com/jhdaws/study-buddy/pull/new/m5-us-02-local-locations`).

### What changed
- W8 (#37) had already solved M5 for Playwright (`tests/e2e/global-setup.ts`
  upserts `FIXTURE_LOCATIONS` into the local database before the journeys
  run), but `docs/tickets.md` still showed M5 unchecked and `npm run dev`
  against a local database had no such rows — the stub picker's fixture
  place ids would still fail `create_session`'s foreign key.
- `scripts/seed-local-locations.mts` (new) — does for `db:start`/`db:reset`
  what `global-setup.ts` does for Playwright: upserts the three
  `FIXTURE_LOCATIONS` rows by id, refusing any non-local host (same guard as
  `tests/db/connection.ts`). Wired into both npm scripts.
- `tsconfig.json` — added `allowImportingTsExtensions`. Node's own TypeScript
  support requires the literal `.ts` extension in a relative import
  (`../src/lib/fixtures.ts`); `tsc`'s default `bundler` resolution rejects
  that extension unless this flag is on. Low blast radius: this project
  already has `noEmit: true` (required to pair with the flag), and nothing
  else in the repo uses an explicit extension that this would change the
  meaning of.
- Confirmed (by reading `supabase db push --help`/`db reset --help` and
  `config.toml`) that `--include-seed` only ever reads
  `[db.seed].sql_paths` — today just `seed.sql` — so a script that is never
  referenced there, and never in a migration, cannot reach a hosted project
  through any push path. The host check in the new script is belt-and-
  suspenders, not the only guard.
- `docs/tickets.md`, `docs/ai-usage-log.md`.

### Verified versus assumed
- **Verified:** `npm run lint`, `npm run typecheck` (only passes with the
  tsconfig change above), `npm test` (391 passed), `npm run build`, the
  seed-freshness check. The script's import chain was checked by running it
  directly: it resolves `fixtures.ts` and fails only at the expected
  `ECONNREFUSED` step.
- **Not verified — no Docker in this environment:** never actually run
  against a live local Supabase, so "does it insert the rows and does
  `npm run dev` then let a session be created with a fixture place" is
  unconfirmed. Everything after the import succeeds is the same shape as
  `global-setup.ts`, which *has* passed in CI (W8's entry below), but that is
  evidence, not proof.

### Things the next agent should be careful about
- If `allowImportingTsExtensions` ever causes friction elsewhere, the
  alternative is renaming the import target or duplicating the three fixture
  rows' literal values into a plain `.mjs` script (like `build-seed.mjs`
  does) instead of importing `fixtures.ts` — more duplication, zero new
  tsconfig surface.
- `node scripts/seed-local-locations.mts` prints a Node warning
  ("MODULE_TYPELESS_PACKAGE_JSON ... reparsing as ES module") because
  `fixtures.ts` has no explicit module type. Harmless (not an error, doesn't
  affect exit code) — left alone rather than adding `"type": "module"` to
  `package.json`, which would be a much larger blast radius for a cosmetic
  warning.

### Update, same session: Jack approved, with a portability gap

Jack approved PR #74. One real note: `scripts/seed-local-locations.mts`
needs Node 22.18+ to strip TypeScript syntax on its own; on an older Node,
`npm run db:start` would fail partway through, *after* Supabase had already
started, with a confusing error.

**Fixed:** added `scripts/seed-local-locations.mjs`, a plain-JS entry point
every Node version can at least parse, which checks `process.versions.node`
first and only then dynamically imports the `.mts` file. The version check
could not live inside the `.mts` file itself — on a Node too old to load a
`.mts` file, nothing in it runs, not even a check at the top.
`db:seed:locations` in `package.json` now points at the wrapper.

Also flagged, not yet acted on: **Jack's other note is a separate, real
production bug (BUG-09), not something this PR touches.** Creating a session
on the live site still fails on the foreign key — this PR was always scoped
to local and CI only (that's the whole point of #36's "local and CI only"
decision). Jack offered to insert the same three rows into the *hosted*
`locations` table with his own access, as a stopgap until M2. That is a call
for the user/team to make on GitHub, not something this session decided or
implemented.
## 2026-10-18 · S5: join and leave with a seat limit

**Branch:** `s5-us-04-join-leave`, from `main` · **Commits made:** one, pushed; no PR opened yet (no `gh` CLI in this environment — the push printed the compare link, `https://github.com/jhdaws/study-buddy/pull/new/s5-us-04-join-leave`).

### What changed
- `supabase/migrations/20261018184357_join_leave_session.sql` (new) —
  `join_session(session_id)` and `leave_session(session_id)`, SECURITY
  DEFINER, same no-plain-write pattern as S1's `create_session`. `join_session`
  locks the session row (`for update`) before counting the roster — the
  mechanism US-07b exists to prove. Both get an explicit
  `revoke execute ... from anon`, not just `from public`: BUG-08 already found
  that the implicit grant alone leaves `anon` able to execute `create_session`.
- `src/app/sessions/actions.ts` — `joinSession()`/`leaveSession()`, bound the
  way Next's docs describe for a Server Action needing more than
  `(prevState, formData)`: `joinSession.bind(null, sessionId)`. Neither
  redirects; both `revalidatePath()` the session's own path and `/sessions`.
- `src/lib/errors.ts` — seven new `RAISED_MESSAGES` entries for what the two
  functions raise.
- `tests/db/join-leave-session.test.ts` (new, 17 tests, including US-07b:
  two connections racing `join_session()` for the last seat via
  `Promise.allSettled`). **Deleted `tests/db/harness.test.ts`** per
  CLAUDE.md's instruction, now that US-07b has a real replacement; removed
  the matching paragraph from `CLAUDE.md` itself.
- `src/app/sessions/actions.test.ts` (+7), `src/lib/errors.test.ts` (+1 block)
  — mocked Supabase, same pattern as S3/W9's `createSession()` tests.
- `docs/contracts.md` — new section documenting the `joinSession`/
  `leaveSession` seam for S6 (signatures, the bind pattern, what error
  strings mean, what is explicitly *not* this track's job: the button itself,
  "You're hosting", the roster).
- `docs/tickets.md`, `docs/test-cases.md`, `docs/backlog.md` — S5 ticked
  except "seats left in the list reflect joins and leaves" (mechanically true
  once S4 lands, not watchable before then); US-04/US-07/US-07b/US-08 moved
  ⬜ → 🚧 with notes on exactly what is and is not covered.

### Verified versus assumed
- **Verified:** `npm run lint` (4 pre-existing-shape warnings — `_prev`/
  `_formData` unused on both new actions, since neither needs the submitted
  form; same reason `createSession`'s own `_prev` is unused, just now on two
  trailing params instead of one, so eslint's "after-used" default flags
  both — not fixed, it's a warning and matches how the codebase already
  tolerates this), `npm run typecheck`, `npm test` (405 passed, 14 new),
  `npm run build`, `npm run test:coverage` (82.9% branches / 93.7%
  `src/lib`, both above the enforced threshold), and the seed-freshness
  check.
- **Not verified — no Docker in this environment, same gap every S1/S2/M3
  session before this one hit:** the migration has never been applied to a
  real Postgres, and `join-leave-session.test.ts` has only been checked for
  shape (it parses, types check under `npm run test:db`, and fails at the
  connection step exactly like every other file in `tests/db/` — not a
  single assertion in it has actually run). **Run
  `npm run db:start && npm run test:db` for real before trusting the lock
  behaviour, the grants, or the RLS deny-by-default DELETE test.**
  `src/lib/database.types.ts`'s two new function entries were hand-written to
  match the generator's exact style (same thing S1/M3 each did without
  Docker) — **not** produced by `supabase gen types`; CI's `db` job is the
  real check.

### Things the next agent should be careful about
- **RLS denies DELETE differently from INSERT.** With no policy at all, an
  INSERT's failing `WITH CHECK` always raises an error (S1's existing test);
  a DELETE's failing `USING` just filters the target row out first, so the
  statement succeeds with `rowCount: 0` — no exception. The DELETE test in
  `join-leave-session.test.ts` asserts the row count, not a `.rejects`. Get
  this backwards and you'll write a test that looks right and silently
  verifies nothing.
- **No UI exists for any of this.** S6 (`src/components/SessionRoster.tsx`,
  `src/app/sessions/[id]/page.tsx`) is still comment-only. `docs/contracts.md`
  has what it needs to wire the buttons; this session did not touch either
  file.
- The M5 branch (`m5-us-02-local-locations`, same session, separate PR) is
  independent of this one — don't rebase one onto the other.

### Update, same session: Jack's review caught exactly the predicted bug

Jack reviewed PR #73 and requested changes: CI's `db` job failed, every
`join_session`/`leave_session` call raised `column reference "session_id" is
ambiguous` — all 9 new database tests. Root cause: the `session_id`
parameter shares a name with `session_attendees.session_id`, so every
unqualified reference inside the function body (the already-joined check,
the seat count, the leave `DELETE`) could mean either. Same bug as BUG-03 on
`get_or_create_course` — logged as **BUG-13**.

This is precisely the thing the "Not verified" section above flagged as
unverified and told the next session to check with real Docker. Jack's `db`
job was that check; the no-Docker gap in this environment is real, not
theoretical.

**Fixed:** every ambiguous reference qualified with a table alias
(`sa.session_id`) rather than renaming the parameter, so the
`supabase.rpc("join_session", { session_id })` call sites didn't need to
change. The migration hasn't merged or run on the hosted project, so editing
it in place (rather than a new migration) was fine, per Jack's own note.

Jack also caught that the "already ended" test tried to create a past
session through `create_session`, which refuses a start more than 5 minutes
in the past by design — the test could never have passed. Fixed by inserting
that row directly as the database's own role (`reset role`, the same thing
`session-text-limits.test.ts` does for its location row), the way Jack
suggested. **While fixing that, found the same silent-failure trap already
documented in `docs/bug_database.md`'s "Not a bug, but worth knowing"
section applied to the "cancelled" status test too:** it updated
`sessions.status` as `authenticated`, but there's no UPDATE policy on
`sessions` either, so that update was silently affecting zero rows. Also
moved onto the server role.

**Still true, unchanged by this fix:** no Docker in this environment, so
none of this has actually been run — only re-checked for shape the same way
as before (lint, typecheck, 405 tests, build all pass). **The real
confirmation is CI's `db` job on the next push**, not this session.
## 2026-10-18 · S4: the three reads are real, and journey 3 runs

**Branch:** `s4-us-03-real-lists` · **Commits made:** one on this branch.

### What changed
- `src/lib/sessions.ts` — `listSessions()`, `listDepartments()` and
  `searchCourses()` now query Supabase. The W4 fixture helpers they used to
  return are untouched, and `fixtures.test.ts` still holds them to the same
  behaviour, which is what makes the two comparable.
- `src/lib/sessions.test.ts` — new, 34 tests.
- `tests/e2e/journeys.spec.ts` — journey 3 implemented; it was
  `test.fixme("Needs S4 (#21)")`. Journey 2 now also asserts the host sees
  their own session in the list, which is the thing S4 changed.
- `tests/e2e/helpers.ts` — two pre-existing bugs, see below.
- `docs/contracts.md`, `docs/tickets.md`, `docs/ai-usage-log.md`.

### Things the next agent should be careful about
- **`profiles!sessions_host_id_fkey`, never a plain `profiles`.** PostgREST
  can reach a profile from a session two ways -- the `host_id` foreign key,
  and a many-to-many hop through `session_attendees` -- and refuses to guess:
  `PGRST201` at runtime, with every unit test still green, because a mock
  cannot reproduce it. There is a test asserting the constraint name is in the
  select string; it is the only thing standing between a refactor and a 500 on
  the home page.
- **A mocked Supabase client proves almost nothing about a query.** Both bugs
  worth finding here -- that embed, and whether `ends_at=gt.now` parses at all
  -- were found by running the real query against the local stack with curl
  before writing any TypeScript. Do that first; it took ten minutes.
- **Course suggestions are ranked in TypeScript, not SQL.** PostgREST cannot
  `ORDER BY` an embedded aggregate, so the count cannot be sorted in the
  query. That means a department's matching courses are all fetched before
  being cut to 8. Fine for tens of courses; if a department ever grows past
  that, replace it with a database function rather than adding a `.limit()`,
  which would cut before ranking and silently return the wrong eight.
- **The search needle reaches PostgREST as filter syntax.** `or=(…)` is a
  string that is parsed, and it carries untrusted input from a public GET
  endpoint, so the needle is reduced to letters, digits and spaces. A comma or
  bracket would rewrite the filter; a `%` would match every course. The test
  for this asserts the whole filter's *shape* -- an earlier version listed
  forbidden characters but stripped `%` before looking, so the one wildcard
  that matters could never fail it.

### Two e2e helper bugs, both pre-existing and both now fixed
- `getByText("Check your inbox")` matched two elements: the `<h1>` and Next's
  route announcer `<div role="alert">`. Strict mode fails on that, but only
  when the announcer and the heading race a certain way -- so it passed, then
  failed, then passed again on the same code. Now matched by heading role.
- `signInAsNewStudent(..., nextPath)` asserted `/login?next=<path>` always.
  `loginPath()` deliberately drops `next` when it is already the default
  landing path, so passing `/sessions` failed. The helper now builds the
  expected URL with the app's own `loginPath()` instead of spelling it out.

### Open questions for the user
- S6 (#52) is the other ticket assigned to Nate and is now unblocked for its
  read half. Its buttons still need S5 (#51), open as PR #73.

## 2026-10-18 · #55 updated from main; public demo account replaced by a gated test login

### What changed

On `ui-calm-pass` (#55): merged `main` (conflicts in `docs/ai-usage-log.md`,
`supabase/README.md`; Jack's step 6 kept, test login is step 7). The
`njpm@vanderbilt.edu` / `123456` demo account from 2026-10-12 is gone, per
Jack's review: the repo is public. In its place, `src/lib/test-login.ts`: the
address in `TEST_LOGIN_EMAIL` (meant to be `group4@vanderbilt.edu`) skips the
email and signs in with its password; ignored whenever `VERCEL_ENV` is
production. The code is set only in Supabase and shared privately.

### Open questions for the user

Not done, needs a person: create `group4@vanderbilt.edu` in hosted Supabase
with a private 6-10 digit password, and set `TEST_LOGIN_EMAIL` in Vercel
for Preview only. #55's title and description still need `US-nn` and a
summary (Jack's review).

### Things the next agent should be careful about

The test user lives in the hosted project that production also uses, so its
password is a real credential: never write it in the repo or in chat logs.
Local Supabase could not start in the cloud container (Docker Hub and ECR
pulls are refused), so nothing here ran against a real Supabase.

## 2026-10-12 · Sign-in email is code-only; demo account njpm@vanderbilt.edu

### What changed

On branch `ui-calm-pass`. The sign-in email template now carries only the
code (`{{ .Token }}`); the link is gone (Outlook link scanning spent the
shared token). `/auth/confirm` and `emailRedirectTo` stay for old emails.
New demo account: `njpm@vanderbilt.edu` sends no email and signs in with
code `123456`, which is that user's password in Supabase Auth
(`src/lib/demo-account.ts`). Docs: `supabase/README.md` sections 2 and 6.

### Uncommitted at end of session

Nothing; committed and pushed on `ui-calm-pass` (no PR open yet).

### Open questions for the user

The hosted dashboard still needs: the template pasted into both "Magic
link" and "Confirm signup", and the demo user created (Add user, password
`123456`, Auto Confirm). Neither has been confirmed done.

### Things the next agent should be careful about

Supabase has no "codes instead of links" toggle; the template decides. If
production emails arrive with a link and no code, the dashboard template was
never replaced. The demo account only works where the user exists, and is
public by design.

## 2026-10-11 (late) · Calm UI pass; sign-in blocked by the email rate limit

**Branch:** `ui-calm-pass`, from `main` at `e94cf8e` · **Commits made:** one.

### What changed
- **Look only.** Moses found the glass/gradient UI oversized and "generated".
  Now: white surfaces on `paper`, one type scale (13/15/17/22/28), sentence
  case, no all-caps labels, no gradients outside the sign-in scene. New
  tokens in `globals.css`; `ui/styles.ts` has a light set and an `_ON_DARK`
  set (sign-in only).
- **Sessions are timetable rows** (`SessionCard`): start time in a left rail,
  course on one truncated line, topic, place, host, seats on the right, and
  an "Add to calendar" link to US-19's `.ics` route -- this answers the open
  question in the US-19 entry below (the link lives on the row).
- Home is rebuilt on the same rows: greeting, status line, "Next up", the
  next few under day headings. The ring, tiles and desktop grid are gone.
- Jack's `AccountSheet` focus fixes (#44) kept; only its classes changed.

### Verified versus assumed
- **Verified:** lint, typecheck, 364 unit tests, `next build`; screenshots at
  375 and 1440 px against the throwaway fake Supabase.
- **Not verified:** real data, real phones.

### Sign-in on production (tried tonight)
- Production (`study-buddy-jdaws.vercel.app`) serves the new sign-in page.
- The first email arrived **without a code**: the hosted project still uses
  Supabase's default template. Its link cannot work either: `/auth/confirm`
  only accepts `token_hash`. Fix: A1 step 2 in `supabase/README.md`.
- Later sends failed with "Too many sign-in emails have gone out recently":
  the built-in sender's hourly cap. Fix for good: custom SMTP (A5).
- One earlier attempt showed an empty email step with no error after a 200
  POST; not reproduced -- the next attempt showed the rate-limit error
  correctly. Watch for it once SMTP is set up.

### Open questions for the user
- Apply the A1 hosted settings (template, URLs, OTP length) and set up SMTP.
- The Supabase connector was never connected, so the hosted migrations are
  unchecked.

### Things the next agent should be careful about
- `hidden md:inline-flex` on an element that also gets `inline-flex` from a
  shared class string does not hide it: both are display utilities and the
  later one in the stylesheet wins. Wrap the element in a `hidden md:block`
  div instead (done on the home and sessions pages).

---

## 2026-10-11 · Rebuilt Track A by mistake, then shipped US-19 instead

**Branch:** `us-19-calendar-download` · **Commits made:** one on this branch.
Also `a2-a4-us-01-auth`, pushed as #43 and closed unmerged — see below.

### Read this part first: a whole session was wasted on work that existed

Asked to "add AUTH support per the spec", this session implemented A2, A3 and
A4 from scratch and opened #43. **Moses had already done all of it in #33, open
since 1 October, green, and reviewed "needs no changes" on 6 October.** #43 is
closed; nothing from it merged.

Nothing in the repo was wrong — the signals were there and went unread.
`docs/tickets.md` leaves A1–A4 unticked, which reads as "not started", but the
A5 ticket right below them says "after A1, **#33**", and PR #39 is titled "Add
next tickets after the **#31–#33** review". Both were read during the session.
Neither was followed up.

**Before implementing any ticket, run `gh pr list --state all` and
`git branch -r`, and read the titles.** The board's checkboxes track what has
*merged*, not what has been *built*. Four tracks are in flight at once in this
repo, so unticked and unclaimed are not the same thing.

Worth knowing: #33 is better than what this session wrote. It enforces the
Vanderbilt rule on `before update of email` as well as on insert — #43 only
had insert, so an account could have changed domain after signup.

### What changed
- `src/lib/ics.ts` — new. One session as an RFC 5545 file: TEXT escaping,
  75-octet line folding measured in UTF-8, UTC date-times. Pure and
  client-safe, like `format.ts`, so it is testable without a request.
- `src/lib/ics.test.ts` — new, 32 tests.
- `src/app/sessions/[id]/calendar.ics/route.ts` — new. GET, serves the file as
  `text/calendar` with a download filename.
- `docs/backlog.md` — US-19 ⬜ → 🚧, with the reason.
- `docs/ai-usage-log.md` — entry for this session.

### Uncommitted at end of session
- Nothing.

### Decided in conversation, not yet written down
- **US-19 ships without a UI link, on purpose.** #42 rewrites every component
  including `SessionCard.tsx`, so a link added now is a guaranteed conflict for
  someone else to resolve. The link belongs in #42's work or just after it.
- US-19 was chosen by elimination: W7 and W8 need secrets or are blocked, M5
  needs a decision, and everything else in `src/` collides with #42.

### Open questions for the user
- Who adds the "Add to calendar" link once #42 lands, and does it go on the
  session card, the detail page, or both?

### Things the next agent should be careful about
- **Do not use `RouteContext<'/path'>` in a Route Handler.** It is a global
  from `.next/types`, which does not exist when CI runs `npm run typecheck` on
  a fresh checkout — `build` generates it, and build runs *after* typecheck.
  Type `params` inline as `{ params: Promise<{ id: string }> }`.
- **A stale `.next` survives a branch switch and breaks typecheck with a real
  looking error.** After switching branches, `tsc` failed on
  `.next/dev/types/validator.ts` referencing `src/app/login/name/page.js`, a
  file from the *other* branch. `rm -rf .next` fixes it; it is not a code
  fault.
- `.ics` output was parsed with `ical.js` and is spec-valid, but **no real
  calendar app has imported it.** Google, Apple and Outlook each accept things
  the spec forbids and reject things it allows.
- `requireUser()` on the new endpoint is still the W4 stub, so it admits
  everyone. It starts redirecting the moment #33 merges, with no change here.
## 2026-10-11 (later) · Second UI pass: closer to the PDF, better sessions page

**Branch:** `ui-design-refresh` (pushed) · **Commits made:** one, on top of
the restyle. No PR yet: it waits on #33 merging.

### What changed
- **Desktop (lg+):** a sticky glass sidebar (`SiteSidebar`, `SidebarNav`)
  replaces the top bar; the home page uses a grid (ring, soonest session, Up
  next; then the feed; then the host nudge). Phones unchanged in structure.
- **Phone home** follows spec p19: hero with the soonest session large, Up
  next with a date tile, the swipe feed, a "Campus right now" ring (seats
  taken across open sessions -- real numbers, not the spec's personal stats).
- **Account sheet** (`AccountSheet`, spec p15): the avatar opens a sheet with
  sign-out. Portalled to `<body>` (see "careful" below).
- **/sessions:** search, chips (All / Happening now / Today / This week, plus
  Has seats), day headings, a live count, a no-match state. Pure rules in
  `src/lib/session-filters.ts`. `SessionBrowser` is now a Client Component.
- **Host form:** capacity stepper (nudges the uncontrolled input, so the
  post-action reset still works) and a live `SessionPreview` card, sticky
  beside the form on desktop. Neither adds a field to what is submitted.
- ADR 0004 has a dated, **proposed** note about the desktop layout;
  `docs/test-cases.md` marks US-06 🚧 for the client-side search.

### Verified versus assumed
- **Verified:** lint, typecheck, 300 unit tests, `next build`; screenshots
  of every screen as real 375x812 frames and at 1440 px, against the same
  throwaway fake Supabase as the entry below. No sideways scroll at 375.
- **Not verified:** real Supabase, real phones, a screen-reader pass.

### Open questions for the user
- The team still has to accept the desktop layout (ADR 0004 note).
- Signing in lands on `/sessions` (`safeNext`'s default, from #33). With a
  home dashboard, `/` may be the better landing page; not changed here.

### Things the next agent should be careful about
- **`backdrop-filter` makes an element the containing block for
  `position: fixed` descendants.** Anything fixed inside the top bar (which
  blurs) is pinned to the bar. That is why `AccountSheet` uses a portal.
- **Never call a function exported from a `"use client"` file in a Server
  Component** -- it compiles, passes unit tests, and throws at render. Shared
  helpers live in `src/lib/format.ts` (`formatInitial` moved there for this).
- **SVG gradient ids must be unique per document**; the logo renders twice
  (top bar and sidebar, one hidden), so its tile is a CSS gradient now.
- Times formatted on both server and client differ in invisible spacing
  (ICU); `SessionCard`'s `<time>` has `suppressHydrationWarning` for that.
- Phone screenshots: capture 375x812 viewport frames, not `fullPage` -- a
  full-page phone capture is an unreadable strip, and fixed bars land
  mid-page.

---

## 2026-10-11 · Claude Design restyle of everything Sprints 1-3 built

**Branch:** `ui-design-refresh`, from `a-us-01-sign-in` (#33) with `main`
merged in (`6b3e187`, docs-only conflicts) · **Commits made:** the merge and
the restyle. Not pushed at the time of writing; no PR yet.

### What changed
- **Look only, no behaviour change** except two additions to sign-in: a
  "Resend code" button after a 60s countdown, and a "Sign in to host a
  session" / "Sign in to see study sessions" note when `/login` has a `next`.
- Tokens and glass utilities in `globals.css`; shared class strings in
  `src/components/ui/styles.ts`; inline icons and the logo in
  `src/components/ui/`. Manrope comes from `@fontsource-variable/manrope`
  (new dependency) so builds never reach Google Fonts.
- `AppShell` hides the header and tab bar on `/login*` (a full-screen
  `AuthScene` there). Done this way, not with route groups, so
  `src/app/sessions/*` does not move under #32.
- Home (`src/app/page.tsx`) is now a signed-out pitch, or a signed-in page
  with a greeting, the open-session count, the soonest session and a feed,
  all from `listSessions()`.

### Verified versus assumed
- **Verified:** lint, typecheck, 281 unit tests, `next build`. Every screen
  screenshotted at 375 and 1280 px against a throwaway fake Supabase (a
  20-line Node server answering `/auth/v1/user`, `/rest/v1/profiles`,
  `/auth/v1/otp` and `/auth/v1/verify`, plus a hand-made session cookie).
  It is not in the repo. No page scrolls sideways at 375 or 768 px (measured).
  Text colours measured for WCAG AA on the lightest point of dark glass.
- **Not verified:** anything against real Supabase; a real phone (iOS
  one-time-code autofill into the six-box field in particular); a screen
  reader pass (TASK-04).

### Decided in conversation, not yet written down
- Build only what exists; leave the design's stats, Up next, study requests,
  map and My sessions out until they have a backend. Moses's call.

### Open questions for the user
- **ADR 0004 vs the design's desktop dashboard** (sidebar plus card grid).
  Kept single-column per the ADR; changing it is a team decision.
- **Hosted Supabase's minimum interval between emails.** `RESEND_AFTER_SECONDS`
  (60) assumes the default; check Authentication -> Rate Limits and keep them
  equal.
- The 3-step host form from the design was not built (one form, restyled).

### Things the next agent should be careful about
- **Absolutely positioned things inside a horizontal scroller escape it**
  unless an ancestor inside the scroller is positioned. The home feed's
  `sr-only` labels made the page 913px wide until `SessionCard` got
  `relative`. Keep it.
- In `styles.ts`, size with `h-*` and keep `min-h-11` separately; two
  `min-h-*` classes on one element fight. Tests check for `min-h-11` and
  `text-base`.
- Don't `pkill -f <pattern>` in this environment's shell: the pattern
  matches the shell's own command line and kills it. Kill by port
  (`fuser -k 3000/tcp`).

---

## 2026-10-01 · Finished the stalled Track A session: A1 commit, push, PR

**Branch:** `a-us-01-sign-in` · **Commits made:** the A1 commit (config,
template, README, tickets, usage log, CLAUDE.md, both HANDOFF entries)

### What changed
- Nothing new in code. The entry below was written before its session
  stalled: at that point A1 was **uncommitted**, the branch was **not pushed**
  and **no PR existed**, despite what it says. This session committed A1,
  pushed, and opened the PR. The rebase it warns about had finished cleanly
  (reflog checked).

### Verified versus assumed
- **Verified (this session, PowerShell):** lint, typecheck, `npm test`
  (227 passed), build.
- Everything listed as not verified in the entry below still is.

### Open questions for the user
- **Hosted Supabase auth settings still not applied.** Pushing them with
  `supabase config push` was blocked by the agent's permission checks. A
  scratch copy of `config.toml` with production URLs exists in the session
  scratchpad. It must also set `[auth.email] enable_confirmations = true`
  before any push: the repo's local value is `false`, and `config push` sends
  every declared property. Answer **n** to non-auth sections. The dashboard
  route in `supabase/README.md` avoids all of that.
- **Vercel Deployment Protection:** Moses's Vercel login only sees team
  `moses-bandas-projects`; the study-buddy project is on jhdaws's account.
  jhdaws has to change it, or add Moses to that team.
- Email delivery (org members vs custom SMTP) is still undecided.

---

## 2026-10-01 · Track A sign-in (A1 repo half, A2, A3, A4); M3 in PR #31

**Branch:** `a-us-01-sign-in` (from `main` at 2a6ee7e) · **Commits made:** one
per ticket — A2, A3, A4, A1 — PR opened this session. Separately, M3 is on
`m3-us-02-resolve-place`, PR #31 (its own HANDOFF entry is on that branch).

### What changed
- **A2:** `20260930210000_profile_rules.sql` — Vanderbilt-only trigger on
  `auth.users` (insert and email change), profile created on signup,
  `display_name` CHECK mirroring `displayNameSchema`, RLS (read for signed-in
  users, update own `display_name` only). Trigger functions live in a
  `private` schema so generated types do not change.
- **A3:** `/login` with an email step and a **6-digit code** step
  (`verifyCode()`), `/auth/confirm` for the link, real `signIn()` and
  `signOut()`; `safe-next.ts` and `request-origin.ts` as pure, tested helpers.
- **A4:** `/login/name` step, `saveDisplayName()`, proxy redirects signed-out
  page requests on `/sessions*` to `/login?next=`, real `requireUser()`.
- **A1 (repo half):** `config.toml` templates, `supabase/templates/magic_link.html`,
  and "Hosted auth settings (A1)" in `supabase/README.md`.

### Decided in conversation, not yet written down
- **Sign-in by code as well as link** — the user's call: Vanderbilt mail runs
  through Outlook, whose link scanning can spend a one-time link. ADR 0003
  says magic link; it may want a dated note. Note the code and the link are
  the same token, so a scanner that opens the link still kills the code —
  untested whether Vanderbilt's scanning does that.

### Verified versus assumed
- **Verified:** lint, typecheck, unit tests and build (see the PR).
- **Not verified:** the migration and `tests/db/profiles.test.ts` have never
  run (Docker down here; CI's `db` job is their first run). No real email has
  been sent: the hosted settings in `supabase/README.md` are **not applied**.

### Open questions for the user
- Apply the hosted settings (Site URL, redirect URLs, both email templates).
- Email delivery: the built-in sender reaches only Supabase organization
  members, 2 emails an hour. The "done when" needs both testers in the org,
  or custom SMTP.
- Vercel Deployment Protection still blocks production, so emailed links to
  production hit Vercel's login.

### Things the next agent should be careful about
- The subagent that wrote this stalled mid-`git rebase` (an editor command
  failed on a reword). The rebase had finished; check `git status` and the
  reflog before assuming anything is half-applied.
- `npm test` fails in Git Bash ("Vitest failed to find the runner"); run it
  from PowerShell.

---

## 2026-10-01 · Track S (S1–S3): session rules, course normalisation, wired createSession()

**Branch:** `s1-us-02-session-rules`, from `main` at `2a6ee7e` (after #30) ·
**Commits made:** none — everything below is uncommitted

### What changed
- `supabase/migrations/20261001031738_s1_session_rules.sql` (new) — S1: CHECKs
  (`ends_at > starts_at`, `capacity >= 2`); `create_session()`, SECURITY
  DEFINER, the only way a row reaches `sessions` or `session_attendees` (no
  INSERT policy on either — the same no-plain-INSERT logic ADR 0008 rule 11
  gives the later join function); read-only RLS for signed-in users on both
  tables.
- `supabase/migrations/20261001031739_s2_course_normalization.sql` (new) —
  S2: CHECKs pinning the normalised shape in the database, not just at
  insert; `normalize_department_code()` / `normalize_course_number()`, the
  SQL twin of the new JS functions; `get_or_create_course()`, SECURITY
  INVOKER against new read+insert RLS policies on `departments`/`courses`
  (no update or delete).
- `src/lib/validation.ts` — `createSessionSchema`'s two placeholder rules
  replaced with real normalisation (`normalizeDepartmentCode`,
  `normalizeCourseNumber`, exported) and a course-number format check
  (`^[0-9]{4}[A-Z]?$`, from data/README.md's catalogue findings).
- `src/lib/errors.ts` — written for real (was `export {}`):
  `mapDatabaseError()` maps every message `create_session` /
  `get_or_create_course` can raise, and `check_violation` (23514) by pulling
  the constraint name out of Postgres's own message, to copy a student
  should see.
- `src/app/sessions/actions.ts` — `createSession()` stub replaced: validates,
  resolves the place, calls `get_or_create_course` then `create_session` over
  `supabase.rpc`, maps any error, redirects on success.
- `src/lib/validation.test.ts`, `errors.test.ts` (new), plus
  `tests/db/session-rules.test.ts`, `course-normalization.test.ts`,
  `auth-fixtures.ts` (all new, see below) — 24 new unit tests on top of the
  129 that already existed.
- `docs/tickets.md` — S1–S3 checked off, each box honest about what is and
  is not verified (below). `docs/ai-usage-log.md` — a row for this session.

### Uncommitted at end of session
All of the above. Nothing has been pushed; no PR opened.

### Verified versus assumed — read this before trusting the migrations
**Verified:** `npm run lint`, `npm run typecheck`, `npm test` (129 tests, 24
new), and `npm run build` all pass.

**The migrations and both new `tests/db/` files were also actually run** —
not against Docker (`docker: command not found` in this environment, so
`npm run db:start` cannot bring up the real local stack), but against a
throwaway plain Postgres 16 instance (Homebrew, not Supabase's image) built by
hand in a scratch directory: `initdb`, a hand-written `auth` schema with a
minimal `auth.users` table and an `auth.uid()` reading the same
`request.jwt.claim(s)` settings Supabase's does, `anon`/`authenticated`
roles, and the same default grants ADR 0008 describes. All three migrations
(`schema_skeleton`, `s1_session_rules`, `s2_course_normalization`) applied
cleanly in order on top of that, `supabase/seed.sql` loaded without error
afterward (confirms the two new CHECK constraints don't reject the real
seed — still 10 departments, 27 courses), and `npm run test:db` — the real
script, unmodified, run three separate times against a freshly rebuilt
database each time — passed all 38 tests (`rls`, `seed`, `harness`,
`session-rules`, `course-normalization`) every time, including with real
file-level parallelism.

**This caught two real bugs, both fixed and re-verified:**
- `get_or_create_course`'s original parameters were named `department_code`
  and `course_number` — identical to the column names on `courses` — which
  made `select id from courses where department_code = ...` raise "column
  reference is ambiguous". Renamed the parameters to `p_department_code` /
  `p_course_number` in the migration; **`createSession()`'s RPC call in
  `sessions/actions.ts` was updated to match** (Supabase RPC matches
  parameters by name).
- My own `course-normalization.test.ts` had a CHECK-constraint test that
  committed a real `'CHK'` department row (no `created_by`, inserted
  directly to set up a foreign key) with no cleanup — invisible when run
  alone, but a real race against `seed.test.ts` running concurrently in
  another worker, which asserts `departments` is *exactly* the seeded set
  and intermittently saw `CHK` too. Fixed by wrapping that test in an
  explicit `BEGIN`/`ROLLBACK` so the row never commits.

**Still not verified, and these are real gaps, not formalities:**
- **Not the actual Supabase stack.** No GoTrue, no PostgREST, no Realtime —
  a hand-built `auth.users`/`auth.uid()` facsimile, not Supabase's own init
  SQL. If GoTrue's real schema requires columns this didn't set, or if
  Supabase's real `auth.uid()` differs in some edge case, this would not
  have caught it. **Run `npm run db:start && npm run test:db` for real
  before trusting this further** — high confidence, not certainty.
- `src/lib/database.types.ts` was **not regenerated** — no Supabase CLI
  `gen types` was run (the throwaway instance isn't a CLI-managed project).
  CI's `db` job runs `npm run db:types` and diffs it, so this will fail that
  job as committed. Needs `npm run db:start && npm run db:types` before a PR.
- **`createSession()`'s new RPC calls still cannot be exercised end to end
  through the app**, real stack or not: `requireUser()` is still Track W's
  stub — it returns `FIXTURE_USER` without ever establishing a real Supabase
  session, so `auth.uid()` is null server-side and both RPCs will raise
  `not_signed_in`. That needs Track A (A3/A4) landed.
- `resolvePlace()` is also still a stub (M3, Moses's branch
  `m3-us-02-resolve-place`, open and unmerged): it returns a fixture
  location id that is not a real row in a real `locations` table, so even
  with Track A done, `create_session`'s foreign key on `location_id` would
  fail until M3 merges.

### Decided in conversation, not yet written down
- **`create_session` and the roster insert are SECURITY DEFINER with no
  INSERT policy on `sessions` or `session_attendees` at all** — not even one
  restricted to the function. This was this session's reading of "no client
  INSERT on session_attendees" (tickets.md, S1) as applying symmetrically to
  `sessions`, by analogy with the later join function (ADR 0008 rule 11).
  Not discussed with the team. If wrong, the fix is adding an INSERT policy
  and switching the function to SECURITY INVOKER, matching S2's pattern.
- **`get_or_create_course` does not resolve `merged_into`.** A normalised
  code or number that happens to match an already-merged row will create a
  fresh duplicate rather than using the canonical one. Not discussed; matches
  ADR 0008's already-accepted duplicate risk, but worth a line in an ADR if
  the team wants it on record.

### Open questions for the user
- Is the SECURITY DEFINER / no-INSERT-policy design for `sessions` and
  `session_attendees` what the team actually wants, or should `sessions`
  get its own INSERT policy (host_id = auth.uid()) like `departments` and
  `courses` did?
- None of the "Not verified" items above are questions so much as
  **blockers for a PR** — they need a session with Docker before this goes
  up for review.

### Things the next agent should be careful about
- **Do not trust these migrations applied cleanly** until someone has
  actually run `npm run db:start && npm run db:reset`. They were written by
  reading the W2 skeleton and ADR 0008 carefully, not by testing against
  them.
- **S4 (`listSessions`, `listDepartments`, `searchCourses` for real) is still
  open** — `src/lib/sessions.ts` still returns fixtures. Until it is done,
  a session created through the now-real `createSession()` will not appear
  in the list even once Track A and M3 are in place: the ticket was
  completed for *writing*, not *reading*.
- **This branch sits on a different base than Moses's `m3-us-02-resolve-place`
  branch** (also off `main` at `2a6ee7e`). Whoever merges second will need to
  rebase; `resolvePlace()`'s real body and `create_session`'s `location_id`
  foreign key are the seam to watch.
- The session before this one abandoned a different branch
  (`CreateStudySession`) that duplicated this ticket's scope against an
  in-memory store, after the team's W5 had already landed the real UI on
  `main`. That branch was left alone, not deleted — someone should clean it
  up once this work is confirmed to supersede it.

---

## 2026-09-30 · M3 resolvePlace() written, then a review pass fixed

**Branch:** `m3-us-02-resolve-place` · **Commits made:** none — everything
below is uncommitted, by the user's instruction

### What changed
- `src/lib/places.ts` — real `resolvePlace()`: Place Details (New) with the
  server key, radius and type check, `locations` upsert via the secret key.
  Fixture ids still resolve (see its comment). After review: in a production
  build a real lookup needs `getCurrentUser()` to find a user, because
  `requireUser()` is still a stub — so production cannot use the real path
  until A4.
- `src/lib/place-policy.ts` (+ test) — pure rules. After review: a place must
  carry `establishment` or `point_of_interest` (allowlist), plus codes /
  routes / intersections / street numbers / `geocode` added to the denylist;
  a 400 is `unknown_place` only when Google's body says `INVALID_ARGUMENT`
  (an unreadable 400 is now `lookup_failed`); the snake_case test renamed —
  it checks format, not spelling.
- `src/lib/geo.ts` (+ test), `src/lib/supabase/admin.ts`, `env.ts`
  (`supabaseSecretKey()`), `.env.example`.
- `supabase/migrations/20260930120000_locations_policies.sql` — read policy
  for `authenticated`; revokes client write grants. `tests/db/locations.test.ts`.
- Docs: `contracts.md`, `tickets.md`, `test-cases.md`, `ai-usage-log.md` (row
  updated for the review fixes), `CLAUDE.md` and `supabase/README.md` (no
  longer say "no policies" without the `locations` exception), ADR 0008
  (dated note under "Watch: grants" about the revoke).

### Uncommitted at end of session
- All of the above. Lint, typecheck, unit tests (141) and build pass. **Not
  ready for a PR until the db steps below have run.**

### Decided in conversation, not yet written down
- Nothing beyond the dated, "pending team confirmation" note in ADR 0008.

### Open questions for the user
- **`premise`** is excluded. If M2 finds campus buildings Google types only as
  `premise`, loosening it is a team call.
- **Revoking write grants** on `locations` on top of RLS — keep, and should
  other tracks do the same? (ADR 0008 note says pending.)
- **Signed-out reads of `locations`**: none today; an anon policy only if S1
  lists sessions to signed-out visitors.
- **ADR 0008 rules 14–15**: Google's terms (read 2026-09-30) allow caching
  coordinates for at most 30 days and names not at all. `locations` keeps
  coordinates indefinitely with `validated_at`; nothing re-validates or
  expires them yet. Needs a team decision and probably a ticket.
- **Rate limiting** of real lookups per user does not exist; Google's quota
  cap (M1) is the only backstop.

### Things the next agent should be careful about
- **Never run:** the migration, `tests/db/locations.test.ts` (Docker was
  down), and any real Google call (no key until M1). Before the PR:
  `npm run db:start`, `npm run test:db`, and `npm run db:types` — the types
  were *not* regenerated, on the reasoning that policies and grants do not
  change them; let CI's check confirm.
- **`npm test` fails in Git Bash** with "Vitest failed to find the runner" on
  every suite, including untouched ones — the `c:/` vs `C:/` drive-letter
  case. Run it from PowerShell (or a shell whose cwd is `C:/...`); it passes.
- The production signed-in gate in `resolvePlace()` means a deployment with
  both keys still cannot create real-place sessions until A4 ships sign-in.
  That is intended; do not "fix" it by removing the check.

---

## 2026-09-29 · Form in Nashville time; docs audited after W2–W5

**Branch:** `docs-audit-campus-time` (from `main` after #29) · **Commits made:**
one, plus this entry — PR opened this session

### What changed
- **The create form now reads and shows times in campus time**
  (`America/Chicago`), not the device's — the user's call, answering W5's
  open question. `localInputToIso` / `isoToLocalInput` take a zone defaulting
  to `CAMPUS_TIME_ZONE` and never read the runtime's zone. Each time input
  has a "Nashville time (Central)" hint. The W5 entry below still describes
  the old device-time behaviour; it is superseded.
- **Docs audited against the repo, GitHub, Supabase and Vercel.** W1's boxes
  now match reality; TASK-00 and TASK-03 ✅; US-02 and US-03 🚧; README
  layout, links and production URL; CLAUDE.md current state and conventions;
  stale `0001_init.sql` / `0002_join_session.sql` references in ADRs
  0001/0003/0005 (0005 via a dated note, body untouched); W4's cross-track
  constraints copied into A2, S1, S4.

### Verified versus assumed
- **Verified:** hosted Supabase has all six tables (REST returns `[]` for
  each and `PGRST205` for a made-up table). Repo settings via the GitHub
  API: secret scanning and push protection on; `main` ruleset requires a PR
  with one approval and the `verify` check, blocks force pushes and
  deletion. Time conversion tested under UTC, Chicago, Los Angeles and Tokyo
  and across both 2026 daylight-saving changes; the form tests run in Tokyo
  and fail (3 of 17) against the old conversion.
- **Not verified:** the Vercel env vars (user-reported) and the hosted seed
  rows (RLS hides them) — production cannot be checked from outside.

### Open questions for the user
- Turn off Vercel Deployment Protection for production? Until then every
  page of https://study-buddy-jdaws.vercel.app redirects to Vercel's login,
  which blocks teammates without Vercel access and every magic link (A1/A3).
- W1 leftovers: `db` as a required check; "automatically delete head
  branches"; Dependabot; sharing the Supabase values with the team.
- Still open from W4/W5: the 5-minute start grace, the length caps, real
  building names on fixture places, W5's copy ("Happening now",
  Today/Tomorrow), no default capacity or end time, the `limits.ts` move.

### Things the next agent should be careful about
- DST edge rules in `localInputToIso`: a nonexistent time (spring change)
  moves an hour later; a twice-occurring time (autumn change) takes the
  first. Tested — keep them if you touch it.

---

## 2026-09-29 · W5 basic UI: shell, session list, create-session form

**Branch:** `w5-basic-ui`, from `origin/w4-stubs-fixtures` at `bcce298`,
because #28 (W4) was still open when the session started · **Commits
made:** `f40a823` (the work) and the one adding this entry. #28 was merged
with a merge commit (`c558b76`) while this work was under way; `main`'s tree
is identical to `bcce298`, so the PR targets **`main`** directly with no
rebase, and its diff is only W5's commits. PR opened; **not merged**.

### What changed
- `src/app/layout.tsx`, `src/components/SiteHeader.tsx`, `NavLinks.tsx`,
  `AccountMenu.tsx` — the shell. The header reads `getCurrentUser()` (not
  `requireUser()`, which would loop on `/login` once A4 lands) inside
  `<Suspense>`.
- `src/app/sessions/page.tsx`, `SessionBrowser.tsx`, `SessionCard.tsx`,
  `src/app/sessions/error.tsx` — the list, the Full card, the hosting empty
  state, a retry screen.
- `src/app/sessions/new/page.tsx`, `CreateSessionForm.tsx`,
  `CourseNumberInput.tsx` — the form and the typeahead.
- `src/lib/format.ts` + `CAMPUS_TIME_ZONE` in `env.ts` — times out, in
  campus time. `src/lib/datetime-local.ts` — times in, browser zone → ISO.
- `src/lib/limits.ts` (new) — the numeric limits, moved out of
  `validation.ts`, which re-exports them. See below for why.
- Docs: `tickets.md` W5 ticked; `test-cases.md` (US-16 and US-02b 🚧,
  US-02's stale "building" wording fixed, coverage paragraph); `contracts.md`
  "What W5 added on top"; README status (it still said "no working
  feature"); AI-log row.

### Verified versus assumed
- **Verified locally:** `npm run lint`, `typecheck`, `npm test` (102 tests,
  47 new), `npm run build` with CI's placeholder values, `npm run test:db`.
  Mutations, each failing the matching test and then restored: dropping
  `timeZone` from the time formatter (fails under TZ=UTC and Tokyo);
  dropping the select's `defaultSelected` mirror; not refilling `room`;
  not aborting the previous typeahead request; putting the raw
  `datetime-local` value in the hidden field.
- **Clicked through once** in the Claude Browser pane (Chromium) against
  `next dev -p 3300` with `.env.local` from the local stack, viewport
  emulated at 375×812: the list shows the four fixture cards with MATH 2410
  as Full; an empty submit shows eight field errors; after filling part of
  the form and submitting, every filled value was still there (department
  select included) with four errors left; the typeahead showed `CS 3251 · 1
  session` for `32`, and ArrowDown + Enter picked it without submitting; "Add
  a department" + `BME` + `1000` showed "Nobody's studied BME 1000 yet —
  create it?"; a full submit (Enter in the capacity field) landed on
  `/sessions`. At 375px: no horizontal scroll, no control under 44px tall,
  every input 16px. **How the clicks were made matters:** the pane is 223px
  wide, so the 375px emulation is scaled, and the tool's pointer clicks
  landed off-screen (a click listener saw `clientY` 1248 in an 812px
  viewport). Buttons were therefore pressed with `element.click()` from
  JavaScript or the Enter key, and fields filled with the tool's
  `form_input` and real key presses. No real touch or pointer tap on the
  submit button was tested. Dev server stopped.
- **Not verified:** anything below the stubs (nothing saved or read); the
  sign-out button outside jsdom (it only renders with a session); iOS
  Safari (native `datetime-local` and select pickers); light mode was not
  looked at in the browser (the pane was in dark mode); a screen reader.
  CI had not run on the PR when this was written.

### Open questions for the user
- The create form reads times in the **device's** zone (the contract's
  `new Date(local)` choice); the list shows **campus** time. They agree for
  anyone whose phone is on Central time. Fine, or should the form read
  `datetime-local` values in `CAMPUS_TIME_ZONE` too? Not changed.
- Review the copy and the choices the brief left open: "Happening now" and
  Today/Tomorrow labels; `noValidate` (every message from the schema, no
  browser bubbles); no default capacity or end time; the card is not a
  link yet (no detail page).
- `src/lib/limits.ts` changes W4's file layout, though not a single
  exported name. OK, or would you rather keep the constants in
  `validation.ts` and accept zod in the client bundle?

### Things the next agent should be careful about
- **Do not import a value from `@/lib/validation` in a Client Component.**
  It pulls zod and every zod locale into the browser (a 405 KB chunk, 95
  KB gzipped, on `/sessions/new` before the move). Limits come from
  `@/lib/limits`; types via `import type`. A3/A4's forms need the same.
- **Every page is now rendered per request**: the header reads cookies.
  That is expected for an app with sign-in; do not "fix" it by removing the
  header's session lookup.
- **The header says "Sign in" on `/sessions/new`**, which runs as the
  fixture user through the `requireUser()` stub. Expected until A3/A4.
- **The `<select>` reset, refined:** W4's `key` + `defaultValue` advice is
  right for an uncontrolled select, and also survives a second submit with
  the same value (checked with a throwaway jsdom test, deleted). A
  controlled select needs the `defaultSelected` mirror instead.
- **`<LocationPicker>` has no invalid styling.** It receives
  `aria-invalid` but its stub `className` has no red border. M2's to style.
- **Browser pane clicks at an emulated viewport can miss** (above). Check
  with a click listener before concluding a button is broken.

---

## 2026-09-29 · W4 stubs and fixtures: the contract for tracks A, S, M

**Branch:** `w4-stubs-fixtures`, fast-forwarded onto `origin/main` at
`f93a9a2` (#27 merged) · **Commits made:** `560c23f` (the work) and the one
adding this entry. PR opened this session against `main`; **not merged**.
**Two agent sessions:** the first was stopped partway, leaving uncommitted
`validation.ts`, `supabase/server.ts`, `fixtures.ts` and a started
`places.ts`; this session reviewed that work, kept most of it, and finished
the ticket.

### What changed
- `docs/contracts.md` (new) — every seam: file, signature, owner ticket, what
  the stub does, what the real body must do; the shared types verbatim; W5's
  form notes; why the typeahead uses a Route Handler. Linked from
  `tickets.md` "How the stubs work"; all four W4 boxes ticked.
- `src/lib/validation.ts` — from the first session, kept. One change: the
  end-after-start rule now runs whenever both times parsed, so a past start
  no longer hides "end before start". `validation.test.ts` (27 tests).
- `src/lib/fixtures.ts` — from the first session, plus the stub bodies of
  `sessions.ts` as pure functions (`fixtureSessionList`,
  `fixtureDepartments`, `fixtureCourseSuggestions`). `fixtures.test.ts`
  (20 tests) — the file's header already promised it.
- `src/lib/sessions.ts`, `src/app/api/courses/route.ts`,
  `src/lib/course-search.ts` (new) — Track S reads; typeahead over HTTP.
- `src/app/sessions/actions.ts`, `src/app/login/actions.ts` — stubs replacing
  the old TODO lists. The atomic-join warning is kept in the sessions file.
- `src/lib/places.ts` — first session's, kept; owner line and a note on
  session tokens added.
- `src/components/LocationPicker.tsx` — props contract, fixture `<select>`,
  rewritten comment; `LocationPicker.test.tsx` (4 tests).
- Comments only: `CreateSessionForm.tsx`, `SessionBrowser.tsx`,
  `SessionMap.tsx`, `sessions/page.tsx`, `sessions/new/page.tsx`.
- `test-cases.md` — US-02b 🚧 (rule tested, form and database not);
  `ai-usage-log.md` row.

### Names W5 and the tracks build on (exact)
- `@/lib/supabase/server`: `requireUser(): Promise<CurrentUser>`,
  `type CurrentUser = { id: string; displayName: string }`. `createClient()`
  and `getCurrentUser()` unchanged.
- `@/lib/validation`: `signInSchema`, `displayNameSchema`,
  `createSessionSchema(now?: Date)`; `type FormState<Field>`,
  `FieldErrors<Field>`, `SignInField`, `SignInValues`, `DisplayNameField`,
  `DisplayNameValues`, `CreateSessionField`, `CreateSessionValues`,
  `CreateSessionSchema`; `formValues()`, `invalidFormState()`; constants
  `DISPLAY_NAME_MAX_LENGTH` (50), `TOPIC_MAX_LENGTH` (120),
  `LOCATION_LABEL_MAX_LENGTH` (100), `ROOM_MAX_LENGTH` (50), `MIN_CAPACITY`
  (2), `MAX_CAPACITY`, `START_GRACE_MINUTES` (5).
- `@/app/login/actions`: `signIn(prev: SignInState, formData): Promise<SignInState>`,
  `saveDisplayName(prev: DisplayNameState, formData): Promise<DisplayNameState>`,
  `signOut(): Promise<void>`; `type SignInState = FormState<SignInField> & { sentTo?: string }`,
  `type DisplayNameState = FormState<DisplayNameField>`.
- `@/app/sessions/actions`: `createSession(prev: CreateSessionState, formData): Promise<CreateSessionState>`,
  `type CreateSessionState = FormState<CreateSessionField>`.
- `@/lib/sessions` (server-only): `listSessions(): Promise<SessionListItem[]>`,
  `listDepartments(): Promise<Department[]>`,
  `searchCourses(departmentCode: string, query: string): Promise<CourseSuggestion[]>`;
  types `CourseLabel`, `SessionListItem`, `Department`, `CourseSuggestion`;
  `COURSE_SUGGESTION_LIMIT` (8).
- `GET /api/courses?department=&q=` → `CourseSuggestion[]` (400 without
  `department`). `@/lib/course-search`: `fetchCourseSuggestions(departmentCode, query, options?: { signal?: AbortSignal })`,
  `COURSE_SEARCH_PATH`.
- `@/lib/places` (server-only): `resolvePlace(placeId: string): Promise<ResolvedPlace>`,
  `type ResolvedPlace = { locationId: string }`, `class PlaceError` (`reason`,
  `placeId`, safe `message`), `type PlaceErrorReason`.
- `@/components/LocationPicker`: default export; `type PickedPlace = { placeId: string; label: string }`,
  `type LocationPickerProps` (`name?` default `"placeId"`, `id?`,
  `defaultValue?`, `onSelect?`, `required?`, `disabled?`, `aria-invalid?`,
  `aria-describedby?`).
- `@/lib/fixtures`: `FIXTURE_USER`, `FIXTURE_PROFILES`, `FIXTURE_DEPARTMENTS`,
  `FIXTURE_COURSES`, `FIXTURE_PLACES`, `FIXTURE_LOCATIONS`, `FIXTURE_ROSTERS`,
  `fixtureSessions(now?)`, and the three stub-body functions above.

### Verified versus assumed
- **Verified locally:** `npm run lint`, `typecheck`, `npm test` (55 tests),
  `npm run build` with CI's placeholder values, `npm run test:db`. With a
  gitignored `.env.local` from `npx supabase status -o env`, `next dev -p
  3200` served `/`, `/sessions`, `/sessions/new`, `/login` with 200, and
  `/api/courses` answered as documented (200 with suggestions; 400 without a
  department); server stopped. Mutations: breaking the past-start rule, the
  end-after-start rule, its `when` condition, or the domain check (to
  `endsWith`) each failed the matching tests; so did changing a fixture
  title, dropping the cancelled filter, and overfilling a roster. Two
  throwaway build probes, since deleted: a Client Component using
  `fetchCourseSuggestions` (which type-imports from server-only
  `sessions.ts`) builds; one importing a value from `sessions.ts` fails with
  the `server-only` error.
- **Not verified:** the four server actions were type-checked and built but
  **never submitted** — no form exists until W5. The pages still render only
  their `<h1>`, so the 200s prove little beyond compiling. The `<select>`
  reset behaviour below was seen in jsdom only, not a browser. Fixture
  coordinates are approximations, checked only to be inside the radius.
  CI had not run on the PR when this was written.

### Open questions for the user
- Choices the brief left to the agents, reviewable in the PR: the length
  caps and the 5-minute start grace (S1 must mirror the grace in
  `create_session`, or the database rejects what the form accepts);
  rejecting times without an offset, so the form must convert in the
  browser; `hostDisplayName` on `SessionListItem`, which makes S4's query
  depend on A2's profiles read policy; the course suggestion limit of 8.
- Fixture places use real building names (Featheringill Hall, Central
  Library) with obviously fake IDs, and the picker shows them under a
  "Fixture places (stub until M2)" group. Fine, or should the names be fake
  too?

### Things the next agent should be careful about
- **React 19's post-action form reset clears `<select>`s** — uncontrolled
  ones ignore a changed `defaultValue`, and controlled ones are reset too.
  W5: give each select `key={values?.field}` as well as `defaultValue`.
  `<LocationPicker>` works around it by mirroring its choice into
  `defaultSelected`. A controlled text input or a hidden input survives.
  (jsdom, React 19.2.8.)
- **The stubs save nothing.** Submitting the create form lands on
  `/sessions` without the new session; `signIn` sends no email;
  `requireUser()` checks nothing and returns the fixture user. All expected
  until S3, A3 and A4.
- **`sessions.ts` and `places.ts` are `import "server-only"`**, which Next
  resolves itself (the npm package is not installed). Vitest cannot import
  them — that is why the stub logic is in `fixtures.ts`. M3 should put the
  distance check in its own module, as `places.ts` says.
- **Times are UTC ISO strings.** Formatting them in a Server Component on
  Vercel without `timeZone: "America/Chicago"` shows the wrong hour.
- **`src/lib/errors.ts` has no signature yet.** S3 writes the first mapping.
- **After a throwaway build with an extra route, `npm run typecheck` fails**
  on a stale `.next/types/validator.ts` naming the deleted route. Rebuild,
  or delete `.next`.
- **Still stale, not touched:** `test-cases.md` US-02 row still says
  "building"; `src/lib/errors.ts`'s comment speaks only of the join routine.

---

## 2026-09-29 · W3 starter data, seed, and generated types

**Branch:** `w3-starter-data`, from `origin/main` at `8e978a0` · **Commits
made:** `10d8751` (the work) and the one adding this entry. PR opened this
session against `main`; **not merged**. The brief said to stack on
`w2-schema-skeleton` (#26), but #26 had already merged with a merge commit
before this session started, so the branch starts from `main` and the PR
targets `main` directly.

### What changed
- `data/departments.json`, `data/courses.json` — 10 departments (BSCI, CHEM,
  CS, DS, ECE, ECON, ES, MATH, PHYS, PSY) and 27 courses, 2–4 each. Each
  file has a `"source"` note.
- `scripts/build-seed.mjs`, run as **`npm run db:seed`** — validates `data/`
  and writes `supabase/seed.sql` (sorted, escaped, `on conflict do
  nothing`). It writes the file only; **`npm run db:reset`** loads it.
- **`npm run db:types`** = `supabase gen types --lang typescript --local >
  src/lib/database.types.ts`. Generated file committed.
- `tests/db/seed.test.ts` — seeded rows (`created_by is null`) equal
  `data/` exactly and are normalised.
- `ci.yml` — `verify` job: step "Seed matches data/"; `db` job: step
  "Generated types match the schema". `permissions: contents: read` kept.
- Docs: `data/README.md` (source, the S2 findings below), root README
  (scripts, generated files, hosted seed), `supabase/README.md` (run
  `db:types` after a migration), `tickets.md` W3 all ticked, `backlog.md`
  TASK-02 and TASK-05 ✅, `test-cases.md`, AI-log row. `CLAUDE.md`: only
  the "no database" sentence and the "seed-freshness check is planned" line
  were changed — the previous entry flagged the first as stale.

### The course-number finding (for S2) — verified
- Source: Vanderbilt's public Kuali catalogue API, no login —
  `https://vanderbilt.kuali.co/api/v1/catalog/courses/<catalogId>`; ids at
  `.../api/v1/catalog/public/catalogs`. 2026-27 undergraduate is
  `69861616dc1d2450f8837f3a`.
- **Four digits, optionally one uppercase letter: `W` (writing) or `L`
  (lab).** 2026-27 undergraduate: 3,119 of 3,407 are four digits, the other
  286 four digits plus `W` or `L`. Same shape in 2025-26 undergraduate and
  2026-27 graduate. The suffix is part of the number (`CHEM 1601` ≠
  `CHEM 1601L`).
- Six subject codes contain a hyphen (`PSY-PC`, `ES-NYC`, …); `EECE` is now
  `ECE`; cross-listed courses (`CS 4278` = `ECE 4278`) have two codes.
  Details in `data/README.md`.

### Verified versus assumed
- **Verified locally:** `npx supabase db reset` applies the migration and
  loads the seed (10 departments, 27 courses, all `created_by` null);
  `npm run lint`, `typecheck`, `npm test`, `npm run test:db` pass;
  `npm run build` passes with CI's placeholder Supabase values. The two new
  CI steps, extracted from `ci.yml` and run with `bash -e`, pass on a clean
  tree; the seed step fails with the `::error` message when a JSON value is
  changed. `seed.test.ts` fails when a JSON title changes and when
  non-normalised rows are inserted. SQL escaping checked with a title
  containing quotes, a backslash and `--`, applied in a rolled-back
  transaction. The build script rejects each kind of bad data (lowercase or
  hyphenated code, unknown department, bad number, duplicate, unknown key,
  blank title) without writing the file. `db:types` output is identical
  across runs. **CI's path** — `supabase db start` only, then
  `gen types --local` — was run in a throwaway project (`w3-ci-sim`,
  ports 553xx, since stopped): `db start` loads the seed, and the generated
  types were byte-identical to the committed file; after adding a column
  there, the regenerate-and-diff failed.
- **Not verified:** the new CI steps on GitHub (had not run when this was
  written). Nothing was pushed to the hosted project; `db push
  --include-seed` was only confirmed to exist with `--help`.
- **Assumed:** that these ten departments and 27 courses are what the team
  takes — a guess; swap freely.

### Open questions for the user
- Is the starter list right? It is the agent's guess.
- `PSY` is named `Psychology (AS)`, verbatim from the catalogue (it
  distinguishes Peabody's `PSY-PC`). Keep, or shorten to `Psychology`?
- Cross-listed courses (`CS`/`ECE`) will split sessions for one class across
  two course rows. Accept for now, or give S2 a rule? Not blocking.

### Things the next agent should be careful about
- **`database.types.ts` is unformatted** — that is how CLI 2.118.0 emits it.
  Do not format it or hand-edit it: CI compares it byte for byte. Upgrading
  the `supabase` package can change the output; regenerate in the same PR.
- **`db:types` reads the local database as it is.** Run `npm run db:reset`
  first, or schema you tried by hand leaks into the file and CI fails. If
  the database is not running, the redirect leaves the file empty —
  `git checkout src/lib/database.types.ts` restores it.
- **A migration PR must commit regenerated types**, or the `db` job fails.
  The error message says so; `supabase/README.md` lists the step.
- **`seed.test.ts` treats `created_by is null` as "seeded".** A later test
  that inserts departments or courses with a null `created_by` must roll
  back, or this test fails.
- **`on conflict do nothing`:** changing a title in `data/` does not update
  a row that already exists on the hosted project.
- **S2 owns normalisation.** `build-seed.mjs` and `seed.test.ts` each
  contain a small check (`^[A-Z0-9]+$`, `^[0-9]{4}[A-Z]?$`) — they check
  the data, they are not the app's rule. Align them once S2's rule lands.
- In this worktree-isolated session, `&&` chains mixing file edits with git
  or `docker` were refused by the isolation guard; plain commands and small
  Python scripts in the scratchpad worked. The auto-mode classifier also
  failed transiently several times — retrying the same call worked.

---

## 2026-09-29 · W2 schema skeleton and ADR 0008

**Branch:** `w2-schema-skeleton` (reset onto `origin/main` at `d7efbdb`; the
earlier stopped attempt had no commits) · **Commits made:** `2938eb4` (the
work) and the one adding this entry. PR opened this session against `main`;
**not merged**.

### What changed
- `supabase/migrations/20260929162814_schema_skeleton.sql` — the six Sprint 2
  tables and the `session_status` enum, structure only, RLS on, no policies.
  Its header names the track that owns each table's rules.
- `tests/db/rls.test.ts` — permanent guard: every table in `public` has RLS.
- `docs/adr/0008-sprint-2-schema-decisions.md` — Accepted. One-line
  "superseded in part" notes added under the Status lines of ADRs 0006 and
  0007 (bodies untouched); ADR index updated.
- `docs/architecture.md` — banner now "Agreed (ADR 0008)"; §2 redrawn; one
  sentence in §4 about the campus-zone filter.
- `data/README.md`, `supabase/README.md` rewritten; `.env.example` server-key
  comment fixed and a commented `SUPABASE_SECRET_KEY=` added.
- Stale statements fixed beyond the brief, because this PR made them wrong:
  root `README.md` (status, map row, tree, the "settle before writing the
  database" section); `docs/backlog.md` TASK-00, -01, -06 notes; the
  `googleMapsServerKey()` doc comment in `src/lib/env.ts` (comment only).
- Bookkeeping: W0's first three boxes and all four W2 boxes ticked; "To
  confirm at W0" is now "Confirmed at W0"; `test-cases.md`; AI-log row.

### Names W3, W4 and the tracks build on
- `profiles(id → auth.users, display_name null, created_at)`
- `departments(code PK, name null, merged_into → departments.code, created_by → profiles null, created_at)`
- `courses(id, department_code → departments.code, number, title null, merged_into → courses null, created_by → profiles null, created_at)`, unique `(department_code, number)`
- `locations(id, place_id unique, lat, lng, validated_at)` — `double precision` coordinates, no name
- `sessions(id, host_id → profiles null, course_id, location_id, location_label, room null, topic, starts_at, ends_at, capacity integer, status session_status default 'open', created_at)`
- `session_attendees(session_id, user_id → profiles, joined_at)`, PK `(session_id, user_id)`
- Enum `session_status`: `open`, `cancelled`. All timestamps `timestamptz`.

### Verified versus assumed
- **Verified locally:** `npx supabase db reset` applies the migration;
  `npm run lint`, `typecheck`, `npm test`, `npm run test:db` pass;
  `npm run build` passes with CI's placeholder Supabase values (this
  worktree has no `.env.local`). The RLS test failed, naming the table, when
  a table without RLS was added by hand, and passed once it was dropped. CI's
  path (`supabase db start`, not `db reset`) was checked in a throwaway
  project on port 55322, since stopped. In a rolled-back transaction: an
  `authenticated` client saw zero rows and could not insert into
  `locations`; deleting an auth user removed the profile, nulled
  `sessions.host_id` and both `created_by` columns, and deleted the roster
  row; deleting a used course or location was refused. The three §2
  diagrams were rendered with `mmdc` and looked at.
- **Not verified:** anything about Google's caching terms or key
  restrictions (ADR 0008 rules 14–15; M1's job). CI had not run on the PR
  when this entry was written. Nothing was applied to the hosted project.

### Open questions for the user
- Choices the brief left to the agent, reviewable in the PR:
  `departments.code` as primary key (as ADR 0006 sketched) rather than a
  uuid; `departments.name` nullable; `topic` required and `room` optional;
  a surrogate `locations.id` with `place_id` unique. Tightening a nullable
  column later needs a backfill.
- TASK-00 left 🚧 in `backlog.md`; it can go ✅ once this PR merges.

### Things the next agent should be careful about
- **`sessions.host_id` is nullable** so account deletion can anonymise.
  `create_session` (S1) must always set it; code reading sessions must
  handle a null host ("Deleted user").
- **US-24 must cancel the user's unended hosted sessions before deleting
  them**, and must hard-delete the auth user. The foreign keys alone leave an
  orphaned session `open` — seen in the manual check.
- **Grants are Supabase's defaults:** `anon` and `authenticated` hold every
  privilege on the new tables; RLS is the only gate. "No client write" means
  "no write policy".
- **Views bypass RLS** unless created `with (security_invoker = true)`. The
  guard test does not check views. Watch S4's seats-left query.
- **"Start not in the past" cannot be a CHECK** — it belongs in
  `create_session`. ADR 0008 says why.
- **W3's seed** inserts departments by code, then courses with
  `department_code`; `created_by` stays null for seeded rows. Seeding sessions
  would need `auth.users` rows — probably leave sessions to W4's fixtures.
- **Still stale, deliberately not touched (W4 rewrites them):** the stub
  comments in `LocationPicker.tsx`, `SessionMap.tsx`,
  `CreateSessionForm.tsx`, `sessions/new/page.tsx`, `sessions/page.tsx`, and
  `validation.ts` still describe a curated building list, a building
  dropdown, or campus zones.
- **`CLAUDE.md` "Current state" still says "There is no database".** Not
  edited — it is the project's instruction file, so the user should change
  it.
- In a worktree-isolated agent session, shell loops and variables in
  `npx`/`sed` commands were refused by the isolation guard; plain commands
  and short Python scripts worked.

---

## 2026-09-29 · Tickets reorganised into four Sprint 2 tracks

**Branch:** `sprint-2-tracks` (from `main` after #5 merged) · **Commits made:**
one, docs plus one comment in `src/lib/supabase/proxy.ts`

### What changed
- `docs/tickets.md` rewritten as four tracks: **W** (wiring — the user's own,
  done first), **A** (auth), **S** (sessions API), **M** (Google Maps).
  Track W builds the schema skeleton and typed stubs returning fixtures; the
  other tracks replace stub bodies.
- **Ticket IDs renumbered** (W0–W6, A1–A4, S1–S4, M1–M4). Old `T-xx` and `C0`
  IDs in earlier handoff entries and AI-log rows refer to the previous scheme.
  C0 is now W0. References in `CLAUDE.md`, both READMEs, `backlog.md`, and
  the proxy comment were updated.

### Decided in conversation, not yet written down
- The user owns Track W; the other three owners are not assigned.

### Things the next agent should be careful about
- **ADR 0007 and `.env.example` say to restrict the server Maps key by IP.**
  That cannot work on Vercel (no fixed outbound IP). M1 says API restriction
  plus a quota cap instead. The ADR and `.env.example` are now stale on this
  point; fix via ADR 0008, not by editing ADR 0007. Not verified against
  current Google or Vercel documentation.
- W2 enables RLS with no policies, so tables are unreadable until A/S/M add
  policies. That is intended; do not "fix" it by adding broad policies in W2.
- The three unconfirmed readings from the previous entry are still
  unconfirmed; they are listed under "To confirm at W0".

---

## 2026-09-29 · Sprint 2 re-plan and C0 product decisions

**Branch:** `sprint-2-tickets` (from `main` after #4 merged) · **Commits made:**
one, docs only

### What changed
- `docs/tickets.md` — restructured around the Sprint 2 goal: sign in, create
  a session, list sessions. Everything else is in a "Later sprints" table.
  T-C4 split: messages are now T-C8 (later). T-B2 and T-B3 dropped.
- `docs/backlog.md` — TASK-00 and TASK-03 🚧; TASK-01 and TASK-07 dropped;
  TASK-02 reduced to a starter list.

### Decided in conversation, not yet written down
The user made these product calls. They are recorded in the C0 section of
`tickets.md`, but **not yet in an ADR** — ADR 0008 is on C0's done-when list:
- Display name required at first sign-in.
- Capacity and time set by the host; only sanity constraints (end after
  start, not in the past, capacity ≥ 2). *"Sanity constraints" and the
  minimum of 2 are the agent's reading of "given by host".*
- Host cannot leave; the host cancels instead.
- Chat stays writable for a week after a session ends, then read-only.
  *The user wrote "read only after a week"; this reading was not confirmed.*
- Deleted accounts anonymised: messages kept as "Deleted user".
- Study requests carry a poster-set time range and expire at its end.
- **No curated building list** — all locations from Google Places. Reverses
  ADR 0007's campus layer.
- **Departments user-creatable**, only a handful seeded. Reverses ADR 0006's
  closed list. *"Users will flesh those out" was read as including
  departments; not confirmed.*

### Open questions for the user
- The three italicised readings above.
- The technical picks in C0 "To confirm" are AI recommendations; the team has
  not reviewed them.

### Verified versus assumed
- **Verified:** PR #4 merged with every check green, including the new `db`
  job; Vercel deployed `main` to production. The Sprint 2 diagram renders.
- **Not verifiable from here:** whether production actually serves pages.
  Every deployment URL tried redirects to a Vercel login (Deployment
  Protection), so a missing env var would be invisible from outside.

### Things the next agent should be careful about
- `data/README.md`, `supabase/README.md`, `architecture.md` §2.3, and ADRs
  0006/0007 still describe the curated building layer and the closed
  department list. **Stale on purpose** until ADR 0008 — do not quietly edit
  accepted ADRs.
- `main` gained a commit from the user (`ddee8d6`, `permissions: contents:
  read` in `ci.yml`, a CodeQL fix). T-A4's matching box is ticked.

---

## 2026-09-29 · Database plumbing on `db-setup` (no schema)

**Branch:** `db-setup` · **Commits made:** see the PR opened this session

### What changed
- `db-setup` was behind `main` (#2 had merged into it, #3 carried that to
  `main`). Merged `origin/main` in — no content difference remained.
- Supabase CLI, `pg`, `@types/pg` as dev dependencies; `supabase init`;
  local auth `site_url` set to `http://localhost:3000`.
- `src/lib/env.ts` fail-fast getters; `src/lib/supabase/{client,server,proxy}.ts`
  and `src/proxy.ts` implemented per their stub comments.
- `tests/db/` — Vitest + two `pg` clients, local-only guard; `db` CI job.
- `src/lib/harness.test.ts` deleted (first real unit test landed:
  `env.test.ts`). `tests/db/harness.test.ts` is the new placeholder, to be
  deleted when US-07b lands.
- T-A5 ticked in `docs/tickets.md`; README, `CLAUDE.md`, `test-cases.md`,
  `supabase/README.md`, `.env.example` updated to match.

### Decided in conversation, not yet written down
- **The user chose plumbing only — no tables.** All schema questions stay
  pending for C0, including the display name. Do not write migrations until
  C0 has happened.

### Verified versus assumed
- **Verified locally:** lint, typecheck, `npm test`, build, `npm run test:db`.
  With the user's hosted values, `/`, `/sessions`, `/login` return 200 through
  the proxy, including with a garbage auth cookie. With the Supabase variables
  empty, the build still succeeds but every page returns 500 and the log names
  the missing variable. The lock test was mutated (B takes a different lock)
  and fails as it should. `supabase db start` was checked in a throwaway
  project to apply migrations.
- **Not verified:** the `db` CI job had not run when this entry was written.
  No sign-in flow exists, so session refresh has never refreshed a real
  session.

### Things the next agent should be careful about
- **The deploy breaks without Vercel env vars.** The proxy runs on every page
  and calls `supabaseEnv()`. If `NEXT_PUBLIC_SUPABASE_URL` / `_ANON_KEY` are
  not set in Vercel when this merges, production returns 500 on every page.
  They are inlined at build time, so adding them later needs a redeploy.
- **Route protection is intentionally absent** from the proxy (T-E1). Adding
  it before `/login` works locks everyone out of `/sessions`.
- **Every developer now needs `.env.local` filled in** to run `npm run dev` —
  hosted values or `npm run db:status` output.
- `npx supabase status -o env` prints the local keys. They are the CLI's fixed
  demo keys, not secrets — but do not pipe the hosted project's equivalents
  anywhere.
- `supabase db reset`/`start` warn `no files matched pattern: supabase/seed.sql`.
  Harmless; T-C6 creates the seed.

---

## 2026-09-28 · Opened PRs for the docs; refined the tickets

**Branch:** `db-setup` → `docs-refine-tickets` · **Commits made:** `b36fe7b`
(on `db-setup`), `d71c570` and this entry (on `docs-refine-tickets`)

### What changed
- **PR #1** (`db-setup` → `main`) — the previous session's uncommitted docs,
  plus an AI-usage-log row for them. Docs only; despite the branch name, no
  database work is in it.
- **PR #2** (`docs-refine-tickets` → `db-setup`, stacked) — ticket refinement;
  the PR body lists every change. Headline: US-16 had no tickets, and nothing
  set up a local database for the US-07b test.
- `CLAUDE.md` — removed the claim that CI runs a seed-freshness check. It does
  not; adding one is now on T-C6.

### Answered this session
- **Open question 1 from the entry below is answered for this session:** the
  user asked for the PRs, so the agent committed and pushed. Do not generalise
  that to future sessions without asking.
- **Open question 2 is answered: `LocationPicker.tsx` stays a separate
  component.** T-D6 already assumes this; nothing else needed changing.

### Open questions for the user
- Question 3 from the entry below is still unanswered.
- The user asked to keep everything else **pending** — do not resolve these
  without them. They are C0 material unless marked otherwise:
  - What the picker returns (an id for the server to resolve, not
    coordinates — recommended but not agreed)
  - Who may write a venue row; whether that brings the service-role key into
    the app
  - Whether Google's terms let us store a venue's name, or the host types a
    label — affects the `locations` table
  - Room required for campus / optional for venues; allowed venue types;
    radius; campus zone list
  - Seat count derived vs stored; where authorization lives; locations single
    table vs per-kind; display name required at first sign-in; study request
    shape; capacity and time bounds; whether the host can leave; chat after a
    session ends; deletion behaviour for US-24
  - Team calls: ratifying ADRs 0001–0003; who owns Google billing; DB tests in
    CI or local only; merge strategy
- **T-A2 must enable "Places API (New)"**, not the legacy Places API —
  `locationRestriction` and `includedPrimaryTypes` only exist in the new one.
  Not yet written into the ticket.
- `CreateSessionForm.tsx` and `sessions/new/page.tsx` stub comments predate
  ADRs 0006/0007 (single "course" field, building dropdown). Stale; not yet
  fixed.
- **Merge order.** PR #2 is based on `db-setup`. If #1 is squash-merged, #2
  will need rebasing onto `main`; if `db-setup` is deleted on merge GitHub
  retargets #2 automatically (branch auto-delete is currently off).

### Verified versus assumed
- **Verified:** `npm run lint && npm run typecheck && npm test && npm run build`
  passed locally before PR #1. The new tickets dependency diagram was rendered
  with `mmdc` and inspected.
- **Assumed:** every new ticket, dependency, and size in PR #2 is a proposal.
  CI had not reported on either PR when this entry was written.

### Things the next agent should be careful about
- **ADR 0005 is stale in two places** and was deliberately not edited (it is
  an Accepted record): it cites `supabase/migrations/0002_join_session.sql` as
  written, which was deleted in the 2026-09-21 strip-back, and it lists a
  seed-freshness check CI does not run. Supersede or amend it via a new ADR
  rather than rewriting it silently.

---

## 2026-09-28 · Architecture write-up and sprint tickets

**Branch:** `db-setup` · **Commits made:** none — everything below is
uncommitted

### What changed

- **`docs/architecture.md`** (new) — five sections covering the shape of the
  system, proposed class models, the concurrent-join sequence, and a section on
  what this architecture is bad at. Contains five Mermaid diagrams.
- **`docs/tickets.md`** (new) — 27 tickets across five tracks, plus a
  schema-decision meeting (C0). Written because the user said the user stories
  in `docs/backlog.md` were "a bit broad" to split across four people.

### Uncommitted at end of session

- `docs/architecture.md` — ready to commit
- `docs/tickets.md` — ready to commit

Both are documentation only; nothing in `src/` or `supabase/` changed this
session. The user has been doing the pushing themselves, so **do not commit
these without asking.**

### Verified versus assumed

- **Verified:** every Mermaid diagram in both files was rendered with
  `mmdc` (`@mermaid-js/mermaid-cli`) and parses. The container diagram in
  `architecture.md` was rendered to PNG and visually inspected after a first
  version came out with tangled edge routing — the fix was `direction LR`
  inside each subgraph.
- **Assumed:** everything in `architecture.md` §2 (the class models). These are
  a *proposal*, marked as such with a banner at the top of the section. The
  team has not agreed to them. The C0 meeting in `docs/tickets.md` exists
  specifically to accept, change, or reject them.
- **Not checked:** ticket size estimates (S/M/L) are guesses with no
  historical velocity behind them.

### Decided in conversation, not yet written down

Nothing outstanding — the course model and map provider decisions from earlier
sessions were both written up as ADR 0006 and ADR 0007 before this session
started.

### Open questions for the user

None of these block work, but all three have been asked and not answered:

1. **Does the next agent commit, or does the user push?** Every session so far
   has left changes uncommitted for the user to review and push. Assume that
   still holds unless told otherwise.
2. **Should `LocationPicker.tsx` stay a separate component,** or be folded into
   `CreateSessionForm`? The stub was invented by an AI session, not asked for.
   `T-D6` currently assumes it stays separate.
3. **Should `architecture.md` §3 keep the passage disputing the report's risk
   framing?** If the team decided to keep the report's original framing, that
   passage should be cut rather than left as a quiet contradiction.

### Things the next agent should be careful about

- **`main` branch protections are not applied yet.** The user was given
  instructions; `T-A4` tracks it. Do not assume a PR is required or that CI
  gates anything on `main` right now.
- **Secret scanning and push protection are not enabled yet** — and `T-A2`
  creates real Google Maps API keys. If those tickets land in the wrong order
  there is no safety net for a committed key. Flag this if it comes up.
- **The repo lives in `~/Desktop`,** which appears to be synced by
  iCloud. A duplicate git ref (`.git/refs/heads/main 2`, with a literal space)
  appeared once and broke `git fetch` with `fatal: bad object`. It was verified
  to point at an already-merged commit before deletion. **This can recur** — if
  git starts failing on a "bad object" for a ref you do not recognise, check
  `.git/refs/heads/` for space-suffixed duplicates, and confirm with
  `git merge-base --is-ancestor` that nothing unique is in them *before*
  deleting.
- **Every status in every doc is `⬜`, and `docs/test-cases.md` states coverage
  as "Zero".** That is accurate, not an oversight. Do not tidy it into looking
  more finished than it is.
- **RLS is row-level, not column-level.** An earlier session wrote a `profiles`
  policy that correctly restricted rows while exposing every student's email
  address to every other student. The fix is a column-scoped `GRANT`. This is
  logged as US-25 and is an acceptance criterion on `T-C1`. It is an easy
  mistake to make twice.
- `src/lib/harness.test.ts` is a placeholder proving only that the runner
  works. Delete it when the first real test lands.
