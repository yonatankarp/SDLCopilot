# How it's tested

How do you know the agent pipeline still works after a prompt or model change? Four layers answer that, each in a different way. Each one also has limits, and this page says what they are.

## Evals

The build phase runs on held-out tasks, with hidden tests the agent never sees. The evals compare models and efforts (tier/effort) on pass rate, cost, turns and time, and a `--budget` dollar cap stops the run. Command: `npm run eval`.

They run by hand. They are not part of `npm test` or CI, because they make real API calls and cost money. Today there are 5 tasks.

**Catches:** a model or effort level that fails to do the build phase's work on small tasks, and how much it costs to do it.

**Doesn't catch:** anything outside the build phase. The spec, plan, review and ship prompts are not evaluated. With 5 small tasks the results are a signal, not a statistically strong measure. Nothing runs them automatically, so they are not yet a prompt-regression gate.

Running them whenever prompts or models change ([#51](https://github.com/yonatankarp/SDLCopilot/issues/51)) would turn them into a real prompt-regression gate; that is not done today.

How tasks are built, how to add one, how to read the results and what it costs: [Evals guide](guide/evals.md).

## Deterministic tests

Unit tests (`npm test`) with a fake agent, and Playwright e2e (`npm run e2e`) on the real server and page with a fake agent and a fake `gh`. Both run in CI on every pull request, with no API calls.

**Catches:** the pipeline's control flow (gates, statuses, retries, the review loop, shipping) and the UI flows.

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
