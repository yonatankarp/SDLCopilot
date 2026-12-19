# Spec: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

| | |
|---|---|
| Ticket | `t-mxueksrg-492f` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
Engineers looking at SDLCopilot want to know first how you can tell the agent pipeline still works after a prompt or model change. The repo has the answer: evals with hidden tests, deterministic unit and e2e tests with fake models, a real-SDK e2e run, and a screenshot pipeline. But the README mentions none of them, and `docs/guide/evals.md` is a short how-to that doesn't say what the evals prove or where they fall short. This change documents the testing approach honestly. No behaviour changes.

## Requirements
R1. A new document, `docs/testing.md`, titled "How it's tested", explains each testing layer in plain terms, in this order:
  - **Evals:** run the build phase on held-out tasks whose tests the agent never sees. They compare models and effort levels on pass rate, cost, turns and time, and a dollar budget caps the run.
  - **Deterministic tests:** unit tests, plus Playwright e2e on the real server and page with a fake agent and a fake `gh`. They test the pipeline's control flow on every PR with no API calls.
  - **Real-SDK e2e:** one ticket runs on the real Agent SDK, with real tools, sandbox and permission handling. Only the model is faked.
  - **Screenshot pipeline:** keeps the docs' images current.

R2. For each layer, `docs/testing.md` says both what it catches and what it does not catch. At minimum:
  - **Evals:** run by hand, never in `npm test` or CI. They make real API calls and cost money. Today there are 5 small tasks. They cover only the build phase (not spec, plan, review or ship). With 5 tasks the results are a signal, not a statistically strong measure. They are not yet a prompt-regression gate.
  - **Deterministic tests:** they don't measure model quality, because the model's answers are scripted.
  - **Real-SDK e2e:** the model is faked, so it doesn't test what a real model decides. It covers one ticket.
  - **Screenshot pipeline:** it is not a visual regression test. It overwrites the images and compares nothing.

R3. `docs/testing.md` names the command for each layer: `npm run eval`, `npm test`, `npm run e2e` and `npm run screenshots`. It also says when each one runs: by hand, or on every PR in CI.

R4. `docs/testing.md` links to issue #51 (https://github.com/yonatankarp/SDLCopilot/issues/51). It says that running the evals automatically when prompts or models change would turn them into a real prompt-regression gate, and that this is not done today.

R5. `docs/testing.md` links to `docs/guide/evals.md` for the eval details and to `docs/development.md` for the developer commands and setup.

R6. The README links to `docs/testing.md` from its existing "Documentation" list. The link has a short description of the approach, for example "evals on held-out tasks, deterministic tests with fake models, and a real-SDK run". The README gets no new `##` section. It still contains none of `npm test`, `npm run e2e`, `npm run check` or `src/core/`. The existing README rule in the docs tests is not changed.

R7. `docs/guide/evals.md` keeps its current content (what it does, when it happens, the example command, settings) and adds the following:
  - **How a task is built:** a folder under `evals/tasks/<name>/` with:
    - `repo/`: the code the agent gets, committed into a fresh git repo.
    - `hidden/`: `*.test.js` files the agent never sees. After the build they are copied in and run in the check sandbox with no network.
    - `task.json`: required non-empty `title`, `request` and `plan` strings. The plan is the approved plan the build starts from.
  - **What counts as a pass:** the build ended `done` and the hidden tests exited 0 without timing out.
  - **How to add a task:** the steps, including making sure the hidden tests fail on the unchanged `repo/`, so a pass means the agent did the work. Running one task alone with `--tasks <name>`.
  - **The command-line options:** `--models` (tier/effort, comma-separated), `--tasks`, `--repeat`, `--budget` (the whole run, default $2), `--run-budget` (one build, default $0.5), `--max-turns`, `--keep`. Also, once the budget is spent, the remaining runs are recorded as `skipped`.
  - **How to read `evals/results/`:** one timestamped JSON file per run. It holds one entry per build, with `task`, `tier`, `effort`, `model`, `status` (`done`, `failed`, `skipped`, …), `passed`, `costUsd`, `turns`, `seconds`, and `output` (the end of the hidden tests' output) when it failed. The per-model summary table (passed, mean cost, turns, time, skipped) is printed to the console only and is not saved.
  - **The cost:** the evals make real API calls. Give the order of magnitude from the committed result: about $0.004 per task on fast/low and about $0.07 per task on balanced/medium, so all 5 tasks on those two choices cost well under $1. Note that costs vary with models and pricing.
  - **A link** back to `docs/testing.md`.

R8. All new relative links resolve, so the existing "relative links point at existing files" check still passes.

R9. The repo's existing docs test file gains checks for this content, following the repo rule that every named criterion is tested:
  - `docs/testing.md` exists and covers the four layers.
  - It states the evals' limits (by hand, real API calls, 5 tasks).
  - It links #51, `guide/evals.md` and `development.md`.
  - The README links to `docs/testing.md`.
  - `docs/guide/evals.md` covers `task.json`, `hidden/`, `repo/`, `evals/results/`, `--budget` and the cost.

R10. `npm test` passes.

## Acceptance criteria
AC1. Given `docs/testing.md`, when it is read, then:
  - Its first line is the "How it's tested" title.
  - It has one part for each of: Evals, Deterministic tests (unit and e2e with fake models), Real-SDK e2e, and Screenshot pipeline, in that order.
  - Each part says what the layer catches and what it doesn't.

AC2. Given the Evals part of `docs/testing.md`, then it says each of these:
  - The evals run by hand and are not in CI or `npm test`.
  - They make real API calls.
  - There are 5 tasks today.
  - They cover only the build phase.

AC3. Given the Deterministic tests part, then it says they run on every PR without API calls and don't measure model quality. Given the Real-SDK e2e part, then it says only the model is faked and it covers tool calls, the sandbox and permission handling. Given the Screenshot pipeline part, then it names `npm run screenshots` and says it is not a visual regression test.

AC4. Given `docs/testing.md`, then it contains a link to `https://github.com/yonatankarp/SDLCopilot/issues/51`, with text saying this would make the evals a prompt-regression gate. It also contains relative links to `guide/evals.md` and `development.md`.

AC5. Given `README.md`, then:
  - Its Documentation list contains a link `](docs/testing.md)` with a one-line description.
  - Its `##` section list is still exactly Requirements, Install and first start, Your first ticket, Common settings, Documentation.
  - It contains none of `npm test`, `npm run e2e`, `npm run check` or `src/core/`.
  - The README test's banned-string list is unchanged.

AC6. Given `docs/guide/evals.md`, then it contains:
  - `evals/tasks/`, `repo/`, `hidden/` and `task.json`, with the required `title`, `request` and `plan` fields.
  - The pass rule (`done` plus hidden tests exit 0).
  - Steps to add a task, including checking that the hidden tests fail before the change.
  - `--tasks`, `--budget`, `--run-budget` and `skipped`.
  - `evals/results/` and the per-build fields (`status`, `passed`, `costUsd`, `turns`, `seconds`, `output`).
  - A cost figure in dollars.
  - A link to `../testing.md`.

AC7. Given the docs test file, when `npm test` runs, then new assertions check AC1–AC6's required strings and links. If any of them were removed from the docs, those assertions would fail.

AC8. When `npm test` runs on the finished change, it passes, including the existing relative-link, README and user-guide checks.

## Non-goals
- Running the evals in CI, or on prompt or model changes (that is #51).
- Adding eval tasks, or changing the eval harness, the e2e suite or the screenshot pipeline.
- Adding a visual regression test.
- Changing the README's section structure or relaxing its no-developer-content rule.
- Rewriting `docs/development.md`, beyond an optional link to `docs/testing.md`.

## Open questions
None
