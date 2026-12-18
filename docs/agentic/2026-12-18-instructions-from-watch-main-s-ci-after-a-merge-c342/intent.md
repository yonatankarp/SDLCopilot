# Intent: Instructions from: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxt4p7if-c342` |
| Created | 2026-12-18 15:14:00 UTC |
| Branch | `agent/instructions-from-watch-main-s-ci-after-a-merge-c342` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet, security: strong (high), opus |

### 1. CLAUDE.md (append)

Reviewers repeatedly blocked tests that covered only part of a plan-named acceptance criterion.

Add:

```
## Tests
- When the plan or spec names a test or acceptance criterion, the test must check every part of it. Check both branches of an "or" (for example, comment runs and CI-fix runs). Check each "no X" claim directly (for example, no ticket and no pause).
```

Evidence:

- review round 1 finding 2: AC9 test covers only CI-fix runs, not comment runs
- review round 1 finding 3: AC5 test doesn't check that no pause starts
- review round 1 finding 7: Only the CI-fix run is checked; no review-comment case

### 2. CLAUDE.md (append)

A new test file duplicated about 180 lines of fixtures, which will drift when the fake gh changes.

Add:

```
- Add new tests to the existing test file for the feature (for example test/features/ship/ship.test.ts). Do not copy its setup helpers and fake gh into a new file. If a helper is needed in two files, share it.
```

Evidence:

- review round 2 finding 1: ship-pause.test.ts repeats setup(), agent(), opened(), labMerged(), redBase()... about 180 lines... The three new tests could go into ship.test.ts

From ticket `t-mxsvctcw-5782`: Watch main's CI after a merge
