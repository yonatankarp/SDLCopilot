# Intent: UI redesign: one screen per decision (brief)

| | |
|---|---|
| Ticket | `t-mxlh96zm-8818` |
| Created | 2026-12-13 06:43:19 UTC |
| Branch | `agent/ui-redesign-one-screen-per-decision-brief-8818` |
| Models | spec: strong (high), opus, plan: strong (high), opus, plancheck: strong (high), opus, build: balanced (medium), sonnet, review: strong (high), opus |

## Problem

The UI shows the lab's internals instead of answering the user's questions. Measured on real tickets:
- **The drawer is a log, not a task.** Every feature appends cards to one timeline. #27's drawer holds ~300 cards (157 tool calls, 9 checks, 8 reviews, 2 specs of 16k characters each). What needs the user is somewhere inside it: on a spec, Approve sits below 40 acceptance criteria, inside a scrolling card, inside a scrolling drawer. On a PR-open ticket the first things shown are a raw `diff --git` and the whole approved spec again.
- **System data instead of answers.** Cards show six unlabelled step dashes, "now", cost, and "Next: you" (repeating the pill and the column). The drawer header shows branch name, model tier and a red Cancel more prominent than any action. The new-ticket dialog opens with add-repo, an issue picker and a models line before the user writes a word.
- **Kanban is the wrong shape.** The agent moves the cards; the user acts on one column. Six columns, four usually empty, with Needs you third.
- **Debug dumps instead of answering.** Separate runs and tool-call tables (tied only by clock time), a 5-column table squeezed into the drawer, full heredocs printed twice, errors as tiny text, and the whole tab rebuilt on every new item (open rows snap shut during a live run). It can't answer the retro questions: where did the time go, why did it ask, what did each phase cost.
- **Every fix so far added things.** Step 10 (PR #45) judged a fake-data screen against a style checklist and added a column and labels.

## Proposed outcome

A UI built around three questions: **what needs me, what do I decide, is the rest moving?**
- **Inbox** instead of the board: Needs you first, as a list, each row saying in plain words what to do, with one button for it. Then Working on it, On GitHub, and Done (collapsed).
- **One screen per ticket state** ("Now"), built around the decision made there: the spec readable with its buttons pinned in view; the question; the PR with checks, review and CI; what failed and the options. The log moves to a History tab (without tool calls); Debug is the third tab.
- **Debug as a run explorer**: the retro numbers on top, then runs that expand to their own tool calls, skills and subagents, with filters.
- **Internals on request only**: model tiers, branch names, sessions, cost per run live in Debug or a folded details line.
- **Remove before adding**: every issue below says what it takes away.

Split into: #67 the inbox, #68 a screen per state, #69 the Debug explorer, #70 the new-ticket dialog. Build the inbox and the Debug explorer first: they don't depend on each other or on the per-state screens.

## Affected users and systems

`public/` (board, drawer, dialog, every feature's front end), small backend additions in the features that describe their own statuses, and the e2e tests that click through the UI.

## Constraints

- Keep the current look: Apple HIG tokens in `public/css/core/base.css` (system font, grouped surfaces, colour only for status or the primary action), light and dark.
- The architecture rule stays: the core never names a feature; each feature describes its own statuses and screens through hooks, as it registers cards today.
- No new front-end dependencies or framework.
- Judge each screen on a real ticket's data (a long one like #27), not only on the e2e demo tickets.
- Accessible as today: the axe scans in light and dark keep passing; real buttons and links; keyboard reachable.

## Open questions

A mock of the four screens exists as a claude.ai canvas owned by the user (agents can't open it): each issue below describes its screen in words instead.

From GitHub issue yonatankarp/SDLCopilot#66: UI redesign: one screen per decision (brief)
https://github.com/yonatankarp/SDLCopilot/issues/66
