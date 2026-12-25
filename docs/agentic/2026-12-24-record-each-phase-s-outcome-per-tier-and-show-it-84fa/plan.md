# Plan: Record each phase's outcome per tier and show it on the Report

| | |
|---|---|
| Ticket | `t-my1rezho-84fa` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Each run in a ticket's build session already saves its phase, tier, effort, model and cost. It will also save which kind of fix round it is, if any. The Report works out each phase's outcome per tier from those saved runs (first pass, fix rounds, cost). The Report screen shows a new "Tiers per phase" section, grouped by phase and then by tier, and it follows the existing repo and date filters.

## Changes

### 1. `src/core/feature.ts`
- Add `export type FixKind = "checks" | "review" | "security" | "ci" | "revision";`.
- Add an optional field to `JobOptions`, under `fix?`: `fixKind?: FixKind`. Its doc comment: "A counted fix round, for the Report's first-pass and fix-round numbers. Unset: not one (PR comments, conflicts, your follow-ups)."

### 2. `src/features/debug/recorder.ts`
- In `startRecording`, add `fixKind: run.job.fixKind ?? null` to the initial `meta`.
- The key is always present on runs recorded from now on. It is the marker the Report uses to tell a ticket that has outcome data from an older one (R13).

### 3. `src/features/checks/index.ts`
- In `verify`, the fix `enqueue` (line ~108) adds `fixKind: "checks"`.

### 4. `src/core/review-step.ts`
- Import `FixKind` from `./feature.ts`.
- Both fix enqueues (the escalated one at line ~63 and the normal one at line ~70) add `fixKind: step.name as FixKind`. `step.name` is `"review"` or `"security"`.

### 5. `src/features/ship/ship.ts`
- `run(t, prompt, label, text, watch)` gets a sixth parameter, `fixKind?: FixKind`, imported from `../../core/feature.ts`.
- Both `core.enqueue` calls inside it pass `fixKind`.
- Only the CI call (line ~413, `"fix CI"`) passes `"ci"`. The comments call (~389) and the conflicts call (~538) pass nothing.

### 6. `src/features/gates/index.ts`
- The plan check's auto revise (line ~152) becomes `{ resume: true, fixKind: "revision" }`.
- `decide`'s `!approve` branch (line ~176) becomes `{ resume: true, byYou: true, fixKind: "revision" }`.
- Keep-as-one in `decideSplit` (line ~217) stays as it is: it is not a revision.

### 7. `public/js/shared/report.js`
New exports:
- `OUTCOME_PHASES = new Set(["spec", "plan", "build"])`
- `PHASE_ORDER = ["spec", "plan", "plancheck", "build", "review", "security", "retro"]`
- `PHASE_LABELS = { spec: "Spec", plan: "Plan", plancheck: "Plan check", build: "Build", review: "Review", security: "Security review", retro: "Retro" }`. A phase not in the map uses its name, and a missing phase is labelled "no phase recorded".
- `TIER_ORDER = ["strong", "balanced", "fast"]`. Any other tier name sorts after these, in the order first seen. The empty tier `""` comes last and is labelled "tier not recorded".

`phaseOutcomes({ runs, items, ticket, statuses })` returns one entry per ticket for each phase and tier pair: `{ phase, tier, effort, model, efforts, models, runs, firstPass, fixRounds, cost }`.
- `runs` is `tree.runs`, already in start order.
- Runs are grouped by `meta.phase ?? null`, then by `meta.tier ?? ""`.
- `effort` and `model` come from the first run in the row. `efforts` and `models` are the unique values of every run in the row, skipping missing ones. `cost` is the sum of `meta.costUsd ?? 0`.
- **A phase that is not in `OUTCOME_PHASES`:**
  - `runs` is the number of runs in the row.
  - `firstPass` is `"n/a"`.
  - `fixRounds` is `null`.
- **A phase in `OUTCOME_PHASES`:** `known` means `"fixKind" in firstRun.meta`.
  - The row for the first run's tier gets `runs: 1` and the phase's `firstPass`. Every other tier row gets `runs: 0` and `firstPass: null`.
  - `fixRounds`: when `known`, the number of runs in that row with a truthy `meta.fixKind`. Otherwise `null`. When not `known`, no fix round of that phase counts anywhere.
  - `firstPass` is decided in this order:
    1. Not `known`: `"unknown"`.
    2. Any run in the phase with a truthy `fixKind`: `"no"`.
    3. Spec or plan, with `items.some(i => i.kind === phase && i.meta.state === "approved")`: `"yes"`.
    4. Build, with `statuses[ticket.status]?.column === "Done"`: `"yes"`.
    5. Otherwise: `"undecided"`.
- The result is sorted by phase (`PHASE_ORDER` index, unknown phases after in first-seen order), then by tier (as above).

`tierTable(reports)` merges every report's `outcomes`. It returns `[{ phase, label, tracked, rows: [{ tier, tierLabel, tracked, runs, passed, failed, open, unknown, withData, fixRounds, cost, efforts, models, firstPassRate, avgFixRounds, costPerRun }] }]`, in the same order.
- `tracked` is `OUTCOME_PHASES.has(phase)`.
- From each outcome entry:
  - `runs` and `cost` are added to the row.
  - `efforts` and `models` are merged as unions.
  - When `tracked`:
    - `firstPass` `"yes"` adds 1 to `passed`, `"no"` to `failed`, `"undecided"` to `open`, `"unknown"` to `unknown`.
    - A non-null `fixRounds` is added to `fixRounds`.
    - An entry with `runs === 1` and non-null `fixRounds` adds 1 to `withData`.
- Derived values:
  - `firstPassRate = passed + failed ? passed / (passed + failed) : null`
  - `avgFixRounds = withData ? fixRounds / withData : null`
  - `costPerRun = runs ? cost / runs : null`

`tierCells(row)` returns the display text: `{ firstPass, notes, fixRounds, cost, perRun, detail }`.
- `firstPass`: `"not applicable"` when not tracked; `"unknown"` when the rate is null; otherwise `` `${Math.round(rate * 100)}%` ``.
- `notes`: `` `${open} still open` `` when `open` is above 0, and `` `${unknown} not recorded` `` when `unknown` is above 0.
- `fixRounds`:
  - `"not applicable"` when not tracked.
  - With `withData`: `avg.toFixed(1)`, plus `` ` (${fixRounds} in all)` `` when `fixRounds` is above 0.
  - Without `withData` but with `fixRounds`: `` `— (${fixRounds} in all)` ``.
  - Otherwise `"unknown"`.
- `cost`: `money(cost)`.
- `perRun`: `money(costPerRun)`, or `"—"`.
- `detail`: `[efforts.join(", "), models.join(", ")].filter(Boolean).join(" · ")`, or `"model not recorded"`.

Two existing functions change:
- `ticketReport` adds `outcomes: phaseOutcomes({ runs: tree.runs, items, ticket, statuses })`.
- `aggregate` adds `tiers: tierTable(reports)` to its non-empty result.
- The route in `src/features/report/index.ts` needs no change: `summary.tiers` follows the filters, because `aggregate` only receives the filtered reports.

### 8. `public/js/features/report.js`
- Import `tierCells` from `../shared/report.js`.
- Add `tierSection(groups)`. It returns:
  - `el("h3", { className: "report-heading" }, "Tiers per phase")`
  - a note: `el("p", { className: "muted" }, "How each tier's work went, so you can set the TIER_* defaults on the Settings screen from data.")`
  - then, when there are no groups, `none("No agent runs match these filters.")`. Otherwise `el("div", { className: "report-cards report-tiers" }, ...groups.map(g => card(g.label, table)))`.
- Each table has:
  - a `thead` with these `th`: Tier, Runs, First pass, Fix rounds (avg), Cost, Per run.
  - one `tr` per row:
    - The tier cell is `el("strong", {}, row.tierLabel)` followed by `el("div", { className: "report-tier-detail" }, c.detail)`.
    - The first-pass cell is `c.firstPass`, followed by `pill(note)` for each note.
    - Then `c.fixRounds`, `c.cost` and `c.perRun`.
  - A cell that reads "not applicable" gets `className: "muted"`.
- In `render`, add `...tierSection(s.tiers)` after the `report-cards` div and before the "Tickets" heading.

### 9. `public/css/features/report.css`
Add:
- `.report-tiers td:first-child { min-width: 9rem; }`
- `.report-tier-detail { font-size: var(--text-xs); color: var(--label-2); }`
- `.report-tiers .pill { margin-left: 4px; }`

### 10. Docs
- `docs/guide/report.md`, "What you see and do": add a sentence about the **Tiers per phase** section. It covers:
  - per phase and tier: runs, first-pass rate, average fix rounds, cost and cost per run.
  - which runs count as fix rounds: check, review, security and CI fixes for the build, and revisions for the spec and plan. PR comments, conflicts and your follow-ups don't count.
  - an escalated round counts under the tier it ran on.
  - older tickets show "unknown".
- `docs/guide/models.md`, Settings: add a line saying the Report's Tiers per phase section shows how each tier did.

### 11. Tests, added to the existing files
`test/features/report/model.test.ts`: add `phaseOutcomes`, `tierTable` and `tierCells` to the import. Use the file's existing `run` and `item` helpers, giving runs `fixKind`.
- `"phase outcomes: spec approved first time, plan revised once (AC1)"`
  - spec run: strong, high, opus, 0.2, `fixKind: null`, plus an approved spec item.
  - plan runs: 0.3 with `null`, then 0.1 with `"revision"`, plus plan items in `changes_requested` then `approved`.
  - Expect spec `{ tier: "strong", effort: "high", model: "opus", runs: 1, firstPass: "yes", fixRounds: 0, cost: 0.2 }`.
  - Expect plan `{ firstPass: "no", fixRounds: 1, cost ≈ 0.4 }`.
- `"build outcomes: check fix, clean pass, PR comments and conflicts, still running (AC2, AC3, AC4)"`, with four tickets:
  - AC2: build 0.4, then a `"checks"` fix 0.1, then a review run; status `merged` (add `merged` to STATUSES if it is missing). Expect build: no, 1 round, cost 0.5.
  - AC3: one build run, status `done`. Expect yes, 0.
  - AC4: build, plus runs labelled "PR comments" and "resolve conflicts" with `fixKind: null`, status `merged`. Expect yes, 0, cost equal to the sum of all three runs.
  - A build run with status `running`. Expect `"undecided"`.
- `"an escalated fix counts under strong; a CI fix is a fix round (AC5)"`
  - Ticket 1: a balanced build, a balanced `"review"` fix, and a strong `"review"` fix costing 0.7.
  - In `tierTable`, build·balanced is `{ runs: 1, failed: 1, fixRounds: 1 }` and build·strong is `{ runs: 0, fixRounds: 1, cost: 0.7, avgFixRounds: null }`, and `tierCells(strong).fixRounds === "— (1 in all)"`.
  - Ticket 2: a build and a `"ci"` fix, giving `fixRounds: 1`.
- `"reviewer phases show runs and cost, not first pass (AC6)"`: two strong review runs, one security run and one plancheck run.
  - Their rows have `tracked: false` and the expected run counts and costs.
  - `tierCells` gives firstPass and fixRounds of `"not applicable"`, and neither contains `"0"`.
- `"first-pass rate leaves out open runs (AC7)"`: three balanced build tickets (yes, no, running). Expect `runs: 3`, `firstPassRate: 0.5`, `open: 1`, `tierCells(...).firstPass === "50%"`, notes include `"1 still open"`, and `avgFixRounds` is about 1/3.
- `"tickets from before outcomes load as unknown (AC9)"`: runs with no `fixKind` key, one of them with no `tier`.
  - `ticketReport` and `renderReportMarkdown` don't throw.
  - The tierless run's row has `tierLabel: "tier not recorded"`.
  - The rows have `unknown: 1` and `withData: 0`, and `tierCells` gives firstPass `"unknown"` and fixRounds `"unknown"`.
- `"tier costs add up to the runs' cost (AC10)"`: the mixed reports from the tests above. The sum of every tier row's `cost` equals `aggregate(reports).totals.cost`.
- `"tier groups come in phase order"`: phases given as build, custom, spec, security, plancheck, plan, review. Expect group order spec, plan, plancheck, build, review, security, custom, and tier order strong, balanced, fast, "".

`test/features/report/route.test.ts`:
- `"tiers per phase follow the repo and date filters (AC8)"`
  - Reuse the `setup`, `add` and `store.saveItem` pattern. Use tickets a1 (/r/a, day 1, strong build), a2 (/r/a, day 5, balanced build) and b1 (/r/b, day 5, fast build), each run with `fixKind: null`.
  - Filtering on `repo=/r/a&from=2026-12-05` gives a build group with only the balanced row.
  - With no filter, all three tiers appear.
  - A ticket that matches but has no runs gives `summary.tiers` equal to `[]`.

Recording, using each file's existing setup:
- `test/features/gates/gates.test.ts`, in the existing spec-revised-then-approved test (lines ~185–225):
  - the spec runs' `meta.fixKind` are `[null, "revision"]`.
  - the first plan run's `fixKind` is `null`.
- `test/features/gates/auto-approve.test.ts`, in the test at line ~71: the plan runs' `fixKind` are `[null, "revision", "revision"]`.
- `test/features/checks/checks.test.ts`, in `"only the last fix round escalates to the plan model"` (also destructure `store`):
  - build runs' `fixKind` are `[null, "checks", "checks"]`.
  - the last run's `tier` equals `MODELS.plan.tier`. Import `MODELS` from `../../lab.ts` if it isn't imported already.
- `test/features/review/review.test.ts`, in the escalation test (line ~84):
  - build-phase runs' `fixKind` are `[null, "review", "review"]`.
  - their tiers are `[MODELS.build.tier, MODELS.build.tier, "strong"]`.
- `test/features/security/security.test.ts`, in `"blocking finding: the fix resumes the build..."` (line ~101): the security fix's build run has `fixKind: "security"`.
- `test/features/ship/ship.test.ts`:
  - In `"CI failed: a fix run with the failed job's log..."`, the last `run` item has `fixKind: "ci"`.
  - In `"review comments: only people with write access..."` (line ~668), the comments run has `fixKind: null`.
  - In `"a conflict with main: the agent resolves the files..."` (line ~464), the conflict run has `fixKind: null`.
  - If a test's lab doesn't record `run` items, assert the job instead. `test/features/memory/memory.test.ts` shows the pattern.

`test/e2e/lab.spec.ts`, in the accessibility test after the Report shows: `await expect(page.getByRole("heading", { name: "Tiers per phase" })).toBeVisible();` before the axe scan.

## Verification
- `npx tsc && npm test` runs the type check and the whole suite, with the new tests in it.
- Which test proves each criterion:
  - AC1: model test "spec approved first time…", plus the gates.test.ts revision assertion.
  - AC2: model test "build outcomes…", plus the checks.test.ts `fixKind` assertion.
  - AC3 and AC4: model test "build outcomes…", plus the ship.test.ts comment and conflict assertions.
  - AC5: model test "escalated…", plus the review.test.ts tier and `fixKind` assertions and the ship.test.ts CI assertion.
  - AC6: model test "reviewer phases…".
  - AC7: model test "first-pass rate…".
  - AC8: route test "tiers per phase follow…".
  - AC9: model test "tickets from before…".
  - AC10: model test "tier costs add up…".
  - AC11: the e2e heading assertion plus axe (CI), and a look at the Report screen.
  - AC12: all of the above. The existing report tests keep passing.
- The e2e test runs in CI only.
- CI config found: `.github/workflows/test.yml`, `evals.yml` and `dependabot.yml`. The check command runs the test job's verification steps (`npx tsc`, `npm test`) once on this macOS machine. It leaves out `REQUIRE_SANDBOX=1`, so a sandbox that can't start here skips those tests instead of failing.

## Risks and open questions
- The spec says the lab "stores" first pass and fix rounds per phase run. This plan stores only the new per-run `fixKind` (with the phase, tier, effort, model and cost each run already saves). It works out the per-phase record from those runs and the document states each time it is read.
  - That stays correct after a restart and follows the ticket as it moves on, with no second copy to keep in sync.
  - The reviewer should confirm that this meets R7.
- First pass turns to "no" when a revision or fix run starts, not when it is queued. A revision held by the cost cap doesn't count until it runs.
- A ticket whose first spec, plan or build run came before this change shows "unknown" for that phase, even if later runs carry `fixKind`. Those later fix rounds are left out, so numerator and denominator stay consistent.
- The new e2e assertion and the axe scan run in CI only.

## Decided without you
- Outcomes are worked out from the saved runs; there is no new table.
- A `fixKind` key on a run item (even `null`) marks a run from after the change. A missing key means "unknown".
- Spec and plan revision runs are recorded with `fixKind: "revision"`, so their fix rounds are counted per tier like the build's.
- "Keep as one" after a split proposal is not a revision.
- Build first pass is "yes" when the ticket is in the Done column (merged, nothing to change) with no counted fix.
- The last check-fix round on the plan's model counts under the plan's tier, because the run saves the tier it actually ran on.
- Section name is "Tiers per phase". There is one card per phase and a small table per card, with columns Tier, Runs, First pass, Fix rounds (avg), Cost and Per run.
- The section is placed after the charts and before the ticket table.
- Display text: "not applicable", "unknown", "— (N in all)", "N still open", "N not recorded".
- The tier table goes in the shared `report.js`, so it is unit-tested with no DOM. `report.md` is unchanged.
- The visual check is skipped (see below).
- `REQUIRE_SANDBOX=1` is left out of the check command.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap. The same steps run here once, on macOS.
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04. On pull requests it also fetches the base lockfile from GitHub.
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04, and it needs a Playwright Chromium download and the Linux sandbox packages
- `nightly issue report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token) to open or close the nightly issue
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN (github.token)
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs for Dependabot PRs

## Visual check

Skipped: A fresh server (npm start) shows its API token link only once, on stdout, and starts with no tickets, so the Report would show no runs and no Tiers per phase data to capture. Seeding tiered runs needs the e2e harness (Linux CI). The e2e accessibility test checks that the section's heading shows and that it passes axe.

## Task list

1. **Record which fix round each run is**: Changes 1–6: the `FixKind` type and the `JobOptions.fixKind` field, `fixKind` on run items in the recorder, and `fixKind` set by checks, review-step (review and security), ship's CI run, and the gates' revisions. Adds the recording assertions from Changes 11 to gates.test.ts, auto-approve.test.ts, checks.test.ts, review.test.ts, security.test.ts and ship.test.ts. (AC1, AC2, AC4, AC5, AC12) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/gates/gates.test.ts test/features/gates/auto-approve.test.ts test/features/checks/checks.test.ts test/features/review/review.test.ts test/features/security/security.test.ts test/features/ship/ship.test.ts test/features/memory/memory.test.ts`
2. **Phase outcomes and the tier table in the report model**: Change 7: `phaseOutcomes`, `tierTable`, `tierCells` and the order and label constants in public/js/shared/report.js, plus `outcomes` on `ticketReport` and `tiers` on `aggregate`. Adds the model.test.ts and route.test.ts tests from Changes 11. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC12) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/report/model.test.ts test/features/report/route.test.ts`
3. **Tiers per phase section on the Report screen, docs**: Changes 8–10: `tierSection` in public/js/features/report.js (heading, one-line note, one card per phase with a tier table), the CSS in report.css, the docs in report.md and models.md, and the e2e heading assertion in test/e2e/lab.spec.ts. (AC11, AC8) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/report/model.test.ts test/features/report/route.test.ts test/docs/docs.test.ts test/core/ui-style.test.ts`

## Plan check: handed to you

The plan can mostly be built as written. Every acceptance criterion is assigned to a task, each task has a check command, the code it relies on exists and works as the plan assumes, and nothing acts outside the worktree. Four things need fixing first. The plan marks a revision as "no" only once its run starts, while the spec says as soon as one is requested. It works the per-phase record out when the Report reads it instead of storing it (R7), which the planner itself asked the reviewer to confirm. The "CI only" reason given for the audit step doesn't hold. The AC11 test only checks the heading.

- ✓ **AC1**: Changes 1, 2 and 6 tag revision runs with fixKind "revision" and record it on each run item. Change 7's phaseOutcomes derives first pass and fix rounds per phase. Tests: the model test "phase outcomes: spec approved first time, plan revised once (AC1)" and the gates.test.ts assertion that spec runs are [null, "revision"].
- ✓ **AC2**: Change 3 sets fixKind "checks" on the checks fix enqueue. The model test "build outcomes…" covers the AC2 ticket (no, 1 round, cost 0.5), and checks.test.ts asserts [null, "checks", "checks"].
- ✓ **AC3**: Under Change 7, a build counts as first pass yes when the ticket is in the Done column with no counted fix. Covered by the model test "build outcomes…" (one build run with status done gives yes, 0).
- ✓ **AC4**: Change 5 leaves fixKind off the comment and conflict runs. The model test "build outcomes…" covers this case (yes, 0 rounds, cost includes all three runs), and ship.test.ts asserts fixKind null on the comment and conflict runs.
- ✓ **AC5**: Change 4 tags review and security fixes, including escalated ones. Change 5 tags the CI fix "ci". tierTable attributes each fix round to the tier it ran on. Tests: the model test "an escalated fix counts under strong; a CI fix is a fix round", the review.test.ts tier and fixKind assertions, and the ship.test.ts CI assertion.
- ✓ **AC6**: Reviewer phases get firstPass "n/a" and fixRounds null, and tierCells shows "not applicable". Covered by the model test "reviewer phases show runs and cost, not first pass (AC6)".
- ✓ **AC7**: tierTable counts passed, failed and open, and tierCells adds an "N still open" note. Covered by the model test "first-pass rate leaves out open runs (AC7)" (3 runs, 50%, "1 still open", average about 1/3).
- ✓ **AC8**: aggregate only receives the filtered reports and gains tiers. The UI shows none("No agent runs match these filters.") when that list is empty. Covered by the route test "tiers per phase follow the repo and date filters (AC8)", including the empty case returning [].
- ✓ **AC9**: A run item without the fixKind key gives firstPass "unknown" and fixRounds null, and the empty tier is labelled "tier not recorded". Covered by the model test "tickets from before outcomes load as unknown (AC9)".
- ✓ **AC10**: Tier rows sum meta.costUsd over every run, the same source as costByPhase. Covered by the model test "tier costs add up to the runs' cost (AC10)", which compares against aggregate(reports).totals.cost.
- ✓ **AC11**: Change 8's tierSection adds the heading, a one-line note and one card per phase with a row per tier. The only check is the e2e assertion that the "Tiers per phase" heading is visible, plus axe, and both run in CI only. The note and the per-phase card layout are not asserted (see problems).
- ✓ **AC12**: The recording tests go into the existing gates, auto-approve, checks, review, security and ship test files. The Report tests go into model.test.ts and route.test.ts. The existing tests stay, and `npx tsc && npm test` runs the whole suite.

### Problems

- R1 contradiction (Change 7, firstPass order; Risks: "First pass turns to 'no' when a revision or fix run starts, not when it is queued"). R1 says spec/plan first pass is *no* "as soon as a revision is requested". The plan only marks it once a run with fixKind starts. The plan check's automatic revision (gates/index.ts:152, `{ resume: true }`, no byYou) can be held at the cost cap. Such a ticket's plan then shows "undecided" and its fix round is not counted. The fix is to also mark first pass "no" when the phase has a document item with meta.state "changes_requested". setDocState keeps one item per document version, so that history exists. Leave out the keep-as-one state set by decideSplit.
- Decided without you: "Outcomes are worked out from the saved runs; there is no new table." R7 says the lab *stores*, for each phase run, the first-pass result, fix rounds and cost. The plan stores only the per-run fixKind and works the rest out from the ticket's current status and document state each time the Report reads it. The planner asked for this to be confirmed. One behavioural effect: the `done` status accepts follow-ups (statuses.ts:53, followUp: true). A Done build that was first pass yes turns back to "undecided" while a follow-up runs, although R2 says it is yes once it reaches Done. Either store the decided result, or accept and document this.
- CI only list, `node ci/audit.ts` (test.yml / audit): the reason "different OS, Job pinned to ubuntu-24.04" doesn't hold. The script is plain Node, and without `--base-lock` it only runs `npm audit --json`, which reaches registry.npmjs.org, an allowed host, and works on macOS. Only the pull-request base-lockfile fetch needs GitHub. Add `node ci/audit.ts` to the check command, or give a reason that holds.
- AC11 / AC12 test coverage (Change 11, e2e): the only check of the new section is that its heading is visible, plus axe, and it runs in CI only. It doesn't assert the one-line note or the one-block-per-phase, one-row-per-tier layout. CLAUDE.md says a named AC's test must check every part. Add assertions for the note text and for a per-phase card with tier rows in the e2e test, or a DOM-free render test if the repo has one.
