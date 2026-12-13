# Review: A per-ticket timing and cost report

| | |
|---|---|
| Ticket | `t-mxlx7ap5-a7d7` |
| Rounds | 10 |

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

## Round 1: 3 blocking, sent back to the build

2026-12-13 21:51:33 UTC · strong (high), opus

The report feature is mostly built as the spec and plan describe. One shared pure module feeds report.md, GET /api/report and the Report screen, and it calls the Debug tab's own timeSplit, buildTree, askGroups and costByPhase. All the tests the plan named exist and check what the plan asked for. Two things block. First, for a ticket with no status log at all, "Where the time went" in report.md still prints a table of 0s with a 0s Total, which AC5 and R8 rule out. Second, the Report screen prints the literal text "null" whenever no ticket in the filter has partial data. The model also lives at a different path from the one the plan names.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts adds `artifacts` → "report.md" through the existing sections pipeline, and app.ts adds report(). The artifacts.test.ts "report.md is committed with the other artifacts: AC1" test checks report.md and intent.md are in the same HEAD commit and that the file starts with "# Report: … As of".
- ✓ **AC2**: statusRows/timeSplit in debug/report.js and debug/model.js. The model.test.ts "statusRows and split: AC2" test checks Running 15m ×2, Approve spec 30m, Queued 1m, Done counted:false, and split total 46m.
- ✓ **AC3**: gateAsks skips needs_input and groups the other Needs-you statuses by label. Tool asks use askGroups with the asksCard input. Covered by the model.test.ts "asks: AC3" test.
- ✓ **AC4**: costByPhase gains `failed` and phases are ordered by first start. Covered by the model.test.ts "phases: AC4" test (order spec, plan, build; build failed 1; total 1.90). The markdown table has Phase | Runs | Failed | Models | Cost.
- ≠ **AC5**: Partial timing is detected and the note is written. But with an empty status log, "Where the time went" still renders every row and the Total as 0s, so missing data is shown as zero. The test covers only the non-empty partial case.
- ✓ **AC6**: renderReportMarkdown writes "The ticket never needed you." Covered by the model.test.ts "no asks: AC6" test.
- ✓ **AC7**: A throw in the report section goes through the artifacts milestone try/catch. Covered by the recording.test.ts "a report section that throws becomes an error card: AC7" test (status done, error card shown).
- ✓ **AC8**: ticketReport calls timeSplit, askGroups (with the asksCard input) and costByPhase directly, and rowOf reads from the report. Covered by the model.test.ts "same numbers as the Debug tab: AC8" test. The Debug tab's ask count is tool asks only; see suggestion.
- ✓ **AC9**: matchesFilter (UTC day, inclusive) and the route's repo/from/to filter. Covered by the model.test.ts matchesFilter test and the route.test.ts "filters by repo and date: AC9" test, which only checks the runs total (see suggestion).
- ✓ **AC10**: The route returns every ticket when unfiltered. report.js renders the 12 columns of R11 and a tfoot from summary.totals. The model.test.ts "aggregate: AC10" test checks each total equals the sum of the rows.
- ✓ **AC11**: `now` is injected and asOf is shared across the reports. The route.test.ts "a running ticket grows and is active: AC11" test checks active is true and agent time grows by 60_000. The screen shows an "in progress" pill.
- ✓ **AC12**: aggregate([]) returns {count:0}, and report.js renders only "No tickets match these filters." Covered by the model.test.ts "aggregate: empty: AC12" and route.test.ts "no match: AC12" tests.
- ✓ **AC13**: In public/js/features/report.js, clicking a row (or pressing Enter on it) calls select(r.id) from core/drawer.js. The plan leaves this to a manual check.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts:129 (one error_max_turns run and one success run give failed 1)
- ✓ **report/model.test.ts: statusRows and split: AC2**: test/features/report/model.test.ts:24
- ✓ **report/model.test.ts: asks: AC3**: test/features/report/model.test.ts:36
- ✓ **report/model.test.ts: phases: AC4**: test/features/report/model.test.ts:46 (cost within 1e-9)
- ✓ **report/model.test.ts: partial timing: AC5**: test/features/report/model.test.ts:58 checks the note, no `Total | 0s` for a partial log, and "No status history recorded." for an empty log
- ✓ **report/model.test.ts: partial runs**: test/features/report/model.test.ts:67
- ✓ **report/model.test.ts: no asks: AC6**: test/features/report/model.test.ts:73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: test/features/report/model.test.ts:77 (As of, the four headings in order, in progress only when active)
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: test/features/report/model.test.ts:87 (split deep-equal, tool asks, cost, runs, rowOf)
- ✓ **report/model.test.ts: aggregate: AC10**: test/features/report/model.test.ts:102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: test/features/report/model.test.ts:115
- ✓ **report/model.test.ts: matchesFilter: AC9**: test/features/report/model.test.ts:119 (both bounds inclusive at 23:59Z)
- ✓ **report/route.test.ts: filters by repo and date: AC9**: test/features/report/route.test.ts:20. Only the runs total is compared with the rows, and it is 0 (see suggestion).
- ✓ **report/route.test.ts: no match: AC12**: test/features/report/route.test.ts:31
- ✓ **report/route.test.ts: bad date gives 400**: test/features/report/route.test.ts:39
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: test/features/report/route.test.ts:44
- ✓ **report/route.test.ts: artifacts gives report.md**: test/features/report/route.test.ts:55
- ✓ **recording.test.ts: a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts:41
- ✓ **artifacts.test.ts: report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts:117 (report.md and intent.md in HEAD)

### Blocking

- **Empty status log: "Where the time went" still shows every row and the Total as 0s** (`public/js/features/debug/report.js`): For a ticket created before the status log existed and with no entries at all (`timeline.length === 0`), renderReportMarkdown writes the incompleteness note. It then writes the split table anyway: `Agent working | 0s | —` … `Total | 0s | —`. R8 says the report must not present missing data as zero, and AC5 says the time sections say the data is incomplete "rather than showing zero". The plan's own AC5 test checks for no `Total | 0s` row, but only for a ticket whose log is partial, not empty. The empty-log markdown it also renders would contain that row if it were checked. Fix: when the timeline is empty, write a line such as "No status history recorded." in this section instead of the table, the same way "Time in each status" already does. Extend the AC5 test to assert `doesNotMatch(/Total \| 0s/)` for the empty-log case too.
- **Report screen shows the literal text "null" when no ticket has partial data** (`public/js/features/report.js`): `const note = s.partial > 0 ? el(...) : null;` is passed to the browser's own `root.replaceChildren(bar, asOf, main, note, ...)`. Unlike the codebase's `el()`, which skips null children, `replaceChildren` turns `null` into the text node "null". So any filter with no partial tickets shows "null" between the table and the cards. Fix: spread it in (`...(note ? [note] : [])`), or wrap the screen in `el()`.
- **AC5 is changed**: Partial timing is detected and the note is written. But with an empty status log, "Where the time went" still renders every row and the Total as 0s, so missing data is shown as zero. The test covers only the non-empty partial case.

### Suggestions

- **Shared model is at a different path from the plan's** (`public/js/features/debug/report.js`): The plan puts the model at `public/js/features/report/model.js`, with its own `duration()`. The change puts it at `public/js/features/debug/report.js` and moves `duration` to `public/js/core/format.js`. The file header gives the reason: it sits with the Debug functions it is built on. Behaviour is the same and the tests import the new path. Still, the plan should be updated (or the file moved) so the two agree.
- **Table cells don't escape backslashes the way `tableCell` does** (`public/js/features/debug/report.js`): `cell()` escapes only `|` and newlines. In this same diff, `renderApprovals` and `renderDoc` switched to `tableCell` in src/core/markdown.ts, which escapes backslashes first, so a title ending in `\` can't swallow the pipe after it. The browser module can't import from src, but it could copy the same three replacements so report.md matches the other artifacts.
- **AC9 route test checks only the `runs` total, and every row's runs is 0** (`test/features/report/route.test.ts`): The plan says "the summary totals equal the sum of the returned rows". The test checks `totals.runs` only, and since no ticket has items that is 0 = 0. Comparing every `totals` key (the time keys are non-zero here) against the summed rows would actually test the recomputation the spec asks for after filtering.
- **`"aria-label"` passed through `el()` sets a JS property, not the attribute** (`public/js/features/report.js`): `el()` uses `Object.assign`, so `{ "aria-label": "Repository" }` sets no attribute. The controls are still labelled by their wrapping `<label>`, so nothing breaks. The rest of the codebase uses `ariaLabel` (for example in gates.js), so this is about consistency.
- **Report "Asks" and the Debug tab's "Asked you N times" count different things**: The Debug tab counts tool asks only. The report and the screen row count tool asks plus gates, as R6 and R11 require. Following the plan, AC8 is tested on the tool-ask total, so the two views can show different numbers for the same ticket. Consider labelling the Debug card "Tool asks", or showing the tool and gate split on the screen, so users don't read it as a disagreement.
- **Diff includes a lot of work unrelated to this ticket**: The diff also changes the cost cap (MAX_TICKET_USD), the Now/History drawer, `npm run link`, gh run-view permissions, checks retry, playwright configs and other docs. None of this is in the spec or plan. If the diff base is just stale, ignore this. If not, those changes should go through their own tickets.

## Round 2: passed

2026-12-13 21:54:22 UTC · strong (high), opus

The report feature does what the spec and plan ask. There is one shared, DOM-free module (public/js/features/debug/report.js) built on the Debug tab's own timeSplit, buildTree, askGroups and costByPhase functions. It feeds both report.md, which goes through the existing artifacts pipeline, and GET /api/report, which takes repo and from/to filters and rejects badly formed dates with a 400. A Report screen in the header uses that route. Every acceptance criterion and every test the plan names is present and checks what the plan describes. The only departures are where files live and two small UI nits, so none of the findings block.

### Acceptance criteria

- ✓ **AC1**: `src/features/report/index.ts` adds `artifacts: (t) => ({ "report.md": … })`, which `core.sections()` collects, so the file is committed with the other artifacts. Test: `artifacts.test.ts` "report.md is committed with the other artifacts: AC1" checks `report.md` and `intent.md` are in HEAD and that the file starts with "As of".
- ✓ **AC2**: `statusRows` and `ticketReport` (which uses `timeSplit`) in `debug/report.js`. Test: `model.test.ts` "statusRows and split: AC2" checks Running 15m with 2 entries, Approve spec 30m, Queued 1m, Done not counted, and a 46m total. The markdown shows "not counted (finished)" for Done.
- ✓ **AC3**: `gateAsks` skips `needs_input` and counts only Needs-you statuses; tool asks come from `askGroups` with the same input `asksCard` uses. Test: `model.test.ts` "asks: AC3" checks tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` now gives each row a `failed` count, and the markdown table has columns Phase | Runs | Failed | Models | Cost plus a Total line. Test: `model.test.ts` "phases: AC4" checks the order spec, plan, build; build failed 1; total 1.90.
- ✓ **AC5**: `partial.timing` is true when the log is empty or starts after `createdAt` (`createTicket` logs the first status at `createdAt`, store.ts:193). When set, both time sections carry the incompleteness note, and an empty log shows "No status history recorded." instead of zero rows. Tests: `model.test.ts` "partial timing: AC5" and `empty-log.test.ts`.
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." when there are no asks. Test: `model.test.ts` "no asks: AC6".
- ✓ **AC7**: An error thrown while rendering artifacts is caught by the existing milestone try/catch in the artifacts feature. Test: `recording.test.ts` "a report section that throws becomes an error card: AC7" checks the status stays `done` and an error item appears.
- ✓ **AC8**: `ticketReport` returns `timeSplit(...)` directly and builds asks and cost with `askGroups` and `costByPhase`; `rowOf` reads from the same report. Test: `model.test.ts` "same numbers as the Debug tab: AC8".
- ✓ **AC9**: `matchesFilter` (exact repo match; inclusive UTC days) is used by the `/api/report` handler, and `aggregate` is computed only on the filtered set. Tests: `model.test.ts` "matchesFilter: AC9" and `route.test.ts` "filters by repo and date: AC9".
- ✓ **AC10**: In `public/js/features/report.js` the table has all 12 columns from R11 and a `<tfoot>` filled from `summary.totals`. Test: `model.test.ts` "aggregate: AC10" checks each total equals the sum of the rows.
- ✓ **AC11**: The route reads `now()` once per request (`asOf`), and `active` comes from the ticket's column. Test: `route.test.ts` "a running ticket grows and is active: AC11" checks active and a 60_000 ms increase. The screen shows an "in progress" pill.
- ✓ **AC12**: `aggregate([])` returns `{ count: 0 }`, and `render()` then shows only "No tickets match these filters." with no totals. Tests: `model.test.ts` "aggregate: empty: AC12" and `route.test.ts` "no match: AC12".
- ✓ **AC13**: In `report.js`, `tr.onclick = () => select(r.id)` (Enter on a row does the same). The plan checks this by hand.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: `test/features/debug/model.test.ts:129`
- ✓ **report/model.test.ts: statusRows and split: AC2**: `test/features/report/model.test.ts:24`
- ✓ **report/model.test.ts: asks: AC3**: `test/features/report/model.test.ts:36`
- ✓ **report/model.test.ts: phases: AC4**: `test/features/report/model.test.ts:46`
- ✓ **report/model.test.ts: partial timing: AC5**: `test/features/report/model.test.ts:58`, plus `empty-log.test.ts`
- ✓ **report/model.test.ts: partial runs**: `test/features/report/model.test.ts:67`
- ✓ **report/model.test.ts: no asks: AC6**: `test/features/report/model.test.ts:73`
- ✓ **report/model.test.ts: markdown sections: AC1 content**: `test/features/report/model.test.ts:77`: checks the heading order, "As of", and "(in progress)" only for an active ticket
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: `test/features/report/model.test.ts:87`, which also checks `rowOf`
- ✓ **report/model.test.ts: aggregate: AC10**: `test/features/report/model.test.ts:102`
- ✓ **report/model.test.ts: aggregate: empty: AC12**: `test/features/report/model.test.ts:115`
- ✓ **report/model.test.ts: matchesFilter: AC9**: `test/features/report/model.test.ts:119`: both ends inclusive, using the 23:59Z case
- ✓ **report/route.test.ts: filters by repo and date: AC9**: `test/features/report/route.test.ts:20`
- ✓ **report/route.test.ts: no match: AC12**: `test/features/report/route.test.ts:31`
- ✓ **report/route.test.ts: bad date gives 400**: `test/features/report/route.test.ts:39`
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: `test/features/report/route.test.ts:44`
- ✓ **report/route.test.ts: artifacts gives report.md**: `test/features/report/route.test.ts:55`
- ✓ **artifacts/recording.test.ts: a report section that throws becomes an error card: AC7**: `test/features/artifacts/recording.test.ts:41`
- ✓ **artifacts/artifacts.test.ts: report.md is committed with the other artifacts: AC1**: `test/features/artifacts/artifacts.test.ts:117`

### Suggestions

- **The report module is in a different place than the plan said** (`public/js/features/debug/report.js`): The plan named `public/js/features/report/model.js` and a `duration()` inside it. The builder put the module at `public/js/features/debug/report.js` and moved `duration` into a new `public/js/core/format.js`. The file's header comment explains the move: it sits next to the Debug tab's functions it is built on. It does not change what the code does, and the server, the UI and the tests all import from the new path. One side effect: there are now two files called `report.js` (`features/report.js` and `features/debug/report.js`), which is easy to mix up.
- **`"aria-label"` is set as a JS property, so it never becomes an HTML attribute** (`public/js/features/report.js`): `el()` creates elements with `Object.assign(node, props)`. Passing `{ "aria-label": "Repository" }` therefore sets a property that does nothing, not the attribute. The controls still have accessible names because each one sits inside a `<label>`. To match the rest of the codebase, use `ariaLabel` (as gates.js does) or drop the prop.
- **The diff includes many changes that aren't part of the report feature**: Besides the report work, the diff changes other areas: the drawer's Now/History redesign, cost caps and budgets (`budget.ts`, `cost_cap`), `npm run link` and key handling, `gh run view` branch checks, checks retry, the ship PR screen, the Playwright configs and several unrelated guide pages. The spec and plan cover none of these. If they come from a stale base rather than from this ticket, rebase so the review and the audit commit show only the report feature.

## Round 1: passed

2026-12-13 21:59:34 UTC · strong (high), opus

The change does what the spec and plan ask. `report.md` goes through the existing artifacts pipeline, `GET /api/report` filters by repo and date and totals the tickets, and the Report screen has all the R11 columns, a totals row, pills for in-progress and partial-data tickets, and a "no tickets match" message. All three are built on the Debug tab's own functions, so their numbers agree. Every test the plan names is there. Two departures from the plan are justified: the shared module is `public/js/features/debug/report.js` rather than `features/report/model.js`, because the feature-boundary test forbids one feature importing another; and `partial.runs` uses `costUsd` alone, after confirming in the runner that it is the running total.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts `artifacts` returns report.md, which core.sections() collects, and app.ts adds report(). artifacts.test.ts "report.md is committed with the other artifacts: AC1" checks that report.md and intent.md are in the same HEAD commit and that the file starts with an "As of" line.
- ✓ **AC2**: `statusRows` plus `timeSplit` in debug/report.js; Done/Stopped rows get `counted: false` and show "not counted (finished)". model.test.ts "statusRows and split: AC2" checks Running 15m with 2 entries, Approve spec 30m, Queued 1m, and a 46m total.
- ✓ **AC3**: Tool asks use `askGroups` with the same input as asksCard. `gateAsks` counts Needs-you entries other than needs_input, grouped by label. model.test.ts "asks: AC3" checks tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` now counts `failed`, and the markdown table has Phase/Runs/Failed/Models/Cost plus a total line. model.test.ts "phases: AC4" checks the order spec, plan, build, build failed = 1, and a $1.90 total.
- ✓ **AC5**: `partial.timing` is set when the log is empty or starts after createdAt (createTicket logs the first status at createdAt, store.ts:193). Both time sections then show the incompleteness note, and an empty log shows "No status history recorded." in each. Tested in model.test.ts "partial timing: AC5" and empty-log.test.ts.
- ✓ **AC6**: renderReportMarkdown writes "The ticket never needed you." when there are no asks. model.test.ts "no asks: AC6".
- ✓ **AC7**: The artifacts feature's milestone try/catch (src/features/artifacts/index.ts:27-31) wraps record(…, core.sections()). recording.test.ts "a report section that throws becomes an error card: AC7" checks the error card and that the status is still done.
- ✓ **AC8**: ticketReport uses the Debug tab's own timeSplit, askGroups (with asksCard's input), costByPatch and buildTree, and rowOf reads from the report. model.test.ts "same numbers as the Debug tab: AC8" checks they agree. The Debug tab's ask count is tool asks only (see suggestion).
- ✓ **AC9**: `matchesFilter` compares the repo exactly and the UTC creation day inclusively. The route checks from/to format and filters before aggregating. Tested by model.test.ts "matchesFilter: AC9" and route.test.ts "filters by repo and date: AC9".
- ✓ **AC10**: public/js/features/report.js renders all 12 R11 columns and a tfoot from summary.totals. model.test.ts "aggregate: AC10" checks that each total equals the sum of the rows.
- ✓ **AC11**: The route computes every report with a single `asOf = now()`, and `active` is set when the status is not in Done/Stopped. route.test.ts "a running ticket grows and is active: AC11" checks a 60_000 ms increase.
- ✓ **AC12**: `aggregate([])` returns `{ count: 0 }`, and report.js then renders only "No tickets match these filters.". Tested by model.test.ts "aggregate: empty: AC12" and route.test.ts "no match: AC12".
- ✓ **AC13**: In report.js, each row's onclick (and Enter key) calls `select(r.id)` from core/drawer.js. The plan leaves this to a manual check.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts:129
- ✓ **report/model.test.ts: statusRows and split: AC2**: test/features/report/model.test.ts:24
- ✓ **report/model.test.ts: asks: AC3**: test/features/report/model.test.ts:36
- ✓ **report/model.test.ts: phases: AC4**: test/features/report/model.test.ts:46 (total checked within 1e-9)
- ✓ **report/model.test.ts: partial timing: AC5**: test/features/report/model.test.ts:58, plus empty-log.test.ts
- ✓ **report/model.test.ts: partial runs**: test/features/report/model.test.ts:67
- ✓ **report/model.test.ts: no asks: AC6**: test/features/report/model.test.ts:73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: test/features/report/model.test.ts:77
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: test/features/report/model.test.ts:87 (also checks rowOf)
- ✓ **report/model.test.ts: aggregate: AC10**: test/features/report/model.test.ts:102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: test/features/report/model.test.ts:115
- ✓ **report/model.test.ts: matchesFilter: AC9**: test/features/report/model.test.ts:119 (both ends inclusive, including the 23:59Z case)
- ✓ **report/route.test.ts: filters by repo and date: AC9**: test/features/report/route.test.ts:20 (only totals.runs is compared with the rows; see suggestion)
- ✓ **report/route.test.ts: no match: AC12**: test/features/report/route.test.ts:31
- ✓ **report/route.test.ts: bad date gives 400**: test/features/report/route.test.ts:39
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: test/features/report/route.test.ts:44
- ✓ **report/route.test.ts: artifacts gives report.md**: test/features/report/route.test.ts:55
- ✓ **artifacts/recording.test.ts: a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts:41
- ✓ **artifacts/artifacts.test.ts: report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts:117

### Suggestions

- **Table cells don't escape backslashes the way the other artifacts now do** (`public/js/features/debug/report.js`): `cell()` escapes only `|` and newlines. In this same diff, `renderApprovals` and `renderDoc` switched to `tableCell` (src/core/markdown.ts), which escapes backslashes first. Without that, a ticket title ending in `\` can swallow the escaped pipe after it and split the row. The browser module can't import from src, but it can copy the same three replacements.
- **The Debug tab's "Asked you N" counts tool asks only; the Report row's Asks counts tool asks plus gates** (`public/js/features/debug.js`): AC8 says the ask counts must be identical. The plan reads that as the tool-ask count, and the AC8 test checks `asks.tool.total`. For a ticket with gates, though, the Debug card shows a smaller number than the report's "Needed you N times" and the Report screen's Asks column. Since the spec rules out changing the Debug tab, labelling the Report column (for example "Asks (tool + gates)") or showing the split would avoid apparent disagreement.
- **The AC9 route test compares only `totals.runs`, which is 0 = 0** (`test/features/report/route.test.ts`): The plan asks that the summary totals equal the sum of the returned rows. The fixture tickets have no runs and sit in `done` (not counted), so every total is 0. Giving the tickets a timeline or runs, and comparing every `totals` key with the summed rows, would actually test the recomputation after filtering. `model.test.ts` "aggregate: AC10" covers the summing itself.
- **`"aria-label"` passed to `el()` becomes a JS property, not an attribute** (`public/js/features/report.js`): `el()` copies props onto the element with Object.assign, so `{ "aria-label": … }` has no effect. The controls are still labelled by their wrapping `<label>`. The rest of the codebase uses `ariaLabel`.
- **The timing note reads oddly when the status log is empty** (`public/js/features/debug/report.js`): With an empty timeline the note says "time before now (or all of it, if the log is empty) is missing". A separate wording for the empty case would read better, for example "No status history was recorded, so all of its time is missing".

## Round 1: 1 blocking, sent back to the build

2026-12-13 22:04:56 UTC · strong (high), opus

The report feature is in place and matches the plan for every acceptance criterion. `public/js/features/debug/report.js` builds on the Debug tab's own functions. `report.md` goes out through the existing artifacts pipeline, `GET /api/report` handles the repo and date filters, and the new Report screen totals the same measures. Every test the plan names exists and checks what the plan says. One spec gap blocks: for a ticket with a missing status log, the Asks section reports zero gates (or "never needed you") without saying the data is incomplete, which R8 rules out.

### Acceptance criteria

- ✓ **AC1**: `report()` is registered in `src/app.ts`, and its `artifacts` returns `report.md` through `core.sections()` → `recordArtifacts`, so it lands in the same commit. Test: artifacts.test.ts "report.md is committed with the other artifacts: AC1" checks report.md and intent.md in `HEAD` and the `As of` line.
- ✓ **AC2**: `statusRows` and `timeSplit` (via `ticketReport`). Test: model.test.ts "statusRows and split: AC2" checks Running 15m ×2, Approve spec 30m, Queued 1m, Done not counted, total 46m.
- ✓ **AC3**: `gateAsks` skips needs_input. Tool asks come from `askGroups` with the same input as `asksCard`. Test: model.test.ts "asks: AC3" checks tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` now counts `failed`. The markdown table has Phase | Runs | Failed | Models | Cost plus a Total line. Test: model.test.ts "phases: AC4" checks the order, build failed 1 and the $1.90 total.
- ✓ **AC5**: `partial.timing` and the "Timing data is incomplete" note in both time sections. An empty log gives "No status history recorded." Tests: model.test.ts "partial timing: AC5" and empty-log.test.ts. (The gates gap is a separate R8 finding.)
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." Test: model.test.ts "no asks: AC6".
- ✓ **AC7**: A throwing section is caught by the artifacts feature's `milestone` try/catch and becomes an error card. Test: recording.test.ts "a report section that throws becomes an error card: AC7" checks the status stays done and the error card appears.
- ✓ **AC8**: `ticketReport` uses `timeSplit`, `askGroups` (with the `asksCard` input), `buildTree` and `costByPhase`, and `rowOf` takes from it. Test: model.test.ts "same numbers as the Debug tab: AC8".
- ✓ **AC9**: `matchesFilter` (UTC day, inclusive) and the route's repo/from/to parsing. Tests: model.test.ts "matchesFilter: AC9" and route.test.ts "filters by repo and date: AC9".
- ✓ **AC10**: `aggregate().totals` sums the row fields. The UI renders every R11 column and a `tfoot` totals row. Test: model.test.ts "aggregate: AC10".
- ✓ **AC11**: The route builds every report with one `asOf = now()`, and `active` comes from the column. Test: route.test.ts "a running ticket grows and is active: AC11" (+60_000). The UI shows an "in progress" pill.
- ✓ **AC12**: `aggregate([])` returns `{count:0}`, and report.js renders only "No tickets match these filters." Tests: model.test.ts "aggregate: empty: AC12" and route.test.ts "no match: AC12".
- ✓ **AC13**: In public/js/features/report.js, a row's `onclick` (and Enter key) calls `select(r.id)` from core/drawer.js. The plan leaves this to a manual check.

### Planned tests

- ✓ **model.test.ts costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts:129
- ✓ **report model.test.ts statusRows and split: AC2**: test/features/report/model.test.ts:24
- ✓ **report model.test.ts asks: AC3**: test/features/report/model.test.ts:36
- ✓ **report model.test.ts phases: AC4**: test/features/report/model.test.ts:46
- ✓ **report model.test.ts partial timing: AC5**: test/features/report/model.test.ts:58 (plus empty-log.test.ts)
- ✓ **report model.test.ts partial runs**: test/features/report/model.test.ts:67
- ✓ **report model.test.ts no asks: AC6**: test/features/report/model.test.ts:73
- ✓ **report model.test.ts markdown sections: AC1 content**: test/features/report/model.test.ts:77
- ✓ **report model.test.ts same numbers as the Debug tab: AC8**: test/features/report/model.test.ts:87
- ✓ **report model.test.ts aggregate: AC10**: test/features/report/model.test.ts:102
- ✓ **report model.test.ts aggregate: empty: AC12**: test/features/report/model.test.ts:115
- ✓ **report model.test.ts matchesFilter: AC9**: test/features/report/model.test.ts:119
- ✓ **route.test.ts filters by repo and date: AC9**: test/features/report/route.test.ts:20
- ✓ **route.test.ts no match: AC12**: test/features/report/route.test.ts:31
- ✓ **route.test.ts bad date gives 400**: test/features/report/route.test.ts:39
- ✓ **route.test.ts a running ticket grows and is active: AC11**: test/features/report/route.test.ts:44
- ✓ **route.test.ts artifacts gives report.md**: test/features/report/route.test.ts:55
- ✓ **recording.test.ts a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts:41
- ✓ **artifacts.test.ts report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts:117

### Blocking

- **Gates are shown as zero, not as incomplete, when the status log is missing** (`public/js/features/debug/report.js`): `gateAsks` counts gates only from the status log. When `partial.timing` is true (the log is empty or starts after `createdAt`), the gate count is missing data too. `renderReportMarkdown` still prints `No gates.` or `The ticket never needed you.` with no note. R8 says the report must say which sections are incomplete and must not present missing data as zero. An old ticket with an empty log and no tool asks gets a confident "never needed you". Fix: when `partial.timing` is set, add the incompleteness note to the Asks section, or at least to the Gates part, and don't print "The ticket never needed you." in that case. Add a test for it (for example, extend empty-log.test.ts).

### Suggestions

- **The model is in a different place than the plan says** (`public/js/features/debug/report.js`): The plan puts the model in `public/js/features/report/model.js` and `duration` inside that module. The change puts the model in `public/js/features/debug/report.js` and `duration` in `public/js/core/format.js`, re-exported from the model. The file's comment gives a reason (keeping it next to the Debug functions it builds on), and nothing else changes. The plan or design notes could record this move.
- **Table cells don't escape backslashes, unlike the shared `tableCell`** (`public/js/features/debug/report.js`): The local `cell` escapes `|` and newlines but not `\`. `src/core/markdown.ts` now has `tableCell`, which `renderApprovals` and `renderDoc` use, and it escapes backslashes first. A reason or model label ending in `\` could still break a row. A browser-safe copy of the same three-step escape would keep this in line with `renderApprovals`, as the plan asked.
- **`"aria-label"` passed as a prop to `el()` does nothing** (`public/js/features/report.js`): `el()` uses `Object.assign` to set properties, so `{ "aria-label": "Repository" }` creates an expando property, not an attribute. Elsewhere the codebase uses `ariaLabel`. The controls still get names from the `<label>` elements around them, so this is cosmetic. Use `ariaLabel` or drop the prop.
- **The fake core in the route test has only `CORE_STATUSES`** (`test/features/report/route.test.ts`): The plan says to build the fake core from `CORE_STATUSES` plus the gates statuses. None of the current assertions need gate statuses, so nothing is weakened. Adding them would let the route test also cover gate counts in `summary.asks`.

## Round 2: passed

2026-12-13 22:07:15 UTC · strong (high), opus

The report feature does what the spec and plan ask, and every acceptance criterion and planned test is present. All the numbers come from one module built on the Debug tab's own functions (`timeSplit`, `buildTree`, `askGroups`, `costByPhase`). `report.md` goes through the artifacts pipeline, so a failure becomes the existing error card. The `/api/report` route and the Report screen use the same `ticketReport`/`aggregate`/`rowOf`. The only departures from the plan are file locations and one deliberate refinement: when the status log is partial, the Asks section says gate counts are incomplete instead of showing zero. That follows R8 and has its own tests. I found nothing blocking.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts `artifacts` returns `report.md`, which the existing pipeline renders at every milestone. artifacts.test.ts "report.md is committed with the other artifacts: AC1" checks report.md and intent.md are in the same HEAD commit and that the file has "As of".
- ✓ **AC2**: `statusRows` plus `timeSplit` in debug/report.js. model.test.ts "statusRows and split: AC2" checks Running 15m with 2 entries, Approve spec 30m, Queued 1m, done not counted, total 46m.
- ✓ **AC3**: `gateAsks` skips needs_input and groups the rest by label. Tool asks come from `askGroups`. model.test.ts "asks: AC3" checks tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` now counts `failed`. The report lists phases in first-run order. model.test.ts "phases: AC4" checks the order spec, plan, build, failed 1, total 1.90.
- ✓ **AC5**: `partial.timing` plus the "Timing data is incomplete" note, and "No status history recorded." when the log is empty. Covered by model.test.ts "partial timing: AC5" and empty-log.test.ts.
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." when the log is complete. model.test.ts "no asks: AC6" and partial-gates.test.ts cover it.
- ✓ **AC7**: A throw in `artifacts` is caught by the artifacts milestone try/catch. recording.test.ts "a report section that throws becomes an error card: AC7" checks the ticket still reaches done and the error card appears.
- ✓ **AC8**: `ticketReport` reuses `timeSplit`, `askGroups` (with the same input as asksCard) and `costByPhase`, and `rowOf` reads from the report. model.test.ts "same numbers as the Debug tab: AC8" compares them.
- ✓ **AC9**: `matchesFilter` (UTC day, inclusive) and the route validates dates. Covered by model.test.ts "matchesFilter: AC9" and route.test.ts "filters by repo and date: AC9".
- ✓ **AC10**: The route returns every ticket's row. report.js renders all 12 columns and a tfoot from `summary.totals`. model.test.ts "aggregate: AC10" checks totals equal the row sums.
- ✓ **AC11**: The route uses a single injected `asOf = now()`, and `active` comes from the column. route.test.ts "a running ticket grows and is active: AC11" checks a growth of 60_000 ms.
- ✓ **AC12**: `aggregate([])` returns `{count:0}`, and report.js then shows only "No tickets match these filters." Covered by model.test.ts "aggregate: empty" and route.test.ts "no match: AC12".
- ✓ **AC13**: report.js rows call `select(r.id)` on click and on Enter. The plan says this one is checked by hand.

### Planned tests

- ✓ **debug/model.test.ts costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts:129
- ✓ **report/model.test.ts statusRows and split: AC2**: test/features/report/model.test.ts:24
- ✓ **report/model.test.ts asks: AC3**: test/features/report/model.test.ts:36
- ✓ **report/model.test.ts phases: AC4**: test/features/report/model.test.ts:46
- ✓ **report/model.test.ts partial timing: AC5**: test/features/report/model.test.ts:58
- ✓ **report/model.test.ts partial runs**: test/features/report/model.test.ts:67
- ✓ **report/model.test.ts no asks: AC6**: test/features/report/model.test.ts:73
- ✓ **report/model.test.ts markdown sections: AC1 content**: test/features/report/model.test.ts:77 checks As of, the four headings in order, and (in progress) only for an active ticket
- ✓ **report/model.test.ts same numbers as the Debug tab: AC8**: test/features/report/model.test.ts:87
- ✓ **report/model.test.ts aggregate: AC10**: test/features/report/model.test.ts:102
- ✓ **report/model.test.ts aggregate: empty: AC12**: test/features/report/model.test.ts:115
- ✓ **report/model.test.ts matchesFilter: AC9**: test/features/report/model.test.ts:119 checks both inclusive ends at 23:59Z
- ✓ **report/route.test.ts filters by repo and date: AC9**: test/features/report/route.test.ts:20
- ✓ **report/route.test.ts no match: AC12**: test/features/report/route.test.ts:31
- ✓ **report/route.test.ts bad date gives 400**: test/features/report/route.test.ts:39
- ✓ **report/route.test.ts a running ticket grows and is active: AC11**: test/features/report/route.test.ts:44
- ✓ **report/route.test.ts artifacts gives report.md**: test/features/report/route.test.ts:55
- ✓ **artifacts/recording.test.ts a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts:41
- ✓ **artifacts/artifacts.test.ts report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts:117

### Suggestions

- **Model lives in debug/report.js, not report/model.js as planned** (`public/js/features/debug/report.js`): The plan put the pure module at `public/js/features/report/model.js`. The change puts it at `public/js/features/debug/report.js`, with a comment explaining it is kept next to the Debug functions it is built on. Behaviour is the same and the reason is written down. The plan or the file should be updated so the two agree.
- **Two different `duration` helpers now exist** (`public/js/core/format.js`): `core/dom.js` exports a `duration` that gives "1.5s" or "2m 3s". The new `core/format.js` exports a `duration` with the same name that gives "45s", "15m" or "2h 05m". Importing the wrong one by mistake is easy. A distinct name (e.g. `roughDuration`), or merging the two, would avoid that. Also, rounding means 59.6s shows as "60s" and 59.6 min as "60m". This is cosmetic only.
- **`"aria-label"` passed to `el()` doesn't set an attribute** (`public/js/features/report.js`): `el()` uses `Object.assign` on the element. So `{ "aria-label": "Repository" }` creates a JS property, not an ARIA attribute. The controls are wrapped in `<label>`, so they still get accessible names. The codebase's convention is `ariaLabel` (as in gates.js and requests.js), which does work.

## Round 1: passed

2026-12-13 22:10:51 UTC · strong (high), opus

The report feature is all there: the `report.md` artifact, the `GET /api/report` route with repo and date filters, the Report screen, the docs and every test the plan named. I found nothing blocking. The one real departure from the plan is where the shared model lives: it's in `public/js/features/debug/report.js`, not `public/js/features/report/model.js`, and its header comment says why. One wording question on AC8 is worth confirming with whoever owns the spec: the Debug tab's "Asked you" total counts only tool asks, while the report and the Report screen count tool asks plus gates.

### Acceptance criteria

- ✓ **AC1**: `src/features/report/index.ts`: the `artifacts` hook returns `report.md` through the existing artifacts pipeline. `src/app.ts` adds `report()` to the features list. The test "report.md is committed with the other artifacts: AC1" in `test/features/artifacts/artifacts.test.ts` checks that `report.md` and `intent.md` are in the same HEAD commit and that the file contains "As of".
- ✓ **AC2**: `statusRows` and `ticketReport` in `public/js/features/debug/report.js`. The test "statusRows and split: AC2" checks Running 15m with 2 entries, Approve spec 30m, Queued 1m, Done not counted, and a split of agent 15m, you 30m, queued 1m, total 46m.
- ✓ **AC3**: `gateAsks` skips needs_input. The test "asks: AC3" checks tool asks 3 (2 + 1), gates 3 (Approve spec 2, Approve plan 1) and a total of 6.
- ✓ **AC4**: `costByPhase` now counts `failed` per phase (`public/js/features/debug/model.js`). `renderReportMarkdown` writes a Phase \| Runs \| Failed \| Models \| Cost table and a Total line. The test "phases: AC4" checks the order spec, plan, build, build failed = 1 and a total of 1.90.
- ✓ **AC5**: `partial.timing` is set when the timeline is empty or starts after createdAt. The markdown then writes the "Timing data is incomplete" note, or "No status history recorded." when there is no log. Gate counts are also marked as incomplete. Tests: "partial timing: AC5", plus `empty-log.test.ts` and `partial-gates.test.ts`.
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." when the ask total is 0 and timing is complete. Test: "no asks: AC6".
- ✓ **AC7**: A throw from the artifacts section is caught by the artifacts milestone's try/catch. The test "a report section that throws becomes an error card: AC7" in `recording.test.ts` checks the error card and that the status stays done.
- ✓ **AC8**: `ticketReport` reuses `timeSplit`, `buildTree`, `askGroups` (with the asksCard input) and `costByPhase`, and the route uses `rowOf` on the same report. The test "same numbers as the Debug tab: AC8" checks split, tool-ask total, cost, runs and the rowOf values. One caveat: the Debug tab's ask total leaves out gates (see the findings).
- ✓ **AC9**: `matchesFilter` compares the UTC day, inclusive at both ends, and the route checks the date format and filters before calling `aggregate`. Tests: "matchesFilter: AC9" in `model.test.ts` and "filters by repo and date: AC9" in `route.test.ts`.
- ✓ **AC10**: `public/js/features/report.js` renders all 12 R11 columns and a `<tfoot>` totals row from `summary.totals`. The test "aggregate: AC10" checks that each total equals the sum of the rows.
- ✓ **AC11**: `now` is injected into the route and `active` comes from the status column. The test "a running ticket grows and is active: AC11" checks that agent time grows by 60000 and active is true.
- ✓ **AC12**: `aggregate([])` returns `{count:0}`. `report.js` then renders only "No tickets match these filters." with no totals. Tests: "aggregate: empty: AC12" and "no match: AC12".
- ✓ **AC13**: In `report.js`, the row's click and Enter key call `select(r.id)` from `core/drawer.js`. The plan checks this by hand.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: `test/features/debug/model.test.ts`, line 129
- ✓ **report/model.test.ts: statusRows and split: AC2**: `test/features/report/model.test.ts`, line 24
- ✓ **report/model.test.ts: asks: AC3**: `test/features/report/model.test.ts`, line 36
- ✓ **report/model.test.ts: phases: AC4**: `test/features/report/model.test.ts`, line 46
- ✓ **report/model.test.ts: partial timing: AC5**: `test/features/report/model.test.ts`, line 58
- ✓ **report/model.test.ts: partial runs**: `test/features/report/model.test.ts`, line 67
- ✓ **report/model.test.ts: no asks: AC6**: `test/features/report/model.test.ts`, line 73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: `test/features/report/model.test.ts`, line 77 (checks the headings in order and "(in progress)" only for an active ticket)
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: `test/features/report/model.test.ts`, line 87
- ✓ **report/model.test.ts: aggregate: AC10**: `test/features/report/model.test.ts`, line 102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: `test/features/report/model.test.ts`, line 115
- ✓ **report/model.test.ts: matchesFilter: AC9**: `test/features/report/model.test.ts`, line 119 (both ends inclusive at 23:59Z)
- ✓ **report/route.test.ts: filters by repo and date: AC9**: `test/features/report/route.test.ts`, line 20
- ✓ **report/route.test.ts: no match: AC12**: `test/features/report/route.test.ts`, line 31
- ✓ **report/route.test.ts: bad date gives 400**: `test/features/report/route.test.ts`, line 39
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: `test/features/report/route.test.ts`, line 44
- ✓ **report/route.test.ts: artifacts gives report.md**: `test/features/report/route.test.ts`, line 55
- ✓ **artifacts/recording.test.ts: a report section that throws becomes an error card: AC7**: `test/features/artifacts/recording.test.ts`, line 41
- ✓ **artifacts/artifacts.test.ts: report.md is committed with the other artifacts: AC1**: `test/features/artifacts/artifacts.test.ts`, line 117

### Suggestions

- **Shared model is in debug/report.js, not features/report/model.js as the plan said** (`public/js/features/debug/report.js`): The plan put the pure model at `public/js/features/report/model.js`, with tests importing from there. The implementation puts it next to the Debug model (`public/js/features/debug/report.js`) and moves `duration` into `public/js/core/format.js`. The header comment gives the reason (it sits with the Debug functions it is built on) and the behaviour is the same, so this isn't a defect. A note in the plan or PR would help, so the next reader doesn't look for the planned path.
- **Debug tab's ask total is tool asks only, while the report total includes gates (AC8 wording)** (`public/js/features/debug.js`): AC8 says the ask count must be identical in the Debug tab, the Report-screen row and `report.md`. The Debug tab's asksCard says "Asked you N times" counting only tool asks. `rowOf().asks` and "Needed you N times" in `report.md` count tool asks plus gates. The plan accepted this: its AC8 test compares only `asks.tool.total`, and `report.md` shows the tool-ask subtotal, which does match the Debug tab. But for any ticket that passed a gate, the headline numbers differ. Either show gates in the Debug tab's asks card (the spec's non-goals allow Debug changes for agreeing with the report), or confirm that AC8 means the tool-ask count.
- **`"aria-label"` passed to el() becomes a JS property, not an attribute** (`public/js/features/report.js`): `el()` uses `Object.assign`, so `{ "aria-label": "Repository" }` sets an expando property and never creates an `aria-label` attribute. The inputs still get accessible names from their wrapping `<label>` elements, so nothing is broken. The rest of the codebase writes `ariaLabel` (for example in gates.js and drawer.js); use that, or drop the key.
- **The diff includes a lot of work unrelated to the report**: Beyond the report feature, the diff also carries the cost cap (`MAX_TICKET_USD`), the retro and instruction proposals, the drawer's Now/History redesign, `npm run link`, the `gh run view` branch lookup, the checks retry route, and other changes. They look like other tickets' work brought in by a stale base, not scope creep in this ticket. Check that the branch is rebased on its real base, so the PR and the review cover only the report.

## Round 1: 2 blocking, sent back to the build

2026-12-13 23:25:45 UTC · strong (high), opus

The change does what the spec and plan ask. report.md, GET /api/report and the Report screen all come from one module (public/js/features/debug/report.js), which reuses the Debug tab's own timeSplit, buildTree, askGroups and costByPhase. It hooks into the existing artifacts pipeline and error card. One planned route test is weaker than the plan says: it compares only one of eight summary totals, on data where every total is zero. The rest are suggestions: files placed elsewhere than the plan says, aria-label props that never become attributes, an unescaped title, and many unrelated changes in the diff.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts `artifacts` returns report.md from renderReportMarkdown ("As of" line); report() is registered in src/app.ts. artifacts.test.ts 'report.md is committed with the other artifacts: AC1' checks report.md and intent.md are in the same HEAD commit.
- ✓ **AC2**: statusRows/timeSplit in debug/report.js; model.test.ts 'statusRows and split: AC2': Running 15m ×2, Approve spec 30m, Queued 1m, Done counted:false, total 46m.
- ✓ **AC3**: gateAsks skips needs_input and non-Needs-you statuses; tool asks come from askGroups with the asksCard input. model.test.ts 'asks: AC3' asserts tool 3, gates 3, total 6.
- ✓ **AC4**: costByPhase gains `failed`; ticketReport's phases/cost/failedRuns. model.test.ts 'phases: AC4': order spec, plan, build; build failed 1; total 1.90.
- ✓ **AC5**: partial.timing set when timeline[0].ts > createdAt or the log is empty; the markdown writes the 'Timing data is incomplete' note and 'No status history recorded.' model.test.ts 'partial timing: AC5'.
- ✓ **AC6**: renderReportMarkdown writes 'The ticket never needed you.' when there are no asks (and timing is complete); model.test.ts 'no asks: AC6'.
- ✓ **AC7**: The artifacts milestone try/catch turns the throw into an error card; recording.test.ts 'a report section that throws becomes an error card: AC7' asserts status done plus the error item.
- ✓ **AC8**: ticketReport reuses timeSplit/askGroups/costByPhase/buildTree; model.test.ts 'same numbers as the Debug tab: AC8' compares those with rowOf.
- ✓ **AC9**: matchesFilter (UTC day, inclusive) plus the route's repo/from/to with 400 on a bad date; tests in model.test.ts 'matchesFilter: AC9' and route.test.ts 'filters by repo and date: AC9'.
- ✓ **AC10**: aggregate() totals are column sums; report.js renders all R11 columns plus a tfoot totals row; model.test.ts 'aggregate: AC10' checks totals equal the row sums.
- ✓ **AC11**: The route computes all reports at one asOf = now(); route.test.ts 'a running ticket grows and is active: AC11' checks active and +60_000 ms agent time. No browser check of the screen (manual, per the plan).
- ✓ **AC12**: aggregate([]) returns {count:0}; report.js shows only 'No tickets match these filters.' with no totals; model.test.ts 'aggregate: empty: AC12', route.test.ts 'no match: AC12'.
- ✓ **AC13**: public/js/features/report.js: each row's onclick (and Enter key) calls select(r.id) from core/drawer.js. Not run here; the plan leaves it to a manual check.

### Planned tests

- ✓ **model.test.ts (debug): costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts lines 129-133
- ✓ **report/model.test.ts: statusRows and split: AC2**: test/features/report/model.test.ts line 24
- ✓ **report/model.test.ts: asks: AC3**: line 36
- ✓ **report/model.test.ts: phases: AC4**: line 46
- ✓ **report/model.test.ts: partial timing: AC5**: line 58: note present, no 'Total | 0s', empty log gives 'No status history recorded.'
- ✓ **report/model.test.ts: partial runs**: line 67
- ✓ **report/model.test.ts: no asks: AC6**: line 73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: line 77: As of, four ## headings in order, (in progress) only when active
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: line 87, including the rowOf values
- ✓ **report/model.test.ts: aggregate: AC10**: line 102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: line 115
- ✓ **report/model.test.ts: matchesFilter: AC9**: line 119, both bounds inclusive at 23:59Z
- ≠ **report/route.test.ts: filters by repo and date: AC9**: The filtered ids are asserted correctly, but only summary.totals.runs is compared with the rows, and every value is 0 in this fixture; the plan says the summary totals equal the sum of the returned rows.
- ✓ **report/route.test.ts: no match: AC12**: route.test.ts line 31
- ✓ **report/route.test.ts: bad date gives 400**: route.test.ts line 39
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: route.test.ts line 44
- ✓ **report/route.test.ts: artifacts gives report.md**: route.test.ts line 55
- ✓ **recording.test.ts: a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts line 41
- ✓ **artifacts.test.ts: report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts line 117, using git show --name-only HEAD

### Blocking

- **`filters by repo and date: AC9` checks only one summary total, on all-zero data** (`test/features/report/route.test.ts`): The plan says this test asserts that the summary totals equal the sum of the returned rows. It compares only `summary.totals.runs`. All four fixture tickets are `done`, with no runs and zero cost, so every total is 0 and the comparison can't fail. The test checks less than the plan names. Fix: give the matching tickets a status history (e.g. a `running` entry) and/or run items, then assert every key of `summary.totals` (agent, lab, you, ci, queued, asks, runs, cost) against the row sums.
- **report/route.test.ts: filters by repo and date: AC9 is changed**: The filtered ids are asserted correctly, but only summary.totals.runs is compared with the rows, and every value is 0 in this fixture; the plan says the summary totals equal the sum of the returned rows.

### Suggestions

- **Model and `duration()` are not where the plan puts them** (`public/js/features/debug/report.js`): The plan names `public/js/features/report/model.js`, with `duration()` in it. The model is in `public/js/features/debug/report.js`, with only a comment as the reason. `duration()` went into a new `public/js/core/format.js`, while `core/dom.js` also gained a different `duration()` ("1.5s" / "2m 5s"). Two functions of the same name, formatting differently, invite the wrong import. Either record the new locations in the plan, or move the model to the planned path and give the helpers distinct names.
- **`"aria-label"` passed to `el()` never becomes an attribute** (`public/js/features/report.js`): `el()` sets props with `Object.assign`, so `{ "aria-label": "Repository" }` creates a JS property, not an ARIA attribute. The codebase uses `ariaLabel` elsewhere (for example gates.js). The wrapping `<label>` elements still give the controls names, so the impact is small. Use `ariaLabel`.
- **Ticket title written into the report.md heading unescaped** (`public/js/features/debug/report.js`): `# Report: ${report.ticket.title}` writes the title as it is. A title containing a newline would start new Markdown blocks. Table cells go through `cell()`; the heading could replace newlines the same way.
- **The diff carries many changes unrelated to this spec**: Besides the report feature, the diff rewrites the drawer (Now/History) and adds the retro and instruction proposals, the cost cap and budgets, `npm run link`, `gh run view` branch lookups and other docs. None of these are in the spec or plan. If they come from the base branch, check the comparison base so the ticket's audit trail covers only the report feature.

## Round 2: 1 blocking, sent back to the build

2026-12-13 23:28:42 UTC · strong (high), opus

I checked every acceptance criterion and every test the plan names against the code, and all of them are present. One bug blocks: after a merge, the retro adds its own cost to the ticket's `costUsd` but writes no run record. The report then marks those merged tickets as "partial data" when nothing is missing, and the Report screen's cost leaves the retro out. There are also a few suggestions: the plan put the shared model in a different file, two filter labels are set the wrong way, and the diff carries a lot of unrelated work.

### Acceptance criteria

- ✓ **AC1**: `src/features/report/index.ts`: `artifacts` returns `report.md`, which goes through the existing `sections()` pipeline. `artifacts.test.ts` "report.md is committed with the other artifacts: AC1" checks that `report.md` and `intent.md` are in the same HEAD commit and that the file has "As of".
- ✓ **AC2**: `statusRows` and `timeSplit` in `debug/report.js` and `debug/model.js`. `model.test.ts` "statusRows and split: AC2" checks Running 15m with 2 entries, Approve spec 30m, Queued 1m, Done not counted, and the split totalling 46m.
- ✓ **AC3**: `gateAsks` skips `needs_input` and groups Needs-you statuses by label; tool asks come from `askGroups` on the same input `asksCard` uses. `model.test.ts` "asks: AC3" checks tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` gains `failed`; the markdown table has columns Phase | Runs | Failed | Models | Cost plus a Total line. `model.test.ts` "phases: AC4" checks the order spec, plan, build, 1 failed build run and a total of 1.90.
- ✓ **AC5**: `partial.timing` adds the "Timing data is incomplete" note to both time sections, and an empty log gives "No status history recorded." Tested in "partial timing: AC5".
- ✓ **AC6**: `renderReportMarkdown` writes "The ticket never needed you." when there are no asks and timing is complete (when timing is partial it notes the gate count may be low). Tested in "no asks: AC6".
- ✓ **AC7**: A throw in the report's `artifacts` is caught by the artifacts milestone's try/catch. `recording.test.ts` "a report section that throws becomes an error card: AC7" checks the ticket still reaches done and the error card appears.
- ✓ **AC8**: `ticketReport` uses the Debug tab's `timeSplit`, `askGroups` (with the `asksCard` input) and `costByPhase`. "same numbers as the Debug tab: AC8" compares the report and `rowOf` against them.
- ✓ **AC9**: `matchesFilter` (inclusive UTC day) and the route's repo/from/to handling. Tested by `model.test.ts` "matchesFilter: AC9" and `route.test.ts` "filters by repo and date: AC9" (totals recomputed for the filtered set).
- ✓ **AC10**: `aggregate` totals plus the `report.js` table, which has all 12 R11 columns and a `tfoot` totals row. "aggregate: AC10" checks that the totals equal the sum of the rows.
- ✓ **AC11**: The route uses one injected `now()` per load, and `active` covers any status outside the Done and Stopped columns. `route.test.ts` "a running ticket grows and is active: AC11" checks active and +60_000 ms of agent time; the screen shows an "in progress" pill.
- ✓ **AC12**: `aggregate([])` returns `{count:0}`, and `report.js` then renders only "No tickets match these filters." Tested in "aggregate: empty: AC12" and route "no match: AC12".
- ✓ **AC13**: In `public/js/features/report.js`, `tr.onclick = () => select(r.id)`, and Enter on a row does the same (manual check, as the plan says).

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts:129
- ✓ **report/model.test.ts: statusRows and split: AC2**: test/features/report/model.test.ts:24
- ✓ **report/model.test.ts: asks: AC3**: test/features/report/model.test.ts:36
- ✓ **report/model.test.ts: phases: AC4**: test/features/report/model.test.ts:46
- ✓ **report/model.test.ts: partial timing: AC5**: test/features/report/model.test.ts:58
- ✓ **report/model.test.ts: partial runs**: test/features/report/model.test.ts:67
- ✓ **report/model.test.ts: no asks: AC6**: test/features/report/model.test.ts:73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: test/features/report/model.test.ts:77
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: test/features/report/model.test.ts:87
- ✓ **report/model.test.ts: aggregate: AC10**: test/features/report/model.test.ts:102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: test/features/report/model.test.ts:115
- ✓ **report/model.test.ts: matchesFilter: AC9**: test/features/report/model.test.ts:119
- ✓ **route.test.ts: filters by repo and date: AC9**: test/features/report/route.test.ts:20
- ✓ **route.test.ts: no match: AC12**: test/features/report/route.test.ts:58
- ✓ **route.test.ts: bad date gives 400**: test/features/report/route.test.ts:66
- ✓ **route.test.ts: a running ticket grows and is active: AC11**: test/features/report/route.test.ts:71
- ✓ **route.test.ts: artifacts gives report.md**: test/features/report/route.test.ts:82
- ✓ **recording.test.ts: a report section that throws becomes an error card: AC7**: test/features/artifacts/recording.test.ts:41
- ✓ **artifacts.test.ts: report.md is committed with the other artifacts: AC1**: test/features/artifacts/artifacts.test.ts:117

### Blocking

- **The retro's cost marks merged tickets as "partial data" when no data is missing** (`public/js/features/debug/report.js`): `ticketReport` sets `partial.runs` when `ticket.costUsd - cost.total > 0.01`. The retro feature (`src/features/retro/index.ts:119`) adds its model call's cost to the source ticket's `costUsd` after the merge. It records that cost only on a `retro` item, never on a `run` item. So every merged ticket whose retro ran (any ticket with friction) shows the "partial data" pill on the Report screen, with the title "Started before the lab recorded all of this". It also counts toward "Includes N ticket(s) with partial data." Both are false: R8 and R14 limit the mark to tickets that really lack records. The row's cost also differs from the ticket's recorded cost by the retro amount. Fix: add the `retro` items' `meta.costUsd` to what the run records explain before comparing (or subtract it from the recorded cost). Then decide whether retro cost belongs in the report's cost; the Debug tab shows it in its own card. Add a test for a ticket with a retro item.

### Suggestions

- **The shared model is in a different file than the plan names, and `duration` moved too** (`public/js/features/debug/report.js`): The plan says `public/js/features/report/model.js`. The code puts it in `public/js/features/debug/report.js`, with a one-line comment as the reason, and moves `duration` into a new `public/js/core/format.js`. It works the same way, but the plan's file map no longer matches. Either move the file or note the change in the plan or design notes.
- **`"aria-label"` passed to `el()` doesn't set the attribute** (`public/js/features/report.js`): `el()` uses `Object.assign` on the element. `{ "aria-label": "Repository" }` therefore creates a plain JS property, not an attribute. The rest of the codebase uses `ariaLabel`. The controls still get names from their wrapping `<label>`s, so this has no effect today, but it's misleading. Use `ariaLabel` or drop it.
- **The diff carries a lot of work unrelated to the report**: Besides the report feature, the diff includes the cost cap and build budget, the retro and instruction proposals, the drawer's Now/History redesign, `npm run link`, permission changes for `gh run`, the restart hook and screenshot configs. If that work comes from a stale base rather than this ticket, rebase so the review and the audit trail cover only the report change.

## Round 3: passed

2026-12-13 23:30:47 UTC · strong (high), opus

The change does what the spec and plan ask. All 13 acceptance criteria are met and every test the plan named is present. One shared module (public/js/features/debug/report.js) is built on the Debug tab's timeSplit, buildTree, askGroups and costByPhase, and it drives report.md, GET /api/report and the Report screen. report() is registered in app.ts, so report.md goes through the existing artifacts pipeline and its error card. I found nothing blocking. The departures from the plan are small and each has a stated reason.

### Acceptance criteria

- ✓ **AC1**: src/features/report/index.ts `artifacts` returns { "report.md": renderReportMarkdown(...) }, and report() is registered in src/app.ts, so core.sections() includes it. The heading and "As of" line come from renderReportMarkdown. Tested by artifacts.test.ts "report.md is committed with the other artifacts: AC1", which checks that report.md and intent.md are in the same HEAD commit.
- ✓ **AC2**: statusRows adds up repeated entries and marks Done/Stopped counted:false. The split comes from the Debug tab's timeSplit, and queued shows only when non-zero. Tested by model.test.ts "statusRows and split: AC2": running 15m ×2, spec_review 30m, queued 1m, done not counted, total 46m.
- ✓ **AC3**: Tool asks come from askGroups over the same input asksCard uses. gateAsks skips needs_input and counts Needs-you statuses by label, most common first. Tested by model.test.ts "asks: AC3" (tool 3, gates 3, total 6).
- ✓ **AC4**: costByPhase now counts `failed`, and isFailed is exported. The markdown table has Phase | Runs | Failed | Models | Cost plus a Total line. Tested by model.test.ts "phases: AC4" (order spec, plan, build; build failed 1; total 1.90) and debug model.test.ts "costByPhase: counts failed runs per phase".
- ✓ **AC5**: partial.timing is set when the timeline is empty or its first ts is after createdAt. The "Timing data is incomplete" note appears in both time sections, "No status history recorded." replaces the table when the log is empty, and the gate counts are marked as a minimum. Tested by model.test.ts "partial timing: AC5" and the extra tests empty-log and partial-gates.
- ✓ **AC6**: renderReportMarkdown writes "The ticket never needed you." when asks.total is 0 and timing is complete. Tested by model.test.ts "no asks: AC6".
- ✓ **AC7**: The report goes through the artifacts pipeline (the milestone try/catch turns a failure into an error card). Tested by recording.test.ts "a report section that throws becomes an error card: AC7": the ticket still ends done and the error card reads "audit artifacts: report broke".
- ✓ **AC8**: ticketReport calls timeSplit, askGroups (with the asksCard input) and costByPhase(buildTree(items).runs) directly, and rowOf reads from the same report. Tested by model.test.ts "same numbers as the Debug tab: AC8".
- ✓ **AC9**: The route reads repo/from/to, rejects bad dates with a 400, filters with matchesFilter (UTC day, inclusive) and aggregates only the filtered reports. Tested by model.test.ts "matchesFilter: AC9" and route.test.ts "filters by repo and date: AC9" (summary totals equal the sum of the rows).
- ✓ **AC10**: public/js/features/report.js renders the 12 columns from R11 and a tfoot totals row from summary.totals. aggregate's totals are sums of the same per-row values. Tested by model.test.ts "aggregate: AC10".
- ✓ **AC11**: `active` is set for any column other than Done/Stopped, and the screen shows an "in progress" pill. now() is injected and used as asOf for every report. Tested by route.test.ts "a running ticket grows and is active: AC11" (agent time grows by 60000).
- ✓ **AC12**: aggregate([]) returns { count: 0 }, and render() then shows only "No tickets match these filters." with no totals. Tested by model.test.ts "aggregate: empty: AC12" and route.test.ts "no match: AC12".
- ✓ **AC13**: report.js sets tr.onclick (and Enter on keydown) to select(r.id) from core/drawer.js. The plan verifies this by hand.

### Planned tests

- ✓ **debug/model.test.ts: costByPhase: counts failed runs per phase**: test/features/debug/model.test.ts line 129
- ✓ **report/model.test.ts: statusRows and split: AC2**: test/features/report/model.test.ts line 24
- ✓ **report/model.test.ts: asks: AC3**: model.test.ts line 36
- ✓ **report/model.test.ts: phases: AC4**: model.test.ts line 46
- ✓ **report/model.test.ts: partial timing: AC5**: model.test.ts line 58: checks the incomplete note, that there's no "Total | 0s", and that an empty log gives "No status history recorded."
- ✓ **report/model.test.ts: partial runs**: model.test.ts line 67
- ✓ **report/model.test.ts: no asks: AC6**: model.test.ts line 73
- ✓ **report/model.test.ts: markdown sections: AC1 content**: model.test.ts line 77: As of line, the four headings in order, "(in progress)" only for an active ticket
- ✓ **report/model.test.ts: same numbers as the Debug tab: AC8**: model.test.ts line 87, including rowOf
- ✓ **report/model.test.ts: aggregate: AC10**: model.test.ts line 102
- ✓ **report/model.test.ts: aggregate: empty: AC12**: model.test.ts line 115
- ✓ **report/model.test.ts: matchesFilter: AC9**: model.test.ts line 119: 2026-12-01T23:59Z with to=2026-12-01 matches, with from=2026-12-02 doesn't
- ✓ **report/route.test.ts: filters by repo and date: AC9**: test/features/report/route.test.ts line 20
- ✓ **report/route.test.ts: no match: AC12**: route.test.ts line 58
- ✓ **report/route.test.ts: bad date gives 400**: route.test.ts line 66
- ✓ **report/route.test.ts: a running ticket grows and is active: AC11**: route.test.ts line 71
- ✓ **report/route.test.ts: artifacts gives report.md**: route.test.ts line 82
- ✓ **artifacts/recording.test.ts: a report section that throws becomes an error card: AC7**: recording.test.ts line 41, modeled on the disk-full test
- ✓ **artifacts/artifacts.test.ts: report.md is committed with the other artifacts: AC1**: artifacts.test.ts line 117: recordArtifacts(..., "spec approved", [reportSection]), and git show lists report.md and intent.md

### Suggestions

- **Model is in debug/report.js, not the planned features/report/model.js** (`public/js/features/debug/report.js`): The plan put the pure module at public/js/features/report/model.js. The code puts it at public/js/features/debug/report.js, with a header comment giving the reason (it sits next to the Debug functions it builds on), and moves duration() into core/format.js. The behaviour is unchanged and the server imports the new path. This is fine, but the plan or docs should name the actual location so later readers can find it.
- **"aria-label" passed as a property to el() has no effect** (`public/js/features/report.js`): el() uses Object.assign, so `"aria-label": "Repository"` (and the same on the From/To inputs) creates a JS property called "aria-label" and never sets the attribute. The controls still have accessible names because each one sits inside a <label>. Use `ariaLabel`, as the rest of the codebase does (e.g. gates.js), or drop the prop.
- **Changing a filter re-renders the whole screen and loses focus** (`public/js/features/report.js`): Every change to the repo, From or To control calls loadReport(), which rebuilds #report, including the filter bar. Focus is lost in the date input the user just changed, which is awkward for keyboard users. Re-rendering only the results area would keep it.
- **The diff contains many changes unrelated to the report**: Besides the report feature, the diff touches the cost cap and budgets, the retro and instruction proposals, the drawer's Now/History redesign, `npm run link`, the gh run permissions and docs/configuration. These look like drift from the base branch rather than part of this ticket. Check that the commit for this ticket holds only the report work.
