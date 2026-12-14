# Intent: Propose CLAUDE.md and skill changes from each merged ticket

| | |
|---|---|
| Ticket | `t-mxlx6jlt-2eac` |
| Created | 2026-12-13 14:09:09 UTC |
| Branch | `agent/propose-claude-md-and-skill-changes-from-each-2eac` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

Every ticket starts from zero. What went wrong on one ticket (review findings, CI fixes, your PR comments, questions you answered) is fixed on that ticket only, and the next build can repeat it. Anthropic's best practices treat CLAUDE.md as something you keep tuning from what goes wrong. The retro on #26 and #27 was done by hand.

## Proposed outcome

- After a ticket merges, a short run reads its record: review findings, check failures and fixes, CI fixes, PR comments, your answers and follow-ups.
- It proposes a small change to the repo's CLAUDE.md or a skill (a rule, a command, a pitfall), with the ticket evidence for each line, or proposes nothing.
- The proposal arrives as its own ticket or PR that you approve, like a spec. Nothing changes the instructions without you.

## Affected users and systems

The ship feature (after merge), the context feature (CLAUDE.md, skills), the board.

## Constraints

Never edits CLAUDE.md directly on main. Proposes nothing when the ticket went cleanly. Keeps each proposal small.

## Open questions

One proposal per ticket, or batched weekly? Repo CLAUDE.md only, or the user's too?

From GitHub issue yonatankarp/SDLCopilot#50: Propose CLAUDE.md and skill changes from each merged ticket
https://github.com/yonatankarp/SDLCopilot/issues/50
