# Review: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

| | |
|---|---|
| Ticket | `t-mxueksrg-492f` |
| Rounds | 1 |

## Round 1: passed

2026-12-19 12:51:24 UTC · strong (high), opus

The change matches the spec and the plan. It adds `docs/testing.md` with the four layers in the required order, the Catches/Doesn't catch lines, the #51 link and the links to the evals guide and developer docs. It also adds the README Documentation link and the development.md link, and expands `docs/guide/evals.md`. Two new docs tests and the extended README test check all of this. I compared the eval facts in the docs with `evals/run.ts`, `evals/evals.ts` and the committed results file, and they are accurate: the defaults, the 2-minute timeout, the `.eval-hidden/` folder, the pass rule, the status values, the last 2000 characters of output, and the costs of about $0.004, about $0.07 and $0.39 in total. The CI claims match `.github/workflows/test.yml`.

### Acceptance criteria

- ✓ **AC1**: The first line of docs/testing.md is `# How it's tested`. The sections are `## Evals`, `## Deterministic tests`, `## Real-SDK e2e` and `## Screenshot pipeline`, in that order, and each has a `**Catches:**` and a `**Doesn't catch:**` line.
- ✓ **AC2**: The Evals section says "They run by hand. They are not part of `npm test` or CI, because they make real API calls", "Today there are 5 tasks", and "The build phase runs on held-out tasks" (only the build phase is covered).
- ✓ **AC3**: Deterministic tests: "every pull request, with no API calls" and "model quality". Real-SDK e2e: "only the model is faked" and "tool calls, the sandbox and permission handling". Screenshot pipeline: `npm run screenshots` and "not a visual regression test".
- ✓ **AC4**: The #51 link is followed by "would turn them into a real prompt-regression gate; that is not done today". The file also has `](guide/evals.md)` and `](development.md)` links.
- ✓ **AC5**: The README Documentation list has the line `- [How it's tested](docs/testing.md): evals on held-out tasks, ...`. No `##` heading or command was added. In the README test, the banned-string list and the `##` list are unchanged.
- ✓ **AC6**: docs/guide/evals.md adds: How a task is built (`evals/tasks/`, `repo/`, `hidden/`, `task.json` with the required title/request/plan, and the pass rule), Adding a task (including the fail-before step and `--tasks`), the options list with `--budget`, `--run-budget` and `skipped`, Reading the results with all the per-build fields, a Cost section with dollar figures, and a link to `../testing.md`.
- ✓ **AC7**: test/docs/docs.test.ts: the new tests 'testing doc: four layers in order, ...' and 'eval guide: task layout, ...' check each required string and link inside its section using `sectionOf`. The README test now checks the testing.md link and the regex for its description.
- ✓ **AC8**: The agreed checks pass, per the task statement. The new relative links (testing.md, guide/evals.md, development.md, ../testing.md, docs/testing.md) all point at existing files.

### Planned tests

- ✓ **sectionOf helper**: test/docs/docs.test.ts, after `mermaid`. It is the same as the plan's version.
- ✓ **README: sections in order, badges, screenshots, no developer content (extended)**: "docs/testing.md" was added to the link list, and `assert.match(readme, /^- \[[^\]]+\]\(docs\/testing\.md\): \S/m)` was added. The banned list and the `##` list are untouched.
- ✓ **testing doc: four layers in order, what each catches and misses, #51 and links**: New test. It checks the title line, the heading order (strictly increasing indexes starting from -1), Catches/Doesn't catch in each section, all the per-section literal strings from the plan, and `](development.md)`.
- ✓ **eval guide: task layout, adding a task, results and cost**: New test. It checks that the four existing headings are still there, the strings in How a task is built, Adding a task and Reading the results, `--budget`, `--run-budget` and `skipped`, `real API calls` and `/\$0\.\d/` in the Cost section, and `](../testing.md)`.

### Suggestions

- **`--budget` wording suggests a hard stop at the dollar amount** (`docs/guide/evals.md`): In `evals/evals.ts` (`runEvals`), the budget is checked only before each build starts: `if (spent >= s.budgetUsd)`. A build that is already running can push the total past `--budget`, by up to one `--run-budget`. The text "stops the whole run at that many dollars" reads as a hard ceiling. A wording like "no new build starts once this much is spent" would be more accurate. The sentence was already loose before this change, so this is optional.
