# Review: Fix: A conflicted base-branch merge is left in the worktree when the PR run cap is reached

| | |
|---|---|
| Ticket | `t-mxlud4vm-88c3` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:11:50 UTC · strong (high), opus

The change does what the spec and plan ask, and I found no problems. In `updateBranch`, when a merge conflicts and the ticket has no runs left, the lab now undoes the merge through the new `abortMerge` hook and posts a card that is not marked as a run. The card names the base branch, the conflicted files and their count, and the run limit. If the undo fails, a different card says the merge is still in progress. With runs left, and for a merge that fails without conflicted files, behaviour is unchanged. The only change outside the plan is that `ShipSettings` and `shipping()` in `index.ts` now accept `abortMerge` too. That is needed for the test setup the plan describes, which passes `abortMerge` into `shipping(...)`. All three planned tests are there and check what the plan says they should.

### Acceptance criteria

- ✓ **AC1**: ship.ts updateBranch: the `!runsLeft(t)` branch calls `abortMerge(t.worktree)` and then `setStatus(pr_needs_you)`. The default `abortMerge` runs `labGit(worktree)("merge","--abort")`. The test "a conflict with no runs left: the lab undoes the merge, then waits for you" checks the status, that there is no MERGE_HEAD, an empty `git status --porcelain`, that HEAD is unchanged, and that math.js has no conflict markers.
- ✓ **AC2**: The card text is `Merging ${base} conflicted in ${n} (${list}); the lab undid the merge, so the branch is as it was. ${waitsForYou()}`. The same test matches "Merging main conflicted in 1 file (`math.js`); the lab undid the merge" and the run-limit sentence.
- ✓ **AC3**: The card is written with `note(t, …, { watch: "conflict" })`: it has no `run: true` and nothing is enqueued. The test checks that `card.meta.run` is falsy and that `runs(s)` and `a.prompts.length` are unchanged.
- ✓ **AC4**: The test "after the lab undid a conflicted merge, your reply runs on a clean branch; …" sends a reply and waits for pr_open. It checks there is no "Conflict markers are left" error and that the reply's prompt doesn't mention the merge. It then polls again and checks that the new prompt names `main` and `math.js`, that the last run card says "the agent resolves it", and that a merge commit with 2 parents was pushed.
- ✓ **AC5**: The `catch (e)` branch writes a card saying "…and the lab could not undo the merge (msg): it is still in progress in the worktree. …" and sets `pr_needs_you`. The test "…whose merge can't be undone says it is still in progress" uses a failing `abortMerge` and checks the card text, that MERGE_HEAD is still there, and that no prompt was sent.
- ✓ **AC6**: With runs left, the `run(t, conflictPrompt(...), "resolve conflicts", …)` call is unchanged. This is covered by the existing "a conflict with main: the agent resolves the files…" test and by the second half of the AC4 test.
- ✓ **AC7**: `watch()` returns early through `still()` when the status isn't pr_open. The AC1 test polls a second time and checks that HEAD, MERGE_HEAD, the status, the run count and the prompt count are all unchanged.

### Planned tests

- ✓ **setup(opts) abortMerge option + merging/capped helpers**: test/features/ship/ship.test.ts: `setup` accepts `abortMerge` and passes it to `shipping(...)`. The `merging` and `capped` helpers are written as the plan describes.
- ✓ **a conflict with no runs left: the lab undoes the merge, then waits for you**: In ship.test.ts, with every assertion the plan lists, including the second poll for AC7.
- ✓ **after the lab undid a conflicted merge, your reply runs on a clean branch; the next poll merges again and the agent resolves it**: In ship.test.ts: it sends the reply, waits for the status to leave pr_needs_you, makes the planned assertions, polls again, checks the conflict prompt and the run card, and checks that a merge commit was pushed.
- ✓ **a conflict with no runs left whose merge can't be undone says it is still in progress**: In ship.test.ts: it uses an `abortMerge` that throws "index.lock exists", then checks the card text, that MERGE_HEAD is still there, and that the prompt count is unchanged.
- ✓ **existing tests unchanged (conflict with main; maxPrRuns)**: The diff doesn't change either test. In `run()`, the text now comes from `waitsForYou()` but reads exactly the same.

No findings.
