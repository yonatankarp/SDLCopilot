# Intent: Fix: `gh run view` in the safe network list can read any CI run in the repo

| | |
|---|---|
| Ticket | `t-mxluddcd-334c` |
| Created | 2026-12-13 12:50:29 UTC |
| Branch | `agent/fix-gh-run-view-in-the-safe-network-list-can-read-334c` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## What happens

`isSafeNetwork` (`src/core/permissions.ts`) lets the agent run `gh run list|view` without asking. `gh run view <id>` takes any run id in the repo, not only the ticket's own branch's, so the agent can read other branches' logs.

## What should happen

`gh run view` runs without asking only for runs of the ticket's own branch (or the lab fetches the log itself); anything else asks.

## Steps to reproduce

Run `gh run view <some other branch's run id> --log` from a build: it runs without asking.

## How often

Always

## Constraints

Keep `gh pr checks` and the ticket's own runs working without asking.

From GitHub issue yonatankarp/SDLCopilot#63: Fix: `gh run view` in the safe network list can read any CI run in the repo
https://github.com/yonatankarp/SDLCopilot/issues/63
