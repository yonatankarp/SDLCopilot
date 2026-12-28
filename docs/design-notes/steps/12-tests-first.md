# Step 12: tests first

Until now the build wrote the tests and the code in one run, so it could write tests that fit its code. A test that also passes on the old code proved nothing. This step reverses the order: write the tests, confirm they fail, commit them, then build without changing them.

## The phase

`tests` (the `testsfirst` feature, order 27) runs after the plan is approved and before a single-run build. It starts a fresh session holding only the spec (or request) and the plan. Default `TIER_TESTS` is `balanced:medium`; it can be set per ticket.

- It reads code and writes test files only (`TEST_PATTERNS`). Any other write is refused by a `deny` decision (a decision that can only refuse, next to the existing `ask`). It has no Bash and no questions.
- It returns `written`: name, file, criteria and one command per test, as narrow as the repo allows, or the full check command.
- It is skipped, with a note in the conversation, when the check command is empty, or when it lists no tests and changes no file.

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

## Item-by-item builds

A plan of three or more items is built one item per run, and each task item names its `tests`. Each item with named tests gets its own test step right before its build (`tasks.startItem` hands over to `testsfirst.startItem`, which later calls `tasks.buildItem`). An item with no named tests, or no check command, skips with a note and builds as before.

- The step writes only that item's tests, so no later item's test exists before its turn. Its red check runs on the branch with earlier items and their tests committed, and runs only that item's commands.
- Each item's tests are committed on their own, before the item's commit (`<product>: <ticket> tests first, item N: <title>`).
- Protection is cumulative: during every later run, the test files of all items committed so far are protected (changing an existing line asks; adding after them doesn't). The after check of an item runs only that item's commands; the full check runs every item's.
- The send-back limit, Needs you and auto-approve work per item. The records carry `meta.item`, and `tasks.md` and `verification.md` list each item's tests, before and after, or its skip note.
- A retry or continuation never goes through `startItem` again, so committed tests are not rewritten. If the ticket stopped before the tests were committed, the item's test step runs again.
