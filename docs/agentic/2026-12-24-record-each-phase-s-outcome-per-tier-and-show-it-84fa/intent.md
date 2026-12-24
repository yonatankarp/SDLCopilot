# Intent: Record each phase's outcome per tier and show it on the Report

| | |
|---|---|
| Ticket | `t-my1rezho-84fa` |
| Created | 2026-12-24 16:12:06 UTC |
| Branch | `agent/record-each-phase-s-outcome-per-tier-and-show-it-84fa` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#223: Record each phase's outcome per tier and show it on the Report
https://github.com/yonatankarp/SDLCopilot/issues/223

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
For each ticket's phase runs, record:
- the phase;
- the tier, effort and model;
- whether it passed first time (no fix rounds needed);
- the number of fix rounds;
- the cost.

On the Report screen, add a section with a table grouped per phase and tier, so the `TIER_*` defaults can be set from data. It follows the repo's sectioned UI design: a short heading, a one-line note, and easy to scan.

Escalated fix rounds (from the escalation ticket) count under the tier they ran on.

**Acceptance criteria**
- Each phase run stores phase, tier, effort, model, first-pass result, fix rounds and cost.
- The Report shows, per phase and tier: the number of runs, the first-pass rate, the average fix rounds and the cost. It honours the Report's existing repo and date filters.
- Tickets from before the change appear without errors (missing data is shown as unknown or left out, not as zero).
- Tests cover the record and the Report table.

**To decide in its spec:** what counts as "a run" for phases without fix rounds (spec, plan), and whether the build's check-fix and CI-fix runs count as fix rounds.

---
Split from yonatankarp/SDLCopilot#219 (https://github.com/yonatankarp/SDLCopilot/issues/219) by SDLCopilot: that issue was too big for one ticket.
</issue>
