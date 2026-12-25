# Review: The nightly test run is red

| | |
|---|---|
| Ticket | `t-my1rgqo0-0207` |
| Rounds | 3 |

## Round 1: 2 blocking, sent back to the build

2026-12-24 16:20:31 UTC · strong (high), opus

I found no code problems. The three test edits match the plan line for line: a Windows-only skip with a stated reason on the visual-capture cancel proof, forward-slash quoted paths for the slow-git hook, and a bounded wait for the first follow-up run before the 300 ms window for a second run. No assertions are loosened and no source files change. AC4 is the one open item: it needs a manual `test` workflow run on GitHub, and I can't see one here.

### Acceptance criteria

- ✓ **AC1**: test/core/sandbox.test.ts:122 now has `{ skip: sbx.skip || (win && "the visual check isn't supported on Windows, and this proof needs POSIX process groups and SIGTERM") }`. The body is unchanged, `win` comes from test/sandbox.ts, and the pattern matches line 92. On Linux and macOS skip is `sbx.skip || false`, so the test runs as before.
- ✓ **AC2**: moved.test.ts:52-83: no skip. The hook uses `touch '<forward-slash path>'` and core.hooksPath gets forward slashes too. The wait still checks the native path, and all four assertions (200, 201, >=1000 ms, ["listed","created"]) are unchanged. sh() does nothing on POSIX. The Windows pass itself depends on the CI run under AC4.
- ✓ **AC3**: moved.test.ts:335: `until(() => prompts.length > 0, …)` uses the default 10 000 ms bound from test/lab.ts:243, so a run that starts 2 s late passes. The 30×10 ms window at line 337 now starts after the first run and still catches a second one through `equal(prompts.length, 1)`. If no run starts, it throws 'no run started for the accepted follow-up (no run started) within 10000 ms'.
- ✗ **AC4**: I see no evidence of a workflow_dispatch run of test.yml on the branch (the Windows/Linux results). This needs CI on GitHub.
- ✓ **AC5**: The diff touches only the three named tests. The only new Windows skip is the R1 one, and no other assertion changes.

### Planned tests

- ✓ **sandbox.test.ts: proof: cancelling a visual capture … (Windows skip)**: test/core/sandbox.test.ts:122, skip option exactly as in the plan.
- ✓ **moved.test.ts: the server answers while git is slow … (sh() forward-slash paths)**: moved.test.ts:53-64: local sh(), quoted touch path, mode 0o755 kept, core.hooksPath converted. Wait and assertions unchanged.
- ✓ **moved.test.ts: proof: two follow-ups sent at once start one run, not two (wait for first run)**: moved.test.ts:335-339: `until` added with the planned message, the 300 ms loop kept with the comment updated as planned, and both assertions kept.

### Blocking

- **AC4 not shown yet: no manual run of the test workflow on the branch**: AC4 asks for a workflow_dispatch run of test.yml on this branch. In that run the Windows job must pass the two moved.test.ts tests, report the cancel proof as skipped with the Windows reason, and Linux must stay green. Nothing in the change or on issue #222 shows such a run, and the sandboxed checks only ran on macOS. Run `gh workflow run test.yml --ref agent/the-nightly-test-run-is-red-0207` and record the result in the handoff. If macOS fails only with 'not acquired by Runner', say so. If Windows shows the order ["created","listed"], R3 applies and the server needs fixing, not the test.
- **AC4 is missing**: I see no evidence of a workflow_dispatch run of test.yml on the branch (the Windows/Linux results). This needs CI on GitHub.

### Suggestions

- **A wrong status pair now shows up as 'no run started' instead of the status message** (`test/features/tickets/moved.test.ts`): The new `until` runs before `assert.deepEqual(statuses, [202, 409], …)`. If both replies came back 409, the test would fail after 10 s with 'no run started…' and would never print the more useful 'answers 409,409' message. The plan put the wait in this order, so this isn't a departure. Checking the statuses before the wait would give a clearer failure, and both claims would still be checked.

## Round 1: 2 blocking, sent back to the build

2026-12-25 00:19:02 UTC · strong (high), opus

The test code does what the plan asks. The cancel proof is skipped on Windows using the same pattern as the other sandbox skips. The slow-git hook now gets forward-slash, quoted paths and keeps all four claims. The two-follow-ups proof waits for the first run, with a 10 s bound and a 'no run started' message, before its 300 ms window, and both assertions stay. AC4 is still not shown: there is no workflow_dispatch run of test.yml on the branch. Windows only runs on nightly or manual runs, so pushing the branch (the person's decision) doesn't run the Windows job by itself.

### Acceptance criteria

- ✓ **AC1**: test/core/sandbox.test.ts:122: `{ skip: sbx.skip || (win && "the visual check isn't supported on Windows, and this proof needs POSIX process groups and SIGTERM") }`. The body is unchanged, so the test still runs on macOS and Linux. The Windows half is verified only by reading the code, until the AC4 run.
- ✓ **AC2**: moved.test.ts:53-64: sh() forward slashes, the touch path is single-quoted and hooksPath is converted. Not skipped. The assertions at lines 75-78 (200, 201, >=1000 ms, ["listed","created"]) are unchanged. The Windows pass is not yet shown in CI (see AC4).
- ✓ **AC3**: moved.test.ts:335-339: `until(() => prompts.length > 0, "run started for the accepted follow-up (no run started)")` uses the 10 s default from test/lab.ts:243, so a run that starts about 2 s late passes. Next comes the 300 ms window, then deepEqual [202,409] and equal(prompts.length, 1), so two runs fail the exactly-one check. If no run starts, `until` fails with the 'no run started' message.
- ✗ **AC4**: No workflow_dispatch run of test.yml on the branch is recorded, and nothing about it is on issue #222. A push does not run the Windows job.
- ✓ **AC5**: The diff touches only the three named tests. The only new Windows skip is the one at sandbox.test.ts:122. No other assertions changed.

### Planned tests

- ✓ **sandbox.test.ts: proof: cancelling a visual capture … (Windows skip)**: test/core/sandbox.test.ts:122, skip option exactly as in the plan. `win` was already imported at line 11.
- ✓ **moved.test.ts: the server answers while git is slow … (sh() forward-slash paths)**: moved.test.ts:53-64: local sh(), quoted touch path, mode 0o755 kept, core.hooksPath converted. The wait and the assertions are unchanged.
- ✓ **moved.test.ts: proof: two follow-ups sent at once start one run, not two (wait for first run)**: moved.test.ts:335-339: `until` added with the planned message (imported from ../../lab.ts, 10 s default). The 300 ms loop is kept with its comment updated as planned, and both assertions are kept.

### Previous round

- ● still open (blocking): **AC4 not shown yet: no manual run of the test workflow on the branch**: Still no dispatch run or results. Under the person's decision, they will monitor CI, but a push doesn't run the Windows job, so the run still has to be started and its results recorded.
- ● still open (suggestion): **A wrong status pair now shows up as 'no run started' instead of the status message**: Unchanged: the `until` still runs before the status assertion. The plan specified this order.
- ● still open (blocking): **AC4 is missing**: Same gap as F1: no workflow_dispatch run of test.yml on the branch.

### Blocking

- **AC4 not shown yet: no manual run of the test workflow on the branch**: AC4 asks for a workflow_dispatch run of test.yml on this branch. In that run the Windows job must pass the two moved.test.ts tests, report the cancel proof as skipped with the Windows reason, and Linux must stay green. Nothing in the change or on issue #222 shows such a run, and the sandboxed checks only ran on macOS. Run `gh workflow run test.yml --ref agent/the-nightly-test-run-is-red-0207` and record the result in the handoff. If macOS fails only with 'not acquired by Runner', say so. If Windows shows the order ["created","listed"], R3 applies and the server needs fixing, not the test.
- **AC4 is missing**: I see no evidence of a workflow_dispatch run of test.yml on the branch (the Windows/Linux results). This needs CI on GitHub.

### Suggestions

- **A wrong status pair now shows up as 'no run started' instead of the status message** (`test/features/tickets/moved.test.ts`): The new `until` runs before `assert.deepEqual(statuses, [202, 409], …)`. If both replies came back 409, the test would fail after 10 s with 'no run started…' and would never print the more useful 'answers 409,409' message. The plan put the wait in this order, so this isn't a departure. Checking the statuses before the wait would give a clearer failure, and both claims would still be checked.

## Round 1: passed

2026-12-25 11:10:03 UTC · strong (high), opus

This round's diff is mainly the merge from main (#233 and other main work). The only test changes against main are the two moved.test.ts edits in the plan. The visual-capture cancel proof in test/core/sandbox.test.ts is back to `sbx` with no Windows skip, as the decision asked, and the run the decision links shows it passing on Windows. The decision also records the manual test.yml run that AC4 needs, so the earlier AC4 findings are resolved and I found nothing new that blocks.

### Acceptance criteria

- ✓ **AC1**: The decision replaced R1's Windows skip. test/core/sandbox.test.ts:122 now uses `sbx` (the same as main after #233, so the diff has no change there). The decision's run 51697420677 shows the proof passing on Windows. On Linux and macOS it runs with its assertions unchanged.
- ✓ **AC2**: moved.test.ts:53-64: the local `sh()` turns paths into forward slashes, the touch path is quoted, mode 0o755 is kept and core.hooksPath is converted. The 200/201/≥1000 ms/["listed","created"] assertions are unchanged. The decision's run 51695032255 shows it passing on Windows.
- ✓ **AC3**: moved.test.ts:335-339: a 10 s `until` waits for the first run, so a run that starts about 2 s late is caught. The 300 ms window for a second run comes after it, so two runs fail `prompts.length === 1`. If no run starts, the timeout message says 'no run started'.
- ✓ **AC4**: The decision records a manual test.yml run on the branch (51695032255). On Windows the two moved.test.ts tests pass, and the cancel proof was skipped as it was then. ubuntu-24.04, macos-15-intel, e2e and audit pass. The loops.test.ts failures came from main and were fixed by #233. Run 51697420677 shows the proof passing on Windows with no skip.
- ✓ **AC5**: Against main, only the two planned tests in moved.test.ts change in the diff, and no Windows skip is added anywhere. The decision dropped the one skip R1 had allowed.

### Planned tests

- ✓ **sandbox.test.ts: proof: cancelling a visual capture … (Windows skip)**: The decision replaced the planned skip: the test goes back to `sbx` at test/core/sandbox.test.ts:122, matching main after #233. The decision's run shows it passing on Windows, so it is met as decided.
- ✓ **moved.test.ts: the server answers while git is slow … (sh() forward-slash paths)**: moved.test.ts:53-64: local sh(), quoted touch path, mode 0o755 kept, core.hooksPath converted. The wait and the assertions are unchanged.
- ✓ **moved.test.ts: proof: two follow-ups sent at once start one run, not two (wait for first run)**: moved.test.ts:335-339: `until` added with the planned message and the 10 s default bound. The 300 ms loop is kept with its updated comment, and both assertions are kept.

### Previous round

- ✓ fixed: **AC4 not shown yet: no manual run of the test workflow on the branch**: The decision records the manual test.yml run 51695032255 on the branch: the Windows tests pass, Linux and macOS-intel are green, and the loops failures came from main and are fixed by #233. The order on Windows was not reversed, so R3 did not apply.
- ● still open (suggestion): **A wrong status pair now shows up as 'no run started' instead of the status message**
- ✓ fixed: **AC4 is missing**: Same as F1: the decision supplies the workflow_dispatch run evidence that AC4 needs.

### Suggestions

- **A wrong status pair now shows up as 'no run started' instead of the status message** (`test/features/tickets/moved.test.ts`): The new `until` runs before `assert.deepEqual(statuses, [202, 409], …)`. If both replies came back 409, the test would fail after 10 s with 'no run started…' and would never print the more useful 'answers 409,409' message. The plan put the wait in this order, so this isn't a departure. Checking the statuses before the wait would give a clearer failure, and both claims would still be checked.
