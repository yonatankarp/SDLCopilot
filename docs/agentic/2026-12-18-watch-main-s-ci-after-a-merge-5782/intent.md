# Intent: Watch main's CI after a merge

| | |
|---|---|
| Ticket | `t-mxsvctcw-5782` |
| Created | 2026-12-18 10:52:26 UTC |
| Branch | `agent/watch-main-s-ci-after-a-merge-5782` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus, retro: balanced (medium), sonnet |

## Problem

The lab merges PRs itself, but nothing checks CI on `main` afterwards. If `main` goes red, no ticket opens and nothing gets reverted.

## Proposed outcome

- After a merge, the lab watches the merge commit's CI on `main`.
- If it fails, the lab opens a ticket (or a revert PR) that waits for you, linking the merged ticket and the failure.

## Affected users and systems

Ship (PR watching), tickets.

## Constraints

Never reverts on its own.

From GitHub issue yonatankarp/SDLCopilot#58: Watch main's CI after a merge
https://github.com/yonatankarp/SDLCopilot/issues/58
