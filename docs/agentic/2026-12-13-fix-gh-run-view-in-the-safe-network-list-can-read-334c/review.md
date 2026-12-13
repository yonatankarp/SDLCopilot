# Review: Fix: `gh run view` in the safe network list can read any CI run in the repo

| | |
|---|---|
| Ticket | `t-mxluddcd-334c` |
| Rounds | 1 |

## Round 1: passed

2026-12-13 13:11:15 UTC · strong (high), opus

The change does what the spec and plan ask. `gh run view` now runs without asking only after a read-only GitHub lookup, with a timeout, confirms that the run or job is on the ticket's branch. `gh run list` runs without asking only when its single branch filter is the ticket's branch. `gh pr checks`, `git fetch origin` and the lab's own CI handling are untouched, and the prompt hint and both docs are updated. The one departure from the plan is in `evals/evals.ts`: it now passes `branch` to `buildPrompt`. That was needed for `npm run check` to compile, because the new parameter is required. Every test the plan names is present and checks what the plan says.

### Acceptance criteria

- ✓ **AC1**: `parseRunView` returns {run:"4901"}. `ownsRun` calls `gh run view 4901 --json headBranch` and compares the result with the ticket branch. `decideWithLookup` returns allow, and runner.ts `canUseTool` uses it. Test: "decideWithLookup: the ticket's own run or job runs without asking".
- ✓ **AC2**: `ownsRun` returns false when headBranch is `main`, so the command asks. Test: "decideWithLookup: another branch's run or job asks" (`gh run view 5000 --log`).
- ✓ **AC3**: The job path in `ownsRun` uses `gh api repos/{owner}/{repo}/actions/jobs/<id>`, returns run_id and head_branch, and checks that the branch matches and that the run matches when one is given. Test covers `--job 1507 --log-failed` and `4901 --job 1507 --log-failed`.
- ✓ **AC4**: Job 2600 is on `main`, so it asks. For `4901 --job 2600`, run_id 5000 is not 4901, so it asks. Both are in the "another branch's run or job asks" test.
- ✓ **AC5**: `parseRunView` returns null when the command names no id or more than one positional, and `decideWithLookup` then asks without a lookup. Tests: the parseRunView null list, and "no id, two ids, or a disallowed flag asks without a lookup", which asserts that no gh calls were made.
- ✓ **AC6**: `ownsRun` returns false on any error. `decideWithLookup` races the lookup against a timer (`LOOKUP_TIMEOUT_MS` = 15 s) and clears it afterwards. On ask, runner.ts falls through to the existing `ask()` approval flow. Test: "a failed or slow lookup, no gh, or no branch asks" covers an unknown id (7777), a lookup that never resolves (20 ms timeout), no gh, and an empty branch.
- ✓ **AC7**: `runListBranches` parses `--branch`, `--branch=` and `-b` plus the known value flags, and `isSafeNetwork` requires exactly one branch value equal to the ticket branch. All three forms, including the jq example, are in the ok list of the updated isSafeNetwork test and in the "what the sync rule allows" test.
- ✓ **AC8**: No filter gives `[]`, which fails the length check. Another branch fails the equality check. Two branch filters give length 2. All four commands are in the no list. "decide: gh run list asks when the ticket's branch isn't known" covers the case where the ticket's branch is undefined.
- ✓ **AC9**: The `gh pr` branch of `isSafeNetwork` is unchanged. `run view` never passes the synchronous rule, and `parseRunView` rejects `--repo`, `-R…` and `--web`, plus any unknown flag. `gh run download 1` returns false. A pipe makes `words()` return null. All are in the no lists of the tests.
- ✓ **AC10**: `safeNetworkHint(branch)` in permissions.ts says the commands run without asking only for runs of the ticket's branch, and tells the agent to find run ids with `gh run list --branch <branch>`. `buildPrompt` uses it, and gates/index.ts passes the ticket's branch. security.md line 18 and 09-autonomy.md line 65 describe the new rule. Test: "safeNetworkHint names the ticket's branch".
- ✓ **AC11**: The ship and watch code is not touched. The lab's own `gh` calls go to `deps.gh` directly and never through `canUseTool`/`decideWithLookup`. The existing ship tests pass as part of `npm test`.

### Planned tests

- ✓ **Update "isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along"**: test/core/permissions.test.ts: both loops pass "agent/x-1". The view command is removed from the ok list. `-b agent/x-1` and `--branch=agent/x-1` are added to the ok list. All 9 planned entries are added to the no list.
- ✓ **decide: gh run list asks when the ticket's branch isn't known**: test/core/permissions.test.ts, with the assertion exactly as planned.
- ✓ **parseRunView: one run and/or one job, known flags only**: All 3 positive cases and all 12 null cases from the plan are present.
- ✓ **Shared fakeGh**: `fakeGh()` with runs 4901 and 5000, jobs 1507 and 2600, call recording, the planned output formats, and a throw for unknown ids. `t = { worktree: wt, branch: "agent/x-1" }`.
- ✓ **decideWithLookup: the ticket's own run or job runs without asking**: All three commands are asserted to allow.
- ✓ **decideWithLookup: another branch's run or job asks**: `5000 --log`, `--job 2600 --log-failed` and `4901 --job 2600` are asserted to ask.
- ✓ **decideWithLookup: no id, two ids, or a disallowed flag asks without a lookup**: All six commands ask, and the test asserts `calls` is empty.
- ✓ **decideWithLookup: a failed or slow lookup, no gh, or no branch asks**: Covers 7777 with the fake throwing, a gh that never resolves with timeoutMs 20, no gh, and an empty branch.
- ✓ **decideWithLookup: what the sync rule allows still runs, with no lookup**: `gh pr checks`, `git status`, `gh run list --branch agent/x-1` and an Edit inside the worktree allow, with a gh that throws if called.
- ✓ **safeNetworkHint names the ticket's branch**: The test asserts the hint includes `gh run list --branch agent/x-1` and `only`.

No findings.
