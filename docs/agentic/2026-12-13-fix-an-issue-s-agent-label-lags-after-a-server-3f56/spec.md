# Spec: Fix: An issue's `agent:` label lags after a server restart

| | |
|---|---|
| Ticket | `t-mxludv8v-3f56` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
A ticket started from a GitHub issue keeps an `agent: …` label on that issue so people watching it can see where the agent is. When the server restarts, tickets that were in progress are moved to a new status without the issue being told. The issue then shows a stale label (e.g. `agent: building` on a ticket that has stopped) until the ticket happens to move again, which misleads anyone reading the issue.

## Requirements
R1. When the server starts and moves tickets out of an in-progress status, each of those tickets that is linked to a GitHub issue gets its issue's `agent:` label updated to match its new status, exactly as if the status had changed during normal operation (one `agent:` label at a time: the old one is removed and the new one added).
R2. R1 covers every status change the restart makes. Today that means:
  - tickets that were queued, running, waiting for an answer, running checks, checking the plan, or reviewing become `interrupted`, so the issue shows `agent: stopped`;
  - tickets that were shipping become `ship_failed`, so the issue shows `agent: needs you`.
  Any status a feature later marks as changed on restart is covered the same way.
R3. Only tickets this restart moved are relabelled. Tickets whose status the restart left alone are not touched, including finished ones (e.g. merged) and ones whose label is already stale for some other reason, so their issues see no GitHub calls.
R4. A moved ticket that has no linked issue gets no GitHub calls.
R5. If the issue's recorded label already matches the new status's label, no GitHub call is made for it.
R6. If the `agent:` label for the new status doesn't exist in the issue's repo yet, it is created first, as during normal operation.
R7. If relabelling fails (gh missing or unauthenticated, network error, issue deleted, no permission), the failure is recorded on that ticket as an error entry, as with any other failed relabel. The ticket stays in its new status. The server still starts normally, and the other tickets are still relabelled.
R8. Server startup does not wait for GitHub: the server becomes available while relabelling still runs.
R9. If a moved ticket changes status again soon after startup (e.g. the user sends a follow-up) while its restart relabel is still pending, the issue ends up with the label for the latest status, not the restart's.
R10. The restart's status change still has no other new side effects (no new audit milestones, no other features reacting), apart from the issue label.
R11. The `shortcut:` comment in the issues feature that documents this gap is removed. So is any equivalent wording elsewhere that says a restart's `interrupted` skips label updates.

## Acceptance criteria
AC1. Given a ticket linked to issue #N whose issue shows `agent: building` and whose status is `running`, when the server stops and starts again, then the ticket's status is `interrupted`, issue #N shows `agent: stopped`, and it no longer has `agent: building`.
AC2. Given a linked ticket in `shipping` whose issue shows `agent: shipping`, when the server restarts, then the ticket is `ship_failed` and the issue shows `agent: needs you` and not `agent: shipping`.
AC3. Given linked tickets in `queued`, `needs_input`, `checking`, `plan_checking` and `reviewing`, when the server restarts, then each issue shows `agent: stopped` with no other `agent:` label.
AC4. Given a linked ticket that is `merged` (or `done`, `failed`, `cancelled`, `pr_open`, or any other status the restart doesn't change), when the server restarts, then no GitHub call is made for its issue and its labels are unchanged.
AC5. Given a ticket in `running` with no linked issue, when the server restarts, then it becomes `interrupted` and no GitHub call is made for it.
AC6. Given a linked running ticket and gh calls failing, when the server restarts, then the server starts and serves requests, the ticket is `interrupted`, and its conversation shows an error entry saying the issue could not be labelled.
AC7. Given two linked running tickets where relabelling the first fails, when the server restarts, then the second ticket's issue is still relabelled.
AC8. Given a repo that has no `agent: stopped` label yet, when a linked running ticket is interrupted by a restart, then the label is created in that repo and applied to the issue.
AC9. Given a linked ticket interrupted by a restart, when the user sends a follow-up right after startup so the ticket goes to `queued`/`running`, then once all pending GitHub calls finish, the issue shows the label for the latest status (`agent: building` or matching phase), not `agent: stopped`.
AC10. Given a linked running ticket, when the server restarts, then its audit trail and other features record nothing new for the restart beyond what they record today.
AC11. The `shortcut:` comment about a restart's `interrupted` skipping the label no longer appears in the source.

## Non-goals
- Fixing labels already stale from earlier restarts or earlier failed gh calls for tickets this restart doesn't move (no reconciling all unfinished tickets on start).
- Retrying a failed relabel automatically; the next status change fixes it, as it does today.
- Changing which label each status maps to, or the label names and colours.
- Changing which statuses a restart moves, or what they become.
- Commenting on the issue about the interruption.

## Open questions
None
