# Spec: Budgets: a separate build budget and a per-ticket cost cap

| | |
|---|---|
| Ticket | `t-mxlx6wyg-7bef` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

Every agent run gets the same budget (`MAX_BUDGET_USD`, $1), so a long build runs out of money well before it reaches its turn limit (`MAX_TURNS`, 80). The only fix today is to raise the budget for every phase. Nothing limits what one ticket spends across all its runs: ticket #27 cost $8.51. People running the lab need to give builds more room while capping what any one ticket can spend, and they need to see on the board how close each ticket is to that cap.

## Requirements

**Build budget**

- R1. A new setting, `MAX_BUILD_BUDGET_USD`, sets the budget for each run in the build phase. That means the build itself and every later run in the build's session: fixes after failing checks, fixes after review, pull-request runs (CI fixes, review comments, conflicts), and follow-ups started by your reply.
- R2. Runs in every other phase (spec, plan, plan check, review) keep using `MAX_BUDGET_USD`, which is now "per run, every phase except the build".
- R3. If `MAX_BUILD_BUDGET_USD` is unset, it takes the value of `MAX_BUDGET_USD`. With neither set, every run gets $1, as today.

**Per-ticket cap**

- R4. A new setting, `MAX_TICKET_USD`, caps a ticket's total cost: everything it has spent across all phases and runs (the same total the card shows today). If it is unset, there is no cap and behavior is the same as today.
- R5. If `MAX_TICKET_USD` or `MAX_BUILD_BUDGET_USD` is set to something that isn't a positive number, the server does not start. Its error message names the setting and the bad value.
- R6. When the lab is about to start an agent run on its own and the ticket's cost is already at or over the cap, it does not start the run. This covers the build after a ticket is created, the plan check, the review, fix runs after checks or review, and pull-request runs. Instead the ticket stops in "Needs you", with the reason "Cost cap reached". The ticket's activity gets a message with its cost so far, the cap, and the run that was held (for example "review, round 1").
- R7. When the lab starts a run under the cap, that run's budget is the smaller of its phase budget (R1/R2) and what's left under the cap. The SDK may still go slightly over a run's budget, so a ticket can end a little above the cap. Nothing else lets it go over.
- R8. If a run ends because it hit a budget that was cut down by R7, the ticket stops as in R6 ("Needs you", "Cost cap reached", with its cost so far and the cap), not as "failed". If a run ends because it hit its full phase budget, the outcome is the same as today.
- R9. Steps after the build that aren't agent runs (running checks, for example) cost nothing and are never held by the cap. Only the agent runs that would follow them are held.
- R10. A run you start yourself always runs, even when the ticket is at or over the cap: replying to the ticket, approving a spec or plan, or continuing a held run (R11). It gets the full phase budget (R1/R2), not one cut down by R7. Any run the lab then starts on its own is checked against the cap again (R6). So a ticket over its cap comes back to you after each agent run.
- R11. A ticket stopped by the cap gives you three choices:
  - Continue the held run once.
  - Reply with a message, which is sent as a follow-up as it is for any ticket waiting on a decision today. The held run is dropped.
  - Cancel the ticket.
- R12. A ticket stopped by the cap is resting: it doesn't take one of the `MAX_PARALLEL` slots, and the stop is recorded like other "Needs you" decisions. If the server restarts, the ticket still waits in "Needs you" with the same reason, and replying and cancelling still work. The held run doesn't need to survive a restart. After a restart, continuing may only be offered as a reply.
- R13. A pull-request run that the cap holds counts toward neither `MAX_PR_RUNS` nor `MAX_FIX_ROUNDS` / `MAX_REVIEW_ROUNDS`, because it never ran.

**Board**

- R14. When a cap is set, the ticket card shows the ticket's cost against the cap (for example "$3.20 / $10.00"). When no cap is set, the card shows only the cost, as it does today.
- R15. When a ticket's cost is at or over the cap, the card's cost uses the board's attention styling.

**Docs**

- R16. `docs/guide/configuration.md` describes `MAX_BUILD_BUDGET_USD` (which runs it covers, its default), `MAX_TICKET_USD` (what it counts, what happens when a ticket reaches it, how to get the ticket going again, and that it is off by default), and the narrower meaning of `MAX_BUDGET_USD`.

## Acceptance criteria

- AC1. Given no new settings, when a ticket goes through spec, plan, build, checks, review and a PR run, then every run's budget is $1, the card shows only the cost, and no ticket stops at a cap.
- AC2. Given `MAX_BUDGET_USD=1` and `MAX_BUILD_BUDGET_USD=3`, when a ticket is built, then the build run, a fix run after failing checks, a fix run after review and a PR run each get a $3 budget, and the spec, plan, plan check and review runs each get $1.
- AC3. Given `MAX_BUDGET_USD=2` and `MAX_BUILD_BUDGET_USD` unset, when a ticket is built, then the build run's budget is $2.
- AC4. Given `MAX_TICKET_USD=abc`, `MAX_TICKET_USD=0` or `MAX_BUILD_BUDGET_USD=-1`, when the server starts, then it exits with an error naming that setting and its value.
- AC5. Given `MAX_TICKET_USD=10`, `MAX_BUILD_BUDGET_USD=3`, and a ticket that has spent $8.50, when the lab starts its build, then the build's budget is $1.50.
- AC6. Given the run in AC5 stops because it reached its $1.50 budget, then the ticket is in "Needs you" with the reason "Cost cap reached", and its activity shows its cost so far (about $10) and the $10 cap. It is not "failed".
- AC7. Given `MAX_TICKET_USD=10` and a ticket at $10.20 whose build just succeeded, when checks pass and the review is next, then checks run, no review run starts, and the ticket waits in "Needs you" with the reason "Cost cap reached". The message says the held run was the review.
- AC8. Given the ticket in AC7, when you choose to continue, then the review runs once with the full `MAX_BUDGET_USD` budget. When it finds blocking issues, the fix run after review does not start and the ticket stops at the cap again.
- AC9. Given the ticket in AC7, when you reply "skip the review, just ship it", then that message runs as a follow-up with the full build budget, and the held review is not run separately.
- AC10. Given a ticket at the cap with an open pull request, when CI fails, then no PR run starts, the ticket waits at the cap, and the count of PR runs since your last message doesn't change.
- AC11. Given a ticket over its cap that is waiting at a spec or plan gate, when you approve, then the next phase runs.
- AC12. Given `MAX_PARALLEL=1`, ticket A stopped at the cap, and ticket B queued, then B starts. A doesn't hold the slot.
- AC13. Given a ticket stopped at the cap, when the server restarts, then the ticket is still in "Needs you" with the reason "Cost cap reached", and replying or cancelling works.
- AC14. Given `MAX_TICKET_USD=10`, a ticket at $3.20 shows "$3.20 / $10.00" in normal styling, and a ticket at $10.40 shows "$10.40 / $10.00" with attention styling. Given no cap, a ticket at $3.20 shows "$3.20".
- AC15. `docs/guide/configuration.md` lists `MAX_BUILD_BUDGET_USD` and `MAX_TICKET_USD` with their defaults and meanings, and the `MAX_BUDGET_USD` row says it covers every phase except the build.

## Non-goals

- A cap per ticket set from the form or the card. There is one cap for all tickets, set by `MAX_TICKET_USD`.
- Daily or global spending limits across tickets.
- Changing `MAX_TURNS`, or splitting it per phase.
- Showing the cap anywhere but the ticket card (drawer, Debug tab).
- Stopping a ticket at the cap partway through a run, beyond the cut-down budget in R7.
- Keeping a held run across a server restart.

## Open questions

None
