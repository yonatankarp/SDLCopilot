# Spec: The nightly test run is red

| | |
|---|---|
| Ticket | `t-my1rgqo0-0207` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Nightly run 51564854603 went red because three tests failed on the Windows job. Each failure comes from how the test is written for Windows, not from a known product bug:
- `test/core/sandbox.test.ts`: "cancelling a visual capture lets the driver stop the app server…". The pid file was never written (ENOENT). The test relies on POSIX process groups and SIGTERM, and the visual check is not supported on Windows.
- `test/features/tickets/moved.test.ts`: "the server answers while git is slow…". It timed out waiting for "the checkout to start". Its `#!/bin/sh` post-checkout hook is given Windows backslash paths, so the marker file never shows up where the test looks for it.
- `test/features/tickets/moved.test.ts`: "proof: two follow-ups sent at once start one run, not two". It got 0 runs where 1 was expected. The test allows only about 300 ms after the replies for a run to start, and the slower Windows runner hadn't started the first run yet.

Until these pass, the nightly stays red, the open issue gets another comment every night, and a real Windows regression would go unnoticed.

## Requirements
R1. On Windows, the visual-capture cancel proof is skipped with a stated reason: the visual check isn't supported on Windows, and the test relies on POSIX process groups and signals. This follows the existing skip on the "Ctrl+C and kill" sandbox test. On macOS and Linux it runs and asserts exactly what it does today.

R2. The "server answers while git is slow" test runs on Windows as well as macOS and Linux. It is not skipped. On every OS its slow checkout must really happen: the hook marks that the checkout started, at the path the test watches, and then takes about a second. The test keeps all of its current claims:
- the list request returns 200 while git is still running;
- creating the ticket returns 201;
- the whole thing takes at least 1 s;
- the order is listed first, then created.

R3. If R2 then shows that the server really does block on Windows while git runs, fix the server, not the test. Its assertions must not be loosened or skipped on Windows.

R4. The "two follow-ups sent at once" proof first waits for the first run to start. The wait has a bound generous enough for a slow Windows CI runner (the same order as the shared 10 s wait the tests already use). After the first run starts, the test still gives a second run a window of at least 300 ms to appear. It still asserts that the two replies are 202 and 409, and that exactly one run started. If no run starts within the bound, the test fails and its message says that no run started.

R5. Nothing else changes for macOS or Linux. No other test's assertions are loosened, and no other test gets a new skip on Windows.

R6. The nightly workflow, its OS list and the nightly-report job stay as they are. Once a nightly passes, the existing report job closes the issue.

## Acceptance criteria
AC1. Given the full suite runs on Windows, when the visual-capture cancel proof is reached, then it is reported as skipped, and the skip reason mentions Windows. Given the suite runs on Linux or macOS, the same test runs and passes with its assertions unchanged.

AC2. Given the suite runs on Windows, the "server answers while git is slow" test runs (not skipped) and passes. It asserts list 200, create 201, at least 1000 ms elapsed, and the order `["listed", "created"]`. On Linux it also passes with the same assertions.

AC3. Given a server whose first follow-up run starts about 2 s after the 202, the "two follow-ups" proof passes. Given a server that starts a run for both follow-ups, it fails on the exactly-one-run check. Given a server that never starts a run, it fails with a message saying no run started.

AC4. On the change's branch, start a manual run of the `test` workflow (workflow_dispatch runs Linux, macOS and Windows). In that run, the Windows job passes the three named tests and the Linux job stays green. If the macOS job fails only because its runner never started, list that in the handoff; it does not fail this criterion.

AC5. The diff changes no assertion in any other test and adds no Windows skip anywhere except the one in R1.

## Non-goals
- Making the visual check work on Windows.
- Changing the nightly workflow, its runner images, or how the nightly-report job opens, comments on or closes issues.
- Fixing macOS runner availability ("not acquired by Runner"). The workflow already handles that with `macos-15-intel`.
- Speeding up how soon a follow-up run starts on Windows.

## Open questions
None
