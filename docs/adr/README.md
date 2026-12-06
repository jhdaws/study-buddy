# Architecture decision records

Short records of decisions that were expensive to make and would be expensive
to reverse. Each one states the context, the decision, and — importantly — what
was rejected and why.

| ADR | Status | Decision |
| --- | --- | --- |
| [0001](./0001-stack.md) | **Proposed**, partly superseded | One stack: Next.js + Supabase, no separate backend service |
| [0002](./0002-reference-data.md) | Partly superseded | Buildings and courses as hand-maintained seed data |
| [0003](./0003-authentication.md) | **Proposed** | Vanderbilt-only sign-in by emailed magic link |
| [0004](./0004-mobile-first.md) | Accepted | Mobile-first; list view before map |
| [0005](./0005-ci-in-sprint-one.md) | Accepted | CI from Sprint 1, and a corrected risk register |
| [0006](./0006-course-model.md) | Accepted, partly superseded | Courses: seeded departments, course numbers learned from use — departments now user-creatable (0008) |
| [0007](./0007-map-provider.md) | Accepted, partly superseded | Google Maps + Places — its curated campus building layer and IP-restricted server key are superseded by 0008 |
| [0008](./0008-sprint-2-schema-decisions.md) | Accepted, amended | Sprint 2 schema: RLS deny by default, derived seats, server-written Places locations, anonymised deletion, user-created departments — departments closed again by 0013 |
| [0009](./0009-auth-settings-as-code.md) | **Proposed** | Security-relevant Supabase auth settings live in `config.toml` with production's values; CI checks them against the hosted project (from the Sprint 4 security review) |
| [0010](./0010-account-deletion-secret-key.md) | **Proposed** | Account deletion (US-24) deletes the caller's own auth user with the secret key; a trigger cancels their upcoming hosted sessions in the same transaction |
| [0011](./0011-rate-limits-in-the-database.md) | Accepted | Rate limits live in the database: a trigger for direct inserts, `consume_rate_limit()` for server-only work, both per `auth.uid()` and failing closed (Sprint 4 security audit, SEC-03 and SEC-05) |
| [0012](./0012-hosting-and-release.md) | Accepted | Hosting and release: stay on Vercel + Supabase; staging is a second Supabase project and a Preview deployment; production is promoted by a `v*` tag with a teammate's approval; the Docker image is built and published in CI and used for local setup, not by Vercel (Sprint 5) |
| [0013](./0013-closed-departments.md) | **Proposed** | The Vanderbilt catalogue is imported; departments are a closed list enforced by the database; courses are still created on use, without a title; one searchable course box in every form (amends 0008 rule 8, #115) |

## On "Proposed"

0001, 0002, and 0003 were written during an AI-assisted review and have **not
been ratified by the team**. They are the reasoning on the table, not a
settled outcome:

- **0001** overrides the stack named in the submitted Requirements Analysis
  Report, and drops the FastAPI backend one team member is strongest in. That
  is a team call. Its map choice (Leaflet) has since been replaced by 0007.
- **0002** is fully superseded: courses by 0006, locations by 0007. Kept for
  the record only.
- **0003** makes assumptions about the database that the schema discussion
  (TASK-00) may change.

Ratify or overrule them as a team, then update the status here. If the report's
technical section ends up disagreeing with an accepted ADR, the report is what
needs revising.

## Writing a new one

Copy the shape of an existing file: Context, Decision, Consequences (good, bad,
and what to watch), and what you rejected. The rejected options are the part
future-you will actually want.
