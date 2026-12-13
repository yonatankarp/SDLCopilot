# Review: Budgets: a separate build budget and a per-ticket cost cap

| | |
|---|---|
| Ticket | `t-mxlx6wyg-7bef` |
| Rounds | 2 |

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

## Round 1: passed

2026-12-13 20:15:41 UTC · strong (high), opus

The change does what the spec and plan ask for the build budget and the per-ticket cap. That covers budget parsing and validation, the new `cost_cap` status, holding runs, cut-down budgets, Continue, replies that drop the held run, cancel, PR runs that don't count, the cost/cap on the card, and the docs. The tests the plan named are there and check what the plan described. The diff also carries a lot of work the plan never mentions, and two smaller behaviours are worth a second look.

### Acceptance criteria

- ✓ **AC1**: budget.test.ts "defaults" ($1 everywhere, no cap). runner.test "no cap: the full budget and no cost_cap". costSpan in dom.js shows only money(cost) when capUsd is null.
- ✓ **AC2**: runner.ts run(): phaseBudget is maxBuildBudgetUsd when phase.name === "build", else maxBudgetUsd. Fix, PR and follow-up runs resume in the build phase. Test: "build runs use the build budget, other phases the run budget".
- ✓ **AC3**: budget.ts: maxBuildBudgetUsd falls back to maxBudgetUsd. budget.test "defaults" with MAX_BUDGET_USD=2 gives a build budget of 2.
- ✓ **AC4**: budget.ts positive() throws an error naming the setting and the value. app.ts calls budgetSettings before createLab. budget.test "a bad value names the setting" covers abc, 0 and -1.
- ✓ **AC5**: runner.ts: left = cap − cost, capped = !byYou && left < phaseBudget. Test "a run under the cap gets what's left" expects 1.5.
- ✓ **AC6**: runner.ts result branch: on error_max_budget_usd with capped, it adds a cap item with cost and cap and sets cost_cap. Because gotResult is true, the catch doesn't set failed. Test "hitting the cut-down budget stops at the cap, not failed".
- ✓ **AC7**: enqueue holds when !byYou && capReached; hold() adds a cap item naming the label. Test "checks still run while the review is held" (checkCalls 1, no query, cost_cap, held matches /review/).
- ✓ **AC8**: continueHeld re-enqueues with byYou: true, so the run gets the full phase budget. The fix after review is enqueued without byYou, so it is held. Tests: "continueHeld runs it once with the full budget" and "after a byYou run, a lab follow-up is held again".
- ✓ **AC9**: tickets/index.ts messages route enqueues with byYou: true; enqueue clears held first. Test "a reply drops the held run".
- ✓ **AC10**: ship.ts run(): when capReached, it adds a note without run: true and the enqueue holds the run. ship.test "a PR run over the cap is held and doesn't count".
- ✓ **AC11**: gates/index.ts: approvals pass byYou: !by. gates.test "approving over the cap runs the next phase".
- ✓ **AC12**: cost_cap is resting and hold() never queues the job. Test "a ticket at the cap doesn't hold a slot".
- ✓ **AC13**: statuses.ts cost_cap has followUp, resting, cancellable and recorded, and no afterRestart, so markInterrupted leaves it alone. cancel() handles the resting branch. The held map isn't kept across a restart, as the spec allows.
- ✓ **AC14**: dom.js costSpan shows "$x / $cap" and adds the "over" class at or over the cap. board.js chip uses it. board.css `.chip .cost.over` uses the attention tone and wins on specificity. Checked by reading the code, as the plan says.
- ✓ **AC15**: docs/guide/configuration.md has rows for MAX_BUDGET_USD (every phase except the build), MAX_BUILD_BUDGET_USD and MAX_TICKET_USD. docs.test.ts line 80 lists both new names.

### Planned tests

- ✓ **budget.test: defaults**: test/core/budget.test.ts
- ✓ **budget.test: MAX_BUILD_BUDGET_USD overrides the build's**: test/core/budget.test.ts
- ✓ **budget.test: a bad value names the setting**: test/core/budget.test.ts
- ✓ **runner: build runs use the build budget, other phases the run budget**: runner.test.ts:202
- ✓ **runner: no cap: the full budget and no cost_cap**: runner.test.ts:213
- ✓ **runner: a run under the cap gets what's left**: runner.test.ts:222
- ✓ **runner: hitting the cut-down budget stops at the cap, not failed**: runner.test.ts:230
- ✓ **runner: the full budget running out still fails**: runner.test.ts:242
- ✓ **runner: a lab-started run over the cap is held**: runner.test.ts:249 (checks the label, $10.20 and $10.00)
- ✓ **runner: continueHeld runs it once with the full budget**: runner.test.ts:262
- ✓ **runner: a reply drops the held run**: runner.test.ts:273
- ✓ **runner: cancel at the cap**: runner.test.ts:284
- ✓ **runner: a ticket at the cap doesn't hold a slot**: runner.test.ts:294
- ✓ **runner: after a byYou run, a lab follow-up is held again**: runner.test.ts:311
- ✓ **runner: checks still run while the review is held**: runner.test.ts:320
- ✓ **runner: view shows capUsd**: No test by that name; its checks (capUsd null without a cap, 10 with one) are in runner.test.ts:219 and :227.
- ✓ **gates: approving over the cap runs the next phase**: gates.test.ts:283
- ✓ **ship: a PR run over the cap is held and doesn't count**: ship.test.ts:430
- ✓ **test/lab.ts: maxBuildBudgetUsd, maxTicketUsd, costUsd options**: test/lab.ts:28-44, 83, 103
- ✓ **docs.test.ts list includes both new settings**: test/docs/docs.test.ts:80

### Suggestions

- **Continue adds a "user" item, which resets the MAX_PR_RUNS count** (`src/core/runner.ts`): `continueHeld` adds `{ kind: "user", text: "Continue: …" }`. In ship.ts, `runsLeft` counts PR runs since the last `user` item. So pressing Continue on a held PR run gives the lab a fresh set of MAX_PR_RUNS, as if you had sent a message. R13 is still met, since the held run itself isn't counted. But the spec ties that limit to "your last message", and Continue isn't a message. Fix: give the Continue note its own kind, or mark it in meta and have `runsLeft` skip it.
- **A held conflict-resolution run leaves the merge in progress** (`src/features/ship/ship.ts`): When merging the base branch conflicts and the cap is reached, `run()` holds the "resolve conflicts" run and leaves the merge half-done in the worktree. The new `!runsLeft` branch in the same function undoes the merge (`abortMerge`) so your next message starts on a clean branch. If you reply instead of pressing Continue, which drops the held run, your follow-up runs on a worktree that is still mid-merge. Consider undoing the merge when the cap holds the conflict run, the same way the `!runsLeft` branch does.
- **The diff includes a lot of work the plan doesn't mention**: Besides the budget and cap work, the diff contains a drawer redesign (Now/History tabs, `registerNow`, a diff dialog, PR rows), `npm run link` with token reloading, branch-limited `gh run list/view` with a GitHub lookup, `sendError`/`errorBody`, `markInterrupted` returning ids plus a `restarted` hook, a checks retry route, PR hold/release, a racily-clean index fix, and doc edits. These may come from earlier work on the branch, but they make this change much harder to review against its plan. Step 9's use of `costSpan` in drawer.js line 70 also no longer applies: the drawer header doesn't show the cost any more. That's fine, since the spec's non-goals keep the cap on the card only.
- **No separate "view shows capUsd" test** (`test/core/runner.test.ts`): The plan named a test "view shows capUsd". Its checks are there, just folded into two other tests: "no cap: the full budget and no cost_cap" checks that capUsd is null, and "a run under the cap gets what's left" checks that it is 10. Nothing is lost; it only isn't its own test.
