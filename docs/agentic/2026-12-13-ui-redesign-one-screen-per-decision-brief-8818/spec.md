# Spec: UI redesign: one screen per decision (brief)

| | |
|---|---|
| Ticket | `t-mxlh96zm-8818` |
| State | approved |
| Versions | 1 |

## Spec

## Problem
The lab's UI shows its own internals (logs, tool calls, model tiers, branch names) instead of answering the user's three questions: *what needs me, what do I decide, is the rest moving?* On a long ticket like #27 the thing that needs the user is buried among about 300 drawer cards, and every fix so far has added things. #66 is the umbrella brief. The redesign is built in four child issues (#67 inbox, #68 a screen per state, #69 Debug explorer, #70 new-ticket dialog). Without one shared set of rules, each child would make these decisions again on its own and the UI would keep growing.

## Requirements
This ticket delivers the **shared rules** that every child issue (#67–#70) must follow, written down in the project's design notes so each child's spec and plan can point to them. It changes no UI.

R1. **Three questions.** The rules state that every screen exists to answer one or more of: *what needs me*, *what do I decide*, *is the rest moving*. A screen or element that answers none of them belongs in Debug or a folded details line, or is removed.

R2. **One action per decision.** Wherever the user must act, the screen says in plain words what to do and offers the primary action as one clearly visible button. On long content (for example a spec with 40 acceptance criteria), that button stays in view without scrolling. Destructive actions such as Cancel must never be more prominent than the primary action.

R3. **Internals on request only.** By default these are not shown on the inbox, on rows, in the ticket header or on per-state screens: model tiers, branch names, session ids, per-run cost, raw diffs, tool-call lists, step dashes and relative "now" stamps. They appear only in Debug or behind a folded "details" control. The rules list these items by name.

R4. **No repetition.** A piece of information (such as "needs you", or the approved spec) appears only once on a given screen. For example, a row must not repeat what its section heading already says.

R5. **Remove before adding.** Each child issue's spec must list what it removes from today's UI along with what it adds. A child that adds a visible element without removing or folding something else must justify this in its spec.

R6. **Information layout across the redesign.** The rules record the target structure the children build towards:
- an Inbox ordered Needs you → Working on it → On GitHub → Done (Done collapsed), replacing the board;
- per ticket, three tabs: Now (the screen for the current state), History (the log without tool calls), and Debug (the run explorer with retro numbers: where the time went, why it asked, what each phase cost);
- a new-ticket dialog that opens on what the user writes. Repository, issue and model choices are secondary.

R7. **Constraints carried forward.** Every child must:
- keep the current Apple HIG look in light and dark (system font, grouped surfaces, colour only for status or the primary action);
- add no front-end dependency or framework;
- keep the rule that the core never names a feature: each feature describes its own statuses and screens through hooks;
- keep accessibility: axe scans pass in light and dark, actions are real buttons or links, and everything can be reached by keyboard.

R8. **Judged on real data.** Each child must be judged on a real long ticket's data (#27 or one of similar size), not only on the e2e demo tickets. Its review states which ticket was used and what the user saw above the fold.

R9. **Live updates don't disturb the user.** A screen that updates during a live run must not collapse sections the user opened, lose their scroll position, or lose text they are typing.

R10. **Errors are readable.** When something fails, the Now screen says what failed in readable text and offers the available options (for example retry or cancel) as buttons, not tiny or raw text only.

R11. **Order.** The rules say that #67 (inbox) and #69 (Debug explorer) can be built first and independently. #68 and #70 may follow in any order.

R12. **The mock is not a source.** Agents can't open the claude.ai canvas mock. The rules state that each child issue's written description is the authority for its screen.

## Acceptance criteria
AC1. Given the repository after this ticket, when a reader opens the design notes, then there is one place that states R1–R12 and is linked from the design-notes index.

AC2. Given those rules, when checked against #67–#70, then each child issue can cite them: the four screens (Inbox, Now, History/Debug, new-ticket dialog) and their order (inbox and Debug first) are named.

AC3. Given the rules, the internals list in R3 names at least: model tier, branch name, session id, per-run cost, raw diff, tool calls, step dashes, relative time stamp.

AC4. Given the rules, they include a checklist that a child's spec or review can be checked against. It contains at least: what was removed (R5), which real ticket was used (R8), the primary action is visible without scrolling (R2), live updates keep open sections and scroll (R9), and axe passes in light and dark (R7).

AC5. Given this ticket's change, when the app and the e2e suite run, then the UI behaves exactly as before and all existing tests, including the axe scans, pass.

## Non-goals
- Building any screen: the inbox (#67), the per-state screens (#68), the Debug explorer (#69) and the new-ticket dialog (#70) are specified and built in their own tickets.
- Changes to backend behaviour or to how features register statuses or cards.
- Redesigning the visual tokens or look.
- Reproducing the claude.ai canvas mock.

## Open questions
None
