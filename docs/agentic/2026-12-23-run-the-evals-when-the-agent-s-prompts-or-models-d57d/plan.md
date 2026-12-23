# Plan: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| State | approved |
| Checks | `npx tsc && npm test && node ci/audit.ts` |
| Versions | 2 |

## Plan

## Goal
Add a comparison mode to `npm run eval`, run on the maintainer's machine:
- `--pr <n>` runs a fixed baseline set and compares it with the latest main result stored in `docs/evals/` on `origin/main`. It posts or updates one PR comment and sets an `evals` commit status.
- `--main` stores a complete main run by opening a results PR. That PR adds the run's JSON and regenerates the page `docs/evals/README.md`; once merged, the run is the new baseline.

A secret-free CI job marks PRs that touch prompts, schemas or model defaults with a `pending` `evals` reminder.

## Changes

### 1. `evals/evals.ts` (extend)
- `export const BASELINE_REPEAT = 2;`
- `export function buildDefault(): ModelChoice` (type from `src/core/models.ts`):
  - It creates a throwaway lab: `createLab({ store: openStore(":memory:"), events: new EventEmitter(), query: (() => (async function* () {})()) as QueryFn, maxTurns: 1, maxBudgetUsd: 0, env: {} })`.
  - It returns `{ tier, effort, model: lab.core.models.tiers[tier] }`, where `{ tier, effort } = lab.core.models.defaults.build`.
  - Because `env` is `{}`, local `TIER_*` and `MODEL_*` settings are ignored, and a PR that changes the build default in code is measured with the new default (R1).
- `export async function baselineRun(s: Omit<EvalSettings, "choices" | "repeat" | "env">): Promise<{ choice: ModelChoice; results: RunResult[] }>`: it runs `runEvals({ ...s, choices: [{ tier, effort }], repeat: BASELINE_REPEAT, env: {} })` with `buildDefault()`'s choice.
- `runEvals`, `summarize`, `loadTasks`, `parseChoice` and `evalQuery` stay unchanged.

### 2. `evals/compare.ts` (new): comparison logic and its git/gh I/O
Imports:
- `type Gh` from `../src/core/git.ts`
- `type RunResult` and `summarize` from `./evals.ts`
- types from `../src/core/models.ts`

Constants:
- `RESULTS_DIR = "docs/evals/results"`
- `TREND_PAGE = "docs/evals/README.md"`
- `STATUS_CONTEXT = "evals"`
- `COMMENT_MARKER = "<!-- sdlcopilot-evals -->"`

Helpers:
- `git(cwd, args, opts: { input?: string; env?: Record<string,string> } = {})` calls `execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe", input, env: { ...process.env, ...opts.env } }).trim()`.
- `dirty(cwd)`: `git status --porcelain --untracked-files=no` is non-empty. Untracked local result files never count.
- `stats(runs: RunResult[]): Side` counts runs whose status isn't `skipped`: passed, runs, meanCost, meanTurns, meanSeconds. Means are 0 when there are no runs.

Types:
- `EvalRecord { version: 1; sha; date (ISO); branch; pr?: number; tier: Tier; effort: Effort; model; repeat; budgetUsd; complete: boolean; skipped: number; runs: RunResult[] }`
- `Side { passed; runs; meanCost; meanTurns; meanSeconds }`
- `TaskRow { task; pr: { passed; runs }; base: { passed; runs } | null }`
- `Comparison { pr: Side; base: Side | null; tasks: TaskRow[]; newTasks: string[]; goneTasks: string[]; drop: boolean }`

**Pure functions**

`toRecord(results, meta: Omit<EvalRecord, "version" | "complete" | "skipped" | "runs">): EvalRecord`
- `skipped` is the number of `skipped` runs. `complete` is `skipped === 0`.

`compare(pr, base | null): Comparison`
- With no base: compare all PR tasks; `newTasks` and `goneTasks` are empty.
- With a base: compare the sorted intersection of task names. `newTasks` = PR minus base, `goneTasks` = base minus PR.
- Each `Side` is `stats` over the runs of compared tasks.
- `drop = base !== null && pr.passed < base.passed`.

`statusFor(cmp, record): { state; description }`. Every description starts with the pass counts (R8):
- `text` is `` `${p}/${n} vs main ${b}/${m}` ``, or `` `${p}/${n}; no main baseline to compare with` `` when there is no base.
- If `!record.complete`: state `error`, description `` `${text}; incomplete: ${skipped} builds skipped` ``.
- Else if `drop`: state `failure`, description `text`.
- Else: state `success`, description `text`.

`renderComment(cmp, record, base, trend: EvalRecord[]): string`: headed sections, each with a one-line note:
```
<!-- sdlcopilot-evals -->
## Evals: 9/10 vs main 10/10            (no base: "## Evals: 10/10 (no main baseline)")
_Build phase, balanced/medium (sonnet), each task ×2, commit `abc1234`_

> **Pass-rate drop:** this PR passes 9 of 10 runs; main passed 10 of 10.     (only if drop)
> **Incomplete:** the run stopped at the $2 budget; 3 builds skipped.        (only if !complete)

### Summary
How this PR compares with the latest main result.
| Metric | This PR | main | Change |
|---|---|---|---|
| Passed | 9/10 | 10/10 | -1 |
| Mean cost | $0.071 | $0.070 | +$0.001 |
| Mean turns | 6.0 | 5.8 | +0.2 |
| Mean time | 14s | 13s | +1s |
(no base: the main and Change cells are "–")

### Per task
Passes per task, out of the runs on each side.
| Task | This PR | main |
| fix-add | 2/2 | 2/2 |

### Not compared                        (only if newTasks or goneTasks)
- New in this PR: `F`
- Only on main: `X`

### Baseline
main @ `abc1234`, 2026-12-20.           (no base: "No main baseline yet: there was nothing to compare with.")

### Trend
Pass rate of the last 5 stored main results, newest first.
- 2026-12-20 `abc1234`: 10/10 (100%)
(empty: "No stored main results yet.")
```
- The Change column uses signed numbers: an integer for passes, 3 decimals for dollars, 1 decimal for turns, whole seconds.
- A trend line is `stats(record.runs)`.

`resultName(r)`: `` `${RESULTS_DIR}/${r.date.slice(0,19).replace(/[:T]/g,"-")}-${r.sha.slice(0,7)}.json` ``

`renderTrendPage(records: EvalRecord[]): string`. It is deterministic, and `records` are sorted newest first:
```
# Eval results

<!-- Generated by `npm run eval -- --main`. Don't edit this page: the next results PR rewrites it. -->

How the build phase does on main over time: every task in `evals/tasks` twice, at the build phase's default model. How to run and read them: [Evals guide](../guide/evals.md).

## Trend
One row per stored main run, newest first.

| Date | Commit | Model | Passed | Mean cost | Mean turns | Mean time | Data |
|---|---|---|---|---|---|---|---|
| 2026-12-20 | `abc1234` | balanced/medium (sonnet) | 10/10 (100%) | $0.071 | 6.0 | 14s | [JSON](results/<file>.json) |

## Latest run per task
Passes per task in the newest run (2026-12-20, `abc1234`).

| Task | Passed |
|---|---|
| fix-add | 2/2 |
```
With no records, both sections hold `No main runs stored yet.`

**I/O**

`fetchStored(cwd, log): EvalRecord[]` reads the baseline from origin/main:
1. `git fetch -q origin +refs/heads/main:refs/remotes/origin/main` (errors are thrown).
2. `git ls-tree --name-only refs/remotes/origin/main docs/evals/results/` and keep the `*.json` files. A missing folder gives an empty list.
3. Parse each file with `git show refs/remotes/origin/main:<name>`. Skip a file that isn't valid JSON or doesn't have `version === 1`, logging `Skipped <name>: not an eval record.`
4. Sort by `date`, newest first.

`checkPr(gh, cwd, pr): Promise<{ head; branch } | string>` returns an error string at the first check that fails, in this order:
1. `gh auth status` throws: ``gh is not logged in: run `gh auth login` first.``
2. `gh pr view <pr> --json state,isCrossRepository,headRefOid,headRefName` throws: `` `PR #${pr} was not found: ${msg}` ``
3. `state !== "OPEN"`: `` `PR #${pr} is not open (${state.toLowerCase()}).` ``
4. `isCrossRepository`: `` `PR #${pr} comes from a fork: evals don't run on fork PRs.` ``
5. HEAD is not `headRefOid`: ``HEAD is <h7>, not PR #<pr>'s head commit <o7>: run `gh pr checkout <pr>` and pull.``
6. `dirty`: `The working tree has uncommitted changes: commit or stash them first.`

`whyNotStored(cwd, record): string | null`, checked in this order:
1. Incomplete: `` `the run was incomplete (${skipped} builds skipped at the budget)` ``
2. The fetch of main fails: `could not fetch origin/main: <msg>`
3. `refs/remotes/origin/main` or HEAD is not `record.sha`: `HEAD <h7> is not origin/main's head <o7>`
4. `dirty`: `the working tree has uncommitted changes`

`upsertComment(gh, cwd, pr, body)`:
1. Find the comment: `gh api repos/{owner}/{repo}/issues/<pr>/comments --paginate --jq '.[] | select(.body | startswith("<!-- sdlcopilot-evals -->")) | .id'`.
2. If an id comes back, edit it: `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -f body=<body>`.
3. Otherwise post a new one: `gh api repos/{owner}/{repo}/issues/<pr>/comments -f body=<body>`.

`setStatus(gh, cwd, sha, s)`: `gh api repos/{owner}/{repo}/statuses/<sha> -f state=… -f context=evals -f description=…`.

`publishResult({ cwd, gh, record, stored, localPath, log }): Promise<string | null>` opens the results PR and never touches the user's checkout or `main` directly:
1. `branch = \`evals/${sha7}-${date.slice(0,19).replace(/[-:T]/g,"")}\``
2. `doc = { ...record, runs: record.runs.map(({ output, ...r }) => r) }`. The hidden tests' output (which can hold local paths) stays only in the local file.
3. Set up a temporary index: a `mkdtemp` folder holds `GIT_INDEX_FILE`, and `read-tree <record.sha>` loads it (that is origin/main, checked by `whyNotStored`).
4. Add the two files:
   - `hash-object -w --stdin` for `JSON.stringify(doc, null, 2) + "\n"`, then `update-index --add --cacheinfo 100644,<blob>,<resultName(doc)>`.
   - The same for `renderTrendPage([doc, ...stored]` sorted newest first`)` at `TREND_PAGE`.
5. `write-tree`, then `commit-tree <tree> -p <record.sha> -m "evals: main @ <sha7>, <p>/<n>"`.
6. `git push -q origin <commit>:refs/heads/<branch>` (no force). On an error, log `` `Could not open the results PR: ${msg}. The result is kept at ${localPath}.` `` and return null.
7. `url = (await gh(["pr","create","--base","main","--head",branch,"--title",\`evals: main @ ${sha7}, ${p}/${n}\`,"--body",<"Stores main @ <sha7>'s eval result in docs/evals/. Once merged, it is the baseline PR runs compare with.\n\n" + summarize(record.runs)>], cwd)).trim()`. On an error, log the same message plus ``(branch `<branch>` was pushed)`` and return null.
8. Remove the temp folder in `finally`, and return `url`.

`runComparison(d: { cwd; mode: { kind: "pr"; pr: number } | { kind: "main" }; budgetUsd; run: () => Promise<{ choice: ModelChoice; results: RunResult[] }>; gh: Gh; writeLocal: (r: EvalRecord) => string; log; now?: () => Date }): Promise<number>` returns the exit code. `sha = git rev-parse HEAD` and `date = (now ?? (() => new Date()))().toISOString()` are read before `run()`.

PR mode:
1. Run `checkPr`. On an error string, log `Not run: <msg>` and return 1. No build starts and nothing is posted.
2. Run `fetchStored`. If it throws, log `Not run: could not read docs/evals on origin/main: <msg>` and return 1.
3. Call `run()`. The record has `branch` = headRefName and `pr`.
4. `localPath = writeLocal(record)`. Log `summarize` and `Results: <localPath>`.
5. `base = stored[0] ?? null`. Run `upsertComment` with `renderComment(cmp, record, base, stored.slice(0,5))`, then `setStatus` on the head commit.
6. Log `evals: <state>: <description>` and return 0.

Main mode:
1. If `gh auth status` throws, log `Not run: gh is not logged in…` and return 1, before anything is spent.
2. Call `run()`. The record has `branch: "main"`. Write it with `writeLocal` and log the summary.
3. If `whyNotStored` gives a reason, log `` `Not stored: ${reason}.` `` and return 1.
4. `stored = fetchStored(...)`, then `url = await publishResult(...)`.
5. If there is a URL, log `` `Opened ${url}: once you merge it, this run is the new main baseline.` `` and return 0. Otherwise return 1.

### 3. `evals/cli.ts` (new): argument parsing and the dispatch, so plain mode is testable
`parseCli(argv): Cli`, where `Cli = { mode: "plain" | { kind: "pr"; pr: number } | { kind: "main" }; models; tasks: string[]; repeat; budgetUsd; runBudgetUsd; maxTurns; keep }`.
- Options:
  - Today's: `models`, `tasks`, `repeat`, `budget` (default 2), `run-budget` (0.5), `max-turns` (30), `keep`. `models`, `tasks` and `repeat` get no parseArgs default, so the code can tell when the user gave them; it applies `balanced/medium`, all tasks and `1` by hand.
  - New: `pr` (string) and `main` (boolean).
- The `num` check moves here from `run.ts`, with the same message.
- Errors it throws:
  - `--pr` and `--main` together: `--pr and --main can't be used together`.
  - `--pr` not a positive integer: `--pr must be a PR number`.
  - `--pr` or `--main` together with `--models`, `--tasks` or `--repeat`: `--models, --tasks and --repeat don't apply with --pr or --main: comparison mode runs a fixed set`.

`evalMain(argv, d: { root; tasksDir; resultsDir; query: QueryFn; makeRunCheck: (dataDir: string) => Promise<RunCheck>; gh: Gh; env: Record<string,string|undefined>; log; now?: () => Date }): Promise<number>`
- Set up: `cli = parseCli(argv)` and `tmp = mkdtemp(os.tmpdir()/"lab-eval-")`.
- `writeLocal(data)` writes JSON to `resultsDir/<now ISO slice(0,19) with [:T]→->.json` and returns the path.
- Plain mode is today's flow:
  1. `loadTasks(tasksDir, cli.tasks)` and the choices from `cli.models`.
  2. Log the same "N tasks × …" line.
  3. Run `runEvals({ …, query: d.query, runCheck: await d.makeRunCheck(tmp/data), root: tmp, env: d.env, log })`.
  4. Log the summary, write the results array, log `Results: <path relative to process.cwd()>`, and return 0.
  5. It never uses `d.gh` and runs no git command on `d.root`.
- Comparison mode: `runComparison({ cwd: d.root, mode, budgetUsd, run: async () => baselineRun({ tasks: loadTasks(tasksDir), budgetUsd, runBudgetUsd, maxTurns, query: d.query, runCheck: await d.makeRunCheck(tmp/data), root: tmp, log }), gh: d.gh, writeLocal, log, now })`.
- `finally`: with `keep`, log `Worktrees: <tmp>`; otherwise `rmSync(tmp)`.

### 4. `evals/run.ts` (thin)
`process.exitCode = await evalMain(process.argv.slice(2), { root: path.join(import.meta.dirname, ".."), tasksDir: path.join(import.meta.dirname, "tasks"), resultsDir: path.join(import.meta.dirname, "results"), query: evalQuery(query), makeRunCheck: (dataDir) => createCheckRunner({ dataDir, allowedDomains: [], timeoutMs: 120_000 }), gh, env: process.env, log: console.log })`

`gh` comes from `../src/core/git.ts`. The header comment lists the plain, `--pr` and `--main` forms.

### 5. `docs/evals/README.md` (new, generated)
Commit exactly `renderTrendPage([])`. No `docs/evals/results/` folder yet.

### 6. `ci/eval-reminder.ts` (new), Node built-ins only
- `export const EVAL_PATHS: RegExp[]`: the one list of paths:
  - `^evals/`
  - `^src/core/models\.ts$`
  - `^src/core/runner\.ts$`
  - `^src/features/[^/]+/prompts\.ts$`
  - `^src/features/[^/]+/index\.ts$`
  - `^src/features/checks/ci\.ts$`
  - `^src/features/issues/suggest\.ts$`
  - `^src/features/ship/(ship|watch)\.ts$`
  - `^src/features/visual/config\.ts$`

  `docs/evals/` doesn't match, so results PRs get no reminder.
- `export function needsEvals(files: string[]): boolean`
- `export const reminderDescription = (pr: number) => \`Prompts or models changed: run npm run eval -- --pr ${pr} locally\``
- `export async function reminder(d: { env; api: (method: "GET"|"POST", path: string, body?: object) => Promise<unknown>; log }): Promise<number>`. It always returns 0 and the whole function is in a try/catch.
  1. If `IS_FORK === "true"` or `ACTOR === "dependabot[bot]"`, log `Skipped: fork or Dependabot PR (no write token).` and return. It makes no API calls.
  2. List the changed files: `GET /repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}/files?per_page=100&page=N` for N = 1.., stopping when a page has fewer than 100 entries or N > 30. Use each entry's `.filename`.
  3. If `!needsEvals(files)`, log `No prompt, schema, model-default or evals change: nothing to do.` and return.
  4. `GET /repos/${repo}/commits/${HEAD_SHA}/statuses?per_page=100`. If any entry has `context === "evals"`, log `evals is already set on this commit: left as it is.` and return.
  5. `POST /repos/${repo}/statuses/${HEAD_SHA}` with `{ state: "pending", context: "evals", description: reminderDescription(pr) }`.
  6. On any error, log `::warning::Eval reminder: <msg>` and return 0.
- `main()` builds `api` with `fetch` against `${GITHUB_API_URL ?? "https://api.github.com"}`. Headers: `Authorization: Bearer ${GH_TOKEN}`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`. A response that isn't OK throws `` `${method} ${path}: ${status}` ``.
- `if (import.meta.main) process.exitCode = await main();`

### 7. `.github/workflows/evals.yml` (new)
- Header comment says:
  - it is a reminder only: no tokens, no secret, never fails, does not block merging;
  - the evals run locally with `npm run eval -- --pr <n>`.
- Triggers: `on: pull_request: types: [opened, synchronize, reopened]`.
- Permissions: `contents: read`, `statuses: write`.
- Job `reminder`, named `evals reminder`, runs on `ubuntu-24.04`.
- Steps:
  1. `actions/checkout@v7`
  2. `actions/setup-node@v7` with node 24
  3. `run: node ci/eval-reminder.ts`, with this env:
     - `GH_TOKEN: ${{ github.token }}`
     - `PR_NUMBER: ${{ github.event.pull_request.number }}`
     - `HEAD_SHA: ${{ github.event.pull_request.head.sha }}`
     - `IS_FORK: ${{ github.event.pull_request.head.repo.full_name != github.repository }}`
     - `ACTOR: ${{ github.event.pull_request.user.login }}`
- The file contains no `secrets.` anywhere.

### 8. Tests
**`test/evals/evals.test.ts`** (extend the existing file and reuse its `agent`, `node` and `settings` helpers).
At the top, set `process.env.GIT_AUTHOR_NAME/EMAIL` and `GIT_COMMITTER_NAME/EMAIL`, so `commit-tree` works with an empty HOME.

New helpers in this file:
- `remoteRepo()`: a temp `git init --bare` origin and a clone with one commit (`-c user.*`) pushed to `main`. Returns `{ cwd, origin, head }`.
- `seedMain(r, records)`: writes each record to `resultName`, commits, pushes to `main`, and returns the new head.
- `fakeGh(opts)`: returns `{ gh, calls, comments: Map<number,string>, statuses, prCreates }`. It answers:
  - `auth status` (throws if `auth: false`);
  - `pr view` (JSON from `opts.pr`);
  - the `--paginate` comment list (ids whose body starts with the marker);
  - POST and PATCH comments;
  - `statuses/<sha>`;
  - `pr create` (records its args and returns `https://github.com/o/r/pull/99`, or throws if `opts.prCreateFails`).

  It parses `-f key=value` pairs.
- `fakeRuns(passes: Record<string, number>, repeat = 2, skipped = 0)`, which also gives failed runs an `output`.

| Test | Task | What it proves |
|---|---|---|
| `baselineRun: every task twice at the code's build default, whatever TIER_BUILD and MODEL_BALANCED say` | 1 | AC1. Set `TIER_BUILD=fast:low`, `MODEL_BALANCED=other`, `MODEL_FAST=x` (restored in `finally`). Run over `loadTasks(TASKS)` with `agent(false, 0.01)`: 10 results, all `balanced`/`medium`/`sonnet`, and `choice` deep-equals `buildDefault()`. |
| `the comparison budget: builds past the cap are skipped and the record is incomplete` | 1 | AC2. Tasks `fix-add` and `slugify`, budget 0.1, `agent(false, 0.08)`: statuses `done, done, skipped, skipped`. The record has `complete false` and `skipped 2`. `statusFor` gives `error`, with a description matching `/^\d+\/\d+.*incomplete: 2 builds skipped/`. |
| `parseCli: plain mode keeps today's options; comparison mode runs a fixed set` | 1 | Part of AC3. `--models fast/low --repeat 1` gives `plain`. `--pr 12` and `--main` give their modes. These throw: `--pr 12 --main`, `--pr 12 --repeat 3` (`/fixed set/`), `--pr abc`. |
| `compare: only tasks on both sides count; new ones are listed` | 1 | AC9. Base A–E, PR A–F: rows A–E only, pass counts over A–E, `newTasks` `["F"]`, and the comment has ``New in this PR: `F` ``. |
| `the committed docs/evals/README.md is the page for the stored results` | 1 | Reading `docs/evals/results/*.json` from the repo (none yet), `renderTrendPage` equals the committed file. |
| `plain mode writes evals/results as today and makes no GitHub or git change` | 2 | AC3. `evalMain(["--models","fast/low","--repeat","1","--tasks","fix-add"], { root: remoteRepo().cwd, resultsDir: tmp, query: agent(true), makeRunCheck: async () => node, gh: spy that records and throws })` returns 0. `resultsDir` has one file, a JSON array of 1 entry at `fast`/`low`. The gh spy saw 0 calls. `git ls-remote origin` is unchanged, and the clone's `git status --porcelain` is empty (no `docs/evals` written). |
| `PR mode stops before any build when gh, the PR or the checkout isn't right` | 2 | AC4, five cases (a) to (e). Each returns 1, `run` is never called, the log names the cause, and no `api` call is made. |
| `the record holds the commit, date, model and every run` | 2 | AC1, record part. `writeLocal` receives `version 1`, `sha` = head, `date` = the fixed `now().toISOString()`, the tier/effort/model from `choice`, `repeat 2`, `budgetUsd`, `pr 7`, `branch` = headRefName, and `runs` deep-equal to the results. |
| `PR mode: a drop posts the comparison and a failure status` | 2 | AC5. `seedMain` with a 10/10 record, PR 9/10. One comment containing the marker, `Pass-rate drop`, `\| Passed \| 9/10 \| 10/10 \| -1 \|`, `Mean cost`, `Mean turns`, `Mean time`, `### Per task`, the base sha7 and its date. The status is `failure`, `evals`, `9/10 vs main 10/10`, on the head sha. |
| `PR mode: as many passes as main, or more, is success` | 2 | AC6. Base 9/10 with PR 10/10, and with PR 9/10. |
| `PR mode twice: one comment, holding the second run's numbers` | 2 | AC7. |
| `no baseline is success; an incomplete run is an error` | 2 | AC8. No `docs/evals/results` on origin/main gives `success`, `/no main baseline/` and `/No main baseline yet/`. 3 skipped gives `error` and the comment `/3 builds skipped/`. |
| `the trend: the last 5 of 6 stored main results, newest first` | 2 | AC10. `seedMain` with 6 records: `fetchStored` returns 6, newest first, and the PR comment has 5 trend lines in that order, without the oldest. |
| `main mode opens a results PR that adds one result; once merged, PR runs compare with it` | 2 | AC11a, in this order: (1) Main run at a clean origin/main head, 10/10 with one failed `output`, returns 0. (2) One `refs/heads/evals/*` branch exists, its commit's parent is the old origin/main, and it adds `docs/evals/results/<name>.json` (`sha` = head, no `output` key) and a `docs/evals/README.md` with the sha7 and `10/10`. (3) `pr create` got `--base main --head <branch>`. (4) Fast-forward origin `main` to the branch, as a merge would, and reset the clone. (5) A PR-mode run's comment says ``main @ `<sha7>` ``. (6) A second main run's branch has both JSON files, and its page lists both rows (append-only). |
| `main mode stores nothing when incomplete, behind origin/main or dirty` | 2 | AC11b. Each case returns 1, the log has `Not stored:` and the reason, `\| Model \|` is printed, no `evals/*` branch is pushed, and there is no `pr create`. |
| `main mode: a rejected push or a failed PR keeps the result file` | 2 | AC11c. A `pre-receive` hook (installed after setup) does `exit 1`: the run returns 1, logs `/Could not open the results PR/`, the `writeLocal` path exists, and there is no `pr create`. With `prCreateFails`: returns 1, the same message plus the branch name, and the file exists. |

**`test/ci/eval-reminder.test.ts`** (new). It uses a fake `api` that records calls.

| Test | What it proves |
|---|---|
| `needsEvals: prompts, schemas, model defaults and evals/, not README, docs or docs/evals results` | Part of AC12 |
| `a prompt change gets a pending evals status with the run command` | AC12a. POST `/repos/o/r/statuses/abc` with `pending`, `evals` and a description containing `npm run eval -- --pr 7`. |
| `a README-only PR gets no status` | AC12b |
| `fork and Dependabot PRs: no API call, exit 0` | AC12c |
| `an evals status already on the commit is left alone` | AC12d |
| `an API error only warns` | Returns 0 and logs `::warning::` |
| `the workflow: pull_request, statuses write, runs the script, no secrets` | AC12c and AC1. Parse it with `yaml`; the raw text does not match `/secrets\./`. |

**`test/docs/docs.test.ts`** (extend the two existing tests; task 4). Docs tests live here.
- `testing doc: …`: keep every existing Evals string. The new text keeps them true: "by hand", "not part of `npm test` or CI", the #51 link and "prompt-regression gate". Add:
  - `npm run eval -- --pr`, `npm run eval -- --main`, `docs/evals/`, `reminder`, `](evals/README.md)`;
  - the Evals section no longer includes `Nothing runs them automatically` or `not done today`;
  - the whole file has no `required check`.
- `eval guide: …`: add `has("Comparing a PR with main", ["--pr", "--main", "docs/evals/", "evals/<sha7>", "reminder", "ci/eval-reminder.ts", "`pending`", "`failure`", "`error`", "untracked", "](../evals/README.md)"])`, and the file has no `required check`.

### 9. Docs
**`docs/testing.md`, Evals section.** Rewrite it to say:
- You start them by hand, on your own machine and Claude Code login. They make real API calls, so they are not part of `npm test` or CI.
- Since [#51](…) they are a prompt-regression gate for the build phase:
  - `npm run eval -- --pr <n>` compares a PR with the latest main result (a comment plus an `evals` status, red on fewer passes);
  - `npm run eval -- --main` opens a PR that stores the result in `docs/evals/`;
  - the trend is on [Eval results](evals/README.md);
  - a CI reminder marks PRs that touch prompts, schemas or model defaults as `pending`;
  - the `evals` status does not block merging.

Keep the existing **Catches:** and **Doesn't catch:** (build phase only, 5 tasks give a signal). Don't use the phrase "required check".

**`docs/guide/evals.md`.**
- Update "When it happens".
- Add a section `## Comparing a PR with main` that covers:
  - the fixed set (all tasks ×2 at the build default, `TIER_*`/`MODEL_*` ignored) and `--budget`;
  - the PR pre-checks; untracked files don't count as uncommitted changes;
  - what the comment shows and the status table (`success`/`failure`/`error`);
  - `--main`: its store rules, the `evals/<sha7>-…` results PR, files in `docs/evals/results/` without `output`, and [the page](../evals/README.md);
  - the CI reminder and its path list in `ci/eval-reminder.ts`.

## Verification
- Full check: `npx tsc && npm test && node ci/audit.ts`. That is the test job's macOS matrix entry, then the audit job, which needs only registry.npmjs.org.

| AC | Proved by |
|---|---|
| AC1 | `baselineRun: every task twice…`, `the record holds the commit, date, model and every run`, and the workflow test (no `secrets.`) |
| AC2 | `the comparison budget…` |
| AC3 | `plain mode writes evals/results as today and makes no GitHub or git change` and `parseCli…` |
| AC4 | `PR mode stops before any build…` (a) to (e) |
| AC5 | `PR mode: a drop posts…` |
| AC6 | `PR mode: as many passes as main, or more…` |
| AC7 | `PR mode twice…` |
| AC8 | `no baseline is success; an incomplete run is an error` |
| AC9 | `compare: only tasks on both sides count…` |
| AC10 | `the trend: the last 5 of 6…` |
| AC11 | The three `main mode` tests, including the merge followed by a PR run (a) |
| AC12 | `test/ci/eval-reminder.test.ts` (a to d, the workflow) and the extended `test/docs/docs.test.ts` tests |

- The build does not run `npm run eval -- --main` or `--pr` for real: they spend tokens, push a branch, open a PR and post to GitHub (see Needs you).

## Risks and open questions
- **Spec change, by your decision:** results now live in `docs/evals/` on `main`, through a results PR the command opens, instead of an `eval-results` branch. Read the spec's `eval-results` wording (R9, R10, R13, AC3, AC8, AC10, AC11, AC12 docs) as follows:

  | Spec wording | Now means |
  |---|---|
  | "results branch" | `docs/evals/results/*.json` on origin/main |
  | "stores a result" | opens a results PR that adds one JSON file and regenerates `docs/evals/README.md`; it is the baseline once merged |
  | "append-only, no force push" | the PR's commit has origin/main as its parent and adds a file; nothing is force-pushed |

  Update the spec if you want it to match.
- A main result becomes the baseline only once its PR is merged. Until then, PR runs compare with the previous one.
- **Needs you:** do not add `evals` (or `evals reminder`) to the `main` ruleset unless you want it to block merging. If added, PRs stay `pending` until you run `--pr`. Today it is informational only.
- **Needs you (optional, after merge):** run `npm run eval -- --main`, merge its results PR, then run `npm run eval -- --pr <n>` on a PR. This spends tokens and posts to GitHub, so only you should start it.
- Stored records drop `output` (the hidden tests' output, which can hold local paths). The full record stays in the local `evals/results/` file.
- The "uncommitted changes" check ignores untracked files. A stray untracked file under `evals/tasks/` would become part of the run.
- `EVAL_PATHS` matches broadly. Matching too much only produces an extra reminder, never a cost. With 10 runs, one flaky build turns the status red; that is the chosen rule.
- `node ci/audit.ts` in the check fails on any high or critical advisory, as CI does on push to main.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macos-latest entry is the one run here
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with Playwright Chromium and bubblewrap for the real-SDK sandbox
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT, and only runs on Dependabot PRs
- `node ci/eval-reminder.ts (new)` (evals.yml / evals reminder; pull request): needs secrets, Calls the GitHub API with the PR's github.token to read files and write a status; its logic is covered here by test/ci/eval-reminder.test.ts

## Visual check

Skipped: The ticket changes no app UI. It adds an eval CLI mode, a CI workflow and markdown docs (including the generated docs/evals/README.md), none of which is a screen of the app.

## Task list

1. **Fixed baseline run, pure comparison logic and the trend page**: Changes §1 (buildDefault, baselineRun, BASELINE_REPEAT). Adds §2's pure functions (types, stats, toRecord, compare, statusFor, renderComment, resultName, renderTrendPage), §3's parseCli in evals/cli.ts and §5's committed docs/evals/README.md. Adds the task-1 tests from §8. (AC1, AC2, AC3, AC9) Check: `npx tsc && node --test test/evals/evals.test.ts`
2. **PR and main modes, evalMain and run.ts**: Adds §2's I/O (fetchStored, checkPr, whyNotStored, upsertComment, setStatus, publishResult, runComparison), §3's evalMain and §4's thin run.ts. Adds the task-2 tests from §8: plain mode, PR-mode pre-checks, record, drop, success, single comment, no baseline/incomplete, trend, and the three main-mode tests. (AC1, AC3, AC4, AC5, AC6, AC7, AC8, AC10, AC11) Check: `npx tsc && node --test test/evals/evals.test.ts`
3. **CI reminder script and workflow**: Adds §6 ci/eval-reminder.ts and §7 .github/workflows/evals.yml, with the new test/ci/eval-reminder.test.ts from §8. (AC12, AC1) Check: `npx tsc && node --test test/ci/eval-reminder.test.ts`
4. **Docs and the docs tests**: §9: rewrites docs/testing.md's Evals section and adds 'Comparing a PR with main' to docs/guide/evals.md. Extends the two existing tests in test/docs/docs.test.ts as §8 says, keeping their old strings. (AC12) Check: `npx tsc && npm test && node ci/audit.ts`

## Plan check: handed to you

Not as written. The main blocker is the docs step (§7): it removes "by hand", "not part of `npm test` or CI", the #51 link and "prompt-regression gate" from docs/testing.md, which the existing test in test/docs/docs.test.ts requires. The plan never mentions that test, so task 4's `npm test` fails, and the plan puts its new docs test in the wrong file. AC3 has no test that checks the plain-mode behaviour, and a few smaller problems are listed below.

- ✓ **AC1**: Task 1 adds buildDefault/baselineRun, which use env {} so local TIER_*/MODEL_* are ignored. Test `baselineRun: every task twice…` sets TIER_BUILD/MODEL_BALANCED/MODEL_FAST and expects 10 results at balanced/medium/sonnet. The workflow test in task 3 checks there is no `secrets.`. Gap: no test checks that the stored record holds sha, date, tier/effort/model and the runs (toRecord is only tested for complete/skipped).
- ✓ **AC2**: Task 1 test `the comparison budget…`: fix-add and slugify ×2 with budget 0.1 and $0.08 builds give done, done, skipped, skipped. toRecord gives complete false and skipped 2, and statusFor gives error. This matches runEvals' `spent >= budgetUsd` check.
- ✗ **AC3**: Task 1's parseCli test only checks that `--models fast/low --repeat 1` parses as plain mode. Plain mode stays as top-level code in evals/run.ts, which no test runs. So nothing checks that it still writes to evals/results/, makes no GitHub call or leaves eval-results alone. The plan's 'run.ts's plain branch makes no gh call' is a claim, not a test, and CLAUDE.md asks for each 'no X' claim to be checked directly.
- ✓ **AC4**: Task 2: checkPr runs in order (auth, PR found/open, fork, HEAD, dirty). Test `PR mode stops before any build…` covers (a) to (e) with remoteRepo and fakeGh. It checks the return is 1, run() is never called, the log names the cause and no `api` call is made.
- ✓ **AC5**: Task 2 test `PR mode: a drop posts the comparison and a failure status` checks one comment with the marker, Pass-rate drop, the Passed row with -1, the Mean cost/turns/time rows, Per task, and the base sha7 and date. It also checks the status is failure, evals, `9/10 vs main 10/10` on the head sha.
- ✓ **AC6**: Task 2 test `PR mode: as many passes as main, or more, is success` runs base 9/10 with PR 10/10 and with PR 9/10; both expect success.
- ✓ **AC7**: Task 2: upsertComment finds the comment by its marker and PATCHes it. Test `PR mode twice: one comment, holding the second run's numbers`.
- ✓ **AC8**: Task 2 test `no baseline is success; an incomplete run is an error`. With no branch: success, the description matches /no main baseline/ and the comment matches /No main baseline yet/. With 3 skipped: error, and the comment matches /3 builds skipped/.
- ✓ **AC9**: Task 1: compare() uses the intersection of tasks and fills newTasks and goneTasks. Test `compare: only tasks on both sides count; new ones are listed`.
- ✓ **AC10**: Task 2 test `the trend: the last 5 of 6…` stores six results, checks that fetchStored returns them newest first, and checks the comment has 5 trend lines in that order without the oldest.
- ✓ **AC11**: Task 2: storeResult builds the commit with a temp index and commit-tree, then pushes without force. The three main-mode tests cover (a) branch created, second commit has the first as ancestor, fetchStored()[0] is the newest; (b) incomplete, behind or dirty prints the summary and a reason, and ls-remote is unchanged; (c) a pre-receive hook rejects the push, the log says Could not push and the local file exists. Gap: (a) checks fetchStored rather than an actual next PR run comparing with it.
- ✓ **AC12**: Task 3: ci/eval-reminder.ts and evals.yml, with test/ci/eval-reminder.test.ts covering (a) to (d), API errors and the workflow (no `secrets.`). Task 4 adds a docs test. The docs part breaks the existing docs test, though (see problems).

### Problems

- Step §7 / task 4: test/docs/docs.test.ts (lines 144-145, `testing doc: four layers in order…`) requires the Evals section of docs/testing.md to contain "by hand", "not part of `npm test` or CI", the #51 link and "prompt-regression gate". The plan replaces exactly those sentences and never mentions this test, so task 4's `npx tsc && npm test` fails. The plan needs to say how to update that test without weakening it: swap the old strings for the new required ones (--pr, --main, eval-results, reminder).
- Step §6 docs test: the plan puts `the docs describe comparison mode, the reminder and eval-results` in test/evals/evals.test.ts. Docs tests live in test/docs/docs.test.ts (`testing doc…` and `eval guide…`), and CLAUDE.md says to add new tests to the feature's existing test file. Move the docs assertions there and extend the existing two tests.
- AC3 has no test for its behaviour. Plain mode stays as untested top-level code in evals/run.ts, and only parsing is tested. Nothing proves that plain mode writes to evals/results/, makes no GitHub call and leaves eval-results alone. CLAUDE.md asks for each 'no X' claim to be checked directly. One fix: put the plain/comparison dispatch in a function that takes gh and git as inputs, and test that plain mode never calls them.
- R8 says the `evals` description states the pass counts. statusFor's incomplete case (`Incomplete: N builds skipped at the $X budget`) leaves out the passed/runs counts and the main comparison.
- AC1: no test checks that the stored record holds the commit SHA, date, tier/effort/model and per-run outcomes. toRecord is only checked for complete/skipped, so the 'result records…' part of AC1 is untested.
- CI-only list, test.yml / audit (`node ci/audit.ts`): the reason 'different OS, Job pinned to ubuntu-24.04' doesn't hold. The script runs `npm audit` with Node only, needs no secrets, and reaches only registry.npmjs.org, which is allowed here. It could run on macOS, but it is in neither the check command nor a valid CI-only entry.
- Verification, 'Manual check after merge': running `npm run eval -- --main` and `npm run eval -- --pr <this PR>` pushes to the remote eval-results branch, posts a PR comment and sets a commit status. These act outside the worktree and spend real tokens. The person must approve them, or the plan must drop them from what the build does.

## Earlier versions

### Version 1: changes requested, 2026-12-23 08:41:21 UTC

Feedback: A fresh reader checked the plan against the approved spec and found this:

Not as written. The main blocker is the docs step (§7): it removes "by hand", "not part of `npm test` or CI", the #51 link and "prompt-regression gate" from docs/testing.md, which the existing test in test/docs/docs.test.ts requires. The plan never mentions that test, so task 4's `npm test` fails, and the plan puts its new docs test in the wrong file. AC3 has no test that checks the plain-mode behaviour, and a few smaller problems are listed below.

- ✓ **AC1**: Task 1 adds buildDefault/baselineRun, which use env {} so local TIER_*/MODEL_* are ignored. Test `baselineRun: every task twice…` sets TIER_BUILD/MODEL_BALANCED/MODEL_FAST and expects 10 results at balanced/medium/sonnet. The workflow test in task 3 checks there is no `secrets.`. Gap: no test checks that the stored record holds sha, date, tier/effort/model and the runs (toRecord is only tested for complete/skipped).
- ✓ **AC2**: Task 1 test `the comparison budget…`: fix-add and slugify ×2 with budget 0.1 and $0.08 builds give done, done, skipped, skipped. toRecord gives complete false and skipped 2, and statusFor gives error. This matches runEvals' `spent >= budgetUsd` check.
- ✗ **AC3**: Task 1's parseCli test only checks that `--models fast/low --repeat 1` parses as plain mode. Plain mode stays as top-level code in evals/run.ts, which no test runs. So nothing checks that it still writes to evals/results/, makes no GitHub call or leaves eval-results alone. The plan's 'run.ts's plain branch makes no gh call' is a claim, not a test, and CLAUDE.md asks for each 'no X' claim to be checked directly.
- ✓ **AC4**: Task 2: checkPr runs in order (auth, PR found/open, fork, HEAD, dirty). Test `PR mode stops before any build…` covers (a) to (e) with remoteRepo and fakeGh. It checks the return is 1, run() is never called, the log names the cause and no `api` call is made.
- ✓ **AC5**: Task 2 test `PR mode: a drop posts the comparison and a failure status` checks one comment with the marker, Pass-rate drop, the Passed row with -1, the Mean cost/turns/time rows, Per task, and the base sha7 and date. It also checks the status is failure, evals, `9/10 vs main 10/10` on the head sha.
- ✓ **AC6**: Task 2 test `PR mode: as many passes as main, or more, is success` runs base 9/10 with PR 10/10 and with PR 9/10; both expect success.
- ✓ **AC7**: Task 2: upsertComment finds the comment by its marker and PATCHes it. Test `PR mode twice: one comment, holding the second run's numbers`.
- ✓ **AC8**: Task 2 test `no baseline is success; an incomplete run is an error`. With no branch: success, the description matches /no main baseline/ and the comment matches /No main baseline yet/. With 3 skipped: error, and the comment matches /3 builds skipped/.
- ✓ **AC9**: Task 1: compare() uses the intersection of tasks and fills newTasks and goneTasks. Test `compare: only tasks on both sides count; new ones are listed`.
- ✓ **AC10**: Task 2 test `the trend: the last 5 of 6…` stores six results, checks that fetchStored returns them newest first, and checks the comment has 5 trend lines in that order without the oldest.
- ✓ **AC11**: Task 2: storeResult builds the commit with a temp index and commit-tree, then pushes without force. The three main-mode tests cover (a) branch created, second commit has the first as ancestor, fetchStored()[0] is the newest; (b) incomplete, behind or dirty prints the summary and a reason, and ls-remote is unchanged; (c) a pre-receive hook rejects the push, the log says Could not push and the local file exists. Gap: (a) checks fetchStored rather than an actual next PR run comparing with it.
- ✓ **AC12**: Task 3: ci/eval-reminder.ts and evals.yml, with test/ci/eval-reminder.test.ts covering (a) to (d), API errors and the workflow (no `secrets.`). Task 4 adds a docs test. The docs part breaks the existing docs test, though (see problems).

### Problems

- Step §7 / task 4: test/docs/docs.test.ts (lines 144-145, `testing doc: four layers in order…`) requires the Evals section of docs/testing.md to contain "by hand", "not part of `npm test` or CI", the #51 link and "prompt-regression gate". The plan replaces exactly those sentences and never mentions this test, so task 4's `npx tsc && npm test` fails. The plan needs to say how to update that test without weakening it: swap the old strings for the new required ones (--pr, --main, eval-results, reminder).
- Step §6 docs test: the plan puts `the docs describe comparison mode, the reminder and eval-results` in test/evals/evals.test.ts. Docs tests live in test/docs/docs.test.ts (`testing doc…` and `eval guide…`), and CLAUDE.md says to add new tests to the feature's existing test file. Move the docs assertions there and extend the existing two tests.
- AC3 has no test for its behaviour. Plain mode stays as untested top-level code in evals/run.ts, and only parsing is tested. Nothing proves that plain mode writes to evals/results/, makes no GitHub call and leaves eval-results alone. CLAUDE.md asks for each 'no X' claim to be checked directly. One fix: put the plain/comparison dispatch in a function that takes gh and git as inputs, and test that plain mode never calls them.
- R8 says the `evals` description states the pass counts. statusFor's incomplete case (`Incomplete: N builds skipped at the $X budget`) leaves out the passed/runs counts and the main comparison.
- AC1: no test checks that the stored record holds the commit SHA, date, tier/effort/model and per-run outcomes. toRecord is only checked for complete/skipped, so the 'result records…' part of AC1 is untested.
- CI-only list, test.yml / audit (`node ci/audit.ts`): the reason 'different OS, Job pinned to ubuntu-24.04' doesn't hold. The script runs `npm audit` with Node only, needs no secrets, and reaches only registry.npmjs.org, which is allowed here. It could run on macOS, but it is in neither the check command nor a valid CI-only entry.
- Verification, 'Manual check after merge': running `npm run eval -- --main` and `npm run eval -- --pr <this PR>` pushes to the remote eval-results branch, posts a PR comment and sets a commit status. These act outside the worktree and spend real tokens. The person must approve them, or the plan must drop them from what the build does.

thinking about it we can have a comparable page in /docs instead of a branch

<details><summary>Plan text</summary>

## Goal
Add a comparison mode to `npm run eval`, run on the maintainer's machine:
- `--pr <n>` runs a fixed baseline set, compares it with the latest stored main result, then posts or updates one PR comment and sets an `evals` commit status.
- `--main` stores a complete main run on an append-only `eval-results` branch.

A secret-free CI job marks PRs that touch prompts, schemas or model defaults with a `pending` `evals` reminder.

## Changes

### 1. `evals/evals.ts` (extend)
- `export const BASELINE_REPEAT = 2;`
- `export function buildDefault(): ModelChoice` (type from `src/core/models.ts`):
  - It creates a throwaway lab: `createLab({ store: openStore(":memory:"), events: new EventEmitter(), query: (() => (async function* () {})()) as QueryFn, maxTurns: 1, maxBudgetUsd: 0, env: {} })`.
  - It returns `{ tier, effort, model: lab.core.models.tiers[tier] }`, where `{ tier, effort } = lab.core.models.defaults.build`.
  - Because `env` is `{}`, local `TIER_*` and `MODEL_*` settings are ignored, and a PR that changes the build default in code is measured with the new default (R1).
- `export async function baselineRun(s: Omit<EvalSettings, "choices" | "repeat" | "env">): Promise<{ choice: ModelChoice; results: RunResult[] }>`: it calls `runEvals({ ...s, choices: [{ tier, effort }], repeat: BASELINE_REPEAT, env: {} })` with `buildDefault()`'s choice. `env: {}` makes the lab map tiers to their default models.
- Leave `runEvals`, `summarize`, `loadTasks`, `parseChoice` and `evalQuery` unchanged (R4).

### 2. `evals/compare.ts` (new): all comparison-mode logic
Imports:
- `type Gh` from `../src/core/git.ts`
- `type RunResult` and `summarize` from `./evals.ts`
- `type ModelChoice`, `Tier`, `Effort` from `../src/core/models.ts`
- `parseArgs` from `node:util`

Constants:
- `RESULTS_BRANCH = "eval-results"`
- `RESULTS_REF = "refs/remotes/origin/eval-results"`
- `STATUS_CONTEXT = "evals"`
- `COMMENT_MARKER = "<!-- sdlcopilot-evals -->"`

Local helper: `git(cwd, args, opts: { input?: string; env?: Record<string,string> } = {})`. It calls `execFileSync("git", args, { cwd, encoding: "utf8", stdio: "pipe", input, env: { ...process.env, ...opts.env } }).trim()`.

Helper `dirty(cwd)`: `git status --porcelain --untracked-files=no` is non-empty. Untracked files don't count, so the local result files under `evals/results/` never block the next run.

Types:
- `EvalRecord { version: 1; sha; date (ISO); branch; pr?: number; tier: Tier; effort: Effort; model; repeat; budgetUsd; complete: boolean; skipped: number; runs: RunResult[] }`
- `Side { passed; runs; meanCost; meanTurns; meanSeconds }`
- `TaskRow { task; pr: { passed; runs }; base: { passed; runs } | null }`
- `Comparison { pr: Side; base: Side | null; tasks: TaskRow[]; newTasks: string[]; goneTasks: string[]; drop: boolean }`
- `Cli { mode: "plain" | { kind: "pr"; pr: number } | { kind: "main" }; models: string; tasks: string[]; repeat: number; budgetUsd; runBudgetUsd; maxTurns; keep: boolean }`

**`parseCli(argv: string[]): Cli`**
- Options:
  - Today's: `models`, `tasks`, `repeat`, `budget`, `run-budget`, `max-turns`, `keep`. `models`, `tasks` and `repeat` get no parseArgs default, so the code can tell when the user gave them. Their defaults are applied by hand: `balanced/medium`, all tasks, `1`.
  - New: `pr` (string) and `main` (boolean).
- Move the `num` check from `run.ts` here (same message, `--<name> must be a positive number`).
- Errors it throws:
  - `--pr` and `--main` together: `--pr and --main can't be used together`.
  - `--pr` not a positive integer: `--pr must be a PR number`.
  - `--pr` or `--main` together with `--models`, `--tasks` or `--repeat`: `--models, --tasks and --repeat don't apply with --pr or --main: comparison mode runs a fixed set`.
- `--budget` (default 2), `--run-budget`, `--max-turns` and `--keep` work in every mode (R3).

**`toRecord(results, meta: Omit<EvalRecord, "version" | "complete" | "skipped" | "runs">): EvalRecord`**
- `skipped` is the number of runs with status `skipped`.
- `complete` is `skipped === 0`.

**`compare(pr: EvalRecord, base: EvalRecord | null): Comparison`**
- Task sets are the unique task names in each side's runs.
- With no base: compare all PR tasks; `newTasks` and `goneTasks` are empty.
- With a base: compare the sorted intersection; `newTasks` = PR minus base, `goneTasks` = base minus PR.
- Each `Side` counts only runs whose task is compared and whose status isn't `skipped`. Means are 0 when there are no runs.
- `drop = base !== null && pr.passed < base.passed`.

**`statusFor(cmp, record): { state: "success" | "failure" | "error"; description: string }`**, checked in this order:

| Condition | State | Description |
|---|---|---|
| `!record.complete` | `error` | `` `Incomplete: ${skipped} builds skipped at the $${budgetUsd} budget` `` |
| no base | `success` | `` `${p}/${n}; no main baseline to compare with` `` |
| `drop` | `failure` | `` `${p}/${n} vs main ${b}/${m}` `` |
| otherwise | `success` | the same `vs main` text |

**`renderComment(cmp, record, base, trend: EvalRecord[]): string`**
The comment uses headed sections, each with a one-line note (CLAUDE.md UI rule). Exact layout:
```
<!-- sdlcopilot-evals -->
## Evals: 9/10 vs main 10/10            (no base: "## Evals: 10/10 (no main baseline)")
_Build phase, balanced/medium (sonnet), each task ×2, commit `abc1234`_

> **Pass-rate drop:** this PR passes 9 of 10 runs; main passed 10 of 10.     (only if drop)
> **Incomplete:** the run stopped at the $2 budget; 3 builds skipped.        (only if !complete)

### Summary
How this PR compares with the latest main result.
| Metric | This PR | main | Change |
|---|---|---|---|
| Passed | 9/10 | 10/10 | -1 |
| Mean cost | $0.071 | $0.070 | +$0.001 |
| Mean turns | 6.0 | 5.8 | +0.2 |
| Mean time | 14s | 13s | +1s |
(no base: the main and Change cells are "–")

### Per task
Passes per task, out of the runs on each side.
| Task | This PR | main |
| fix-add | 2/2 | 2/2 |

### Not compared                        (only if newTasks or goneTasks)
- New in this PR: `F`
- Only on main: `X`

### Baseline
main @ `abc1234`, 2026-12-20.           (no base: "No main baseline yet: there was nothing to compare with.")

### Trend
Pass rate of the last 5 stored main results, newest first.
- 2026-12-20 `abc1234`: 10/10 (100%)
(empty: "No stored main results yet.")
```
- The Change column uses signed numbers: an integer for passes, 3 decimals for dollars, 1 decimal for turns, whole seconds.
- A trend line counts all non-skipped runs of that record.

**`fetchStored(cwd, log): EvalRecord[]`**
1. If `git ls-remote --heads origin eval-results` is empty, return `[]`.
2. Otherwise `git fetch -q origin +refs/heads/eval-results:refs/remotes/origin/eval-results`.
3. List `git ls-tree --name-only RESULTS_REF results/` and keep the `*.json` files.
4. Read each with `git show RESULTS_REF:<name>` and parse it. Skip a file that fails to parse or doesn't have `version === 1`, and log a warning for it.
5. Sort by `date`, newest first.

Git errors (for example no network) are thrown.

**`storeResult(cwd, record, log): boolean`** is append-only and never force-pushes (R10).
1. The file name is `` results/${date.replace(/[:.]/g,"-")}-${sha.slice(0,7)}.json ``.
2. If the remote branch exists, fetch it as above and take `parent = git rev-parse RESULTS_REF`.
3. Use a temporary index: `GIT_INDEX_FILE` points into a new `mkdtemp` folder.
   - If there is a parent, run `read-tree <parent>` into it.
   - `blob = hash-object -w --stdin` (input is the JSON plus a newline).
   - `update-index --add --cacheinfo 100644,<blob>,<name>`
   - `tree = write-tree`
   - `commit = commit-tree <tree> [-p parent] -m "eval: main @ <sha7>, <p>/<n>"`
4. `git push -q origin <commit>:refs/heads/eval-results`. This creates the branch on the first push. A non-fast-forward or a protection rejection fails it.
5. On a push error, log `` `Could not push to eval-results: ${err.message.trim()}. The result is kept at ${localPath}.` `` and return false. The local path is passed in as a third parameter `localPath`.
6. Remove the temp folder in `finally`. Return true on success.

**`upsertComment(gh, cwd, pr, body)`**
1. Find the comment: `gh api repos/{owner}/{repo}/issues/<pr>/comments --paginate --jq '.[] | select(.body | startswith("<!-- sdlcopilot-evals -->")) | .id'`.
2. If an id comes back, edit that comment: `gh api -X PATCH repos/{owner}/{repo}/issues/comments/<id> -f body=<body>`.
3. Otherwise post a new one: `gh api repos/{owner}/{repo}/issues/<pr>/comments -f body=<body>`.

**`setStatus(gh, cwd, sha, s)`**: `gh api repos/{owner}/{repo}/statuses/<sha> -f state=<state> -f context=evals -f description=<desc>`.

**`checkPr(gh, cwd, pr): Promise<{ head: string; branch: string } | string>`**
Each check returns a string error message, in this order:
1. `gh auth status` throws: ``gh is not logged in: run `gh auth login` first.``
2. `gh pr view <pr> --json state,isCrossRepository,headRefOid,headRefName` throws: `` `PR #${pr} was not found: ${msg}` ``
3. `state !== "OPEN"`: `` `PR #${pr} is not open (${state.toLowerCase()}).` ``
4. `isCrossRepository`: `` `PR #${pr} comes from a fork: evals don't run on fork PRs.` ``
5. `git rev-parse HEAD !== headRefOid`: ``HEAD is <h7>, not PR #<pr>'s head commit <o7>: run `gh pr checkout <pr>` and pull.``
6. `dirty`: `The working tree has uncommitted changes: commit or stash them first.`

**`whyNotStored(cwd, record): string | null`**, checked in this order:
1. Incomplete: `` `the run was incomplete (${skipped} builds skipped at the budget)` ``
2. `git fetch -q origin main` fails: `could not fetch origin/main: <msg>`
3. `git rev-parse origin/main !== record.sha` or `HEAD !== record.sha`: `HEAD <h7> is not origin/main's head <o7>`
4. `dirty`: `the working tree has uncommitted changes`

**`runComparison(d: { cwd; mode: { kind: "pr"; pr: number } | { kind: "main" }; budgetUsd; run: () => Promise<{ choice: ModelChoice; results: RunResult[] }>; gh: Gh; writeLocal: (r: EvalRecord) => string; log; now?: () => Date }): Promise<number>`**
It returns the exit code. The record takes `sha = git rev-parse HEAD` and `date = now().toISOString()`, both read before `run()`.

PR mode:
1. Run `checkPr`. On an error string, log `Not run: <msg>` and return 1. No build starts and nothing is posted.
2. Run `fetchStored` before spending anything. If it throws, log `Not run: could not read eval-results: <msg>` and return 1.
3. Call `run()`. Build the record with `toRecord` (`branch` = headRefName, `pr`).
4. `path = writeLocal(record)`. Log `summarize(results)` and `Results: <path>`.
5. Take `base = stored[0] ?? null` and compute `compare`, then `statusFor`.
6. `upsertComment` with `renderComment(cmp, record, base, stored.slice(0, 5))`, then `setStatus` on the head commit.
7. Log `evals: <state>: <description>` and return 0.

Main mode:
1. Call `run()` and build the record (`branch: "main"`). Write it with `writeLocal` and log the summary.
2. If `whyNotStored` returns a reason, log `` `Not stored on eval-results: ${reason}.` `` and return 1.
3. Otherwise call `storeResult`. If it returns true, log `Stored on eval-results: it is the new main baseline.` and return 0. If false, return 1.

### 3. `evals/run.ts` (rewire)
- Use `parseCli(process.argv.slice(2))`.
- Plain mode: exactly today's flow. It takes `--models`, `--tasks` and `--repeat` from the parsed result and writes to `evals/results/<ts>.json`. It makes no GitHub call.
- Comparison mode:
  - `tasks = loadTasks(<tasks dir>)`, all tasks.
  - `run` = `async () => baselineRun({ tasks, budgetUsd, runBudgetUsd, maxTurns, query: evalQuery(query), runCheck: await createCheckRunner({ ...same as today }), root, log: console.log })`. The sandbox is created inside `run`, so a failed pre-check doesn't start it.
  - `writeLocal` writes the record JSON to `evals/results/<ts>.json` with the same timestamp naming.
  - `process.exitCode = await runComparison({ cwd: path.join(import.meta.dirname, ".."), mode, budgetUsd, run, gh, writeLocal, log: console.log })`, with `gh` from `../src/core/git.ts`.
- The temp `root` cleanup and `--keep` apply in both modes.
- Update the header comment with `npm run eval -- --pr 123` and `npm run eval -- --main`.

### 4. `ci/eval-reminder.ts` (new), Node built-ins only
- `export const EVAL_PATHS: RegExp[]`: the one list of paths (R11):
  - `^evals/`
  - `^src/core/models\.ts$`
  - `^src/core/runner\.ts$`
  - `^src/features/[^/]+/prompts\.ts$`
  - `^src/features/[^/]+/index\.ts$` (phase defaults and output schemas)
  - `^src/features/checks/ci\.ts$`
  - `^src/features/issues/suggest\.ts$`
  - `^src/features/ship/(ship|watch)\.ts$`
  - `^src/features/visual/config\.ts$`
- `export function needsEvals(files: string[]): boolean`
- `export const reminderDescription = (pr: number) => \`Prompts or models changed: run npm run eval -- --pr ${pr} locally\``
- `export async function reminder(d: { env: Record<string,string|undefined>; api: (method: "GET"|"POST", path: string, body?: object) => Promise<unknown>; log: (s: string) => void }): Promise<number>`. It always returns 0 and never fails (R12).
  1. If `IS_FORK === "true"` or `ACTOR === "dependabot[bot]"`, log `Skipped: fork or Dependabot PR (no write token).` and return. It makes no API calls.
  2. List the changed files: `GET /repos/${GITHUB_REPOSITORY}/pulls/${PR_NUMBER}/files?per_page=100&page=N` for N = 1.., stopping when a page has fewer than 100 entries or N > 30. Map each entry to `.filename`.
  3. If `!needsEvals(files)`, log `No prompt, schema, model-default or evals change: nothing to do.` and return.
  4. `GET /repos/${repo}/commits/${HEAD_SHA}/statuses?per_page=100`. If any entry has `context === "evals"`, log `evals is already set on this commit: left as it is.` and return.
  5. `POST /repos/${repo}/statuses/${HEAD_SHA}` with `{ state: "pending", context: "evals", description: reminderDescription(pr) }`.
  6. The whole function is in a try/catch. On any error, log `::warning::Eval reminder: <msg>` and return 0.
- `main()` builds `api` with `fetch` against `${GITHUB_API_URL ?? "https://api.github.com"}`. Headers: `Authorization: Bearer ${GH_TOKEN}`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`. A response that isn't OK throws `` `${method} ${path}: ${status}` ``.
- `if (import.meta.main) process.exitCode = await main();`, the same pattern as `ci/audit.ts`.

### 5. `.github/workflows/evals.yml` (new)
- Header comment says:
  - it is a reminder only: it spends no tokens, uses no secret, never fails, and does not block merging;
  - the evals themselves run locally with `npm run eval -- --pr <n>`.
- Triggers: `on: pull_request: types: [opened, synchronize, reopened]`.
- Permissions: `contents: read`, `statuses: write`.
- Job `reminder`, named `evals reminder`, runs on `ubuntu-24.04`.
- Steps:
  1. `actions/checkout@v7`
  2. `actions/setup-node@v7` with node 24 (no `npm ci`)
  3. `run: node ci/eval-reminder.ts`, with this env:
     - `GH_TOKEN: ${{ github.token }}`
     - `PR_NUMBER: ${{ github.event.pull_request.number }}`
     - `HEAD_SHA: ${{ github.event.pull_request.head.sha }}`
     - `IS_FORK: ${{ github.event.pull_request.head.repo.full_name != github.repository }}`
     - `ACTOR: ${{ github.event.pull_request.user.login }}`
- The file contains no `secrets.` anywhere.

### 6. Tests
**`test/evals/evals.test.ts`** (extend the existing file and reuse its `agent`, `node` and `settings` helpers).
At the top, set `process.env.GIT_AUTHOR_NAME/EMAIL` and `GIT_COMMITTER_NAME/EMAIL`, so `commit-tree` works with an empty HOME.

New helpers in this file:
- `remoteRepo()`: a temp `git init --bare` origin plus a clone with one commit (`-c user.*`) pushed to `main`. Returns `{ cwd, origin, head }`.
- `fakeGh(opts: { auth?: boolean; pr?: Partial<{state; isCrossRepository; headRefOid; headRefName}> })`. It returns `{ gh, calls, comments: Map<number,string>, statuses: {sha, state, context, description}[] }` and answers `auth status`, `pr view`, the `--paginate` comment list (ids of bodies starting with the marker), POST and PATCH comments, and `statuses/<sha>`. It parses `-f key=value` pairs.
- `fakeRuns(passes: Record<string, number>, repeat = 2, skipped = 0): RunResult[]`
- `record(passes, { date, sha })`, which wraps `toRecord`.

| Test | What it proves |
|---|---|
| `baselineRun: every task twice at the code's build default, whatever TIER_BUILD and MODEL_BALANCED say` | AC1. Set `TIER_BUILD=fast:low`, `MODEL_BALANCED=other`, `MODEL_FAST=x` (restored in `finally`). Run `baselineRun` over `loadTasks(TASKS)` with `agent(false, 0.01)`: 10 results, all `balanced`/`medium`/`sonnet`, and `choice` equal to `buildDefault()`. |
| `the comparison budget: builds past the cap are skipped and the record is incomplete` | AC2. Tasks `fix-add` and `slugify`, `budgetUsd 0.1`, `agent(false, 0.08)`: statuses `done, done, skipped, skipped`. `toRecord` gives `complete false` and `skipped 2`; `statusFor` gives `error` with `2 builds skipped`. |
| `parseCli: plain mode keeps today's options; comparison mode runs a fixed set` | AC3. `--models fast/low --repeat 1` gives mode `plain`. `--pr 12` gives pr 12, `--main` gives main mode. These throw: `--pr 12 --main`, `--pr 12 --repeat 3` (`/fixed set/`), `--pr abc`. |
| `PR mode stops before any build when gh, the PR or the checkout isn't right` | AC4, five sub-cases (a) to (e) with `remoteRepo` and `fakeGh`. Each returns 1, `run` is never called, the log names the cause, and no `api` call is made. |
| `PR mode: a drop posts the comparison and a failure status` | AC5. Store a 10/10 base with `storeResult`, then a 9/10 PR. One comment containing the marker, `Pass-rate drop`, `\| Passed \| 9/10 \| 10/10 \| -1 \|`, `Mean cost`, `Mean turns`, `Mean time`, `### Per task`, the base sha7 and its date. The status is `failure`, `evals`, `9/10 vs main 10/10`, on the head sha. |
| `PR mode: as many passes as main, or more, is success` | AC6. Base 9/10 with PR 10/10, and base 9/10 with PR 9/10: both `success`. |
| `PR mode twice: one comment, holding the second run's numbers` | AC7. |
| `no baseline is success; an incomplete run is an error` | AC8. With no `eval-results` branch: `success`, description `/no main baseline/`, comment `/No main baseline yet/`. With 3 skipped: `error`, comment `/3 builds skipped/`. |
| `compare: only tasks on both sides count; new ones are listed` | AC9. |
| `the trend: the last 5 of 6 stored main results, newest first` | AC10. Six `storeResult` calls with increasing dates. `fetchStored` returns 6 in descending order, and `renderComment(..., stored.slice(0,5))` has 5 trend lines in that order, without the oldest. |
| `main mode stores a complete run at origin/main, append-only` | AC11a. Two main runs: `eval-results` exists, the second commit has the first as its ancestor (`merge-base --is-ancestor`), and `fetchStored()[0]` is the second run. |
| `main mode stores nothing when incomplete, behind origin/main or dirty` | AC11b. Each case returns 1, the log has `Not stored on eval-results` and the reason, the summary (`\| Model \|`) is printed, and the `ls-remote` output is unchanged. |
| `main mode: a rejected push keeps the result file` | AC11c. A `pre-receive` hook in the bare origin does `exit 1`. The run returns 1, the log has `/Could not push/`, and the `writeLocal` path exists. |
| `the docs describe comparison mode, the reminder and eval-results` | AC12, docs part. `docs/testing.md` and `docs/guide/evals.md` contain `--pr`, `--main`, `eval-results` and `reminder`. `testing.md` no longer matches `/Nothing runs them automatically/` or `/not done today/`. Neither file contains `required check`. |

**`test/ci/eval-reminder.test.ts`** (new: no test exists yet for this script). It uses a fake `api` that records calls and returns given files and statuses.

| Test | What it proves |
|---|---|
| `needsEvals: prompts, schemas, model defaults and evals/, not README or docs` | Part of AC12 |
| `a prompt change gets a pending evals status with the run command` | AC12a. POST `/repos/o/r/statuses/abc` with `pending`, `evals` and a description containing `npm run eval -- --pr 7`. |
| `a README-only PR gets no status` | AC12b |
| `fork and Dependabot PRs: no API call, exit 0` | AC12c |
| `an evals status already on the commit is left alone` | AC12d |
| `an API error only warns` | Returns 0 and logs `::warning::` |
| `the workflow: pull_request, statuses write, runs the script, no secrets` | AC12c. Parse it with `yaml`; the raw text does not match `/secrets\./`. |

### 7. Docs
**`docs/testing.md`, Evals section.** Replace the sentences "They run by hand…", "Nothing runs them automatically…" and "Running them whenever… not done today" with:
- they run locally on your Claude Code login, not in CI;
- `npm run eval -- --pr <n>` compares a PR with the latest main result (comment plus `evals` status, red on fewer passes);
- `npm run eval -- --main` stores the baseline on `eval-results`;
- a CI reminder marks PRs that touch prompts, schemas or model defaults as `pending`;
- the `evals` status does not block merging.

Keep the "only the build phase" limit. Do not use the phrase "required check".

**`docs/guide/evals.md`.** Add a section "Comparing a PR with main" that covers:
- the fixed set: all tasks ×2 at the build default, local `TIER_*`/`MODEL_*` ignored;
- `--budget`;
- the PR pre-checks;
- what the comment shows;
- the status table;
- `--main` and its store rules;
- `eval-results` layout: `results/<date>-<sha7>.json`, append-only, never force-pushed;
- the CI reminder and its path list in `ci/eval-reminder.ts`;
- untracked files not counting as uncommitted changes.

Update "When it happens" to match.

## Verification
- Full check: `npx tsc && npm test`. This is the macOS entry of `test.yml`'s matrix, and it includes both test files above.

| AC | Proved by |
|---|---|
| AC1 | `baselineRun: every task twice…`, plus the workflow test (no `secrets.`) |
| AC2 | `the comparison budget…` |
| AC3 | `parseCli…`, with the existing `runEvals` and `summarize` tests unchanged; `run.ts`'s plain branch makes no `gh` or `eval-results` call |
| AC4 | `PR mode stops before any build…`, cases (a) to (e) |
| AC5 | `PR mode: a drop posts the comparison and a failure status` |
| AC6 | `PR mode: as many passes as main, or more, is success` |
| AC7 | `PR mode twice: one comment…` |
| AC8 | `no baseline is success; an incomplete run is an error` |
| AC9 | `compare: only tasks on both sides count…` |
| AC10 | `the trend: the last 5 of 6…` |
| AC11 | The three `main mode` tests (a, b, c) |
| AC12 | `test/ci/eval-reminder.test.ts` (a to d, the workflow) and the docs test |

- Manual check after merge: run `npm run eval -- --main` once on main, then `npm run eval -- --pr <this PR>`, and look at the comment and the status.

## Risks and open questions
- **Needs you:** protect `eval-results` so it allows your direct pushes but no force pushes or deletion. A rule that requires PRs on it would reject the push; the command reports the rejection and keeps the local file.
- **Needs you:** do not add `evals` (or `evals reminder`) to the `main` ruleset unless you want it to block merging. If added, a PR stays `pending` until you run the command. Today it is informational only, per the repo's CI-checks rule.
- The reminder's `pending` status shows on PRs that touch the listed paths until you run `--pr`. Dependabot auto-merge waits only for required checks, so it is unaffected.
- The "uncommitted changes" check ignores untracked files (`--untracked-files=no`), so the result files written to `evals/results/` don't block the next run. A stray untracked file under `evals/tasks/` would be part of the run.
- `EVAL_PATHS` matches broadly (every `src/features/*/index.ts`). Matching too much only produces an extra reminder, never a cost.
- With 10 runs, one flaky build turns the status red. That is the chosen rule.

### CI only

- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (ubuntu-24.04); pull request, push, nightly, manual): different OS, Linux runner with bubblewrap; the macOS matrix entry is the one run here
- `npx tsc && npm test (REQUIRE_SANDBOX=1)` (test.yml / test (windows-latest); nightly, manual): different OS, Windows runner with the sandbox runtime's Windows install
- `node ci/audit.ts` (test.yml / audit; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04
- `npm run e2e` (test.yml / e2e; pull request, push, nightly, manual): different OS, Job pinned to ubuntu-24.04 with Playwright Chromium and bubblewrap
- `dependabot auto-merge (shared workflow)` (dependabot.yml / auto-merge; pull request): needs secrets, Uses secrets.CI_PAT and only runs on Dependabot PRs
- `node ci/eval-reminder.ts (new)` (evals.yml / evals reminder; pull request): other, Pinned to ubuntu-24.04, and it calls the GitHub API with the PR's github.token; its logic is covered by test/ci/eval-reminder.test.ts here

## Visual check

Skipped: The ticket changes no UI: it adds an eval CLI mode, a CI workflow and docs. The PR comment it writes is GitHub markdown, not a screen of the app.

</details>

