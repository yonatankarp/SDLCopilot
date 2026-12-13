# Spec: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue6wo-a634` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The checks step uses treeOf to decide whether a fix round changed any files. If a fix changes a file by the same number of bytes, soon enough after the agent's git index was written, treeOf can miss it. The step then wrongly stops the fix rounds with "No file changed". The same race makes the `treeOf: changes with tracked and new files…` test fail now and then at "an edit counts", which cost ticket #67 a wasted check-fix round. The current code already keeps the copied index's original timestamps, which is the fix issue #73 suggests. But nothing proves that this closes the race: the review of the ticket that brought it in flagged it as untested.

## Requirements
R1. treeOf returns a different tree id whenever the content of a tracked or new (untracked, not ignored) file in the worktree has changed since the last call. This holds even when the new content has the same size as the old, and when the edit lands within the same filesystem timestamp that the agent's index recorded for that file, or the same one at which the index itself was written.
R2. treeOf keeps its head start: it still starts from a copy of the worktree's real index, so it rehashes only files that may have changed. It must not fall back to rehashing every file on each call, and it must not force a full refresh of every entry.
R3. The copy treeOf works on carries the real index's original modification time, not the time of the copy, so git's racy-clean protection still applies to entries recorded close to when the index was written.
R4. treeOf never modifies the worktree's real index or its timestamps. The agent's `git status` output is the same before and after a call.
R5. Existing treeOf behavior stays the same:
- ignored files don't affect the id;
- a new untracked file changes it;
- calling it on something that is not a git repo returns undefined;
- with no real index present (e.g. a fresh repo with no commits staged), it still returns a tree id built from scratch;
- its temporary files are removed whether it succeeds or fails.
R6. A deterministic automated test covers R1's hardest case on every run, with no timing luck: a same-size edit to a tracked file whose modification time matches the real index's time must change the tree id.
R7. The existing `treeOf: changes with tracked and new files…` test passes reliably.

## Acceptance criteria
AC1. Given a repo whose committed `math.js` contains `export const add = (a, b) => a - b;\n`, when `math.js` is rewritten as `export const add = (a, b) => a + b;\n` (same size) and its modification time is set equal to the real index file's modification time, then treeOf returns a different id than it did before the edit. This test passes on every run.
AC2. Given the same repo, when the real index file's modification time is read before and after a treeOf call, then the two times are equal. `git status --porcelain` output is also unchanged by the call.
AC3. Running `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done` prints nothing: no failures in 200 runs.
AC4. In the existing treeOf test, all of these still hold: the id is unchanged after adding a file under an ignored `node_modules/`; the id changes after adding `new.test.js`; `git status --porcelain` shows only `?? new.test.js`; and the result is undefined for a non-repo path.
AC5. Given a worktree whose real index does not exist, when treeOf is called, then it returns a tree id (not undefined) and leaves no temporary directory behind.
AC6. The rest of the checks test suite passes, including "a fix round that changes no files stops the rounds". A fix round that changes no files is still detected as unchanged.

## Non-goals
- Detecting edits that keep both the size and the exact cached modification time of a file the index recorded well before the index itself was written (e.g. tools that restore old mtimes on purpose). Covering that would mean dropping the head start or refreshing every entry, which was declined.
- Forcing a full index refresh (e.g. `--really-refresh`) or rehashing every file on each call.
- Changing the fix-round stop logic, the "No file changed" message, or how check results are recorded.
- Speed work on treeOf beyond keeping the existing head start.

## Open questions
None
