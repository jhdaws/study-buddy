# Changelog

What changed for students in each version of Study Buddy. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and versions follow
[Semantic Versioning](https://semver.org/). Story IDs (`US-nn`) are the ones
in [`docs/backlog.md`](./docs/backlog.md); the pull request numbers link each
line to its change.

Versions before 1.0.0 were never released under a number: they are given one
here, after the fact, for the end of each sprint, so the history reads in
order. Only Sprint 3's has a git tag (`sprint3`). From 1.0.0 on, every
version is a `v*` tag that `deploy.yml` deployed (`docs/ops/RUNBOOK.md`).

## [Unreleased]

### Fixed

- Keyboard focus stays in place when cancelling a session is confirmed or
  backed out of, and when the Request a session form opens and closes
  (BUG-34).
- "Host a … session" on an empty course filter, and "Host one" on Home, fill
  in the course (BUG-35).
- The sign-out sheet says to sign back in with your password, not a new code
  (BUG-36).
- "Forgot your password?" no longer opens showing an error from an earlier
  attempt (BUG-37).
- The Host a session form counts the course box once in "Check the N fields
  marked above" (BUG-38).

## [1.0.2] - 2026-12-07

Fix-forward after the Sprint 5 rollback drill (V8, #154). Same as 1.0.1
without the deliberate failure.

### Fixed

- Removed `GET /rollback-drill`, which always answered HTTP 500 for the
  drill (#154, #206).

## [1.0.1] - 2026-12-07

Deliberately broken for the Sprint 5 rollback drill (V8, #154). Roll back to
v1.0.0; do not leave this version on production.

### Added

- A host can allow a removed student back into their session: removed
  students are listed under "Removed" with an "Allow back" button, and
  allowing someone back lets them join again (US-13, #195).
- A **Near me** chip on the session list: tap it, allow your browser to share
  your location, and sessions are listed nearest first with how far each is
  ("250 m", "0.6 mi"). Tap it again to go back to the day order. It works with
  search and the other chips, and your location stays on your device: it is
  never sent to the server or saved (US-12, #160).

### Changed

- Visiting `/rollback-drill` always answered HTTP 500, so the uptime check could
  detect this release. Removed in 1.0.2 (#154).

### Fixed

- The production deploy's health check waits for the alias to move before it
  reads `/api/health` (BUG-31, #203).

## [1.0.0] - 2026-12-06

The first numbered release, and the one we present on 8 December 2026. It
is everything from Sprint 5. `package.json` said `1.0.0-rc1` from the freeze
plan until this release; the commit before the version bump (`c14625d`) is
the feature-freeze commit.

### Added

- Hosts can remove a disruptive attendee from their session (US-13, #188).
- A reminder 30 minutes before a session you joined (US-10, #193).
- Report an inappropriate chat message (US-18, second half, #184).
- The course box knows the whole Vanderbilt catalogue: pick from the real
  departments and courses instead of typing a department and number
  separately (US-02, #199, #200).
- The app can be run locally with one command, `docker compose up`, and every
  merge builds a container image (#172).
- A health check at `/api/health` that reports the version, the commit and
  whether the database answers (#182).

### Changed

- One dark theme across the whole app, matching the sign-in page (#201).
- Map pin popups are readable: the session's details no longer draw
  white-on-white (BUG-28, #197).
- New versions reach students through a staging copy first, and only after
  automatic checks there pass and a teammate approves (#149, #177, #191).
- Behind the scenes: structured logs with a request ID (#183), error tracking
  and an uptime check (#185).

### Fixed

- Under `docker compose up`, session chat and the live roster now reach the
  database, and creating a session works without a Google key (BUG-24,
  BUG-25, #188). The container image no longer ships source maps (BUG-26,
  #188).
- Courses from the catalogue now exist on staging and production, not only
  locally (BUG-30, #200).

## [0.3.0] - 2026-11-12

End of Sprint 4.

### Added

- Sign in with a password after the first emailed code (US-01, #82), with
  separate "New here?" and "Forgot your password?" buttons (BUG-22, #141).
- A map of open sessions beside the list (US-03, #95).
- Real places from Google when creating a session, kept to campus (US-02,
  #96).
- Edit or cancel a session you host; attendees see the change (US-09, #123).
- Study requests: post that you want a session for a course, and see who
  else does (US-16, #124).
- Filter sessions by course (US-06, #125).
- Academic profile: major, minor, year and current courses (US-11, #130).
- Delete your account and your data (US-24, #131).
- Report another student (US-18, first half: reporting a user, #132).
- Repeat a session weekly (US-20, #137).
- "New in your courses": see sessions created for courses you take (US-17,
  #138).
- Block another student: you stop seeing each other's sessions and they
  cannot join yours (US-22, #139).
- Chat inside a session, for everyone attending (US-05, #140).
- A Home page about you: your upcoming and past sessions (US-03, US-15,
  #141).
- The session roster updates live as people join and leave (US-23, #85).

### Changed

- Sign-in emails carry a six-digit code instead of a link, and it expires
  after 10 minutes (US-01, #94, #102, #141).
- A device left signed in is signed out after 7 days without use (US-21,
  #103).

### Security

- Security headers on every page, rate limits on adding courses and on place
  lookups, and a security log of failed sign-ins and refused actions (#129).

## [0.2.0] - 2026-10-19

End of Sprint 3 (tag `sprint3`).

### Added

- Sign in with a Vanderbilt email address only (US-01, #33, #75).
- Create a study session with course, topic, place, room, time and number of
  seats (US-02, #31, #74).
- A list of open sessions (US-03, #76).
- Join a session in one tap, and leave it to free your seat; full sessions
  say so and refuse new joins (US-04, US-07, US-08, #73).
- A page for each session showing who is attending (US-23, #80).
- Download a session as a calendar file (`.ics`) for Google, Apple or
  Outlook (US-19, #45).
- A calmer, mobile-first look (#42, #55).

## [0.1.0] - 2026-09-29

End of Sprint 2: the project skeleton, database schema and starter course
data (#1–#6, #26–#29). Nothing a student could use yet.

[Unreleased]: https://github.com/jhdaws/study-buddy/compare/v1.0.2...HEAD
[1.0.2]: https://github.com/jhdaws/study-buddy/compare/v1.0.1...v1.0.2
[1.0.1]: https://github.com/jhdaws/study-buddy/compare/v1.0.0...v1.0.1
[1.0.0]: https://github.com/jhdaws/study-buddy/compare/3d3e100...v1.0.0
[0.3.0]: https://github.com/jhdaws/study-buddy/compare/sprint3...3d3e100
[0.2.0]: https://github.com/jhdaws/study-buddy/tree/sprint3
[0.1.0]: https://github.com/jhdaws/study-buddy/tree/9781ea3
