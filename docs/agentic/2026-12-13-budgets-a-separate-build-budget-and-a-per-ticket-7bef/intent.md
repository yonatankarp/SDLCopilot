# Intent: Budgets: a separate build budget and a per-ticket cost cap

| | |
|---|---|
| Ticket | `t-mxlx6wyg-7bef` |
| Created | 2026-12-13 14:09:27 UTC |
| Branch | `agent/budgets-a-separate-build-budget-and-a-per-ticket-7bef` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

`MAX_BUDGET_USD` is $1 per run, so a long build stops on budget well before `MAX_TURNS` (80). Nothing caps a whole ticket: #27 cost $8.51 across its runs.

## Proposed outcome

- A build budget separate from the other phases' (e.g. `MAX_BUILD_BUDGET_USD`).
- A per-ticket cap (`MAX_TICKET_USD`): a ticket that reaches it stops at "Needs you" with its cost so far, instead of starting another run.
- The ticket card shows cost against the cap.

## Affected users and systems

The runner, settings, the board.

## Constraints

Defaults keep today's behavior roughly the same. Documented in `docs/guide/configuration.md`.

From GitHub issue yonatankarp/SDLCopilot#53: Budgets: a separate build budget and a per-ticket cost cap
https://github.com/yonatankarp/SDLCopilot/issues/53
