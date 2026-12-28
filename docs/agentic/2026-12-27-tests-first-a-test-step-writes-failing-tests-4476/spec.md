# Spec: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Today the build agent writes the tests and the code in the same run, so it can write tests that fit its code. Nothing checks that a new test would catch the missing behaviour: a test that also passes on the old code still counts as "met" in the review (step 09d). Every repo the lab works on is affected. Anthropic's Claude Code best practices use the opposite order, and this ticket brings it to the lab: write the tests, confirm they fail, commit them, then implement without changing them.

## Requirements
R1. **When it runs.** A new **test step** runs after the plan is approved (by you, by the plan check or by auto-approve) and before the build. It runs only when the ticket's approved check command is not empty. It doesn't run for a build done item by item (a plan with enough task-list items to build one item per run); that case is a separate ticket. Each skip is noted in the conversation with its reason, and the build starts as it does today.

R2. **A phase of its own.** The test step is its own phase:
- It starts a new session holding only the approved spec (or the request when there is no spec) and the approved plan.
- It has its own default tier and effort (`TIER_TESTS`, default `balanced:medium`). Like every other phase, this shows on the Settings screen and in the new-ticket dialog's Models section, and it can be set per ticket.

R3. **What the test step writes.** It writes only the tests the plan names, from the spec's acceptance criteria, and nothing else:
- It can read the code, and it can create or edit only files that count as tests (`TEST_PATTERNS`). Creating or editing any other file is refused, and the refusal tells it that it may write tests only.
- It has no Bash and no questions.

R4. **What the test step reports.** It returns a list of the tests it wrote. Each entry has:
- the test's name
- its file
- the acceptance criteria it proves
- one command, run from the repository root, that runs that test as narrowly as the repo allows (the test, or its file)

When the repo can only run everything at once, the command is the ticket's full check command. If the list is empty and no test file changed, the step is skipped ("no tests to write"): no commit, and the build starts.

R5. **The red check.** The lab, in code, runs each different command once, in the checks sandbox with the checks' timeout. It runs on the worktree as it is: the base code plus the new tests. The commands run one at a time. Each test then gets one result:
- **failed**: the run exited non-zero and didn't time out. This is the only result that counts as proof.
- **passed**: the run exited zero. The test proves nothing.
- **couldn't run**: the run timed out, the command couldn't start, or the sandbox blocked a host.
- **not written**: the reported file doesn't exist or wasn't changed.

R6. **Shared commands.** When several tests share one command (for example a repo whose check command runs everything at once), the command runs once and its result applies to all of them. A failing run marks each of them "failed, checked together", because a failing run can't say which test failed. A passing run sends all of them back.

R7. **Sending tests back.** A test that passed, couldn't run because it timed out, or wasn't written goes back to the test step:
- The test step's own session resumes with each such test, its result and the end of its command's output. Then the red check runs again.
- This happens at most 2 times per test step.
- A blocked host or a command that couldn't start is not sent back, because rewriting the tests can't fix it. The ticket stops as in R8, with the same explanation the checks give for those causes.

R8. **When the tests still don't prove anything.**
- **Without auto-approve:** the ticket stops at a Needs-you status, **Tests need you**. It lists each test that didn't fail and why. From there you can:
  - reply: your message goes back to the test step and the send-back count starts over;
  - click **Build anyway**: the tests are committed as they are and the build starts.
- **On auto-approve:** nobody is asked. The ticket goes on as if Build anyway were clicked, and the conversation says so.

R9. **Committing the tests.** Once every test failed, or you chose Build anyway, the lab commits exactly the test files the test step created or changed. This is its own commit on the ticket's branch, made before the build run starts. No changed test files means no commit.

R10. **The build can't change the committed tests.** In every agent run on the ticket after that commit (the build, fix runs, your follow-ups, PR comment runs and CI-fix runs), the committed test files follow the rule fix runs already follow for tests:
- An Edit or Write that only adds after the file's existing tests goes through.
- Any other change asks you ("A run wants to change a test written before the build"). On auto-approve that request is denied and kept on record, as every request is today.
- Those files are read-only to the run's sandboxed Bash.
- Test files the test step didn't write keep today's rules: a build may edit them, and a fix run may not.

R11. **The after check.** Each time the ticket's checks pass, before the review, the lab runs each test-first command again, the same way as in R5:
- Every test then gets an after result: passed, failed or couldn't run.
- If any command fails, the lab treats it as a failed check: a fix round with that output. It counts against the same `MAX_FIX_ROUNDS` and follows the same stop rules as the checks.

R12. **The record.** `verification.md` gets a **Tests first** section, with one row per test: name, file, criteria, command, before result and after result. It also says:
- that the step was skipped, and why;
- that tests were built anyway, and which ones;
- which tests were checked together.

Each red-check round also adds a card to the conversation with its per-test results.

R13. **Planner and reviewer.**
- The plan phase is told that a separate step writes the tests the plan names before the build. So it names each test with its file, the case it covers and the criteria it proves.
- The reviewer is given the Tests first record with the rest of its context, so it knows which tests failed before and pass after.

R14. **Errors.** If the test step's run itself fails (an error or the turn limit), the ticket stops at Failed, as a failed build run does. Retrying or replying resumes the test step. The test step's statuses can be cancelled. After a server restart, a test step that was running is marked interrupted, like the other phases.

## Acceptance criteria
AC1. **The step runs between plan and build.**
- Given a ticket whose approved check command is `npm test` and whose plan has fewer task-list items than the item-by-item threshold, when the plan is approved, then a `tests` phase run starts in a new session before any build run, and its prompt contains the approved spec and plan.
- `TIER_TESTS` is a setting whose default is `balanced:medium`.
- The e2e lab ticket passes through the test step, because the fake model answers its schema.

AC2. **The test step writes tests only.**
- Given a test step run, when it writes `src/app.ts`, then the write is refused with a message that it may write tests only, and the file is unchanged.
- When it writes `test/app.test.ts`, then the write goes through without asking.
- Its tools include neither Bash nor AskUserQuestion.

AC3. **Skips.** In each of the cases below, a note gives the reason, no test command runs, no commit is made, and the build starts.
- **(a)** The approved check command is `""`. No `tests` phase run happens.
- **(b)** The test step returns an empty list and changes no file.
- **(c)** The plan is built item by item. No `tests` phase run happens.

AC4. **All tests fail on the base code.**
- Given the test step reports two tests with different commands, each exiting 1 on the worktree, then each command runs exactly once.
- A commit containing exactly those two test files lands on the ticket's branch before the build run starts.
- Both tests are recorded as "failed".

AC5. **A passing test goes back.**
- Given two reported tests, one of whose commands exits 0, then the test step's session resumes with that test's name, "passed" and its output. No commit is made and no build starts.
- When its next answer makes both commands exit 1, then the commit is made and the build starts.

AC6. **Still passing after 2 send-backs.** Given a test that still passes after 2 send-backs:
- **(a) Without auto-approve:** the status is "Tests need you" and the test is listed.
  - A reply resumes the test step with the message, and it gets 2 send-backs again.
  - Build anyway commits the tests and starts the build, and the record marks that test "passed before, built anyway".
- **(b) On auto-approve:** the build starts with a note in the conversation, and the ticket never enters a Needs-you status.

AC7. **A shared command.** Given three tests that share the command `npm test`:
- When it exits 1, then it ran once and all three are recorded "failed, checked together".
- When it exits 0, then all three are sent back.

AC8. **Couldn't run.**
- A command that times out is sent back as "couldn't run".
- A command the sandbox blocked a host for, or one that couldn't start, is not sent back:
  - without auto-approve, the ticket stops at "Tests need you" with the checks' explanation;
  - on auto-approve, the build starts and the record says "couldn't run".

AC9. **The committed tests are protected.** Given a committed test-first file `test/app.test.ts`, in a build run:
- an Edit that changes an existing line asks "A run wants to change a test written before the build";
- an Edit that only appends a new test at the end doesn't ask;
- an Edit to another existing test file the test step didn't write doesn't ask;
- the sandbox's read-only paths include `test/app.test.ts`;
- on auto-approve, the changing Edit is denied and kept on record as a denied request.

AC10. **The after check.** When the ticket's checks pass after the build:
- each test-first command runs again;
- if all of them pass, each test's after result is "passed" and the review starts;
- if one of them fails, a fix round starts with its output, and the round count goes up by one.

AC11. **verification.md.**
- For a ticket from AC4, `verification.md` has a "Tests first" section with one row per test: name, file, criteria, command, "failed" before and "passed" after.
- For a ticket from AC3(a), the section says it was skipped because there is no check command.

AC12. **Planner and reviewer prompts.**
- The plan prompt says that a separate step writes the named tests before the build, and asks for each test's file, case and criteria.
- The review prompt contains the Tests first record, with each test's before and after results.

AC13. **A failed test-step run.** Given a test step run that ends in an error, then the ticket's status is Failed, no build run has started, and a retry resumes the test step's session.

## Non-goals
- Item-by-item builds: tests first for each item is a separate ticket. Until then, those builds skip the step (AC3c).
- Running the base code without the new tests as a baseline, to tell an already-failing suite apart from a new failing test. A shared command's failure is recorded as "checked together", not proven per test.
- A per-ticket or server switch to turn tests first off.
- Checking that a test fails for the right reason (for example, an assertion rather than a compile error). Any non-zero exit that isn't a timeout counts.
- New blocking review findings based on the record. The reviewer is given the record; its verdict rules don't change.

## Open questions
None

## Decided without you
- **Own phase or part of the plan phase:** a phase of its own (own session, own `TIER_TESTS`), started from the documents only, like the build. The plan phase is read-only and shares the plan's blind spots.
- **Default tier:** `balanced:medium`, like the build. The plan already names each test and the case it covers.
- **Writes tests only:** enforced by refusing writes outside `TEST_PATTERNS`, and by leaving out Bash. The lab, not the agent, runs the tests.
- **Base commit:** the worktree right after the test step: the branch's code before the build, plus the new tests.
- **Repos that run everything at once:** the shared command runs once and applies to all the tests that share it, recorded as "checked together". There is no baseline run.
- **Send-back limit:** 2 per test step, the same as the plan check's auto-approve revisions. After that, Needs you with Build anyway, or build anyway on auto-approve.
- **Not sent back:** a blocked host or a command that couldn't start, because it's an environment problem. A timeout is sent back as "couldn't run".
- **Protection:** only the files the test step committed get the fix-run rule during the build. Fix runs keep protecting every test, as today.
- **"Pass after":** the lab runs each test command again whenever the checks pass. A failure there is a failed check, and gets a fix round.
- **Item-by-item builds:** left out here, and split into their own ticket, because each item's check could fail on a later item's red tests.
