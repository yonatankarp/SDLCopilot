# Spec: Escalate a stuck review fix to the strong tier before stopping

| | |
|---|---|
| Ticket | `t-my1fj6pj-dccf` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
If a review fix round fixes none of its blocking findings, the ticket stops and waits for you, even when the fix ran on a cheaper tier (for example `balanced`) and a stronger model might have fixed them. You then step in by hand on tickets the lab could have finished. The lab should try one round on the `strong` tier before it gives up, as long as that stays inside the ticket's budget and round limit.

## Requirements
R1. "Stuck" keeps today's meaning: the review that follows a fix has only blocking findings the previous review already had, and the fix fixed none of them. This applies to every review-like step that detects being stuck (today, only the general review).

R2. When a review is stuck, the lab escalates instead of stopping if all of these are true:
- the fix run that just ran did not use the `strong` tier;
- the round limit (`maxRounds`) still allows another fix run;
- what the ticket has left under its cost cap (`MAX_TICKET_USD` minus what it has spent) is at least one full build-session run budget (`MAX_BUILD_BUDGET_USD`). With no ticket cap, this condition is always true.

Escalating means it sends the same blocking findings to one more fix run in the build's session, on `strong`.

R3. The escalated fix run uses the model the `strong` tier maps to, with the same effort as the ticket's build. It counts as a normal fix round against `maxRounds`, and its budget is the usual build-session run budget.

R4. Escalation applies only to that one round. The ticket's saved build choice (tier, effort, model) does not change. The next fix rounds use the ticket's build tier again. If a later round on that tier gets stuck, it can escalate again under R2.

R5. If an escalated (strong) round is followed by a stuck review, the ticket stops for you as today. A fix round that ran on `strong` because the ticket's build tier is `strong` also stops as today.

R6. When escalation is skipped because the ticket's money left is below one build-session run budget, the ticket stops for you as today. The stop message also says it did not try `strong` because the ticket budget would not cover another run.

R7. When the round limit is already reached, the behaviour is the same as today: the step fails at the limit and no strong round runs.

R8. The ticket's timeline makes the escalation visible. A note says the last fix fixed none of the blocking findings, so the lab is trying one round on `strong`. The escalated fix run's label says it is escalated, for example "fix after review 2, escalated to strong". Its result shows the `strong` tier, effort and model, like any run's.

R9. Escalation behaves the same for auto-approve tickets and for tickets you review by hand. It never asks you anything before the strong round.

R10. The user guide's review page says when the lab escalates to `strong`, when it does not (already on strong, round limit, budget), and that only one round is escalated.

## Acceptance criteria
AC1. Given a ticket whose build runs on `balanced`, enough budget left and round limit not reached, when the review after a fix is stuck, then the lab queues one fix run on `strong` with the build's effort and the same blocking findings. The ticket does not stop. Its timeline has the escalation note, and the run's label says it was escalated to strong.

AC2. Given the escalated strong fix from AC1, when the next review is stuck again, then the ticket stops for you with today's stuck message and no further fix run is queued.

AC3. Given a ticket whose build tier is `strong`, when a review is stuck, then the ticket stops for you as today and no fix run is queued.

AC4. Given a stuck review where what is left under `MAX_TICKET_USD` is less than `MAX_BUILD_BUDGET_USD`, then no strong fix run is queued. The ticket stops, and the stop message says the budget would not cover a strong round.

AC5. Given a stuck review at the round limit (round count ≥ `maxRounds`), then no strong fix run is queued and the step fails as it does today.

AC6. Given an escalated strong round that made progress but still left blocking findings, when the lab sends them to the next fix, then that fix runs on the ticket's build tier (`balanced`), not `strong`. The ticket's saved build model choice is unchanged throughout.

AC7. Given an escalated fix run, its result in the timeline shows tier `strong` and the model `strong` maps to (for example `opus`, or `MODEL_STRONG` when set).

AC8. Tests cover AC1–AC7, including each no-escalation case (already strong, budget, round limit) checked separately. Each check confirms both that no fix run is queued and that the ticket stops.

AC9. The user guide's review page describes the escalation rule and the three cases where it doesn't escalate.

## Non-goals
- Recording per-phase, per-tier outcomes and the Report table. That is a separate ticket, from the split.
- The plan phase suggesting a build tier. The issue defers this to a later issue.
- Escalating check-failure fix runs or CI-fix runs. Only review-like steps that detect "stuck" escalate.
- Escalating the reviewer itself, or escalating more than one tier step (for example `fast` → `balanced`). Escalation always goes straight to `strong`.
- New settings to turn escalation on or off.

## Open questions
None
