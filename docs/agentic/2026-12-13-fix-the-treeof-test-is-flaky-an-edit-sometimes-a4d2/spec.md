# Spec: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue5hj-a4d2` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The checks step uses `treeOf` to fingerprint a worktree's files. When a fix round leaves the fingerprint unchanged, the rounds stop with "No file changed". If a file is rewritten with content of the same size within the same timestamp git recorded for it, `treeOf` can miss the change. Its test (`treeOf: changes with tracked and new files…`, assertion "an edit counts") fails intermittently because of this, and ticket #67 lost a fix round to it. In real use, the same miss can wrongly stop fix rounds after a genuine fix.

The code already preserves the real index's timestamps on the throwaway copy (added during ticket f70c). Nobody has shown that this fixes the problem, so this spec treats it as unproven.

## Requirements
R1. `treeOf` returns a different tree id whenever any non-ignored file's content has changed since the previous call. This holds even when the new content has the same byte size as the old content, and even when the edit lands within the same filesystem timestamp (to the granularity git compares) that the index recorded for that file.

R2. `treeOf` keeps its existing behavior otherwise:
- the same files give the same id;
- new untracked, non-ignored files change the id;
- ignored files do not change the id;
- the agent's real index and `git status` output are left untouched;
- it returns undefined when the directory is not a git repo.

R3. `treeOf` keeps the head start from the real index (so git rehashes only files whose stat data is unreliable or changed), as long as R1 can be met that way. Dropping the head start is allowed only if no head-start approach meets R1 reliably. If it is dropped, the implementation must say why.

R4. If the existing timestamp-preserving approach meets R1 under the deterministic test in R5, it may stay as the fix. If it does not, it must be replaced or supplemented (for example by forcing a refresh of racy entries) until R1 holds.

R5. A regression test makes the race happen on every run instead of by chance: a tracked file is rewritten with same-size, different content so that its timestamp equals the one recorded in the index (and, if relevant, the index file's own timestamp). The test then asserts that `treeOf` returns a new id. The test must fail against a `treeOf` that copies the index without handling racy entries (that is, it proves the bug), and pass with the fix.

R6. The existing `treeOf` test passes reliably with no retries and no added sleeps or delays used to dodge the race.

R7. Neither the fix nor the test changes how the checks step uses the tree id ("no file changed since the last failing check" stops fix rounds). The detection simply becomes trustworthy.

## Acceptance criteria
AC1. Given a repo whose `math.js` is committed and indexed, when `math.js` is rewritten from `a - b` to `a + b` (same size) with its mtime set to exactly the mtime recorded in the index, then `treeOf` returns an id different from the one before the edit. (R1, R5)

AC2. When the R5 test runs against a version of `treeOf` that copies the index without preserving or refreshing anything, it fails. With the fix it passes. The implementer reports both results. (R5)

AC3. `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done` prints nothing. (R6)

AC4. The existing assertions still hold, in this order:
- the id is 40–64 hex characters;
- adding `node_modules/x.js` leaves the id unchanged;
- adding `new.test.js` changes it;
- `git status --porcelain` shows only `?? new.test.js`;
- editing `math.js` changes the id;
- a non-repo path gives undefined. (R2)

AC5. `treeOf` still starts from a copy of the real index, unless the implementation documents why no head-start approach satisfies AC1 to AC3. (R3)

AC6. The existing test "a fix round that changes no files stops the rounds" and the rest of the checks suite pass unchanged. (R7)

## Non-goals
- Changing the fix-round stop logic, its message, or `maxFixRounds`.
- Speeding up `treeOf` beyond keeping the current head start.
- Fixing other flaky tests.
- Supporting git configurations beyond the defaults the lab already uses (for example fsmonitor or split index).

## Open questions
None
