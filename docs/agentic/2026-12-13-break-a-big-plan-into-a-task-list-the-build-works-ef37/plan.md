# Plan: Break a big plan into a task list the build works through one item at a time

| | |
|---|---|
| Ticket | `t-mxlx6881-ef37` |
| State | approved |
| Checks | `npm test && npm run check` |
| Versions | 1 |

## Plan

## Goal
When a plan has 3 or more task-list items, the build works through them in order. Each item runs in a fresh session, then its own check runs, then the server commits it and records progress in a server-kept `tasks.md`. After the last item, the full check and the review run on the whole change. A failure resumes at the failed item. Plans with 0 to 2 items build exactly as today.

## Changes

### 1. `src/features/gates/prompts.ts`
- New exported type: `TaskItem = { n: number; title: string; does: string; criteria: string[]; checkCommand: string }`.
- `PlanOutput` gets `tasks: TaskItem[]`. `PLAN_SCHEMA` gets a required `tasks` array of objects with these properties, all required, `additionalProperties: false`:
  - `n` (integer, 1-based)
  - `title` (string)
  - `does` (string, "what it changes, pointing at the plan's Changes")
  - `criteria` (array of strings, AC ids)
  - `checkCommand` (string, "one command that proves this item")
- `planPrompt`: add a paragraph after the `checkCommand` paragraph. It asks for `tasks`, an ordered list of small items, each buildable in one run and each with its own check command that passes once that item is done. Each item lists the ACs it helps prove, and every AC must be listed by some item. A small change gets one or two items.
- New `renderTasks(tasks: TaskItem[]): string`. It returns a Markdown numbered list. Each line is `N. **title**: does (AC1, AC2) Check: \`cmd\`` (or `Check: none`). An empty list returns `""`.
- `planCheckPrompt(spec, note, plan, checkCommand, tasks: TaskItem[])`: new parameter. When `tasks.length >= 3`, append a `<tasks>` block (renderTasks) and this instruction: "The build works through this list one item at a time. Report as a problem every acceptance criterion that no item lists, and every item whose check command is empty (name the item)." Also tell the checker to mark a criterion `covered: false` when no item lists it. With fewer than 3 items, leave the block and instruction out.
- `Handoff` gets `tasks: TaskItem[]`. `handoff()` reads them from the latest plan item's `meta.tasks` (`[]` if missing or not an array).
- New `itemPrompt(h: Handoff, n: number, progress: string, opts: { continuing: boolean; note: string }): string`. It contains:
  - the spec (or request) and the plan, in the same tags as `buildPrompt`
  - `<tasks>` (renderTasks)
  - `<progress>` (the tasks.md text)
  - the instruction: "Do only item N: <title>. Earlier items are done and committed; don't redo them. Don't start later items." When `continuing`: "A previous run on this item stopped at its turn or budget limit; its uncommitted work is in the worktree. Continue it."
  - the check sentence: "When you finish, the server runs this item's check (`cmd`) …", or "No check was agreed for this item."
  - the same "Decided without you" summary instruction as `buildPrompt`, plus `SAFE_NETWORK_HINT` and the reviewer note if one was given

### 2. `src/features/gates/index.ts`
- `documentReady("plan")`:
  - Parse `out.tasks` with a new local `parseTasks(v: unknown): TaskItem[]`. It keeps only entries with a string title, renumbers them 1..n in order, and coerces missing `criteria` to `[]` and missing `checkCommand` to `""`. A missing or unreadable value gives `[]`.
  - Store the result as `meta.tasks` on the plan item.
  - Pass it to `planCheckPrompt`.
- `decide` (plan approved): replace the single `enqueue(buildPrompt…)` with:
  ```ts
  const h = handoff(store, ticketId);
  if (!core.feature<{ start: (id: string, note: string) => boolean }>("tasks")?.start(ticketId, feedback)) enqueue(ticketId, buildPrompt(feedback, checkCommand, h));
  ```
- `renderDoc` for `plan`: when `current.meta.tasks` has items, add a `## Task list` section (renderTasks) after `## Plan`.
- `planChecked` needs no change: the checker reports missing AC coverage and empty item checks as uncovered criteria or problems, and either one already sends the plan to you.

### 3. `src/core/feature.ts` and `src/core/runner.ts`
- Add `continueAt: (step: string, ctx: Omit<StepContext, "next">) => Promise<void>` to `Core`. It runs the after-build steps starting **at** the named step. In runner.ts it is `stepsFrom(features.filter((f) => f.afterBuild).findIndex((f) => f.name === step), ctx)`; if the name isn't found, it does nothing (`Promise.resolve()`).

### 4. New `src/features/tasks/tasks.ts` (pure helpers, no core)
- `MIN_ITEMS = 3`.
- `Row = { n; title; state: "pending" | "in_progress" | "done" | "failed"; commit: string | null; check: "passed" | "failed" | "none" | null; note: string; continued: boolean }`.
- `noteOf(result: string): string`. It takes the first non-empty paragraph, cut to 300 characters with "…" added when cut. If the result has a "Decided without you" section (same regex as `ship.ts` `decisions`), it appends that whole section.
- `renderProgress(t: Ticket, rows: Row[], total: number): string`, which produces tasks.md:
  - the heading `# Tasks: <title>`
  - `Progress: D of M done`
  - a table `| # | Item | Status | Commit | Check |`, with the commit as a 7-char sha, or `no changes` when done with no commit, otherwise `-`
  - then `## Notes` with `### Item N: title` and the note for each item that has one

  With no rows it returns `null`.
- `commitItem(worktree: string, message: string): string | null`, using `labGit(worktree)`:
  - `git add -A -- . ":(exclude)docs/agentic"` (use `ARTIFACTS_ROOT`)
  - if `git diff --cached --name-only` is empty, return `null`
  - otherwise `git commit --no-verify -m message`, then return `git rev-parse HEAD` trimmed

### 5. New `src/features/tasks/index.ts`: the `tasks()` feature
- `migrations`: `["CREATE TABLE ticket_tasks (ticket_id TEXT NOT NULL, n INTEGER NOT NULL, title TEXT NOT NULL, state TEXT NOT NULL, commit_sha TEXT, check_result TEXT, note TEXT NOT NULL DEFAULT '', continued INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (ticket_id, n))"]`.
- Internal helpers:
  - `rows(id)` reads the rows ordered by `n`
  - `update(id, n, patch)` changes one row
  - `current(id)` returns the first row whose state isn't `done`, or undefined
  - `itemMode(id)` is true when `rows(id).length > 0`
  - `limitHit = new Map<string, boolean>()`
- `api.start(ticketId, note)`:
  - Reads `handoff(store, ticketId).tasks`. With fewer than `MIN_ITEMS`, it returns false (gates builds as today).
  - Otherwise it deletes any existing rows for the ticket, inserts every item as `pending`, sets item 1 to `in_progress`, and calls `milestone(ticketId, "tasks planned")`.
  - It enqueues `itemPrompt(h, 1, progressText, { continuing: false, note })` with `{ label: "item 1 of M" }` and no `resume`, so the session is fresh. Then it returns true.
- `api.checkFor(ticket): { command: string; label: string } | null`:
  - not item mode: null
  - a current item exists: `{ command: item's checkCommand, label: "item N" }`
  - all items done: `{ command: core.view(ticket).checkCommand ?? "", label: "full check" }`
- `afterBuild` step `advance({ ticket, job, signal, next })`. It is placed after checks and before review (see app.ts).
  - Not item mode, or no current item: `next()`.
  - Otherwise, for current item N:
    - Set `check` from the last `check` item for this item (`passed`, or `none` when there is none), and call `commitItem(worktree, `${PRODUCT_SLUG}: ${ticket.id} item ${N}/${M}: ${title}`)`.
    - If committing throws: add an error item with git's message, mark the row `failed`, set status `failed`, and return.
    - Otherwise mark the row `done` with its commit, then call `milestone(id, `item ${N} of ${M} done`)` (the audit commit writes tasks.md).
    - If there is a next item: mark it `in_progress` and enqueue its `itemPrompt` with label `item N+1 of M`, fresh, with no counters.
    - If it was the last item: `core.continueAt("checks", { ticket: store.getTicket(id)!, job: { ...job, counters: {} }, signal })`. checks now runs the full command. When that passes, `advance` finds no current item and calls `next()`, which goes on to review.
- `on.message(run, msg)`: when the run is a build phase run (not fix, not ownSession), item mode, and `msg.type === "result"`:
  - on success, save `noteOf(msg.result)` into the current row's note
  - on subtype `error_max_turns` or `error_max_budget_usd`, set `limitHit` for the ticket
- `on.settled(id, status)`:
  - If `limitHit` is set for the ticket and status is `failed`: delete the entry. If the current row isn't `continued`, set `continued = 1` and enqueue `itemPrompt(..., { continuing: true })` with label `item N of M, continued`, fresh. Otherwise mark the row `failed`.
  - On any other `failed`, `checks_failed`, `cancelled` or `needs_decision`, with a current row: mark it `failed`, and call `milestone(id, `stopped at item ${N} of ${M}`)`.
- `on.status(ticket, status)`: when status is `running` and the current row is `failed`, set it back to `in_progress`. This covers a follow-up message, which resumes that item's session (`resume: true`). checks then runs that item's check, and `advance` carries on from there. Done items are never re-run.
- `fields: (t) => ({ taskProgress: itemMode ? { n, total, title, stopped } : null })`.
  - While items remain, `n` and `title` come from the current item. Once all are done: `n = total` and title `"full check and review"`.
  - `stopped` is `!statuses[t.status].followUp === false`, that is, a followUp (resting) status.
- `artifacts: (t) => ({ "tasks.md": renderProgress(t, rows(t.id), rows.length) })`.

### 6. `src/features/checks/index.ts`
- `verify`: `const scoped = core.feature<{ checkFor: (t: Ticket) => { command: string; label: string } | null }>("tasks")?.checkFor(ticket)`, then `const command = scoped ? scoped.command : core.view(ticket).checkCommand`. Add `scope: scoped?.label ?? null` to the check item's meta. Everything else, fix rounds included, stays as it is.
- `renderVerification`: add a `Check` column with `m.scope ?? "full check"`.

### 7. `src/app.ts`
- Import `tasks` and add `tasks()` right after `checks({...})` and before `review(...)`.

### 8. `public/js/core/board.js`
- Add `taskText(t)`. It returns `null` when `t.taskProgress` is null. Otherwise it returns `stopped at item N of M` when `stopped`, else `item N of M: title`.
- Add it to the parts of `needsRow` and of the running and stopped row builders, the same way `t.summary?.line` is joined, using `.filter(Boolean)`.

### 9. Docs
- `docs/guide/` (the page describing the build, e.g. the workflow guide): add a short "Task lists" paragraph covering the 3-item threshold, per-item check, commit and tasks.md.

### Tests (test/…, with the fake query in `test/lab.ts`)
- `test/features/gates.test.ts`:
  - "plan output stores the task list and plan.md shows it" (AC1)
  - "plan check prompt lists tasks and asks for AC coverage and item checks when ≥3 items" (AC3, AC4, prompt level)
  - "plan check with an uncovered AC from the list sends the plan to you" (AC3: fake checker output with AC3 `covered: false`, status `plan_review`)
  - "an item with an empty check reported as a problem waits for you" (AC4)
- New `test/features/tasks.test.ts`, run against a temporary git repo:
  - "two items build in one run as today" (AC2: one build run, no rows, no tasks.md, `taskProgress` null)
  - "four items: four fresh sessions, item checks, four commits, full check once, review sees all" (AC5: assert the `git log` messages `item 2/4: …`, no commit touches `docs/agentic` apart from the audit commits, and the check items' scopes are `item 1..4` then `full check`)
  - "item 3 check fails: a fix in its session, then item 4" and "fix rounds exhausted: checks_failed, stopped at item 3 of 5" (AC6)
  - "MAX_TURNS on item 4: one fresh continuation, then failed at item 4" (AC7: fake result `error_max_turns`)
  - "a message after failing at item 4 works on item 4 and doesn't touch items 1–3" (AC8)
  - "interrupted at item 2 resumes at item 2" (AC9: mark the ticket interrupted, send a message, and assert item 2's check and commit come next)
  - "tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks" (AC10)
  - "an item with no changes is done with no commit" (AC11)
  - "verification.md marks item checks and the full check" (AC12)
  - "card text item 3 of 7" (AC14: `taskProgress` via `lab.view`)
  - "ticket cost sums all runs" (AC16)
  - unit tests for `noteOf` and `renderProgress`
- `test/features/ship.test.ts`:
  - "decisions() collects lines from several item summaries" (AC13)
  - "ship with nothing uncommitted adds no empty commit and keeps item commits" (AC15)

## Verification
- `npm test && npm run check`.
- How each acceptance criterion is proved:

  | AC | Test |
  |---|---|
  | AC1 | gates "plan output stores the task list" |
  | AC2 | tasks "two items build in one run" |
  | AC3 | gates prompt test and "uncovered AC" |
  | AC4 | gates "empty check" |
  | AC5 | tasks "four items" |
  | AC6 | tasks "item 3 check fails" (both tests) |
  | AC7 | tasks "MAX_TURNS on item 4" |
  | AC8 | tasks "message after failing at item 4" |
  | AC9 | tasks "interrupted at item 2" |
  | AC10 | tasks "tasks.md …" |
  | AC11 | tasks "no changes" |
  | AC12 | tasks "verification.md" |
  | AC13 | ship "decisions() several items" |
  | AC14 | tasks "card text" (plus a manual look at the board) |
  | AC15 | ship "no empty commit" |
  | AC16 | tasks "cost sums all runs" |

## Risks and open questions
- R10 says a retry or message "restarts" the current item. This plan does it by resuming that item's last session with your message, so the item's context and uncommitted work stay. It does not start a brand-new session. If the session hit its limit, the resumed run starts with a large context.
- The plan check's AC coverage relies on the checking model following the new prompt. The server does not compare the list with the ACs mechanically.
- `taskProgress` on the running row depends on which row builders exist in `board.js`. The builder adds it wherever `summary.line` or the status label is shown.
- Item commits come before audit commits in history, so audit commits record tasks.md separately. Both kinds of commit exclude each other's paths.

## Plan check: handed to you

Not buildable as is. The new tasks feature imports from the gates and artifacts features (handoff, itemPrompt, renderTasks, TaskItem, ARTIFACTS_ROOT), which test/core/architecture.test.ts forbids, so `npm test` fails. The plan also never shows the task list on the plan review card (R2), gets the card's 'stopped at item N of M' wrong (R16), and resumes the old session where R10 says the item restarts.

- ✓ **AC1**: Step 1 adds `tasks` to PLAN_SCHEMA and PlanOutput. Step 2 parses it into the plan item's meta.tasks, and renderDoc adds a '## Task list' section to plan.md. Proved by the gates test 'plan output stores the task list and plan.md shows it'.
- ✓ **AC2**: tasks.start returns false below MIN_ITEMS, so gates enqueues buildPrompt as today, no rows are stored, and tasks.md and taskProgress are null. Proved by the tasks test 'two items build in one run as today'.
- ✓ **AC3**: With 3 or more items, planCheckPrompt appends the task list and an instruction to report every AC that no item lists. Proved by the gates prompt-level test, plus 'plan check with an uncovered AC…' for the wait-for-you path.
- ✓ **AC4**: The same prompt instruction asks the checker to name any item whose check command is empty. Proved by the gates prompt test and 'an item with an empty check reported as a problem waits for you'.
- ✓ **AC5**: In steps 4–5, start, advance and commitItem run fresh sessions in list order, one commit per item ('… item N/M: title'), and continueAt('checks') runs the full check once at the end. Step 6 scopes each check. Proved by the tasks test 'four items…' (git log messages, scopes, review diff). It still depends on fixing the architecture problem below.
- ✓ **AC6**: checkFor gives verify the item's command. Fix rounds resume the item's session through the existing verify logic, and advance commits the item and starts the next one. Proved by the tasks tests 'item 3 check fails…' and 'fix rounds exhausted: checks_failed, stopped at item 3 of 5'.
- ✓ **AC7**: on.message sets limitHit on error_max_turns or error_max_budget_usd. on.settled then enqueues one fresh itemPrompt with continuing:true and marks the row failed on a second hit. Proved by the tasks test 'MAX_TURNS on item 4…'.
- ✓ **AC8**: on.status sets the failed row back to in_progress, and the follow-up message resumes item 4's session with the message as its prompt. Done items aren't touched. Proved by the tasks test 'a message after failing at item 4…'. See the R10 problem: the plan resumes instead of restarting.
- ✓ **AC9**: markInterrupted fires no status hook, so the row stays in_progress and current() still returns item 2. Proved by the tasks test 'interrupted at item 2 resumes at item 2'.
- ✓ **AC10**: The tasks feature returns tasks.md as an artifact, a milestone is recorded after each item, and the existing writesAudit rule makes the agent ask. Proved by the tasks test 'tasks.md shows statuses, commits, checks, notes; audit commit after each item; agent write asks'.
- ✓ **AC11**: commitItem returns null when nothing is staged, and renderProgress shows 'no changes'. Proved by the tasks test 'an item with no changes is done with no commit'.
- ✓ **AC12**: Step 6 adds meta.scope to each check and a Check column to renderVerification; the existing Round column already gives the fix round. Proved by the tasks test 'verification.md marks item checks and the full check'.
- ✓ **AC13**: The existing decisions() in ship.ts already collects every assistant summary. Proved by the ship test 'decisions() collects lines from several item summaries'.
- ✓ **AC14**: fields.taskProgress plus taskText in board.js. Proved by the tasks test 'card text item 3 of 7', but that test only checks the API field. workingRow has no parts array, so the builder has to work out where the text goes.
- ✓ **AC15**: Existing commitWork returns without committing when nothing is staged. Proved by the ship test 'ship with nothing uncommitted adds no empty commit and keeps item commits'.
- ✓ **AC16**: Fresh sessions start from ticket.costUsd (priorCost) in runner.ts, so every run is added. Proved by the tasks test 'ticket cost sums all runs'.

### Problems

- Architecture rule broken: src/features/tasks would import `handoff`, `itemPrompt`, `renderTasks` and `TaskItem` from src/features/gates/prompts.ts, and `ARTIFACTS_ROOT` from src/features/artifacts/artifacts.ts. test/core/architecture.test.ts fails on any import from another feature, so `npm test` fails. These have to go through core.feature(...) APIs (gates exposes handoff but not itemPrompt), live in core, or be duplicated.
- R2 not done: the plan review card (renderDoc in public/js/features/gates.js) renders only `it.text` and the check command. The plan stores the list in meta.tasks and adds it only to plan.md, so the person approving never sees the task list.
- R16 wrong: `stopped` is set from statuses[t.status].followUp. done, pr_open, pr_needs_you and review_failed are followUp too, so a finished, PR-open or review-failed ticket would show 'stopped at item M of M'. Also, board.js has no 'stopped row builder': failed, cancelled and interrupted tickets show as chips (title and cost only), so 'stopped at item N of M' never appears for a ticket failed at an item (AC7/AC8) or interrupted (AC9).
- R10/R5 handled differently: the spec says a retry or message restarts the current item, and R5 says each item runs in a fresh session started from the spec, plan, task list and progress. The plan resumes the item's previous session with only the human's message as the prompt (noted under Risks). After a limit failure, that means resuming the session that just hit its limit. The `continued` flag is never reset, so a restarted item never gets its automatic continuation.
- R12/R13: when the continuation also hits a limit, on.settled marks the row failed only after the runner has already recorded the 'failed' milestone, and the plan adds no milestone after that. The committed tasks.md then shows the item still in progress instead of failed.
- The test paths don't match the repo: gates and ship tests live in test/features/gates/gates.test.ts and test/features/ship/ship.test.ts, not test/features/gates.test.ts and test/features/ship.test.ts. Other feature tests sit in per-feature folders, so test/features/tasks/tasks.test.ts would follow the convention.
