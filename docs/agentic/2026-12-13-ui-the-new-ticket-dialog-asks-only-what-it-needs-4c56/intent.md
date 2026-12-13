# Intent: UI: the new-ticket dialog asks only what it needs

| | |
|---|---|
| Ticket | `t-mxlhe0wd-4c56` |
| Created | 2026-12-13 06:47:04 UTC |
| Branch | `agent/ui-the-new-ticket-dialog-asks-only-what-it-needs-4c56` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

Part of #66 (read it first: the problems, the principles, the order).

The dialog opens with an add-repo field and button, an issue picker and a "Models: spec strong, plan strong…" line before the user writes anything, and its example placeholder (about subtracting numbers) has nothing to do with the ticket.

## Proposed outcome

- The dialog is: repo, then what you want (title, then the form's fields), then Create. Spec first stays as a checkbox beside Create.
- Start from a GitHub issue stays one click away (a link "Start from an issue" that opens the picker), not a select always on screen.
- Adding a repo from GitHub moves into the repo menu ("Add a repo…").
- Models move behind a "More" disclosure.
- Placeholders are neutral or come from the chosen form.

## Affected users and systems

`public/js/features/tickets/*`, `public/css/features/tickets.css`, the e2e tests that create tickets.

## Constraints

- Every option available today stays reachable.

From GitHub issue yonatankarp/SDLCopilot#70: UI: the new-ticket dialog asks only what it needs
https://github.com/yonatankarp/SDLCopilot/issues/70
