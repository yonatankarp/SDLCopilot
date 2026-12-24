# Plan: Stop a run that is going in circles: the same failing command, or the same file edited back and forth

| | |
|---|---|
| Ticket | `t-my1fib20-ac40` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Add a loop breaker that watches each agent run's tool calls. When a run repeats the same failing Bash command, or undoes the same edit, `LOOP_LIMIT` times, the lab stops it and the ticket moves to Decision needed. The stop shows as a plain-words card, on the Decision needed screen and in the Debug tab. `LOOP_LIMIT` is a live setting, declared by a new `loops` feature.

## Changes

### 1. Core: a feature can stop a run
**`src/core/feature.ts`**
- New exported type `RunStop = { text: string; meta: Record<string, unknown> }`. Doc: why a feature stopped a run; `text` is the card, `meta` is what Debug records.
- Add to `Run`: `stop: (why: RunStop) => void;` Doc: "Stops the run at once. The cost so far still counts, the run ends at Decision needed with `why.text` as its card, and nothing that follows a success runs. Accepted once per run, and ignored after a cancel."
- Add to `Hooks`: `stopped?: (run: Run, why: RunStop) => void;` Doc: "A feature stopped the run (Debug records why)."

**`src/core/runner.ts`** (inside `run()`)
- `let stopped: RunStop | null = null;` next to `capped`.
- Build `r` with `stop: (why) => stopRun(why)`. `stopRun` is a local `const`, declared before `r` and closing over `slot`, `abort` and `ticket`:
  - Return when `stopped || slot.cancelled || !active.has(ticket.id)`.
  - Set `stopped = why`, then `hook("stopped", r, why)`.
  - Settle this ticket's pending requests with `{ behavior: "deny", message: "The run was stopped: it was going in circles." }`, state `"expired"`.
  - If `slot.interrupt` is set: `slot.grace = setTimeout(() => abort.abort(), INTERRUPT_GRACE_MS); slot.interrupt().catch(() => abort.abort());`. Otherwise call `abort.abort()`.
- Items loop: when `stopped` is set, skip the result message's `error` item (`if (stopped && msg.type === "result" && item.kind === "error") continue;`). The stop card says why instead of "error_during_execution".
- Result branch: after the cost update, change `if (slot.cancelled) break;` to `if (slot.cancelled || stopped) break;`.
- After the loop: `if (!gotResult && !slot.cancelled && !stopped) failure = …`, and `if (slot.cancelled || stopped) success = null;`.
- `catch`: `if (!gotResult && !slot.cancelled && !stopped) failure = …`.
- `finally`: change the cancelled test to `(slot.cancelled && !success) || (abort.signal.aborted && !gotResult && !stopped)`. Then add `else if (stopped) { addItem(ticket.id, { kind: "stopped", text: stopped.text, meta: stopped.meta }); setStatus(ticket.id, "needs_decision"); }` before `else if (failure)`.
- Because `needs_decision` is `recorded`, the milestone and the `settled` hook follow as they do today.

**`src/core/statuses.ts`**: change the `needs_decision` comment to: "A fix run that left something only you can settle (its "## Needs you" section), or a run a feature stopped (the loop breaker): it waits, nothing runs."

**`src/features/debug/recorder.ts`**: add `stopped(why: RunStop): void { meta.stop = why.meta; save(); }`. The result's later `Object.assign` keeps `meta.stop`.
**`src/features/debug/index.ts`**: add `stopped: (run, why) => recordings.get(run)?.stopped(why)` to `on`.

### 2. The loops feature
**New `src/features/loops/watch.ts`**: pure detection, no core state. It imports only `node:crypto`, `node:path` and the `NewItem` type.
- `export type Trip = { loop: "command"; command: string; exitCode: number | null; count: number; limit: number; toolUseIds: string[] } | { loop: "edit"; file: string; count: number; limit: number; toolUseIds: string[] }`. `file` is the path the tool got.
- `export function exitCodeOf(text: string): number | null`: `/^Exit code (\d+)/` on the result text; `null` when there is no match.
- `export function normalizeOutput(text: string): string`, applied in this order:
  1. Drop a leading `Exit code N` line.
  2. ISO date-times `/\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?/g` → `<time>`.
  3. Clock times `/\b\d{1,2}:\d{2}(:\d{2}(\.\d+)?)?(\s?[AaPp][Mm])?\b/g` → `<time>`.
  4. Durations `/\b\d+(\.\d+)?\s?(ns|µs|us|ms|s|sec|secs|seconds?|m|min|mins|minutes?|h|hrs?|hours?)\b/gi` → `<dur>`.
  5. Trim trailing spaces on each line, then trim the whole text.

  Plain counts such as "3 failed" are left alone.
- `const hash = (s: string) => createHash("sha256").update(s).digest("hex")`.
- `export function loopWatch(limit: number)` returns `{ item(item: NewItem): Trip | null }`. State:
  - `calls: Map<toolUseId, { tool, input }>`
  - `failures: Map<key, string[]>`, where key = `hash(command + "\0" + exitCode + "\0" + normalizeOutput(text))` and the value is the toolUseIds.
  - `lastWrite: Map<file, string /*hash*/>`
  - `pairs: Map<key, { from: string; to: string; count: number; ids: string[] }>`, where key = `file + "\0" + [hash(a), hash(b)].sort().join("\0")`
  - `tripped = false`

  `item(item)` behaviour:
  - Once `tripped` is true, always return `null` (R11).
  - `kind === "tool"` with `meta.tool` of Bash, Edit or Write: save it in `calls` by `meta.toolUseId`, return `null`.
  - `kind === "tool_result"`: look up the call. With no call, return `null`.
  - **Bash**: only when `meta.isError`. Push the id under its failure key. When the list length reaches `limit`, trip `{ loop: "command", command: input.command, exitCode: exitCodeOf(text), count: length, limit, toolUseIds }`.
  - **Edit and Write**: skip when `meta.isError`.
    - An Edit is the transition `(hash(old_string), hash(new_string))` on `file_path`. It also deletes `lastWrite` for that file, because the content is no longer known.
    - A Write is the transition `(lastWrite.get(file), hash(content))`. Set `lastWrite` to `hash(content)` afterwards. A Write with no previous Write records nothing more.
    - When the transition's `from === to`, record nothing.
    - Otherwise take the pair entry. If it exists and its last direction is opposite (`entry.from === to && entry.to === from`), add 1 to `count` and push the id. If the direction is the same, change nothing. Set `entry.from/to` to this transition (a new entry starts at `count: 0`, `ids: [id]`).
    - When `count` reaches `limit`, trip `{ loop: "edit", file: file_path, count, limit, toolUseIds: ids }`.
  - On any trip, set `tripped = true`.
- `export function describeTrip(t: Trip, worktree: string): { text: string; reason: string }`:
  - `short(cmd)` takes the first line of the trimmed command. Cut it to 120 characters plus `…`, and append ` …` when there were more lines.
  - The file is `path.relative(worktree, file)` when that relative path doesn't start with `..` and isn't absolute; otherwise the file as given.
  - Command reason: `` ran `${short}` ${count} times with the same failure `` plus ` (exit code ${exitCode})` when it is known.
    Text: `` Stopped: ${reason}. Reply to send it back to work with new directions, or cancel. ``
  - Edit reason: `` undid the same change to `${rel}` ${count} times ``. Text: `` Stopped: ${reason}. Reply to send it back to work, or cancel. ``

**New `src/features/loops/index.ts`**
- `export const LOOP_SETTINGS: Settings = { LOOP_LIMIT: { meaning: "Times a run may repeat the same failing command, or undo the same edit, before it stops at Decision needed; 0 turns it off (default 3)", default: "3", check: (v, name) => void loopLimit(v, name) } }`.
- `export function loopLimit(v: string | undefined = LOOP_SETTINGS.LOOP_LIMIT.default, name = "LOOP_LIMIT"): number`. It throws `` `${name} must be 0 (off) or a whole number of 2 or more, not "${v}"` `` in these cases:
  - the value is empty after trimming;
  - `Number(v)` is not an integer;
  - the number is neither 0 nor 2 or more.

  Otherwise it returns the number.
- `export interface LoopSettings { readonly limit: number }`.
- `export const loops = (s: LoopSettings): FeatureFactory => () => { const watches = new WeakMap<Run, ReturnType<typeof loopWatch>>(); return { name: "loops", on: { … } }; }`
  - `runStart(run)`: read `s.limit` here, so the setting is live for each new run. When it is not 0, `watches.set(run, loopWatch(limit))`.
  - `item(run, item)`: `const trip = watches.get(run)?.item(item);` and when there is a trip, `const d = describeTrip(trip, run.ticket.worktree); run.stop({ text: d.text, meta: { by: "loop breaker", ...trip, reason: d.reason } })`.
  - Auto-approve gets no special case (R9).

**`src/app.ts`**
- Import `{ LOOP_SETTINGS, loopLimit, loops }` from `./features/loops/index.ts`.
- In `SETTINGS`, put `LOOP_SETTINGS` right after `CORE_SETTINGS`.
- Add the feature `loops({ get limit() { return loopLimit(setting("LOOP_LIMIT")); } })`, just before `debug()`, with the comment "Stops a run that goes in circles (LOOP_LIMIT, read at each run's start)".

**`docs/guide/configuration.md`**: add a row after `MAX_TURNS`:
`` | `LOOP_LIMIT` | `3` | Times one run may repeat the same failing command (same exit code and output, timings ignored) or undo the same edit before the lab stops it; the ticket waits at **Decision needed** with the reason, and a reply sends it back to work. `0` turns it off; otherwise a whole number of 2 or more. Applies from the next run, without a restart | ``

### 3. The page
**`public/js/core/conversation.js`**: `registerItem("stopped", (it) => el("div", { className: "item stopped" }, it.text));` next to the other core registrations.

**`public/css/core/drawer.css`**: next to `.item.error`, add `.item.stopped { box-shadow: var(--shadow), inset 3px 0 0 var(--tone-attention); }`. Use the attention tone variable `base.css` defines; grep `tone-attention` and use the name found there.

**`public/js/core/statuses.js`**
- Add `const loopStop = () => { const s = state.items.findLast((it) => it.kind === "stopped"); const run = state.items.findLast((it) => it.kind === "run"); return s && (!run || s.ts >= (run.meta.startedAt ?? run.ts)) ? s : undefined; };`
- In `registerNow("needs_decision", …)`, when `loopStop()` returns a card:
  - `item: stop`
  - `next: "a reply sends it back to work"`
  - `body: [el("section", { className: "stopped-why" }, el("h3", {}, "Why it stopped"), el("p", {}, stop.text)), costLine(t)]`

  Without one, the body stays `[]`. Keep the Mark done banner either way. Pass `{ reads: ["run", "stopped"] }`.

**`public/js/shared/runs.js`**: the first line of `outcome(run)` becomes `if (run.meta.stop) return `stopped: ${run.meta.stop.reason}`;`.

**`public/js/features/debug.js`**
- New `stopBox(s)` is a section with a short heading and a one-line note:

  ```
  div("stop-box",
    el("h4", {}, "Stopped by the loop breaker"),
    div("muted", "The run repeated itself, so the lab stopped it before it spent more."),
    div("line", span("grow", "What"), span("", s.loop === "command" ? "The same failing command" : "The same edit undone")),
    command
      ? [div("line", span("grow", "Command"), el("code", {}, oneLine(s.command))),
         div("line", span("grow", "Exit code"), span("", String(s.exitCode ?? "unknown")))]
      : [div("line", span("grow", "File"), el("code", {}, s.file))],
    div("line", span("grow", "Times"), span("", `${s.count} (limit ${s.limit})`)))
  ```
- `runRow`: `const looped = new Set(m.stop?.toolUseIds ?? []);`. The body becomes `...(m.stop ? [stopBox(m.stop)] : []), ctxBox(run), shown.length ? callList(shown, force, looped) : …`.
- `callList(nodes, force, looped = new Set())` and `callRow(n, force, looped)`:
  - `hit = looped.has(n.id)` adds ` looped` to the class.
  - The note becomes `[hit && "counted by the loop breaker", note].filter(Boolean).join(" · ")`.
  - Pass `looped` down to the children.
- The unattributed `callList` call stays as it is.

**`public/css/features/debug.css`**:
- `.stop-box { margin: var(--space-2) 0; padding: var(--space-2) var(--space-3); border-radius: var(--radius); box-shadow: inset 3px 0 0 var(--tone-attention); }`
- `.stop-box h4 { margin: 0 0 var(--space-1); }`
- `.call.looped > summary .note { color: var(--tone-attention); font-weight: 600; }`

Use the space, radius and tone variable names `base.css` defines (grep). None of these go in `settings.css`.

**`public/js/core/settings.js`**: in the `runs` group, after `MAX_TURNS`, add `LOOP_LIMIT: { title: "Loop breaker", kind: "number", unit: "repeats", hint: "A run that repeats the same failing command, or undoes the same edit, this many times stops and waits for you. 0 turns it off." }`.

### 4. Tests
**`test/core/runner.test.ts`**: add these tests. Each uses `setup(…, "build", { checkCommand: "npm test", more: [stopper] })`, where `stopper` is a test feature that calls `run.stop({ text: "Stopped: looped.", meta: { by: "test" } })` on the first assistant message. The fake query has an `interrupt` and is built like the existing "proof: a cancelled run's spend still counts" test.
- `"a feature's stop ends the run at Decision needed with its card and keeps its cost"`: after the interrupt, the fake yields `error_during_execution` at $0.03. Then:
  - the status is `needs_decision` and the cost is 0.03;
  - there is one `stopped` item with that text and no `error` item;
  - the status log has no `failed` or `cancelled`;
  - the `run` item's `meta.stop` equals `{ by: "test" }`.
- `"a stopped run whose query still ends in success runs nothing after it"`: after the interrupt, the fake yields a `success` result. Then the status is `needs_decision`, `checkCalls.length === 0`, and `done` never appears in the status log.
- `"a stop without interrupt aborts the query and still ends at Decision needed"`: the fake has no `interrupt` and throws once aborted. Then the status is `needs_decision`, with the card.
- `"a cancel before or during a stop wins"`: in one case `cancel()` is called before the feature's stop; in the other, `stop` comes first and then `cancel()` before the result. Both end `cancelled`, with no `stopped` item.
- `"stop is accepted once"`: the stopper calls stop twice with different texts. There is one `stopped` item, with the first text.

**New `test/features/loops/loops.test.ts`**: the loops feature's own test file, using `setup` from `test/lab.ts` with `more: [loops(settings)]`.
- Local fake helpers: `bash(id, cmd, output, exit | 0)`, `edit(id, file, old, new, isError?)`, `write(id, file, content)`, `read(id)`. Each returns `[assistantMsg with tool_use, userMsg with tool_result]`. A failed Bash result's content is `` `Exit code ${exit}\n${output}` `` with `is_error: true`.
- `looping(steps)` is a query that:
  1. yields `init`;
  2. yields each step's pair, awaiting `setImmediate` after each;
  3. checks `interrupted` after each step and, when set, yields `error_during_execution` (cost 0.02) and returns;
  4. after all steps, yields `result(0.02)`.

  It returns the generator with `interrupt`.

The tests:
- AC1 `"three identical failures stop the run, naming the command and the count"`: limit 3, 5 identical `npm test` failures. The status is `needs_decision`; the `stopped` text equals ``Stopped: ran `npm test` 3 times with the same failure (exit code 1). Reply to send it back to work with new directions, or cancel.``; exactly 3 `tool_result` items are stored.
- AC2 `"failures that differ only in timings count as the same"`: the outputs differ only in `Duration 3.2s` vs `4.1s`, `(12 ms)` vs `(15 ms)` and `2026-12-24T10:00:01Z` vs `…:07Z`. The run trips. Also a unit test on `normalizeOutput`: equal for those inputs, different for "3 failed" vs "2 failed".
- AC3 `"a failing command whose output changes is not stopped"`: 4 failed, 3 failed, 2 failed, 1 failed. The status is `done` and there is no `stopped` item.
- AC4 `"different exit codes, or a success, don't count"`, three cases:
  - exits 1, 2, 1 with the same output → done;
  - fail, fail, then the same command succeeds → done;
  - three identical successful runs → done.
- R2 `"identical failures count across other calls"`: fail, `read`, fail, `bash ls` ok, fail → trips.
- R1 `"a subagent's failing calls count"`: the same 3 failures sent with `parent_tool_use_id: "agent-1"` → trips.
- AC5 `"undoing the same edit three times stops the run"`:
  - On `/tmp/wt-t-1/src/app.ts`: A→B, B→A, A→B, B→A, A→B. It stops on the 4th edit (4 `tool_result` items), and the text equals ``Stopped: undid the same change to `src/app.ts` 3 times. Reply to send it back to work, or cancel.``.
  - A→B, B→C, C→D → done.
  - An Edit whose result is an error doesn't count.
- AC6 `"writing back earlier content three times stops the run"`: Write X, Y, X, Y, X, Y. It trips on the 5th (5 `tool_result` items).
- AC7 `"a reply after a trip starts counting from zero"`: after the AC1 trip, `runner.enqueue("t-1", "try again", { resume: true, byYou: true })` with 2 identical failures → done. The ticket cost includes the stopped run's $0.02.
- AC8 `"auto-approve tickets stop the same way"`: `setup(…, { autoApprove: true, more })` with 3 failures → `needs_decision`, same card.
- AC9 `"the run's Debug record names the loop"`:
  - Command: the `run` item's `meta.stop` matches `{ by: "loop breaker", loop: "command", command: "npm test", exitCode: 1, count: 3, limit: 3 }` and `toolUseIds` are the 3 ids.
  - Edit: `{ loop: "edit", file: "/tmp/wt-t-1/src/app.ts", count: 3, limit: 3 }` and its reason.
- AC10 `"LOOP_LIMIT 0 turns it off"`: 6 identical failures, then 6 alternating edits → done, no `stopped` item.
- AC11 `"a changed limit applies to the next run"`: `const s = { limit: 3 }`. Run 1 has 2 failures → done. Set `s.limit = 2`. Run 2 has 2 failures → `needs_decision`.
- AC11 `loopLimit` unit test:
  - `"1"`, `"-2"`, `"2.5"`, `"abc"` and `""` throw `/LOOP_LIMIT must be 0 \(off\) or a whole number of 2 or more/`;
  - `"0"`, `"2"` and `"5"` return 0, 2 and 5;
  - `undefined` returns 3.
- R11 `"only one trip per run"`: the fake yields 2 more identical failures before it honours the interrupt. There is still one `stopped` item.

**`test/core/app.test.ts`**
- In `"invalid values are refused, on save and at start"`, add cases `["LOOP_LIMIT", "1", /LOOP_LIMIT must be 0 \(off\) or a whole number of 2 or more/]`, plus `"-2"`, `"2.5"` and `"abc"`. Add `assert.match((await reject({ LOOP_LIMIT: "1" }, []))!, /LOOP_LIMIT/)`.
- New test `"LOOP_LIMIT saves 0, 2 and 5 and needs no restart"`: post each value. The status is 200, `lab.config.env.LOOP_LIMIT` is the value, and the row's `restart` is false.

**`test/features/debug/model.test.ts`**: `"outcome names a stopped run's reason"`: `outcome({ meta: { subtype: "error_during_execution", stop: { reason: "ran `npm test` 3 times" } }, calls: [] })` is `` "stopped: ran `npm test` 3 times" ``.

No new output schema or phase, so the e2e fake model needs no change. `test/docs/docs.test.ts` already requires the configuration row.

## Verification
- `npx tsc && npm test` (CI's test job; the e2e and audit jobs are CI only).
- AC1: loops test "three identical failures…". AC2: "…timings…" and the `normalizeOutput` unit test. AC3: "…output changes…". AC4: "different exit codes, or a success…" and "identical failures count across other calls".
- AC5: "undoing the same edit…". AC6: "writing back earlier content…".
- AC7: runner tests "…keeps its cost", "…runs nothing after it", and loops test "a reply after a trip starts counting from zero".
- AC8: "auto-approve tickets stop the same way".
- AC9: loops test "the run's Debug record names the loop", the runner test's `meta.stop` assert, and model test "outcome names a stopped run's reason". The Debug stop box reads the same `meta.stop`.
- AC10: "LOOP_LIMIT 0 turns it off".
- AC11: the `loopLimit` unit test, "a changed limit applies to the next run", and the app tests (rejected on save and at start, 0/2/5 accepted, no restart).
- AC12: all of the above are in the runner's existing test file and the loops feature's own test file. Both reuse `setup` from `test/lab.ts`.
- By hand: run a ticket that loops and check the Decision needed screen, the conversation card and the Debug stop box.

## Risks and open questions
- The exit code is parsed from Claude Code's Bash error text (`Exit code N` first line). If the CLI changes that format, `exitCode` becomes `null`. Loops still trip (the null codes compare equal), but the card leaves out "(exit code …)".
- Bash output is compared as stored, which is cut at 8000 characters. Two long outputs that differ only after the cut compare equal, except through the `[cut: N characters]` length.
- An interrupted run ends with `error_during_execution`, so Debug draws it red. Its outcome line says "stopped: …" instead of the SDK error.
- `src/core/runner.ts` is in the default `RISKY_PATHS`, so the PR will wait at Ready to merge for you.
- The duration regex treats any number followed by `m`/`s`/`h` as a duration (for example `5 s`), so it may merge two outputs that differ only in such tokens. The spec accepts this to make loops trip.

## Decided without you
- The loop breaker is a new `loops` feature (`src/features/loops/`) that owns `LOOP_LIMIT`. The core only gains `Run.stop` and a `stopped` hook.
- The feature watches stored items (the `item` hook), not raw SDK messages, so it reuses the core's tool-result text extraction.
- The stop card is a new item kind, `stopped`. The Decision needed screen shows it under "Why it stopped", and the interrupted result's error item is left out.
- The limit is read when each run starts, so a change during a run applies from the next run.
- `LOOP_LIMIT` is listed under "Agent runs" on the Settings screen, after Turns per run.
- Permission requests still waiting when a run is stopped are expired with "The run was stopped: it was going in circles."
- Write undos are tracked only between Writes. An Edit to the file resets its last-written content.
- Card commands are shortened to their first line and 120 characters.
- No visual check is proposed: no fake agent produces a looping run, and the Settings screen needs the token link printed at startup.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macOS run here covers the same steps
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's windows-install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04; needs Playwright's Chromium and apt packages
- `node ci/eval-reminder.ts` (evals.yml / evals reminder; pull request): needs secrets, Uses GH_TOKEN to set a commit status
- `gh issue list/create/comment/close` (test.yml / nightly report; nightly): needs secrets, Uses GH_TOKEN to manage the nightly issue

## Visual check

Skipped: The changed screens (the stop card, the Decision needed reason, the Debug stop box) need a run that loops. Neither the e2e fake agent nor any repo script produces one, and the Settings screen needs the token link printed at startup, so no exact start command and views can be given.

## Task list

1. **Core: Run.stop and the stopped hook**: Changes §1: RunStop type, Run.stop, Hooks.stopped (feature.ts); the stop path in runner.ts run(); needs_decision comment; debug recorder records meta.stop. Runner tests in test/core/runner.test.ts (§4). (AC7, AC9) Check: `npx tsc && node --import ./test/tmp.ts --test test/core/runner.test.ts test/features/debug/debug.test.ts`
2. **The loops feature and LOOP_LIMIT**: Changes §2: src/features/loops/watch.ts (loopWatch, normalizeOutput, exitCodeOf, describeTrip) and index.ts (LOOP_SETTINGS, loopLimit, loops); app.ts wiring with a getter; configuration.md row. Tests: new test/features/loops/loops.test.ts and the LOOP_LIMIT cases in test/core/app.test.ts (§4). (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC10, AC11, AC12) Check: `npx tsc && node --import ./test/tmp.ts --test test/features/loops/loops.test.ts test/core/app.test.ts test/docs/docs.test.ts`
3. **Page: stop card, Decision needed reason, Debug stop box, setting**: Changes §3: the 'stopped' card in conversation.js and drawer.css; the needs_decision Now screen in statuses.js; outcome() in shared/runs.js; stopBox and looped calls in debug.js and debug.css; LOOP_LIMIT in settings.js. Test: outcome case in test/features/debug/model.test.ts. (AC9, AC11) Check: `npx tsc && node --import ./test/tmp.ts --test test/features/debug/model.test.ts test/core/ui-style.test.ts test/core/ui-doc.test.ts`
