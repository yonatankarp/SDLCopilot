# Step 12: tests first

Until now the build wrote the tests and the code in one run, so it could write tests that fit its code. A test that also passes on the old code proved nothing. This step reverses the order: write the tests, confirm they fail, commit them, then build without changing them.

## The phase

`tests` (the `testsfirst` feature, order 27) runs after the plan is approved and before a single-run build. It starts a fresh session holding only the spec (or request) and the plan. Default `TIER_TESTS` is `balanced:medium`; it can be set per ticket.

- It reads code and writes test files only (`TEST_PATTERNS`). Any other write is refused by a `deny` decision (a decision that can only refuse, next to the existing `ask`). It has no Bash and no questions.
- It returns `written`: name, file, criteria and one command per test, as narrow as the repo allows, or the full check command.
- It is skipped, with a note in the conversation, when the check command is empty, when the plan is built item by item, or when it lists no tests and changes no file.

## The red check

The lab, not the agent, runs each distinct command once, one at a time, in the checks sandbox, on the worktree as it is. Per test: `failed` (non-zero, no timeout; the only proof), `passed`, `couldn't run` (timeout, can't start, blocked host) or `not written`.

Tests that share a command run it once; a failure is recorded as "failed, checked together", because it can't say which test failed. There is no baseline run.

## Send-backs and Build anyway

A test that passed, timed out or wasn't written goes back to the test step's own session, up to 2 times per step (a job counter, so a reply starts over). A blocked host or a command that can't start is an environment problem and is not sent back.

If tests still don't fail: **Tests need you**. Reply to send the step back, or **Build anyway** to commit them as they are. On auto-approve the lab builds anyway and says so.

## Commit and protection

The lab commits exactly the test files the step created or changed, before the build. From then on, in every run on the ticket, those files follow the fix-run rule: appending asks nothing, any other change asks "A run wants to change a test written before the build", and the files are read-only to the sandboxed Bash. Other test files keep today's rules.

## The after check

Each time the checks pass, before the review, `verify` runs every test-first command again. A failure is a failed check: a fix round that counts against `MAX_FIX_ROUNDS` with the same stop rules.

## The record

`verification.md` has a **Tests first** section: one row per test with name, file, criteria, command, before and after; skips, built-anyway tests and shared commands. The reviewer gets the same record in its prompt. State lives in conversation items (`kind: "testsfirst"`).

## Why item-by-item builds are left out

With one build per item, each item's check could fail on the red tests of a later item. Tests first for each item is a separate ticket; until then those builds skip the step.
