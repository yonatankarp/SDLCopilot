# Review: Budgets: a separate build budget and a per-ticket cost cap

| | |
|---|---|
| Ticket | `t-mxlx6wyg-7bef` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 20:11:32 UTC · strong (high), opus

The change does what the spec and plan ask. It adds the build budget and the per-ticket cap, and validates both settings at startup. Runs the lab starts on its own are held at the cap in a resting `cost_cap` status, and a run under the cap gets a budget cut down to what's left; hitting that cut-down budget stops at the cap, not as failed. Runs you start (replies, approvals, Continue) skip the cap and get the full budget. I checked every acceptance criterion and every test the plan names, and none is missing or changed. My only finding is a small wording issue in the ship note.

### Acceptance criteria

- ✓ **AC1**: budget.ts defaults everything to 1 with `maxTicketUsd` undefined. runner.ts: `capReached` is false and `left` is Infinity when no cap is set, so runs aren't held or cut. The `costSpan` in dom.js shows only `money(costUsd)` when `capUsd` is null. Tests: budget.test "defaults" and runner.test "no cap: the full budget and no cost_cap".
- ✓ **AC2**: runner.ts run(): `phaseBudget = phase.name === "build" ? maxBuildBudgetUsd : maxBudgetUsd`. Fix, review-fix, PR and follow-up runs resume in the build phase; spec, plan, plancheck and review have their own phases. Test: "build runs use the build budget, other phases the run budget".
- ✓ **AC3**: budget.ts: `positive("MAX_BUILD_BUDGET_USD") ?? maxBudgetUsd`. Test: budget.test `{MAX_BUDGET_USD:"2"}` gives `maxBuildBudgetUsd` 2.
- ✓ **AC4**: budget.ts `positive()` throws `${name} must be a positive number of dollars, not "${raw}"`. app.ts calls `budgetSettings(env)` before `createLab` and before the server listens. Test: "a bad value names the setting" covers abc, 0 and -1.
- ✓ **AC5**: runner.ts: `left = maxTicketUsd - costUsd`, `capped = !byYou && left < phaseBudget`, and the budget passed is `Math.max(left, 0.01)`. Test: "a run under the cap gets what's left" (budget 1.5).
- ✓ **AC6**: runner.ts result branch: on `error_max_budget_usd && capped` it adds a cap item with the cost and the cap and sets `cost_cap`. The SDK's throw afterwards doesn't set a failure because `gotResult` is true. Test: "hitting the cut-down budget stops at the cap, not failed".
- ✓ **AC7**: The checks step runs, then review/index.ts enqueues with label `review, round N`, and `enqueue` calls `hold()`. Tests: "checks still run while the review is held" and "a lab-started run over the cap is held" (the text includes the label and the amounts).
- ✓ **AC8**: `continueHeld` re-enqueues with `byYou: true`, so the run gets the full budget. The review fix enqueue (review/index.ts:59) doesn't pass `byYou` on, so the fix is held again. Tests: "continueHeld runs it once with the full budget" and "after a byYou run, a lab follow-up is held again".
- ✓ **AC9**: The tickets messages route enqueues with `{ resume: true, byYou: true }`, and `enqueue` calls `held.delete` first. Test: "a reply drops the held run" (budget 3, `held` null).
- ✓ **AC10**: ship.ts run(): when the cap is reached it writes the note without `run: true`, and the enqueue holds the run. Test: ship.test "a PR run over the cap is held and doesn't count" checks status `cost_cap`, that no prompts were sent, and that `runs(s)` is 0.
- ✓ **AC11**: gates decide: user approvals enqueue with `byYou: !by`, which is true for you. Test: gates.test "approving over the cap runs the next phase".
- ✓ **AC12**: `hold()` doesn't push to the queue, and `cost_cap` is `resting`. Test: "a ticket at the cap doesn't hold a slot".
- ✓ **AC13**: In statuses.ts, `cost_cap` has followUp, resting, cancellable and recorded, with no `afterRestart`. Cancel's resting branch handles it. The `held` map is in memory only, so after a restart `t.held` is null and the drawer hides Continue.
- ✓ **AC14**: dom.js `costSpan` shows "$x / $cap" and adds the class `cost over` at or over the cap. board.js and drawer.js both use it. The CSS rules `.chip .cost.over` and `#d-sub .cost.over` use `--tone-attention`. The plan checks this by hand.
- ✓ **AC15**: docs/guide/configuration.md rewords the `MAX_BUDGET_USD` row and adds rows for `MAX_BUILD_BUDGET_USD` and `MAX_TICKET_USD` with their defaults, meanings and validation. Both names are added to the list in test/docs/docs.test.ts.

### Planned tests

- ✓ **budget.test: defaults: $1 per run, build follows MAX_BUDGET_USD, no cap**: test/core/budget.test.ts
- ✓ **budget.test: MAX_BUILD_BUDGET_USD overrides the build's**: test/core/budget.test.ts
- ✓ **budget.test: a bad value names the setting**: test/core/budget.test.ts (abc, 0, -1, each matched against the name and the value)
- ✓ **runner.test: build runs use the build budget, other phases the run budget**: test/core/runner.test.ts
- ✓ **runner.test: no cap: the full budget and no cost_cap**: test/core/runner.test.ts, with `costUsd` 50
- ✓ **runner.test: a run under the cap gets what's left**: test/core/runner.test.ts (1.5)
- ✓ **runner.test: hitting the cut-down budget stops at the cap, not failed**: test/core/runner.test.ts
- ✓ **runner.test: the full budget running out still fails**: test/core/runner.test.ts
- ✓ **runner.test: a lab-started run over the cap is held**: test/core/runner.test.ts checks the label, $10.20 and $10.00, plus the milestone
- ✓ **runner.test: continueHeld runs it once with the full budget**: test/core/runner.test.ts; also checks that a second continueHeld returns false
- ✓ **runner.test: a reply drops the held run**: test/core/runner.test.ts
- ✓ **runner.test: cancel at the cap**: test/core/runner.test.ts
- ✓ **runner.test: a ticket at the cap doesn't hold a slot**: test/core/runner.test.ts (`maxParallel` 1, A held, B runs)
- ✓ **runner.test: after a byYou run, a lab follow-up is held again**: test/core/runner.test.ts with a FAIL check
- ✓ **runner.test: checks still run while the review is held**: test/core/runner.test.ts (`checkCalls.length === 1`, no review query, `cost_cap`)
- ✓ **runner.test: view shows capUsd**: There is no separate test, but the same checks are there: `capUsd === null` in "no cap…" and `capUsd === 10` in "a run under the cap gets what's left"
- ✓ **gates.test: approving over the cap runs the next phase**: test/features/gates/gates.test.ts
- ✓ **ship.test: a PR run over the cap is held and doesn't count**: test/features/ship/ship.test.ts (status `cost_cap`, no prompts, `runs(s) === 0`, a cap item)
- ✓ **test/lab.ts: maxBuildBudgetUsd, maxTicketUsd, costUsd options**: test/lab.ts: added to `TestLab` and `makeLab`, and `setup` passes them through
- ✓ **docs.test: add both names to the config list**: test/docs/docs.test.ts line 80

### Suggestions

- **A held PR run still gets the note text that describes starting a run** (`src/features/ship/ship.ts`): In `run()`, the cap branch calls `note(t, text, watch)` with the same `text` used when the run actually starts, and then `enqueue` holds the run. So the activity first shows a ship card about the run, then the cap card saying it wasn't started. The cap card makes the outcome clear, but the ship note could add something like "held at the cost cap" (as the `runsLeft` branch adds its own suffix) so the two cards don't seem to disagree.
