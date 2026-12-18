# Tasks: Watch main's CI after a merge

Progress: 4 of 4 done

| # | Item | Status | Commit | Check |
|---|---|---|---|---|
| 1 | Pure helpers for commit CI and the failure ticket | done | 275e0e5 | passed |
| 2 | Record lab merges and watch their base CI | done | 24e4c89 | passed |
| 3 | Pause lab merges while the base branch is red | done | a377740 | passed |
| 4 | Document the watch, the pause and MAIN_CI_WATCH_MIN | done | 2fed559 | passed |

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

### Item 3: Pause lab merges while the base branch is red

Item 3 is in: the lab now holds its own merges into a repo and base branch while a failure ticket for that branch is open. `tsc` is clean and `ship.test.ts` passes (50 tests). I didn't commit anything. I haven't run the rest of `npm test`.

## Decided without you
- `poll()` only calls `checkHeads()` when a failure ticket is open. Calling it every time added an await that broke an existing test about a follow-up starting during a poll.
- A failure ticket that can't be found counts as closed, so it doesn't hold merges.
- The pause tests insert a failed `ship_base_watch` row and a `base_red` ticket directly. They don't run a second PR through the failure flow, because the test harness has one PR ticket.
- A head commit that equals a failed merge's own SHA doesn't count as "later", so it can't end the pause.

### Item 4: Document the watch, the pause and MAIN_CI_WATCH_MIN

Item 4 is done: the docs now cover the CI watch, the failure ticket, the merge pause and `MAIN_CI_WATCH_MIN`. I didn't run `npm run check && npm test`, as you said the server would. I didn't commit anything.

## Decided without you
- The guide says the failure ticket's own fix PR can still merge during the pause, as the plan does.
- I put the pause in a "### Merge pause" subsection under "After the lab merges" rather than a separate top-level section.
