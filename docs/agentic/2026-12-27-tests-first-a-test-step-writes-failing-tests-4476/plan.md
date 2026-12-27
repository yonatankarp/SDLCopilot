# Plan: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| State | approved |
| Checks | `npx tsc && npm test` |
| Versions | 1 |

## Plan

## Goal
Add a `tests` phase (a new `testsfirst` feature) between plan approval and a single-run build. It writes the tests the plan names. The lab then proves in code that they fail on the code before the build, commits them, and protects them during the build. It runs them again after the checks pass, and records before and after results in `verification.md` and for the reviewer.

## Changes

### 1. `src/core/feature.ts`
- `Decision` becomes `{ ask: string; how: string } | { deny: string; how: string }`.
- `ReviewContext` gets `testsFirst?: string` ("the Tests first record, \"\" for none").

### 2. `src/core/runner.ts` (canUseTool, around line 390)
For a feature decision `d`:
- If `"deny" in d`, return `Promise.resolve({ behavior: "deny" as const, message: d.deny }).then(decided(toolUseID, d.how))`. It is not recorded as a request item.
- Otherwise call `ask(...)` as today.

### 3. `src/features/checks/index.ts`
- **Shared explanations.** Pull the two inline texts out into exported functions, word for word, and use them in `verify`:
  - `blockedHostsNote(hosts: string[]): string` (the "sandbox blocked … VERIFY_ALLOWED_DOMAINS" text)
  - `cantStartNote(start: string): string`
- **After check (R11)** in `verify`:
  - Make `command` and `r` `let`.
  - Once the main check passes and `!scoped`, loop over `core.feature("testsfirst")?.commands(ticket.id) ?? []`. Skip a command equal to `command`, because it just passed.
  - For each other command: run `runCheck(extra, ticket.worktree, ticket.repo, signal)`. If it was cancelled, set `cancelled` and return. Otherwise add a `check` item with meta `{ command: extra, passed, exitCode, timedOut, durationMs, fixRound, tree, scope: "tests first" }`.
  - On the first one that fails, set `r` to its result and `command = extra`, mark the check as not passed, and break. That falls into the existing failure path (blocked hosts, can't start, `maxFixRounds`, same-tree stop, fix round with `fixPrompt(command, r)`).
  - `last` and `tree` are computed as today, before the loop.
- **Protection in the sandbox.** In `session`, add `...(core.feature("testsfirst")?.protectedFiles(ticket.id) ?? []).map((f) => path.join(ticket.worktree, f))` to `readOnly`, for every run.
- **verification.md.**
  - `renderVerification(t, items, testsFirst: string | null = null)`.
  - It returns null only when there are no checks, no CI steps and no `testsFirst`.
  - The section goes right after the results table, or after "No check ran for this ticket.", and before `## Run 1`.
  - `artifacts` passes `core.feature("testsfirst")?.record(items) ?? null`.

### 4. `src/features/tasks/index.ts`
New api `itemByItem(ticketId): boolean`, which is `handoff(ticketId).tasks.length >= MIN_ITEMS`. Add it to `TasksApi`.

### 5. `src/features/gates/index.ts` and `prompts.ts`
- **`startBuild`.** Extract `startBuild(ticketId: string, note: string, byYou: boolean): void` from `decide`: the handoff, the branch, `tasks.start`, otherwise `enqueue(buildPrompt(note, checkCommandOf(ticketId) ?? "", h, branch), byYou ? { byYou: true } : {})`. Add it to `GatesApi`.
- **In `decide` (plan approved).** After `milestone(... "plan approved")`: `if (!core.feature("testsfirst")?.start(ticketId, feedback, !by)) startBuild(ticketId, feedback, !by);`.
- **`planPrompt`, "## Changes".** Append: "A separate test step writes the tests you name before the build, from the spec and this plan alone, and the lab checks that each one fails first: for each test, give its file, the case it covers and the acceptance criteria it proves."

### 6. New `src/features/testsfirst/prompts.ts` (pure)
- **Types.**
  - `WrittenTest { name; file; criteria: string[]; command }`
  - `Before = "failed" | "passed" | "couldn't run" | "not written"`
  - `TestRow extends WrittenTest { before: Before; together: boolean; why: string; output: string; env: boolean }`. `env` is true for a blocked host or a command that couldn't start.
- **`TESTS_SCHEMA`.** `{ written: array of { name, file, criteria, command } }`, all fields required, `additionalProperties: false`. The descriptions follow spec R4. The key is `written` so it never matches the review's `tests` key.
- **`parseWritten(v, worktree): WrittenTest[]`.** Keep only entries with string name, file and command. Trim them. Make `file` relative to the repo root with `/` separators: strip a leading `./`, and turn an absolute path inside the worktree into a relative one.
- **`classify(tests, changed: Set<string>, results: Map<string, CheckResult>): TestRow[]`.** For each test:
  1. `file` not in `changed`: "not written", with `why` "the file doesn't exist or wasn't changed".
  2. `timedOut`: "couldn't run", `why` "timed out".
  3. `blockedHosts(output)`: "couldn't run", `env`, `why` from `blockedHostsNote`.
  4. `cantStart(output, exitCode)`: "couldn't run", `env`, `why` from `cantStartNote`.
  5. `exitCode !== 0`: "failed".
  6. Otherwise: "passed".

  `together` is true when more than one written test shares the command. `output` is `result.output.slice(-4000)`. Import `blockedHosts` and `cantStart` from `../checks/sandbox.ts`, and the notes from `../checks/index.ts`.
- **`testsPrompt(h: Handoff, checkCommand: string)`.**
  - "You are in the TESTS FIRST phase": write the tests the plan names, from the acceptance criteria, and nothing else.
  - It may write test files only (paths matching the repo's test patterns) and can't run commands.
  - The lab runs each test on the code as it is now. Each must fail now, because its behaviour isn't built, and pass once the plan is built. A test that passes now comes back.
  - Describe `written` and the narrowest command, or the full check command `` `${checkCommand}` `` when the repo can only run everything.
  - An empty list when the plan names no tests.
  - Then `<spec>` (or `<request>`) and `<plan>`.
- **`sendBackPrompt(rows: TestRow[], unlisted: string[])`.**
  - One bullet per row that isn't "failed": `` `name` (file): <before>[: why] `` with the end of its output fenced.
  - When `unlisted` is non-empty: "You changed these test files but listed no test in them: …".
  - Then: "Rewrite them so each fails now and passes once the plan is built. Don't implement the plan. Return the full list again, in the same structured format."
- **`renderRound(rows)`.** A Markdown table: Test | File | Criteria | Command | Result (`beforeCell`). Use `tableCell`.
- **`beforeCell(row, builtAnyway)`.**
  - `failed, checked together` when the test failed and `together`.
  - `<before> before, built anyway` when built anyway and the test didn't fail, so it reads "passed before, built anyway".
  - Otherwise `before`, plus ` (why)` for "couldn't run".
- **`renderTestsFirst(items: Item[]): string | null`.** Reads `kind === "testsfirst"` items; null when there are none. It renders `## Tests first`, then:
  - A skipped item: "Skipped: <reason>."
  - Otherwise, the last round's rows as `| Test | File | Criteria | Command | Before | After |`. After is the last `check` item after the `committed` item's ts with `meta.command === row.command`: passed → `passed`, timed out or blocked → `couldn't run`, else `failed`. With no such check, `—`. Tests whose command isn't in `commands()` show `couldn't run`.
  - A "Built anyway: <names>." line when the committed item has `builtAnyway`.
  - A "Checked together: `cmd` ran once for <names>, so a failure can't say which of them failed." line per shared command.

### 7. New `src/features/testsfirst/index.ts`
Export `testsFirst = (s: { runCheck: RunCheck; testPatterns?: RegExp[] }): FeatureFactory`. `requires: ["gates"]`. Settings are read where used, through `s.testPatterns ?? TEST_PATTERNS`.

**Item kind `"testsfirst"`.** `meta.step` is one of:
- `"skipped"`, with `reason`
- `"started"`, with `note` and `byYou`
- `"round"`, with `round`, `rows` and `proven`
- `"committed"`, with `sha`, `files`, `builtAnyway` and `auto`

**`changedTestFiles(worktree, patterns): string[]`.**
- Parse `git status --porcelain=v1 -z --untracked-files=all` with `labGit`. For R and C entries, skip the second (old) path.
- Keep the paths that match the patterns and aren't under `AUDIT_ROOT`.

**api `start(ticketId, note, byYou): boolean`.**
- Check command empty: add a skipped item ("there is no check command"), return false.
- `core.feature("tasks")?.itemByItem(ticketId)`: add a skipped item ("the plan is built item by item"), return false.
- Otherwise:
  - `store.updateTicket(id, { phase: "tests" })`;
  - add a started item with the text "Tests first: a test step writes the tests the plan names, and the lab checks they fail before the build.";
  - `enqueue(id, testsPrompt(gates.handoff(id), cmd), { label: "tests first", ...(byYou && { byYou: true }) })`, with no resume, so it starts a fresh session;
  - return true.

**Phase.**
```
{ name: "tests", order: 27, label: "Tests first", tools: ["Read", "Glob", "Grep", "Edit", "Write"],
  model: { tier: "balanced", effort: "medium" }, maxTurns: 40, schema: TESTS_SCHEMA,
  running: "tests_writing", onSuccess: written }
```
Failed is the default `failed`.

**`written(run, msg)`.**
1. Parse the tests, and compute `changed`.
2. Nothing listed and nothing changed: add a skipped item ("no tests to write"), then `toBuild(...)` with no commit.
3. `setStatus("tests_checking")`. Run each different command of the tests whose file is in `changed` once, one at a time, with `run.signal`. If it was cancelled, set `cancelled` and return.
4. `classify` the results. Add a round item: round = earlier rounds since the last started item + 1, `text: renderRound(rows)`.
5. Decide what comes next:
   - All rows failed and nothing unlisted: `commitAndBuild(id, false, false)`.
   - Otherwise, with `sentBack = core.counters(run.job).sentBack ?? 0`:
     - **Any `env` row.** On auto-approve: `commitAndBuild(id, true, true)`. Otherwise add an error item with the rows' `why` texts, then `setStatus("tests_review")`.
     - **`sentBack < 2`.** `enqueue(id, sendBackPrompt(...), { resume: true, label: `tests sent back, ${sentBack + 1}`, counters: core.withCounters(run.job, { sentBack: sentBack + 1 }) })`.
     - **Otherwise.** On auto-approve: an `auto` item ("The tests still didn't all fail on the code before the build. Auto-approve builds anyway."), then `commitAndBuild(id, true, true)`. Otherwise `setStatus("tests_review")`.

**`commitAndBuild(id, builtAnyway, auto)`.**
- Await `core.feature("artifacts")?.idle(id)`, then take `changedTestFiles`.
- If there are any: `git add -- <files>` and `git commit --no-verify -m "${PRODUCT_SLUG}: ${id} tests first: ${title}"`.
- Add a committed item: "Committed N test files written before the build (sha7). The build can't change them without asking." When built anyway, prefix "Built anyway: ".
- `updateTicket({ phase: "build" })`, `milestone(id, "tests committed")`, then `gates.startBuild(id, started.note, started.byYou)`.
- If the commit throws: an error item, then `setStatus("failed")`.

**`toBuild` (skip after a run).** Same as `commitAndBuild` without the commit and without a committed item.

**Statuses.**
- `tests_writing`: `status("Running", "Writing tests", "active", { cancellable: true, afterRestart: "interrupted" })`
- `tests_checking`: `status("Running", "Checking the tests fail", "active", { cancellable: true, afterRestart: "interrupted" })`
- `tests_review`: `status("Needs you", "Tests need you", "attention", { cancellable: true, resting: true, followUp: true, recorded: true })`

**`summary`.** The phase line for the two running statuses. For `tests_review`: `{ line: "N tests didn't fail before the build", action: "See the tests" }`.

**Route `POST /api/tickets/:id/tests/build-anyway`.** A 409 "Only tests that need you can be built anyway" unless the status is `tests_review`. Otherwise `void commitAndBuild(id, true, false)` and return `core.view`.

**`decide({ tool, input, ticket, job })`.** The phase is `job.phase ?? ticket.phase`.
- **In the tests phase.** Edit, Write or NotebookEdit with a non-string path, a path outside the worktree (`relativeInside`), or a path that no test pattern matches: `{ deny: "The test step may write tests only: files inside the worktree that match TEST_PATTERNS. Write the tests the plan names, nothing else.", how: "tests first: not a test file" }`.
- **Otherwise,** when `protectedFiles` is non-empty and `changesTest(tool, input, ticket.worktree, protectedFiles.map(exact))` is true: `{ ask: "A run wants to change a test written before the build", how: "asked you (test written before the build)" }`. `exact(f) = new RegExp("^" + f.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$")`.

**api.**
- `protectedFiles(id)`: the last committed item's `files`.
- `commands(id)`: the distinct commands of the last round's rows whose `before` is failed or passed, and only once a committed item exists.
- `record(items)`: `renderTestsFirst`.

**`reviewContext`.** `(t) => ({ testsFirst: renderTestsFirst(store.listItems(t.id)) ?? "" })`.

**Typing.** Declare `TestsFirstApi` in `FeatureApis`.

### 8. `src/app.ts`
After `checks(...)`, add `testsFirst({ runCheck: <the same runner>, get testPatterns() { return testPatternsOf(env.TEST_PATTERNS); } })`. Hoist the created check runner into a `const` used by both.

### 9. `src/features/review/index.ts` and `prompts.ts`
- `reviewPrompt(..., since = "", testsFirst = "")`. When it is non-empty, add after `${checks}`:

  ```
  <tests-first>
  …
  </tests-first>
  ```

  followed by: "These tests were written before the build. The lab ran each on the code before it (Before) and after it (After). A test that failed before and passes after proves its criteria."
- In `index.ts`, pass `ctx.testsFirst ?? ""`.

### 10. UI
- **New `public/js/features/testsfirst.js`, imported in `public/js/main.js`.**
  - `registerItem("testsfirst")`: a `div.item.testsfirst.pass|fail` with a heading:
    - "Tests first: skipped"
    - "Tests first"
    - "Tests first: every test failed before the build"
    - "Tests first: N tests didn't fail"
    - "Tests first: tests committed", or "Tests first: built anyway"

    then `md(it.text)`.
  - `registerNow("tests_checking", activityNow("Tests first"))`.
  - `registerNow("tests_review", …)` shows sections:
    - "Tests that didn't fail", with the one-line note "They pass on the code before the build, or couldn't run, so they prove nothing yet." Then one block per row: name and file, then the result and why.
    - "What you can do": **Build anyway** (commits them as they are and builds) and **Reply below** (sends the test step back, with 2 fresh send-backs).
    - The bar has a primary **Build anyway** button, which posts `tests/build-anyway`, and Cancel.

    It returns `{ turn: "you", say: "the tests didn't fail before the build", … }` with `reads: ["testsfirst"]`.
- **New `public/css/features/testsfirst.css`.** The `.item.testsfirst.pass/.fail` inset tones like plancheck, and `.tests-row` blocks.
- **`public/js/shared/report.js`.** Add `tests`, labelled "Tests first", after `plancheck` in `PHASE_ORDER` and `PHASE_LABELS`.

### 11. E2E fakes (CLAUDE.md)
- `test/e2e/fake-model.ts` `answerFor`: `if (fields.includes("written")) return { written: [] };`.
- `test/e2e/serve.ts`: `else if ("written" in props) yield result({ written: [] })`, before the build `else`.
- `test/e2e/real-sdk.spec.ts`: after the plan check, `await expect(page.locator(".item.testsfirst").first()).toContainText("no tests to write", { timeout: 60_000 })`.

### 12. Test helpers (`test/lab.ts`), shared
- `TestLab.testsFirst?: boolean`. When it is set, `makeLab` installs `testsFirst({ runCheck: same })` right after `checks`. It is off by default, so existing tests keep their flow.
- `setup(...)` gains `testsFirst = false` and `agentSandbox`, passed through.
- Move `repo()` from `checks.test.ts` to `export function committedRepo()` (one commit holding `math.js` and `.gitignore`), and use it in both files.
- Move `retryRoute` to `export const postRoute(runner, path, id = "t-1")`, and use it in `checks.test.ts`.
- Add `testsResult(written, cost = 0.01)`: a success result with `structured_output: { written }` and `session_id: "s-t"`.

### 13. Tests: new `test/features/testsfirst/testsfirst.test.ts`
Each test uses `setup(..., { testsFirst: true, worktree: committedRepo() })`. The script answers by schema: spec → `specResult(SPEC)`, plan → `planResult("npm test")`, problems → `planCheck(true)`, written → write the files, then `testsResult`, otherwise the build `result`. `runCheck` answers per command.
- **"the test step runs in a fresh session between the plan and the build" (AC1).**
  - The phases in order are plan, plancheck, tests, build.
  - The tests call has `resume` undefined, and its prompt contains SPEC and PLAN.
  - `makeLab({...testsFirst:true}).core.models.defaults.tests` is `{ tier: "balanced", effort: "medium" }`.
- **"the test step writes tests only" (AC2).** Inside the tests run:
  - `canUseTool("Write", src/app.ts)` is denied with a message matching /tests only/, and `src/app.ts` is unchanged;
  - `canUseTool("Write", test/app.test.ts)` is allowed, with no request item;
  - its `tools` don't include `Bash` or `AskUserQuestion`.
- **"skips: no check command" (AC3a).** No tests call, no check before the build, no new commit, a skip item matching /no check command/, and the build runs.
- **"skips: no tests to write" (AC3b).** Same assertions, with /no tests to write/.
- **"skips: item by item" (AC3c).** A plan with 3 tasks: no tests call, a skip item matching /item by item/, and item 1 runs.
- **"every test fails: one run per command, one commit before the build" (AC4).**
  - Two tests with two commands that exit 1: each command runs once before the build.
  - `git show --name-only --format= HEAD` after the commit is exactly the two files.
  - The build script records `git log -1 --format=%s`, which matches /tests first/.
  - The rows' `before` is "failed".
  - Also AC11: `renderVerification` with `record(items)` has `## Tests first` and both rows. After the build's checks pass, After is "passed".
- **"a passing test goes back to the test step" (AC5).**
  - Command A exits 0 first: the second tests call resumes "s-t", and its prompt contains the name, "passed" and the output. No commit or build yet.
  - Its second answer makes both exit 1: the commit, then the build.
- **"still passing after 2 send-backs: Needs you, reply, build anyway" (AC6a).**
  - Three tests runs, then `tests_review`.
  - A message (`runner.enqueue("t-1", "Make it fail", { resume: true })`) gives three more tests runs, then `tests_review` again.
  - `postRoute(... "tests/build-anyway")` makes a commit and starts the build. `record` contains "passed before, built anyway".
- **"still passing on auto-approve builds anyway" (AC6b).** The build starts, there is an `auto` item, and the statuses seen never include `tests_review` or `needs_input`.
- **"shared command runs once" (AC7).**
  - Three tests on `npm test` that exits 1: one run before the build, and the record says "failed, checked together" three times.
  - Variant: exit 0, and all three names are in the send-back prompt.
- **"couldn't run" (AC8).**
  - A timeout is sent back, with "couldn't run" in the prompt.
  - A blocked-host output (reuse a fixture string from `sandbox.test.ts`) and a can't-start output are not sent back: one tests run, then `tests_review`, and an error item matching /VERIFY_ALLOWED_DOMAINS/ (blocked host) or the can't-start note.
  - On auto-approve: the build starts, and the record contains "couldn't run".
- **"committed tests are protected in the build" (AC9).** The base repo has `test/other.test.ts`, and the test step writes `test/app.test.ts`. In the build run:
  - an Edit that changes an existing line of `test/app.test.ts` gives a pending request whose text matches "A run wants to change a test written before the build";
  - an Edit that appends at the end is allowed;
  - an Edit to `test/other.test.ts` is allowed;
  - with `agentSandbox`, `calls[build].sandbox.filesystem.denyWrite` includes `<wt>/test/app.test.ts`;
  - on auto-approve, the changing Edit is denied, and the request item has state "denied".
- **"after the checks pass, each test-first command runs again" (AC10).**
  - Every command passes: check items with scope "tests first", and the ticket reaches done.
  - Variant: the command fails after the build. A fix run with `fixKind` "checks" starts with its output, and the next check item has `fixRound` 1.
- **"a failed test-step run stops at Failed and resumes" (AC13).** The tests run yields an error result: status `failed`, no build call. A message then resumes "s-t" with the `written` schema.

### 14. Tests in existing files
- **`test/features/checks/checks.test.ts`.** "renderVerification: a Tests first section, also when no check ran" (AC11): with a skip record and no checks, the output isn't null and contains "Skipped: there is no check command."
- **`test/features/gates/gates.test.ts`.** "the plan prompt says a separate step writes the named tests first" (AC12): `planPrompt("x")` matches /separate test step writes the tests you name before the build/ and /its file, the case it covers and the acceptance criteria/.
- **`test/features/review/review.test.ts`.** "the review prompt carries the Tests first record" (AC12): `reviewPrompt(h, "diff", "npm test", undefined, "", "", rec)` contains `<tests-first>` and the record's row, with "failed" and "passed".

### 15. Docs
- Add `docs/design-notes/steps/12-tests-first.md` and list it in `docs/design-notes/README.md`. It covers:
  - the phase, the red check rules, the send-backs, Build anyway;
  - the protection;
  - the after check;
  - the record;
  - why item-by-item builds are left out.
- In `docs/design-notes/steps/09-autonomy.md`, one line under part d saying the review now also gets the Tests first record.

## Verification
- `npx tsc && npm test` runs every unit test above. `npm run e2e` runs in CI (real-sdk asserts the skip card).
- **AC1:** "the test step runs in a fresh session…" plus the e2e real-sdk assertion.
- **AC2:** "the test step writes tests only".
- **AC3:** the three skip tests.
- **AC4:** "every test fails…".
- **AC5:** "a passing test goes back…".
- **AC6:** "still passing after 2 send-backs…" and "…on auto-approve builds anyway".
- **AC7:** "shared command runs once".
- **AC8:** "couldn't run".
- **AC9:** "committed tests are protected in the build".
- **AC10:** "after the checks pass…".
- **AC11:** the AC4 test's `renderVerification` assertions, plus "renderVerification: a Tests first section…".
- **AC12:** the gates and review prompt tests.
- **AC13:** "a failed test-step run…".
- **CI config read.** `test.yml` has the test, audit, e2e and nightly-report jobs; `evals.yml` has the reminder; `dependabot.yml` has auto-merge. `npx tsc` and `npm test` (the test job) run here. Everything else is `ciOnly`.

## Risks and open questions
- Adding testsfirst to the real app changes the flow of every real ticket that has a check command. Unit tests opt in (`testsFirst: true`), so existing tests keep their flow. The real-sdk e2e covers the app wiring.
- `blockedHostsNote` and `cantStartNote` say "retry the checks". They are reused word for word, as the spec asks for the checks' explanation.
- A shared command that is also the full check command is not run twice after the build, because its main-check result counts.

## Decided without you
- The schema key is `written`, not `tests`, so the review's `tests` rows and the fakes never collide.
- The phase order is 27 (after plancheck, before build). `maxTurns` is 40.
- State lives in conversation items (`kind: "testsfirst"`); no new table.
- The send-back count is a job counter, so a reply (a job with fresh counters) starts over at 0.
- Allowing only test files uses a new `deny` decision in the runner. Today's decisions can only ask.
- Protection asks with its own message only outside fix runs. Fix runs keep the checks' existing "A fix run wants to change a test" message.
- The after check lives inside the checks' `verify`, so it shares `MAX_FIX_ROUNDS` and the stop rules exactly.
- Tests that couldn't run or weren't written are left out of the after check, and their After is "couldn't run".
- A listed-nothing-but-changed-files answer counts as a round that isn't proven (sent back), not as a skip.
- The planner prompt mentions the test step unconditionally.
- Unit-test helpers (`committedRepo`, `postRoute`) move into `test/lab.ts` rather than being copied.
- No visual check: the seeded e2e server has no ticket in the new statuses, and the e2e fakes skip the step.

### CI only

- `npx tsc && npm test` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; checks here run on macOS
- `npx tsc && npm test` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with its own sandbox install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): network, fetches the base branch from github.com and queries advisories
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): network, needs Playwright's Chromium download (playwright CDN) and Linux sandbox packages
- `nightly report (gh issue create/comment/close)` (test.yml / nightly-report; nightly): needs secrets, uses github.token
- `node ci/eval-reminder.ts` (evals.yml / reminder; pull request): needs secrets, uses GH_TOKEN to set a commit status
- `dependabot auto-merge` (dependabot.yml / auto-merge; pull request): needs secrets, uses secrets.CI_PAT

## Visual check

Skipped: No view to capture: the seeded e2e server (test/e2e/serve.ts) has no ticket in the new tests statuses, and its fake agent skips the test step, so "Tests need you" can't be reached without a real red check.

## Task list

1. **Core and feature plumbing**: Changes 1–5 and 9: Decision deny in feature.ts/runner.ts, ReviewContext.testsFirst, checks' exported notes and sandbox/verification hooks, tasks.itemByItem, gates.startBuild and the planPrompt sentence, the reviewPrompt testsFirst block; plus the gates and review prompt tests (Change 14). (AC12) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/gates/*.test.ts test/features/review/*.test.ts test/features/checks/*.test.ts`
2. **The testsfirst feature and its flow tests**: Changes 6, 7, 8 and 12: prompts.ts, index.ts (phase, red check, send-backs, Needs you, Build anyway route, commit, decide rules, api), app.ts wiring, test/lab.ts helpers; tests for AC1–AC9 and AC13 in test/features/testsfirst/testsfirst.test.ts. (AC1, AC2, AC3, AC4, AC5, AC6, AC7, AC8, AC9, AC13) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/testsfirst/*.test.ts test/features/checks/*.test.ts`
3. **After check and the record**: Change 3's after-check loop and renderVerification section wired to record(); renderTestsFirst After column; tests for AC10 and AC11 (testsfirst.test.ts and checks.test.ts). (AC10, AC11) Check: `npx tsc && node --import ./test/tmp.ts --test --test-timeout=300000 test/features/testsfirst/*.test.ts test/features/checks/*.test.ts`
4. **UI, e2e fakes and docs**: Changes 10, 11 and 15: testsfirst.js/css, main.js import, report.js labels, fake-model.ts and serve.ts answers, real-sdk spec assertion, design note 12 and README/09 lines. (AC1) Check: `npx tsc && npm test`
