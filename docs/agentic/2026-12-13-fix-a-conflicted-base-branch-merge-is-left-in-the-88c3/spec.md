# Spec: Fix: A conflicted base-branch merge is left in the worktree when the PR run cap is reached

| | |
|---|---|
| Ticket | `t-mxlud4vm-88c3` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
To keep an open pull request up to date, the lab merges the base branch into the ticket's branch. If that merge conflicts after the ticket has already used its `MAX_PR_RUNS` runs, the ticket moves to "PR needs you" and the half-finished merge stays in the worktree. When you reply, the run you start isn't told about the merge, so the agent works on top of conflict markers it doesn't know about. Shipping then fails or commits a merge you never asked for.

## Requirements
R1. When the lab's merge of the base branch into a ticket's branch conflicts and the ticket has no PR runs left, the lab aborts the merge before the ticket moves to "PR needs you". The worktree goes back to the branch's last commit, with no merge in progress and no conflict markers from that merge.

R2. The "PR needs you" card for this case says three things:
- merging the base branch (named) conflicted;
- the merge was undone, so the branch is as it was before the merge;
- the lab has used its maximum number of runs for this pull request since your last message, so it is waiting for you.

It also lists the conflicted files, or at least gives their count.

R3. While the ticket waits in "PR needs you", polling does not merge the base branch again. This is already how polling works and must stay that way.

R4. The run started by your next message runs on the clean branch. When it ships and the PR is open again, the poll merges the base branch as usual. Your message resets the run count, so a new conflict starts a "resolve conflicts" run for the agent, and that run's prompt names the base branch and the conflicted files, as it does today.

R5. If the abort itself fails, the ticket still moves to "PR needs you". The card then says the merge of the base branch is still in progress in the worktree, lists the conflicted files, and says it could not be undone, so you are not misled.

R6. Nothing else changes:
- With runs left, a conflict still leaves the merge in place and starts a "resolve conflicts" run.
- A merge that fails without conflicted files is still aborted, with its existing message.
- A clean merge is still pushed.

## Acceptance criteria
AC1. Given a ticket in `pr_open` whose PR has already used `MAX_PR_RUNS` lab runs since your last message, when the poll finds the PR DIRTY or BEHIND and merging `origin/<base>` conflicts in `a.ts` and `b.ts`:
- the ticket's status becomes `pr_needs_you`;
- the worktree has no merge in progress (no `MERGE_HEAD`);
- no file in the worktree contains conflict markers from that merge;
- the branch's HEAD is the commit it was on before the merge.

AC2. In the AC1 scenario, the ship card added to the ticket names `<base>`, says the merge was undone, says the lab is waiting for you because the run limit was reached, and names `a.ts` and `b.ts` (or says 2 files).

AC3. In the AC1 scenario, no agent run is queued, and the card is not marked as a run (it doesn't count toward the run limit).

AC4. After AC1, you send a message on the ticket. The run starts, and when it ends, shipping commits and pushes without the "Conflict markers are left in the merge" error. Once the PR is `pr_open` and the base branch still conflicts, the next poll merges again, and a "resolve conflicts" run starts whose prompt names `<base>` and the conflicted files.

AC5. Given the AC1 scenario, but `git merge --abort` fails: the status becomes `pr_needs_you`, and the card says the merge is still in progress in the worktree, could not be undone, and lists the conflicted files.

AC6. Given a ticket with runs left, when the merge conflicts: the merge stays in the worktree and a "resolve conflicts" run is queued and marked as a run, the same as today.

AC7. While the ticket is in `pr_needs_you`, later polls do not try the merge again (the worktree is unchanged between polls unless the PR is merged or closed on GitHub).

## Non-goals
- Telling the next run about a merge in progress, or about the conflicted files. The merge is undone instead.
- Fixing tickets that are already stuck in "PR needs you" with a merge in progress from before this change.
- Changing the run limit, how runs are counted, or what happens at the limit for CI or comment runs.
- Changing the local-merge path (repos not on GitHub).

## Open questions
None
