# Plan: UI: the inbox replaces the board

| | |
|---|---|
| Ticket | `t-mxlh9gwg-f70c` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
Replace the six-column, per-repo kanban board with a single-column inbox: Needs you, Working on it, On GitHub, Done this week. Each status gets its wording (line, button, phase) from the feature that owns it, through a new server-side `summary` hook. The server also records when each ticket entered its current status and how much was spent today.

## Changes

### Server

1. **`src/core/store.ts`**
   - Add `statusSince: number` to `Ticket`. This is when the ticket entered its current status.
   - In both `getTicket` and `listTickets`, select `*, (SELECT MAX(ts) FROM status_log s WHERE s.ticket_id = tickets.id) AS status_since`. `toTicket` sets `statusSince: r.status_since ?? r.created_at`. The fallback covers tickets from before step 06 (R6).
   - Change `createTicket(t)` to take `Omit<Ticket, "statusSince">`. Any `const x: Ticket = {...}` literal elsewhere that tsc then flags gets `statusSince: createdAt`.
   - Add MIGRATIONS entry 8: `CREATE TABLE cost_log (ticket_id TEXT NOT NULL, usd REAL NOT NULL, ts INTEGER NOT NULL); CREATE INDEX cost_log_ts ON cost_log (ts);`.
   - In `updateTicket`, read `const before = this.getTicket(id)` once and use it for the existing status-log check too. If `patch.costUsd !== undefined && before`, compute `delta = patch.costUsd - before.costUsd`. When `delta > 0`, run `INSERT INTO cost_log VALUES (id, delta, Date.now())`.
   - Add a new method `spentSince(ts: number): number`, which returns `SELECT COALESCE(SUM(usd),0) FROM cost_log WHERE ts >= ?`.

2. **`src/core/statuses.ts`**
   - Add `export interface Summary { line?: string; action?: string; tab?: string; phase?: string }`, with docs:
     - `line`: what's waiting (Needs you) or the PR state (On GitHub).
     - `action`: the button label.
     - `tab`: the drawer tab the button opens; default is the conversation.
     - `phase`: the words shown in Working on it.
   - Add `export function coreSummary(t: { status: string; phase: string }): Summary | undefined`:
     - `needs_input` → `{ line: "a question is waiting for your answer", action: "Answer" }`
     - `queued` → `{ phase: "Queued · waiting to start" }`
     - `running` → `{ phase: \`Working on the ${t.phase}\` }`
     - anything else → `undefined`

3. **`src/core/feature.ts`**: add `summary?: (ticket: Ticket) => Summary | undefined;` to `Feature`, with the doc "Wording for the home screen, asked only for tickets in a status this feature registers."

4. **`src/core/runner.ts`**: change `view` to:
   ```
   const owner = features.find((f) => f.statuses?.[t.status]);
   return Object.assign({ ...t }, ...fields, { summary: (owner ? owner.summary?.(t) : coreSummary(t)) ?? null })
   ```
   Wrap the call in try/catch, so that a throwing summary gives `null` (R17). Events already use `view`, so live updates carry the summary (R21).

5. **`src/core/web/settings.ts`**: add `GET /api/spend`, which returns `{ usd: store.spentSince(since) }`.
   - `since` is the `since` query parameter as a number, 0 when invalid.
   - Read it the way existing routes read query params. Check `src/core/http.ts` for how a handler gets the URL. If handlers get only path params, use the path `/api/spend/:since` instead.

6. **Feature summaries**. Each one goes in that feature's `index.ts` as `summary: (t) => …` and uses `core.store.listItems(t.id)`.
   - **gates**
     - `spec_review` → `{ line: n ? \`the spec is ready: ${n} acceptance criteria\` : "the spec is ready", action: "Review spec" }`. `n` is the number of matches of `/^\s*(?:[-*]\s*)?\**AC\d+\b/gm` in the text of the last item with kind `"spec"`.
     - `plan_review` → `{ line: "the plan is ready", action: "Review plan" }`
     - `plan_checking` → `{ phase: "Checking the plan" }`
   - **checks**
     - `checks_failed`: take the trailing run of items with kind `"check"` and `meta.passed === false`, going back from the end and stopping at a passed check. `n` is its length. `same` is true when n ≥ 2 and the last two failures have identical `text`. Return `{ line: n > 1 ? \`checks failed ${n} times${same ? " on the same error" : ""}\` : "checks failed", action: "See what failed" }`.
     - `checking` → `{ phase: "Running checks" }`
   - **review**
     - `review_failed` → `{ line: "the review found problems", action: "See what failed" }`
     - `reviewing` → `{ phase: "Reviewing the change" }`
   - **ship**
     - `done` → `{ line: "the work is ready to merge", action: "Merge" }`
     - `ship_failed` → `{ line: "shipping failed", action: "See what failed" }`
     - `pr_needs_you` → `{ line: "the pull request needs you", action: "Open PR" }`
     - `pr_open` → `{ line: "PR open" }`. CI and review state aren't polled today, so they are left out (R9a).
     - `shipping` → `{ phase: "Shipping" }`

### Page

7. **`public/index.html`**
   - Header: `<h1>SDLCopilot</h1><div id="repo-filter" class="segmented" role="group" aria-label="Show tickets of"></div><span id="today" class="muted"></span><button class="primary" id="new-open">New ticket</button>`. This replaces the `<select>`.
   - `#board` stays.

8. **`public/js/core/state.js`**: add `spentToday: 0`.

9. **`public/js/core/board.js`**: rewrite it.

   Keep `pill`. Keep `allSteps` and `stepOf` as private helpers. Remove `steps`, `nextActor`, the folded lanes and `card`.

   **Helpers**
   - `ago(ts)` → `"just now"` (under 1 min), `"N min"`, `"N h"`, `"N d"` (R22).
   - `sectionOf(t)` maps `status(t).column` to a section:
     - `"Needs you"` → `"needs"`
     - `"Queued"` or `"Running"` → `"working"`
     - `"In review"` → `"github"`
     - `"Done"` → `"done"`
     - `"Stopped"` → `"stopped"`
   - `filterRepo()`: reads `localStorage["repo-filter"]` (`""` means All). Returns `""` if no ticket has that repo.
   - `weekStart()`: local Monday 00:00, via `d.setHours(0,0,0,0); d.setDate(d.getDate() - (d.getDay()+6)%7)`.
   - `midnight()`: today 00:00 local time.

   **Header**
   - `renderHeader()` fills `#repo-filter` with buttons: "All", then one per distinct `t.repo` across all tickets, sorted by `repoName`.
   - Each button has `aria-pressed` set to whether it's the current filter. A click stores the repo in localStorage and calls `renderBoard()`.
   - `#today` shows `${n} running · ${money(state.spentToday)} today`, where `n` counts tickets of every repo whose column is `"Running"`.

   **Rows**
   - `row(t, parts)` returns `<div class="row[ selected]">` containing:
     - `<span class="dot tone-X" aria-hidden>` (Needs you only)
     - `<button type="button" class="row-title">title</button>`
     - `<div class="line">`
     - optional extras
   - Clicking the row div calls `select(t.id)`. The title button is the keyboard target, so Enter opens the ticket.
   - The action button calls `stopPropagation()`, then `select(t.id, { decision: true, tab: t.summary?.tab })`.

   **Sections**
   Each section is `<section class="inbox-section" aria-label="<name>"><h2>name <span class="count …"></span></h2>…`.
   - **Needs you**: sorted by `statusSince` ascending.
     - The count gets `tone-danger` if any ticket in it has a danger tone, otherwise `tone-attention`.
     - Line: `[repoName, issue ? "#"+t.issue.number : null, t.summary?.line ?? status(t).label, "waiting " + ago(t.statusSince)].filter(Boolean).join(" · ")`.
     - Button: `t.summary?.action ?? "Open"`.
     - When empty: `<p class="calm">Nothing needs you</p>` and no count.
   - **Working on it**: sorted by `statusSince` ascending.
     - Line: repo name.
     - Phase text: `t.summary?.phase ?? status(t).label`. For non-Queued tickets, append `` ` · step ${i+1} of ${all.length}` `` from `stepOf`/`allSteps`.
     - `<progress class="thin" max=all.length value=i+1 aria-hidden="true">`.
     - Time: `ago(t.statusSince)`.
   - **On GitHub**: sorted by `statusSince` ascending.
     - PR number: `#N` from `t.prUrl` via `/\/pull\/(\d+)/`, left out if there's no match.
     - Line: `t.summary?.line ?? status(t).label`.
     - `opened ${ago(t.statusSince)}`.
   - **Done this week**: `done` and `stopped` tickets with `statusSince >= weekStart()`, sorted descending.
     - The heading count reads `N done` plus ` · ` and a `<button class="link">M stopped</button>` that toggles the module variable `showStopped`. The stopped part is left out when M is 0.
     - Chips are `<button class="chip[ stopped]">title <span class="cost">money</span></button>` and open the ticket.
     - Show the first 8 done chips unless `showAll`. Also show stopped chips when `showStopped || showAll`.
     - A `Show all`/`Show less` toggle appears when done > 8 or stopped > 0.

   **Rendering rules**
   - Working on it, On GitHub and Done this week are hidden when empty.
   - With zero tickets in total, only the empty message `No tickets yet. Start one with New ticket.` shows.
   - `renderBoard()` builds the header and sections, then calls `updateTitle()`.

   **Spend and refresh**
   - `loadSpend()` fetches `/api/spend?since=${midnight()}` into `state.spentToday`, then calls `renderHeader()`. Use a single in-flight guard, so overlapping calls don't stack.
   - `loadTickets()` also calls `loadSpend()`.
   - At module level: `setInterval(() => { renderBoard(); loadSpend(); }, 60_000)`.

10. **`public/js/core/events.js`**: on a ticket event, call `loadSpend()` after `renderBoard()`.

11. **`public/js/core/drawer.js`**
    - Drop `nextActor` from the import and from `d-sub`.
    - Change the signature to `select(id, { decision = false, tab } = {})`. After `renderItems()`:
      - If `tab` is set and registered, call `show(tab)`.
      - If `decision` is true, in a `requestAnimationFrame`, scroll the last `.decision` in the open panel (or the panel's last child) into view with `block: "center"`, and focus its first button, textarea or input.

12. **`public/js/features/tickets/repos.js`**: remove the `repo-filter` population (lines 14–17) and the `onchange` handler (line 60). Grep `public/` for other uses of `steps`, `nextActor`, `ago` or `repo-filter` and update them.

13. **`public/css/core/board.css`**: replace the lane and column rules with:
    - `#board { max-width: 920px; margin: 0 auto; display: grid; gap: var(--space-4) }`
    - `.row`, a grid with title, line and button
    - `.dot`, `.count.tone-*`, `progress.thin` (height 4px)
    - `.chips` (flex-wrap), `.chip`, `.chip.stopped` (muted, with a dashed border)
    - `.segmented button[aria-pressed=true]`, `.muted`, `.calm`, `.selected`

    Use only existing CSS variables and tone classes, so `test/core/ui-style.test.ts` passes.

### Tests

14. **`test/core/store.test.ts`**
    - `statusSince is when the current status began, and survives reopening the store`
    - `statusSince falls back to createdAt when the status log has no rows` (delete the rows through `store.db`)
    - `spentSince sums only cost increases at or after ts`

15. **`test/core/runner.test.ts`** (or `lab.test.ts`, wherever `view` is tested)
    - `view adds the owning feature's summary`
    - `view uses coreSummary for core statuses`
    - `summary is null when the owner has none or it throws`

16. **`test/features/gates/gates.test.ts`**: `spec_review summary counts the spec's acceptance criteria` (a spec with AC1–AC9 → "the spec is ready: 9 acceptance criteria", "Review spec").

17. **`test/features/checks/checks.test.ts`**: `checks_failed summary counts consecutive failures and detects the same error` (3 identical failures → "checks failed 3 times on the same error"; 1 failure → "checks failed").

18. **`test/e2e/lab.spec.ts`**
    - The `card` helper becomes `page.locator("#board .row, #board .chip", { hasText: title })`.
    - Replace line 49 with: `expect(page.locator("#board > section > h2").first()).toHaveText(/^Needs you/)`. Also assert `.lane, .board-head, .steps` have count 0.
    - Replace the lane test (lines 125–130) with:
      - `getByRole("region", { name: "Needs you" })` contains the title, and its line matches `/waiting (just now|\d+ min)/`.
      - Clicking the row's action button opens the drawer with a `.decision` in view.
      - A repo-filter segment `demo` is `aria-pressed=true` after a click and still after a reload.
    - The axe scans of `#board` remain.

## Verification
- Run `npm run check` (tsc) and `npm test` (unit tests). Run `npm run e2e` locally, since it needs the Playwright browsers.
- AC1: e2e section-order test and the no-`.lane`/`.steps` assertion; check the 920px width visually with `npm run screenshots`.
- AC2: the gates and checks summary unit tests, plus the e2e Needs you row line and button.
- AC3: manual and screenshot check of the count tone and "Nothing needs you".
- AC4: the store test that `statusSince` survives reopening.
- AC5: the e2e action-button test.
- AC6: manual and screenshot check (step and progress come from the existing `stepOf`).
- AC7: PR number and label line manually. CI counts are out of reach, see Risks.
- AC8: manual check of the week logic (`weekStart`) and the chips/Show all.
- AC9 and AC10: manual and screenshot check.
- AC11: the e2e filter persistence test.
- AC12: the `spentSince` store test plus manual check of the header.
- AC13: the runner test for a null summary, with the "Open" fallback.
- AC14: `test/core/architecture.test.ts` (the core names no feature) plus the review.
- AC15: live via events and the 60 s timer, checked manually.
- AC16: e2e keyboard Tab/Enter on `.row-title` and the button.
- AC17: `npm run e2e` passes.

## Risks and open questions
- **AC7, CI and review state**: ship doesn't poll CI check counts or review decisions today. Its summary therefore shows only "PR open" (allowed by R9a), and "Review passed · CI 3 of 4 · merges when green" can't appear until PR polling records that. Do you accept this, or should extending the polling be added (bigger scope)?
- **Times reset on each status change**: "time running" and "time since opened" use `statusSince`, so they restart on each status change, for example pr_open → pr_needs_you → pr_open.
- **Cost before this change**: `cost_log` records spend only from this change on, so "$X today" on the first day misses earlier spend.
- **Wording ownership**: the phase words ("Working on the build") are generic, because core can't name feature phases.
- **checkCommand**: runs tsc and the unit tests only. The e2e suite needs Playwright browsers, which the sandbox likely lacks.

## Plan check: handed to you

Not buildable as is. Its e2e edits leave lines in test/e2e/lab.spec.ts that still look for the removed lanes and columns, so the suite would fail. It knowingly misses AC6 ("Building", from the core's generic phase words) and AC7 (no CI or review state, based on a wrong claim that ship doesn't poll them). Most other criteria are only checked by hand, and the check command doesn't run the e2e tests that AC17 depends on.

- ✗ **AC1**: Step 9 rewrites board.js and step 13 sets max-width 920px. But the step 18 e2e change only checks that the FIRST section h2 is 'Needs you' (`.first()`) and that `.lane/.board-head/.steps` are gone. Nothing checks the order of all four sections, the absence of 'Next:' or 'now' text, or the width (screenshot only).
- ✗ **AC2**: Unit tests in steps 16 and 17 check the gates and checks wording ('the spec is ready: 9 acceptance criteria', 'checks failed 3 times on the same error'). Nothing tests that the count reads '2' in the danger tone, that A sorts before B, that the full line includes repo · #issue · … · 'waiting 12 min', or the 'See what failed' button on the page.
- ✗ **AC3**: Implemented in board.js (tone-attention, 'Nothing needs you'), but checked only by hand or screenshot. No test.
- ✓ **AC4**: Step 1 derives statusSince from MAX(status_log.ts), and spec_review isn't changed by markInterrupted. Step 14's store test 'statusSince … survives reopening the store' proves it.
- ✓ **AC5**: Step 11 adds select(id, {decision, tab}), which scrolls to and focuses the last .decision. The action button calls stopPropagation. Step 18 adds an e2e test that clicking the action button opens the drawer with a .decision in view.
- ✗ **AC6**: The plan's wording for a running build is coreSummary's `Working on the ${t.phase}`, so the row reads 'Working on the build · step 3 of 5', not 'Building · step 3 of 5'. The bar and the time are checked only by hand or screenshot. No test.
- ✗ **AC7**: The plan gives pr_open the line 'PR open' only and leaves CI and review state out (Risks). '#42' and 'Review passed · CI 3 of 4 · merges when green' are never produced or tested. The spec has no open questions, so this is a dropped requirement.
- ✗ **AC8**: weekStart, the chips, Show all and the stopped toggle are in board.js, but checked only by hand. No test for '10 done · 2 stopped', the 8-chip limit, leaving out last Friday's ticket, or the stopped chips.
- ✗ **AC9**: Hiding empty sections is implemented, but checked only by hand or screenshot.
- ✗ **AC10**: The empty-state message is implemented, but checked only by hand or screenshot.
- ✗ **AC11**: The step 18 e2e test only checks that the 'demo' segment stays pressed after a click and a reload. No test with two repos, that sections are filtered, that the header and tab title still count both repos, or that the filter falls back to All once the repo has no tickets.
- ✗ **AC12**: cost_log and spentSince (step 1), plus the step 14 store test, cover spend today on tickets created earlier. The header text '2 running · $1.20 today' and its muted style are checked only by hand.
- ✗ **AC13**: The step 15 runner test covers summary being null or throwing on the server. Nothing tests the page side: the status label as the line and the 'Open' button.
- ✗ **AC14**: The plan cites architecture.test.ts, but that test only checks imports, not feature or status names in strings. So nothing would catch the home screen naming a feature status.
- ✗ **AC15**: Live updates through view/events and a 60 s setInterval are implemented, but checked only by hand.
- ✗ **AC16**: The Verification section claims an e2e keyboard test (Tab/Enter on .row-title and the button), but step 18 adds no such test.
- ✗ **AC17**: Step 18 updates only some of the column- and lane-based e2e assertions (lines 24, 49 and 125–130). Others that would break stay (see problems). The check command doesn't run the e2e suite.

### Problems

- test/e2e/lab.spec.ts line 48 (`getByRole('region', {name: 'demo'}).getByRole('group', {name: /^In review: /})`) isn't in the plan's list of edits. That region and group no longer exist, so the test fails.
- test/e2e/lab.spec.ts lines 131–135 (card hidden after folding the lane, then `region 'demo'` → button `/^demo/` click after the reload) are just after the 125–130 range the plan replaces, and still use the removed lane fold. Line 138 expects the card to contain 'Cancelled', but after cancelling, the ticket becomes a stopped chip, which the plan hides by default and which shows only the title and cost. This test would fail.
- The check command `npm run check && npm test` doesn't run Playwright, so AC17 and every criterion checked only in e2e (AC1, AC5, AC11, AC16) aren't judged by the build.
- The plan's premise for leaving out AC7 is wrong. src/features/ship/ship.ts already watches the PR: it reads statusCheckRollup through checksOf in watch.ts and merges when 'CI passed and the review passed'. So the CI and review state the spec asks for (R9 and AC7) is available and shouldn't be dropped as out of scope. The plan also asks the user an open question that the spec has already settled ('Open questions: None').
- AC6 and R8 wording: coreSummary for `running` gives 'Working on the build', not 'Building'. That contradicts the spec's example and acceptance criterion.
- The ship summary for `done` ('the work is ready to merge' / 'Merge') is dead code. `done` is a core status (src/core/statuses.ts:41, column 'Done'), so the runner's owner lookup never asks ship for it, and Done tickets don't appear in Needs you anyway. The spec's 'Merge' button example has no real status behind it.
- On GitHub's 'time since the PR opened' uses statusSince, which restarts at every pr_open ↔ pr_needs_you change. R9 asks for time since the PR opened. The ship items carry the open time ('Opened a pull request.' item ts) and could be used instead.
- R20: rows and chips need accessible names, and each row needs to be focusable with Enter opening it. The plan only makes the inner title button focusable and gives rows no accessible name.
