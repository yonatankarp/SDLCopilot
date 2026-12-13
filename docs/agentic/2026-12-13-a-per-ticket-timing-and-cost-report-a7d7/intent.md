# Intent: A per-ticket timing and cost report

| | |
|---|---|
| Ticket | `t-mxlx7ap5-a7d7` |
| Created | 2026-12-13 14:09:44 UTC |
| Branch | `agent/a-per-ticket-timing-and-cost-report-a7d7` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

The retro on #26 and #27 (time per status, agent time against waiting time, how often it needed you, cost) was done by hand from the database.

## Proposed outcome

- Each ticket gets a report artifact: time in each status, agent working time against waiting-for-you time, the number of asks and why, runs and cost per phase.
- A board view or command totals it across tickets.

## Affected users and systems

Artifacts, the status log, debug items.

From GitHub issue yonatankarp/SDLCopilot#60: A per-ticket timing and cost report
https://github.com/yonatankarp/SDLCopilot/issues/60
