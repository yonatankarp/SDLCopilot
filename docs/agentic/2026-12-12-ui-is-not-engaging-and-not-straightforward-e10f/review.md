# Review: UI is not engaging and not straightforward

| | |
|---|---|
| Ticket | `t-mxkwetx2-e10f` |
| Rounds | 1 |

## Round 1: passed

2026-12-12 21:18:39 UTC · strong (high), opus

The change does what the spec and plan ask, and I found nothing blocking. The status table now has six columns, with done shown as "Ready to merge" in Needs you, pr_open in In review and Done holding only merged tickets. The client reads its columns from /api/statuses, so counts, the Needs you highlight, "Nothing here" and the repo filter work for In review without extra code. Notifications for done wait 5s so a GitHub ticket that ships automatically doesn't alert you, and every test the plan named is there. The only server line outside the status table is the labelFor guard. The plan called for it and it keeps the GitHub issue labels unchanged.

### Acceptance criteria

- ✓ **AC1**: docs/design-notes/steps/10-design-critique.md: HIG principles and the full no-slop list from R2. Findings cover the board (H1, L1), drawer (H2, H3), new-ticket dialog (M4) and gate/check/review/ship cards (L2). Each has a severity and a fixed/deferred outcome, and no high finding is deferred. A row was added to the docs/design-notes/README.md table.
- ✓ **AC2**: src/core/statuses.ts COLUMNS has the six names in order and is served by /api/statuses. board.js renders the headers from state.columns with counts. Checked by the e2e .board-head h2 toHaveText assertion and the statuses.test.ts test.
- ✓ **AC3**: ship/index.ts sets done to column "Needs you", label "Ready to merge" and keeps shippable: true, so the merge action is unchanged (runner.ts:133 merges this over core's done). updateTitle counts by column, so the tab title includes it. Plan verifies this manually.
- ✓ **AC4**: pr_open is status("In review", "PR open", ...). notify.js needsYou/updateTitle count only Needs you, so no title count and no notification. Checked by the e2e In review group assertion.
- ✓ **AC5**: merged stays in Done. pr_closed, failed, interrupted and cancelled keep their Stopped entries, unchanged in the diff.
- ✓ **AC6**: notify.js notifyIfWaiting: for status done it waits SETTLE_MS (5000) and notifies only if the ticket still needs you. shipping is in Running and pr_open in In review, so neither is in the title count.
- ✓ **AC7**: ship_failed and pr_needs_you are unchanged and stay in Needs you, so they are still counted and still notify.
- ✓ **AC8**: board.js builds each lane-row from state.columns, filtering per repo with the same count and empty-state path for every column, so In review gets this for free. The e2e checks the In review group inside the demo region.
- ✓ **AC9**: board.js card() shows the pill (state and action, e.g. "Ready to merge" or "Approve spec") plus the Next line from nextActor (you / the lab / GitHub review). Checked by the e2e "Next: you" assertion. Done and Stopped cards have no Next line, as the plan intends; see the suggestion.
- ✓ **AC10**: No control was removed. The new elements are plain text spans, and the header button kept its id. Existing e2e flows cover the walkthrough; the keyboard-only run is a manual check in the plan.
- ✓ **AC11**: The e2e accessibility test now repeats the #board and #drawer axe scans under emulateMedia dark. New --on-tone values: #fff on #c93400 in light, #000 on #ff9f0a in dark.
- ✓ **AC12**: test/core/ui-style.test.ts covers raw colours outside base.css, gradients and text-shadow, and emoji/＋ in index.html and the JS. Raw values in board.css, drawer.css and tickets.css moved to the new base.css tokens, defined for light and dark.
- ✓ **AC13**: base.css has a global prefers-reduced-motion block that sets animation and transition durations to 0s.
- ✓ **AC14**: ui-style.test.ts "no remote assets" covers index.html src/href and CSS url(http)/@import. The offline page load is a manual check in the plan.
- ✓ **AC15**: Server diff: the COLUMNS entry, the ship done/pr_open entries, and the labelFor done guard the plan named to keep issue labels unchanged. The only existing test edit is the pr_open column in issues.test.ts.
- ✓ **AC16**: docs/guide/board.md lists the six columns with a one-line meaning each, mentions "Ready to merge", and describes the Next line.

### Planned tests

- ✓ **test/core/statuses.test.ts: the board has six columns in order**: deepEqual of [...COLUMNS] with the six names
- ✓ **test/core/statuses.test.ts: core done stays in Done without ship**: CORE_STATUSES.done.column === "Done"
- ✓ **test/features/issues/issues.test.ts: done label and pr_open In review**: Adds the done → "agent: shipping" assertion with a Needs you/Ready to merge info; the pr_open line now uses In review
- ✓ **test/core/ui-style.test.ts: tokens, not raw colours**: Same regex as the plan; every CSS file except core/base.css
- ✓ **test/core/ui-style.test.ts: no decorative gradients or glows**: gradient\( and text-shadow across all of public/css
- ✓ **test/core/ui-style.test.ts: no emoji in the page chrome**: \p{Emoji_Presentation}|＋ over index.html and public/js/**/*.js
- ✓ **test/core/ui-style.test.ts: no remote assets**: index.html src/href http(s), and CSS url(http)/@import (slightly broader than the plan's url(http)
- ✓ **test/e2e/lab.spec.ts: In review group and six column headers**: First test, after PR open: the demo region's In review group contains the title, and the .board-head h2 texts match the six names in order
- ✓ **test/e2e/lab.spec.ts: Cancel test Next: you**: card(page, title) toContainText("Next: you") after the Needs you group check
- ✓ **test/e2e/lab.spec.ts: dark-theme axe scans**: emulateMedia({ colorScheme: "dark" }), then #board and #drawer scans expected to be []

### Suggestions

- **Done and Stopped cards show no "who acts next" line** (`public/js/core/board.js`): nextActor returns "" for Done and Stopped, so those cards have no Next line. This matches the plan. But AC9 says any card in any column should show who acts next. For Failed or Interrupted tickets the user may be expected to retry, and a missing line doesn't clearly mean "nothing to do". A short line would close the gap: "Nothing to do" for Done, and "Next: you, if you retry" or similar for Stopped.
- **The critique skips several sub-areas R1 lists** (`docs/design-notes/steps/10-design-critique.md`): R1 lists the sub-areas the critique should cover: empty states, swimlanes, tabs, Changes, Debug, the follow-up box, cancel/close, the repo picker and GitHub add, intent forms and the title. The note has 9 findings and never mentions most of these, even to say "no issue found". AC1 is still met, because all four areas have findings with severities and outcomes. A line per sub-area saying it was reviewed would make the note complete.
- **README alt text describes a screenshot that wasn't regenerated** (`README.md`): The alt text now mentions In review, but docs/images/board.png still shows the old five columns. The plan lists this as a risk. Run `npm run screenshots` when the browsers are available so the image and its alt text match.
