# Plan: Budgets: a separate build budget and a per-ticket cost cap

| | |
|---|---|
| Ticket | `t-mxlx6wyg-7bef` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Give build runs their own budget (`MAX_BUILD_BUDGET_USD`). Add an optional cap on each ticket's total cost (`MAX_TICKET_USD`). The lab holds back runs it would start on its own once a ticket reaches the cap, cuts the last run's budget down to what's left, and stops in a new "Needs you" status, `cost_cap`. The card and drawer show cost against the cap, with a Continue button.

## Changes

1. **`src/core/budget.ts` (new)**
   - `export interface Budgets { maxBudgetUsd: number; maxBuildBudgetUsd: number; maxTicketUsd?: number }`.
   - `export function budgetSettings(env: Record<string, string | undefined>): Budgets`:
     - `maxBudgetUsd = Number(env.MAX_BUDGET_USD ?? 1)`. Not validated, as today.
     - `maxBuildBudgetUsd = positive("MAX_BUILD_BUDGET_USD") ?? maxBudgetUsd`.
     - `maxTicketUsd = positive("MAX_TICKET_USD")`, where `undefined` means no cap.
     - Local `positive(name)`: if the value is unset or `""`, return undefined. Otherwise `n = Number(raw)`. If `!Number.isFinite(n) || n <= 0`, throw `new Error(\`${name} must be a positive number of dollars, not "${raw}"\`)`.

2. **`src/core/statuses.ts`**
   - Add `cost_cap: status("Needs you", "Cost cap reached", "attention", { followUp: true, resting: true, cancellable: true, recorded: true })` to `CORE_STATUSES`. It has no `afterRestart`, so it survives a restart (R12).
   - In `coreSummary`, add: `cost_cap` → `{ line: "it reached its cost cap", action: "Decide" }`.

3. **`src/core/feature.ts`**
   - `JobOptions`: add `byYou?: boolean` with the doc comment "You started it (a reply, an approval, Continue): it runs over the cost cap, with the phase's full budget."
   - `Core`: add `capReached: (ticketId: string) => boolean`.

4. **`src/core/runner.ts`**
   - `LabDeps`: add `maxBuildBudgetUsd?: number` (default `maxBudgetUsd`) and `maxTicketUsd?: number` (undefined means no cap). Destructure both in `createLab`.
   - New state: `const held = new Map<string, Job>()`.
   - New `capReached(id)`: `maxTicketUsd != null && store.getTicket(id)!.costUsd >= maxTicketUsd`. Expose it on `core`.
   - `view`: also merge `{ capUsd: maxTicketUsd ?? null, held: held.has(t.id) ? labelOf(held.get(t.id)!, t) : null }`.
   - `labelOf(job, ticket)`: returns `job.label ?? job.phase ?? ticket.phase`.
   - New `hold(job)`:
     - `held.set(job.ticketId, job)`.
     - Add an item with kind `"cap"`, `meta: { costUsd, capUsd, held: label }`, and the text: `The ticket has spent ${$(cost)} of its ${$(cap)} cost cap, so the lab didn't start the ${label} run. Continue to run it once anyway, reply with what to do instead, or cancel.` Format money with `toFixed(2)`.
     - `setStatus(id, "cost_cap")`.
     - If `!active.has(id)`, the run's `finally` won't record it, so call `milestone(id, "cost cap")` and `hook("settled", id, "cost_cap")`.
   - `enqueue(ticketId, prompt, opts)`:
     - First `held.delete(ticketId)`, so any new run drops a held one.
     - Build the job. If `!opts.byYou && capReached(ticketId)`, call `hold(job)` and return.
     - Otherwise do what it does today.
   - New `continueHeld(id): boolean`:
     - If the ticket isn't in `cost_cap` or nothing is held, return false.
     - Otherwise `const j = held.get(id)!`, add item `{ kind: "user", text: \`Continue: ${label}\` }`, then `enqueue(id, j.prompt, { ...j, byYou: true })` and return true.
     - Return it from `createLab`.
   - `cancel`: in the resting branch, also `held.delete(ticketId)`.
   - `run()`, before `query`:
     - `const phaseBudget = phase.name === "build" ? maxBuildBudgetUsd : maxBudgetUsd`.
     - `const left = maxTicketUsd == null ? Infinity : maxTicketUsd - store.getTicket(ticket.id)!.costUsd`.
     - `const capped = !job.byYou && left < phaseBudget`.
     - Pass `maxBudgetUsd: capped ? Math.max(left, 0.01) : phaseBudget` instead of `maxBudgetUsd`.
   - `run()`, in the result branch: if `msg.subtype === "error_max_budget_usd" && capped`:
     - Add a `"cap"` item: `The run used what was left of the ticket's ${cap} cost cap; it has spent ${cost} so far. Reply to send it back to work, or cancel.`, with meta `{ costUsd, capUsd }`. Use the cost after the `updateTicket` above.
     - `setStatus(ticket.id, "cost_cap")`. Do not set `phase.failed`.
     - Hold no job (R8).
     - Do this inside the result branch, because the SDK throws afterwards.
     - Every other subtype works as today.

5. **`src/app.ts`**: `const budgets = budgetSettings(env)` (this throws on bad values before the server starts). Pass `maxBudgetUsd`, `maxBuildBudgetUsd` and `maxTicketUsd` from it to `createLab`.

6. **`src/features/tickets/index.ts`**
   - The messages route: `lab.enqueue(ticket.id, prompt, { resume: true, byYou: true })`.
   - New route `POST /api/tickets/:id/continue`: call `ticketOf(id)`, then reply 202 `{ ok: true }` if `lab.continueHeld(id)`, else throw `HttpError(409, "Nothing is held for this ticket")`.

7. **`src/features/gates/index.ts`**, in `decide`:
   - Revise: `enqueue(..., { resume: true, byYou: true })`.
   - Spec approval: `{ resume: true, byYou: !by }`.
   - Plan approval: `enqueue(ticketId, buildPrompt(...), { byYou: !by })`. The plan check's automatic approval is the lab's, so the cap applies to it.

8. **`src/features/ship/ship.ts`**: in `run(t, ...)`, first check `if (core.capReached(t.id)) { note(t, text, watch); return void core.enqueue(t.id, prompt, { resume: true, label }); }`. The note has no `run: true`, so the held run doesn't count toward `MAX_PR_RUNS` (R13), and the enqueue holds it. `runsLeft` and the rest don't change.

9. **`public/js/core/board.js`** (line 95): replace the cost span with `costSpan(t)`, exported from `dom.js` so the drawer can use it too:
   - `el("span", { className: t.capUsd != null && t.costUsd >= t.capUsd ? "cost over" : "cost" }, t.capUsd != null ? \`${money(t.costUsd)} / ${money(t.capUsd)}\` : money(t.costUsd))`.
   - Use it in `drawer.js` line 70 as well.

10. **`public/js/core/drawer.js`**: add `registerHead((t) => t.status === "cost_cap" && t.held ? [button "Continue: " + t.held → api("POST", \`/api/tickets/${t.id}/continue\`).catch(report)] : [])`. The existing "Needs you" hint already says "Cost cap reached · reply below…". Make sure `money` handles a missing value as it does today.

11. **`public/css/core/board.css`, `drawer.css`**: add `.cost.over { color: var(--tone-attention); }`. The board rule needs `.chip .cost.over` to win specificity.

12. **`docs/guide/configuration.md`**:
    - Change the `MAX_BUDGET_USD` row to "Per run of every phase except the build (spec, plan, plan check, review)".
    - Add `MAX_BUILD_BUDGET_USD`: default "`MAX_BUDGET_USD`'s value". It covers each run in the build's session: the build, fixes after checks or review, PR runs and your follow-ups.
    - Add `MAX_TICKET_USD`: default "(none: no cap)". It counts the ticket's total cost across all runs. When a ticket reaches it, the lab starts no run on its own, cuts the last run's budget to what's left, and the ticket waits in "Needs you" (Cost cap reached). Continue runs the held run once, a reply sends your message instead, and Cancel ends it. Runs you start always run. The card shows cost / cap.
    - Note that both new settings must be positive numbers, or the server doesn't start.
    - Also add both names to the list in `test/docs/docs.test.ts`, line 80.

13. **`test/lab.ts`**:
    - `TestLab`: add `maxBuildBudgetUsd?` and `maxTicketUsd?`, passed through by `makeLab`.
    - `setup` options: add `maxBuildBudgetUsd` and `maxTicketUsd`, passed to `makeLab`.
    - Allow `setup` to take a starting `costUsd`, via a new option `costUsd = 0` used in the ticket literal.

14. **Tests**
    - **`test/core/budget.test.ts` (new)**:
      - "defaults: $1 per run, build follows MAX_BUDGET_USD, no cap": `{}`, then `{MAX_BUDGET_USD:"2"}` gives build 2.
      - "MAX_BUILD_BUDGET_USD overrides the build's".
      - "a bad value names the setting": `MAX_TICKET_USD` `abc` and `0`, and `MAX_BUILD_BUDGET_USD=-1`, each throws a message that includes the name and the value.
    - **`test/core/runner.test.ts`**:
      - "build runs use the build budget, other phases the run budget": `maxBuildBudgetUsd` 3, `maxBudgetUsd` 0.1. A build `calls[0].maxBudgetUsd === 3`. A spec-phase ticket gets 0.1.
      - "no cap: the full budget and no cost_cap" (with `costUsd` 50).
      - "a run under the cap gets what's left": cap 10, cost 8.5, build budget 3, so the budget is 1.5.
      - "hitting the cut-down budget stops at the cap, not failed": an `error_max_budget_usd` result and then a throw. Status `cost_cap`, a `"cap"` item, and no `failed`.
      - "the full budget running out still fails": no cap, same script, so `failed` as today.
      - "a lab-started run over the cap is held": cost 10.2, cap 10. `enqueue` with `{ label: "review, round 1" }` starts no query. Status `cost_cap`, `view().held === "review, round 1"`, and the cap item text includes "review, round 1", "$10.20" and "$10.00".
      - "continueHeld runs it once with the full budget": after holding, `continueHeld` makes `calls.length === 1` with the full budget.
      - "a reply drops the held run": `enqueue(..., { byYou: true })` gives the full build budget, then `view().held === null`.
      - "cancel at the cap": status cancelled and nothing held.
      - "a ticket at the cap doesn't hold a slot": `maxParallel` 1, A held, B runs.
      - "after a byYou run, a lab follow-up is held again": checks fail, the fix run is held (`setup` with a FAIL check).
      - "checks still run while the review is held": with review, a byYou build over the cap means `checkCalls.length === 1`, no review query, and status `cost_cap`.
      - "view shows capUsd": `capUsd` is 10 with a cap and null without.
    - **`test/features/gates/gates.test.ts`**: "approving over the cap runs the next phase": a ticket at `spec_review` with cost over the cap, `reviewSpec` approve, and the plan query runs.
    - **`test/features/ship/ship.test.ts`**: "a PR run over the cap is held and doesn't count": use the file's existing PR-poll setup with failing CI and a ticket over `maxTicketUsd`. Status `cost_cap`, no query, and the ship note has no `meta.run`.

## Verification
Run `npm run check && npm test`.
- AC1: the runner test "no cap…" and the budget test "defaults".
- AC2: "build runs use the build budget…". Fix, PR and follow-up runs resolve to the build phase, so they get the same budget.
- AC3: budget test `{MAX_BUDGET_USD:"2"}`.
- AC4: budget test "a bad value names the setting". `app.ts` calls it before it listens.
- AC5: "a run under the cap gets what's left".
- AC6: "hitting the cut-down budget stops at the cap".
- AC7: "checks still run while the review is held" and "a lab-started run over the cap is held".
- AC8: "continueHeld runs it once…" and "after a byYou run, a lab follow-up is held again".
- AC9: "a reply drops the held run".
- AC10: the ship test.
- AC11: the gates test.
- AC12: "a ticket at the cap doesn't hold a slot".
- AC13: `cost_cap` has no `afterRestart` and is resting/followUp. Covered by the statuses diff and the cancel test.
- AC14: check by hand on the board: `MAX_TICKET_USD=10 npm start` shows "$x / $10.00", with orange styling at or over the cap.
- AC15: the docs test list, plus reading the table.

## Risks and open questions
- If the SDK compares `maxBudgetUsd` against the resumed session's total (`total_cost_usd` includes earlier runs), every resumed run already behaves that way today, and the cut-down budget would stop early. This keeps today's semantics. Watch for it in a live run.
- R8 holds no run, so after a cut-down run stops, the only way on is a reply (or cancel).
- The cap check reads `costUsd` when a run is enqueued or starts. A run already queued before the cap was crossed starts with a cut-down budget of at least $0.01.

## Plan check: handed to you

The plan matches the code and is mostly buildable, but AC13 (restart) and AC14 (card display) have no automated test, and step 9 shows cost / cap in the drawer, which the spec lists as a non-goal. It shouldn't be built as is.

- ✓ **AC1**: Step 1 defaults both budgets to MAX_BUDGET_USD (or $1) and leaves the cap undefined. Runner step 4 adds no cut-down and no hold without a cap. Tests: budget test "defaults" and runner test "no cap: the full budget and no cost_cap". The board shows only the cost when capUsd is null (step 9).
- ✓ **AC2**: Step 4 picks the budget from phase.name === "build". Fix runs after checks or review and PR runs set no job.phase, so they use the ticket's phase, which is build after plan approval; plan check and review have their own phases. Test: "build runs use the build budget, other phases the run budget". It only checks build vs spec, not every run type AC2 lists.
- ✓ **AC3**: Step 1 makes maxBuildBudgetUsd default to maxBudgetUsd. Budget test with {MAX_BUDGET_USD:"2"} expects a build budget of 2.
- ✓ **AC4**: Step 1's positive() throws with the setting's name and value; step 5 calls it in app.ts before the server listens. Test: "a bad value names the setting" with abc, 0 and -1.
- ✓ **AC5**: Step 4 run(): the budget is maxTicketUsd minus the ticket's cost when that is less than the phase budget. Test: "a run under the cap gets what's left" (10 - 8.5 = 1.5).
- ✓ **AC6**: Step 4 result branch: error_max_budget_usd on a cut-down run adds a cap item with the cost and cap and sets cost_cap, not failed. Test: "hitting the cut-down budget stops at the cap, not failed".
- ✓ **AC7**: Step 4: enqueue holds the review job when the run isn't byYou and the ticket is at the cap; the checks still run inside the build's run. Tests: "checks still run while the review is held" and "a lab-started run over the cap is held" (label review, round 1, $10.20, $10.00).
- ✓ **AC8**: continueHeld enqueues the held job with byYou, which gets the full phase budget. The review's fix run isn't byYou, so it is held again. Tests: "continueHeld runs it once with the full budget" and "after a byYou run, a lab follow-up is held again".
- ✓ **AC9**: Step 6: the messages route enqueues with byYou, and enqueue drops any held job. Test: "a reply drops the held run" (full build budget, held === null).
- ✓ **AC10**: Step 8: ship's run() checks capReached first, writes a note without run:true and enqueues so the job is held; runsLeft is unchanged. Ship test: "a PR run over the cap is held and doesn't count".
- ✓ **AC11**: Step 7: approving a spec or plan enqueues with byYou (!by), so it skips the cap. Gates test: "approving over the cap runs the next phase".
- ✓ **AC12**: A held job never enters the queue and cost_cap is a resting status. Test: "a ticket at the cap doesn't hold a slot" (maxParallel 1, A held, B runs).
- ✗ **AC13**: No test simulates a restart. The plan relies on cost_cap having no afterRestart and on the cancel test, but nothing checks that after a restart the ticket stays in Needs you with "Cost cap reached" and that replying and cancelling still work.
- ✗ **AC14**: Steps 9 and 11 change the card, but the only check is by hand (MAX_TICKET_USD=10 npm start). Nothing in npm run check && npm test would fail without the change. The runner test "view shows capUsd" only checks the API field.
- ✓ **AC15**: Step 12 updates docs/guide/configuration.md and adds MAX_BUILD_BUDGET_USD and MAX_TICKET_USD to the settings list in test/docs/docs.test.ts (line 80). The wording of the MAX_BUDGET_USD row isn't tested.

### Problems

- Step 9 uses costSpan in public/js/core/drawer.js line 70, so the drawer shows "$x / $cap" with attention styling. The spec's non-goals rule out showing the cap anywhere but the ticket card (drawer, Debug tab).
- AC13 has no test that fails without the change. Restart survival, the reason, and replying and cancelling after a restart are only argued from the status flags.
- AC14 is only checked by hand. The build is judged by npm run check && npm test, which doesn't test the card's "$3.20 / $10.00" text, the attention styling, or the no-cap "$3.20" text.
