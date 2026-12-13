# Intent: Fix: A conflicted base-branch merge is left in the worktree when the PR run cap is reached

| | |
|---|---|
| Ticket | `t-mxlud4vm-88c3` |
| Created | 2026-12-13 12:50:19 UTC |
| Branch | `agent/fix-a-conflicted-base-branch-merge-is-left-in-the-88c3` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

When the lab merges the base branch into a ticket's branch to keep its PR up to date, and that merge conflicts while the ticket has already used `MAX_PR_RUNS` runs, the ticket goes to "PR needs you" with the merge still in progress in the worktree. The next message you send starts a run whose prompt doesn't mention the merge, so the agent doesn't know conflict markers are waiting.

## What should happen

Either the merge is aborted before the ticket waits for you, or the next run is told about the merge in progress and its conflicted files.

## Steps to reproduce

1. A ticket's PR has used `MAX_PR_RUNS` runs.
2. `main` moves so the PR conflicts.
3. The poll merges `main` into the branch: conflict, cap reached, "PR needs you".
4. Reply on the ticket: the run starts without knowing about the merge.

## How often

Always

## Constraints

See `updateBranch` and `commitWork` in `src/features/ship/ship.ts`.

From GitHub issue yonatankarp/SDLCopilot#62: Fix: A conflicted base-branch merge is left in the worktree when the PR run cap is reached
https://github.com/yonatankarp/SDLCopilot/issues/62
