# Intent: UI: the inbox replaces the board

| | |
|---|---|
| Ticket | `t-mxlh9gwg-f70c` |
| Created | 2026-12-13 06:43:32 UTC |
| Branch | `agent/ui-the-inbox-replaces-the-board-f70c` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

Part of #66 (read it first: the problems, the principles, the order).

The board's six kanban columns spread a few tickets across the screen, with Needs you third, and its cards show internals (unlabelled step dashes, "Next: you", cost) instead of what to do.

## Proposed outcome

The home screen is a single column (max ~920px wide) of sections:
- **Needs you** (count in the danger/attention tone), first. One row per ticket: a dot, the title, one plain line with the repo, the issue number, what is waiting and for how long (e.g. "the spec is ready: 9 acceptance criteria · waiting 12 min", "checks failed 3 times on the same error · waiting 4 min"), and ONE button for the action ("Review spec", "Answer", "See what failed"). Ordered oldest-waiting first.
- **Working on it**: title and repo, the phase in words with a thin progress bar ("Building · step 3 of 5"), time running.
- **On GitHub**: title, PR number, one line of state ("Review passed · CI 3 of 4 · merges when green"), time since opened.
- **Done this week**: collapsed to chips (title and cost), "Show all" for the rest; stopped tickets counted beside merged ones.
- Header: product name, a segmented repo filter (All plus each repo), a muted "N running · $X today", and New ticket.
- **Removed**: the six columns, per-repo lanes and their duplicate counts, step dashes, "Next: …", "now".
- Each feature supplies the one-line summary for its own statuses through a new hook (the core never names a feature).

## Affected users and systems

`public/js/core/board.js`, `public/css/core/board.css`, `public/index.html`, the status descriptions the features register, the e2e tests that find tickets by column.

## Constraints

- A ticket still opens by clicking its row; the row's button goes straight to the decision.

From GitHub issue yonatankarp/SDLCopilot#67: UI: the inbox replaces the board
https://github.com/yonatankarp/SDLCopilot/issues/67
