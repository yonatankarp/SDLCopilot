# Evals

## What it does

Measures how a model does the build on small tasks, with tests the agent never sees.

How the evals fit with the other tests: [How it's tested](../testing.md).

## When it happens

When you run it, on your own machine; it is not part of a ticket. A CI reminder marks PRs that change prompts, schemas or model defaults, but it never runs the evals (see [Comparing a PR with main](#comparing-a-pr-with-main)).

## What you see and do

```bash
npm run eval -- --models fast/low,balanced/medium --budget 1
```

It reports pass rate, cost, turns and time per model. **It makes real API calls**; `--budget` stops the whole run at that many dollars, default $2. Results are written to `evals/results/`. The plain form never posts to GitHub or stores a result.

Options:

- `--models`: tier/effort, comma-separated, default `balanced/medium`.
- `--tasks`: task folder names, comma-separated; default all.
- `--repeat`: runs per task and model, default 1.
- `--budget`: the whole run, default $2.
- `--run-budget`: one build's cap, default $0.5.
- `--max-turns`: default 30.
- `--keep`: keep the worktrees and print their folder.

Once the budget is spent, the remaining runs are recorded with status `skipped`.

## Comparing a PR with main

```bash
npm run eval -- --pr 123   # compare PR #123 with main
npm run eval -- --main     # store main's result
```

Both modes run a fixed set: every task in `evals/tasks`, each twice, at the build phase's default tier, effort and model as the code defines them. Local `TIER_*` and `MODEL_*` settings are ignored, so a PR that changes the default is measured with its new one. `--models`, `--tasks` and `--repeat` are not allowed. `--budget` caps the run (default $2); if it stops a build, the run is incomplete. They use the credentials the Agent SDK finds on your machine (your Claude Code login): no API key, and CI holds none.

### `--pr <n>`

Before any build starts, it checks that `gh` is logged in, the PR exists and is open, it is not from a fork, and your checkout is at the PR's head commit with no uncommitted changes (untracked files don't count). If a check fails it says which one and posts nothing.

It then posts one comment on the PR (a later run edits the same comment) with:

- passes out of runs, mean cost, mean turns and mean time, each with its change against the latest main result;
- a per-task table for the PR and main;
- the baseline's commit and date;
- the pass rate of the last 5 stored main results;
- a marked warning when the PR passes fewer runs than main;
- for an incomplete run, a note that it stopped at the budget and how many builds were skipped.

Only tasks both sides have are compared; the others are listed separately. It also sets the `evals` status on the head commit:

| Case | `evals` status |
|---|---|
| The PR passes at least as many runs as main | `success` |
| The PR passes fewer runs | `failure`, e.g. "9/10 vs main 10/10" |
| The run was incomplete | `error` |
| No stored main result yet | `success`, saying there was nothing to compare with |

### `--main`

Run it on `main`. It stores the result only if your checkout is at `origin/main`'s head, has no uncommitted changes and the run is complete; otherwise it prints the summary and says why it did not store it. Storing opens a results PR on a branch `evals/<sha7>-<timestamp>` that adds one file to `docs/evals/results/` (the run's JSON, without the hidden tests' `output`) and regenerates [the page](../evals/README.md). Nothing is force-pushed. Once you merge it, that run is the baseline PRs compare with. If the push or the PR fails, the result stays in `evals/results/`.

### The CI reminder

A workflow sets the `evals` status to `pending` on a PR that changes a file that defines prompts, output schemas, phase model defaults or the tier-to-model mapping, or anything under `evals/`. Its description gives the command to run with the PR's number. The list of paths is in `ci/eval-reminder.ts`. The job spends no tokens, uses no secret and never fails; it sets nothing on other PRs, nor on fork and Dependabot PRs, and it leaves an `evals` status you already set. The status does not block merging.

## Settings

`MODEL_STRONG`, `MODEL_BALANCED`, `MODEL_FAST` choose the models behind the tiers.

## How a task is built

Each task is a folder `evals/tasks/<name>/` containing:

- `repo/`: the code the agent gets. It is copied into a fresh git repo and committed on `main`, and the build runs in a worktree of it.
- `hidden/`: `*.test.js` files the agent never sees. After the build ends they are copied into the worktree as `.eval-hidden/` and run with `node --test` in the check sandbox (no network, 2-minute timeout).
- `task.json`: `title`, `request` and `plan`, all required non-empty strings. `plan` is the approved plan the build starts from, as on a real ticket.

```json
{
  "title": "Add slugify()",
  "request": "Add a slugify(title) function in src/slug.js ...",
  "plan": "1. Create src/slug.js exporting slugify(title).\n2. ..."
}
```

A run passes when the build ended `done` and the hidden tests exited 0 without timing out.

Today there are 5 tasks: `fix-add`, `lru-cache`, `paginate`, `parse-duration`, `slugify`.

## Adding a task

1. Make a new folder under `evals/tasks/`.
2. Put the starting code in `repo/`.
3. Write tests in `hidden/` with `node:test`.
4. Check that the hidden tests fail before the change, against the unchanged `repo/`, so a pass means the agent did the work.
5. Write `task.json`.
6. Run it alone: `npm run eval -- --tasks <name> --models fast/low --budget 0.2`.

## Reading the results

The console prints one `PASS`/`FAIL` line per build, then a summary table per model (Passed, Mean cost, Mean turns, Mean time, Skipped). The table is printed only, not saved.

`evals/results/<timestamp>.json` holds one entry per build with `task`, `tier`, `effort`, `model`, `status` (`done`, `failed`, `cancelled`, `interrupted` or `skipped`), `passed`, `costUsd`, `turns`, `seconds`, and `output` (the last 2000 characters of the hidden tests' output) when the run failed.

```json
{
  "task": "fix-add",
  "tier": "fast",
  "effort": "low",
  "model": "haiku",
  "passed": true,
  "costUsd": 0.0036,
  "turns": 7,
  "seconds": 11,
  "status": "done"
}
```

## Cost

Every build makes real API calls. From the committed result (`evals/results/2026-12-12-09-01-50.json`): about $0.004 per task on fast/low and about $0.07 per task on balanced/medium. All 5 tasks on both came to about $0.39.

Costs change with the models and their prices, so keep `--budget` set.
