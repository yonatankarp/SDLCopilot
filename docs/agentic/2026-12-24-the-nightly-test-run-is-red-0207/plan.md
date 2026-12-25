# Plan: The nightly test run is red

| | |
|---|---|
| Ticket | `t-my1rgqo0-0207` |
| State | approved |
| Checks | `npx tsc && npm test && node ci/audit.ts` |
| Versions | 1 |

## Plan

## Goal
Fix the three test failures that made the Windows nightly red, without loosening any claim:
- skip the visual-capture cancel proof on Windows only;
- make the slow-git test's hook work under Git for Windows' sh;
- have the two-follow-ups proof wait for the first run before its 300 ms window for a second run.

## Changes
1. `test/core/sandbox.test.ts`: the test "proof: cancelling a visual capture lets the driver stop the app server it started (no SIGKILL first)" (line 122).
   - Replace its second argument `sbx` with `{ skip: sbx.skip || (win && "the visual check isn't supported on Windows, and this proof needs POSIX process groups and SIGTERM") }`. This is the same pattern as the "Ctrl+C and kill" test at line 164.
   - `win` is already imported from `../sandbox.ts`. Leave the body unchanged.
2. `test/features/tickets/moved.test.ts`: the test "the server answers while git is slow: creating a ticket doesn't hold up other requests" (line 52).
   - Add a local `const sh = (p: string) => p.replaceAll("\\", "/");` at the top of the test. In Git for Windows' sh, a backslash is an escape character, so `D:\a\_temp\…` loses its separators and the marker file lands under a mangled name. `D:/a/…` works in sh and in git.
   - Write the hook as `` `#!/bin/sh\ntouch '${sh(path.join(dir, "checkout-started"))}'\nsleep 1\n` `` (forward slashes, single-quoted). Keep the mode at `0o755`.
   - Set `core.hooksPath` to `sh(path.join(dir, "hooks"))`.
   - The `fs.existsSync(path.join(dir, "checkout-started"))` wait and every assertion stay the same: 200 for the list, 201 for the create, at least 1000 ms elapsed, order `["listed","created"]`. On macOS and Linux `sh()` changes nothing.
3. `test/features/tickets/moved.test.ts`: the test "proof: two follow-ups sent at once start one run, not two" (line 313).
   - After `const statuses = …sort();`, add `await until(() => prompts.length > 0, "run started for the accepted follow-up (no run started)");`. That uses the default 10 000 ms bound. On a timeout `until` throws "no run started for the accepted follow-up (no run started) within 10000 ms".
   - Keep the existing 30 × 10 ms loop after it. That is the ≥300 ms window for a second run, now counted from the first run's start. Update its comment to: "Then give a second run 300 ms to show (a negative wait, so it has to be a time)".
   - The assertions `deepEqual(statuses, [202, 409], …)` and `equal(prompts.length, 1)` stay. `until` is already imported.

No source file changes, unless R3 applies (see Risks). No workflow change.

## Verification
- `npx tsc && npm test && node ci/audit.ts` on macOS. This covers the Linux/macOS halves of AC1 and AC2: the sandbox proof runs where the sandbox starts, and the slow-git test passes with its assertions unchanged.
- AC1 (Windows half), AC2 (Windows), AC4: after pushing the branch, run `gh workflow run test.yml --ref <branch>`. On Windows, the cancel proof must show as skipped with the Windows reason, and the other two named tests must pass. Linux must be green. If macOS fails only because "not acquired by Runner", say so in the handoff.
- AC3 is checked by reading the new test code:
  - a run that starts about 2 s late is caught by the 10 s `until`;
  - two runs fail `prompts.length === 1`, because the ≥300 ms window runs after the first run starts;
  - no run fails with the "no run started" message.
  
  A manual check, if wanted: put a temporary `setTimeout` of 2000 ms around `lab.enqueue` in `src/features/tickets/index.ts`, run `node --import ./test/tmp.ts --test test/features/tickets/moved.test.ts`, then revert.
- AC5: `git diff main -- test/` shows only the three tests above.

## Risks and open questions
- R3: if the Windows run then shows the order `["created","listed"]` (the server really blocks during the checkout on Windows), the fix belongs in the server's ticket creation, not the test. That would be a follow-up change in the same PR, found only from CI.
- Git for Windows normally runs a hook with a shebang regardless of the executable bit. If the hook still doesn't fire on Windows, the `until` fails with the same message as before. CI will show it.
- The Windows CI job can only be run from GitHub (workflow_dispatch). The sandboxed check can't prove the Windows part.

## Decided without you
- Kept the default 10 s bound of `until` for the first follow-up run. It is the same bound the shared waits use.
- Converted paths to forward slashes instead of skipping on Windows or making the hook a node script.
- Put `node ci/audit.ts` in the check command, because registry.npmjs.org is reachable and an outage only warns.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; checks here run on macOS
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime installed; this is where the three failures happened
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with a Playwright Chromium install and the Linux sandbox
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses github.token to manage the nightly issue
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses github.token to set a commit status
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, Dependabot PRs only

## Visual check

Skipped: The ticket changes only tests; no UI changes.

## Task list

1. **Skip the visual-capture cancel proof on Windows**: Changes 1: the skip option on the sandbox.test.ts proof, using win and the stated reason. (AC1, AC5) Check: `npx tsc && node --import ./test/tmp.ts --test test/core/sandbox.test.ts`
2. **Make the slow-git hook and the two-follow-ups proof Windows-safe**: Changes 2 and 3 in moved.test.ts: forward-slash paths in the hook and hooksPath; wait for the first run with until before the 300 ms window. (AC2, AC3, AC4, AC5) Check: `npx tsc && npm test && node ci/audit.ts`

## Plan check: handed to you

The three test edits match the code as it is. The `sbx`/`win` skip pattern exists at line 164, and `until` exists with a 10 s default and the error text "no ${what} within ${ms} ms". `lab.enqueue` is where the plan says. But the Windows proof (AC1, AC2, AC4) depends on pushing the branch and starting a workflow_dispatch run, which the build can't do without you. AC3 is only checked by reading the code, plus an optional manual step.

- ✓ **AC1**: Change 1 swaps `sbx` for `{ skip: sbx.skip || (win && "the visual check isn't supported on Windows, and this proof needs POSIX process groups and SIGTERM") }` at sandbox.test.ts:122. This is the same pattern as line 164, and the body is unchanged. Proof: the local `npm test` on macOS runs the test (Linux runs it in CI), and the Windows skip is seen in the dispatched `test` run. That dispatch needs a push and `gh workflow run`, which need your approval.
- ✓ **AC2**: Change 2 turns backslashes into forward slashes, single-quotes the path in the post-checkout hook's `touch`, and uses the same path for `core.hooksPath`. The `existsSync` wait and all four assertions stay (200, 201, at least 1000 ms, `["listed","created"]`). Proof: local `npm test` covers macOS, and the Windows and Linux jobs of the dispatched run cover the rest (needs your approval to push and dispatch). The plan's Risks section covers R3.
- ✗ **AC3**: Change 3 adds `await until(() => prompts.length > 0, "run started for the accepted follow-up (no run started)")` before the 300 ms loop. On a timeout the message contains "no run started". But the only check is reading the code. The manual check (delaying `lab.enqueue` by 2 s) is marked "if wanted" and covers only the 'starts about 2 s late' case. Nothing checks the 'server starts two runs' or 'server never starts a run' cases. Also, a server that accepts both follow-ups would answer 202/202, so the test fails first on the `deepEqual(statuses, [202, 409])` assertion, not on the exactly-one-run check the AC names. The plan doesn't address this.
- ✓ **AC4**: Verification: push the branch, run `gh workflow run test.yml --ref <branch>`, check the Windows job passes the three tests and Linux stays green, and put a macOS 'not acquired by Runner' failure in the handoff. Both steps act outside the worktree and need your approval (see problems).
- ✓ **AC5**: Only the three named tests change, and the only new Windows skip is the one in R1. Proof: `git diff main -- test/` should show just those three tests.

### Problems

- Verification (AC1 Windows half, AC2, AC4): 'after pushing the branch, run `gh workflow run test.yml --ref <branch>`'. Both pushing the branch and dispatching CI act outside the worktree. The build stops there unless you approve both now, or the plan drops them and leaves the Windows proof for the handoff.
- Risks/R3: 'That would be a follow-up change in the same PR, found only from CI.' A server fix found this way means another push and another workflow_dispatch run, again outside the worktree. Approve it now or plan for it as a step that needs you.
- AC3 has no check you can run that would fail without the change. The plan relies on reading the code, and its one manual check (a temporary 2000 ms `setTimeout` around `lab.enqueue` in src/features/tickets/index.ts) is optional. Nothing checks the 'two runs' or 'no run' cases. Under CLAUDE.md's Tests rule, each part of a named AC must be checked. The plan should make the 2 s-delay check required, and add matching temporary checks for a server that starts two runs and one that starts none, reverted afterwards. For the two-runs case it should also say which assertion fails first: with 202/202 the statuses `deepEqual` fires before `equal(prompts.length, 1)`, and the AC names the exactly-one-run check.
