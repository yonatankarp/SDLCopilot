# Intent: The lab picks up issues marked ready

| | |
|---|---|
| Ticket | `t-mxvzvlmy-b32f` |
| Created | 2026-12-20 15:22:19 UTC |
| Branch | `agent/the-lab-picks-up-issues-marked-ready-b32f` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

You still start every ticket by hand from the board.

## Proposed outcome

- Issues with a label such as `agent: ready` in a configured repo are started automatically, up to `MAX_PARALLEL`.
- Optionally, an intake run reads new issues and asks clarifying questions as an issue comment; once answered, it marks the issue ready.

## Affected users and systems

The issues feature, the runner's queue, settings.

## Constraints

Only issues from trusted authors (OWNER, MEMBER, COLLABORATOR). Off by default.

## Open questions

Polling interval? Which repos?

From GitHub issue yonatankarp/SDLCopilot#55: The lab picks up issues marked ready
https://github.com/yonatankarp/SDLCopilot/issues/55
