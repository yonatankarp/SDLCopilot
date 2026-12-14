# Spec: A per-ticket timing and cost report

| | |
|---|---|
| Ticket | `t-mxlx7ap5-a7d7` |
| State | approved |
| Versions | 1 |

## Spec

## Problem

To look back at a ticket (or a group of them), for example the retro on #26 and #27, someone has to query the database by hand. They need to know how long the ticket spent in each status, how the agent's working time compares with time spent waiting for you, how often and why it needed you, and how many runs it took and what each phase cost. The Debug tab shows some of this, but only live and for one ticket at a time. Nothing records it in the ticket's audit trail, and nothing totals it across tickets.

## Requirements

**Per-ticket report artifact**

- R1. Each ticket's audit trail gets a new file, `report.md`, alongside the existing artifacts (intent, spec, plan, verification, review, approvals). It is rendered from the database, like the other artifacts.
- R2. `report.md` is re-rendered and committed at every milestone, just as the other artifacts are, so the version committed at the last milestone before shipping is the final one. If the report can't be written, the ticket behaves as it does today for any artifact failure: a visible error card, and the ticket carries on.
- R3. The report states the moment its numbers were computed ("as of …"). Any status the ticket is still in counts up to that moment.
- R4. **Time in each status:** one row per status the ticket passed through, showing the status's label as the UI shows it and the total time spent in it. If a status was entered more than once, its times are added up and the number of entries is shown. Statuses in the Done and Stopped columns are listed, but their time is not counted (it is idle time after the work ended, which matches the Debug tab).
- R5. **Where the time went:** the same split the Debug tab shows today, so the two never disagree:
  - **Agent working:** Running-column statuses, except lab-run ones.
  - **Lab working:** running checks and shipping.
  - **Waiting for you:** Needs-you column.
  - **Waiting for CI:** In-review column.
  - **Queued:** shown only when non-zero.

  Each row gives the time and its share of the total, and the total is shown as well.
- R6. **Asks** (how often the ticket needed you), counted in two groups:
  - **Tool asks:** each tool call that asked you (a permission prompt, or a sandboxed command the SDK flagged) and each question the agent asked you. These are counted and grouped by reason, exactly as the Debug tab groups them today.
  - **Gates:** each time the ticket entered a Needs-you status other than "Answer needed" (needs_input), grouped by the status's label: Approve spec, Approve plan, Decision needed, Checks failed, Review failed, Ship failed, PR needs you, and any Needs-you status a feature adds later. "Answer needed" is left out because it is the state a tool ask puts the ticket in, so counting it would count that ask twice.

  The report shows the total for each group, the overall total, and the per-reason counts, most common first.
- R7. **Runs and cost per phase:** one row per phase that ran, in the order its first run started. Each row shows the number of runs, the model(s) used, and the cost. The ticket's total cost is shown too. Runs that ended in an error are counted, and the number that failed is shown.
- R8. **Missing or partial data:** some tickets have no status log or run records for part of their life, because they were created before those were recorded. For such a ticket the report says which sections are incomplete and why. It does not present missing data as zero. Any section with nothing to show (for example no asks) says so in words.

**Cross-ticket Report screen**

- R9. The UI gets a Report screen, reachable from the main navigation, that totals the same measures across tickets.
- R10. By default the screen covers all tickets. It can be filtered by repository and by creation-date range (from/to, inclusive), and every number on the screen reflects the current filter.
- R11. The screen shows one row per ticket, with these columns:
  - title
  - repository
  - current status
  - created date
  - agent working time
  - lab working time
  - waiting-for-you time
  - waiting-for-CI time
  - queued time
  - number of asks (tool asks + gates)
  - number of runs
  - cost

  Below the rows is a totals row. Each row links to its ticket.
- R12. Across the tickets in the filter, the screen also shows:
  - the time split (R5) as totals and shares
  - asks by reason (R6), most common first
  - runs and cost per phase (R7)
- R13. The screen's numbers come from the same calculations as the per-ticket report and the Debug tab. For any single ticket, its row matches that ticket's report and Debug tab when computed at the same moment.
- R14. A ticket that is still active is marked as in progress on the screen, and its numbers count up to the moment the screen was loaded or refreshed. Tickets whose data is partial (R8) are marked, and the totals note that they include partial data.
- R15. If no tickets match the filter, the screen says so and shows no totals. An empty database is handled the same way.

## Acceptance criteria

- AC1. Given a ticket that reaches the spec-approved milestone, when the audit trail is committed, then `report.md` is in the ticket's `docs/agentic/<date>-<slug>-<id>/` folder, in the same commit as the other artifacts, with an "as of" time.
- AC2. Given a ticket whose status log is queued (1 min) → running (10 min) → spec_review (30 min) → running (5 min) → done, when its report is rendered, then:
  - Time in each status shows Running at 15 min with 2 entries, Approve spec at 30 min, and Queued at 1 min.
  - Done's time is not counted.
  - The split shows Agent working 15 min, Waiting for you 30 min and Queued 1 min, totalling 46 min.
- AC3. Given a ticket with 2 permission prompts not covered by the lab's rules, 1 question from the agent, and status entries spec_review ×2, plan_review ×1 and needs_input ×3, when its report is rendered, then:
  - Tool asks total 3 ("Not covered by the lab's rules" 2, "The agent asked a question" 1).
  - Gates total 3 ("Approve spec" 2, "Approve plan" 1).
  - Asks total 6, and needs_input adds nothing.
- AC4. Given a ticket with 2 spec runs ($0.40), 1 plan run ($0.30), and 3 build runs ($1.20, one of which failed), when its report is rendered, then:
  - The phases are listed in the order spec, plan, build.
  - Each row shows its run count, model(s) and cost.
  - Build shows 1 failed run.
  - The total is $1.90.
- AC5. Given a ticket created before the status log existed, when its report is rendered, then the time sections say the timing data is incomplete for that ticket and why, rather than showing zero.
- AC6. Given a ticket with no asks, when its report is rendered, then the asks section says there were none.
- AC7. Given that rendering `report.md` fails at a milestone, when the milestone is recorded, then an error card appears on the ticket and the ticket's status and run are unaffected.
- AC8. Given a ticket at any moment, when its Debug tab, its Report-screen row and a freshly rendered `report.md` are compared, then the time split, ask count, run count and cost are identical.
- AC9. Given tickets in repos A and B created on several dates, when the Report screen is filtered to repo A between two dates, then only repo A's tickets created on those dates (inclusive) are listed, and every total, split, ask breakdown and per-phase row is recomputed for that set.
- AC10. Given the Report screen with no filters, when it loads, then every ticket is listed with all the columns in R11 and a totals row whose values equal the sum of the rows.
- AC11. Given a ticket that is currently running, when the Report screen is loaded twice a minute apart, then that ticket is marked in progress and its agent working time has grown by about a minute.
- AC12. Given a filter that matches no tickets, when the Report screen loads, then it shows a "no tickets match" message and no totals.
- AC13. Given a row on the Report screen, when it is clicked, then the ticket it belongs to opens.

## Non-goals

- Changing how status time, asks or cost are recorded. The report uses the status log, run records and requests as they are stored today.
- Backfilling missing history for older tickets.
- Updating `report.md` after the worktree is gone (merged or closed PR). Time spent waiting on the PR after the last milestone appears only on the Report screen.
- A CLI command or an export (CSV or similar) of the totals.
- Budgets, alerts or targets based on these numbers.
- Analysing or comparing individual people. The report describes tickets, not the users who answered them.
- Changing the Debug tab, apart from it agreeing with the report (R13).

## Open questions

None.
