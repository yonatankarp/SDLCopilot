# Plan: Escalate a stuck review fix to the strong tier before stopping

| | |
|---|---|
| Ticket | `t-my1fj6pj-dccf` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
When a review is stuck (the last fix fixed none of the blocking findings) and that fix did not run on `strong`, the lab sends the same findings to one more fix run on `strong` before it stops for you. The run stays inside the round limit and the ticket's budget. Only that one round is escalated.

## Changes

### 1. `src/core/feature.ts`
- Change the import on line 3 to `import type { ModelChoice, ModelSettings } from "./models.ts";`.
- `JobOptions`: add `model?: ModelChoice;` with the doc comment `/** Run on this model instead of the phase's (a review fix escalated to the strong tier). Wins over modelOf. */`.
- `Core`: add two members after `capReached`:
  - `modelOf: (ticket: Ticket, phase: string) => ModelChoice;`, doc `/** The ticket's choice for a phase; a ticket from before the phase existed gets today's default. */`
  - `buildRunFits: (ticketId: string) => boolean;`, doc `/** What is left under the ticket's cost cap (MAX_TICKET_USD) covers one full run in the build's session (MAX_BUILD_BUDGET_USD); true with no cap. */`

### 2. `src/core/runner.ts`
- In the `core` object (around line 209), add:
  - `modelOf: (t, p) => modelOf(t, p),`. The existing `function modelOf` is hoisted.
  - `buildRunFits: (id) => deps.maxTicketUsd == null || deps.maxTicketUsd - store.getTicket(id)!.costUsd >= (deps.maxBuildBudgetUsd ?? deps.maxBudgetUsd),`. This reads `deps` on every call, so the live settings apply.
- Line 315: change it to `const model = job.model ?? ((job.modelOf && ticket.models[job.modelOf]) || modelOf(ticket, phase.name));`. Nothing else changes. `ran` and the result items' meta then carry the escalated tier, effort and model.

### 3. `src/core/review-step.ts`
- Change `type Round = { round: number };` to `type Round = { round: number; escalated?: boolean };`. `escalated` is true only on the counters of an escalated fix run, and on the review queued after it.
- `queue()`: change it to `counters: core.withCounters(job, { ...core.counters<Round>(job), round: r })`, so the review after an escalated fix still sees `escalated`.
- `reviewed()`: keep the order: no blocking → continue; `r >= step.maxRounds()` → fail, as today (R7). Replace the `if (v.stuck)` block with:
  ```ts
  if (v.stuck) {
    const build = core.modelOf(store.getTicket(ticket.id)!, "build");
    const onStrong = !!core.counters<Round>(job).escalated || build.tier === "strong";
    if (!onStrong && core.buildRunFits(ticket.id)) {
      const model = { tier: "strong" as const, effort: build.effort, model: core.models.tiers.strong };
      const label = `fix after ${step.label} ${r + 1}, escalated to strong`;
      addItem(ticket.id, { kind: "setup", text: `The last fix fixed none of the blocking findings, so the lab is trying one round on the strong tier (${model.model}, ${model.effort} effort) before it stops for you: ${label}.`, meta: { escalated: true, from: build.tier, ...model, label } });
      return void enqueue(ticket.id, step.fixPrompt(v.blocking), { resume: true, fix: true, label, model, counters: core.withCounters(job, { round: r + 1, escalated: true }) });
    }
    const why = onStrong ? "" : " The lab didn't try the strong tier first: what is left of the ticket's cost cap wouldn't cover another full run.";
    addItem(ticket.id, { kind: "error", text: v.stuck + why, meta: {} });
    return void setStatus(ticket.id, step.failed);
  }
  ```
  The normal fix enqueue below stays as it is (`{ round: r + 1 }`, no `model`). So the next round after an escalated one goes back to the build tier (R4), and that round can escalate again. The ticket's `models` never change.
- Update the header comment of `ReviewStep` / `reviewStep`: a stuck verdict first gets one fix run on the strong tier, unless the fix just ran on strong, the round limit is reached, or the budget left is under one build run.

### 4. `test/lab.ts`
- In `setup(...)`, add the option `models = MODELS as PhaseModels`. Import `type PhaseModels` from `../src/core/models.ts`, next to the existing `ticketModels` import. Pass it as `createTicket(store, { phase, worktree, checkCommand, costUsd, autoApprove, plannerAsks, models })`.

### 5. `test/core/runner.test.ts`
- Add the test `"a job's own model wins over the phase's: it runs on it and its result says so"`. Call `setup` with a script that yields `result(0.01)`, then `runner.enqueue("t-1", "p", { model: { tier: "strong", effort: "low", model: "opus-x" } })` and wait for `done`. Assert `calls[0].model === "opus-x"` and `calls[0].effort === "low"`. Assert that the `result` item's meta has `tier: "strong"` and `model: "opus-x"`.

### 6. `test/features/review/review.test.ts`
All of these tests reuse `setup`, `msg`, `result`, `isReview`, `BLOCKING` and `MODELS` from `../../lab.ts`; import `MODELS` too. The stuck output is the existing `same`: `{ summary: "s", findings: [{ ...BLOCKING, id: "F1" }], followUps: [{ id: "F1", status: "still open", severity: "blocking", reason: "" }] }`. Hoist it to a module-level `const STUCK`, plus a helper `const reviewMsg = (out: unknown) => msg({ type: "result", subtype: "success", result: "", total_cost_usd: 0.03, num_turns: 3, session_id: "s-r", structured_output: out })`.
- Replace the test at line 80 ("a fix that changes none of the blocking findings stops for you…") with `"a stuck review after a balanced fix tries one fix on the strong tier with the same findings; stuck again, it stops for you (ticket 1a22)"`. Loop over `autoApprove` in `[false, true]`, with `maxRounds: 5`, where every review returns `STUCK`. Assert:
  - `calls.length === 6`: build, review, fix, review, strong fix, review;
  - `calls[2].model === "sonnet"`;
  - `calls[4].model === "opus"` and `calls[4].effort === MODELS.build.effort`;
  - `calls[4].resume === "s-1"`;
  - `prompts[4] === prompts[2]`, the same findings (with autoApprove, both carry the same AUTO_FIX_NOTE);
  - one `setup` item has `meta.escalated === true`, with text matching `/trying one round on the strong tier \(opus/` and `meta.label === "fix after review 2, escalated to strong"`;
  - the last `error` item matches `/same blocking problems as the last one[\s\S]*Negatives not handled/` and does not match `/didn't try the strong tier/`;
  - the status is `review_failed`;
  - the `result` items include one with `meta.tier === "strong"` and `meta.model === "opus"`;
  - `store.getTicket("t-1")!.models.build` deep-equals `MODELS.build`.
- Add `"a stuck review after a fix on a strong build stops for you, as today: no strong round"`, with `models: { ...MODELS, build: { tier: "strong", effort: "medium", model: "opus" } }`, `maxRounds: 5` and `STUCK`. Assert `calls.length === 4`, status `review_failed`, no `setup` item with `meta.escalated`, and that the error has the stuck text without `/didn't try the strong tier/`.
- Add `"a stuck review with less budget left than one build run stops for you and says it didn't try strong"`, with `maxTicketUsd: 1`, `maxBuildBudgetUsd: 0.95` and `maxRounds: 5`. After four runs the ticket has spent 0.07, which leaves 0.93 < 0.95. Assert `calls.length === 4`, status `review_failed`, no escalated `setup` item, and that the last error matches `/same blocking problems[\s\S]*didn't try the strong tier first: what is left of the ticket's cost cap wouldn't cover another full run/`.
- Add `"a stuck review at the round limit fails as today: no strong round"`, with `maxRounds: 1` and `STUCK`. Assert `calls.length === 4`, status `review_failed`, and no escalated `setup` item.
- Add `"after a strong round that made progress, the next fix runs on the build tier again"`, with `maxRounds: 3`. Count the reviews: reviews 1 and 2 return `STUCK`. Reviews 3 and 4 return `{ summary: "s", findings: [{ ...BLOCKING, title: "Zero not handled" }], followUps: [{ id: "F1", status: "fixed", severity: "blocking", reason: "" }] }`. Assert:
  - `calls.length === 8`, with review 4 at the round limit;
  - `calls[4].model === "opus"`;
  - `calls[6].model === "sonnet"`, `calls[6].effort === MODELS.build.effort` and `calls[6].resume === "s-1"`;
  - exactly one escalated `setup` item;
  - `models.build` deep-equals `MODELS.build`.

### 7. `docs/guide/review.md`
Replace the bullet at line 38 with:

> If a fix changes none of the blocking findings (each one still open, none fixed), the lab first sends the same list to one more fix on the `strong` tier, with the build's effort. The timeline notes it, and the run is labelled "escalated to strong". It does not do this when that fix already ran on `strong` (an escalated round, or a ticket whose build is on `strong`), when `MAX_REVIEW_ROUNDS` is used up, or when what is left of `MAX_TICKET_USD` is less than one `MAX_BUILD_BUDGET_USD` run (the stop message then says so). Only that one round runs on `strong`: later fixes use the build's tier again. When it still makes no progress, the lab stops at "Review failed" instead of sending the same list back again. Reply with a fix, or say why a finding doesn't apply.

## Verification
- AC1: the rewritten 1a22 test (6 calls; call 4 on opus with the build's effort and `resume`; same prompt; escalation note and label).
- AC2: the same test (the review after the strong fix stops with the stuck message; there is no 7th call).
- AC3: "…on a strong build stops for you, as today".
- AC4: "…less budget left than one build run…".
- AC5: "…at the round limit fails as today".
- AC6: "after a strong round that made progress…" (call 6 on sonnet; `models.build` unchanged).
- AC7: the result item with `tier: "strong"` and `model: "opus"` in the 1a22 test, plus the runner test "a job's own model wins…".
- AC8: the tests above. Each no-escalation test asserts both `calls.length === 4` (no fix run queued) and status `review_failed`.
- AC9: `docs/guide/review.md`, item 7.
- Run `npx tsc && npm test`. The e2e fake model needs no change: no new phase or output schema.

CI: `test.yml / test` runs `npx tsc` and `npm test`. Both run here (macOS, once). The ubuntu-24.04 and windows-latest matrix entries are CI only. `npm run e2e` needs a Playwright Chromium that the check sandbox's empty HOME doesn't have. The audit fetches the base lockfile from github.com. The evals reminder, dependabot and the nightly report use tokens.

## Risks and open questions
- "The fix just ran on strong" comes from a review counter set only on escalated fix runs, plus the ticket's build tier. A check-fix run between an escalated fix and the next review keeps that flag, so that review counts as already escalated and stops. This is acceptable: one strong round was tried.
- The escalated run uses `core.models.tiers.strong` as it is now (live `MODEL_STRONG`), not a model frozen on the ticket. This follows the spec ("the model `strong` maps to").
- The escalation note uses the existing neutral `setup` item kind, so the timeline shows it without UI changes.

## Decided without you
- The escalation lives in the shared `reviewStep` (`src/core/review-step.ts`), so any review-like step that reports "stuck" gets it. Today that is only the general review.
- I added `JobOptions.model` (an explicit model choice for one run) rather than a fake phase entry in `ticket.models`.
- I added `Core.modelOf` and `Core.buildRunFits`, so features don't read budgets or the runner's defaults directly.
- The budget rule uses `MAX_BUILD_BUDGET_USD`, falling back to `MAX_BUDGET_USD`, the same budget the runner gives a build-session run.
- I rewrote the existing 1a22 stuck test, because the spec changes that behaviour (it now escalates first). The old "stops right away" case is now covered by the strong-build test.
- The escalation is tested for auto-approve too (R9), inside the 1a22 test's loop.
- There is no visual check: no UI file changes.

### CI only

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap sandbox; here checks run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the Windows sandbox install
- `node ci/audit.ts --base-lock …` (test.yml / audit; pull request, push, nightly, manual): network, Fetches the base branch lockfile from github.com (git fetch origin) and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): other, Needs the Playwright Chromium download (npx playwright install --with-deps), which the empty sandbox HOME doesn't have
- `gh issue list/create/comment/close (nightly report)` (test.yml / nightly-report; nightly): needs secrets, Uses GH_TOKEN (github.token)
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, Sets a commit status with GH_TOKEN
- `dependabot-auto-merge reusable workflow` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT; Dependabot PRs only

## Visual check

Skipped: The ticket changes no UI files: the escalation note uses the existing timeline item kind, and only server code, tests and docs change.

## Task list

1. **Core: a job's own model, modelOf and buildRunFits**: Changes 1, 2 and 5: JobOptions.model, plus Core.modelOf and Core.buildRunFits in feature.ts and runner.ts. The runner uses job.model when it is set. Adds the runner test "a job's own model wins over the phase's". (AC7) Check: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts`
2. **Escalate a stuck review fix to strong in reviewStep, with tests**: Changes 3, 4 and 6: the escalation in reviewStep.reviewed, the escalated counter carried through queue(), the budget message, the models option on setup in test/lab.ts, and the review tests (the rewritten 1a22 test plus the strong-build, budget, round-limit and back-to-build-tier tests). (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8) Check: `npx tsc && node --import ./test/tmp.ts --test test/features/review/review.test.ts`
3. **Describe the escalation in the review guide**: Change 7: rewrites the stuck bullet in docs/guide/review.md to cover the strong round and the three cases where it doesn't escalate. (AC9) Check: `node --import ./test/tmp.ts --test test/docs/docs.test.ts`

## Plan check: handed to you

The plan can be built as is. Every criterion is listed by a task and has a test or check that would fail without the change. The code it relies on (review-step.ts, the runner's modelOf/ran/budget logic, test/lab.ts setup, the stuck rule) works the way the plan assumes. The only gap is that the AC1 label check looks at the escalation note's meta, not the fix run's own label.

- ✓ **AC1**: Task 2 (change 3: escalation in reviewStep.reviewed with JobOptions.model on strong, build effort, same fixPrompt, setup note). The rewritten 1a22 test checks: 6 calls, calls[4] on opus with the build's effort and resume s-1, prompts[4] === prompts[2], and the escalation note's text and meta.label. The run's own label is only checked indirectly (see problems).
- ✓ **AC2**: Task 2, the same 1a22 test: after the strong fix the next stuck review ends in review_failed with today's stuck message (and no 'didn't try strong' text), and calls.length stays 6, so no 7th run.
- ✓ **AC3**: Task 2: the test 'a stuck review after a fix on a strong build stops for you, as today' uses models.build on strong and asserts 4 calls, review_failed, no escalated setup item, and the plain stuck message.
- ✓ **AC4**: Task 2: Core.buildRunFits (MAX_TICKET_USD minus spent vs MAX_BUILD_BUDGET_USD) plus the budget test (maxTicketUsd 1, maxBuildBudgetUsd 0.95, spent 0.07). It asserts 4 calls, review_failed, no escalated item, and the 'didn't try the strong tier first' text.
- ✓ **AC5**: Task 2: the r >= maxRounds check stays ahead of the stuck branch. The round-limit test (maxRounds 1) asserts 4 calls, review_failed, and no escalated setup item.
- ✓ **AC6**: Task 2: the normal fix enqueue has no model, so it falls back to the ticket's build choice. The test 'after a strong round that made progress…' asserts calls[4] on opus, calls[6] on sonnet with the build's effort, and models.build deep-equals MODELS.build.
- ✓ **AC7**: Task 1: the runner uses job.model and ran carries it into result meta; the runner test 'a job's own model wins…' checks this. Task 2's 1a22 test asserts a result item with tier strong and model opus.
- ✓ **AC8**: The tests in tasks 1 and 2 cover AC1–AC7. Each no-escalation case (strong build, budget, round limit) has its own test asserting both calls.length === 4 (no fix run queued) and status review_failed. auto-approve is covered in the 1a22 loop.
- ✓ **AC9**: Task 3 rewrites the stuck bullet in docs/guide/review.md: the strong round, the three cases where it doesn't escalate (already strong, MAX_REVIEW_ROUNDS used up, budget), and that only one round is escalated. Checked by test/docs/docs.test.ts.

### Problems

- Task 2 / AC1: the spec says 'the run's label says it was escalated to strong', but the 1a22 test only checks meta.label on the escalation note. It never checks the label of the queued fix run (job.label, which the debug recorder's `run` meta and cap card show). The note and the run only share it because both use the same `label` variable. Per CLAUDE.md ('the test must check every part'), the test should also assert the escalated run's own label, for example the debug recording's meta.run for call 4.
