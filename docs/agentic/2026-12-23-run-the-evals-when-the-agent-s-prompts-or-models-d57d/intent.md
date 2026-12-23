# Intent: Run the evals when the agent's prompts or models change

| | |
|---|---|
| Ticket | `t-mxzvdbof-d57d` |
| Created | 2026-12-23 08:27:13 UTC |
| Branch | `agent/run-the-evals-when-the-agent-s-prompts-or-models-d57d` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

In this tool the prompts and model choices are the code, but nothing measures them. `npm run eval` exists (`evals/`), yet a prompt change like 09d's review checklist merges on unit tests alone, so a change that makes the agent worse goes unnoticed. Anthropic's "Building effective agents" says to measure before adding complexity.

## Proposed outcome

- A PR that changes prompts, schemas or model defaults gets the eval results (pass rate, cost, turns per task) compared with `main`, as a PR comment or check.
- The evals run on demand (a label or a manual workflow) or nightly, not on every PR, since they cost money.
- Results are kept so a trend is visible.

## Affected users and systems

CI (`.github/workflows`), `evals/`, the prompt files in each feature.

## Constraints

Needs an API key as a repo secret; forks and Dependabot must not get it. A budget cap per eval run.

## Open questions

Which tasks count as the baseline set? Is a drop a failure or just reported?

From GitHub issue yonatankarp/SDLCopilot#51: Run the evals when the agent's prompts or models change
https://github.com/yonatankarp/SDLCopilot/issues/51
