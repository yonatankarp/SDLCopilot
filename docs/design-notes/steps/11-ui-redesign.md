# Step 11: UI redesign rules (one screen per decision)

This note holds the shared rules for issues #66 (the brief), #67 (inbox), #68 (a screen per state), #69 (Debug explorer) and #70 (new-ticket dialog). Each child's spec and plan cites it.

## Why

- The drawer of #27 has about 300 cards. The one that needs the user is buried among them.
- Approve sits below 40 acceptance criteria, so the user must scroll to find the button.
- The board has six columns, and four of them are usually empty.
- Debug runs and tool calls are tied together only by clock time.
- Every fix so far added things (step 10, PR #45). None of them removed anything.

## Rules

**R1. Three questions.** Every screen exists to answer one or more of: "what needs me", "what do I decide", "is the rest moving". An element that answers none of them goes to Debug, goes into a folded details line, or is removed.

**R2. One action per decision.** Wherever the user must act, the screen says in plain words what to do and offers the primary action as one clearly visible button. On long content, such as a spec with 40 acceptance criteria, the primary action is visible without scrolling. Cancel and other destructive actions are never more prominent than the primary action.

**R3. Internals on request only.** The items listed under `## Internals` are not shown by default on the inbox, on rows, in the ticket header or on per-state screens.

**R4. No repetition.** A piece of information, such as "needs you" or the approved spec, appears only once on a given screen. A row must not repeat what its section heading already says.

**R5. Remove before adding.** Each child issue's spec lists what it removes from today's UI along with what it adds. A child that adds a visible element without removing or folding something else must justify this in its spec.

**R6. Information layout.** The children build towards the structure under `## Target layout`.

**R7. Constraints carried forward.** Every child keeps the current Apple HIG look in light and dark, as defined in `public/css/core/base.css`: system font, grouped surfaces, colour only for status or the primary action. It adds no front-end dependency or framework. It keeps the hook rule: the core never names a feature, and each feature describes its own statuses and screens through hooks. It keeps accessibility: the axe scans pass in light and dark, actions are real buttons or links, and everything can be reached by keyboard.

**R8. Judged on real data.** Each child is judged on the data of a real long ticket (#27 or one of similar size), not only on the e2e demo tickets. Its review states which ticket was used and what the user saw above the fold.

**R9. Live updates don't disturb the user.** A screen that updates during a live run keeps the open sections open, keeps the scroll position and keeps the text being typed.

**R10. Errors are readable.** When something fails, the Now screen says in readable text what failed and offers the available options, for example retry or cancel, as buttons. Tiny or raw text alone is not enough.

**R11. Order.** #67 (inbox) and #69 (Debug explorer) come first and are independent of each other. #68 and #70 follow in any order.

**R12. The mock is not a source.** Agents can't open the claude.ai canvas mock. The written description of each child issue is the authority for its screen.

## Target layout

- Inbox, in the order Needs you → Working on it → On GitHub → Done, with Done collapsed. It replaces the board (#67).
- Per ticket, three tabs: Now (the screen for the current state), History (the log without tool calls) and Debug (a run explorer with retro numbers: where the time went, why it asked, what each phase cost) (#68, #69).
- A new-ticket dialog that opens on what the user writes. Repository, issue and model choices are secondary (#70).

## Internals

- model tier
- branch name
- session id
- per-run cost
- raw diff
- tool calls
- step dashes
- relative time stamp ("now")

These appear only in Debug or behind a folded details control.

## Checklist for each child issue

- [ ] What this change removed or folded from today's UI (R5)
- [ ] Which real ticket's data it was judged on (#27 or similar size), and what was above the fold (R8)
- [ ] The primary action is visible without scrolling; Cancel is not more prominent (R2)
- [ ] No internal from the Internals list shows by default (R3)
- [ ] Nothing is repeated on one screen (R4)
- [ ] Live updates keep open sections, scroll position and typed text (R9)
- [ ] Errors say what failed and offer the options as buttons (R10)
- [ ] axe passes in light and dark; actions are real buttons or links; keyboard reachable (R7)
- [ ] No new front-end dependency; the core still names no feature (R7)

## Left out

No screen is built in this step. The screens are specified and built in #67–#70. No backend or token changes.
