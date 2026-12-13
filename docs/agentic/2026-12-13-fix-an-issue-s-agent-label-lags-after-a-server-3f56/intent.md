# Intent: Fix: An issue's `agent:` label lags after a server restart

| | |
|---|---|
| Ticket | `t-mxludv8v-3f56` |
| Created | 2026-12-13 12:50:52 UTC |
| Branch | `agent/fix-an-issue-s-agent-label-lags-after-a-server-3f56` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

When the server restarts, tickets that were running are marked interrupted without going through `setStatus`, so their issue keeps its old `agent:` label (e.g. `agent: building`) until the ticket moves again. See the `shortcut:` comment in `src/features/issues/index.ts`.

## What should happen

An interrupted ticket's issue gets the label for its new status, and the `shortcut:` comment is removed.

## Steps to reproduce

1. Start a ticket from an issue; stop the server while it builds.
2. Start the server: the ticket is interrupted.
3. The issue still says `agent: building`.

## How often

Always

## Constraints

Don't touch issues of tickets that are finished.

From GitHub issue yonatankarp/SDLCopilot#65: Fix: An issue's `agent:` label lags after a server restart
https://github.com/yonatankarp/SDLCopilot/issues/65
