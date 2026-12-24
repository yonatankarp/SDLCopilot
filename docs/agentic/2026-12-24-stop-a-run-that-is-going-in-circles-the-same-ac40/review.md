# Review: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| | |
|---|---|
| Ticket | `t-my1fib20-ac40` |
| Rounds | 2 |

## Round 1: passed

2026-12-24 11:13:20 UTC · strong (high), opus

I found nothing blocking. The change matches the spec and the plan. The core gains `Run.stop` and a `stopped` hook. The new `loops` feature owns `LOOP_LIMIT`, reads it at each run's start and spots repeated failing Bash commands (with timings ignored) and undone edits. A trip ends the run at Decision needed: the cost so far still counts, nothing after the run happens, and the card, the Decision needed screen and the Debug stop box all show what looped. Every test the plan names is in the diff, in the runner's test file and the loops feature's own test file. I have three small suggestions.

### Acceptance criteria

- ✓ **AC1**: `watch.ts` `loopWatch` trips when the failure-key list reaches the limit, and `runner.ts` `stopRun` plus the `finally` `stopped` branch adds the card and sets `needs_decision`. Test "three identical failures stop the run, naming the command and the count" checks the status, the exact card text and that 3 tool_results are stored.
- ✓ **AC2**: `normalizeOutput` replaces ISO times, clock times and durations. Tests "failures that differ only in timings count as the same" and "normalizeOutput ignores durations and timestamps, not counts".
- ✓ **AC3**: Counts are left alone in `normalizeOutput`. Test "a failing command whose output changes is not stopped" (4/3/2/1 failed ends done, no `stopped` item).
- ✓ **AC4**: The exit code is part of the key, and successful Bash calls return early. Test "different exit codes, or a success, don't count" covers exits 1/2/1, fail, fail then success, and three successes.
- ✓ **AC5**: `change()` counts direction flips per sorted hash pair. Test "undoing the same edit three times stops the run": the 4th edit trips (4 results) with the exact card, A→B→C→D ends done, and failed Edits don't count.
- ✓ **AC6**: A Write's transition goes from `lastWrite` to the new content. Test "writing back earlier content three times stops the run" trips on the 5th Write.
- ✓ **AC7**: In the runner, the cost update runs before `break`, `success = null` when stopped, and the status is `needs_decision`, not failed or cancelled. Runner tests "...keeps its cost" (cost 0.03, no failed or cancelled in the log) and "...runs nothing after it" (`checkCalls` 0, no done). The loops test "a reply after a trip starts counting from zero" uses a new watch per run (WeakMap keyed by Run).
- ✓ **AC8**: The loops feature has no auto-approve special case. Test "auto-approve tickets stop the same way".
- ✓ **AC9**: `recorder.stopped` sets `meta.stop`, and `debug.js` `stopBox` shows the kind, the command and exit code or the file, and the count with the limit. The calls that counted are marked `looped` with the note "counted by the loop breaker". Tests "the run's Debug record names the loop" and "outcome names a stopped run's reason".
- ✓ **AC10**: `runStart` skips the watch when the limit is 0. Test "LOOP_LIMIT 0 turns it off".
- ✓ **AC11**: `loopLimit` with `LOOP_SETTINGS.check`, and a getter in `app.ts` read at each run's start. Tests: the `loopLimit` unit test, "a changed limit applies to the next run", the app.test cases for 1/-2/2.5/abc on save and "1" at start, and "LOOP_LIMIT saves 0, 2 and 5 and needs no restart". The Settings screen row and the docs row are both added.
- ✓ **AC12**: The tests are in `test/core/runner.test.ts` and the feature's own `test/features/loops/loops.test.ts`, which reuses `setup` from `test/lab.ts`.

### Planned tests

- ✓ **runner: a feature's stop ends the run at Decision needed with its card and keeps its cost**: `test/core/runner.test.ts`: checks the status, cost 0.03, one `stopped` item, no `error` item, no failed or cancelled in the log, and `meta.stop` {by:'test'}.
- ✓ **runner: a stopped run whose query still ends in success runs nothing after it**: `test/core/runner.test.ts`: `needs_decision`, `checkCalls` 0, no done.
- ✓ **runner: a stop without interrupt aborts the query and still ends at Decision needed**: `test/core/runner.test.ts`: `stoppable("none")`.
- ✓ **runner: a cancel before or during a stop wins**: `test/core/runner.test.ts`: both orders end cancelled with no `stopped` item.
- ✓ **runner: stop is accepted once**: `test/core/runner.test.ts`: only the first text is stored.
- ✓ **loops AC1: three identical failures stop the run, naming the command and the count**: `loops.test.ts`.
- ✓ **loops AC2: failures that differ only in timings count as the same, plus the normalizeOutput unit test**: `loops.test.ts`: both tests.
- ✓ **loops AC3: a failing command whose output changes is not stopped**: `loops.test.ts`.
- ✓ **loops AC4: different exit codes, or a success, don't count**: `loops.test.ts`: all three cases.
- ✓ **loops R2: identical failures count across other calls**: `loops.test.ts`.
- ✓ **loops R1: a subagent's failing calls count**: `loops.test.ts`: `parent_tool_use_id` 'agent-1'.
- ✓ **loops AC5: undoing the same edit three times stops the run**: `loops.test.ts`: the trip on the 4th edit with the exact card, A→B→C→D ends done, failed Edits don't count.
- ✓ **loops AC6: writing back earlier content three times stops the run**: `loops.test.ts`: 5 results.
- ✓ **loops AC7: a reply after a trip starts counting from zero**: `loops.test.ts`. The cost assertion is weak (see the first finding).
- ✓ **loops AC8: auto-approve tickets stop the same way**: `loops.test.ts`.
- ✓ **loops AC9: the run's Debug record names the loop**: `loops.test.ts`: the command case checks every field and the toolUseIds. The edit case checks loop, file, count, limit and reason, using Writes with limit 2 instead of 3.
- ✓ **loops AC10: LOOP_LIMIT 0 turns it off**: `loops.test.ts`.
- ✓ **loops AC11: a changed limit applies to the next run**: `loops.test.ts`.
- ✓ **loops AC11: loopLimit unit test**: `loops.test.ts`: bad values (including empty) are rejected, 0/2/5 return those numbers, undefined returns 3.
- ✓ **loops R11: only one trip per run**: `loops.test.ts`: lag 2.
- ✓ **app: invalid values are refused, on save and at start (LOOP_LIMIT cases)**: `test/core/app.test.ts`: four save cases plus `reject({LOOP_LIMIT:'1'})`.
- ✓ **app: LOOP_LIMIT saves 0, 2 and 5 and needs no restart**: `test/core/app.test.ts`.
- ✓ **model: outcome names a stopped run's reason**: `test/features/debug/model.test.ts`.

### Suggestions

- **The AC7 loops test's cost check would pass even if the stopped run's cost were dropped** (`test/features/loops/loops.test.ts`): In "a reply after a trip starts counting from zero", the fake's second run reports `total_cost_usd` 0.04, which is the whole session's total. So `costUsd === 0.04` holds whether or not the stopped run's $0.02 was added to the ticket when it stopped. The runner test "a feature's stop ... keeps its cost" does prove it (0.03 after the stop), so AC7 is still covered. To make this test prove it too, check `costUsd >= 0.02` right after the trip, before sending the reply.
- **The stop card shows raw backticks** (`public/js/core/conversation.js`): `registerItem("stopped", ...)` and the "Why it stopped" `<p>` in `public/js/core/statuses.js` put `stop.text` in as plain text. The words include markdown backticks (`` `npm test` ``, `` `src/app.ts` ``), so they show literally. User and assistant cards go through `md()`. Rendering the stop text with `md()`, or building a `<code>` element for the command or file, would make the card easier to read.
- **A cancel after a stop leaves the stop's grace timer running** (`src/core/runner.ts`): `stopRun` sets `slot.grace`. If a cancel arrives before the result, `cancel()` sets `slot.grace` again, and `finally` clears only the newer timer. The stop's timer still fires `abort.abort()` 5s later. That is harmless here, because that run's controller is finished and `success` is null, but it keeps the event loop alive for a while. Clearing the old timer before setting a new one in `cancel()` would avoid this.

## Round 1: passed

2026-12-24 15:36:38 UTC · strong (high), opus

The only new change is a merge from main: the repo-memory feature and the ship check that waits only for required checks. It fits in cleanly with the loop breaker. `SETTINGS` lists `LOOP_SETTINGS` after `CORE_SETTINGS` and `MEMORY_SETTINGS` before `MODEL_SETTINGS`. The app test's refusal cases cover both `MEMORY` and the four `LOOP_LIMIT` values. The configuration guide and the Settings screen show both settings, and nothing in the merge touches the loop-breaker code. Every acceptance criterion and planned test is still met. The three earlier suggestions are still open, because the code they point at hasn't changed.

### Acceptance criteria

- ✓ **AC1**: loops.test.ts "three identical failures stop the run, naming the command and the count": `needs_decision`, the exact card text, 3 tool_result items.
- ✓ **AC2**: loops.test.ts "failures that differ only in timings count as the same" plus the `normalizeOutput` unit test; `watch.ts` `normalizeOutput`.
- ✓ **AC3**: loops.test.ts "a failing command whose output changes is not stopped": ends done, no `stopped` item.
- ✓ **AC4**: loops.test.ts "different exit codes, or a success, don't count" (three cases); the exit code is part of the failure key in `watch.ts`.
- ✓ **AC5**: loops.test.ts "undoing the same edit three times stops the run": trips on the 4th edit with the exact card; A→B→C→D ends done; failed Edits don't count.
- ✓ **AC6**: loops.test.ts "writing back earlier content three times stops the run": trips on the 5th Write.
- ✓ **AC7**: runner.test.ts "…keeps its cost" (cost 0.03, no failed or cancelled status) and "…runs nothing after it" (checkCalls 0); loops.test.ts "a reply after a trip starts counting from zero". The cost assertion in the loops test is weak (F1).
- ✓ **AC8**: loops.test.ts "auto-approve tickets stop the same way".
- ✓ **AC9**: `recorder.ts` `stopped()` sets `meta.stop`; `debug.js` `stopBox`; loops.test.ts "the run's Debug record names the loop"; model.test.ts "outcome names a stopped run's reason".
- ✓ **AC10**: loops.test.ts "LOOP_LIMIT 0 turns it off"; `loops/index.ts` creates no watch when the limit is 0.
- ✓ **AC11**: `loopLimit` unit test; "a changed limit applies to the next run"; app.test.ts LOOP_LIMIT refusal cases on save plus `reject({LOOP_LIMIT:'1'})` at start, still there after the merge alongside MEMORY; "LOOP_LIMIT saves 0, 2 and 5 and needs no restart".
- ✓ **AC12**: The runner tests are in the existing `test/core/runner.test.ts`, and the loops tests are in the feature's own `test/features/loops/loops.test.ts`. Both use `setup` from `test/lab.ts`.

### Planned tests

- ✓ **runner: a feature's stop ends the run at Decision needed with its card and keeps its cost**: `test/core/runner.test.ts`: checks the status, cost 0.03, one `stopped` item, no `error` item, no failed or cancelled in the log, and `meta.stop` {by:'test'}.
- ✓ **runner: a stopped run whose query still ends in success runs nothing after it**: `test/core/runner.test.ts`: `needs_decision`, `checkCalls` 0, no done.
- ✓ **runner: a stop without interrupt aborts the query and still ends at Decision needed**: `test/core/runner.test.ts`: `stoppable("none")`.
- ✓ **runner: a cancel before or during a stop wins**: `test/core/runner.test.ts`: both orders end cancelled with no `stopped` item.
- ✓ **runner: stop is accepted once**: `test/core/runner.test.ts`: only the first text is stored.
- ✓ **loops AC1: three identical failures stop the run, naming the command and the count**: `loops.test.ts`.
- ✓ **loops AC2: failures that differ only in timings count as the same, plus the normalizeOutput unit test**: `loops.test.ts`: both tests.
- ✓ **loops AC3: a failing command whose output changes is not stopped**: `loops.test.ts`.
- ✓ **loops AC4: different exit codes, or a success, don't count**: `loops.test.ts`: all three cases.
- ✓ **loops R2: identical failures count across other calls**: `loops.test.ts`.
- ✓ **loops R1: a subagent's failing calls count**: `loops.test.ts`: `parent_tool_use_id` 'agent-1'.
- ✓ **loops AC5: undoing the same edit three times stops the run**: `loops.test.ts`: the trip on the 4th edit with the exact card, A→B→C→D ends done, failed Edits don't count.
- ✓ **loops AC6: writing back earlier content three times stops the run**: `loops.test.ts`: 5 results.
- ✓ **loops AC7: a reply after a trip starts counting from zero**: `loops.test.ts`. The cost assertion is weak (F1).
- ✓ **loops AC8: auto-approve tickets stop the same way**: `loops.test.ts`.
- ✓ **loops AC9: the run's Debug record names the loop**: `loops.test.ts`: the command case checks every field and the toolUseIds. The edit case checks loop, file, count, limit and reason, using Writes with limit 2 instead of 3.
- ✓ **loops AC10: LOOP_LIMIT 0 turns it off**: `loops.test.ts`.
- ✓ **loops AC11: a changed limit applies to the next run**: `loops.test.ts`.
- ✓ **loops AC11: loopLimit unit test**: `loops.test.ts`: bad values (including empty) are rejected, 0/2/5 return those numbers, undefined returns 3.
- ✓ **loops R11: only one trip per run**: `loops.test.ts`: lag 2.
- ✓ **app: invalid values are refused, on save and at start (LOOP_LIMIT cases)**: `test/core/app.test.ts`: four save cases (still there after the merge, next to the MEMORY case) plus `reject({LOOP_LIMIT:'1'})`.
- ✓ **app: LOOP_LIMIT saves 0, 2 and 5 and needs no restart**: `test/core/app.test.ts`.
- ✓ **model: outcome names a stopped run's reason**: `test/features/debug/model.test.ts`.

### Previous round

- ● still open (suggestion): **The AC7 loops test's cost check would pass even if the stopped run's cost were dropped**
- ● still open (suggestion): **The stop card shows raw backticks**
- ● still open (suggestion): **A cancel after a stop leaves the stop's grace timer running**

### Suggestions

- **The AC7 loops test's cost check would pass even if the stopped run's cost were dropped** (`test/features/loops/loops.test.ts`): In "a reply after a trip starts counting from zero", the fake's second run reports `total_cost_usd` 0.04, which is the whole session's total. So `costUsd === 0.04` holds whether or not the stopped run's $0.02 was added to the ticket when it stopped. The runner test "a feature's stop ... keeps its cost" does prove it (0.03 after the stop), so AC7 is still covered. To make this test prove it too, check `costUsd >= 0.02` right after the trip, before sending the reply.
- **The stop card shows raw backticks** (`public/js/core/conversation.js`): `registerItem("stopped", ...)` and the "Why it stopped" `<p>` in `public/js/core/statuses.js` put `stop.text` in as plain text. The words include markdown backticks (`` `npm test` ``, `` `src/app.ts` ``), so they show literally. User and assistant cards go through `md()`. Rendering the stop text with `md()`, or building a `<code>` element for the command or file, would make the card easier to read.
- **A cancel after a stop leaves the stop's grace timer running** (`src/core/runner.ts`): `stopRun` sets `slot.grace`. If a cancel arrives before the result, `cancel()` sets `slot.grace` again, and `finally` clears only the newer timer. The stop's timer still fires `abort.abort()` 5s later. That is harmless here, because that run's controller is finished and `success` is null, but it keeps the event loop alive for a while. Clearing the old timer before setting a new one in `cancel()` would avoid this.
