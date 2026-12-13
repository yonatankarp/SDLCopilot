# Intent: Fix: The e2e test's fake build still asks a question, which a real build can't

| | |
|---|---|
| Ticket | `t-mxludmec-2cc9` |
| Created | 2026-12-13 12:50:41 UTC |
| Branch | `agent/fix-the-e2e-test-s-fake-build-still-asks-a-2cc9` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

Since 09a the build has no AskUserQuestion tool, but `test/e2e/serve.ts`'s fake agent still calls it in the "[asks]" path, so the e2e test covers a flow that no longer happens in a build.

## What should happen

The e2e covers questions where they still happen (the spec phase) and the build's permission ask only.

## Steps to reproduce

Read `test/e2e/serve.ts`, the `[asks]` branch.

## How often

Always

## Constraints

Keep the coverage of the permission request (Bash outside the sandbox).

From GitHub issue yonatankarp/SDLCopilot#64: Fix: The e2e test's fake build still asks a question, which a real build can't
https://github.com/yonatankarp/SDLCopilot/issues/64
