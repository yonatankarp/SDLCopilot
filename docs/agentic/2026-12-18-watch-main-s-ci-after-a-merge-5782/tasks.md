# Tasks: Watch main's CI after a merge

Progress: 1 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Pure helpers for commit CI and the failure ticket | done | 275e0e5 | passed |
| 2 | Record lab merges and watch their base CI | in progress | - | - |
| 3 | Pause lab merges while the base branch is red | pending | - | - |
| 4 | Document the watch, the pause and MAIN_CI_WATCH_MIN | pending | - | - |

## Notes

### Item 1: Pure helpers for commit CI and the failure ticket

I added the four pure helpers to `src/features/ship/watch.ts` and a new `test/features/ship/watch.test.ts`. `npm run check` (`tsc`) and the four new tests pass. I didn't commit anything. The sandbox blocked an outbound request to registry.npmjs.org during the run, but the check and tests still compl…

## Decided without you
- A `Before` check that exists but hasn't finished returns "unknown", since the plan only defines failed and ok.
- A failed check with no link shows "Link: (none)" in the prompt.
- `commitChecks` treats a null `conclusion` as an empty string, so a check that is still running stays pending.
