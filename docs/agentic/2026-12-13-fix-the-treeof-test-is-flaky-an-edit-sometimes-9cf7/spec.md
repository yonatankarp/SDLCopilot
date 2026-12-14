# Spec: Fix: The treeOf test is flaky: an edit sometimes doesn't change the tree

| | |
|---|---|
| Ticket | `t-mxlue2h4-9cf7` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The worktree fingerprint (the tree id the checks step records after each check, also called `treeOf`) is meant to change whenever a tracked or new file changes. Its test fails now and then at "an edit counts". That cost ticket #67 a fix round: the fix agent re-ran the test 6 times and changed nothing. The same race can hurt real tickets. If a fix changes a file by the same number of bytes soon after git's index was written, the fingerprint can stay the same. The "No file changed since the last failing check" guard then stops the fix rounds by mistake.

Note on the current code: it already keeps the real index's timestamps on the throwaway copy, so git's "racily clean" check still applies. That change came in unrelated work, and review flagged it as having no test. Nothing proves the race is closed yet. This ticket makes the guarantee explicit and covers it with a test that hits the race every time.

## Requirements
R1. The fingerprint changes whenever a tracked file's content changes. This holds even when the new content is the same size as the old, and when the edit lands in the same second (the same timestamp granularity git uses) as the last write of the real index.

R2. The fingerprint still changes when a new file is added that isn't ignored. It stays the same when only ignored files change. Same files give the same fingerprint, every time.

R3. Computing the fingerprint never changes the worktree's real git index: not its content, not its timestamps. `git status` afterwards gives the same result as before.

R4. The head start stays: the fingerprint keeps starting from the real index, so only files whose cached stat information doesn't match get re-read. On a big repo where few files changed, the cost must stay about the same as today. Dropping the head start is not allowed by this ticket.

R5. If the worktree has no real index yet (for example a repo with no commits), the fingerprint is computed from scratch and still follows R1–R2.

R6. When git can't produce a fingerprint (not a repo, or git fails), the result is still "unknown", as today. An unknown fingerprint never counts as "no file changed", so it never stops fix rounds.

R7. A regression test hits the race every time, without depending on luck or timing. It sets up a same-size edit whose modification time falls in the same second as the real index's modification time, and asserts that the fingerprint changes. On the old behavior, where the copy got a fresh timestamp, this test must fail every time.

R8. The existing fingerprint test ("changes with tracked and new files, not with ignored ones or the agent's index") keeps all its assertions and passes reliably.

## Acceptance criteria
AC1. Given a repo whose committed `math.js` contains `a - b`, when `math.js` is rewritten to `a + b` (same size) and its modification time is set to the same second as the real index's modification time, then the fingerprint after the edit differs from the one before.

AC2. Given the same setup as AC1, but the copied index gets a fresh timestamp (the old behavior), then the test from AC1 fails. This shows the test really exercises the race. Checking this once during implementation is enough; it doesn't need to stay in the suite.

AC3. Given a repo, when only a file under an ignored directory (`node_modules/`) is added, then the fingerprint is unchanged. When a new untracked, non-ignored file is added, then it changes.

AC4. Given a repo with one untracked file, when the fingerprint is computed, then `git status --porcelain` afterwards gives exactly the same result as before. The real index file's content and modification time are also unchanged.

AC5. Given a freshly initialised repo with no commits and no index, when a file is written, then a fingerprint is returned. Writing a different file of the same size changes it.

AC6. Given a path that isn't a git repo, the fingerprint is unknown. In the checks step, a failing check with an unknown fingerprint never triggers the "No file changed since the last failing check" stop.

AC7. `for i in $(seq 1 200); do node --test test/features/checks/checks.test.ts 2>&1 | grep -E "^ℹ fail [1-9]"; done` prints nothing, meaning all 200 runs pass.

AC8. On a repo where nothing changed since the index was written, computing the fingerprint doesn't re-read every tracked file. The head start is still in use, as it is today.

## Non-goals
- Changing when or why the checks step stops fix rounds, beyond making the fingerprint correct.
- Changing the fingerprint's scope (which files count, how ignored files are treated) or its format.
- Fixing other flaky tests, or flakiness elsewhere in the checks step.
- Supporting filesystems whose timestamps are coarser than one second.

## Open questions
None
