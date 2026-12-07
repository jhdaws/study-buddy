# Release checklist: v1.0.0-rc1 and v1.0.0

The two Sprint 5 releases (V9, #155), step by step. How the pipeline works is
in [`RUNBOOK.md`](./RUNBOOK.md); this is only the order of things.
`package.json` said `1.0.0-rc1` up to the freeze commit (`c14625d`), and
`1.0.0` from the version-bump pull request on (2026-12-06), when Jack moved
production up from Tue 12/8 to the day of the freeze.

## v1.0.0-rc1: feature freeze, Sun 12/6

A pre-release tag goes through the release gate and stops there: it marks
the freeze commit as checked on staging and deploys nothing to production.

**1. Everything for the freeze has merged.** Check each on GitHub (PR numbers as of 2026-11-30; re-check the [open PRs](https://github.com/jhdaws/study-buddy/pulls) on the day):

| Ticket | Issue | PR |
| --- | --- | --- |
| V3 staging and production | #149 | #177 (merged 11/30) |
| V4 smoke tests | #150 | #191 |
| V5 `/api/health` | #151 | #182 (merged 11/29) |
| V6 structured logs | #152 | #183 |
| V7 Sentry and uptime check | #153 | #185 |
| P5 US-18 report a chat message | #156 | #184 |
| S11 US-13 remove an attendee | #157 | #188 |
| N2 US-10 reminder | #158 | *(none yet)* |
| D9 runbook | #162 | #178 (merged 11/30) |
| D12 complexity | #165 | #186 |
| V9 CHANGELOG | #155 | #179 |
| BUG-24 to BUG-26 (compose and image) | *(fixed with S11)* | #188 |

**2. Close the changelog in a pull request.** In `CHANGELOG.md`, rename
`[Unreleased]` to `[1.0.0-rc1] - 2026-12-06`, list what merged since this
file was written, add an empty `[Unreleased]` above it, and fix the links at
the bottom. Merge it.

**3. Wait for that commit's staging run.** Actions → Deploy → the run for the
merge commit. It must end with a green **staging smoke** status.

**4. Tag it** (any teammate; the commit is the one from step 3):

```bash
git fetch origin
git tag -a v1.0.0-rc1 -m "v1.0.0-rc1: feature freeze" <merge-commit-sha>
git push origin v1.0.0-rc1
```

Actions → Deploy → the tag's run: `release-gate` green, `production`
skipped. That run is the checkpoint's evidence.

## v1.0.0: production, Tue 12/8

1. ~~A pull request that sets `"version": "1.0.0"`…~~ Done (#202),
   changelog dated 2026-12-06.
2. ~~Merge, wait for green staging smoke.~~ Done.
3. ~~Tag `v1.0.0` and push.~~ Done (`b750dbf`).
4. ~~Teammate approves production.~~ Done (`jhdaws`).
5. Check production (RUNBOOK), then **publish the GitHub Release** from
   [`v1.0.0-github-release.md`](./v1.0.0-github-release.md) (this step is
   still open for Checkpoint 4):

   ```bash
   gh release create v1.0.0 --title "v1.0.0" \
     --notes-file docs/ops/v1.0.0-github-release.md
   ```

   Strip the HTML comment at the top of that file before publishing, or
   paste from the “Study Buddy 1.0.0” heading downward. Not a pre-release.

The rollback drill (V8) was run afterward as `v1.0.1` (rolled back), then
fix-forward `v1.0.2`.
