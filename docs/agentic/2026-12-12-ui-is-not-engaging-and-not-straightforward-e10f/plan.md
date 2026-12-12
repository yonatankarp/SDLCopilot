# Plan: UI is not engaging and not straightforward

| | |
|---|---|
| Ticket | `t-mxkwetx2-e10f` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Change the board's columns to Queued, Running, Needs you, In review, Done, Stopped. A built-but-unmerged ticket shows as "Ready to merge" in Needs you, an open PR shows in In review, and Done holds only merged tickets. Every card also says who acts next. Small fixes for clarity, motion and the "no AI slop" rules go in too. The critique behind all of it is recorded in a design note.

## Changes

1. **`src/core/statuses.ts`**: `COLUMNS = ["Queued", "Running", "Needs you", "In review", "Done", "Stopped"] as const`. Nothing else changes; core `done` stays as it is.

2. **`src/features/ship/index.ts`**: in `statuses`:
   - `done: { column: "Needs you", label: "Ready to merge", step: "ship", shippable: true }`. The runner merges this over core's `done`, which keeps the core feature-agnostic.
   - `pr_open: status("In review", "PR open", "success", { step: "ship", followUp: true })`.
   - All other entries are unchanged.

3. **`src/features/issues/index.ts`**: `labelFor` gets `if (status === "done") return "agent: shipping";` before the `column === "Needs you"` line. Without it, moving `done` would change the GitHub issue label from "agent: shipping" to "agent: needs you", which would break R20 and the existing ship test (ship.test.ts:263).

4. **`public/css/core/board.css`**: `.lane-row` gets `grid-template-columns: repeat(6, minmax(216px, 1fr))`.

5. **`public/js/core/board.js`**:
   - Add `export function nextActor(t)`, which returns a string from `status(t).column`:
     - "Needs you" → `"Next: you"`
     - "Queued" / "Running" → `"Next: the lab"`
     - "In review" → `"Next: GitHub review"`
     - otherwise `""`
   - In `card(t)`, after the title, add `el("div", { className: "next" }, nextActor(t))` when it isn't empty. The pill already holds the action (e.g. "Approve spec", "Ready to merge").
   - Keep `colClass` as it is (only Needs you is highlighted).

6. **`public/js/core/drawer.js`**:
   - In the header render (line 58), add `el("span", { className: "next" }, nextActor(t))` after the pill when it isn't empty. Import `nextActor` from board.js; board.js already imports drawer.js, and ES module cycles are fine here because both are only used at call time.
   - In `renderConversation`, the hint block (line 90) changes. When `status(t).shippable && !status(t).cancellable` (the "Ready to merge" case), the hint is `<strong>Ready to merge</strong> · check Changes, then use the button above, or reply below to ask for more.` Otherwise the hint keeps today's text.

7. **`public/js/core/notify.js`**:
   - Move the notification into `function show(t, open)`.
   - Add `const SETTLE_MS = 5000`.
   - In `notifyIfWaiting`, keep the existing early returns. Then, if `t.status === "done"`, run `setTimeout(() => { const now = state.tickets.get(t.id); if (needsYou(now) && document.hidden) show(now, open); }, SETTLE_MS)` and return. Otherwise call `show(t, open)`.
   - This covers R11: a GitHub ticket's `done` turns into `shipping` at once, so no notification fires. `updateTitle` is unchanged; it counts by column, so it includes Ready to merge and not In review (R12).

8. **`public/index.html`**: the button text changes from `＋ New ticket` to `New ticket`. A full-width glyph used as an icon breaks the no-emoji/no-decoration rule.

9. **`public/css/core/base.css`**:
   - Add `.next { font-size: var(--text-12); color: var(--label-secondary); }`. Use whatever the existing token names are for the 12px size and secondary label.
   - Add a global reduced-motion block: `@media (prefers-reduced-motion: reduce) { *, *::before, *::after { animation-duration: 0s !important; animation-iteration-count: 1 !important; transition-duration: 0s !important; scroll-behavior: auto !important; } }`.
   - If step 10's test finds raw colours in any other stylesheet, add matching tokens here for both light and dark, and replace the raw values with them.

10. **`test/core/statuses.test.ts`** (new):
    - "the board has six columns in order": `COLUMNS` deep-equals the six names.
    - "core done stays in Done without ship": `CORE_STATUSES.done.column === "Done"`.

11. **`test/features/issues/issues.test.ts`**: add `assert.equal(at("done", "build", status("Needs you", "Ready to merge", "success", { step: "ship" })), "agent: shipping")`. Change the existing `pr_open` line to `status("In review", …)`.

12. **`test/core/ui-style.test.ts`** (new; reads files with `node:fs`):
    - "feature and core stylesheets use tokens, not raw colours": every `public/css/**/*.css` except `core/base.css` has no match for `/#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i`.
    - "no decorative gradients or glows": no `gradient(` anywhere in `public/css`, and no `text-shadow`.
    - "no emoji in the page chrome": `public/index.html` and `public/js/**/*.js` have no match for `/\p{Emoji_Presentation}|＋/u`.
    - "no remote assets": `index.html` has no `(src|href)="https?:` and the CSS has no `url(http` or `@import`.

13. **`test/e2e/lab.spec.ts`**:
    - In the first test, after "PR open": `await expect(page.getByRole("region", { name: "demo" }).getByRole("group", { name: /^In review: / })).toContainText(title)`. Also check that `page.locator(".board-head h2")` text matches the six names in order, using `toHaveText([/^Queued/, /^Running/, /^Needs you/, /^In review/, /^Done/, /^Stopped/])`.
    - In the Cancel test, after the Needs-you group check, add `await expect(card(page, title)).toContainText("Next: you")`.
    - In the accessibility test, after the light scans, run `await page.emulateMedia({ colorScheme: "dark" })` and repeat the `#board` and `#drawer` scans, expecting `[]`.

14. **`docs/design-notes/steps/10-design-critique.md`** (new), in the 06e note's style:
    - **Principles:** the HIG points from 06e plus the no-slop list from spec R2.
    - **Findings table:** area | problem | why it matters | severity | outcome. Rows:
      - H1 board: Done mixes merged, awaiting merge and open PR. Fixed: six columns.
      - H2 board/drawer: who acts next is unclear. Fixed: "Next: …" line.
      - H3 drawer: the Ready-to-merge hint says to cancel a ticket that can't be cancelled. Fixed: new hint.
      - M1 header: "＋" glyph icon. Fixed.
      - M2 all: no reduced-motion handling. Fixed.
      - M3 a11y: dark theme not contrast-tested. Fixed: dark axe scan.
      - M4 dialog: the models section is dense. Deferred: it works, and reshaping it is a separate ticket.
      - L1 board: the lane "needs you" badge repeats the column highlight. Deferred: useful when a lane is folded.
      - L2 gate/review/ship cards: coloured-edge cards for every result. Deferred: they follow tokens; reconsider with more usage.
    - **Before/after** list and a short "why".
    - Add a row to the `docs/design-notes/README.md` table.

15. **`docs/guide/board.md`**: the Columns bullet lists the six columns with one line each. Needs you: you act, including "Ready to merge" for a local merge. In review: PR open on GitHub. Done: merged only. Also mention the "Next: …" line on cards. Search `docs/guide` (`shipping.md`, `github-issues.md`) for "Done column" and fix any statement that PR open is in Done. In `README.md`, change the alt text to "…tickets in Needs you and In review…".

## Verification
- `npm run check && npm test` covers the unit tests and types. `npm run e2e` runs locally (it needs Playwright browsers).
- AC1: review the design note; every row has a severity and an outcome, and no H row is deferred.
- AC2: the e2e board-head assertion, and the `COLUMNS` unit test.
- AC3: manual. Use a local-only repo (no GitHub origin), finish a ticket, and check: the card is in Needs you as "Ready to merge" with "Next: you", the tab title counts it, and the Merge button works. The issues and ship unit tests prove server labels didn't change.
- AC4: the e2e In review group check. The title count follows the column rule in `updateTitle`.
- AC5: by the status table (merged → Done; pr_closed, failed, interrupted, cancelled → Stopped). The existing Cancel e2e shows "Cancelled".
- AC6: the `notifyIfWaiting` settle delay. Check manually by shipping a GitHub-repo ticket with the tab in the background: no notification. The existing ship test proves `shipping` is set synchronously after `done`.
- AC7: the ship_failed and pr_needs_you entries are unchanged and still Needs you.
- AC8: the e2e lane-scoped group check, plus a manual filter check that In review shows "Nothing here" for an empty repo.
- AC9: the e2e "Next: you" check, plus a manual look at one card per column.
- AC10: the existing e2e flows (create, approve, answer, follow-up, cancel, Changes, Debug, PR). Then a manual keyboard-only walkthrough of the spec's 11 steps, checking focus is visible.
- AC11: the axe scans in light and dark.
- AC12: `ui-style.test.ts`, the token, gradient and emoji tests.
- AC13: the reduced-motion block. Check manually with System Settings → Reduce motion.
- AC14: `ui-style.test.ts` "no remote assets", plus loading the page with Wi-Fi off.
- AC15: the diff shows only the status table edits plus the one `labelFor` guard; `npm test` passes.
- AC16: review `docs/guide/board.md`.

## Risks and open questions
- **One server line beyond the status table:** the `labelFor` guard for `done`. Without it, a GitHub issue's label would briefly switch to "agent: needs you" when a ticket finishes, which is a server behaviour change that R20 forbids. Please confirm this guard is acceptable.
- **Brief title count:** a GitHub ticket is counted in the tab title for a moment while it is `done`, before `shipping`. This is allowed by R11 ("once its shipping has started"). Notifications wait 5s, so a Ready-to-merge notification arrives 5s late.
- **Raw colours elsewhere:** `ui-style.test.ts` may find raw colours in existing feature CSS. The builder must move each one to a base.css token, defined for both light and dark.
- **Screenshots:** `docs/images/board.png` still shows the old columns; regenerate it with `npm run screenshots` if the browsers are available.
- `checkCommand` leaves out e2e because the sandbox may not have Playwright browsers.

## Plan check: handed to you

The plan is mostly sound, but it can't be built as is. It depends on a "Nothing here" empty state that doesn't exist in the current code. It makes a server change outside the status table and only asks for confirmation that nobody will give. AC9 is only partly covered, because cards in Done and Stopped get no next-actor text. Several criteria (AC3, AC6, AC8, AC10) rely only on manual checks, and the check command doesn't run them.

- ✓ **AC1**: Step 14 writes docs/design-notes/steps/10-design-critique.md with the HIG principles, the R2 no-slop list and a findings table (area, problem, why, severity, outcome) covering the board, drawer, dialog and gate/review/ship cards. No high finding is deferred. It also adds a README row. The check is a manual review of the note.
- ✓ **AC2**: Step 1 changes COLUMNS to six and step 4 sets a 6-column grid. The new statuses.test.ts asserts the order, and the e2e board-head toHaveText checks the six headings (each h2 includes its count).
- ✓ **AC3**: Step 2 merges done → {column: 'Needs you', label: 'Ready to merge'} over the core entry (runner.ts:133 spreads it, so this works). updateTitle counts by column. The merge button is unchanged. The check is manual only: no automated test asserts that the ship table puts done in Needs you as 'Ready to merge', and the e2e repo has a GitHub origin.
- ✓ **AC4**: Step 2 sets pr_open to 'In review', checked by the e2e lane group /^In review: /. pr_open isn't in Needs you, so updateTitle and notifyIfWaiting skip it.
- ✓ **AC5**: merged stays in Done, and pr_closed, failed, interrupted and cancelled stay in Stopped; the status table does this unchanged. The existing Cancel e2e shows 'Cancelled'. No new test is needed.
- ✓ **AC6**: Step 7 waits 5s (SETTLE_MS) and re-checks before notifying for 'done'. afterDone sets 'shipping' synchronously (ship.ts:297-300, ship.test.ts:114), so a GitHub ticket is no longer in Needs you when the check runs. The check is manual only.
- ✓ **AC7**: ship_failed and pr_needs_you stay in Needs you and are unchanged; the notify and title logic counts by column.
- ✗ **AC8**: Counts and filtering use the existing per-column code, which picks up In review automatically. But no 'Nothing here' empty state exists in the current code: there is no such string or CSS content in public/. The plan adds none, yet its manual check expects In review to show 'Nothing here'. That part of AC8 (and R13) fails.
- ✗ **AC9**: Step 5 adds nextActor: 'Next: you', 'Next: the lab' or 'Next: GitHub review'. The pill gives the state and the action. But nextActor returns '' for Done and Stopped, so cards there (e.g. Failed or Interrupted, where only the user can restart with a follow-up) don't say who acts next. AC9 requires this for any card in any column. The e2e check covers only one Needs-you card.
- ✓ **AC10**: The existing e2e flows cover most steps with the mouse. Adding a repo from GitHub and the keyboard-only run with visible focus are a manual walkthrough only. The plan doesn't change any controls.
- ✓ **AC11**: Step 13 adds dark-theme axe scans of #board and #drawer to the existing light scans. The new .next style uses the existing secondary label token (--label-2, about 5:1 on white). This doesn't check every status style, only what is on the board at scan time.
- ✓ **AC12**: Step 12 adds ui-style.test.ts: no raw colours outside base.css, no gradient( or text-shadow, and no Emoji_Presentation or '＋' in index.html and JS. Step 8 removes '＋'. The builder must move the existing raw colours to tokens: board.css #fff and rgb(), drawer.css rgb(), tickets.css rgb(). Gap: the CSS `content: "⚠"` in tickets.css:27 is not scanned.
- ✓ **AC13**: Step 9 adds a global prefers-reduced-motion block. The check is manual, with the OS setting.
- ✓ **AC14**: The 'no remote assets' test in ui-style.test.ts scans index.html src/href and CSS url(http)/@import, plus a manual offline load.
- ✗ **AC15**: The only test edit is to the pr_open line in issues.test.ts, which asserts the old column, so that part is allowed. But step 3 adds a server change outside the status table (a labelFor guard in src/features/issues/index.ts). AC15 limits server changes to column and label entries, and the plan only asks for confirmation that nobody will give.
- ✓ **AC16**: Step 15 updates docs/guide/board.md with the six columns, a one-line meaning for each, and 'Ready to merge'. It also fixes the shipping and github-issues mentions and the README alt text. The check is a manual review.

### Problems

- AC8/R13: the plan assumes a 'Nothing here' empty state for columns. None exists in public/ (no string, no CSS content rule; board.js renders empty groups). The plan must add one per column cell (and keep the group's accessible name correct), or AC8 can't pass.
- AC9/R14: nextActor returns '' for Done and Stopped, so cards there don't say who acts next. The spec requires this for any card in any column; for example Failed or Interrupted could read 'Next: you (follow up to retry)' and Merged 'No action needed'.
- Spec conflict not resolved: step 3 changes labelFor in src/features/issues/index.ts. This is server code outside the status table, which AC15/R20 rule out. The plan leaves it as an open question for confirmation, but nobody will review it. The guard is needed to keep issue labels unchanged (ship.test.ts:263), so the build will knowingly break AC15's wording.
- Weak automated coverage for the core change: nothing in `npm run check && npm test` asserts that the ship feature's merged status table has done → Needs you/'Ready to merge' and pr_open → In review. The new issues.test line builds its own StatusInfo, and the e2e repo is GitHub-backed. A unit test over the real ship statuses (e.g. via the lab's merged statuses) would pin AC3 and AC4.
- Edge case: a GitHub-repo ticket that ends 'done' with an empty diff never auto-ships (afterDone returns early). It will now show as 'Ready to merge' in Needs you, add to the title count and notify after 5s, but merging fails with 'nothing to ship'. This is a misleading alert that R11/R14 aim to avoid.
- AC12 emoji check scans only index.html and JS. tickets.css:27 uses `content: "⚠"` as an icon in the UI chrome, which the test doesn't catch and the critique doesn't record.
- The check command leaves out e2e, so the AC2, AC4 and AC11 assertions added to lab.spec.ts aren't run by the command that judges the build.
