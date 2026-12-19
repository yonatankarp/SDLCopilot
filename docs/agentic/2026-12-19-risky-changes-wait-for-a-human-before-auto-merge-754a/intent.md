# Intent: Risky changes wait for a human before auto-merge

| | |
|---|---|
| Ticket | `t-mxufp2rf-754a` |
| Created | 2026-12-19 13:09:36 UTC |
| Branch | `agent/risky-changes-wait-for-a-human-before-auto-merge-754a` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, security: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

Auto-merge treats a one-line docs fix the same as a change to the permission rules in `src/core/permissions.ts`.

## Proposed outcome

- A setting lists risky paths (e.g. `RISKY_PATHS`); a PR touching one waits for you at "Ready to merge" instead of merging when green.
- Later: the agent's own confidence or a narrow plan-check pass can also hold a PR.

## Affected users and systems

Ship (`watch`), settings, the board.

## Constraints

Defaults: the lab's own permission, sandbox and runner files.

From GitHub issue yonatankarp/SDLCopilot#59: Risky changes wait for a human before auto-merge
https://github.com/yonatankarp/SDLCopilot/issues/59
