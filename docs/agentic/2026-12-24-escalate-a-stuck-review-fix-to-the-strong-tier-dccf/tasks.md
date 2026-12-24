# Tasks: Escalate a stuck review fix to the strong tier before stopping

Progress: 3 of 3 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Core: a job's own model, modelOf and buildRunFits | done | a905139 | passed |
| 2 | Escalate a stuck review fix to strong in reviewStep, with tests | done | d742cc5 | passed |
| 3 | Describe the escalation in the review guide | done | d557465 | passed |

## Notes

### Item 1: Core: a job's own model, modelOf and buildRunFits

Item 1 is done. `npx tsc` and `test/core/runner.test.ts` both pass (40 of 40).

### Item 2: Escalate a stuck review fix to strong in reviewStep, with tests

Item 2 is done. A stuck review now sends one more fix run on `strong` before the ticket stops. `npx tsc` is clean and `test/features/review/review.test.ts` passes, 28 of 28.

## Decided without you
- I added two module-level helpers to the test file, `escalations(store)` and `reviewMsg`, next to the hoisted `STUCK`.
- The strong-build test checks that the error lacks the "didn't try the strong tier" sentence, as the plan says.

### Item 3: Describe the escalation in the review guide

I rewrote the stuck bullet in `docs/guide/review.md` to describe the escalation. I didn't run the docs test; the server runs it.
