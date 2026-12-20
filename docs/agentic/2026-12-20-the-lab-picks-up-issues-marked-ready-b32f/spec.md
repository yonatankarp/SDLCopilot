# Spec: The lab picks up issues marked ready

| | |
|---|---|
| Ticket | `t-mxvzvlmy-b32f` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Today every ticket starts by hand: you open the new-ticket dialog, pick the repo and pick the GitHub issue. For a backlog that is already triaged on GitHub, this is busywork and keeps the lab idle between your visits. Maintainers should be able to mark an issue ready on GitHub (label `agent: ready`) and have the lab start it on its own, within the same limits that already keep parallel work and spend under control.

## Requirements
**Switching it on and configuring it**
- R1. Auto-start is off by default. A new on/off setting on the Settings screen turns it on. Like every other setting, it is read when the server starts. While it is off, the lab never reads issues on its own and never starts a ticket on its own.
- R2. A new setting sets the minutes between polls for ready issues. The default is 5. A value that is not a positive number stops the server at startup with a message that names the setting. This is the same fail-loud behaviour as the budget settings.
- R3. The label the lab watches is always `agent: ready`. It cannot be configured.

**Which issues are watched**
- R4. When auto-start is on, every repo the lab offers (repos under REPO_ROOTS, plus TARGET_REPO) is watched if its origin is on GitHub. Repos that are not on GitHub are ignored.
- R5. The lab only starts an issue that meets all of these conditions:
  - it is open;
  - it has the `agent: ready` label;
  - its author's association with the repo is OWNER, MEMBER or COLLABORATOR;
  - it is not blocked by an open issue. Blockers come from GitHub "blocked by" links, from "depends on"/"blocked by" phrases in the body, and from dependency suggestions you accepted in the lab. These are the blockers the backlog already shows.
  - no ticket in the lab is already linked to it, except tickets that were cancelled.
- R6. An issue whose author is not trusted is never started automatically, whatever its labels. The lab does not comment on it or change its labels. You can still start it by hand from the dialog.
- R7. If several issues qualify, the oldest one (by creation time) starts first, across all watched repos.

**How many start**
- R8. Auto-started tickets that are "in flight" never number more than MAX_PARALLEL. A ticket is in flight from its creation until one of these happens:
  - its pull request opens;
  - it ends: merged, cancelled or failed;
  - it reaches the Stopped column.

  Tickets that wait for you (Needs you) are still in flight. Tickets you started by hand do not count toward this cap. The existing run queue still limits how many agents actually run at once.
- R9. Each poll starts as many qualifying issues as there are free slots under R8, and no more. The issues left over are considered again on the next poll.

**What a started ticket is**
- R10. An auto-started ticket is the same as one you start in the dialog by picking that issue in that repo, with every option left at its default:
  - the request is built the same way: the issue-form prefill when the issue matches one of the repo's intent forms, otherwise the issue text, with comments only from trusted people;
  - the base branch is the default one;
  - the models are the defaults;
  - auto-approve is off, so the spec and plan gates wait for you;
  - it is linked to the issue as usual: the start comment, the "agent: …" step label, the PR comment, and "Closes" in the PR.
- R11. The ticket's activity notes that the lab started it automatically because the issue had the `agent: ready` label.
- R12. When the ticket starts, the lab removes `agent: ready` from the issue, so the issue carries one "agent: …" label at a time. If removing the label fails, the ticket goes on: the failure is logged on the ticket, and R5 (already linked) still stops a second start.
- R13. If a maintainer adds `agent: ready` again after the issue's ticket was cancelled, a new ticket is started (subject to R5 and R8). In every other case an issue gets at most one ticket.

**Errors and restarts**
- R14. If reading a repo's issues fails (gh error, network, rate limit), the failure is logged by the server and that repo is tried again on the next poll. Other repos and existing tickets are not affected.
- R15. If starting a ticket fails (for example the GitHub clone cannot be fetched), no ticket is left half-made and the issue is not marked. It is tried again on a later poll. The failure is logged by the server.
- R16. After a server restart, polling resumes and no issue is started twice. What has already started is known from the lab's own records, not from labels alone.
- R17. A poll makes no model calls and adds no spend. Spend comes only from the tickets it starts, under the existing budget limits.

## Acceptance criteria
- AC1. Given the auto-start setting is unset, when the server runs for longer than the poll interval with an `agent: ready` issue in an offered GitHub repo, then no ticket is created and no issue is read on a timer.
- AC2. Given auto-start is on and the poll interval is unset, then polls happen every 5 minutes. Given the poll interval is set to `0`, `-1` or `abc`, then the server does not start and its message names the setting.
- AC3. Given auto-start is on and an open issue labelled `agent: ready` with author association MEMBER, when a poll runs, then:
  - a ticket is created for that repo, with the issue's request and title, default models, auto-approve off and the default base branch;
  - the ticket is linked to the issue;
  - the start comment is posted;
  - `agent: ready` is removed and the step label is added;
  - the ticket's activity says it was started automatically from the `agent: ready` label.
- AC4. Given the same issue but authored by someone with association NONE or CONTRIBUTOR, when a poll runs, then no ticket is created, no comment is posted and the issue's labels are unchanged. Given OWNER and COLLABORATOR authors, then a ticket is created for each.
- AC5. Given an `agent: ready` issue that is closed, or has no `agent: ready` label, or is blocked by an open issue (each of these three blocker sources checked separately: a GitHub link, a body phrase, an accepted lab suggestion), then a poll does not start it. Given the blocker has been closed, then the next poll starts it.
- AC6. Given an issue already linked to a ticket that is not cancelled (for example running, stopped, PR open or merged), and the issue still has or again has `agent: ready`, then a poll creates no second ticket. Given that ticket was cancelled and the label is added again, then the next poll creates a new ticket.
- AC7. Given MAX_PARALLEL=2, two auto-started tickets in flight (one running, one in Needs you), and three more ready issues, then a poll starts none. When one of the two opens its PR, then the next poll starts exactly one: the oldest ready issue. When a ticket is cancelled, fails or is stopped, then its slot is freed the same way.
- AC8. Given MAX_PARALLEL=2, no auto tickets in flight, and two hand-started tickets running, then a poll still starts two ready issues.
- AC9. Given ready issues in two watched repos, then they start in the order they were created, across repos.
- AC10. Given an offered repo that is not on GitHub, then it is not polled and causes no error.
- AC11. Given listing issues fails for repo A but works for repo B, then B's ready issues start and A is retried on the next poll.
- AC12. Given fetching the clone fails while a ticket starts, then no ticket exists for that issue, the issue keeps `agent: ready`, and a later poll tries again.
- AC13. Given removing `agent: ready` from the issue fails, then the ticket still runs, an error item on the ticket names the issue, and later polls do not start the issue again.
- AC14. Given a ticket was auto-started and the server restarts, then after the restart no second ticket is created for that issue.
- AC15. Given polls run with no qualifying issues, then the day's spend does not change.

## Non-goals
- The intake run: a model reading new issues, asking clarifying questions in a comment and marking the issue ready once they are answered. This is deferred to a follow-up ticket.
- Choosing a subset of repos to watch. Every offered GitHub repo is watched while auto-start is on.
- Configuring the label name, or a per-repo or per-issue choice of models, base branch or auto-approve for auto-started tickets.
- Checking who applied the label. GitHub already requires triage access to label an issue, so only the author's association is checked.
- Webhooks or reacting instantly. Detection is by polling only.
- Applying or changing settings without a restart.
- Telling untrusted authors why their issue was not started.

## Open questions
None
