# Review: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| Rounds | 2 |

## Round 1: passed

2026-12-23 12:33:00 UTC · strong (high), opus

The change does what the plan says. It adds a comparison mode with `--pr` and `--main`, runs the fixed set at the code's build default with env ignored, posts one PR comment and sets an `evals` status. It stores main results through a results PR into `docs/evals/`, and adds a reminder CI job with no secrets plus the docs updates. Every test the plan names is there and checks what the plan says. The plan stores results in `docs/evals/` on main instead of the spec's `eval-results` branch. The plan says this was your decision, and I've judged the change against the plan, but the decision list I was given doesn't record that choice. I found nothing blocking.

### Acceptance criteria

- ✓ **AC1**: evals/evals.ts `buildDefault()` creates a lab with `env: {}`. `baselineRun` uses `repeat: BASELINE_REPEAT` (2) and `env: {}`. Test `baselineRun: every task twice at the code's build default…` sets TIER_BUILD/MODEL_BALANCED/MODEL_FAST and asserts 10 results at balanced/medium/sonnet. `toRecord` records sha, date, tier, effort, model and runs, asserted in `the record holds the commit, date, model and every run`. The workflow has no `secrets.`, checked by the workflow test.
- ✓ **AC2**: Test `the comparison budget…`: with a $0.1 cap and $0.08 builds the statuses are done, done, skipped, skipped. The record has complete=false and skipped=2, and `statusFor` gives `error` with 'incomplete: 2 builds skipped'.
- ✓ **AC3**: evals/cli.ts `evalMain` plain branch runs the old flow and writes to `resultsDir` (evals/results in run.ts). Test `plain mode writes evals/results as today…`: one file with one fast/low entry, zero gh calls, `ls-remote` unchanged and a clean `git status`. `parseCli` test covers the options.
- ✓ **AC4**: compare.ts `checkPr` runs the checks in order: auth, pr view, state, isCrossRepository, HEAD, then `dirty`. Test `PR mode stops before any build…` covers cases (a) to (e): each returns 1 with `run` never called, the cause named in the log and no api call, comment or status.
- ✓ **AC5**: `renderComment` gives the Summary table (Passed, Mean cost, Mean turns, Mean time, each with a Change), Per task, Baseline and the drop warning. Test `PR mode: a drop posts the comparison and a failure status` asserts the strings and a status of failure/evals/'9/10 vs main 10/10' on the head sha.
- ✓ **AC6**: Test `PR mode: as many passes as main, or more, is success` uses a 9/10 base with PR results of 10/10 and 9/10. Both are `success` with no drop warning.
- ✓ **AC7**: `upsertComment` finds the comment by `COMMENT_MARKER` and PATCHes it. Test `PR mode twice…` asserts one comment holding the 10/10 header and no '9/10'.
- ✓ **AC8**: `statusFor` and `renderComment` handle a null base and incomplete runs. Test `no baseline is success; an incomplete run is an error` checks the success status and the 'no main baseline' / 'No main baseline yet' text, then `error` and '3 builds skipped'. Under the plan's mapping, 'no eval-results branch' means no docs/evals/results on origin/main.
- ✓ **AC9**: `compare` counts only the shared tasks and lists the others in newTasks and goneTasks. Test `compare: only tasks on both sides count…` asserts rows A–E, 9/10 vs 10/10 (F left out), newTasks ['F'] and the comment line ``New in this PR: `F` ``.
- ✓ **AC10**: `fetchStored` sorts newest first and PR mode passes `stored.slice(0,5)`. Test `the trend: the last 5 of 6…` asserts 5 lines in order 5..1, without the oldest.
- ✓ **AC11**: Under the plan's docs/evals mapping: `publishResult` builds a commit whose parent is origin/main in a temp index and pushes a new `evals/*` branch without force. `whyNotStored` and the runComparison main branch cover the store rules. The three `main mode` tests cover (a), including the merge and a PR run comparing with it, and a second run that adds to the first. They also cover (b) incomplete, behind and dirty, and (c) a pre-receive rejection and a failed `pr create`, with the local file kept.
- ✓ **AC12**: ci/eval-reminder.ts has `EVAL_PATHS` (the one list), `needsEvals`, `reminder` (skips forks and Dependabot, leaves an existing `evals` status alone, always returns 0) and .github/workflows/evals.yml (no secrets). test/ci/eval-reminder.test.ts covers (a) to (d) and the workflow. The docs are updated in docs/testing.md and docs/guide/evals.md, and the extended docs tests check that 'Nothing runs them automatically' and 'required check' are gone.

### Planned tests

- ✓ **baselineRun: every task twice at the code's build default, whatever TIER_BUILD and MODEL_BALANCED say**: test/evals/evals.test.ts; env restored in finally
- ✓ **the comparison budget: builds past the cap are skipped and the record is incomplete**: test/evals/evals.test.ts
- ✓ **parseCli: plain mode keeps today's options; comparison mode runs a fixed set**: test/evals/evals.test.ts; covers plain, --pr 12, --main, --pr+--main, --pr+--repeat, --pr abc
- ✓ **compare: only tasks on both sides count; new ones are listed**: test/evals/evals.test.ts
- ✓ **the committed docs/evals/README.md is the page for the stored results**: test/evals/evals.test.ts compares with renderTrendPage(records)
- ✓ **plain mode writes evals/results as today and makes no GitHub or git change**: test/evals/evals.test.ts; uses a gh spy that throws, ls-remote and porcelain checks
- ✓ **PR mode stops before any build when gh, the PR or the checkout isn't right**: test/evals/evals.test.ts; five cases, run never called, no api calls
- ✓ **the record holds the commit, date, model and every run**: test/evals/evals.test.ts
- ✓ **PR mode: a drop posts the comparison and a failure status**: test/evals/evals.test.ts
- ✓ **PR mode: as many passes as main, or more, is success**: test/evals/evals.test.ts; both 10/10 and 9/10 against 9/10
- ✓ **PR mode twice: one comment, holding the second run's numbers**: test/evals/evals.test.ts
- ✓ **no baseline is success; an incomplete run is an error**: test/evals/evals.test.ts
- ✓ **the trend: the last 5 of 6 stored main results, newest first**: test/evals/evals.test.ts
- ✓ **main mode opens a results PR that adds one result; once merged, PR runs compare with it**: test/evals/evals.test.ts; steps 1–6 including the ff merge and the second, append-only run
- ✓ **main mode stores nothing when incomplete, behind origin/main or dirty**: test/evals/evals.test.ts; three cases, `| Model |` printed, no branch, no pr create
- ✓ **main mode: a rejected push or a failed PR keeps the result file**: test/evals/evals.test.ts; pre-receive hook and prCreateFails
- ✓ **needsEvals: prompts, schemas, model defaults and evals/, not README, docs or docs/evals results**: test/ci/eval-reminder.test.ts
- ✓ **a prompt change gets a pending evals status with the run command**: test/ci/eval-reminder.test.ts
- ✓ **a README-only PR gets no status**: test/ci/eval-reminder.test.ts
- ✓ **fork and Dependabot PRs: no API call, exit 0**: test/ci/eval-reminder.test.ts; both branches
- ✓ **an evals status already on the commit is left alone**: test/ci/eval-reminder.test.ts
- ✓ **an API error only warns**: test/ci/eval-reminder.test.ts
- ✓ **the workflow: pull_request, statuses write, runs the script, no secrets**: test/ci/eval-reminder.test.ts; parsed with yaml, raw text checked for `secrets.`
- ✓ **test/docs/docs.test.ts testing doc extension**: Adds the --pr, --main, docs/evals/, reminder and evals/README.md strings, checks the removed phrases and no 'required check'
- ✓ **test/docs/docs.test.ts eval guide extension**: `has("Comparing a PR with main", [...])` with every string from the plan, plus no 'required check'

### Suggestions

- **Actions use floating tags, unlike the repo's other workflows, which pin commit SHAs** (`.github/workflows/evals.yml`): `test.yml` and `dependabot.yml` pin every action to a full commit SHA with a `# vX.Y.Z` comment (for example `actions/checkout@3d3c42e5… # v7.0.1`). The new workflow uses `actions/checkout@v7` and `actions/setup-node@v7`, and its job holds a `statuses: write` token. The plan wrote `@v7`, but pinning the same SHAs as `test.yml` would follow the repo's supply-chain convention. Adding `persist-credentials: false` to the checkout would also help, because the script calls the API with `GH_TOKEN` and never needs git credentials.
- **The spec's `eval-results` branch was replaced by `docs/evals/` on main without a recorded decision**: R9, R10, AC3, AC8, AC10 and AC11 name an `eval-results` branch that a direct push adds to. The plan instead stores each result through a results PR into `docs/evals/results/`, and it becomes the baseline only once merged. The plan calls this "by your decision", but the only decision listed is the ticket title. I judged the code against the plan's mapping table. Please confirm the change is intended and update the spec (as the plan suggests) so the two match. A visible side effect is that a fresh `--main` result is not the baseline until you merge its PR.
- **Main mode spends tokens before checking whether the run could be stored** (`evals/compare.ts`): Before `run()`, `runComparison` in main mode checks only `gh auth status`. A run that is behind `origin/main` or has a dirty tree spends the whole budget, then logs `Not stored:`. R10 asks only that it print the summary and give the reason, so this matches the spec and the plan. Running the at-head and clean checks of `whyNotStored` again before `run()` as well would avoid wasted runs. This is optional.

## Round 1: passed

2026-12-23 22:05:23 UTC · strong (high), opus

The change still does what the plan says. The newer diff is a merge of main into the branch: it brings in main's work (security review, docs, UI, dependency bumps) and leaves the eval files (evals/, ci/eval-reminder.ts, evals.yml, docs/evals/README.md) exactly as the last review read them. Every planned test is still there, and nothing in the merge breaks the eval paths, `buildDefault()` or the reminder's path list. The new security feature's prompts match the existing `src/features/<name>/prompts.ts` and `index.ts` patterns, and `src/core/review-step.ts` holds no prompt or schema of its own. The three earlier suggestions are all still open.

### Acceptance criteria

- ✓ **AC1**: evals/evals.ts buildDefault/baselineRun with env {}; test/evals/evals.test.ts 'baselineRun: every task twice…' and 'the record holds the commit, date, model and every run'; evals.yml has no `secrets.` (checked by the workflow test)
- ✓ **AC2**: test/evals/evals.test.ts 'the comparison budget…': statuses are done, done, skipped, skipped; complete is false, skipped is 2; status is error
- ✓ **AC3**: evals/cli.ts plain branch never calls gh; test 'plain mode writes evals/results as today…' checks the gh spy, ls-remote and porcelain (the eval-results branch is read as docs/evals, per the plan's mapping)
- ✓ **AC4**: compare.ts checkPr runs before run(); the test 'PR mode stops before any build…' covers cases (a) to (e)
- ✓ **AC5**: renderComment + statusFor; the test 'PR mode: a drop posts the comparison and a failure status' checks the drop warning, the table row, the baseline sha/date and `9/10 vs main 10/10`
- ✓ **AC6**: test 'PR mode: as many passes as main, or more, is success' runs 10/10 and 9/10 against 9/10
- ✓ **AC7**: upsertComment finds the comment by its marker and PATCHes it; the test 'PR mode twice…' checks there is one comment, with the second run's numbers
- ✓ **AC8**: test 'no baseline is success; an incomplete run is an error' (with no docs/evals/results on origin/main, per the plan's mapping)
- ✓ **AC9**: compare() counts only tasks on both sides and lists newTasks; the test 'compare: only tasks on both sides count…'
- ✓ **AC10**: fetchStored sorts newest first and the comment shows stored.slice(0,5); test 'the trend: the last 5 of 6…'
- ✓ **AC11**: publishResult (temporary index, no force push, results PR) and whyNotStored; the three main-mode tests cover (a) including the merge and the second run, (b) all three cases, and (c) the pre-receive hook and prCreateFails
- ✓ **AC12**: ci/eval-reminder.ts, .github/workflows/evals.yml, test/ci/eval-reminder.test.ts (a to d, workflow); docs/testing.md and docs/guide/evals.md updated, with no 'required check'; checked by the extended test/docs/docs.test.ts

### Planned tests

- ✓ **baselineRun: every task twice at the code's build default, whatever TIER_BUILD and MODEL_BALANCED say**: test/evals/evals.test.ts; env restored in finally
- ✓ **the comparison budget: builds past the cap are skipped and the record is incomplete**: test/evals/evals.test.ts
- ✓ **parseCli: plain mode keeps today's options; comparison mode runs a fixed set**: test/evals/evals.test.ts; covers plain, --pr 12, --main, --pr+--main, --pr+--repeat, --pr abc
- ✓ **compare: only tasks on both sides count; new ones are listed**: test/evals/evals.test.ts
- ✓ **the committed docs/evals/README.md is the page for the stored results**: test/evals/evals.test.ts compares with renderTrendPage(records)
- ✓ **plain mode writes evals/results as today and makes no GitHub or git change**: test/evals/evals.test.ts; uses a gh spy that throws, ls-remote and porcelain checks
- ✓ **PR mode stops before any build when gh, the PR or the checkout isn't right**: test/evals/evals.test.ts; five cases, run never called, no api calls
- ✓ **the record holds the commit, date, model and every run**: test/evals/evals.test.ts
- ✓ **PR mode: a drop posts the comparison and a failure status**: test/evals/evals.test.ts
- ✓ **PR mode: as many passes as main, or more, is success**: test/evals/evals.test.ts; both 10/10 and 9/10 against 9/10
- ✓ **PR mode twice: one comment, holding the second run's numbers**: test/evals/evals.test.ts
- ✓ **no baseline is success; an incomplete run is an error**: test/evals/evals.test.ts
- ✓ **the trend: the last 5 of 6 stored main results, newest first**: test/evals/evals.test.ts
- ✓ **main mode opens a results PR that adds one result; once merged, PR runs compare with it**: test/evals/evals.test.ts; steps 1–6 including the ff merge and the second, append-only run
- ✓ **main mode stores nothing when incomplete, behind origin/main or dirty**: test/evals/evals.test.ts; three cases, `| Model |` printed, no branch, no pr create
- ✓ **main mode: a rejected push or a failed PR keeps the result file**: test/evals/evals.test.ts; pre-receive hook and prCreateFails
- ✓ **needsEvals: prompts, schemas, model defaults and evals/, not README, docs or docs/evals results**: test/ci/eval-reminder.test.ts
- ✓ **a prompt change gets a pending evals status with the run command**: test/ci/eval-reminder.test.ts
- ✓ **a README-only PR gets no status**: test/ci/eval-reminder.test.ts
- ✓ **fork and Dependabot PRs: no API call, exit 0**: test/ci/eval-reminder.test.ts; both branches
- ✓ **an evals status already on the commit is left alone**: test/ci/eval-reminder.test.ts
- ✓ **an API error only warns**: test/ci/eval-reminder.test.ts
- ✓ **the workflow: pull_request, statuses write, runs the script, no secrets**: test/ci/eval-reminder.test.ts; parsed with yaml, raw text checked for `secrets.`
- ✓ **test/docs/docs.test.ts testing doc extension**: Adds the --pr, --main, docs/evals/, reminder and evals/README.md strings, checks the removed phrases and no 'required check'
- ✓ **test/docs/docs.test.ts eval guide extension**: `has("Comparing a PR with main", [...])` with every string from the plan, plus no 'required check'

### Previous round

- ● still open (suggestion): **Actions use floating tags, unlike the repo's other workflows, which pin commit SHAs**
- ● still open (suggestion): **The spec's `eval-results` branch was replaced by `docs/evals/` on main without a recorded decision**
- ● still open (suggestion): **Main mode spends tokens before checking whether the run could be stored**

### Suggestions

- **Actions use floating tags, unlike the repo's other workflows, which pin commit SHAs** (`.github/workflows/evals.yml`): `test.yml` and `dependabot.yml` pin every action to a full commit SHA with a `# vX.Y.Z` comment (for example `actions/checkout@3d3c42e5… # v7.0.1`). The new workflow uses `actions/checkout@v7` and `actions/setup-node@v7`, and its job holds a `statuses: write` token. The plan wrote `@v7`, but pinning the same SHAs as `test.yml` would follow the repo's supply-chain convention. Adding `persist-credentials: false` to the checkout would also help, because the script calls the API with `GH_TOKEN` and never needs git credentials.
- **The spec's `eval-results` branch was replaced by `docs/evals/` on main without a recorded decision**: R9, R10, AC3, AC8, AC10 and AC11 name an `eval-results` branch that a direct push adds to. The plan instead stores each result through a results PR into `docs/evals/results/`, and it becomes the baseline only once merged. The plan calls this "by your decision", but the only decision listed is the ticket title. I judged the code against the plan's mapping table. Please confirm the change is intended and update the spec (as the plan suggests) so the two match. A visible side effect is that a fresh `--main` result is not the baseline until you merge its PR.
- **Main mode spends tokens before checking whether the run could be stored** (`evals/compare.ts`): Before `run()`, `runComparison` in main mode checks only `gh auth status`. A run that is behind `origin/main` or has a dirty tree spends the whole budget, then logs `Not stored:`. R10 asks only that it print the summary and give the reason, so this matches the spec and the plan. Running the at-head and clean checks of `whyNotStored` again before `run()` as well would avoid wasted runs. This is optional.
