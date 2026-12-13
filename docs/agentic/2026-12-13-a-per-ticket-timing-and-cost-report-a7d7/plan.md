# Plan: A per-ticket timing and cost report

| | |
|---|---|
| Ticket | `t-mxlx7ap5-a7d7` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal

Add a `report` feature with three parts:
- a `report.md` audit artifact for each ticket, re-rendered at every milestone
- a `GET /api/report` route that totals the same measures across tickets, with repo and date filters
- a Report screen in the UI

All the numbers come from one pure JS module that is built on the Debug tab's own functions (`timeSplit`, `buildTree`, `askGroups`, `costByPhase`). The server and the page both import it, so a ticket's Debug tab, its `report.md` and its Report-screen row always agree (R13).

## Changes

### 1. `public/js/features/debug/model.js` (additive)
- `costByPhase(runs)`: each row gains `failed: number`, the count of runs where `isFailed(run)` is true. Nothing else changes.
- Export `isFailed`, so the report module reuses it.

### 2. `public/js/features/report/model.js` (new, pure, no DOM)
Imports `timeSplit`, `buildTree`, `askGroups`, `costByPhase` and `isFailed` from `../debug/model.js`.

**Constants**
- `NOT_COUNTED = new Set(["Done", "Stopped"])`
- `TOOL_ASK_STATUS = "needs_input"`

**`duration(ms)`**
- Returns `"0s"` for 0.
- Under 1 min: `"45s"`.
- Under 1 h: `"15m"` (whole minutes, rounded).
- Otherwise: `"2h 05m"`.

**`statusRows(timeline, statuses, now)`**
- One row per distinct status, ordered by its first entry: `{ status, label: statuses[s]?.label ?? s, ms, entries, counted }`.
- `ms` adds up `(next.ts ?? now) - ts` over every entry, floored at 0.
- `counted = !NOT_COUNTED.has(statuses[s]?.column)`. When `counted` is false, `ms` is still computed, but callers show "not counted".

**`gateAsks(timeline, statuses)`**
- Counts each timeline entry whose `statuses[s].column === "Needs you"` and whose `s !== "needs_input"`.
- Groups by label, most common first, giving `[{ reason: label, count }]`. Ties keep first-seen order.

**`ticketReport({ ticket, items, timeline, statuses, now })`** returns:
```
{ asOf: now,
  ticket: { id, title, repo, status, statusLabel, createdAt },
  active: !NOT_COUNTED.has(statuses[ticket.status]?.column),
  statusRows, split: timeSplit(timeline, statuses, now),
  asks: { tool: { total, groups }, gates: { total, groups }, total },
  phases: costByPhase(tree.runs).rows, runs: tree.runs.length, failedRuns, cost: costByPhase(...).total,
  partial: { timing: bool, runs: bool } }
```
- `tree = buildTree(items)`.
- Tool-ask groups: `askGroups([...tree.runs.flatMap(r => r.calls), ...tree.unattributed])`, exactly the input `asksCard` uses.
- `partial.timing`: true when `timeline.length === 0` or `timeline[0].ts > ticket.createdAt`. A ticket created after step 06 logs its first status at `createdAt`.
- `partial.runs`: true when `(ticket.costUsd + ticket.priorCostUsd) - runCost > 0.01`, meaning cost the run items don't explain.

**`renderReportMarkdown(report, when)`**
Returns the `report.md` text. `when` is the timestamp formatter, passed in so the module stays browser-safe. Sections, in this order:
1. `# Report: <title>`, then `As of <when(asOf)>`. Add `(in progress)` when `active`.
2. `## Time in each status`: a table with columns Status | Time | Entries. Rows that aren't counted show `not counted (finished)` in the Time column. When `partial.timing` is set, first write: `> Timing data is incomplete: this ticket was created before the status log recorded every status, so time before <when(timeline[0].ts)> (or all of it, if the log is empty) is missing.` When the timeline is empty, write `No status history recorded.` instead of the table.
3. `## Where the time went`: a table with columns | Time | Share, one row per `split.rows`, then a `Total` row. Share is `Math.round(ms / total * 100)%`, or `—` when the total is 0. When timing is partial, repeat the incompleteness note in one line.
4. `## Asks`: the line `Needed you N times: X tool asks, Y gates.` Then a `### Tool asks` and a `### Gates` subsection, each a table with columns Reason | Count. An empty subsection says `No tool asks.` or `No gates.` When the total is 0, the section is the single line `The ticket never needed you.`
5. `## Runs and cost per phase`: a table with columns Phase | Runs | Failed | Models | Cost, then `Total: <runs> runs, <$cost>`. When there are no runs, write `No agent runs recorded.` When `partial.runs` is set, write `> Run records are incomplete: the ticket's recorded cost ($A) is more than its runs account for ($B).`

Money is written as `$x.xx`. Table cells escape `|`, as `renderApprovals` does.

**`aggregate(reports)`** returns:
```
{ count, active, partial,
  totals: { agent, lab, you, ci, queued, asks, runs, cost },
  split: { total, rows: [{ key, label, ms, share }] },
  asks: { tool: groups, gates: groups, total },
  phases: [{ phase, runs, failed, models, cost }] }
```
- `totals`: the column sums. `agent`/`lab`/`you`/`ci`/`queued` come from each `report.split.rows` by key; a missing key counts as 0.
- `split`: built from the totals. It includes `queued` only when it is above 0.
- `asks`: tool and gate groups merged by reason and sorted by count, descending.
- `phases`: merged by phase name and ordered by where each phase first appears, taking reports in `createdAt` ascending order. Models are the union.
- `count === 0` makes `{ count: 0 }` the whole result.

**`rowOf(report)`** returns:
```
{ id, title, repo, status, statusLabel, createdAt, active, partial: partial.timing || partial.runs,
  agent, lab, you, ci, queued, asks: asks.total, runs, cost }
```

**`matchesFilter(ticket, { repo, from, to })`**
- `repo`: an exact match, or no repo filter when empty.
- `from`/`to`: `YYYY-MM-DD`, inclusive, compared with `new Date(createdAt).toISOString().slice(0, 10)` (UTC, as `artifactDir` does).

### 3. `src/features/report/index.ts` (new)
`export const report = ({ now = Date.now } = {}): FeatureFactory => (core) => ({ ... })`. It imports the model with `// @ts-ignore: browser module, plain JS`, the same way the tests do.

**`reportOf(t)`**: `ticketReport({ ticket: t, items: core.store.listItems(t.id), timeline: core.store.listStatusLog(t.id), statuses: core.statuses, now: now() })`.

**`artifacts`**: `(t) => ({ "report.md": renderReportMarkdown(reportOf(t), when) })`
- `when` comes from `src/core/markdown.ts`.
- This uses the existing artifacts pipeline, so the file is re-rendered and committed at every milestone in the same commit as the others (R2). A throw here is caught by the artifacts feature's `milestone` try/catch and becomes the existing error card (AC7).

**`routes`**: `[{ method: "GET", path: "/api/report", handle }]`
- `handle` reads `repo`, `from` and `to` from `ctx.url.searchParams`.
- A `from`/`to` that isn't `^\d{4}-\d{2}-\d{2}$` gives `HttpError(400, "from/to must be YYYY-MM-DD")`.
- Filters `core.store.listTickets()` with `matchesFilter`, builds a report per ticket with a single `asOf = now()`, and returns:
```
{ asOf, repos: <distinct repos of all tickets, sorted>,
  rows: reports.map(rowOf),
  summary: aggregate(reports) }
```
- `rows` are newest first, as `listTickets` returns them.

### 4. `src/app.ts`
Import `report` and add `report()` to `features` right after `debug()`. It must come after `artifacts()` is constructed; order only affects hook order, and `sections()` collects every feature's `artifacts`.

### 5. `public/index.html`
- In `<header>`, before `#new-open`, add `<button type="button" id="report-open">Report</button>`.
- After `<div id="board"></div>`, add `<section id="report" hidden aria-label="Report"></section>`.

### 6. `public/js/features/report.js` (new) and `public/js/main.js`
`main.js`: add `import "./features/report.js";` next to the other feature imports.

`report.js`:
- `#report-open` toggles the view: it shows `#report`, hides `#board`, sets the button text to "Back to tickets", and calls `loadReport()`. Clicking it again restores the board.
- `loadReport()` calls `api("GET", "/api/report?" + params)` and renders:
  - **Filter bar:** a repo `<select>` ("All repos" plus `repos`), two `<input type="date">` fields (From, To) and a Refresh button. Any change reloads the data.
  - The line `As of <time>`.
  - **When `summary.count === 0`:** only `No tickets match these filters.` and no totals (R15).
  - **Otherwise:**
    - A table of `rows` with columns Title, Repo, Status, Created, Agent, Lab, You, CI, Queued, Asks, Runs, Cost. Durations use `duration()` and money uses `money()`.
    - Active rows carry an "in progress" pill. Partial rows carry a "partial data" pill with the title "Started before the lab recorded all of this".
    - A `<tfoot>` totals row from `summary.totals`. When `summary.partial > 0`, add the note `Includes N ticket(s) with partial data.`
    - Three cards: "Where the time went" (the split with shares), "Asks" (tool and gates groups), and "Runs and cost per phase".
  - A row click calls `select(row.id)` from `../core/drawer.js` (AC13).
- Add the styles in `public/css/report.css`, loaded with `stylesheet("/css/report.css")`, the way `debug.js` loads its stylesheet. If `debug.js` keeps its styles somewhere else, follow that location.

### 7. Docs
- New `docs/guide/report.md` in the guide's format (What it does / When it happens / What you see and do / Settings), with a link to it from `docs/guide/README.md`.
- `docs/guide/audit-trail.md`: add `report` to the list of files.

### 8. Tests

**`test/features/debug/model.test.ts`**
- `costByPhase: counts failed runs per phase`: one build run with `subtype: "error_max_turns"` and one successful build run give `failed: 1`.

**`test/features/report/model.test.ts`** (new; same fixture helpers as the debug model test, with a `STATUSES` table that has labels: queued, running, spec_review "Approve spec", plan_review "Approve plan", needs_input, done)
- `statusRows and split: AC2`: the timeline queued 1m → running 10m → spec_review 30m → running 5m → done, with `now` an hour after done. Expect:
  - Running is 15m with 2 entries; Approve spec is 30m; Queued is 1m.
  - Done has `counted: false`.
  - The split is agent 15m, you 30m, queued 1m, total 46m.
- `asks: AC3`: two `tool_result` items with `decision: "asked you"`, one `AskUserQuestion` request, and a timeline with spec_review ×2, plan_review ×1, needs_input ×3. Expect tool 3 (`"Not covered by the lab's rules"` 2, `"The agent asked a question"` 1), gates 3 (Approve spec 2, Approve plan 1), total 6.
- `phases: AC4`: runs spec $0.20 + $0.20, plan $0.30, build $0.40 ×3 with one failed. Expect the order spec, plan, build; build has `failed: 1`; the cost total is 1.90 (`assert` within 1e-9).
- `partial timing: AC5`: `timeline[0].ts > createdAt` gives `partial.timing === true`, and the markdown contains `Timing data is incomplete` and doesn't contain a `Total | 0s` row. An empty timeline gives `No status history recorded.`
- `partial runs`: `costUsd` 1.00 with runs worth 0.20 gives `partial.runs` and the note `Run records are incomplete`.
- `no asks: AC6`: the markdown contains `The ticket never needed you.`
- `markdown sections: AC1 content`: the output contains `As of`, the four `##` headings in order, and `(in progress)` only for an active ticket.
- `same numbers as the Debug tab: AC8`: for one mixed fixture, `report.split` deep-equals `timeSplit(...)`, `asks.tool.total` equals the sum of `askGroups` (with the `asksCard` input), and `cost`/`runs` equal `costByPhase(buildTree(items).runs)`. Also check that `rowOf(report)` carries the same values.
- `aggregate: AC10`: two reports. Each `totals` field equals the sum of the rows; asks are merged by reason; phases are merged.
- `aggregate: empty: AC12`: `aggregate([])` deep-equals `{ count: 0 }`.
- `matchesFilter: AC9`: repo match/mismatch; `from`/`to` inclusive at both ends (createdAt at `2026-12-01T23:59Z` with `to=2026-12-01` matches, and with `from=2026-12-02` doesn't).

**`test/features/report/route.test.ts`** (new)
Uses `openStore(":memory:")`, `createTicket` from `test/lab.ts`, and a fake core `{ store, statuses }` built from `CORE_STATUSES` plus the gates statuses. Call the route's `handle` with `{ url: new URL("http://x/api/report?...") }`.
- `filters by repo and date: AC9`: tickets in repos A and B on three dates. `?repo=A&from=…&to=…` returns only the matching A tickets, and the summary totals equal the sum of the returned rows.
- `no match: AC12`: `summary.count === 0` and `rows` is empty.
- `bad date gives 400`: `from=12/01/2026` throws an `HttpError` with status 400.
- `a running ticket grows and is active: AC11`: `now` is injected. A ticket in `running` read at T and at T+60s shows `active: true`, and its `agent` time grows by 60_000.
- `artifacts gives report.md`: the feature's `artifacts(ticket, items)` returns a `report.md` key that starts with `# Report:`.

**`test/features/artifacts/recording.test.ts`**
- Add `a report section that throws becomes an error card: AC7`, modeled on the existing `disk full` test, with `record` calling a section that throws.

**`test/features/artifacts/artifacts.test.ts`**
- Add `report.md is committed with the other artifacts: AC1`. Use the existing temp-repo helper in that file, call `recordArtifacts(store, id, "spec approved", [reportSection])`, and assert that `git show --name-only HEAD` lists `report.md` next to `intent.md`.

## Verification

Run `npm run check && npm test`.

| AC | Proven by |
|---|---|
| AC1 | `artifacts.test.ts` "report.md is committed…", plus `model.test.ts` "markdown sections" |
| AC2 | `model.test.ts` "statusRows and split: AC2" |
| AC3 | `model.test.ts` "asks: AC3" |
| AC4 | `model.test.ts` "phases: AC4" (and the new `costByPhase` failed-count test) |
| AC5 | `model.test.ts` "partial timing: AC5" |
| AC6 | `model.test.ts` "no asks: AC6" |
| AC7 | `recording.test.ts` "a report section that throws…" |
| AC8 | `model.test.ts` "same numbers as the Debug tab" |
| AC9 | `model.test.ts` `matchesFilter`, plus `route.test.ts` "filters by repo and date" |
| AC10 | `model.test.ts` "aggregate: AC10" |
| AC11 | `route.test.ts` "a running ticket grows…" (manual: reload the screen a minute apart) |
| AC12 | `model.test.ts` "aggregate: empty" and `route.test.ts` "no match" |
| AC13 | Manual: on the Report screen, click a row and check that the ticket's drawer opens |

Manual UI pass with `npm run dev`:
- Open Report and change the repo and both dates; every number updates.
- With an impossible filter, the screen shows the "no tickets match" message and no totals.
- An old ticket shows the "partial data" pill.

## Risks and open questions

- **Ticket cost:** I'm assuming a ticket's recorded cost is `costUsd + priorCostUsd` (the store's comment says `priorCostUsd` holds earlier sessions). If `costUsd` is already the total, the `partial.runs` check would flag too often. The builder should confirm this against the runner's cost update and use whichever is the cumulative value.
- **Server importing a browser module:** the server imports `public/js/.../model.js` with `@ts-ignore`, so `tsc` doesn't type-check that boundary. That's the price of having one calculation shared by the Debug tab, the report and the screen (R13).
- **"Partial timing" detection:** it rests on `createTicket` logging the first status at exactly `createdAt`. That's true for every ticket created since step 06.
- **Cost of the Report screen:** it computes every ticket's items on each load, which is fine at the lab's scale (hundreds of tickets). There's no caching.
- **Not covered by `checkCommand`:** AC13 and the screen's layout are checked by hand, because the Playwright e2e suite needs browsers the sandbox doesn't have.

## Plan check: handed to you

Not as written. The new browser module `public/js/features/report/model.js` imports `../debug/model.js`, and `test/core/architecture.test.ts` ("page: the same rule for public/js") forbids one feature importing another, so `npm test` would fail. The shared calculation needs to move under `public/js/core/`, or the plan needs to deal with that rule some other way. The plan also gets the ticket's total cost wrong (`costUsd + priorCostUsd`), which would mark most tickets' run data as partial when it isn't.

- ✓ **AC1**: Step 3 adds `report.md` through `Feature.artifacts`. `recordArtifacts` commits every section in one commit, together with intent.md. Tested by the new artifacts.test.ts "report.md is committed with the other artifacts" (via `git show --name-only HEAD`) and model.test.ts "markdown sections" (checks for `As of`). Gap: nothing tests that `report()` is wired into app.ts, because `makeLab` in test/lab.ts doesn't include it.
- ✓ **AC2**: `statusRows` plus the existing `timeSplit` in report/model.js. Tested by model.test.ts "statusRows and split: AC2": Running 15m with 2 entries, Approve spec 30m, Queued 1m, Done not counted, total 46m.
- ✓ **AC3**: `gateAsks` (Needs-you column, excluding needs_input) plus `askGroups` on the same input `asksCard` uses. Tested by model.test.ts "asks: AC3": tool 3, gates 3, total 6.
- ✓ **AC4**: `costByPhase` gains `failed` (step 1), and `ticketReport` uses its rows. Tested by model.test.ts "phases: AC4" (order spec, plan, build; build failed 1; total 1.90) and the new debug model test "counts failed runs per phase".
- ✓ **AC5**: `partial.timing` (empty timeline, or first entry later than createdAt) plus the incompleteness note in `renderReportMarkdown`. Tested by model.test.ts "partial timing: AC5" (note present, no `Total | 0s`, empty timeline says `No status history recorded.`).
- ✓ **AC6**: With zero asks the Asks section is the single line `The ticket never needed you.` Tested by model.test.ts "no asks: AC6".
- ✓ **AC7**: A throw inside the report's artifacts function is caught by the existing try/catch in the artifacts feature's `milestone` hook. Tested by the new recording.test.ts case, modeled on the existing "disk full" test. Weak: it would pass without any report code, because it only exercises the existing pipeline.
- ✓ **AC8**: report/model.js is built on `timeSplit`, `askGroups` and `costByPhase`, and `rowOf` reads from the report. Tested by model.test.ts "same numbers as the Debug tab" (split deep-equals, tool asks, runs and cost, `rowOf`). As placed, though, the module breaks the architecture test (see problems).
- ✓ **AC9**: `matchesFilter` (repo, inclusive UTC dates) plus the `/api/report` handler, which aggregates only the filtered set. Tested by model.test.ts `matchesFilter` boundary cases and route.test.ts "filters by repo and date" (summary equals the sum of the returned rows).
- ✓ **AC10**: `aggregate` totals plus `rowOf` with all the R11 fields, and the UI table with a `<tfoot>` totals row. Tested by model.test.ts "aggregate: AC10" (totals equal the row sums) and the manual UI pass for the columns.
- ✓ **AC11**: `now` is injected into `report({ now })`, and `active` comes from the status's column. Tested by route.test.ts "a running ticket grows and is active" (+60_000 ms of agent time, `active: true`).
- ✓ **AC12**: `aggregate([])` returns `{ count: 0 }`, and the UI then shows only `No tickets match these filters.` Tested by model.test.ts "aggregate: empty" and route.test.ts "no match". The UI message is checked by hand.
- ✓ **AC13**: A row click calls `select(row.id)`, which exists and is exported from public/js/core/drawer.js. Checked by hand only (the plan says Playwright can't run in the sandbox), so `npm test` doesn't cover it.

### Problems

- The build breaks the architecture test. `public/js/features/report/model.js` imports `../debug/model.js`. `test/core/architecture.test.ts` ("page: the same rule for public/js") fails whenever a file under `public/js/features/<a>` imports `public/js/features/<b>` with a different name. Here that is report importing debug, so `npm test` fails. The plan has to put the shared calculation somewhere the rule allows (for example, move the Debug tab's pure functions, or the report model, under `public/js/core/`) and say so. The server-side import from src/features/report into public/js is allowed: the src check only looks at `src/features/*` targets.
- The ticket-cost formula is wrong. The plan treats a ticket's recorded cost as `costUsd + priorCostUsd`. In src/core/runner.ts (lines 177 and 257), a fresh session sets `priorCost = ticket.costUsd` and then stores `costUsd = priorCost + msg.total_cost_usd`, so `costUsd` is already the running total and `priorCostUsd` is part of it. With the plan's formula, `partial.runs` would mark almost every ticket that ran more than one session (spec, plan, build) as "Run records are incomplete". The report would claim incomplete data that isn't (R8), and the screen would show partial-data pills everywhere (R14). The plan leaves this for the builder to work out instead of resolving it. Use `costUsd` alone. The plan's `partial runs` test uses priorCostUsd 0, so it wouldn't catch the mistake.
- Because `report.md` contains `As of <now>`, it changes at every call. In production, every milestone now commits, and `recordArtifacts` can no longer return false ("nothing changed"). The existing test "nothing new: no commit" still passes only because `makeLab` in test/lab.ts doesn't install `report()`, so the test suite never runs the production feature set together with the report. Smaller point: the AC7 and AC1 tests pass a hand-made section instead of the real `report()` feature.
