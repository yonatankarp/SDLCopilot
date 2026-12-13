# Spec: Fix: `gh run view` in the safe network list can read any CI run in the repo

| | |
|---|---|
| Ticket | `t-mxluddcd-334c` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
During a build or fix run, the agent can run `gh run list` and `gh run view` without asking. `gh run view` accepts any run or job id in the repository, so the agent can read the details and logs of any other branch's CI, such as another ticket's or a maintainer's branch, using your `gh` login and without your approval. Reading CI outside the ticket's own branch should need your approval, while the ticket's own CI stays readable without interruptions.

## Requirements
R1. `gh run view` runs without asking only when the lab confirms with GitHub that the run belongs to the ticket's own branch. The lab does this check itself, before the command runs, using a read-only lookup.
R2. If `gh run view` targets a job (`--job N`), it runs without asking only when the lab confirms that the job's run belongs to the ticket's own branch. If the command names both a run and a job, both must belong to the ticket's branch and the job must be part of that run. Otherwise the command asks.
R3. `gh run view` asks in all of these cases:
- It names neither a run id nor a job id. Interactive selection could pick any run.
- It names more than one run id.
- The run or job belongs to another branch.
- The lab can't find out which branch it belongs to: lookup error, no network, unknown id, or a malformed id.
- The ticket's branch isn't known.
R4. `gh run list` runs without asking only when it is filtered to the ticket's own branch: `--branch <ticket branch>`, `--branch=<ticket branch>` or `-b <ticket branch>`. If there is no branch filter, the filter names another branch, or more than one branch filter is given, the command asks.
R5. All of today's other restrictions on these commands still apply:
- one command with no shell syntax
- no `--repo`/`-R`
- no `--web`/`-w`
- other `gh run` subcommands (download, rerun, cancel, watch, delete, …) still ask
R6. `gh pr checks` (no PR number) still runs without asking, exactly as today. `git fetch origin [branch]` also behaves exactly as today.
R7. If the branch lookup in R1/R2 fails or takes too long, the command asks you. The run does not fail or stall. Asking is always the safe fallback.
R8. The agent's instructions, the list of commands that run without asking, say that `gh run list` and `gh run view` run without asking only for the ticket's own branch. They tell the agent to use `gh run list --branch <its branch>` to find its run ids.
R9. The user-facing docs that describe the safe network list (the security guide and the autonomy design note) describe the new rule for `gh run list` and `gh run view`.
R10. The lab's own CI handling, which reads failed job logs for the ticket's PR and starts a CI fix run, keeps working unchanged.

## Acceptance criteria
AC1. Given ticket branch `agent/x-1` and run 4901 whose branch is `agent/x-1`, when the agent runs `gh run view 4901 --log`, then it runs without asking.
AC2. Given run 5000 whose branch is `main` (or another ticket's branch), when the agent runs `gh run view 5000 --log`, then you are asked.
AC3. Given job 1507 in run 4901 on `agent/x-1`, when the agent runs `gh run view --job 1507 --log-failed`, then it runs without asking. The same holds for `gh run view 4901 --job 1507 --log-failed`.
AC4. Given job 2600 in a run on another branch, when the agent runs `gh run view --job 2600 --log-failed`, then you are asked. `gh run view 4901 --job 2600` (a job that isn't part of run 4901) also asks.
AC5. When the agent runs `gh run view` with no id, or `gh run view 4901 5000`, then you are asked.
AC6. Given GitHub is unreachable, or the id doesn't exist, when the agent runs `gh run view 4901`, then you are asked, and the run continues normally after your answer.
AC7. `gh run list --branch agent/x-1 --limit 5 --json status,conclusion --jq '…'` runs without asking. `gh run list -b agent/x-1` and `gh run list --branch=agent/x-1` also run without asking.
AC8. `gh run list`, `gh run list --branch main`, `gh run list --branch agent/other-2` and `gh run list --branch agent/x-1 --branch main` each ask.
AC9. `gh pr checks` still runs without asking. `gh run view 4901 --repo other/repo`, `gh run view 4901 --web`, `gh run download 1` and `gh run view 4901 | grep x` each still ask.
AC10. The agent's build prompt states that `gh run list` and `gh run view` run without asking only for the ticket's own branch. The security guide and the autonomy design note state the same.
AC11. After this change, a PR with a failed check still gets a lab-started CI fix run that includes the failed jobs' log tails, with no approval request.

## Non-goals
- Telling apart a fork's branch that has the same name as the ticket's branch. A match on branch name counts as the ticket's own branch. Ticket branch names are unique per ticket.
- Restricting what an approved command does once you have allowed it.
- Changing which commands are on the safe list, beyond `gh run list` and `gh run view`.
- Restricting `gh` commands run by the lab itself, outside the agent.
- Sandboxed commands, which already run without asking and are unaffected.

## Open questions
None
