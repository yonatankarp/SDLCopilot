# Plan: Fix: `gh run view` in the safe network list can read any CI run in the repo

| | |
|---|---|
| Ticket | `t-mxluddcd-334c` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
`gh run view` runs without asking only after the lab confirms with GitHub that the run or job belongs to the ticket's own branch. `gh run list` runs without asking only when filtered with `--branch <ticket branch>`. Everything else asks. `gh pr checks`, `git fetch origin` and the lab's own CI handling stay as they are.

## Changes

### 1. `src/core/permissions.ts`
- Add `import type { Gh } from "./git.ts";`.
- **`decide(tool, input, worktree, branch?: string)`**: add an optional 4th parameter and pass it on: `isSafeNetwork(String(input.command), branch)`. Nothing else changes.
- **`isSafeNetwork(command: string, branch?: string): boolean`**:
  - The `git` branch and the `gh pr` branch are unchanged.
  - Replace the final `gh run` line with: `if (sub === "run" && args[0] === "list") { const b = runListBranches(w); return !!branch && b !== null && b.length === 1 && b[0] === branch; } return false;`
  - `gh run view` now always returns false here, because it needs the async lookup below.
  - Update the comment to say that runs are limited to the ticket's own branch.
- **New `runListBranches(w: string[]): string[] | null`** (not exported). It walks `w` from index 3, after `gh run list`.
  - Flags that take a value: `--branch`, `-b`, `--limit`, `-L`, `--json`, `--jq`, `-q`, `--template`, `-t`, `--status`, `-s`, `--workflow`, `--commit`, `-c`, `--event`, `-e`, `--user`, `-u`, `--created`. The value is either the text after the first `=` in a `--long=value` word, or the next word. If the value is missing, return null.
  - Boolean flags: `--all`, `-a`.
  - Collect the values of `--branch` and `-b` into an array.
  - Return null for any positional word, unknown flag (this covers `--repo`, `-R…`, `--web`, `-w` and attached forms like `-L5`) or missing value. Otherwise return the collected branches.
- **New exported `parseRunView(command: string): { run?: string; job?: string } | null`**:
  - Run `words(command)`. Return null unless the words start with `gh run view`.
  - Walk from index 3:
    - Flags that take a value: `--job`/`-j` (stored as `job`), `--json`, `--jq`, `-q`, `--template`, `-t`, `--attempt`, `-a`. Same rules for `=` and the next word as above. A second `--job` returns null.
    - Boolean flags: `--log`, `--log-failed`, `--verbose`, `-v`, `--exit-status`.
    - Any other word starting with `-` returns null.
    - Words not starting with `-` are positional.
  - Return null if:
    - there is more than one positional word
    - the run (positional[0]) or the job doesn't match `/^[1-9][0-9]{0,19}$/`
    - there is neither a run nor a job
  - Otherwise return `{ run, job }`, leaving out whichever is missing.
- **New exported `async function ownsRun(target: { run?: string; job?: string }, branch: string, gh: Gh, cwd: string): Promise<boolean>`**:
  - **If `target.job` is set:** call `gh(["api", \`repos/{owner}/{repo}/actions/jobs/${job}\`, "--jq", "[.run_id, .head_branch] | @tsv"], cwd)`. Split the trimmed output on `\t` into `[runId, head]`. Return `head === branch && (target.run === undefined || String(runId) === target.run)`. This one call covers both checks in R2: if the job is in that run and on the branch, the run is on the branch too.
  - **Otherwise:** call `gh(["run", "view", target.run!, "--json", "headBranch", "--jq", ".headBranch"], cwd)`. Return `out.trim() === branch`.
  - Wrap everything in try/catch. Any error returns false.
- **New exported `const LOOKUP_TIMEOUT_MS = 15_000`.**
- **New exported `async function decideWithLookup(tool: string, input: Record<string, unknown>, ticket: { worktree: string; branch: string }, gh?: Gh, timeoutMs = LOOKUP_TIMEOUT_MS): Promise<"allow" | "ask">`**:
  1. If `decide(tool, input, ticket.worktree, ticket.branch) === "allow"`, return `"allow"`.
  2. If `tool !== "Bash"`, or `gh` is missing, or `ticket.branch` is empty, return `"ask"`.
  3. Set `target = parseRunView(String(input.command))`. If it is null, return `"ask"`. No lookup happens in this case.
  4. Race `ownsRun(target, ticket.branch, gh, ticket.worktree)` against a timer that resolves false after `timeoutMs`. Clear the timer once the race settles. Return `"allow"` if the result is true, otherwise `"ask"`.
- **Replace `SAFE_NETWORK_HINT` with `export function safeNetworkHint(branch: string): string`**. It returns: "Outside the sandbox, these run without asking, each as a single command (no pipes, `;`, `&&` or redirects): `git fetch origin [branch]`, `gh pr checks` (no number: this branch's PR), `gh run list --branch ${branch}` and `gh run view <run id>` / `gh run view --job <job id>` for runs of this ticket's branch (`${branch}`) only (filter with --json/--jq; find run ids with the `gh run list` above). Runs of any other branch, and anything else outside the sandbox, ask the human, who may be away for hours." Update the comment on `isSafeNetwork` that mentions SAFE_NETWORK_HINT so it names `safeNetworkHint`.

### 2. `src/core/runner.ts`
- Import `decideWithLookup` instead of `decide`. Add `import type { Gh } from "./git.ts";`.
- Add an optional `gh?: Gh;` to `LabDeps`, with this doc comment: "Looks up a CI run's branch before `gh run view` runs without asking. Absent: `gh run view` always asks."
- In `canUseTool`, replace the final `decide(...) === "allow" ? … : …` with `return decideWithLookup(tool, input, ticket, deps.gh).then((d) => d === "allow" ? decided(toolUseID, "allowed by rule")({ behavior: "allow" as const }) : ask(ticket.id, tool, input, signal).then(decided(toolUseID, "asked you")));`. The existing labels stay as they are.

### 3. `src/app.ts`
- Pass `gh` into `createLab({ … })`. It is already in scope from `AppDeps`.

### 4. `src/features/gates/prompts.ts` and `src/features/gates/index.ts`
- prompts.ts:
  - Import `safeNetworkHint` instead of `SAFE_NETWORK_HINT`.
  - Change the signature to `buildPrompt(note: string, checkCommand: string, h: Handoff, branch: string)`.
  - Use `${safeNetworkHint(branch)}` where the hint goes.
- index.ts line 116: pass `store.getTicket(ticketId)!.branch` as the 4th argument.

### 5. Docs
- `docs/guide/security.md` line 18: replace "`gh run list|view` (this repository only)" with "`gh run list --branch <the ticket's branch>` and `gh run view` of a run or job on the ticket's own branch (the lab checks the run's branch with GitHub first; another branch's run, or a failed check, asks you), this repository only".
- `docs/design-notes/steps/09-autonomy.md`:
  - Line 65: say the same about `gh run list` and `gh run view`. Add one sentence on why: a run id can name any branch's run, so the lab asks GitHub which branch the run or job is on before letting it through, and if the lookup fails, it asks you.
  - Line 68: change "The test lists the 43 commands it refuses." to "The test lists the commands it refuses."

### 6. `test/core/permissions.test.ts`
- Import `parseRunView`, `decideWithLookup` and `safeNetworkHint`. Add `import type { Gh } from "../../src/core/git.ts";`.
- **Update the test "isSafeNetwork: fetch from origin, read the PR's CI; one command, nothing riding along"**:
  - Both loops call `decide("Bash", { command }, wt, "agent/x-1")`.
  - Remove `gh run view 4901 --job 1507 --log-failed` from the ok list.
  - Add to the ok list: `gh run list -b agent/x-1` and `gh run list --branch=agent/x-1`.
  - Add to the no list:
    - `gh run view 4901 --job 1507 --log-failed` (the sync rule never allows view)
    - `gh run list`
    - `gh run list --branch main`
    - `gh run list --branch agent/other-2`
    - `gh run list --branch agent/x-1 --branch main`
    - `gh run list -L5 --branch agent/x-1`
    - `gh run view 4901 --repo other/repo`
    - `gh run view 4901 --web`
    - `gh run view 4901 | grep x`
- **New test "decide: gh run list asks when the ticket's branch isn't known"**: `decide("Bash", { command: "gh run list --branch agent/x-1" }, wt)` returns `"ask"`.
- **New test "parseRunView: one run and/or one job, known flags only"**:
  - `gh run view 4901 --log` → `{ run: "4901" }`
  - `gh run view --job 1507 --log-failed` → `{ job: "1507" }`
  - `gh run view 4901 --job=1507 --json jobs --jq .jobs` → `{ run: "4901", job: "1507" }`
  - These all return null: `gh run view`, `gh run view 4901 5000`, `gh run view abc`, `gh run view 0`, `gh run view 4901 --repo other/repo`, `gh run view 4901 -Rother/repo`, `gh run view 4901 --web`, `gh run view 4901 --job`, `gh run view --job 1 --job 2`, `gh run view 4901 --unknown`, `gh run view 4901 | grep x`, `gh run list`.
- **Shared fake for the next tests**:
  - Runs: `4901` is on `agent/x-1`; `5000` is on `main`.
  - Jobs: `1507` → run `4901`, branch `agent/x-1`; `2600` → run `5000`, branch `main`.
  - A `Gh` that records the args of every call. For `run view` it returns `branch + "\n"`. For `api` it takes the id from the end of the path and returns `runId + "\t" + branch + "\n"`. Unknown ids throw.
  - `const t = { worktree: wt, branch: "agent/x-1" }`.
- **New test "decideWithLookup: the ticket's own run or job runs without asking"** (AC1, AC3):
  - `gh run view 4901 --log` → allow
  - `gh run view --job 1507 --log-failed` → allow
  - `gh run view 4901 --job 1507 --log-failed` → allow
- **New test "decideWithLookup: another branch's run or job asks"** (AC2, AC4):
  - `gh run view 5000 --log` → ask
  - `gh run view --job 2600 --log-failed` → ask
  - `gh run view 4901 --job 2600` → ask
- **New test "decideWithLookup: no id, two ids, or a disallowed flag asks without a lookup"** (AC5, AC9):
  - `gh run view`, `gh run view 4901 5000`, `gh run view 4901 --repo other/repo`, `gh run view 4901 --web`, `gh run download 1` and `gh run view 4901 | grep x` each → ask.
  - The fake's recorded calls are empty afterwards.
- **New test "decideWithLookup: a failed or slow lookup, no gh, or no branch asks"** (AC6):
  - `gh run view 7777` (the fake throws) → ask.
  - A `Gh` that never resolves, with `timeoutMs` 20 → ask.
  - No `gh` passed → ask.
  - `{ worktree: wt, branch: "" }` → ask.
- **New test "decideWithLookup: what the sync rule allows still runs, with no lookup"** (AC7, AC9):
  - `gh pr checks`, `git status`, `gh run list --branch agent/x-1` and `Edit src/a.ts` → allow.
  - The `gh` passed throws if called.
- **New test "safeNetworkHint names the ticket's branch"** (AC10): `safeNetworkHint("agent/x-1")` includes `gh run list --branch agent/x-1` and `only`.

## Verification
- `npm run check` (tsc) passes: the signatures change and `createLab` callers in tests and evals still compile because `gh` is optional.
- `npm test` passes, including the updated and new tests in `test/core/permissions.test.ts`.
- How each acceptance criterion is proven:

| AC | Proof |
|---|---|
| AC1 | "decideWithLookup: the ticket's own run or job runs without asking" (`gh run view 4901 --log`) |
| AC2 | "decideWithLookup: another branch's run or job asks" (`gh run view 5000 --log`) |
| AC3 | "decideWithLookup: the ticket's own run or job…" (job alone, and run + job) |
| AC4 | "decideWithLookup: another branch's run or job asks" (job 2600 alone; run 4901 + job 2600) |
| AC5 | "decideWithLookup: no id, two ids, or a disallowed flag asks…"; also "parseRunView" |
| AC6 | "decideWithLookup: a failed or slow lookup, no gh, or no branch asks". After "ask", the existing approval flow in runner takes over (unchanged code), so the run continues normally after your answer. |
| AC7 | Ok list in the updated isSafeNetwork test (`--branch`, `-b`, `--branch=`); "…what the sync rule allows still runs" |
| AC8 | No list in the updated isSafeNetwork test; "decide: gh run list asks when the ticket's branch isn't known" |
| AC9 | `gh pr checks` in the ok list and in "…what the sync rule allows"; `--repo`, `--web`, `gh run download 1` and a pipe in the no lists |
| AC10 | "safeNetworkHint names the ticket's branch"; the reviewer reads the diff of `docs/guide/security.md` and `09-autonomy.md` |
| AC11 | The existing ship tests in `npm test` pass unchanged. The lab's own `gh run view --job N --log-failed` in ship/watch calls `gh` directly and never goes through `canUseTool`/`decide`. |

## Risks and open questions
- **Extra GitHub calls.** The lookup is one `gh` call before each allowed `gh run view`, with a 15 s cap. A slow or unreachable GitHub turns the command into a question for you instead of failing, as R7 requires.
- **Branch-name match only.** A fork with a branch of the same name would count as the ticket's own (accepted in the spec's non-goals).
- **Narrower flag lists.** The flags accepted for `gh run view`/`list` are now fixed lists. Rarely used flags not on them (e.g. `gh run list -w`, attached short forms like `-L5`) now ask. This is stricter than before, on purpose.
- **Lookup uses the jobs API.** The job lookup uses `gh api repos/{owner}/{repo}/actions/jobs/<id>`. `gh` fills in `{owner}/{repo}` from the worktree's origin, the same repo the agent's command would hit.

## Plan check: handed to you

Not as is. The permission logic and its tests cover every acceptance criterion, but two compile errors would fail `npm run check`: the new `branch` parameter clashes with an existing local `branch` helper in `isSafeNetwork`, and `buildPrompt` gets a new required 4th argument that `evals/evals.ts` never passes (`tsc` includes `evals/`). No test checks that the runner and `app.ts` pass `gh` through.

- ✓ **AC1**: Step 1 adds `parseRunView`, `ownsRun` and `decideWithLookup`; steps 2 and 3 wire them in through `canUseTool` and `createLab({ gh })`. Test: "decideWithLookup: the ticket's own run or job runs without asking" (`gh run view 4901 --log` → allow), with a fake `gh` where run 4901 is on `agent/x-1`. No test covers the runner/app wiring (see problems).
- ✓ **AC2**: `ownsRun` compares the run's `headBranch` with the ticket's branch. Test: "decideWithLookup: another branch's run or job asks" (`gh run view 5000 --log` → ask).
- ✓ **AC3**: For a job, `ownsRun` calls `gh api repos/{owner}/{repo}/actions/jobs/<id>` and checks `head_branch`, plus `run_id` when a run is also named. Test: the own-run test also covers `gh run view --job 1507 --log-failed` and `gh run view 4901 --job 1507 --log-failed` → allow.
- ✓ **AC4**: Same job lookup; a different branch, or a `run_id` that doesn't match the named run, asks. Test: "another branch's run or job asks" covers `--job 2600` and `4901 --job 2600` → ask.
- ✓ **AC5**: `parseRunView` returns null when no id or two ids are given, so the command asks without a lookup. Tests: "no id, two ids, or a disallowed flag asks without a lookup" (also checks the fake recorded no calls) and the parseRunView null cases.
- ✓ **AC6**: `ownsRun` turns any error into false, and a 15 s timer turns a slow lookup into false; both lead to ask. Test: "a failed or slow lookup, no gh, or no branch asks" (the fake throws on 7777; a `gh` that never resolves with timeoutMs 20). After that, the existing ask/approval flow in the runner takes over unchanged.
- ✓ **AC7**: `runListBranches` plus the branch check in `isSafeNetwork`. Test: the updated isSafeNetwork ok list (`--branch … --limit 5 --json --jq`, `-b agent/x-1`, `--branch=agent/x-1`) and the "sync rule allows" test.
- ✓ **AC8**: The updated no list has `gh run list`, `--branch main`, `--branch agent/other-2` and `--branch agent/x-1 --branch main`. A new test covers the case where the ticket's branch isn't known.
- ✓ **AC9**: `gh pr checks` stays in the ok list and in the "sync rule allows" test. `--repo`, `--web`, `gh run download 1` and the pipe are in the isSafeNetwork no list and in the decideWithLookup no-lookup test.
- ✓ **AC10**: `safeNetworkHint(branch)` is used in `buildPrompt`. Test: "safeNetworkHint names the ticket's branch". The edits to `docs/guide/security.md` line 18 and `09-autonomy.md` line 65 are checked by reading the diff.
- ✓ **AC11**: `ship.ts:248` calls `gh` directly and never goes through `canUseTool`. The existing test `test/features/ship/ship.test.ts` (around line 396, checking `run view --job 22 --log-failed`) stays in `npm test` unchanged.

### Problems

- Compile error in `isSafeNetwork`: the plan adds a parameter named `branch`, but the function body already declares `const branch = (b: string | undefined) => …` (`src/core/permissions.ts` line 51, used for `git fetch`). Redeclaring a parameter as a `const` is an error in both TypeScript and JS. The plan's new line `!!branch && … b[0] === branch` also means the parameter but would resolve to the helper. The plan should rename one of them.
- `npm run check` will fail: the plan makes `branch` a required 4th parameter of `buildPrompt`, but `evals/evals.ts:154` calls `buildPrompt("", "", { request, plan })` with 3 arguments, and `tsconfig.json` includes `evals`. The plan only updates `src/features/gates/index.ts`, and its Verification wrongly says only `gh` being optional matters. It needs to update `evals/evals.ts` (e.g. pass `branch`, which is in scope there) or make the parameter optional.
- No test covers the wiring in `runner.ts` and `app.ts`. `LabDeps.gh` is optional and every new test calls `decideWithLookup` directly. If `canUseTool` keeps calling `decide`, or `app.ts` doesn't pass `gh`, all tests still pass, but in the real app `gh run view` always asks, so AC1 and AC3 fail. A runner/lab test with a fake `gh` and a `gh run view` tool call that expects no approval request would close this gap.
