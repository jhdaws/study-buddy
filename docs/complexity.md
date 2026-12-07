# Complexity: the five most complex functions (D12, #165)

Measured on 2026-12-07 at `main` `ee509ad` (v1.0.2, after the rollback drill),
with ESLint's `complexity` rule
(cyclomatic complexity: 1, plus one for every `if`, loop, `case`, `catch`,
`&&`, `||`, `??` and `?:`). Re-run it with:

```bash
npm run complexity        # the top 5
npm run complexity -- 15  # the top 15
```

`scripts/complexity.mjs` switches the rule on for that run only, at a
threshold of 0 so every function reports a score. It covers every file in
`src/` except the tests and the generated `database.types.ts`.

**Overall:** 638 functions, with a mean complexity of **3.1**. 28 are above
10, McCabe's original suggested limit, and 10 are above 20, the threshold
ESLint's rule uses by default. (The first measurement, on 2026-11-28 at
`0e53f9d`, found 581 functions, mean 3.0, 25 above 10 and 6 above 20.)

## The five most complex functions

| # | Function | Complexity | Where | Branch coverage of its file |
| --- | --- | --- | --- | --- |
| 1 | `PlacesPicker` | **41** | `src/components/PlacesPicker.tsx:82` | 93% |
| 2 | `SessionBrowser` | 31 | `src/components/SessionBrowser.tsx:154` | 94% |
| 3 | `CreateSessionForm` | 26 | `src/components/CreateSessionForm.tsx:122` | 89% |
| 4 | `CourseBox` | 25 | `src/components/CourseBox.tsx:70` | 79% |
| 5 | `CodeStep` | 22 | `src/components/SignInForm.tsx:352` | 90% |

Coverage is from `npm run test:coverage` on the same commit (whole of `src/`:
88% of branches, 90% of lines).

All five are React components. That inflates their scores: each
`{error && <p>…</p>}` and `cond ? a : b` in the markup counts as a branch.
The ranking is still a fair pointer, though. All of them are forms,
comboboxes or the list with its filters, which hold the most state of
anything in the app.

What changed since 2026-11-28: `SessionBrowser` grew with the course filter
and the Near me chip (US-12, #204); `CourseBox` replaced `CourseNumberInput`
(#199); `CreateSessionForm` dropped from 30 to 26 when the department and
number fields became one course box; `saveProfile` dropped from 22 to 21.

## Without the components

The same measurement over `.ts` files only, which is the logic without the markup:

| # | Function | Complexity | Where |
| --- | --- | --- | --- |
| 1 | `saveProfile` | 21 | `src/app/profile/actions.ts:55` |
| 2 | `formatLogLine` | 15 | `src/lib/log.ts:61` |
| 3 | `parseAutocompleteResponse` | 13 | `src/lib/place-search.ts:145` |
| 4 | `createSession` | 12 | `src/app/sessions/actions.ts:64` |
| 5 | `scrubEvent` | 12 | `src/lib/monitoring.ts:81` |

## What we make of it

- **`PlacesPicker` (41)** is a combobox and a state machine in one function.
  It handles typed text, a debounced Google search that can be cancelled, a
  keyboard-driven listbox, the chosen place, and a map pin. A `usePlaceSearch()`
  hook for the search and a separate listbox component would each be small
  enough to test alone. It has no test file of its own: its 93% comes from
  `CreateSessionForm`'s tests. Of the five, it is the riskiest to change.
- **`SessionBrowser` (31)** is the session list: search, the course and
  "today" chips, list or map, and since US-12 the Near me sort. Each chip adds
  branches. It has its own test file (`SessionBrowser.test.tsx`) and 94% of
  its branches are covered. Moving the filtering into a pure function in
  `src/lib/` would make most of it unit-testable without rendering.
- **`saveProfile` (21)** is the most complex piece of server logic. It is
  five sequential database steps, each with its own failure path, which is
  why it scores high. It is also 97% branch-covered, and the database tests
  check its rules. Splitting it into one function per step would lower the
  number without making the code easier to follow, so we leave it.
- **`CourseBox` (25, 79% of branches)** is now the least tested of the five.
  It replaced `CourseNumberInput` (#199). It has no test file of its own: its
  states (debounce, cancel, no match, failed search, keyboard pick) are tested
  through `CreateSessionForm.test.tsx` and `ProfileForm.test.tsx`. A test
  file of its own is the first thing to add after the release.
- **`CreateSessionForm` and `CodeStep`** mostly score for their markup: one
  conditional per field error and per pending state.

Nothing here blocks the release. The mean is low (3.1), and the complex
functions are the ones with the most tests around them, apart from the two
comboboxes.
