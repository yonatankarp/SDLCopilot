# Plan: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

| | |
|---|---|
| Ticket | `t-mxueksrg-492f` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Add `docs/testing.md` ("How it's tested"), link it from the README's Documentation list, and expand `docs/guide/evals.md` with how tasks are built, how to add one, how to read results, and cost. Add docs tests that pin all of this. Docs and tests only; no behaviour changes.

## Changes

### 1. `docs/testing.md` (new)
The first line is exactly `# How it's tested`. Next comes a short intro paragraph: the question "how do you know the agent pipeline still works after a prompt or model change?" and the four layers that answer it. Then four `##` sections in this exact order and with these exact headings:

`## Evals`, `## Deterministic tests`, `## Real-SDK e2e`, `## Screenshot pipeline`.

Each section has one plain paragraph saying what the layer is, plus two labelled lines, written exactly as `**Catches:**` and `**Doesn't catch:**`. Each section must contain these literal strings, which the tests check:

- **Evals:**
  - What it is: the build phase runs on held-out tasks with hidden tests the agent never sees. It compares models and efforts (tier/effort) on pass rate, cost, turns and time, and a `--budget` dollar cap stops the run.
  - Literal strings: `npm run eval`, `by hand`, `real API calls`, `5 tasks`, `build phase`, `not part of \`npm test\` or CI`.
  - **Doesn't catch:** spec, plan, review and ship prompts are not evaluated. With 5 small tasks the results are a signal, not a statistically strong measure. Nothing runs them automatically, so they are not yet a prompt-regression gate.
  - This line: `Running them whenever prompts or models change ([#51](https://github.com/yonatankarp/SDLCopilot/issues/51)) would turn them into a real prompt-regression gate; that is not done today.`
  - The link `How tasks are built, how to add one, how to read the results and what it costs: [Evals guide](guide/evals.md).`
- **Deterministic tests:**
  - What it is: unit tests (`npm test`) with a fake agent, and Playwright e2e (`npm run e2e`) on the real server and page with a fake agent and a fake `gh`. Both run in CI on every pull request.
  - Literal strings: `npm test`, `npm run e2e`, `every pull request`, `no API calls`, `model quality`.
  - **Catches:** the pipeline's control flow (gates, statuses, retries, review loop, shipping) and the UI flows.
  - **Doesn't catch:** model quality, because the model's answers are scripted.
- **Real-SDK e2e:**
  - What it is: one ticket, from the dialog to an open pull request, on the real Agent SDK and its CLI, with the real tools, `canUseTool`, the check sandbox, git and the push. It is part of `npm run e2e`, so it also runs on every pull request with no API calls.
  - Literal strings: `only the model is faked`, `tool calls`, `sandbox`, `permission`.
  - **Doesn't catch:** what a real model decides. It covers one ticket.
- **Screenshot pipeline:**
  - What it is: `npm run screenshots` retakes the docs' images from the e2e server's fake agent.
  - Literal strings: `npm run screenshots`, `not a visual regression test`.
  - **Doesn't catch:** any visual change. It overwrites `docs/images/*.png` and compares nothing.

It ends with `## See also` and the line `Commands and setup: [Developer docs](development.md).`

Nowhere in this file may the old project name appear (the existing name test covers this).

### 2. `README.md`
In `## Documentation`, insert this line directly after the `How SDLCopilot works` line:
`- [How it's tested](docs/testing.md): evals on held-out tasks, deterministic tests with fake models, and a run on the real Agent SDK`

Nothing else changes. Do not add a new `##` heading or any command.

### 3. `docs/development.md`
Under `## Commands`, after the code block, add this line:
`What each kind of test proves, and what it doesn't: [How it's tested](testing.md).`

### 4. `docs/guide/evals.md`
Keep the four existing sections unchanged. Add the line `How the evals fit with the other tests: [How it's tested](../testing.md).` after the `## What it does` paragraph.

Change the example sentence under "What you see and do" to the following, without removing the existing text:
- `--budget` stops the whole run at that many dollars, default $2.
- Add the options list: `--models` (tier/effort, comma-separated, default `balanced/medium`), `--tasks` (task folder names, comma-separated; default all), `--repeat` (default 1), `--budget`, `--run-budget` (one build's cap, default $0.5), `--max-turns` (default 30), `--keep` (keep the worktrees and print their folder).
- State that once the budget is spent, the remaining runs are recorded with status `skipped`.

Then append these sections:

- `## How a task is built`: each task is a folder `evals/tasks/<name>/` containing:
  - `repo/`: the code the agent gets. It is copied into a fresh git repo and committed on `main`, and the build runs in a worktree of it.
  - `hidden/`: `*.test.js` files the agent never sees. After the build ends they are copied into the worktree as `.eval-hidden/` and run with `node --test` in the check sandbox (no network, 2-minute timeout).
  - `task.json`: `title`, `request` and `plan`, all required non-empty strings. `plan` is the approved plan the build starts from, as on a real ticket.
  - Example `task.json` in a ```json block.
  - The pass rule: a run passes when the build ended `done` and the hidden tests exited 0 without timing out.
  - Mention that today there are 5 tasks: `fix-add`, `lru-cache`, `paginate`, `parse-duration`, `slugify`.
- `## Adding a task`: a numbered list:
  1. Make a new folder under `evals/tasks/`.
  2. Put the starting code in `repo/`.
  3. Write tests in `hidden/` with `node:test`.
  4. Check that the hidden tests fail before the change, against the unchanged `repo/`, so a pass means the agent did the work.
  5. Write `task.json`.
  6. Run it alone: `npm run eval -- --tasks <name> --models fast/low --budget 0.2`.
- `## Reading the results`:
  - The console prints one `PASS`/`FAIL` line per build, then a summary table per model (Passed, Mean cost, Mean turns, Mean time, Skipped). The table is printed only, not saved.
  - `evals/results/<timestamp>.json` holds one entry per build with `task`, `tier`, `effort`, `model`, `status` (`done`, `failed`, `cancelled`, `interrupted` or `skipped`), `passed`, `costUsd`, `turns`, `seconds`, and `output` (the last 2000 characters of the hidden tests' output) when the run failed.
  - A short JSON example of one entry.
- `## Cost`:
  - Every build makes real API calls.
  - From the committed result (`evals/results/2026-12-12-09-01-50.json`): about $0.004 per task on fast/low and about $0.07 per task on balanced/medium. All 5 tasks on both came to about $0.39.
  - Costs change with the models and their prices, so keep `--budget` set.

### 5. `test/docs/docs.test.ts`
Changes:
- Add a helper near the top, after `mermaid`: `const sectionOf = (text: string, head: string) => { const i = text.indexOf(\`\n## ${head}\n\`); assert.ok(i >= 0, head); const rest = text.slice(i + head.length + 5); const end = rest.indexOf("\n## "); return end < 0 ? rest : rest.slice(0, end); };`. It returns the body of a `## head` section.
- In the existing test `README: sections in order, badges, screenshots, no developer content`:
  - Add `"docs/testing.md"` to the link list on the `for (const l of [...])` line.
  - Add `assert.match(readme, /^- \[[^\]]+\]\(docs\/testing\.md\): \S/m)`.
  - Leave the banned-string list and the `##` list exactly as they are.
- New test `testing doc: four layers in order, what each catches and misses, #51 and links`:
  - `t = read("docs/testing.md")`, and assert that its first line is `# How it's tested`.
  - Assert that the indexes of `\n## Evals\n`, `\n## Deterministic tests\n`, `\n## Real-SDK e2e\n` and `\n## Screenshot pipeline\n` are each ≥ 0 and strictly increasing.
  - For each of the four, `sectionOf` contains `**Catches:**` and `**Doesn't catch:**`.
  - The Evals section includes `npm run eval`, `by hand`, `real API calls`, `5 tasks`, `build phase`, ``not part of `npm test` or CI``, `](https://github.com/yonatankarp/SDLCopilot/issues/51)`, `prompt-regression gate`, `](guide/evals.md)`.
  - The Deterministic tests section includes `npm test`, `npm run e2e`, `every pull request`, `no API calls`, `model quality`.
  - The Real-SDK section includes `only the model is faked`, `tool calls`, `sandbox`, `permission`.
  - The Screenshot section includes `npm run screenshots`, `not a visual regression test`.
  - `t` includes `](development.md)`.
- New test `eval guide: task layout, adding a task, results and cost`:
  - `t = read("docs/guide/evals.md")`.
  - The existing headings `## What it does`, `## When it happens`, `## What you see and do` and `## Settings` are still present.
  - `sectionOf(t, "How a task is built")` includes `evals/tasks/`, `repo/`, `hidden/`, `task.json`, `` `title` ``, `` `request` ``, `` `plan` ``, `` `done` ``, `exited 0`.
  - `sectionOf(t, "Adding a task")` includes `fail before`, `--tasks`.
  - `t` includes `--budget`, `--run-budget`, `` `skipped` ``.
  - `sectionOf(t, "Reading the results")` includes `evals/results/`, plus `` `status` ``, `` `passed` ``, `` `costUsd` ``, `` `turns` ``, `` `seconds` ``, `` `output` ``.
  - `sectionOf(t, "Cost")` includes `real API calls` and matches `/\$0\.\d/`.
  - `t` includes `](../testing.md)`.

## Verification
- `node --test test/docs/docs.test.ts` while building, then `npm run check && npm test` for the whole change.
- AC1: the new testing-doc test (title line, heading order, Catches/Doesn't catch per section).
- AC2: the same test's Evals-section strings (`by hand`, ``not part of `npm test` or CI``, `real API calls`, `5 tasks`, `build phase`).
- AC3: the same test's Deterministic, Real-SDK and Screenshot section strings.
- AC4: the same test's #51 link, `prompt-regression gate`, `](guide/evals.md)` and `](development.md)`.
- AC5: the extended README test (link and description regex, unchanged `##` list, unchanged banned list).
- AC6: the new eval-guide test.
- AC7: both new tests are string or regex assertions on the doc text, so removing any required text fails them. To confirm, temporarily delete a phrase locally and see the test fail. Do not commit that.
- AC8: `npm test` passes, including the existing relative-link check, which covers the new links in testing.md, evals.md, development.md and the README.

## Risks and open questions
- The cost figures come from one committed run from 2026-12-12. The doc says they will change with models and prices.
- The `sectionOf` slicing assumes each heading line is followed directly by `\n`. The builder must write headings exactly as given, with no trailing spaces.

## Visual check

Skipped: The ticket changes only Markdown docs and a docs test, with no UI.

## Task list

1. **Add docs/testing.md, link it from the README and the developer docs, and test it**: Changes 1, 2, 3 and the README-test and testing-doc-test parts of 5 (the sectionOf helper, the extended README test, and the new test 'testing doc: four layers in order, what each catches and misses, #51 and links'). The evals.md link to ../testing.md is added in task 2. (AC1, AC2, AC3, AC4, AC5, AC7) Check: `node --test test/docs/docs.test.ts`
2. **Expand docs/guide/evals.md and test it**: Change 4 (the options and skipped note, plus the sections How a task is built, Adding a task, Reading the results and Cost, and the link to ../testing.md) and the new test 'eval guide: task layout, adding a task, results and cost' in change 5. (AC6, AC7, AC8) Check: `npm run check && npm test`

## Plan check: handed to you

The plan can be built as written. Every acceptance criterion has a doc change and a string or regex assertion in test/docs/docs.test.ts. Its claims about the eval harness, README, development.md and scripts match the repo. The only gap is that it never says when the screenshot pipeline runs, which R3 requires.

- ✓ **AC1**: Step 1 writes docs/testing.md with the first line `# How it's tested` and four `##` sections in the required order. Each section has `**Catches:**` and `**Doesn't catch:**` lines. The new test `testing doc: four layers in order…` checks the title line, that the four heading positions strictly increase, and that each section (found with sectionOf) has both labels. I checked that sectionOf's offset (head.length+5) is right.
- ✓ **AC2**: The Evals section must contain `by hand`, ``not part of `npm test` or CI``, `real API calls`, `5 tasks` and `build phase`. The new test checks each of these inside the Evals section. This matches the repo: there are 5 task folders under evals/tasks.
- ✓ **AC3**: The test checks the Deterministic section for `every pull request`, `no API calls` and `model quality`. It checks the Real-SDK section for `only the model is faked`, `tool calls`, `sandbox` and `permission`, and the Screenshot section for `npm run screenshots` and `not a visual regression test`. This matches the repo: CI runs `npm test` and `npm run e2e` on pull_request.
- ✓ **AC4**: The Evals section has the #51 link with the 'prompt-regression gate' sentence and `](guide/evals.md)`. The See also section links `](development.md)`. The test checks the first three inside the Evals section and `](development.md)` anywhere in the file. Both relative targets exist.
- ✓ **AC5**: Step 2 adds one line to the README's Documentation list with a description. The existing README test gets `docs/testing.md` added to its link list and a regex for a link followed by a description. The `##` list and banned-string list stay unchanged and are still checked by the existing test. The new description contains no banned strings.
- ✓ **AC6**: Step 4 adds sections to docs/guide/evals.md: How a task is built, Adding a task, Reading the results and Cost, plus the options list and the `skipped` note. The new `eval guide` test checks inside each section for evals/tasks/, repo/, hidden/, task.json, `title`/`request`/`plan`, `done`, `exited 0`, `fail before`, `--tasks`, the per-build fields, `real API calls` and `$0.x`. Anywhere in the file it checks for --budget, --run-budget, `skipped` and `](../testing.md)`. The facts match the harness: evals.ts/run.ts defaults (2, 0.5, 30), the output slice(-2000), ENDED statuses, the 120s timeout with no domains, and the costs in the committed result (about $0.004 and $0.074 per task, about $0.39 total).
- ✓ **AC7**: All the new checks are includes/match assertions on the required strings and links, in both new tests and the extended README test. Removing any required text makes one of them fail.
- ✓ **AC8**: The check command `npm run check && npm test` runs tsc and `node --test "test/**/*.test.ts"`. That includes the existing relative-link, old-name, README and user-guide tests. Every new relative link (docs/testing.md, testing.md, guide/evals.md, development.md, ../testing.md) points at a file that exists.

### Problems

- R3 asks docs/testing.md to say when each command runs (by hand, or on every PR in CI). The plan's Screenshot pipeline section names `npm run screenshots` but never says it is run by hand. That requirement is partly missing, though no AC or test enforces it.
