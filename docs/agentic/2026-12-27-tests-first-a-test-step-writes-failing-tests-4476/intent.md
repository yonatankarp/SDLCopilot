# Intent: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| Created | 2026-12-27 16:46:33 UTC |
| Branch | `agent/tests-first-a-test-step-writes-failing-tests-4476` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

A new `tests` phase runs between plan approval and a build done in one run (item-by-item builds skip it and are noted). It has its own session and its own `TIER_TESTS` (default `balanced:medium`).

**What the test step does**
- It writes only the tests the plan names, and only files that count as tests. It has no Bash and no questions.
- It reports each test with its name, file, criteria and narrowest command.

**What the lab does**
- It runs each different command once in the checks sandbox, on the code before the build plus the new tests. A test that passes, times out or wasn't written goes back to the test step, at most 2 times.
- When tests still don't fail: without auto-approve the ticket stops at "Tests need you" (reply, or Build anyway); on auto-approve it builds anyway.
- It commits the test files, then the build runs with those files under the fix-run rule (changing them asks you).
- It runs the commands again whenever the checks pass. A failure there is a failed check.
- It records before and after results in a Tests first section of `verification.md`, and the reviewer is given that record.
- It skips the step when there is no check command or no tests to write.

**Acceptance criteria**
- The phase order and the tests-only writes.
- The skips.
- Red-check pass, send-back and limit (auto-approve and not).
- Shared commands are recorded as "checked together".
- Couldn't-run cases.
- Protection during the build.
- The after check.
- The `verification.md` section.
- The planner and review prompts.
- A failed test-step run.

This ticket was narrowed to this part. The other parts are separate work now:
- Tests first for item-by-item builds: https://github.com/yonatankarp/SDLCopilot/issues/238

The original request, for context only:

## Problem

The build agent writes the tests and the code together, so it can shape its tests to fit its code. Nothing checks that a new test would catch the bug: a test that passes on the old code too still counts as "met" in the review (09d). Anthropic's Claude Code best practices recommend the opposite order: write the tests, confirm they fail, commit them, then implement without changing them.

## Proposed outcome

- A new phase between the plan and the build writes the tests the plan names, from the spec's acceptance criteria, and nothing else.
- The lab, in code, runs those tests on the base commit in the checks sandbox: a test that passes there is sent back to the test step (it proves nothing).
- The tests are committed, then the build implements with those test files read-only, the same rule fix runs already have (`job.fix` in `src/features/checks/index.ts`).
- `plan.md` or `verification.md` records which tests failed before and pass after.

## Affected users and systems

The build and its fix runs, the checks feature, the review (it no longer has to guess whether tests are real). Every repo the lab works on.

## Constraints

Repos without a test command, or a plan that names no tests, skip the step instead of failing. A test the build truly needs to change asks you, as a fix run's test change does today.

## Open questions

Its own phase (own session, own model tier) or part of the plan phase? How does it work for a repo whose check command runs everything at once?

From GitHub issue yonatankarp/SDLCopilot#47: Tests first: a test step writes failing tests before the build
https://github.com/yonatankarp/SDLCopilot/issues/47
