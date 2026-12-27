# Review: Tests first: a test step writes failing tests before the build

| | |
|---|---|
| Ticket | `t-my62yu9y-4476` |
| Rounds | 1 |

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
