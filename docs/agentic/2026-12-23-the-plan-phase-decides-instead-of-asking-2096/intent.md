# Intent: The plan phase decides instead of asking

| | |
|---|---|
| Ticket | `t-mxzvf3ad-2096` |
| Created | 2026-12-23 08:28:36 UTC |
| Branch | `agent/the-plan-phase-decides-instead-of-asking-2096` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

After you approve the spec, the planner can still stop the ticket to ask you a question. The build no longer can (09a): it decides, notes it under "Decided without you", and goes on.

## Proposed outcome

- The plan phase has no AskUserQuestion; its prompt asks it to decide and list each choice under "Decided without you" in the plan.
- The plan check sees those decisions, and the PR body includes them.

## Affected users and systems

Gates (plan phase tools and prompt), ship (PR body).

## Constraints

The spec phase keeps asking: that's the one gate meant for you.

## Open questions

i think this should be per ticket setting that is enabled by default

From GitHub issue yonatankarp/SDLCopilot#54: The plan phase decides instead of asking
https://github.com/yonatankarp/SDLCopilot/issues/54
