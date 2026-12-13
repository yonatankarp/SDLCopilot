# Plan: UI redesign: one screen per decision (brief)

| | |
|---|---|
| Ticket | `t-mxlh96zm-8818` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Write down the shared UI-redesign rules (spec R1–R12) as design note step 11, link it from the design-notes roadmap, and add a docs test that keeps the note complete. No UI or backend code changes.

## Changes

1. **Add `docs/design-notes/steps/11-ui-redesign.md`**, in the style of `10-design-critique.md`: plain prose, short sentences, no emoji. Use exactly these sections in this order:
   - `# Step 11: UI redesign rules (one screen per decision)`, followed by one paragraph saying this note holds the shared rules for issues #66 (the brief), #67 (inbox), #68 (a screen per state), #69 (Debug explorer) and #70 (new-ticket dialog). Each child's spec and plan cites it.
   - `## Why`: the brief's measured problems in 4–5 bullets: #27's drawer has about 300 cards; Approve sits below 40 acceptance criteria; there are six columns, four of them usually empty; Debug runs and tool calls are tied only by clock time; every fix so far added things (step 10, PR #45).
   - `## Rules`: one paragraph per rule, each starting with a bold label exactly `**R1. Three questions.**` through `**R12. The mock is not a source.**`, using the spec's labels: R2 One action per decision, R3 Internals on request only, R4 No repetition, R5 Remove before adding, R6 Information layout, R7 Constraints carried forward, R8 Judged on real data, R9 Live updates don't disturb the user, R10 Errors are readable, R11 Order. Each paragraph restates the spec's requirement. The required wording:
     - R1 names the three questions exactly: "what needs me", "what do I decide", "is the rest moving". An element that answers none of them goes to Debug, goes into a folded details line, or is removed.
     - R2 says the primary action is visible without scrolling, and that Cancel is never more prominent than the primary action.
     - R3 refers to the list under `## Internals`.
     - R7 names `public/css/core/base.css`, says "light and dark", says "no front-end dependency or framework", gives the hook rule ("the core never names a feature") and covers the axe scans.
     - R9 says "open sections", "scroll position" and "text being typed" are kept.
     - R11 says #67 and #69 come first and are independent, and #68 and #70 follow in any order.
     - R12 says the claude.ai canvas mock can't be opened by agents, so each child issue's written description is the authority.
   - `## Target layout` (R6) has three bullets:
     - Inbox, in the order `Needs you → Working on it → On GitHub → Done` with Done collapsed, replacing the board (#67).
     - Per ticket, the tabs `Now`, `History` (the log without tool calls) and `Debug` (a run explorer with retro numbers: where the time went, why it asked, what each phase cost) (#68, #69).
     - A new-ticket dialog that opens on what the user writes; repository, issue and model choices are secondary (#70).
   - `## Internals`: a bullet list of exactly: model tier, branch name, session id, per-run cost, raw diff, tool calls, step dashes, relative time stamp ("now"). Then one sentence: these appear only in Debug or behind a folded details control.
   - `## Checklist for each child issue`: Markdown task items (`- [ ] `), one per line:
     - `- [ ] What this change removed or folded from today's UI (R5)`
     - `- [ ] Which real ticket's data it was judged on (#27 or similar size), and what was above the fold (R8)`
     - `- [ ] The primary action is visible without scrolling; Cancel is not more prominent (R2)`
     - `- [ ] No internal from the Internals list shows by default (R3)`
     - `- [ ] Nothing is repeated on one screen (R4)`
     - `- [ ] Live updates keep open sections, scroll position and typed text (R9)`
     - `- [ ] Errors say what failed and offer the options as buttons (R10)`
     - `- [ ] axe passes in light and dark; actions are real buttons or links; keyboard reachable (R7)`
     - `- [ ] No new front-end dependency; the core still names no feature (R7)`
   - `## Left out`: no screen is built in this step. The screens are specified and built in #67–#70. No backend or token changes.

2. **Edit `docs/design-notes/README.md`**: add a roadmap row after row 10:
   `| [11](steps/11-ui-redesign.md) | UI redesign | Shared rules for the redesign: every screen answers what needs me, what do I decide, is the rest moving; internals on request only; remove before adding. Screens are built in #67–#70 | ✅ rules |`

3. **Edit `test/docs/docs.test.ts`**: add one test after "design notes keep every step and lesson":
   `test("the UI redesign rules cover every shared requirement", ...)`. It reads `docs/design-notes/steps/11-ui-redesign.md` with the existing `read` helper and asserts:
   - the index `docs/design-notes/README.md` includes `](steps/11-ui-redesign.md)` (AC1);
   - for n = 1..12, the note includes `**R${n}. `, and each index is greater than the previous one, so the rules appear in order (AC1);
   - it includes each of `Inbox`, `Now`, `History`, `Debug`, `new-ticket dialog`, `#67`, `#68`, `#69`, `#70` and `Needs you → Working on it → On GitHub → Done` (AC2);
   - lowercased, it includes each of `model tier`, `branch name`, `session id`, `per-run cost`, `raw diff`, `tool calls`, `step dashes`, `relative time stamp` (AC3);
   - the text after `## Checklist for each child issue` (up to the next `\n## `) has at least 5 lines starting with `- [ ] `. Lowercased, that section includes `removed`, `real ticket`, `without scrolling`, `scroll position`, `axe` and `light and dark` (AC4).

## Verification
- `npm run check && npm test` passes. This includes the new docs test and the existing link checker, which proves the new roadmap link and every link in the new note resolve.
- AC1: the new test's index-link and R1..R12 order assertions.
- AC2: the new test's screen names, child-issue numbers and Inbox order assertions.
- AC3: the new test's internals-list assertions.
- AC4: the new test's checklist-section assertions.
- AC5: the diff touches only `docs/design-notes/` and `test/docs/docs.test.ts`. Check with `git diff --stat main`: nothing under `public/` or `src/`. The full `npm test` suite passes. `npm run e2e`, which includes the axe scans in light and dark, is unchanged and runs in CI and locally; it is not in the check command because the sandbox has no Playwright browser.

## Risks and open questions
- The roadmap status for step 11 is written as "✅ rules" because the rules are done but the screens are not. The reviewer may prefer another marker.
- The test pins exact phrases (for example the Inbox order with `→`). Child issues that later reword the note must keep these phrases or update the test.

## Plan check: passed, approved without you

The plan can be built as written. It is a docs-only change: a new step-11 note, a new row in the design-notes roadmap, and one docs test. The test reuses the existing `read` helper and the existing relative-link checker in test/docs/docs.test.ts. Every file and path the plan relies on exists, and `npm test` (`node --test "test/**/*.test.ts"`) will run the new test.

- ✓ **AC1**: Step 1 creates docs/design-notes/steps/11-ui-redesign.md with bold labels **R1.** to **R12.** in order. Step 2 adds the roadmap row with the link. The new docs test checks that README.md includes `](steps/11-ui-redesign.md)` and that the R1..R12 labels appear in increasing order. `**R1. ` can't match `**R10.`, so the order check holds. The existing link checker also confirms the new link resolves.
- ✓ **AC2**: The note's Target layout section and the R11 paragraph name Inbox, Now, History, Debug, the new-ticket dialog, #67–#70 and the build order. The test asserts each of these strings, plus the full Inbox order string.
- ✓ **AC3**: The `## Internals` section lists all eight items. The test lowercases the note and asserts each one: model tier, branch name, session id, per-run cost, raw diff, tool calls, step dashes, relative time stamp.
- ✓ **AC4**: The `## Checklist for each child issue` section has nine `- [ ] ` items. The test takes the text between that heading and the next `## ` heading, checks there are at least 5 task lines, and checks it contains removed, real ticket, without scrolling, scroll position, axe, and light and dark. The planned item wording contains all of these.
- ✓ **AC5**: Only docs/design-notes/ and test/docs/docs.test.ts change, which `git diff --stat main` confirms (nothing under public/ or src/). The full `npm run check && npm test` suite runs. The plan says e2e/axe can't run in the sandbox because there is no Playwright browser, so those scans run in CI and locally instead. That is reasonable since no UI code changes.
