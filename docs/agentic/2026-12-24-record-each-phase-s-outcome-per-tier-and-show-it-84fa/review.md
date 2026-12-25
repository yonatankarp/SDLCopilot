# Review: Record each phase's outcome per tier and show it on the Report

| | |
|---|---|
| Ticket | `t-my1rezho-84fa` |
| Rounds | 1 |

## Round 1: passed

2026-12-25 00:25:45 UTC · strong (high), opus

The change does what the spec and plan ask. Each run now saves a `fixKind`. The right enqueues set it: checks, review, security (escalated rounds included), CI, and spec/plan revisions. PR comments, conflicts and your follow-ups leave it unset. The Report works out the outcome per phase and tier from the saved runs and shows a sectioned "Tiers per phase" block that follows the repo and date filters. Every acceptance criterion and every test the plan names is present, and they check what they claim. The plan computes the per-phase record from saved runs instead of storing a second copy; that is flagged openly and still meets R7, because the per-run data is stored and survives a restart.

### Acceptance criteria

- ✓ **AC1**: The gates revise paths set `fixKind: "revision"` (src/features/gates/index.ts). `phaseOutcomes` gives spec yes/0 and plan no/1, with tier, effort, model and cost. Tests: model.test.ts "phase outcomes: spec approved first time, plan revised once (AC1)", plus the gates.test.ts and auto-approve.test.ts fixKind assertions.
- ✓ **AC2**: The checks fix enqueue sets `fixKind: "checks"`. Test "build outcomes…" expects no, 1 round, cost 0.5. checks.test.ts asserts `[null, "checks", "checks"]`.
- ✓ **AC3**: Build with status `done` (Done column) and no fix: yes, 0, in model.test.ts "build outcomes…".
- ✓ **AC4**: Ship `run()` passes fixKind only for CI. The comments and conflicts runs record null (ship.test.ts assertions). The model test expects yes, 0, and cost 1.2 including those runs.
- ✓ **AC5**: The escalated enqueue sets fixKind and the strong model. Rows are split per tier in `phaseOutcomes`. The model test checks balanced {1,1,1} and strong {0 runs, 1 round, 0.7, avg null, "— (1 in all)"}, plus a CI fix counting 1 round. review.test.ts checks fixKinds and tiers, and ship.test.ts checks `fixKind: "ci"`.
- ✓ **AC6**: Untracked phases give `firstPass` "n/a" and fixRounds null. `tierCells` shows "not applicable". Test "reviewer phases show runs and cost, not first pass (AC6)" asserts there is no "0".
- ✓ **AC7**: `tierTable` counts passed, failed and open, and computes the rate over decided runs only. Test "first-pass rate leaves out open runs (AC7)" checks 3 runs, 50%, the "1 still open" note, and an average of 1/3.
- ✓ **AC8**: `aggregate` builds `tiers` from the filtered reports only. route.test.ts "tiers per phase follow the repo and date filters (AC8)" covers the repo+from filter, no filter, and a matching ticket with no runs giving []. In the UI, `tierSection` shows a one-line "No agent runs match these filters.".
- ✓ **AC9**: `known` needs the `fixKind` key. Missing tier maps to "", labelled "tier not recorded". Test "tickets from before outcomes load as unknown (AC9)" checks unknown/withData and the "unknown" cells.
- ✓ **AC10**: Every run's cost goes to exactly one phase/tier entry, and `aggregate.totals.cost` is the sum of costByPhase over the same `tree.runs`. Test "tier costs add up to the runs' cost (AC10)".
- ✓ **AC11**: `tierSection` in public/js/features/report.js adds the "Tiers per phase" heading, a one-line note naming TIER_*, and one card per phase with one row per tier. The e2e heading assertion is in lab.spec.ts.
- ✓ **AC12**: Recording tests are in gates, auto-approve, checks, review, security and ship. Report tests are in model.test.ts and route.test.ts. The existing tests are untouched, and `npx tsc && npm test` passes.

### Planned tests

- ✓ **model: phase outcomes: spec approved first time, plan revised once (AC1)**: test/features/report/model.test.ts
- ✓ **model: build outcomes: check fix, clean pass, PR comments and conflicts, still running (AC2, AC3, AC4)**: model.test.ts; `merged` was already in STATUSES
- ✓ **model: an escalated fix counts under strong; a CI fix is a fix round (AC5)**: model.test.ts
- ✓ **model: reviewer phases show runs and cost, not first pass (AC6)**: model.test.ts
- ✓ **model: first-pass rate leaves out open runs (AC7)**: model.test.ts
- ✓ **model: tickets from before outcomes load as unknown (AC9)**: model.test.ts; ticketReport runs through `make`, and renderReportMarkdown is wrapped in doesNotThrow
- ✓ **model: tier costs add up to the runs' cost (AC10)**: model.test.ts
- ✓ **model: tier groups come in phase order**: model.test.ts
- ✓ **route: tiers per phase follow the repo and date filters (AC8)**: test/features/report/route.test.ts
- ✓ **gates.test.ts spec revision fixKind**: Spec runs `[null, "revision"]` and the first plan run null
- ✓ **auto-approve.test.ts plan revision fixKind**: Plan runs `[null, "revision", "revision"]`
- ✓ **checks.test.ts last fix round escalation**: fixKinds `[null, "checks", "checks"]` and last tier MODELS.plan.tier; MODELS is imported
- ✓ **review.test.ts escalation**: fixKinds `[null, "review", "review"]` and tiers `[build, build, strong]`
- ✓ **security.test.ts blocking finding**: Build runs' fixKind `[null, "security"]`
- ✓ **ship.test.ts CI / comments / conflict**: The last run item's fixKind is "ci", null and null in the three named tests
- ✓ **e2e lab.spec.ts Tiers per phase heading**: Heading visibility assertion before the axe scan

### Suggestions

- **`step.name as FixKind` is an unchecked cast** (`src/core/review-step.ts`): Both fix enqueues record `fixKind: step.name as FixKind`. That is right for today's two steps, review and security. But any future reviewStep with another name would quietly record a value outside the FixKind union, and the type checker would not catch it. A typed `fixKind` field on the step definition, or a `satisfies` check, would keep this honest.
- **Phase card titles have the same heading level as the section heading** (`public/js/features/report.js`): `tierSection` puts each phase card's title, which is an `h3` from `card()`, under the section heading "Tiers per phase", which is also an `h3`. To a screen reader the phases are siblings of the section, not part of it. Using `h4` for the card titles in this section would make the outline match the visual grouping. axe won't flag this, so it is only a polish point.
