# Evals

## What it does

Measures how a model does the build on small tasks, with tests the agent never sees.

How the evals fit with the other tests: [How it's tested](../testing.md).

## When it happens

When you run it; it is not part of a ticket.

## What you see and do

```bash
npm run eval -- --models fast/low,balanced/medium --budget 1
```

It reports pass rate, cost, turns and time per model. **It makes real API calls**; `--budget` stops the whole run at that many dollars, default $2. Results are written to `evals/results/`.

Options:

- `--models`: tier/effort, comma-separated, default `balanced/medium`.
- `--tasks`: task folder names, comma-separated; default all.
- `--repeat`: runs per task and model, default 1.
- `--budget`: the whole run, default $2.
- `--run-budget`: one build's cap, default $0.5.
- `--max-turns`: default 30.
- `--keep`: keep the worktrees and print their folder.

Once the budget is spent, the remaining runs are recorded with status `skipped`.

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
