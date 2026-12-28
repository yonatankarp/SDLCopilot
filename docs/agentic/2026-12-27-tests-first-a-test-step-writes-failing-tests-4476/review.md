# Review: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| Rounds | 2 |

## Round 1: passed

2026-12-27 17:47:43 UTC · strong (high), opus

The change does what the spec and plan ask. It adds a `tests` phase between plan approval and a single-run build, with skips, a red check that runs each command once in code, send-backs, Tests need you / Build anyway, its own commit, protection in later runs, the after check inside `verify`, and the record for verification.md and the reviewer. Every acceptance criterion and every planned test is in the diff. The one departure from the plan is that the sandbox and test helpers moved into `src/core`, which keeps features from importing each other. That move is justified. I found only small suggestions.

### Acceptance criteria

- ✓ **AC1**: gates `decide` calls `testsfirst.start` before `startBuild`. `start` enqueues `testsPrompt` with no resume. The phase has model balanced/medium, and TIER_TESTS comes from the phase name (core/models.ts). Tested in "the test step runs in a fresh session between the plan and the build". E2E: fake-model.ts and serve.ts answer `written`, and real-sdk.spec.ts asserts "no tests to write".
- ✓ **AC2**: testsfirst `decide` returns `{deny: ONLY_TESTS}` for paths outside the worktree or outside TEST_PATTERNS, and runner.ts handles the deny branch. TESTS_TOOLS has no Bash and no AskUserQuestion. Tested in "the test step writes tests only".
- ✓ **AC3**: `start` skips when there is no check command or `tasks.itemByItem` is true, and `written` skips on an empty list with no changed file. Tests "skips: no check command", "skips: no tests to write" and "skips: item by item" assert the reason, no command run, no commit, and that the build starts.
- ✓ **AC4**: `written` runs each distinct command once, then `commitAndBuild` commits exactly the changed test files. The test "every test fails…" checks one run per command, `headNow` at build time (files plus a subject matching /tests first/), and rows marked failed.
- ✓ **AC5**: `sendBackPrompt` with `resume: true` and a sentBack counter. The test "a passing test goes back…" checks resume s-t, the name, "passed" and the output, and no build or commit at the second answer. The commit lands afterwards.
- ✓ **AC6**: MAX_SEND_BACKS is 2. Without auto-approve the status becomes tests_review, and auto-approve gets an auto item plus `commitAndBuild(true, true)`. The build-anyway route is there. Tests "still passing after 2 send-backs…" (3 runs, a reply gives 6, build anyway, record "passed before, built anyway") and "…on auto-approve builds anyway" (no tests_review or needs_input).
- ✓ **AC7**: `classify` sets `together`, and `beforeCell` gives "failed, checked together". The test "a shared command runs once…" checks one run, the text three times, and all three names in the send-back.
- ✓ **AC8**: `classify` marks timeouts as couldn't run (not env) and blocked hosts or can't-start as env. `written` stops at tests_review with the checks' notes, or builds on auto-approve. The test "couldn't run…" covers each case with and without auto-approve.
- ✓ **AC9**: testsfirst `decide` runs `changesTest` against the exact committed files, and checks `session` adds `protectedFiles` to readOnly. The test "committed tests are protected…" checks the ask text, the allowed append, the allowed edit to other.test.js, denyWrite, and auto-approve denied with state "denied".
- ✓ **AC10**: The after-check loop in checks `verify` adds scope "tests first" and falls into the failure path. The test "after the checks pass…" checks both commands passed, the record shows passed after, a fix prompt with the output, and fixRound 1 on the next check.
- ✓ **AC11**: `renderVerification(t, items, testsFirst)` and `renderTestsFirst`. The AC4 test asserts rows with "failed | passed". The AC3a test asserts "Skipped: there is no check command.". checks.test.ts adds "renderVerification: a Tests first section, also when no check ran".
- ✓ **AC12**: gates/prompts.ts adds the line to "## Changes". `reviewPrompt` gains a `testsFirst` block, passed through `ctx.testsFirst`. The tests are in gates.test.ts and review.test.ts.
- ✓ **AC13**: The phase has no onFailure, so the default is failed. The test "a failed test-step run stops at Failed…" checks status failed, no build, and that a resume goes to s-t with the written schema.

### Planned tests

- ✓ **the test step runs in a fresh session between the plan and the build**: testsfirst.test.ts: phase order, resume undefined, SPEC and PLAN in the prompt, models.defaults.tests balanced/medium
- ✓ **the test step writes tests only**: testsfirst.test.ts: deny with /tests only/, src/app.ts absent, allow for test/app.test.ts, no request, tools without Bash or AskUserQuestion
- ✓ **skips: no check command**: testsfirst.test.ts, including the verification.md skip line
- ✓ **skips: no tests to write**: testsfirst.test.ts
- ✓ **skips: item by item**: testsfirst.test.ts: 3 tasks, no tests call, skip reason, item 1 prompt
- ✓ **every test fails: one run per command, one commit before the build**: testsfirst.test.ts: commands once, HEAD files and subject at build time, rows failed, verification rows failed/passed
- ✓ **a passing test goes back to the test step**: testsfirst.test.ts
- ✓ **still passing after 2 send-backs: Needs you, reply, build anyway**: testsfirst.test.ts, plus a 409 on a second build-anyway
- ✓ **still passing on auto-approve builds anyway**: testsfirst.test.ts "still passing on auto-approve builds anyway, without asking"
- ✓ **shared command runs once**: testsfirst.test.ts: failing variant (one run, three times checked together) and passing variant (all names sent back)
- ✓ **couldn't run**: testsfirst.test.ts: timeout sent back, and blocked host and can't-start each with and without auto-approve
- ✓ **committed tests are protected in the build**: testsfirst.test.ts. It uses .js file names instead of .ts, which changes how it runs, not what it checks.
- ✓ **after the checks pass, each test-first command runs again**: testsfirst.test.ts: pass variant and fail variant (fix run with output, fixRound 1)
- ✓ **a failed test-step run stops at Failed and resumes**: testsfirst.test.ts
- ✓ **renderVerification: a Tests first section, also when no check ran**: checks.test.ts
- ✓ **the plan prompt says a separate step writes the named tests first**: gates.test.ts
- ✓ **the review prompt carries the Tests first record**: review.test.ts
- ✓ **e2e real-sdk asserts the tests-first skip card**: test/e2e/real-sdk.spec.ts plus fake-model.ts and serve.ts `written` answers

### Suggestions

- **AUDIT_ROOT copies ARTIFACTS_ROOT instead of sharing it** (`src/features/testsfirst/index.ts`): `const AUDIT_ROOT = "docs/agentic"` repeats `ARTIFACTS_ROOT` from src/features/artifacts/artifacts.ts. The comment says a feature may not import another. The same change already moved `blockedHosts`, `cantStart`, the notes and `TEST_PATTERNS` into `src/core` for that reason, so this constant could move to core too and be imported in both places. As it is, the two can drift apart. The handoff should also mention that the shared helpers moved into core: the plan said to import them from `../checks/`.
- **The tests_review screen shows `why` as plain text** (`public/js/features/testsfirst.js`): Each row's `${r.before}: ${r.why}` is plain text. For a command that couldn't start, `why` is `cantStartNote(start)`, which quotes a raw line of command output, and that line can contain backticks. CLAUDE.md (UI text) asks for `md()` on text the server writes for a card. Rendering the result line with `md(...)` would fix it.
- **Orphaned doc comment left after moving retryRoute** (`test/features/checks/checks.test.ts`): The comment `/** The retry route, called as the server would. */` is still there, but the helper it described moved to `postRoute` in test/lab.ts. It now sits above an unrelated test. Remove it.
- **Build anyway starts the build with the plan approver's byYou** (`src/features/testsfirst/index.ts`): `toBuild` takes `byYou` from the `started` item, which records who approved the plan. When you click Build anyway, the build that follows is your decision. If the plan check approved the plan, that build is still enqueued without `byYou`. This doesn't break any acceptance criterion, but passing `byYou: true` from the route would be more accurate.

## Round 1: passed

2026-12-27 18:08:03 UTC · strong (high), opus

Since the last round, three things changed. The e2e locator now filters `.item.testsfirst` by its text. Before, `.first()` hit the "started" card, which comes before the skip card, and that is why e2e failed. The phase track's gap and font size are a little smaller, so the eight phases (Tests first is new) still fit the e2e check that no step name is cut off. CLAUDE.md gained a "Checks for the lab" section. None of this adds a blocking problem, all acceptance criteria and planned tests are still met, and the four earlier suggestions are still open.

### Acceptance criteria

- ✓ **AC1**: testsfirst.test.ts "the test step runs in a fresh session between the plan and the build" (order, resume undefined, SPEC and PLAN in the prompt, TIER_TESTS balanced/medium). The e2e real-sdk check now finds the skip card through hasText, with fake-model.ts and serve.ts answering `written`.
- ✓ **AC2**: testsfirst/index.ts decide sends `deny` for non-test paths, and the runner turns `deny` into a denial. TESTS_TOOLS has no Bash and no AskUserQuestion. Tested in "the test step writes tests only".
- ✓ **AC3**: start() skips with a note when there is no check command or the build is item by item. written() skips on "no tests to write". The three skip tests check for no command run, no commit, a note and a build.
- ✓ **AC4**: written() runs each distinct command once, and commitAndBuild commits exactly the changed test files before startBuild. Tested in "every test fails…" (HEAD files and subject at build time, rows failed).
- ✓ **AC5**: The send-back resumes the session with sendBackPrompt. Tested in "a passing test goes back to the test step".
- ✓ **AC6**: MAX_SEND_BACKS=2 then tests_review. A reply gets fresh counters, and the build-anyway route commits and builds. On auto-approve an `auto` item is added and the build goes on. Both tests check this.
- ✓ **AC7**: classify sets `together`, beforeCell shows "failed, checked together", and renderTestsFirst adds the Checked together line. Tested in the shared-command test, failing and passing variants.
- ✓ **AC8**: Rows with `env` are not sent back: the ticket goes to tests_review with the checks' note, or builds on auto-approve. A timeout is sent back. Tested in the couldn't-run test.
- ✓ **AC9**: decide asks with the test-first message through changesTest on protectedFiles, and checks.session adds those files to readOnly. Tested in "committed tests are protected in the build", including the denied request on auto-approve.
- ✓ **AC10**: The checks' verify loops over testsfirst.commands() once the checks pass, and a failure goes into the fix-round path. Tested in "after the checks pass…", pass and fail variants, with fixRound 1.
- ✓ **AC11**: renderVerification takes testsFirst and renders the section. Tested in the AC4 test (failed/passed rows), the AC3a skip test and the new checks.test.ts test.
- ✓ **AC12**: The planPrompt Changes text and reviewPrompt's <tests-first> block, fed by reviewContext. Tested in gates.test.ts and review.test.ts.
- ✓ **AC13**: A failed run takes the default `failed` status, and a reply resumes s-t with the `written` schema. Tested in "a failed test-step run stops at Failed…".

### Planned tests

- ✓ **the test step runs in a fresh session between the plan and the build**: testsfirst.test.ts: phase order, resume undefined, SPEC and PLAN in the prompt, models.defaults.tests balanced/medium
- ✓ **the test step writes tests only**: testsfirst.test.ts: deny with /tests only/, src/app.ts absent, allow for test/app.test.ts, no request, tools without Bash or AskUserQuestion
- ✓ **skips: no check command**: testsfirst.test.ts, including the verification.md skip line
- ✓ **skips: no tests to write**: testsfirst.test.ts
- ✓ **skips: item by item**: testsfirst.test.ts: 3 tasks, no tests call, skip reason, item 1 prompt
- ✓ **every test fails: one run per command, one commit before the build**: testsfirst.test.ts: commands once, HEAD files and subject at build time, rows failed, verification rows failed/passed
- ✓ **a passing test goes back to the test step**: testsfirst.test.ts
- ✓ **still passing after 2 send-backs: Needs you, reply, build anyway**: testsfirst.test.ts, plus a 409 on a second build-anyway
- ✓ **still passing on auto-approve builds anyway**: testsfirst.test.ts "still passing on auto-approve builds anyway, without asking"
- ✓ **shared command runs once**: testsfirst.test.ts: failing variant (one run, three times checked together) and passing variant (all names sent back)
- ✓ **couldn't run**: testsfirst.test.ts: timeout sent back, and blocked host and can't-start each with and without auto-approve
- ✓ **committed tests are protected in the build**: testsfirst.test.ts. It uses .js file names instead of .ts, which changes how it runs, not what it checks.
- ✓ **after the checks pass, each test-first command runs again**: testsfirst.test.ts: pass variant and fail variant (fix run with output, fixRound 1)
- ✓ **a failed test-step run stops at Failed and resumes**: testsfirst.test.ts
- ✓ **renderVerification: a Tests first section, also when no check ran**: checks.test.ts
- ✓ **the plan prompt says a separate step writes the named tests first**: gates.test.ts
- ✓ **the review prompt carries the Tests first record**: review.test.ts
- ✓ **e2e real-sdk asserts the tests-first skip card**: test/e2e/real-sdk.spec.ts, now picking the card with { hasText: "no tests to write" } so the earlier "started" card doesn't match first; fake-model.ts and serve.ts answer `written`

### Previous round

- ● still open (suggestion): **AUDIT_ROOT copies ARTIFACTS_ROOT instead of sharing it**
- ● still open (suggestion): **The tests_review screen shows `why` as plain text**
- ● still open (suggestion): **Orphaned doc comment left after moving retryRoute**
- ● still open (suggestion): **Build anyway starts the build with the plan approver's byYou**

### Suggestions

- **AUDIT_ROOT copies ARTIFACTS_ROOT instead of sharing it** (`src/features/testsfirst/index.ts`): `const AUDIT_ROOT = "docs/agentic"` repeats `ARTIFACTS_ROOT` from src/features/artifacts/artifacts.ts. The comment says a feature may not import another. The same change already moved `blockedHosts`, `cantStart`, the notes and `TEST_PATTERNS` into `src/core` for that reason, so this constant could move to core too and be imported in both places. As it is, the two can drift apart. The handoff should also mention that the shared helpers moved into core: the plan said to import them from `../checks/`.
- **The tests_review screen shows `why` as plain text** (`public/js/features/testsfirst.js`): Each row's `${r.before}: ${r.why}` is plain text. For a command that couldn't start, `why` is `cantStartNote(start)`, which quotes a raw line of command output, and that line can contain backticks. CLAUDE.md (UI text) asks for `md()` on text the server writes for a card. Rendering the result line with `md(...)` would fix it.
- **Orphaned doc comment left after moving retryRoute** (`test/features/checks/checks.test.ts`): The comment `/** The retry route, called as the server would. */` is still there, but the helper it described moved to `postRoute` in test/lab.ts. It now sits above an unrelated test. Remove it.
- **Build anyway starts the build with the plan approver's byYou** (`src/features/testsfirst/index.ts`): `toBuild` takes `byYou` from the `started` item, which records who approved the plan. When you click Build anyway, the build that follows is your decision. If the plan check approved the plan, that build is still enqueued without `byYou`. This doesn't break any acceptance criterion, but passing `byYou: true` from the route would be more accurate.
