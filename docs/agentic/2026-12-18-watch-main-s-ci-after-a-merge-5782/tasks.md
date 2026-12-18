# Tasks: Watch main's CI after a merge

Progress: 2 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Pure helpers for commit CI and the failure ticket | done | 275e0e5 | passed |
| 2 | Record lab merges and watch their base CI | done | 24e4c89 | passed |
| 3 | Pause lab merges while the base branch is red | in progress | - | - |
| 4 | Document the watch, the pause and MAIN_CI_WATCH_MIN | pending | - | - |

## Notes

### Item 1: Pure helpers for commit CI and the failure ticket

I added the four pure helpers to `src/features/ship/watch.ts` and a new `test/features/ship/watch.test.ts`. `npm run check` (`tsc`) and the four new tests pass. I didn't commit anything. The sandbox blocked an outbound request to registry.npmjs.org during the run, but the check and tests still compl…

## Decided without you
- A `Before` check that exists but hasn't finished returns "unknown", since the plan only defines failed and ok.
- A failed check with no link shows "Link: (none)" in the prompt.
- `commitChecks` treats a null `conclusion` as an empty string, so a check that is still running stays pending.

### Item 2: Record lab merges and watch their base CI

Item 2 is in: the lab now records each merge it makes itself and watches the merge commit's CI. `tsc` is clean and `ship.test.ts` passes (45 tests). I didn't commit anything. I haven't run the rest of `npm test`.

## Decided without you
- The AC13 and AC14 checks are one test, since they share the same failure flow.
- The fake `pr view` answer now always includes `mergeCommit: {oid: "m1"}` (an extra field, so existing tests are unaffected).
- If `deps.open` is missing, the watch throws, so the row stays `watching`, `last_error` is set, and the time limit still applies.
- A merge whose commit SHA can't be read is still recorded, with `merge_sha` null and `last_error` set, and `watchBase` retries it.
- A row whose repo has no GitHub origin records a `last_error` and runs out the time limit like any other error.
- When the limit passes after an error, the note uses the "didn't finish" wording followed by the last error.
- The failure ticket's link on a failed check prefers `detailsUrl` over `targetUrl`.
- In tests, `base_red` tickets use the repo path as their worktree, so a message can run them.
