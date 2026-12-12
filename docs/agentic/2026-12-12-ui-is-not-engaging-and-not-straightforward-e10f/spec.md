# Spec: UI is not engaging and not straightforward

| | |
|---|---|
| Ticket | `t-mxkwetx2-e10f` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The lab's single user finds the web UI unclear and flat: it's hard to see at a glance what each ticket is waiting on and what to do next. The clearest example is the board's "Done" column. It mixes tickets that are really finished (merged) with tickets still waiting on the user (a local merge) or on GitHub (an open PR). The 06e design pass set an Apple HIG direction. This ticket applies that direction more strictly through a written design critique and the UI fixes that follow from it, and it avoids generic "AI-generated" styling.

## Requirements

**Design critique (the "agent proposes best practices" part)**

R1. Before changing the UI, write a design critique of the current UI. It covers all four areas: the board and its cards (header/toolbar, columns, swimlanes, cards, empty states), the ticket drawer (conversation, pinned decision, tabs, Changes, Debug, follow-up box, cancel/close), the new-ticket dialog (repo picker and GitHub add, intent forms, title, models), and the gate, check, review and ship cards.

R2. The critique judges the UI against stated principles:
- Apple HIG, as already chosen in 06e: system font, grouped surfaces, colour reserved for status, segmented controls, sheets.
- An explicit "no AI slop" list. At minimum this bans:
  - decorative gradients, glows or neon accents;
  - emoji used as icons or decoration;
  - colour that doesn't carry status or a primary action;
  - wrapping everything in a card;
  - filler or marketing-style copy;
  - inconsistent one-off sizes and colours outside the design tokens.

R3. Each finding in the critique names the area, the problem, why it matters to the user, and a severity (high / medium / low).

R4. The critique, the principles, and a record of each finding's outcome are kept as a design note in the repo, in the same style as the existing step design notes:
- each finding is either "fixed" (with what changed) or "deferred" (with a reason);
- no high-severity finding is left without an outcome.

R5. Fix every high-severity finding in this ticket. Medium and low findings may be fixed or deferred, as long as R4 records which.

**Board columns: grouped by who has to act**

R6. The board columns, left to right, are: Queued, Running, Needs you, In review, Done, Stopped.

R7. A ticket that has been built but not merged into a local repository shows in **Needs you**, with the status label "Ready to merge". Its merge action stays available as it is today.

R8. A ticket with an open PR on GitHub ("PR open") shows in the new **In review** column.

R9. **Done** holds only merged tickets.

R10. These statuses keep their current columns: Shipping (Running), Ship failed and PR needs you (Needs you), PR closed, Failed, Interrupted and Cancelled (Stopped).

R11. A ticket that briefly passes through the built status on its way to being shipped to GitHub automatically must not cause a false alert. It must not:
- send a desktop notification;
- get counted in the tab title's "needs you" number once its shipping has started.

R12. The tab title count and desktop notifications count exactly what the Needs you column shows, so they now include "Ready to merge" tickets. They do not count In review tickets.

R13. Column counts, the highlight on Needs you, the "Nothing here" empty state, and the repository filter work for the new In review column the same way they work for the other columns.

**Clarity across the UI**

R14. On every card and in the drawer header, the user can tell without opening anything else:
- the ticket's current state;
- who is expected to act next: the user, the lab/agent, or GitHub reviewers;
- for states that wait on the user, what the action is.

R15. Everything the UI can do today must still be reachable after the redesign. This includes: creating tickets (all fields, intent forms, models, adding a repo from GitHub), filtering by repo, opening tickets, approving or rejecting specs, plans and commands, answering questions, follow-ups, cancel, merge or ship actions, retry, the Changes view, the Debug tab, and Notify me.

R16. The redesign uses only the existing design tokens (type scale, spacing, radii, surfaces, status tones). Any new token is added to the shared token set and defined for both light and dark themes. Feature styles never use raw colours.

R17. Accessibility does not regress:
- text meets 4.5:1 contrast (3:1 for large text and UI component boundaries) in both light and dark themes;
- every control can be reached and operated with the keyboard, with a visible focus indicator;
- the existing accessible names, roles and live-region behaviour are kept or improved;
- status is never shown by colour alone: there is always a text label.

R18. Any motion added respects the system "reduce motion" setting.

R19. The page loads no remote assets: no web fonts, icon CDNs or third-party UI kits. It keeps working with the machine offline.

**Scope and documentation**

R20. Apart from the UI itself, the only change allowed is to the status table's column and label assignments needed for R6 to R10. No API, status-name, workflow or behaviour changes are made on the server.

R21. The user guide's board page is updated: it lists the new columns, what each means, and the "Ready to merge" label.

## Acceptance criteria

AC1. **Given** the repo after this ticket, **then** a design note exists containing:
- the HIG principles and the "no AI slop" list (with at least the bans in R2);
- findings covering the board, drawer, new-ticket dialog and gate/check/review/ship cards, each with a severity;
- for every finding, an outcome of "fixed" (with what changed) or "deferred" (with a reason);
- no high-severity finding marked deferred.

AC2. **Given** the board is open, **then** the column headers read, in order: Queued, Running, Needs you, In review, Done, Stopped. Each shows its count.

AC3. **Given** a ticket on a local-only repository that finished building and hasn't been merged, **then** it appears in Needs you with the label "Ready to merge", the tab title count includes it, and its merge action works as before.

AC4. **Given** a ticket whose PR is open on GitHub, **then** it appears in In review with the label "PR open". It is not counted in the tab title, and becoming "PR open" triggers no desktop notification.

AC5. **Given** a merged ticket, **then** it appears in Done. **Given** a closed-without-merge PR, a failed run, an interrupted run or a cancelled run, **then** it appears in Stopped.

AC6. **Given** notifications are allowed, the tab is in the background, and a ticket on a GitHub repository finishes building and is shipped automatically, **then** no desktop notification fires for it. Once its status is Shipping or PR open, the tab title doesn't count it.

AC7. **Given** a ticket that has gone from Done to PR needs you or Ship failed, **then** it shows in Needs you and is counted, as today.

AC8. **Given** the repository filter is set to one repo, **then** In review shows only that repo's PR-open tickets, and its count and "Nothing here" state are correct.

AC9. **Given** any card in any column, **then** a reader can tell from the card alone:
- its state;
- whether the user, the lab or GitHub acts next;
- for Needs you cards, what action is needed (for example "Approve spec", "Answer needed", "Ready to merge").

AC10. **Given** the walkthrough below, done with the mouse and again with only the keyboard, **then** every step can be completed, and focus is always visible during the keyboard run. The steps:
1. create a ticket (with an intent form, a custom title and a changed model);
2. add a repository from GitHub;
3. filter the board;
4. open a ticket;
5. approve a spec;
6. answer a question;
7. send a follow-up;
8. cancel a run;
9. view Changes and Debug;
10. merge or ship;
11. close the drawer.

AC11. **Given** a contrast check of every text and status style in light and dark themes, **then** none falls below the thresholds in R17.

AC12. **Given** the stylesheets after this ticket, **then** feature styles contain no raw colour values, no decorative gradients and no glow effects, and the UI chrome uses no emoji as icons.

AC13. **Given** the OS "reduce motion" setting is on, **then** no added animation or transition plays beyond an instant change.

AC14. **Given** the machine is offline, **when** the page loads, **then** it renders fully styled, with no failed network requests for fonts, icons or styles.

AC15. **Given** the diff of this ticket, **then** server-side changes are limited to column and label entries in the status table. The existing automated tests pass, updated only where they assert the old column of a moved status.

AC16. **Given** the user guide's board page, **then** it lists the six columns with a one-line meaning for each and mentions "Ready to merge".

## Non-goals
- A reusable "design review" agent or lab feature that critiques future UI changes automatically.
- A new design direction: this stays on Apple HIG.
- Server behaviour changes beyond column and label assignments: no new statuses, API changes, or changes to shipping, merge, PR polling or auto-merge logic.
- Archiving, collapsing or hiding old merged tickets in Done.
- Mobile or narrow-screen layouts beyond what works today.
- Fixing every medium or low critique finding; those may be deferred with a reason.

## Open questions
None
