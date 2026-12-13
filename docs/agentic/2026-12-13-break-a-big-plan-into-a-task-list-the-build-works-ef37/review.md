# Review: Break a big plan into a task list the build works through one item at a time

| | |
|---|---|
| Ticket | `t-mxlx6881-ef37` |
| Rounds | 9 |

## Round 1: 15 blocking, sent back to the build

2026-12-13 18:27:51 UTC · strong (high), opus

The code does what the spec and plan ask for, and I found no correctness bugs. That covers: the task list in plan output and plan.md, the plan-check prompt for lists of three or more items, item-by-item runs in fresh sessions with per-item checks and commits, one automatic continuation after a limit, resuming at the failed item, tasks.md, the scoped rows in verification.md, card text, and summed cost. The change still isn't done, because several tests the plan named are missing (gate-flow tests for AC3 and AC4, AC9, AC10, AC14, AC15) and others check less than the plan said (AC2, AC5, AC16).

### Acceptance criteria

- ✓ **AC1**: PLAN_SCHEMA `tasks` and planPrompt in prompts.ts; parseTasks and meta.tasks in gates/index.ts documentReady; renderDoc adds "## Task list"; test "plan output stores the task list and plan.md shows it…"
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS=3 and gates falls back to buildPrompt (gates/index.ts decide); no rows, so checkFor is null and the card shows no item progress
- ✓ **AC3**: planCheckPrompt adds the <tasks> block and the coverage / `covered: false` instruction at 3+ items; planChecked hands the plan to the human (the plan accepts relying on the model)
- ✓ **AC4**: planCheckPrompt tells the checker to report every item with an empty check command, naming it; renderTasks shows "Check: none"
- ✓ **AC5**: tasks afterBuild: commitItem with the message `${PRODUCT_SLUG}: id item N/M: title`, excluding docs/agentic; continueAt("checks") after the last item; the review diff (reviewDiff against the base commit) includes the item commits
- ✓ **AC6**: checks.verify uses checkFor's item command with the existing fix rounds; settled(checks_failed) marks the row failed; fields gives stopped at item 3 of 5
- ✓ **AC7**: on.message sets limitHit on error_max_turns/error_max_budget_usd; settled starts one fresh continuation (continued flag), otherwise marks the item failed
- ✓ **AC8**: on.status running resets the failed row to in_progress; the follow-up resumes the session, then checks and advance carry on from the current item; done rows are skipped
- ✓ **AC9**: After a restart the row stays in_progress and the status is interrupted (in STOPPED); a follow-up runs the current item's check and commit via checkFor and advance. Untested.
- ✓ **AC10**: artifacts `tasks.md` via renderProgress (status, 7-char commit, check, notes); milestone per item done or stopped; the artifacts feature's writesAudit asks for any write under docs/agentic
- ✓ **AC11**: commitItem returns null when nothing is staged; the row is done with commit null; renderProgress shows "no changes"; test "an item with no changes is done with no commit"
- ✓ **AC12**: checks/index.ts meta.scope; renderVerification adds a Check column ("item N" / "full check") next to Round
- ✓ **AC13**: The existing ship.ts decisions() already collects every assistant item's section; test "decisions() collects the lines of several item summaries"
- ✓ **AC14**: tasks fields taskProgress {n,total,title,stopped}; board.js taskText in needsRow, workingRow and chip
- ✓ **AC15**: ship.ts commitWork returns early when nothing is staged; item commits are left untouched
- ✓ **AC16**: The runner sets priorCostUsd = costUsd for fresh sessions and adds total_cost_usd, so fresh item sessions, continuations and resumed fix runs add up

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: gates.test.ts "plan output stores the task list and plan.md shows it; the check prompt lists tasks from three items"
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Same gates test: asserts <tasks>, "no item lists", and no block with 2 items
- ✗ **gates: plan check with an uncovered AC from the list sends the plan to you (AC3)**: No flow test with a checker verdict of AC3 covered:false leading to plan_review
- ✗ **gates: an item with an empty check reported as a problem waits for you (AC4)**: Not present
- ≠ **tasks: two items build in one run as today (AC2)**: Asserts one prompt, the full check and no commits, but not the absence of rows or tasks.md; the taskProgress null check proves nothing at status done (AFTER_WORK)
- ≠ **tasks: four items … review sees all (AC5)**: Asserts fresh sessions, commands, commit messages and scopes; no review is installed and record is faked, so neither the review diff nor the audit-folder exclusion is asserted
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts test of the same name
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts test of the same name
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4 (AC7)**: tasks.test.ts "MAX_TURNS on item 4 … a message resumes at item 4"
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3 (AC8)**: Second half of the MAX_TURNS test: message prompt, item 1 not re-run, log unchanged, check 4 runs
- ✗ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: Not present
- ✗ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: Only unit renderProgress and one recorded milestone; no integration check of tasks.md, the per-item audit commits or the agent asking
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts "an item with no changes is done with no commit; tasks.md says so" plus the "no changes" row in the renderProgress unit test
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Folded into the four-item test: renderVerification matches "| item 2 |" and "| full check |"
- ✗ **tasks: card text item 3 of 7 (AC14)**: No running-state taskProgress test for a 7-item build
- ≠ **tasks: ticket cost sums all runs (AC16)**: Only the four-item test's 0.4 cost assertion; no continuations or fix rounds included
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: ship.test.ts "decisions() collects the lines of several item summaries (items 1 and 3)"
- ✗ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: Not present

### Blocking

- **Two plan-check flow tests are missing (AC3, AC4)** (`test/features/gates/gates.test.ts`): The plan names "plan check with an uncovered AC from the list sends the plan to you" (a fake checker output with AC3 `covered: false`, then status plan_review) and "an item with an empty check reported as a problem waits for you". Only the prompt-level assertions exist, folded into the AC1 test. Add both flow tests, using the existing `planCheck`/`verdict` helpers in test/lab.ts.
- **AC9 test ("interrupted at item 2 resumes at item 2") is missing** (`test/features/tasks/tasks.test.ts`): No test marks a ticket interrupted partway through item 2, then sends a message and asserts that item 2's check and commit come next. The resume after a restart depends on rows left `in_progress` and on the ticket's saved sessionId. It needs the test the plan named.
- **AC10 test (tasks.md contents, audit commit per item, agent write asks) is missing** (`test/features/tasks/tasks.test.ts`): Only the unit tests for renderProgress and the `recorded.includes("item 4 of 4 done")` assertion exist. No test opens the rendered tasks.md during or after an item-by-item build. None checks that an audit commit happens after every item (only item 4's milestone is asserted). None checks that an agent Write to tasks.md asks the human.
- **AC14 test ("card text item 3 of 7") is missing** (`test/features/tasks/tasks.test.ts`): `taskProgress` is only asserted in the stopped state (`stopped: true`). Nothing checks the running case: a 7-item build at item 3 should show `{ n: 3, total: 7, title, stopped: false }` through `lab.view`.
- **AC15 test ("ship with nothing uncommitted adds no empty commit and keeps item commits") is missing** (`test/features/ship/ship.test.ts`): ship.ts `commitWork` already skips an empty commit. Still, the plan asks for a test where a three-item build ships with nothing uncommitted and the branch keeps its three item commits plus the audit commits, with no empty commit. That test isn't there.
- **Some tests check less than the plan said (AC2, AC5, AC16)** (`test/features/tasks/tasks.test.ts`): AC2: the test never asserts that there are no ticket_tasks rows or no tasks.md. Its `taskProgress === null` check proves nothing, because `fields` returns null for the `done` status anyway (AFTER_WORK). AC5: the lab has no review feature and `record` is faked, so the test asserts neither that "the review sees the diff of all four items" nor that "no commit touches docs/agentic apart from the audit commits". AC16: cost is only checked across four fresh runs, not with continuations and fix rounds, which the plan and AC16 name. Fix: assert the rows and tasks.md are absent at a non-done point (or directly), enable `review` in the four-item scenario and assert on its diff, and add a cost test that includes a continuation and a fix round.
- **gates: plan check with an uncovered AC from the list sends the plan to you (AC3) is missing**: No flow test with a checker verdict of AC3 covered:false leading to plan_review
- **gates: an item with an empty check reported as a problem waits for you (AC4) is missing**: Not present
- **tasks: two items build in one run as today (AC2) is changed**: Asserts one prompt, the full check and no commits, but not the absence of rows or tasks.md; the taskProgress null check proves nothing at status done (AFTER_WORK)
- **tasks: four items … review sees all (AC5) is changed**: Asserts fresh sessions, commands, commit messages and scopes; no review is installed and record is faked, so neither the review diff nor the audit-folder exclusion is asserted
- **tasks: interrupted at item 2 resumes at item 2 (AC9) is missing**: Not present
- **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10) is missing**: Only unit renderProgress and one recorded milestone; no integration check of tasks.md, the per-item audit commits or the agent asking
- **tasks: card text item 3 of 7 (AC14) is missing**: No running-state taskProgress test for a 7-item build
- **tasks: ticket cost sums all runs (AC16) is changed**: Only the four-item test's 0.4 cost assertion; no continuations or fix rounds included
- **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15) is missing**: Not present

### Suggestions

- **tasks.md isn't refreshed when an item starts (except item 1)** (`src/features/tasks/index.ts`): In `afterBuild`, `milestone(id, "item N of M done")` runs before `startItem` marks the next item `in_progress`. No milestone follows the item's start, so the audit trail shows the next item as `pending` until it ends. R12 says the file is updated at each item's start and end. Moving the next item's in_progress update before the milestone, or adding a milestone at start, would fix it.
- **AUDIT_ROOT duplicates ARTIFACTS_ROOT** (`src/features/tasks/tasks.ts`): The audit root is hard-coded as "docs/agentic" because a feature can't import another feature. If ARTIFACTS_ROOT ever changes, item commits would start including the audit folder without anything failing. Exposing the root through the artifacts feature's api (it already has `dir(t)`) would keep the two in sync.

## Round 2: 4 blocking, sent back to the build

2026-12-13 18:33:44 UTC · strong (high), opus

Most of the change matches the spec and plan. The task list is parsed and stored, and plan.md shows it. The plan check gets the list. Builds with 3 or more items run one item at a time, then the full check and the review. tasks.md, verification.md scopes, the card text and cost totals are all in place. Three things block it: the plan review card in the UI doesn't show the task list (R2); a restart while the next item is queued resumes the wrong session (R10); and the "fix rounds exhausted" test never reaches MAX_FIX_ROUNDS because the "no file changed" rule stops it first.

### Acceptance criteria

- ✓ **AC1**: PLAN_SCHEMA/PlanOutput `tasks` (gates/prompts.ts); parseTasks stores meta.tasks (gates/index.ts documentReady); renderDoc adds `## Task list`; gates.test.ts "plan output stores the task list and plan.md shows it"
- ✓ **AC2**: tasks.start returns false when there are fewer than MIN_ITEMS, so gates enqueues buildPrompt; item-flow.test.ts AC2 and tasks.test.ts "two items build in one run as today" assert one run, the full check only, no rows, no tasks.md, taskProgress null
- ✓ **AC3**: planCheckPrompt appends the <tasks> block and coverage instruction for 3 or more items; plan-check-tasks.test.ts AC3 asserts AC3 uncovered, plan_review, no build
- ✓ **AC4**: renderTasks shows `Check: none`; plan-check-tasks.test.ts AC4 asserts the problem names item 2 and the plan waits
- ✓ **AC5**: tasks/index.ts startItem (fresh, no resume) and afterBuild commitItem with `item N/M: title`; continueAt("checks") runs the full check; item-flow.test.ts AC5 and tasks.test.ts "four items" cover sessions, commits, no audit files in item commits, the full check once, and the review diff
- ✓ **AC6**: checks.verify uses checkFor's item command with the existing fix rounds; settled marks the item failed and the card shows stopped; tasks.test.ts fix-then-item-4 test. The exhaustion path is only tested through the no-change stop (see findings)
- ✓ **AC7**: on.message sets limitHit on error_max_turns or error_max_budget_usd; settled starts one continuation with `continuing: true`, fresh, then marks the item failed; tasks.test.ts "MAX_TURNS on item 4"
- ✓ **AC8**: on.status sets a failed current row back to in_progress; the message resumes item 4's session, then checks and commits it; tasks.test.ts MAX_TURNS test (second half) asserts the message is the prompt, item 1 isn't run again, and earlier commits are unchanged
- ✓ **AC9**: item-flow.test.ts AC9: interrupted during item 2, a message resumes s-hang-2, then check 2 and its commit. A restart while the next item is only queued is not handled (see findings)
- ✓ **AC10**: tasks.ts renderProgress plus artifacts `tasks.md`; milestones at item start, done and stop; item-flow.test.ts AC10/AC14 tests check rows, shas, notes, audit commits per item, and that writesAudit asks for Write/Edit
- ✓ **AC11**: commitItem returns null on an empty cached diff; renderProgress shows `no changes`; tasks.test.ts "an item with no changes" and item-flow AC10 test (`| 2 | Step 2 | done | no changes |`)
- ✓ **AC12**: checks/index.ts meta.scope plus renderVerification `Check` column next to Round; tasks.test.ts "four items" asserts `| item 2 |` and `| full check |`
- ✓ **AC13**: ship.ts decisions() already collects every assistant item's section; ship.test.ts "decisions() collects the lines of several item summaries"
- ✓ **AC14**: tasks fields taskProgress; board.js taskText in needsRow, workingRow and chip; item-flow.test.ts AC14 asserts {n:3,total:7,title:"Step 3",stopped:false}
- ✓ **AC15**: tasks/ship-items.test.ts AC15: item commits kept, no empty commit, no ship commit, PR created
- ✓ **AC16**: runner priorCost for fresh sessions; item-flow.test.ts AC16 asserts the 0.9 total including a continuation and a fix round

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it**: test/features/gates/gates.test.ts, last test
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Same gates.test.ts test asserts <tasks>, "no item lists", and no block for 2 items
- ✓ **gates: plan check with an uncovered AC sends the plan to you**: test/features/gates/plan-check-tasks.test.ts AC3 test
- ✓ **gates: an item with an empty check reported as a problem waits for you**: test/features/gates/plan-check-tasks.test.ts AC4 test
- ✓ **tasks: two items build in one run as today**: tasks.test.ts and item-flow.test.ts AC2
- ✓ **tasks: four items: four fresh sessions, item checks, four commits, full check once, review sees all**: tasks.test.ts "four items" plus item-flow.test.ts AC5 (review diff, audit folder)
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4**: tasks.test.ts
- ≠ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5**: tasks.test.ts: reaches checks_failed through the "no file changed" stop after one fix round, not through MAX_FIX_ROUNDS
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4**: tasks.test.ts MAX_TURNS test
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3**: Merged into the tasks.test.ts MAX_TURNS test (second half)
- ✓ **tasks: interrupted at item 2 resumes at item 2**: item-flow.test.ts AC9
- ✓ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks**: item-flow.test.ts AC10 and AC14/AC10 tests
- ✓ **tasks: an item with no changes is done with no commit**: tasks.test.ts
- ✓ **tasks: verification.md marks item checks and the full check**: Inside tasks.test.ts "four items" (renderVerification assertions)
- ✓ **tasks: card text item 3 of 7**: item-flow.test.ts AC14
- ✓ **tasks: ticket cost sums all runs**: item-flow.test.ts AC16
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries**: test/features/ship/ship.test.ts last test
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits**: test/features/tasks/ship-items.test.ts (moved from ship.test.ts)

### Blocking

- **The plan review card doesn't show the task list (R2)** (`public/js/features/gates.js`): R2 says "The plan review shows the task list with the plan." The review card's renderDoc in public/js/features/gates.js renders only `it.text` and `meta.checkCommand`. Nothing reads `it.meta.tasks`, so you approve the plan and list without seeing the list or the item check commands. Only the server-side plan.md (gates/index.ts renderDoc) adds the `## Task list` section. Fix: render `meta.tasks` (number, title, does, criteria, check command) under the plan in the review card. The plan left this out too.
- **A restart while the next item is queued resumes the previous item's session (R10)** (`src/features/tasks/index.ts`): startItem marks item N+1 `in_progress` and enqueues its prompt, but the queue lives only in memory. If the server restarts before that job runs (likely with MAX_PARALLEL=1 and other tickets ahead), the ticket becomes interrupted and the item prompt is lost. Your next message is enqueued with `resume: true` into `ticket.sessionId`, which is still item N's session. That run is never told to do item N+1. Even so, checks then runs item N+1's check, and the tasks afterBuild commits whatever is there as item N+1. Fix: when a run starts on a current item that has had no item run yet (or when the session isn't that item's), send that item's itemPrompt in a fresh session with your message as the note, instead of resuming. Another option is to record the item's session id on its row and start fresh when the two differ.
- **"fix rounds exhausted" never reaches MAX_FIX_ROUNDS** (`test/features/tasks/tasks.test.ts`): In this scenario the fake query writes a file only when `!options.resume`, so fix runs change nothing. After the first fix round, the check fails on the same tree, and checks.ts stops with "No file changed since the last failing check". The ticket reaches checks_failed after one fix round, not after `MAX_FIX_ROUNDS` (3). The test never checks how many fix rounds ran, so AC6's "still fails after MAX_FIX_ROUNDS" path goes untested. Fix: have the fake fix run write a file each round, and assert that 3 fix runs ran and that `check 3` ran 4 times before checks_failed.
- **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 is changed**: tasks.test.ts: reaches checks_failed through the "no file changed" stop after one fix round, not through MAX_FIX_ROUNDS

### Suggestions

- **AC7 test doesn't check that the continuation sees the uncommitted work** (`test/features/tasks/tasks.test.ts`): The MAX_TURNS test checks that there are two item 4 prompts, that the second says "Continue it.", and that no call has `resume`. It doesn't check that item 4's uncommitted file (f4.txt) is still in the worktree when the continuation starts. The code doesn't touch the worktree, so this passes today, but the AC names it.
- **needs_decision marks the item "failed" in tasks.md** (`src/features/tasks/index.ts`): R11 says a "Needs you" from a fix run behaves as today. The STOPPED set includes needs_decision, so tasks.md shows the item as failed while it is only waiting for your answer. It is harmless, since the next message sets it back to in_progress, but the progress file reads more severe than the actual state.

## Round 3: passed

2026-12-13 18:38:01 UTC · strong (high), opus

The change does what the spec and plan ask. Plans with three or more items build one item at a time. Each item runs in a fresh session, its own check runs with the usual fix rounds, and the server commits it without the audit folder and writes tasks.md. The full check and the review run once after the last item, and a stopped ticket resumes at the item it stopped on. Plans with two items or fewer build as before. Every acceptance criterion and every planned test is there, though a few tests are merged or in different files than planned. The findings are suggestions only.

### Acceptance criteria

- ✓ **AC1**: prompts.ts adds PLAN_SCHEMA `tasks` (n, title, does, criteria, checkCommand) and renderTasks. gates/index.ts parseTasks stores the list in meta.tasks, and renderDoc adds a "## Task list" section. gates.js shows the list in the review. Tested in gates.test.ts "plan output stores the task list and plan.md shows it…".
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS=3, and gates then enqueues buildPrompt as before. Tested in tasks.test.ts "two items build in one run as today" and item-flow.test.ts AC2: one prompt, only the full check runs, no rows, no tasks.md, no item commits, taskProgress null throughout.
- ✓ **AC3**: For 3+ items, planCheckPrompt adds a <tasks> block and the AC-coverage instruction. The existing planChecked handling sends the plan to the human. Tested in plan-check-tasks.test.ts AC3 (status plan_review, ✗ AC3, no build started).
- ✓ **AC4**: The prompt shows an item without a check as "Check: none" and asks the checker to name it. Tested in plan-check-tasks.test.ts AC4.
- ✓ **AC5**: Each item runs from startItem as a fresh session (no resume, sessionId cleared). checks.verify gets the item's command from tasks.checkFor. afterBuild calls commitItem, which excludes docs/agentic, then continueAt("checks") runs the full check before review. Tested in tasks.test.ts "four items…" and item-flow.test.ts AC5 (commit messages, no audit files in item commits, the review diff contains all four items).
- ✓ **AC6**: Item fix rounds reuse checks.verify (resume, fix, counters). checks_failed marks the row failed and fields shows stopped. Tested in tasks.test.ts "item 3 check fails…" and "fix rounds exhausted…", and in restart-and-rounds.test.ts AC6.
- ✓ **AC7**: on.message sets limitHit on error_max_turns or error_max_budget_usd. on.settled starts one fresh continuation with continuing:true and leaves the worktree alone, and marks the item failed if the continuation hits a limit too. Tested in tasks.test.ts "MAX_TURNS on item 4…".
- ✓ **AC8**: on.status sets the failed item back to in_progress, and the message resumes that item's session, as the plan's Risks section states. The same tasks.test.ts test checks that the message is item 4's prompt, item 1 runs only once, and earlier commits are unchanged.
- ✓ **AC9**: STOPPED includes interrupted. A resumed message continues item 2's session, or starts item 2 fresh through the runStart prompt rewrite when its queued run was lost. Tested in item-flow.test.ts AC9 and restart-and-rounds.test.ts R10.
- ✓ **AC10**: renderProgress is the tasks artifact, with milestones at each item's start, done and stop. writesAudit covers tasks.md. Tested in item-flow.test.ts "AC10: tasks.md at the end…" and "AC14 and AC10".
- ✓ **AC11**: commitItem returns null when nothing is staged, and renderProgress shows "no changes". Tested in tasks.test.ts "an item with no changes…" and the item-flow AC10 row check.
- ✓ **AC12**: checks/index.ts adds scope to the check meta and a Check column to renderVerification. Tested in tasks.test.ts "four items…" (scopes and the rendered table).
- ✓ **AC13**: The existing ship.ts decisions() already collects every assistant item's decisions. Tested in ship.test.ts "decisions() collects the lines of several item summaries".
- ✓ **AC14**: tasks fields return taskProgress, and board.js taskText adds it to needsRow, workingRow and chip. Tested in item-flow.test.ts AC14 (n:3, total:7, title Step 3).
- ✓ **AC15**: Ship is unchanged. Tested in tasks/ship-items.test.ts AC15 (item commits kept, no empty commit, no ship commit, PR created).
- ✓ **AC16**: Cost goes through the runner's existing accounting, and sessionId is cleared per item so each item starts a fresh session. Tested in item-flow.test.ts AC16 (0.9 including a continuation and a fix round) and the cost assert in tasks.test.ts "four items".

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: gates.test.ts, merged with the prompt test into one test
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Same gates.test.ts test (<tasks>, "no item lists", no block with 2 items)
- ✓ **gates: plan check with an uncovered AC sends the plan to you (AC3)**: test/features/gates/plan-check-tasks.test.ts AC3
- ✓ **gates: an item with an empty check reported as a problem waits for you (AC4)**: test/features/gates/plan-check-tasks.test.ts AC4
- ✓ **tasks: two items build in one run as today (AC2)**: tasks.test.ts and item-flow.test.ts AC2
- ✓ **tasks: four items… review sees all (AC5)**: tasks.test.ts "four items…" plus item-flow.test.ts AC5 for the review diff and the audit-folder checks
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts and restart-and-rounds.test.ts AC6
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4 (AC7)**: tasks.test.ts "MAX_TURNS on item 4…"
- ✓ **tasks: a message after failing at item 4 works on item 4 (AC8)**: The second half of the same tasks.test.ts MAX_TURNS test
- ✓ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: item-flow.test.ts AC9, plus restart-and-rounds.test.ts R10
- ✓ **tasks: tasks.md statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: item-flow.test.ts AC10 and AC14/AC10
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts "an item with no changes…"
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Asserted inside tasks.test.ts "four items…" with renderVerification
- ✓ **tasks: card text item 3 of 7 (AC14)**: item-flow.test.ts AC14
- ✓ **tasks: ticket cost sums all runs (AC16)**: item-flow.test.ts AC16
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: ship.test.ts
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: In test/features/tasks/ship-items.test.ts instead of ship.test.ts; it checks the same things

### Suggestions

- **Three near-copies of the item-build test harness** (`test/features/tasks/harness2.ts`): harness2.ts is harness.ts plus `parallel`, `maxFixRounds`, `blocker` and the HOLD prompt. tasks.test.ts also has its own inline `scenario`. Keeping only harness2.ts and pointing item-flow.test.ts and ship-items.test.ts at it would remove about 100 duplicated lines that could drift apart.
- **Resuming a failed item also resets `continued`, which the plan didn't say** (`src/features/tasks/index.ts`): `on.status` sets `continued: false` along with `in_progress` when a failed item starts running again. So after your retry or message, a run that hits a limit gets another automatic continuation. That reading of R9 is defensible, since the continuation count starts over after a human restart, but it departs from the plan's `on.status`. Mention it in the guide, or keep `continued` as it is if R9 means one continuation per item.
- **The AC7 test doesn't check that the item's uncommitted work is still in the worktree** (`test/features/tasks/tasks.test.ts`): "MAX_TURNS on item 4" checks that there are two item-4 prompts, that the second says "Continue it." and that both are fresh sessions. It doesn't check that f4.txt from the first run is still there, uncommitted, when the continuation starts. The code doesn't touch the worktree between runs, so this works today, but one assertion would protect it.
- **Leftover no-op and unused import in the tests** (`test/features/tasks/tasks.test.ts`): `s.store.db.prepare("SELECT 1").get();` in "fix rounds exhausted" does nothing. `execFileSync` is imported but unused in item-flow.test.ts.

## Round 1: 17 blocking, sent back to the build

2026-12-13 20:10:50 UTC · strong (high), opus

The main item-by-item work follows the plan. It adds the task list in the plan schema and plan.md, the tasks feature with its table, per-item checks, item commits that leave out the audit folder, one continuation on a turn or budget limit, a resume at the failed item, verification scope, card text and continueAt. Several tests the plan names are missing or were folded into weaker ones: AC3/AC4 checker behaviour, AC9 restart, AC10 tasks.md and audit commits, AC14 and AC16. I didn't confirm from tests that the change works for those criteria.

### Acceptance criteria

- ✓ **AC1**: PLAN_SCHEMA tasks, parseTasks in gates/index.ts, renderDoc '## Task list'; gates test 'plan output stores the task list and plan.md shows it'
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS; test 'two items build in one run as today'
- ≠ **AC3**: planCheckPrompt adds the <tasks> block and the coverage instruction for 3+ items. No test checks that an uncovered AC sends the plan to the human.
- ≠ **AC4**: The prompt asks the checker to name items with an empty check. No behaviour test with a five-item plan where item 2's check is empty.
- ✓ **AC5**: afterBuild/startItem/commitItem; test 'four items: four fresh sessions…' checks the sessions, the check order, the commit messages and the scopes
- ✓ **AC6**: checks.verify uses checkFor; tests 'item 3 check fails…' and 'fix rounds exhausted…'
- ✓ **AC7**: on.message limitHit plus on.settled continuation; test 'MAX_TURNS on item 4…'
- ✓ **AC8**: on.status resets the failed row; covered in the second half of the MAX_TURNS test
- ≠ **AC9**: Code path exists: startItem clears sessionId and runStart swaps in the item prompt. No test covers it.
- ≠ **AC10**: The tasks.md artifact and milestones are implemented. No test checks its contents in a build, the audit commit after each item, or that an agent write asks.
- ✓ **AC11**: commitItem returns null; test 'an item with no changes…' plus the renderProgress unit test for 'no changes'
- ✓ **AC12**: renderVerification 'Check' column; asserted in the four-items test
- ✓ **AC13**: ship.test.ts 'decisions() collects the lines of several item summaries'
- ≠ **AC14**: board.js taskText and fields.taskProgress exist. No test checks the running 'item 3 of 7' text with its title.
- ✓ **AC15**: test/features/tasks/ship-items.test.ts 'AC15: a three-item build ships…'
- ≠ **AC16**: The cost is checked only in the four-item happy path, with no continuations or fix rounds

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it**: gates.test.ts:284
- ✓ **gates: plan check prompt lists tasks…when ≥3 items**: Merged into gates.test.ts:284
- ✗ **gates: plan check with an uncovered AC sends the plan to you**: Not found
- ✗ **gates: an item with an empty check reported as a problem waits for you**: Not found
- ✓ **tasks: two items build in one run as today**: tasks.test.ts:57
- ✓ **tasks: four items…**: tasks.test.ts:69
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4**: tasks.test.ts:90
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5**: tasks.test.ts:102
- ✓ **tasks: MAX_TURNS on item 4**: tasks.test.ts:114
- ✓ **tasks: a message after failing at item 4 works on item 4**: Merged into tasks.test.ts:114
- ✗ **tasks: interrupted at item 2 resumes at item 2**: Not found
- ✗ **tasks: tasks.md shows statuses…audit commit after each item; agent write asks**: Not found
- ✓ **tasks: an item with no changes is done with no commit**: tasks.test.ts:137 (checks DB rows, not tasks.md)
- ≠ **tasks: verification.md marks item checks and the full check**: Folded into the four-items test; not a separate test
- ✗ **tasks: card text item 3 of 7**: No running-card test; taskProgress is only asserted when stopped
- ≠ **tasks: ticket cost sums all runs**: A single assert in the four-items test; no continuations or fix rounds
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts:147
- ✓ **ship: decisions() collects lines from several item summaries**: ship.test.ts:695
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits**: Moved to test/features/tasks/ship-items.test.ts:5

### Blocking

- **Missing test: interrupted at item 2 resumes at item 2 (AC9)** (`test/features/tasks/tasks.test.ts`): The plan names this test: mark the ticket interrupted, send a message, and assert that item 2's check and commit come next. No test sets `interrupted`, and nothing tests the runStart path that swaps in a fresh item prompt after a restart. Add the test.
- **Missing test: tasks.md contents, audit commit per item, agent write asks (AC10)** (`test/features/tasks/tasks.test.ts`): No test reads the tasks.md artifact during an item-by-item build. None checks that an audit commit containing tasks.md follows each item, or that an agent's write to tasks.md asks the human. The 'no changes' test says it checks tasks.md, but it only reads the ticket_tasks table, so 'no changes' in tasks.md (AC11) is only covered by the renderProgress unit test.
- **Missing tests: an uncovered AC and an empty item check send the plan to you (AC3, AC4)** (`test/features/gates/gates.test.ts`): The plan names 'plan check with an uncovered AC from the list sends the plan to you' and 'an item with an empty check reported as a problem waits for you'. Each feeds fake checker output and asserts plan_review. The only new gates test checks the prompt text. Add both behaviour tests, with five-item lists as the ACs describe.
- **Card text and cost tests are weaker than planned (AC14, AC16)** (`test/features/tasks/tasks.test.ts`): No test checks 'item 3 of 7' with the item's title while the item runs. taskProgress is only asserted on stopped tickets (stopped: true), so the running text with the title is never checked. The cost check sits in the four-item happy path, so it doesn't cover the continuations and fix rounds AC16 names. Add a dedicated running-card test and a cost test over the MAX_TURNS and fix scenarios.
- **AC3 is changed**: planCheckPrompt adds the <tasks> block and the coverage instruction for 3+ items. No test checks that an uncovered AC sends the plan to the human.
- **AC4 is changed**: The prompt asks the checker to name items with an empty check. No behaviour test with a five-item plan where item 2's check is empty.
- **AC9 is changed**: Code path exists: startItem clears sessionId and runStart swaps in the item prompt. No test covers it.
- **AC10 is changed**: The tasks.md artifact and milestones are implemented. No test checks its contents in a build, the audit commit after each item, or that an agent write asks.
- **AC14 is changed**: board.js taskText and fields.taskProgress exist. No test checks the running 'item 3 of 7' text with its title.
- **AC16 is changed**: The cost is checked only in the four-item happy path, with no continuations or fix rounds
- **gates: plan check with an uncovered AC sends the plan to you is missing**: Not found
- **gates: an item with an empty check reported as a problem waits for you is missing**: Not found
- **tasks: interrupted at item 2 resumes at item 2 is missing**: Not found
- **tasks: tasks.md shows statuses…audit commit after each item; agent write asks is missing**: Not found
- **tasks: verification.md marks item checks and the full check is changed**: Folded into the four-items test; not a separate test
- **tasks: card text item 3 of 7 is missing**: No running-card test; taskProgress is only asserted when stopped
- **tasks: ticket cost sums all runs is changed**: A single assert in the four-items test; no continuations or fix rounds

### Suggestions

- **review_failed on an item ticket shows 'item M of M: full check and review'** (`src/features/tasks/index.ts`): `fields` hides progress only for AFTER_WORK statuses, and STOPPED doesn't include review_failed. So after a failed review the card shows the running-style text 'item M of M: full check and review' on a resting ticket. Either add review_failed to AFTER_WORK or treat it as stopped.
- **The diff has a lot of work outside the plan**: The diff also changes the drawer's Now and History UI, adds `npm run link` and the no-key page, the `gh run view` branch lookup, PR hold/release, ship_ci, the checks retry route, restarted hooks, and more. None of this is in the plan. If it comes from a stale base, rebase so the review covers only this ticket's change. Otherwise split it out.

## Round 1: passed

2026-12-13 21:53:02 UTC · strong (high), opus

The task-list change follows the spec and the plan. Plans now return a task list, plan.md and the review screen show it, and the plan check looks at the list. Lists of three or more items build one item at a time: each item gets a fresh session, its own check and fix rounds, a commit that leaves out the audit folder, and a line in tasks.md. An item that hits a limit gets one continuation, and a stopped ticket resumes at its item. Every acceptance criterion has a test that checks it. I found nothing blocking; the findings below are suggestions on card wording, restart bookkeeping, and unrelated changes in the diff.

### Acceptance criteria

- ✓ **AC1**: `PLAN_SCHEMA` has a required `tasks` field (gates/prompts.ts). `parseTasks` stores `meta.tasks`, and `renderDoc` adds a "## Task list" section. Tested in gates.test.ts "plan output stores the task list and plan.md shows it…".
- ✓ **AC2**: `tasks.start` returns false below MIN_ITEMS=3, and gates then enqueues `buildPrompt`. Tested in item-flow.test.ts "AC2: two items build in one run…" (one prompt, only the full check, no rows, no tasks.md, `taskProgress` null) and tasks.test.ts "two items build in one run as today".
- ✓ **AC3**: With ≥3 items, `planCheckPrompt` adds the `<tasks>` block and the coverage instruction. Tested in plan-check-tasks.test.ts "AC3: a five-item plan where no item lists AC3…" (plan waits in plan_review).
- ✓ **AC4**: `renderTasks` writes "Check: none" for an item without a check, and the prompt tells the checker to name that item. Tested in plan-check-tasks.test.ts "AC4: … item 2 has no check command…".
- ✓ **AC5**: `startItem` enqueues without resume; `checkFor` scopes the check to the item; `afterBuild` runs `commitItem` with the message "<slug>: <id> item N/M: <title>"; `continueAt('checks')` runs the full check. Tested in tasks.test.ts "four items…" and item-flow.test.ts "AC5: … the review gets all four items' diff…".
- ✓ **AC6**: `checks.verify` fix rounds resume the item's session, and `settled` marks the row failed with a "stopped at item" milestone. Tested in tasks.test.ts "item 3 check fails: a fix in its session, then item 4" and "fix rounds exhausted…", and in restart-and-rounds.test.ts "AC6: still failing after MAX_FIX_ROUNDS…".
- ✓ **AC7**: `on.message` records `limitHit`; `on.settled` starts one fresh continuation (`continued` flag, "Continue it."); a second limit marks the item failed. Tested in tasks.test.ts "MAX_TURNS on item 4: one fresh continuation, then failed at item 4…".
- ✓ **AC8**: `on.status` sets the failed row back to in_progress, and the message resumes item 4's session (the design the plan chose). The same test asserts the message is item 4's run, item 1 doesn't re-run, and earlier commits are unchanged.
- ✓ **AC9**: item-flow.test.ts "AC9: the server restarts during item 2…". restart-and-rounds.test.ts also covers a queued item 2 through the `runStart` hook.
- ✓ **AC10**: `renderProgress` produces tasks.md as an artifact, with milestones at each item's start and end. Tested in item-flow.test.ts "AC10: tasks.md at the end has statuses, commits, checks and notes…" (includes `writesAudit` asking) and "AC14 and AC10".
- ✓ **AC11**: `commitItem` returns null when nothing is staged, and `renderProgress` shows "no changes". Tested in tasks.test.ts "an item with no changes is done with no commit" and the item-flow AC10 test ("| 2 | Step 2 | done | no changes |").
- ✓ **AC12**: `renderVerification` has a Check column (`m.scope ?? 'full check'`) next to the Round column. Asserted in the tasks.test.ts four-items test.
- ✓ **AC13**: ship.ts `decisions()` collects from every assistant item. Tested in ship.test.ts "decisions() collects the lines of several item summaries (items 1 and 3)".
- ✓ **AC14**: `fields` returns `taskProgress`, and board.js `taskText` renders it on the needs, working and chip rows. Tested in item-flow.test.ts "AC14 and AC10: item 3 of 7 is running…".
- ✓ **AC15**: ship `commitWork` skips the commit when nothing is staged. Tested in tasks/ship-items.test.ts "AC15: a three-item build ships…".
- ✓ **AC16**: The runner adds up run costs. Tested in item-flow.test.ts "AC16: the cost is the sum of every run…" (with a continuation and a fix round).

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: test/features/gates/gates.test.ts:284
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Combined into gates.test.ts:284 (`planCheckPrompt` assertions for 3 items and 2 items)
- ✓ **gates: plan check with an uncovered AC sends the plan to you (AC3)**: test/features/gates/plan-check-tasks.test.ts "AC3: …"
- ✓ **gates: an item with an empty check reported as a problem waits for you (AC4)**: test/features/gates/plan-check-tasks.test.ts "AC4: …"
- ✓ **tasks: two items build in one run as today (AC2)**: tasks.test.ts and item-flow.test.ts AC2
- ✓ **tasks: four items… (AC5)**: tasks.test.ts "four items…" plus item-flow.test.ts AC5 (audit folder, review diff)
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts:90
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts:102 and restart-and-rounds.test.ts AC6
- ✓ **tasks: MAX_TURNS on item 4 (AC7)**: tasks.test.ts:114
- ✓ **tasks: a message after failing at item 4 works on item 4 (AC8)**: Second half of tasks.test.ts:114
- ✓ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: item-flow.test.ts AC9
- ✓ **tasks: tasks.md statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: item-flow.test.ts AC10
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts:137
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Asserted in the tasks.test.ts four-items test (`renderVerification` matches "| item 2 |" and "| full check |")
- ✓ **tasks: card text item 3 of 7 (AC14)**: item-flow.test.ts "AC14 and AC10"
- ✓ **tasks: ticket cost sums all runs (AC16)**: item-flow.test.ts AC16
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: ship.test.ts:695
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: In test/features/tasks/ship-items.test.ts rather than ship.test.ts; same assertions

### Suggestions

- **Card wording after the last item can mislead on checks_failed and review_failed** (`src/features/tasks/index.ts`): Once every item is done, `fields` reports n = total with the title "full check and review". If the full check then fails (checks_failed is in STOPPED), the card says "stopped at item M of M", although all items are done and only the full check failed. A ticket resting in review_failed isn't in STOPPED, so its card keeps saying "item M of M: full check and review" as if it were still running. Fix: return `taskProgress: null` once every item is done, or show "full check" or "review" instead of an item number.
- **A restart leaves the item `in progress` in tasks.md** (`src/features/tasks/index.ts`): `markInterrupted` doesn't call `settled`, so the current row stays `in_progress` and no "stopped at item N of M" milestone is recorded. The card is still right, because STOPPED includes interrupted, and resuming works (AC9 test). This diff adds a `restarted` hook in core/feature.ts and runner.ts. The tasks feature could use it to mark the row failed and record the milestone, so tasks.md matches the card.
- **The audit folder path is hardcoded instead of using ARTIFACTS_ROOT** (`src/features/tasks/tasks.ts`): The plan said `commitItem` should exclude `ARTIFACTS_ROOT`. The code hardcodes `docs/agentic`, with a comment that one feature can't import another. That's reasonable, but if ARTIFACTS_ROOT ever changes, item commits would start including the audit trail. app.ts already imports ARTIFACTS_ROOT and could pass it in through `tasks({ auditRoot })`.
- **The diff contains a lot of work the spec doesn't ask for**: Besides the task-list work, the diff changes several other areas: the drawer becomes Now/History screens; `npm run link` and token re-reading are added; `gh run list` and `gh run view` are limited to the ticket's branch with a GitHub lookup; ship gets PR hold/release, a CI table and abort-on-conflict; checks get a retry route; there's a restart hook for issue labels and a `tableCell` helper. If these came in from merging the base branch, nothing needs doing. If they were written on this ticket, they fall outside the spec's non-goals and should go in their own change.

## Round 1: passed

2026-12-13 21:57:51 UTC · strong (high), opus

The change does what the spec and plan ask. A plan with three or more items now builds one item at a time: each item runs in a fresh session, then its own check runs with fix rounds, then the server commits it (never the audit folder) and updates tasks.md. After the last item the full check and the review run on the whole change, and a stopped ticket resumes at the item it stopped on. Plans with fewer than three items build as before. Every acceptance criterion and every planned test is there, some in different test files than the plan named. I found no blocking problems, only four suggestions.

### Acceptance criteria

- ✓ **AC1**: PLAN_SCHEMA/TaskItem/planPrompt/renderTasks in gates/prompts.ts; parseTasks stores meta.tasks in gates/index.ts documentReady; renderDoc adds '## Task list'; public/js/features/gates.js taskList in History and Now. Test: gates.test.ts 'plan output stores the task list and plan.md shows it…'
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS, so gates enqueues buildPrompt. Tests: item-flow.test.ts 'AC2: two items build in one run…' (one run, no rows, no tasks.md, no item commits, taskProgress always null) and tasks.test.ts 'two items build in one run as today'
- ✓ **AC3**: planCheckPrompt adds a <tasks> block and the coverage instruction when there are 3+ items. Test: plan-check-tasks.test.ts 'AC3: a five-item plan where no item lists AC3…'
- ✓ **AC4**: The same prompt instruction asks the checker to name items with an empty check. Test: plan-check-tasks.test.ts 'AC4: … item 2 has no check command…'
- ✓ **AC5**: tasks/index.ts startItem (fresh, no resume), afterBuild commitItem, then continueAt('checks') after the last item; checks.verify uses checkFor. Tests: item-flow.test.ts 'AC5: four items, review installed…' (review diff has f1..f4 and no docs/agentic, item commits hold no audit files) and tasks.test.ts 'four items…' (four fresh sessions, commit messages 'item n/4', scopes item 1..4 then full check)
- ✓ **AC6**: checks.verify fix rounds run in the item's session (resume), then the item is committed and the next starts; settled marks the row failed and records the 'stopped at item' milestone. Tests: tasks.test.ts 'item 3 check fails: a fix in its session, then item 4', 'fix rounds exhausted…' and restart-and-rounds.test.ts 'AC6: still failing after MAX_FIX_ROUNDS…' (taskProgress {n:3,total:5,stopped:true})
- ✓ **AC7**: on.message sets limitHit on error_max_turns/error_max_budget_usd; settled starts one continuation (continued flag, continuing prompt, fresh session), and a second limit marks the item failed. Test: tasks.test.ts 'MAX_TURNS on item 4: one fresh continuation, then failed at item 4…'
- ✓ **AC8**: on.status sets a failed row back to in_progress; a message resumes item 4's session with the message as its prompt. Test: same tasks.test.ts test (the message is the next prompt, 'Do only item 1' ran once, earlier commits unchanged, check 4 runs)
- ✓ **AC9**: Rows persist in ticket_tasks; current() picks item 2; on.runStart rewrites a message into item 2's prompt when its run had no session yet. Tests: item-flow.test.ts 'AC9: the server restarts during item 2…' and restart-and-rounds.test.ts 'R10: a restart while item 2 is still queued…'
- ✓ **AC10**: renderProgress and the artifacts 'tasks.md' entry; milestones at item start, 'item N of M done' and 'stopped at…'. Tests: item-flow.test.ts 'AC10: tasks.md at the end has statuses, commits, checks and notes; an audit commit follows every item; an agent write asks' (writesAudit) and 'AC14 and AC10…'
- ✓ **AC11**: commitItem returns null when nothing is staged; renderProgress shows 'no changes'. Tests: tasks.test.ts 'an item with no changes is done with no commit' and item-flow AC10 test ('| 2 | Step 2 | done | no changes | passed |')
- ✓ **AC12**: checks/index.ts puts scope in the check item's meta; renderVerification has a Check column (scope or 'full check') next to Round. Test: tasks.test.ts 'four items…' asserts '| item 2 |' and '| full check |'
- ✓ **AC13**: ship.ts decisions() collects distinct 'Decided without you' bodies from every assistant item. Test: ship.test.ts 'decisions() collects the lines of several item summaries (items 1 and 3)'
- ✓ **AC14**: tasks fields.taskProgress; board.js taskText added to needsRow, workingRow and chip. Test: item-flow.test.ts 'AC14 and AC10: item 3 of 7 is running…'
- ✓ **AC15**: ship.ts commits only when something is staged (diff --cached check); item commits are kept. Test: tasks/ship-items.test.ts 'AC15: a three-item build ships with nothing uncommitted…'
- ✓ **AC16**: The runner's cost accounting with fresh sessions per item. Test: item-flow.test.ts 'AC16: the cost is the sum of every run: a continuation and a fix round included' (0.9)

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: test/features/gates/gates.test.ts:284
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Covered in the same gates.test.ts:284 test ('the check prompt lists tasks from three items')
- ✓ **gates: plan check with an uncovered AC from the list sends the plan to you (AC3)**: test/features/gates/plan-check-tasks.test.ts 'AC3: …' (a separate file, not gates.test.ts)
- ✓ **gates: an item with an empty check reported as a problem waits for you (AC4)**: test/features/gates/plan-check-tasks.test.ts 'AC4: …'
- ✓ **tasks: two items build in one run as today (AC2)**: tasks.test.ts and item-flow.test.ts 'AC2: …'
- ✓ **tasks: four items: four fresh sessions, item checks, four commits, full check once, review sees all (AC5)**: tasks.test.ts 'four items…' plus item-flow.test.ts 'AC5: …' (review diff, audit folder kept out of item commits)
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts and restart-and-rounds.test.ts 'AC6: still failing after MAX_FIX_ROUNDS…'
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4 (AC7)**: tasks.test.ts 'MAX_TURNS on item 4…'
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3 (AC8)**: Combined into tasks.test.ts 'MAX_TURNS on item 4: … a message resumes at item 4'
- ✓ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: item-flow.test.ts 'AC9: …' and restart-and-rounds.test.ts 'R10: …'
- ✓ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: item-flow.test.ts 'AC10: tasks.md at the end…'
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts 'an item with no changes…'
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Asserted inside tasks.test.ts 'four items…' (renderVerification '| item 2 |', '| full check |')
- ✓ **tasks: card text item 3 of 7 (AC14)**: item-flow.test.ts 'AC14 and AC10: …'
- ✓ **tasks: ticket cost sums all runs (AC16)**: item-flow.test.ts 'AC16: …' (with a continuation and a fix round)
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts 'noteOf and renderProgress'
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: test/features/ship/ship.test.ts:706
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: test/features/tasks/ship-items.test.ts 'AC15: …' (in the tasks folder, not ship.test.ts)

### Suggestions

- **Card says "stopped at item M of M" when the full check fails after every item is done** (`src/features/tasks/index.ts`): `fields` sets n = total when no item is left and marks the card stopped for any status in STOPPED. If the full check fails after the last item (checks_failed), the card reads "stopped at item 4 of 4" even though all four items are done and committed. It should say the full check stopped, for example by keeping the "full check and review" title or returning a separate flag when no item is current. Also, review_failed is not in STOPPED, so the card keeps showing "item 4 of 4: full check and review" as if it were still running.
- **The audit folder path is copied here instead of using ARTIFACTS_ROOT** (`src/features/tasks/tasks.ts`): The plan said `commitItem` should use `ARTIFACTS_ROOT`. Instead it hard-codes `AUDIT_ROOT = "docs/agentic"`, with a comment saying features don't import each other. If the audit root ever moves, item commits would start including the audit trail and nothing would flag it. Getting the root from core, or through the artifacts feature's api, would keep a single source.
- **tasks.md table cells escape `|` but not newlines** (`src/features/tasks/tasks.ts`): `renderProgress` only escapes `|` in item titles. A title from the model that contains a newline would break the table row. The repo now has `tableCell` in core/markdown.ts (renderDoc and renderApprovals use it), and it should be used here too.
- **The diff contains a lot of work the plan doesn't cover**: Besides the task-list feature, the diff contains the drawer's Now/History redesign, MAX_TICKET_USD/MAX_BUILD_BUDGET_USD and the cost_cap status, `npm run link` and the no-key page, the `gh run view` branch lookup, a checks retry route, the `restarted` hook, ship hold/CI detail and README screenshot config. This looks like work from other tickets brought in from the base branch. If it is, nothing needs to change. If any of it was written in this ticket, it is unplanned scope and should be split out.

## Round 1: passed

2026-12-13 22:11:54 UTC · strong (high), opus

The change adds item-by-item building as the spec and plan describe: the plan schema, prompts and parsing gain a task list; a new `tasks` feature handles per-item fresh sessions, checks, commits, the progress file, one continuation after a limit and resuming at the stopped item; checks gain a scope column; and the board shows item progress. Every acceptance criterion has a test that asserts what the spec asks for. Some plan-named tests were merged together or renamed, but none checks less. I found no blocking problems, only small suggestions.

### Acceptance criteria

- ✓ **AC1**: prompts.ts PLAN_SCHEMA/TaskItem and planPrompt; gates/index.ts parseTasks stores meta.tasks; renderDoc adds "## Task list". Test: gates.test.ts "plan output stores the task list and plan.md shows it…"
- ✓ **AC2**: tasks api.start returns false below MIN_ITEMS, so gates enqueues buildPrompt. Tests: item-flow.test.ts "AC2: two items build in one run…" (no rows, tasksMd null, no item commits, taskProgress always null) and tasks.test.ts "two items build in one run as today"
- ✓ **AC3**: planCheckPrompt adds the <tasks> block and the coverage instruction when there are 3 or more items. Test: plan-check-tasks.test.ts "AC3: …" asserts status plan_review, ✗ AC3 and no build started
- ✓ **AC4**: Test: plan-check-tasks.test.ts "AC4: …" asserts that item 2 is shown with "Check: none", that the problem names item 2, and status plan_review
- ✓ **AC5**: tasks/index.ts afterBuild commitItem, startItem (fresh, no resume) and continueAt("checks"). Tests: tasks.test.ts "four items…" (fresh sessions, check order, commit messages "item N/4: Step N", scopes) and item-flow.test.ts "AC5…" (review diff holds all four items, no audit files in item commits)
- ✓ **AC6**: checks verify uses tasks.checkFor with the existing fix-round logic. Tests: tasks.test.ts "item 3 check fails: a fix in its session, then item 4", tasks.test.ts "fix rounds exhausted…" and restart-and-rounds.test.ts "AC6: still failing after MAX_FIX_ROUNDS…" (taskProgress stopped at 3 of 5)
- ✓ **AC7**: on.message sets limitHit; on.settled starts one continuation (continued flag), then marks the item failed. Test: tasks.test.ts "MAX_TURNS on item 4: one fresh continuation, then failed at item 4…"
- ✓ **AC8**: on.status resets the failed row to in_progress; done rows are never re-run. The same MAX_TURNS test sends a message and asserts the prompt is the message, item 1 runs only once, earlier commits are unchanged and check 4 runs
- ✓ **AC9**: Rows persist in ticket_tasks; current() resumes at the item that isn't done. Tests: item-flow.test.ts "AC9: the server restarts during item 2…" and restart-and-rounds.test.ts "R10: a restart while item 2 is still queued…" (runStart rewrites the prompt into a fresh item-2 session)
- ✓ **AC10**: renderProgress plus the artifacts "tasks.md" entry; milestones at item start, done and stopped. Tests: item-flow.test.ts "AC10: tasks.md at the end…" (statuses, shas, checks, notes, audit commit per item, writesAudit asks) and "AC14 and AC10" (mid-build state)
- ✓ **AC11**: commitItem returns null on an empty staged diff; renderProgress shows "no changes". Tests: tasks.test.ts "an item with no changes…" and item-flow AC10 test ("| 2 | Step 2 | done | no changes | passed |")
- ✓ **AC12**: checks/index.ts adds meta.scope and a Check column in renderVerification. Asserted in tasks.test.ts "four items…" (| item 2 |, | full check |); the fix round stays in the Round column
- ✓ **AC13**: ship.ts decisions() collects every assistant section. Test: ship.test.ts "decisions() collects the lines of several item summaries (items 1 and 3)"
- ✓ **AC14**: tasks fields taskProgress; board.js taskText in needsRow, workingRow and chip. Test: item-flow.test.ts "AC14 and AC10: item 3 of 7 is running…"
- ✓ **AC15**: ship commitWork skips the commit when nothing is staged. Test: tasks/ship-items.test.ts "AC15: a three-item build ships with nothing uncommitted…"
- ✓ **AC16**: Runner cost accounting; startItem clears sessionId so each item run counts as fresh. Test: item-flow.test.ts "AC16: the cost is the sum of every run…" (continuation and fix round included), plus the cost assertion in the tasks.test.ts four-items test

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it**: gates.test.ts "plan output stores the task list and plan.md shows it; the check prompt lists tasks from three items"
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Same gates.test.ts test (planCheckPrompt with 3 items contains <tasks> and "no item lists"; with 2 it doesn't); also plan-check-tasks.test.ts
- ✓ **gates: plan check with an uncovered AC from the list sends the plan to you**: test/features/gates/plan-check-tasks.test.ts "AC3: …"
- ✓ **gates: an item with an empty check reported as a problem waits for you**: test/features/gates/plan-check-tasks.test.ts "AC4: …"
- ✓ **tasks: two items build in one run as today**: tasks.test.ts and item-flow.test.ts "AC2: …"
- ✓ **tasks: four items: four fresh sessions, item checks, four commits, full check once, review sees all**: tasks.test.ts "four items…" plus item-flow.test.ts "AC5: …" with review installed and real audit commits
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4**: tasks.test.ts "item 3 check fails: a fix in its session, then item 4"
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5**: tasks.test.ts "fix rounds exhausted…" and restart-and-rounds.test.ts "AC6: still failing after MAX_FIX_ROUNDS…"
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4**: tasks.test.ts "MAX_TURNS on item 4: one fresh continuation, then failed at item 4; a message resumes at item 4"
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3**: Merged into the MAX_TURNS test above (message prompt, item 1 run once, commits unchanged, check 4 runs)
- ✓ **tasks: interrupted at item 2 resumes at item 2**: item-flow.test.ts "AC9: …" and restart-and-rounds.test.ts "R10: a restart while item 2 is still queued…"
- ✓ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks**: item-flow.test.ts "AC10: tasks.md at the end…"
- ✓ **tasks: an item with no changes is done with no commit**: tasks.test.ts "an item with no changes is done with no commit; tasks.md says so"
- ✓ **tasks: verification.md marks item checks and the full check**: Assertions on renderVerification inside tasks.test.ts "four items…"
- ✓ **tasks: card text item 3 of 7**: item-flow.test.ts "AC14 and AC10: item 3 of 7 is running…"
- ✓ **tasks: ticket cost sums all runs**: item-flow.test.ts "AC16: …"
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries**: ship.test.ts "decisions() collects the lines of several item summaries (items 1 and 3)"
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits**: Placed in test/features/tasks/ship-items.test.ts "AC15: …" rather than ship.test.ts; same assertions

### Suggestions

- **After the last item, the card can say "stopped at item M of M" when that item is already done** (`src/features/tasks/index.ts`): Once every item is done, `fields` reports `n = total` with the title "full check and review". If the full check then fails (checks_failed), `stopped` is true and the card reads "stopped at item 4 of 4", even though item 4 is done and committed. In review_failed (not in STOPPED), the card shows "item 4 of 4: full check and review" as if it were still running. Consider returning `taskProgress: null` (or a distinct label) once no item is current.
- **The audit root is hard-coded instead of using ARTIFACTS_ROOT** (`src/features/tasks/tasks.ts`): The plan said `commitItem` should exclude `ARTIFACTS_ROOT`. The code copies the literal "docs/agentic" because a feature may not import another feature. If the audit folder ever moves, item commits would silently start including the trail. One fix is to move the constant into core and import it from both features. Another is a test that pins the two values to each other.
- **The diff includes a lot of work unrelated to this ticket**: Besides the task-list work, the diff contains the retro and instruction proposals, the MAX_TICKET_USD cost cap, the Now/History drawer redesign, `npm run link`, `gh run view` branch lookups, budget settings and more. If the base branch was merged into the ticket branch, the diff base should be the merge-base so the review and PR show only this ticket's change. If this work was really done on this ticket, it is far outside the spec's non-goals and should be split out.

## Round 1: passed

2026-12-13 22:18:38 UTC · strong (high), opus

The change does what the spec and plan ask. Plans now return a parsed and rendered task list, and the plan-check prompt asks about the list once it has three or more items. A new `tasks` feature builds the list item by item: one fresh session per item, the item's own check with fix rounds, one commit per item that leaves out the audit folder, a server-kept tasks.md, a single automatic continuation when an item hits a limit, and a resume at the failed item. After the last item the full check and the review run on the whole change. Every acceptance criterion has a test, and every test the plan names exists, though some are merged together or live in a different file. I found nothing blocking, only a few suggestions.

### Acceptance criteria

- ✓ **AC1**: gates/prompts.ts PLAN_SCHEMA requires `tasks` (n, title, does, criteria, checkCommand); gates/index.ts parseTasks stores meta.tasks; renderDoc adds a "## Task list" section; gates.js shows it in the plan review. Test: gates.test.ts "plan output stores the task list and plan.md shows it…"
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS=3, so gates enqueues buildPrompt; renderProgress returns null with no rows; fields returns taskProgress null. Tests: tasks.test.ts "two items build in one run as today" and item-flow.test.ts AC2 (no rows, no tasks.md, no item commits, card null throughout)
- ✓ **AC3**: planCheckPrompt adds <tasks> and the coverage instruction (covered:false) when there are ≥3 items; an uncovered criterion already sends the plan to plan_review. Test: plan-check-tasks.test.ts AC3
- ✓ **AC4**: The planCheckPrompt instruction asks the checker to name items with an empty check command; renderTasks prints "Check: none". Test: plan-check-tasks.test.ts AC4
- ✓ **AC5**: startItem enqueues each item without resume; checks.verify uses tasks.checkFor; afterBuild commitItem uses the message `${PRODUCT_SLUG}: id item N/M: title` and excludes docs/agentic; continueAt("checks") runs the full check, then the review. Tests: tasks.test.ts "four items…", item-flow.test.ts AC5 (the review diff holds all four items, item commits have no audit files)
- ✓ **AC6**: Item check failures go through the existing verify fix rounds (resume, fix:true); afterBuild commits once the check passes; settled(checks_failed) marks the row failed and fields shows stopped. Tests: tasks.test.ts "item 3 check fails…" and "fix rounds exhausted…", restart-and-rounds.test.ts AC6
- ✓ **AC7**: on.message sets limitHit on error_max_turns/error_max_budget_usd; on.settled starts one fresh continuation (`continued` flag), and the second limit marks the item failed. Test: tasks.test.ts "MAX_TURNS on item 4…" (two item-4 prompts, "Continue it.", no resume, stopped at n=4)
- ✓ **AC8**: on.status(running) puts the failed row back to in_progress; the follow-up resumes item 4's session with the message; done items aren't re-run. Test: the second half of tasks.test.ts "MAX_TURNS on item 4…" (prompt is the message, item 1 ran once, earlier commits unchanged, check 4 runs)
- ✓ **AC9**: Rows keep their state across a restart; a resumed session continues at the current item; runStart handles a queued item that has no session. Tests: item-flow.test.ts AC9, restart-and-rounds.test.ts R10
- ✓ **AC10**: renderProgress writes tasks.md (status, short sha or "no changes", check, notes) through artifacts; the `item N of M done` milestone makes an audit commit; writesAudit asks before agent writes. Tests: item-flow.test.ts AC10 and AC14/AC10
- ✓ **AC11**: commitItem returns null when nothing is staged; the row is done with commit null and renders "no changes". Tests: tasks.test.ts "an item with no changes…", item-flow.test.ts AC10 (row 2 "no changes")
- ✓ **AC12**: checks/index.ts stores meta.scope; renderVerification adds a Check column (scope or "full check") next to Round. Test: tasks.test.ts "four items…" asserts the `| item 2 |` and `| full check |` rows
- ✓ **AC13**: ship.ts decisions() collects the "Decided without you" bodies from every assistant item. Test: ship.test.ts "decisions() collects the lines of several item summaries (items 1 and 3)"
- ✓ **AC14**: tasks fields.taskProgress {n,total,title,stopped}; board.js taskText is added to needsRow, workingRow and chip. Test: item-flow.test.ts AC14 (n:3,total:7,title Step 3)
- ✓ **AC15**: ship.ts commitWork returns without committing when nothing is staged. Test: tasks/ship-items.test.ts AC15 (three item commits, no empty commit, PR created)
- ✓ **AC16**: The runner adds up cost across fresh sessions (priorCost). Tests: item-flow.test.ts AC16 (continuation + fix round = 0.9), tasks.test.ts four items = 0.4

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: test/features/gates/gates.test.ts:284 (combined with the prompt test)
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: test/features/gates/gates.test.ts:284 (asserts <tasks>, "no item lists", no block under 3 items)
- ✓ **gates: plan check with an uncovered AC sends the plan to you (AC3)**: test/features/gates/plan-check-tasks.test.ts "AC3: …" (a new file instead of gates.test.ts)
- ✓ **gates: an item with an empty check reported as a problem waits for you (AC4)**: test/features/gates/plan-check-tasks.test.ts "AC4: …"
- ✓ **tasks: two items build in one run as today (AC2)**: test/features/tasks/tasks.test.ts and item-flow.test.ts AC2
- ✓ **tasks: four items: fresh sessions, item checks, commits, full check once, review sees all (AC5)**: tasks.test.ts "four items…" plus item-flow.test.ts AC5 (review diff, audit-folder separation)
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts "item 3 check fails…"
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts "fix rounds exhausted…", restart-and-rounds.test.ts AC6
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4 (AC7)**: tasks.test.ts "MAX_TURNS on item 4…"
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3 (AC8)**: Merged into tasks.test.ts "MAX_TURNS on item 4: … a message resumes at item 4" (prompt is the message, item 1 ran once, commits unchanged)
- ✓ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: item-flow.test.ts AC9; also restart-and-rounds.test.ts R10
- ✓ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: item-flow.test.ts AC10 and "AC14 and AC10"
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts "an item with no changes…"
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Inside tasks.test.ts "four items…" (renderVerification rows `item 2` and `full check`)
- ✓ **tasks: card text item 3 of 7 (AC14)**: item-flow.test.ts "AC14 and AC10…"
- ✓ **tasks: ticket cost sums all runs (AC16)**: item-flow.test.ts AC16
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts "noteOf and renderProgress"
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: test/features/ship/ship.test.ts:706
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: test/features/tasks/ship-items.test.ts AC15 (in the tasks folder instead of ship.test.ts; checks the same things)

### Suggestions

- **A limit hit briefly sets the ticket to "failed" before the automatic continuation** (`src/features/tasks/index.ts`): When an item stops on MAX_TURNS or the budget, the runner sets the ticket to `failed`, records a "failed" milestone (an audit commit), and runs every `status` hook (for example the issue label goes to "needs you"). Only then does `on.settled` start the continuation. The behaviour is correct, but the audit trail and the GitHub label say the ticket failed when it was really auto-continued. A note in the milestone, or skipping the failed milestone when a continuation follows, would make the history read correctly.
- **The audit folder path is hard-coded** (`src/features/tasks/tasks.ts`): `commitItem` excludes a hard-coded `docs/agentic` instead of `ARTIFACTS_ROOT`, as the plan said; the comment says one feature may not import another. If `ARTIFACTS_ROOT` ever changes, item commits would silently start including the audit trail. Getting the root through a core or artifacts `api` (or a shared core constant) would keep the two paths in step.
- **The card doesn't show "stopped at item N" for cost_cap** (`src/features/tasks/index.ts`): `STOPPED` lists failed, checks_failed, cancelled, needs_decision and interrupted, but not `cost_cap`. A ticket that stops at its cost cap between items, or during one, shows "item N of M: title" as if it were still running. The plan's rule (`stopped` = a followUp/resting status) would cover this case.
- **A message resumes the failed item's old session instead of restarting it (planned)** (`src/features/tasks/index.ts`): R10 says a retry or message "restarts" the current item. The build resumes that item's last session with the human's message (and starts a fresh item prompt only when the item has no session, after `runStart`). The plan's risks section calls this out, so it isn't a departure. Still, after a limit-hit failure the resumed run starts with a very large context.
- **The diff contains a lot of work unrelated to this spec**: Besides the task-list work, the diff carries the retro and instruction proposals, the Now/History drawer, the cost cap (MAX_TICKET_USD and byYou), `gh run view` branch lookups, `npm run link` and the token key page, and checks retry. That probably comes from merging the base branch rather than from this ticket, but it's worth confirming. If it was written as part of this ticket, it goes beyond the spec's non-goals.

## Round 1: passed

2026-12-13 23:26:14 UTC · strong (high), opus

The change does what the spec and plan ask. Plans now return a task list, and the plan check flags uncovered criteria and missing item checks for lists of three or more. Long lists build one item per fresh session, each followed by its own check, a commit and a tasks.md update, and a stopped ticket resumes at its current item; lists of up to two items build as before. Every acceptance criterion and every planned test is there, though some tests were merged or moved to other files. I found no blocking problems, only small suggestions.

### Acceptance criteria

- ✓ **AC1**: PLAN_SCHEMA requires `tasks`; gates/index.ts parseTasks stores meta.tasks; renderDoc adds '## Task list' with renderTasks. Tested in gates.test.ts 'plan output stores the task list and plan.md shows it…'
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS=3 and gates enqueues buildPrompt instead; fields gives taskProgress null with no rows. Tested in tasks.test.ts 'two items build in one run as today' and item-flow.test.ts AC2
- ✓ **AC3**: planCheckPrompt appends <tasks> and the coverage instruction when tasks.length>=3. Tested in plan-check-tasks.test.ts 'AC3: a five-item plan where no item lists AC3…'
- ✓ **AC4**: The same prompt asks for every item with an empty check, named. Tested in plan-check-tasks.test.ts 'AC4: … item 2 has no check command…', which checks that the prompt shows 'Check: none' for item 2
- ✓ **AC5**: startItem enqueues without resume and clears sessionId; afterBuild commits `<slug>: <id> item N/M: title` excluding docs/agentic, then continueAt('checks') runs the full check. Tested in tasks.test.ts 'four items…' and item-flow.test.ts AC5 (review diff, no audit files in item commits)
- ✓ **AC6**: checks.verify uses checkFor (the item's command), with fix rounds unchanged; settled on checks_failed marks the row failed and records 'stopped at item N of M'. Tested in tasks.test.ts 'item 3 check fails…' and 'fix rounds exhausted…', and restart-and-rounds.test.ts AC6
- ✓ **AC7**: The message hook sets limitHit on error_max_turns/error_max_budget_usd; settled starts one fresh continuation with continuing:true, and a second limit stops the ticket. Tested in tasks.test.ts 'MAX_TURNS on item 4…'
- ✓ **AC8**: The status hook sets a failed current row back to in_progress on running; a follow-up resumes that item's session; done items are left alone. Tested in tasks.test.ts 'MAX_TURNS on item 4… a message resumes at item 4' (commits unchanged, item 1 run once)
- ✓ **AC9**: Rows persist in ticket_tasks; current() is the first row not done; runStart rewrites a fresh resume into the current item's prompt. Tested in item-flow.test.ts AC9 and restart-and-rounds.test.ts R10
- ✓ **AC10**: artifacts writes tasks.md from renderProgress; a milestone after each item done or stopped. Tested in item-flow.test.ts 'AC10: tasks.md at the end…' (statuses, shas, notes, audit commit per item, writesAudit asks) and 'AC14 and AC10'
- ✓ **AC11**: commitItem returns null when nothing is staged; renderProgress shows 'no changes'. Tested in tasks.test.ts 'an item with no changes…' and item-flow.test.ts AC10 ('| 2 | Step 2 | done | no changes |')
- ✓ **AC12**: checks/index.ts adds meta.scope; renderVerification has a Check column (scope or 'full check') next to Round. Asserted in tasks.test.ts 'four items…' (renderVerification shows '| item 2 |' and '| full check |')
- ✓ **AC13**: ship.ts decisions() reads every assistant item's 'Decided without you' section. Tested in ship.test.ts 'decisions() collects the lines of several item summaries (items 1 and 3)'
- ✓ **AC14**: fields gives taskProgress {n,total,title,stopped}; board.js taskText is added to the needs-you row, working row and chip. Tested in item-flow.test.ts 'AC14 and AC10: item 3 of 7 is running…'
- ✓ **AC15**: ship.ts commitWork returns when nothing is staged; item commits are not rewritten. Tested in test/features/tasks/ship-items.test.ts 'AC15…'
- ✓ **AC16**: The runner adds up costs across runs; tested in item-flow.test.ts 'AC16: the cost is the sum of every run…' (a continuation and a fix round included)

### Planned tests

- ✓ **gates: plan output stores the task list and plan.md shows it (AC1)**: test/features/gates/gates.test.ts:284
- ✓ **gates: plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items**: Merged into gates.test.ts:284 (asserts <tasks>, 'no item lists', and no block for 2 items)
- ✓ **gates: plan check with an uncovered AC sends the plan to you (AC3)**: test/features/gates/plan-check-tasks.test.ts 'AC3: …'
- ✓ **gates: an item with an empty check reported as a problem waits for you (AC4)**: test/features/gates/plan-check-tasks.test.ts 'AC4: …'
- ✓ **tasks: two items build in one run as today (AC2)**: test/features/tasks/tasks.test.ts:58; also item-flow.test.ts:10
- ✓ **tasks: four items: four fresh sessions, item checks, four commits, full check once, review sees all (AC5)**: tasks.test.ts:70 and item-flow.test.ts:24 (review diff and audit-folder separation)
- ✓ **tasks: item 3 check fails: a fix in its session, then item 4 (AC6)**: tasks.test.ts:91
- ✓ **tasks: fix rounds exhausted: checks_failed, stopped at item 3 of 5 (AC6)**: tasks.test.ts:103; also restart-and-rounds.test.ts:27
- ✓ **tasks: MAX_TURNS on item 4: one fresh continuation, then failed at item 4 (AC7)**: tasks.test.ts:115
- ✓ **tasks: a message after failing at item 4 works on item 4 and doesn't touch items 1–3 (AC8)**: Merged into tasks.test.ts:115 (second half: message, item 1 run once, earlier commits unchanged)
- ✓ **tasks: interrupted at item 2 resumes at item 2 (AC9)**: item-flow.test.ts:40; also restart-and-rounds.test.ts:6
- ✓ **tasks: tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks (AC10)**: item-flow.test.ts:71 and :59
- ✓ **tasks: an item with no changes is done with no commit (AC11)**: tasks.test.ts:138; tasks.md 'no changes' asserted in item-flow.test.ts:79
- ✓ **tasks: verification.md marks item checks and the full check (AC12)**: Merged into tasks.test.ts:70 (renderVerification asserts '| item 2 |' and '| full check |')
- ✓ **tasks: card text item 3 of 7 (AC14)**: item-flow.test.ts:59
- ✓ **tasks: ticket cost sums all runs (AC16)**: item-flow.test.ts:90
- ✓ **tasks: unit tests for noteOf and renderProgress**: tasks.test.ts:148 and :165
- ✓ **ship: decisions() collects lines from several item summaries (AC13)**: test/features/ship/ship.test.ts:706
- ✓ **ship: ship with nothing uncommitted adds no empty commit and keeps item commits (AC15)**: Moved to test/features/tasks/ship-items.test.ts 'AC15: …'

### Suggestions

- **A restart leaves the item shown as 'in progress' in tasks.md** (`src/features/tasks/index.ts`): STOPPED includes `interrupted`, so the card correctly says 'stopped at item N of M'. But `markInterrupted` doesn't call the `status` hook, and tasks doesn't use the new `restarted` hook, so tasks.md still shows the item as 'in progress'. Resuming works either way (AC9 passes). A `restarted` handler that marks the current row `failed` and records `stopped at item N of M` would make the audit trail match what the card says.
- **A failing full check reads as 'stopped at item M of M'** (`src/features/tasks/index.ts`): After every item is done, `fields` reports `n = total` and the title 'full check and review'. When the full check then ends in checks_failed, the card says 'stopped at item 5 of 5', which suggests item 5 failed rather than the full check. Consider showing something like 'stopped at the full check' when there is no current row.
- **The diff includes a lot that isn't part of this ticket**: Beside the tasks work, the diff has the retro and instruction-proposal feature, the MAX_TICKET_USD cost cap, the Now/History drawer, `npm run link`, the `gh run view` branch lookup and more. Some of it is needed here (the item prompt uses `safeNetworkHint(branch)`), so these look like changes merged in from the base branch. Check that the PR's base is current, so the review and the pull request show only this ticket's changes.
