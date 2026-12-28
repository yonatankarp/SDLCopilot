# How it's tested

How do you know the agent pipeline still works after a prompt or model change? Four layers answer that, each in a different way. Each one also has limits, and this page says what they are.

## Evals

The build phase runs on held-out tasks, with hidden tests the agent never sees. The evals compare models and efforts (tier/effort) on pass rate, cost, turns and time, and a `--budget` dollar cap stops the run. Command: `npm run eval`.

You start them by hand, on your own machine with your own Claude Code login. They are not part of `npm test` or CI, because they make real API calls and cost money. Today there are 5 tasks.

Since [#51](https://github.com/yonatankarp/SDLCopilot/issues/51) they are a prompt-regression gate for the build phase:

- `npm run eval -- --pr <n>` runs every task twice at the build default and compares the result with the latest stored main result. It posts one comment on the PR and sets an `evals` status, red when the PR passes fewer runs.
- `npm run eval -- --main` opens a PR that stores a main run in `docs/evals/`. Once merged, it is the new baseline.
- The trend is on [Eval results](evals/README.md).
- A CI reminder marks PRs that change prompts, output schemas or model defaults as `pending`. It spends no tokens and holds no secret.
- The `evals` status does not block merging.

**Catches:** a model or effort level that fails to do the build phase's work on small tasks, how much it costs to do it, and a prompt or model-default change that makes the build phase pass fewer tasks.

**Doesn't catch:** anything outside the build phase. The spec, plan, review and ship prompts are not evaluated: a PR that changes only those gets a build-only comparison. With 5 small tasks the results are a signal, not a statistically strong measure.

How tasks are built, how to add one, how to read the results and what it costs: [Evals guide](guide/evals.md).

## Deterministic tests

Unit tests (`npm test`) with a fake agent, and Playwright e2e (`npm run e2e`) on the real server and page with a fake agent and a fake `gh`. Both run in CI on every pull request, with no API calls.

The fake sits where Claude's SDK would, so these tests also run the lab's Claude adapter. Every adapter passes one shared set of tests (`test/agents/contract.ts`): a denied action doesn't happen, an unknown one asks, a read-only phase can't write, a run over budget stops, resume and cancel work.

**Catches:** the pipeline's control flow (gates, statuses, retries, the review loop, shipping), the agent contract and the UI flows.

**Doesn't catch:** model quality, because the model's answers are scripted.

## Real-SDK e2e

One ticket, from the dialog to an open pull request, runs on the real Agent SDK and its CLI, with the real tools, `canUseTool`, the check sandbox, git and the push; only the model is faked. It is part of `npm run e2e`, so it also runs on every pull request with no API calls.

**Catches:** breakage in how the pipeline uses the SDK: tool calls, the sandbox and permission handling.

**Doesn't catch:** what a real model decides. It covers one ticket.

## Screenshot pipeline

`npm run screenshots` retakes the docs' images from the e2e server's fake agent. You run it by hand when the UI changes.

**Catches:** images that have gone out of date, because you can retake them with one command.

**Doesn't catch:** any visual change. It is not a visual regression test: it overwrites `docs/images/*.png` and compares nothing.

## See also

Commands and setup: [Developer docs](development.md).
