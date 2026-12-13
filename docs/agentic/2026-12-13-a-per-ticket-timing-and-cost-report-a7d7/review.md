# Review: A per-ticket timing and cost report

| | |
|---|---|
| Ticket | `t-mxlx7ap5-a7d7` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 21:42:56 UTC · strong (high), opus

The change does what the spec asks. It adds `report.md` through the existing artifacts pipeline, the `GET /api/report` route with repo and date filters, and the Report screen. All three are built on the Debug tab's `timeSplit`, `buildTree`, `askGroups` and `costByPhase`. Every acceptance criterion and every test the plan names is there. The plan was unsure whether `costUsd` is the ticket's cumulative cost; the builder settled it correctly (src/core/runner.ts:257 sets costUsd = priorCost + the session's cost). The departures from the plan are file locations only.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts `artifacts` returns `report.md` through the existing `recordArtifacts` pipeline, so it lands in the same commit as the other artifacts. artifacts.test.ts "report.md is committed with the other artifacts: AC1" checks that report.md and intent.md are both in HEAD and that the file has an "As of" line.
- ✓ **AC2**: `statusRows` adds up time per status and counts entries; `counted` is false for the Done and Stopped columns, and the markdown shows "not counted (finished)" for those rows. The split comes from `timeSplit`. model.test.ts "statusRows and split: AC2" checks Running 15m ×2, Approve spec 30m, Queued 1m, done not counted, and a total of 46m.
- ✓ **AC3**: `gateAsks` skips needs_input and counts only Needs-you statuses, by label. Tool asks come from `askGroups` with the same input `asksCard` uses. model.test.ts "asks: AC3" checks tool 3 (2 + 1), gates 3 (2 + 1) and a total of 6.
- ✓ **AC4**: `costByPhase` now counts failed runs per phase; the report keeps the phases in first-run order. Each markdown row has Runs, Failed, Models and Cost. model.test.ts "phases: AC4" checks the order spec, plan, build, build failed = 1, and a cost of 1.9.
- ✓ **AC5**: `partial.timing` is true when the timeline is empty or starts after createdAt. The markdown writes a "Timing data is incomplete" note in both time sections, and "No status history recorded." when the log is empty. Covered by model.test.ts "partial timing: AC5".
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." when the asks total is 0. Covered by model.test.ts "no asks: AC6".
- ✓ **AC7**: A throwing `artifacts` section is caught by the artifacts feature's milestone try/catch (src/features/artifacts/index.ts:29) and becomes an error card. recording.test.ts "a report section that throws becomes an error card: AC7" checks that the ticket still reaches done and that the error card appears.
- ✓ **AC8**: The report takes its split, tool asks and cost straight from the Debug tab's functions, and `rowOf` reads from the report. model.test.ts "same numbers as the Debug tab: AC8" compares the report with `timeSplit`, `askGroups` and `costByPhase`, and with `rowOf`.
- ✓ **AC9**: `matchesFilter` compares the repo exactly and the UTC day inclusively. The route filters tickets first and then builds `rows` and `summary` from that set only. Covered by model.test.ts "matchesFilter: AC9" and route.test.ts "filters by repo and date: AC9".
- ✓ **AC10**: public/js/features/report.js renders all 12 R11 columns and a `<tfoot>` totals row from `summary.totals`. model.test.ts "aggregate: AC10" checks that each total equals the sum of the rows.
- ✓ **AC11**: The route computes every report with a single `asOf = now()`, and `active` comes from the status's column. route.test.ts "a running ticket grows and is active: AC11" checks that agent time grows by 60_000 and that the ticket is marked active.
- ✓ **AC12**: `aggregate([])` returns `{count:0}`. The screen then shows only "No tickets match these filters." and no totals. Covered by model.test.ts "aggregate: empty: AC12" and route.test.ts "no match: AC12".
- ✓ **AC13**: In public/js/features/report.js, a row's onclick (and Enter key) calls `select(r.id)` from core/drawer.js, which opens the ticket's drawer. The plan leaves this to a manual check.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: Added. Checks failed 1 and runs 2.
- ✓ **report/model.test.ts: statusRows and split: AC2**: Present.
- ✓ **report/model.test.ts: asks: AC3**: Present. Uses two 'asked you' tool results, one AskUserQuestion request, and spec_review ×2, plan_review ×1, needs_input ×3.
- ✓ **report/model.test.ts: phases: AC4**: Present. Order, failed count and cost within 1e-9.
- ✓ **report/model.test.ts: partial timing: AC5**: Present. Covers the note, the absence of a `Total | 0s` row, and an empty timeline giving "No status history recorded."
- ✓ **report/model.test.ts: partial runs**: Present. costUsd 1 against runs worth 0.2 gives the incompleteness note.
- ✓ **report/model.test.ts: no asks: AC6**: Present.
- ✓ **report/model.test.ts: markdown sections: AC1 content**: Present. Covers As of, the four headings in order, and (in progress) only for an active ticket.
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: Present. Checks split deep-equal, tool-ask total, cost, runs, and the `rowOf` values.
- ✓ **report/model.test.ts: aggregate: AC10**: Present. Covers totals equal to the row sums, asks merged by reason, and phases merged.
- ✓ **report/model.test.ts: aggregate: empty: AC12**: Present.
- ✓ **report/model.test.ts: matchesFilter: AC9**: Present. Covers repo match and mismatch, and inclusive bounds at 23:59Z.
- ✓ **report/route.test.ts: filters by repo and date: AC9**: Present.
- ✓ **report/route.test.ts: no match: AC12**: Present.
- ✓ **report/route.test.ts: bad date gives 400**: Present. Expects an HttpError with status 400.
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: Present. Uses an injected `now`.
- ✓ **report/route.test.ts: artifacts gives report.md**: Present.
- ✓ **artifacts/recording.test.ts: a report section that throws becomes an error card: AC7**: Present, modeled on the existing disk-full test.
- ✓ **artifacts/artifacts.test.ts: report.md is committed with the other artifacts: AC1**: Present. Uses `git show --name-only HEAD` to check report.md next to intent.md.

### Suggestions

- **The model lives somewhere other than where the plan put it** (`public/js/features/debug/report.js`): The plan put the pure model at `public/js/features/report/model.js`, with `duration` inside it. The change puts it at `public/js/features/debug/report.js`, moves `duration` to a new `public/js/core/format.js`, and imports from those paths in both the server feature and the tests. The file's header comment gives the reason (it sits next to the Debug tab's functions it is built on), and behaviour is unchanged. Still, a feature's model now lives in another feature's folder. Moving it to `features/report/model.js` would match the plan and the per-feature layout the rest of the code uses.
- **With an empty status log, the time split still shows a table of zeros** (`public/js/features/debug/report.js`): When `timeline` is empty, "Time in each status" correctly says "No status history recorded." But "Where the time went" still renders the split table, with every row at 0s and "Total | 0s | —". The incompleteness note is above it, but R8 asks that missing data not be shown as zero. For an empty timeline, this section could print the note alone (or "No status history recorded.") instead of the table. The AC5 test only checks the non-empty partial case, so it doesn't catch this.
- **The timing note reads oddly when the log is empty** (`public/js/features/debug/report.js`): With an empty timeline, `timingNote` says "time before now (or all of it, if the log is empty) is missing." Here the whole log is missing, so a plain "No status history was recorded for this ticket, so all of its time is missing" would read better.
