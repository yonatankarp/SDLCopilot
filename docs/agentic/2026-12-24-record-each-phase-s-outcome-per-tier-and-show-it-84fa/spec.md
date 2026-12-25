# Spec: Record each phase's outcome per tier and show it on the Report

| | |
|---|---|
| Ticket | `t-my1rezho-84fa` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The `TIER_*` defaults (which tier and effort each phase runs on) are set by guesswork today. The lab saves each agent run's phase, tier, effort, model and cost, but not whether the phase's work passed first time or how many fix rounds it needed. Without that, the user can't tell whether a cheaper tier is good enough or whether a phase needs a stronger one. This change records each phase's outcome per tier and shows it on the Report screen, so the defaults can be set from data.

## Requirements
**What a "phase run" is**

R1. **Spec and plan.** Each ticket has at most one spec run and one plan run. A ticket that skips the spec has no spec run.
- First pass is *yes* when the user approves the document without asking for a revision. It is *no* as soon as a revision is requested.
- Each revision counts as one fix round. That includes the user's revision requests, and for the plan, a revision after a failed plan check.

R2. **Build.** Each ticket has at most one build run.
- These runs count as its fix rounds: fix after checks, fix after review, fix after security review (escalated rounds included), and fix runs the PR watch starts because CI failed.
- These runs never count as fix rounds: runs for new PR comments, runs for merge conflicts, and runs that start from the user's own follow-up message.
- First pass is *yes* when the ticket reaches the Done column with no counted fix round. It is *no* as soon as a counted fix round starts.

R3. **Undecided outcome.** In any other case the first-pass result is undecided. Examples: the ticket is still in progress, or it was cancelled or stopped before an outcome. An undecided run still counts in runs and cost.

R4. **Reviewer and other phases.** Review, security review, plan check, retro, and any other phase without its own fix rounds count every agent run as one run with its cost. Their first-pass result and fix rounds are *not applicable*, not zero.

**Tier attribution**

R5. A phase run is grouped under the tier its first agent run ran on.
- A fix round counts under the tier that fix ran on, and its cost goes there too. This applies to an escalated review or security fix on `strong`, and to the last check-fix round on the plan's model.
- Such a round adds to that tier's fix rounds and cost, not to its run count.
- The phase run it belongs to keeps its own tier and is not first pass.

R6. For a phase run (spec, plan, build), cost means the cost of all agent runs in that phase on that tier. That includes the first run, its fix rounds, and the build-session runs that don't count as fix rounds (PR comments, conflicts, the user's follow-ups). So the table's total cost equals the Report's total agent-run cost for the same filters.

**What is recorded**

R7. For each phase run, the lab stores:
- the phase
- the tier, effort and model
- the first-pass result: yes, no, undecided, or not applicable
- the number of fix rounds
- the cost

Each agent run in the build's session also stores whether it is a counted fix round, and which kind: checks, review, security, CI, or not a fix round. The record stays correct after a server restart, and it is updated as the ticket moves on.

**The Report**

R8. The Report screen gets a new section with its own short heading and a one-line note. The note says what the section is for: choosing the `TIER_*` defaults from how each tier's work went.
- Rows are grouped per phase, in phase order (spec, plan, plan check, build, review, security, retro, then any other phase).
- Each phase is its own block, with one row per tier: strong, balanced, fast, then "tier not recorded".
- Each row shows:
  - the number of runs
  - the first-pass rate
  - the average fix rounds
  - the total cost
  - the cost per run
  - the efforts and models seen under that tier, as secondary text

The section follows the repo's sectioned UI design. It must be easy to scan, and must not be one long flat table.

R9. **First-pass rate.** This is the share of the row's runs with a decided result (yes or no) that passed first time. Undecided runs are left out of the rate, and the row shows how many were left out (for example "2 still open"). A row with no decided runs shows "unknown", not 0%.

R10. **Average fix rounds.** This is the row's counted fix rounds (including rounds attributed to this tier under R5) divided by the row's runs that have fix-round data. A row with fix rounds but no such runs shows "—", and its total number of fix rounds is still shown.

R11. A *not applicable* value (R4) is shown as "not applicable" or left blank, never as 0 or 0%.

R12. The section honours the Report's existing repo filter and date filters (from/to, by the day the ticket was created), like the rest of the screen. When no runs match, it says so in one line instead of showing an empty table.

**Older tickets**

R13. Tickets from before this change load without errors.
- Their agent runs still count in runs and cost, under the phase and tier they recorded. Runs with no tier go under "tier not recorded".
- Their first-pass result and fix rounds are unknown. They are left out of the first-pass rate and average fix rounds, and are never shown as zero.
- Past runs are not reconstructed from history (no backfill).

## Acceptance criteria
AC1. Given a ticket whose spec was approved with no revision, and whose plan was revised once at the user's request and then approved, the stored record shows:
- spec: first pass yes, 0 fix rounds
- plan: first pass no, 1 fix round

Each record carries its phase, tier, effort, model and cost.

AC2. Given a build on balanced, then one check-fix run, then a passing review, then merged, the build record shows first pass no and 1 fix round. Its cost is the build run's cost plus the fix run's cost.

AC3. Given a build that passes checks, review and security review with no fix run and reaches Done, the record shows first pass yes and 0 fix rounds.

AC4. Given a merged ticket whose only build-session follow-ups were a PR-comment run and a conflict run, the build record shows 0 fix rounds and first pass yes. The cost of those runs still counts in the build row's cost.

AC5. Given a build on balanced with one review-fix round on balanced, then one escalated review-fix round on strong, the Report shows:
- build·balanced: 1 run, first pass no, 1 fix round
- build·strong: 0 runs, 1 fix round, the escalated round's cost, average fix rounds "—"

Separately, a CI-fix run on an open pull request counts as one fix round on the build record.

AC6. Given review, security review and plan check runs, the Report shows their run counts and costs per tier. First-pass rate and average fix rounds read "not applicable" (or are blank), not 0 or 0%.

AC7. Given three build runs on balanced in the filtered range (one first pass yes, one first pass no, one still in progress), the build·balanced row shows:
- 3 runs
- a 50% first-pass rate
- a note that 1 run is still open

The average fix rounds is taken over the runs with fix-round data.

AC8. Given tickets in two repos and on two creation days, choosing one repo, or a from/to range, changes the new section's numbers to only the matching tickets, the same as the rest of the Report. A filter that matches no runs shows a one-line "no runs" message.

AC9. Given a ticket created before this change (runs with phase, tier, model and cost but no outcome data, and one run with no tier), the Report loads without error.
- Its runs and cost appear under their phase and tier, and the tierless run appears under "tier not recorded".
- A row made only of such runs shows the first-pass rate and average fix rounds as "unknown" (or "—"), not 0.

AC10. For any filter, the sum of the new section's costs equals the Report's existing total agent-run cost.

AC11. The new section has a heading and a one-line note. It is laid out as one block per phase, with one row per tier.

AC12. Automated tests cover both parts:
- the recording, AC1–AC5
- the Report section, AC6–AC10

The Report's existing tests still pass.

## Non-goals
- Changing the `TIER_*` defaults, or suggesting values automatically.
- Showing these outcomes in each ticket's `report.md` or the Debug tab.
- Rebuilding outcomes for past tickets from their history (no backfill).
- Counting PR-comment runs, conflict runs or the user's follow-up runs as fix rounds.
- Giving the reviewer phases (review, security review, plan check) a first-pass rate or fix rounds of their own.
- New Report filters, beyond the existing repo and date filters.

## Open questions
None
