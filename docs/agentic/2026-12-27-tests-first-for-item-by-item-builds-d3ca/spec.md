# Spec: Tests first for item-by-item builds

| | |
|---|---|
| Ticket | `t-my63aqz0-d3ca` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
A plan with three or more task-list items is built one item per run. The first part of #47 adds a tests-first step, but it skips these builds, so big changes (where weak tests do the most harm) get no tests written and proven red before their code. People reviewing those tickets lose the guarantee that each item's tests failed before the item was built and pass after.

## Requirements
**Depends on:** the first part of #47 (the tests-first step for one-run builds) must be merged first. Wherever this spec says "as in part 1", the behavior is exactly what part 1 defines, applied to a single item. This spec does not restate it.

R1. In an item-by-item build, each item that has tests named in the plan for its acceptance criteria gets its own test step. The step runs right before that item's build run, not before the first item and not for several items at once.

R2. Item N's test step writes only the tests the plan names for item N. Tests named for later items are not written until their own item's turn, so before item N is built, no file holds a test for any item after N.

R3. Item N's red check runs on the branch as it is at that moment: items 1 to N−1 and their tests committed, item N not built yet. It runs only item N's new tests and proves they fail. When a test unexpectedly passes or can't run, the send-back, send-back limit, Needs-you and auto-approve rules apply as in part 1, per item.

R4. Once item N's red check passes, item N's tests are committed in their own commit. That commit comes after item N−1's commit and before item N's commit.

R5. During item N's build run, the test files the test step committed for items 1 to N are protected. Changing an existing line in any of them asks you first, as part 1's protection asks. Adding new tests after the existing ones does not ask, as in part 1. Test files the test step did not write keep the protection they already have.

R6. Shared-command handling, the after check (proving the item's tests now pass) and the record work as in part 1, scoped to the item. An item's check never runs a later item's tests (they don't exist yet, by R2), so it never fails because of them.

R7. An item with no tests named in the plan skips the test step: no red check and no test commit, and its build runs as today. The skip is noted for that item in `tasks.md` and in the Tests first section of `verification.md`.

R8. `tasks.md` shows, for each item, its tests with their before (red check) and after results, or the skip note. The Tests first section of `verification.md` lists the same per item, in item order.

R9. If a ticket stops at item N after item N's tests are committed (or the item is continued in a fresh session after hitting a limit), the retry or continuation does not run item N's test step again. The committed tests stay as they are, and stay protected per R5. If it stopped before item N's tests were committed, item N's test step runs again from the start.

R10. One-run builds (fewer than three items) behave exactly as part 1 defines. This change does not alter them.

## Acceptance criteria
AC1. Given a three-item plan where every item names tests, the ticket's run order is: test step 1, build 1, test step 2, build 2, test step 3, build 3, then the full check and review. On the branch, the commit order is: item 1 tests, item 1, item 2 tests, item 2, item 3 tests, item 3.

AC2. Given the same plan, item 2's red check runs on a tree that contains item 1's code commit and item 1's test commit, and does not contain item 2's code. The check runs only item 2's tests, and they fail.

AC3. Given the same plan, at the moment item 1's build run starts (and again when item 2's starts), the worktree contains no test the plan names for item 3. Item 1's check and item 2's check do not run item 3's tests.

AC4. Given a three-item plan where item 2 names no tests, item 2 has no test step run, no red check and no test commit, and its build runs right after item 1's commit. Item 2 is noted as skipped, with no named tests, in both `tasks.md` and the Tests first section of `verification.md`. Items 1 and 3 still get their test steps.

AC5. After the three-item build in AC1 finishes, `tasks.md` and the Tests first section of `verification.md` each list, for every item, that item's tests with a failing before result and a passing after result.

AC6. During item 2's build run, an Edit or Write that changes an existing line in a test file committed by item 1's test step asks you. The same holds for item 2's own test files. An edit that only adds a new test at the end of one of those files does not ask.

AC7. Given item 2's red check finds one of its new tests already passing, item 2 is handled by part 1's send-back and Needs-you rules (including its send-back limit, counted for item 2 alone). Item 2's build does not start until the red check passes or you decide.

AC8. Given a ticket that stopped during item 2's build run, after item 2's tests were committed, a retry resumes item 2's build without running item 2's test step again. The item 2 test commit on the branch is unchanged, and those files are still protected (AC6 holds in the resumed run).

AC9. Given a two-item plan (a one-run build), the test step and its records behave exactly as part 1 defines, with no per-item test steps or per-item entries.

## Non-goals
- The tests-first step for one-run builds and its rules (send-back limit, Needs-you, auto-approve, shared commands, after check, record format): that is part 1 of #47.
- Changing how the plan names tests or splits work into items.
- Writing tests for every item up front, or re-running earlier items' red checks.
- Protecting test files the test step didn't write, beyond what already exists.

## Open questions
None
