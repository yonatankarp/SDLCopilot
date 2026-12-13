# Intent: UI: a "Now" screen per ticket state; the log moves to History

| | |
|---|---|
| Ticket | `t-mxlhdmib-c7a7` |
| Created | 2026-12-13 06:46:46 UTC |
| Branch | `agent/ui-a-now-screen-per-ticket-state-the-log-moves-to-c7a7` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

Part of #66 (read it first: the problems, the principles, the order).

Opening a ticket shows one long log of every card every feature added (≈300 on #27). The decision the user has to make is buried in it, and the PR-open state starts with a raw diff and the whole approved spec again.

## Proposed outcome

The ticket view has three tabs: **Now** (default), **History**, **Debug**.
- **Now** is built for the ticket's status, by the feature that owns it (a new hook, like `registerItem` today):
  - top: whose turn it is in colour and plain words ("Your turn: approve the spec", "Nothing for you: it merges when CI is green"), the title, and one muted line (repo, issue, what happens next).
  - **Spec or plan review** (gates): the document as a readable page, acceptance criteria as a compact numbered list (AC id in mono beside the text; long lists show the first few plus "Show N more"); Problem and Out of scope as short sections; a folded "Run details" line (model, cost, time). Approve, Send back and the note field are pinned at the bottom of the screen, always in view.
  - **Question** (core): the question and its options.
  - **Checks failed** (checks): what failed (command, the relevant output lines), and the options: reply, retry, cancel.
  - **PR open** (ship): three rows, Checks, Review ("14 of 14 criteria met"), CI per platform with its state; the "Decided without you" list; Changes as a list of files with +/− counts and an Open diff link (not the raw diff); Hold the merge and Ask for a change; one muted line with total cost, runs and agent time.
  - **Running**: the phase and what it is doing now, in one line.
- **History**: today's conversation (messages, specs, plans, checks, reviews) without tool calls, which live in Debug. Old document versions folded.
- **Removed from the header**: branch name, model tier, the always-visible disabled composer ("Answer the card above first"); Cancel moves into a menu.
- Ship keeps the last CI rollup it polled so the PR screen can show each check.

## Affected users and systems

`public/js/core/drawer.js` and every `public/js/features/*.js`, the features' status hooks, ship (stores the last CI rollup), the e2e tests that click through the drawer.

## Constraints

- Every action available today stays reachable.
- Build it on a real long ticket's data, not only the demo tickets.

From GitHub issue yonatankarp/SDLCopilot#68: UI: a "Now" screen per ticket state; the log moves to History
https://github.com/yonatankarp/SDLCopilot/issues/68
