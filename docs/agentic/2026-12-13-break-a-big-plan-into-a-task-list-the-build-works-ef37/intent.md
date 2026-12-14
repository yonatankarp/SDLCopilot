# Intent: Break a big plan into a task list the build works through one item at a time

| | |
|---|---|
| Ticket | `t-mxlx6881-ef37` |
| Created | 2026-12-13 14:08:54 UTC |
| Branch | `agent/break-a-big-plan-into-a-task-list-the-build-works-ef37` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

One build run implements the whole plan. Ticket #27 was too big for that: long runs hit `MAX_TURNS` and the $1 budget, and a failure late in the run loses the reasoning for everything before it. Anthropic's guidance for long-running agents and spec-kit's `/tasks` both split the work into a checklist and do one item at a time, with a commit and a progress note per item.

## Proposed outcome

- The plan phase outputs an ordered task list (each item small, with its own check) as well as the plan.
- The build works through it one item per run (or per resumable chunk), commits each, and keeps a progress file in the worktree that the next run reads.
- The ticket shows progress (3 of 7), and a failure resumes at the failed item, not from the start.
- Small plans (one or two items) behave as today.

## Affected users and systems

Gates (plan output), the runner (build runs), checks, the board's ticket card, artifacts.

## Constraints

The review still reads the whole change at the end. Audit commits keep working.

## Open questions

Does each item get the checks, or only the last? Does the plan check verify the list covers every acceptance criterion?

From GitHub issue yonatankarp/SDLCopilot#48: Break a big plan into a task list the build works through one item at a time
https://github.com/yonatankarp/SDLCopilot/issues/48
