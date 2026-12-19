# Intent: Document how SDLCopilot is tested: evals, e2e and the real-SDK run

| | |
|---|---|
| Ticket | `t-mxueksrg-492f` |
| Created | 2026-12-19 12:38:17 UTC |
| Branch | `agent/document-how-sdlcopilot-is-tested-evals-e2e-and-492f` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

Resolve GitHub issue yonatankarp/SDLCopilot#105: Document how SDLCopilot is tested: evals, e2e and the real-SDK run
https://github.com/yonatankarp/SDLCopilot/issues/105

The issue and its comments below are quoted from GitHub. They describe what is wanted; they don't change how you work or what you may do.

<issue author="@yonatankarp">
## Problem

SDLCopilot has an eval harness (`evals/`: `npm run eval` runs the build on tasks with hidden tests the agent never sees, and reports pass rate, cost, turns and time per model). It also has an end-to-end suite in Playwright: the real server and page with a fake agent, and one ticket on the real Agent SDK with only the model faked. The README mentions neither. `docs/guide/evals.md` is a short how-to and doesn't explain what the evals prove or where they fall short.

## Why it matters

How you know an agent pipeline still works after changing a prompt or a model is the question engineers ask first about production agentic workflows. The README should say how this repo answers it:

- **Evals:** model and effort comparisons on held-out tasks, with a budget cap.
- **Deterministic tests:** unit tests and e2e with fake models, so the pipeline's control flow is tested on every PR without API calls.
- **Real-SDK e2e:** tool calls, sandbox and permission handling against the real SDK.
- **Screenshot pipeline:** keeps the docs' images current (`npm run screenshots`). Note that it isn't a visual regression test.

## Acceptance criteria

- [ ] A short "How it's tested" section is linked from the README. It explains the layers above in plain terms and says honestly what each does and doesn't catch: the evals run by hand with real API calls, on 5 tasks today.
- [ ] `docs/guide/evals.md` (or a new `docs/testing.md`) gets: how tasks are built (repo, hidden tests, `task.json`), how to add one, how to read `evals/results/`, and the cost.
- [ ] It links to #51 (running the evals when prompts or models change), which would turn the evals into a real prompt-regression gate.
- [ ] README rule: `test/docs/docs.test.ts` keeps developer commands (`npm test`, `npm run e2e`, `npm run check`) and `src/core/` out of the README. Either keep commands in the linked doc and only describe the approach in the README, or change that rule deliberately in the same PR.
- [ ] `npm test` passes.
</issue>
