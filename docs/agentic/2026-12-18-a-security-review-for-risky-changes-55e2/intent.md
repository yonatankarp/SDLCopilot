# Intent: A security review for risky changes

| | |
|---|---|
| Ticket | `t-mxsv69sb-55e2` |
| Created | 2026-12-18 10:47:20 UTC |
| Branch | `agent/a-security-review-for-risky-changes-55e2` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

Security is one clause in the review prompt (`src/features/review/prompts.ts`), next to everything else the reviewer checks, so it gets little attention. The lab merges by itself, and the code it changes most here is the code that decides what an agent may do.

## Proposed outcome

- When a change touches risky areas (permissions, sandbox, shell or file paths, auth, network), a separate review phase with a security-only prompt and its own schema runs.
- A finding blocks only when it points to code (file and line) and says how it could be exploited.

## Affected users and systems

Review (or a new feature), the ship flow.

## Constraints

Fresh context, read-only tools, like the plan check.

## Open questions

How are risky areas declared: a pattern list, or the reviewer decides?

From GitHub issue yonatankarp/SDLCopilot#56: A security review for risky changes
https://github.com/yonatankarp/SDLCopilot/issues/56
