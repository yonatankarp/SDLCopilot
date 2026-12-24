# Review: Escalate a stuck review fix to the strong tier before stopping

| | |
|---|---|
| Ticket | `t-my1fj6pj-dccf` |
| Rounds | 2 |

## Round 1: passed

2026-12-24 11:09:29 UTC · strong (high), opus

The change does what the spec and plan ask. When a review is stuck after a fix that didn't run on strong, `reviewStep` sends one fix run on `strong` with the build's effort and the same findings, as long as the round limit and the ticket's budget allow it. It adds the escalation note and the "escalated to strong" label. The next fix goes back to the build tier, and the ticket's saved models never change. Every test the plan names is in the diff and checks what the plan says. The only departure is that `escalated` is stored as the number `1` rather than `true`. Per-feature counters seem to hold numbers only, behaviour is the same, and nothing breaks.

### Acceptance criteria

- ✓ **AC1**: src/core/review-step.ts reviewed(): when stuck, not on strong and buildRunFits is true, it adds a setup item (meta.escalated, label) and queues a fix with resume, fix, model {strong, build.effort, tiers.strong}. Tested in review.test.ts 'a stuck review after a balanced fix tries one fix on the strong tier…' (6 calls, calls[4] on opus with the build's effort and resume s-1, same prompt, note text and label).
- ✓ **AC2**: The escalated fix's counters carry escalated:1, and queue() now spreads the counters so the next review sees it. onStrong is then true, so the ticket stops with the plain stuck message. The 1a22 test checks there is no 7th call, the error text without the budget clause, and review_failed.
- ✓ **AC3**: onStrong is true when build.tier === 'strong'. Test 'a stuck review after a fix on a strong build stops for you, as today: no strong round' checks 4 calls, review_failed, no escalation item, and the plain stuck error.
- ✓ **AC4**: runner.ts buildRunFits checks maxTicketUsd - costUsd >= maxBuildBudgetUsd ?? maxBudgetUsd, and the `why` text is added to the error. Test '…less budget left than one build run…' checks 4 calls, review_failed, no escalation, and the budget message.
- ✓ **AC5**: The `r >= step.maxRounds()` check still comes before the stuck branch. Test '…at the round limit fails as today' (maxRounds 1) checks 4 calls, review_failed, and no escalation.
- ✓ **AC6**: The normal fix enqueue uses {round: r+1} with no model or escalated flag, so the next round is on the build tier. Test 'after a strong round that made progress…' checks calls[6] is sonnet with the build's effort and resume, exactly one escalation, and models.build unchanged.
- ✓ **AC7**: runner.ts: job.model wins, so `ran` and the result meta carry the strong tier, effort and model. Checked in the 1a22 test (a result item with tier strong and model opus) and in the runner test 'a job's own model wins over the phase's…'.
- ✓ **AC8**: review.test.ts covers AC1–AC6, with separate tests for already strong, budget and round limit. Each of those checks calls.length === 4 (no fix run queued) and status review_failed. The runner test covers AC7. Auto-approve (R9) is covered by the 1a22 loop.
- ✓ **AC9**: docs/guide/review.md: the stuck bullet now describes the escalation, the three cases where it doesn't escalate (already strong, MAX_REVIEW_ROUNDS used up, budget left under one MAX_BUILD_BUDGET_USD run), that only one round is escalated, and the stop.

### Planned tests

- ✓ **runner.test.ts: a job's own model wins over the phase's: it runs on it and its result says so**: test/core/runner.test.ts: checks calls[0] model opus-x and effort low, and result meta tier strong and model opus-x.
- ✓ **review.test.ts: a stuck review after a balanced fix tries one fix on the strong tier…; stuck again, it stops for you (ticket 1a22)**: Replaces the old 1a22 test. Loops over autoApprove [false, true] and makes every assertion the plan lists.
- ✓ **review.test.ts: a stuck review after a fix on a strong build stops for you, as today: no strong round**: Uses the strong-build models option. Checks 4 calls, review_failed, no escalation item, and the error text without 'didn't try the strong tier'.
- ✓ **review.test.ts: a stuck review with less budget left than one build run stops for you and says it didn't try strong**: maxTicketUsd 1 and maxBuildBudgetUsd 0.95. Checks 4 calls, review_failed, no escalation, and the budget message regex.
- ✓ **review.test.ts: a stuck review at the round limit fails as today: no strong round**: maxRounds 1. Checks 4 calls, review_failed, and no escalation.
- ✓ **review.test.ts: after a strong round that made progress, the next fix runs on the build tier again**: maxRounds 3. Checks 8 calls, calls[4] on opus, calls[6] on sonnet with the build's effort and resume s-1, one escalation, and models.build unchanged.
- ✓ **test/lab.ts: setup models option**: Adds models = MODELS as PhaseModels and passes it to createTicket. PhaseModels is imported next to ticketModels.

No findings.

## Round 1: passed

2026-12-24 15:50:34 UTC · strong (high), opus

The change does what the spec and plan ask. A stuck review escalates one fix run to `strong`, using the build's effort and the same findings. It does not escalate when the fix already ran on strong, when the round limit is reached, or when the budget left is short. All the planned tests and the guide text are there. The part that changed since the last review is a merge from main (repo memory, waiting only for required checks, docs and tests). It doesn't touch the escalation logic, and I found nothing in it that blocks.

### Acceptance criteria

- ✓ **AC1**: src/core/review-step.ts reviewed(): when the review is stuck and the fix was not on strong, and buildRunFits is true, it adds a setup note (escalated) and queues a fix with resume and fix set, model {tier: strong, effort: build.effort}, and the label 'fix after review N, escalated to strong'. The rewritten 1a22 test in review.test.ts checks this.
- ✓ **AC2**: counters.escalated is carried by queue() into the next review, so onStrong is true and the ticket stops. The 1a22 test checks 6 calls, review_failed and the stuck message.
- ✓ **AC3**: When build.tier === 'strong', onStrong is true and the ticket stops. Test 'a stuck review after a fix on a strong build stops for you, as today: no strong round' checks 4 calls and review_failed.
- ✓ **AC4**: runner.ts buildRunFits compares what is left under maxTicketUsd with the build budget. The stop message gets the 'didn't try the strong tier first' sentence. The budget test checks 4 calls, review_failed and the message.
- ✓ **AC5**: In reviewed(), the check r >= maxRounds still runs before the stuck block. The round-limit test checks 4 calls, review_failed and no escalation.
- ✓ **AC6**: The normal fix enqueue does not pass a model or the escalated flag. The 'after a strong round that made progress' test checks calls[6] on sonnet and that models.build is unchanged.
- ✓ **AC7**: runner.ts: job.model wins, and `ran` is set from it. The 1a22 test checks a result with tier strong and model opus. The runner test checks the meta tier and model.
- ✓ **AC8**: review.test.ts has a separate test for each no-escalation case, and each one asserts both that calls.length is 4 and that the status is review_failed.
- ✓ **AC9**: docs/guide/review.md: the stuck bullet now describes the escalation rule, the three cases where it doesn't escalate, and that only one round is escalated.

### Planned tests

- ✓ **runner.test.ts: a job's own model wins over the phase's: it runs on it and its result says so**: test/core/runner.test.ts: checks calls[0] model opus-x and effort low, and result meta tier strong and model opus-x.
- ✓ **review.test.ts: a stuck review after a balanced fix tries one fix on the strong tier…; stuck again, it stops for you (ticket 1a22)**: Replaces the old 1a22 test. Loops over autoApprove [false, true] and makes every assertion the plan lists.
- ✓ **review.test.ts: a stuck review after a fix on a strong build stops for you, as today: no strong round**: Uses the strong-build models option. Checks 4 calls, review_failed, no escalation item, and the error text without 'didn't try the strong tier'.
- ✓ **review.test.ts: a stuck review with less budget left than one build run stops for you and says it didn't try strong**: maxTicketUsd 1 and maxBuildBudgetUsd 0.95. Checks 4 calls, review_failed, no escalation, and the budget message regex.
- ✓ **review.test.ts: a stuck review at the round limit fails as today: no strong round**: maxRounds 1. Checks 4 calls, review_failed, and no escalation.
- ✓ **review.test.ts: after a strong round that made progress, the next fix runs on the build tier again**: maxRounds 3. Checks 8 calls, calls[4] on opus, calls[6] on sonnet with the build's effort and resume s-1, one escalation, and models.build unchanged.
- ✓ **test/lab.ts: setup models option**: Adds models = MODELS as PhaseModels and passes it to createTicket. PhaseModels is imported next to ticketModels.

No findings.
