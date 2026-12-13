# Review: UI: the inbox replaces the board

| | |
|---|---|
| Ticket | `t-mxlh9gwg-f70c` |
| Rounds | 8 |

## Round 1: 7 blocking, sent back to the build

2026-12-13 06:59:28 UTC · strong (high), opus

The inbox mostly follows the plan. The four sections, the server-side summary hook, statusSince, cost_log and /api/spend are all built and covered by the unit tests the plan named. Three things block. AC7 can't show the CI and review state. AC6 reads "Working on the build" where the spec asks for "Building". The keyboard e2e test the plan names for AC16 is missing. There is also a bug: the decision button doesn't switch back to the Conversation tab.

### Acceptance criteria

- ✓ **AC1**: board.js `renderBoard` builds the sections in the order needs → working → github → done. board.css sets `#board > * { max-width: 920px }`. Lanes, steps, nextActor and the "now" label are removed. The e2e asserts `.lane, .board-head, .steps` count 0.
- ✓ **AC2**: needsRow joins repo · #issue · summary.line · waiting ago(statusSince). The section is sorted by statusSince ascending, and the count is tone-danger when any ticket is danger-toned. The gates and checks summary tests cover the line and button wording.
- ✓ **AC3**: The count gets tone-attention when no ticket is danger-toned. An empty Needs you renders `<p class=calm>Nothing needs you</p>` with no count.
- ✓ **AC4**: store.ts takes statusSince as MAX(ts) from status_log, falling back to created_at. Test 'statusSince ... survives reopening the store'.
- ✓ **AC5**: The action button calls stopPropagation and then `select(id,{decision:true})`, which scrolls to the last .decision. The title click opens the ticket normally. The e2e checks that `.decision` is in the viewport. The tab-reset bug (see findings) affects only the case where another tab was open.
- ≠ **AC6**: The step count and progress bar come from stepOf/allSteps as planned. The phase reads "Working on the build · step 3 of 5", not "Building · step 3 of 5" (coreSummary).
- ≠ **AC7**: githubRow shows #N and summary.line, but ship's pr_open line is only "PR open". There is no review or CI state, and "opened" counts from statusSince, not from when the PR opened.
- ✓ **AC8**: doneSection filters statusSince >= weekStart() and sorts newest first. It shows the first 8 done chips, has a Show all/Show less toggle, and an "M stopped" link button that reveals `.chip.stopped`, which opens the ticket.
- ✓ **AC9**: renderBoard adds Working on it and On GitHub only when they're non-empty.
- ✓ **AC10**: When `state.tickets.size` is 0, the page renders only the calm line "No tickets yet. Start one with New ticket."
- ✓ **AC11**: renderHeader shows All plus one segment per ticket repo, with aria-pressed and the choice kept in localStorage. filterRepo falls back to "". The running count and updateTitle use all tickets. The e2e checks persistence across a reload.
- ✓ **AC12**: cost_log records each cost increase in updateTicket, spentSince(midnight) is served by /api/spend, and #today has class muted (base.css). Running counts the Running column only. Covered by the spentSince store test.
- ✓ **AC13**: needsRow falls back to `summary?.line ?? status(t).label` and `summary?.action ?? "Open"`. runner `summaryOf` catches throws and returns null. Test 'summary is null when the owner has none or it throws'.
- ✓ **AC14**: board.js maps only core column names. All feature wording lives in each feature's `summary` hook (gates, checks, review, ship).
- ✓ **AC15**: events.js calls renderBoard (and loadSpend) on each ticket event, and view() includes the summary. A module-level setInterval redraws every 60 s.
- ✓ **AC16**: The row title and the action button are real `<button>`s, so Enter opens the ticket through the row's click and Enter/Space activates the action. Chips are buttons too. The test the plan named for this is missing (see tests).
- ✓ **AC17**: lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts find tickets through `#board .row, #board .chip` and the section regions (Needs you, On GitHub).

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts (deletes the status_log rows through store.db)
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner: view uses coreSummary for core statuses**: test/core/runner.test.ts
- ✓ **runner: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts (1 failure, then 3 identical, then a 4th different one)
- ✓ **e2e: card helper finds .row/.chip**: test/e2e/lab.spec.ts, real-sdk.spec.ts, screenshots.spec.ts
- ✓ **e2e: first section heading is Needs you; .lane/.board-head/.steps count 0**: lab.spec.ts first test
- ✓ **e2e: Needs you region contains the title and the line matches waiting (just now|N min)**: lab.spec.ts 'Cancel on a ticket waiting for you closes it'
- ✓ **e2e: action button opens the drawer with .decision in view**: lab.spec.ts clicks "Review spec" and expects `#items .decision` toBeInViewport
- ✓ **e2e: repo filter segment demo is aria-pressed after a click and after a reload**: lab.spec.ts
- ✓ **e2e: axe scans of #board remain**: The diff leaves the axe scans in lab.spec.ts untouched
- ✗ **e2e: keyboard Tab/Enter on .row-title and the action button (AC16 verification)**: No keyboard test in test/e2e/lab.spec.ts

### Blocking

- **The decision button doesn't return to the Conversation tab when the summary names no tab** (`public/js/core/drawer.js`): `select(id, { decision: true })` calls `show(wanted)` only when a tab is named. Nothing switches back to Conversation, even though the `Summary.tab` doc says Conversation is the default. The module-level `tab` keeps whatever was open last. So if the Debug tab was open, clicking "Review spec" opens the next ticket on Debug and scrolls to that panel's last child. The spec approval isn't in view, which breaks R19 and AC5. Fix: `show(wanted && tabs.some(...) ? wanted : "chat")` whenever `decision` is true.
- **AC7 isn't met: there is no review or CI state, and the time resets on each status change** (`src/features/ship/index.ts`): `pr_open` only yields `{ line: "PR open" }`, so "Review passed · CI 3 of 4 · merges when green" can never appear. The plan raised this as an open question, but the spec lists no open questions and AC7 requires it. Also, "opened …" uses `statusSince`, so it restarts on every pr_open ↔ pr_needs_you change instead of counting from when the PR opened. The user needs to either accept a narrower AC7 or extend PR polling.
- **The Working on it phase reads "Working on the build", not "Building"** (`src/core/statuses.ts`): AC6 expects "Building · step 3 of 5". `coreSummary` returns `Working on the ${t.phase}` for `running`, so the row reads "Working on the build · step 3 of 5". `build` is the core's own default phase, so the core could word it ("Building") without naming a feature. Alternatively the user accepts the generic wording the plan lists under Risks.
- **The keyboard e2e test for AC16 is missing** (`test/e2e/lab.spec.ts`): The plan's Verification says "AC16: e2e keyboard Tab/Enter on `.row-title` and the button". No test focuses a row title or the action button and presses Enter or Space. Add one that focuses `.row-title`, presses Enter and expects the drawer to open, then focuses the action button, presses Space and expects `.decision` in the viewport.
- **AC6 is changed**: The step count and progress bar come from stepOf/allSteps as planned. The phase reads "Working on the build · step 3 of 5", not "Building · step 3 of 5" (coreSummary).
- **AC7 is changed**: githubRow shows #N and summary.line, but ship's pr_open line is only "PR open". There is no review or CI state, and "opened" counts from statusSince, not from when the PR opened.
- **e2e: keyboard Tab/Enter on .row-title and the action button (AC16 verification) is missing**: No keyboard test in test/e2e/lab.spec.ts

### Suggestions

- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 asks for rows and sections to have accessible names. Sections have `aria-label`, but a row is a plain div. Only its title button carries the ticket's name, so a screen reader reaching the action button hears only "Review spec", without the ticket. Giving the row `role="group"` with `aria-label` set to the title, or labelling the action button with the title, would cover it.
- **A remembered repo comes back when it gets tickets again** (`public/js/core/board.js`): `filterRepo()` falls back to All when the saved repo has no tickets, but it leaves the saved value in localStorage. When a new ticket is created in that repo, the filter silently switches back to it. Clearing the key when falling back would match R3a's intent more closely.

## Round 2: 4 blocking, sent back to the build

2026-12-13 07:02:21 UTC · strong (high), opus

The change replaces the kanban board with the four-section inbox, adds the server-side summary hook, statusSince and the cost_log/spend endpoint, and adds every unit and e2e test the plan names. It falls short of the spec in two places. In AC6 the build phase reads "Working on the build · step 3 of 5" where the spec asks for "Building · step 3 of 5". AC7's "Review passed · CI 3 of 4 · merges when green" can't appear, because ship only says "PR open". The plan flagged both gaps but nobody resolved them against the spec.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard builds the sections in the order Needs you, Working on it, On GitHub, Done this week. board.css sets `#board > * { max-width: 920px }`. Lanes, steps, nextActor and "now" are removed. e2e asserts the first h2 is Needs you and that .lane/.board-head/.steps have count 0.
- ✓ **AC2**: needsRow line joins [repo, #issue, summary.line, waiting ago]. gates summary gives "the spec is ready: N acceptance criteria"/"Review spec"; checks summary gives "checks failed N times on the same error"/"See what failed". Rows sort by statusSince ascending. The count is tone-danger when any row is danger. Unit tests in gates.test.ts and checks.test.ts.
- ✓ **AC3**: renderBoard: the count is tone-attention unless a row is danger. An empty Needs you shows <p class="calm">Nothing needs you</p> with no count.
- ✓ **AC4**: store.ts takes statusSince from MAX(status_log.ts), falling back to created_at. store.test.ts "statusSince ... survives reopening the store".
- ✓ **AC5**: needsRow's action button calls stopPropagation, then select(id, {decision:true, tab}). drawer.js select shows the tab and scrolls the last .decision into view. Clicking the row or title calls plain select. e2e clicks "Review spec" and checks .decision is in the viewport.
- ≠ **AC6**: workingRow shows title, repo, phase · step i+1 of n, a thin progress bar (3/5) and ago(statusSince). The phase text comes from coreSummary, so it reads "Working on the build · step 3 of 5", not "Building · step 3 of 5".
- ≠ **AC7**: githubRow shows #N from prUrl, the summary line and "opened …". ship's pr_open summary is only "PR open", so "Review passed · CI 3 of 4 · merges when green" never appears. Leaving out an unknown CI part is met. The plan flagged this as an unresolved open question.
- ✓ **AC8**: doneSection: weekStart() filter, "N done" plus a "M stopped" link button, 8 chips most recent first, a Show all/Show less toggle, and stopped chips with the .stopped class that open the ticket.
- ✓ **AC9**: renderBoard only pushes Working on it, On GitHub and Done this week when they have rows.
- ✓ **AC10**: When state.tickets.size is 0, only <p class="calm">No tickets yet. Start one with New ticket.</p> renders below the header.
- ✓ **AC11**: renderHeader builds All plus one segment per repo from the tickets, sets aria-pressed, and stores the choice in localStorage. filterRepo falls back to "" when the repo has no tickets. The running count, spend and updateTitle use all tickets. e2e checks the demo segment is still pressed after a reload.
- ✓ **AC12**: store.updateTicket logs cost increases to cost_log, spentSince sums them, GET /api/spend?since=midnight returns the total, and #today (class muted) reads "N running · $X today" using money(). Test: store.test.ts "spentSince sums only cost increases at or after ts".
- ✓ **AC13**: runner.ts summaryOf returns null when the owner has no summary or it throws, and board.js falls back to status(t).label and "Open". Test: runner.test.ts "summary is null when the owner has none or it throws".
- ✓ **AC14**: board.js names only columns, never feature statuses. Wording lives in each feature's summary hook (gates, checks, review, ship), so a new status with wording only touches its feature.
- ✓ **AC15**: Ticket events pass through view, which includes summary. events.js calls renderBoard and loadSpend on each ticket event. board.js redraws every 60 s with setInterval.
- ✓ **AC16**: The row title is a <button> whose Enter click bubbles to the row's select. The action button is a separate <button> (Enter/Space) that stops propagation. Chips are buttons. No e2e test covers this (see the suggestion).
- ✓ **AC17**: lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts find tickets with #board .row/.chip and by section region (On GitHub, Needs you). The repo filter and stopped chips are covered.

### Planned tests

- ✓ **store.test.ts: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store.test.ts: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts, deletes status_log rows through store.db
- ✓ **store.test.ts: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner.test.ts: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner.test.ts: view uses coreSummary for core statuses**: test/core/runner.test.ts (needs_input → Answer, running → Working on the build)
- ✓ **runner.test.ts: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates.test.ts: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts, AC1–AC9 → "the spec is ready: 9 acceptance criteria", "Review spec"
- ✓ **checks.test.ts: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts covers 1 failure, 3 identical failures and 4 with a different last error
- ✓ **lab.spec.ts: card helper uses #board .row, #board .chip**: test/e2e/lab.spec.ts card()
- ✓ **lab.spec.ts: first section heading is Needs you; .lane/.board-head/.steps count 0**: test/e2e/lab.spec.ts, first test
- ✓ **lab.spec.ts: Needs you region contains the title, line matches waiting …, action button opens with .decision in view, repo filter persists across reload**: test/e2e/lab.spec.ts "Cancel on a ticket waiting for you closes it"
- ✓ **lab.spec.ts: axe scans of #board remain**: test/e2e/lab.spec.ts accessibility test still scans #board in light and dark

### Blocking

- **Working on it says "Working on the build", not "Building" (AC6)** (`src/core/statuses.ts`): coreSummary returns `Working on the ${t.phase}` for every running ticket, so a build-phase ticket shows "Working on the build · step 3 of 5". AC6 asks for "Building · step 3 of 5". The plan lists this wording under Risks, but nobody agreed to it in place of the acceptance criterion. Fix: have the phase owner supply the -ing words. For example, give each phase definition its own label (build → "Building", spec → "Writing the spec"), or have core map its own build phase to "Building". The home screen would still name no feature.
- **On GitHub never shows review or CI state (AC7)** (`src/features/ship/index.ts`): pr_open's summary is always { line: "PR open" }, so the row reads "#42 · PR open" and never "Review passed · CI 3 of 4 · merges when green". The plan raised this as an open question ("Do you accept this, or should extending the polling be added?"), and nothing shows it was answered. The second half of AC7 (unknown CI state is left out) is met. Either extend ship's PR polling to record the review decision and check counts and build the line from them, or get an explicit decision that this part of AC7 is deferred.
- **AC6 is changed**: workingRow shows title, repo, phase · step i+1 of n, a thin progress bar (3/5) and ago(statusSince). The phase text comes from coreSummary, so it reads "Working on the build · step 3 of 5", not "Building · step 3 of 5".
- **AC7 is changed**: githubRow shows #N from prUrl, the summary line and "opened …". ship's pr_open summary is only "PR open", so "Review passed · CI 3 of 4 · merges when green" never appears. Leaving out an unknown CI part is met. The plan flagged this as an unresolved open question.

### Suggestions

- **No keyboard e2e test for AC16** (`test/e2e/lab.spec.ts`): The plan's Verification says AC16 is covered by "e2e keyboard Tab/Enter on .row-title and the button", but no test presses Tab, Enter or Space. The code does support it: .row-title is a button whose click bubbles to the row, and the action button stops propagation. A short test would keep it working, e.g. focus the row title and press Enter to open the drawer, then focus the action button and press Space to bring .decision into view.
- **loadSpend skips refreshes that arrive while one is in flight** (`public/js/core/board.js`): The in-flight guard drops a call instead of queuing it. If a cost-changing ticket event arrives while a fetch is running, "$X today" can stay stale until the next event or the 60-second tick. A trailing re-run flag (set it while loading, run once more in finally) would avoid this.
- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 asks that rows have accessible names. Sections get aria-label. A row is a plain div, and only its title button carries the ticket's name. A screen reader still hears the ticket through the button, but giving the row role="group" with aria-label set to the title would match the spec more closely.

## Round 3: 2 blocking, sent back to the build

2026-12-13 07:07:22 UTC · strong (high), opus

The change does what the spec asks. The board is now a single-column inbox with four sections. Each feature supplies the wording for its own statuses through a server-side `summary` hook. The store records `statusSince` and a cost log, and the header shows a remembered repo filter and today's spend. It goes past the plan on the ship side: it polls CI and review state so AC7 can be met in full, but that new code has no tests. One test the plan's Verification names is also missing: the e2e keyboard test for AC16.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard pushes the sections in the order Needs you, Working on it, On GitHub, Done this week. board.css has `#board > * { max-width: 920px; margin: 0 auto }`. The lanes, board-head, steps, nextActor and "now" are gone. The e2e asserts `.lane, .board-head, .steps` have count 0 and that the first h2 is Needs you.
- ✓ **AC2**: needsRow builds repo · #issue · summary.line · waiting ago(statusSince), and the button label is summary.action. The gates spec_review summary counts the ACs and returns "Review spec". The checks checks_failed summary returns "checks failed N times on the same error" with "See what failed". The count gets tone-danger if any ticket in the section has the danger tone. Rows are sorted by statusSince ascending.
- ✓ **AC3**: renderBoard: the tone is attention unless some ticket has the danger tone. With no tickets waiting it shows `section("Needs you", [], <p class=calm>Nothing needs you</p>)` with no count.
- ✓ **AC4**: store.ts: statusSince comes from the MAX(ts) of status_log in a subquery, falling back to created_at. Test "statusSince is when the current status began, and survives reopening the store".
- ✓ **AC5**: needsRow's action button calls stopPropagation, then select(id, {decision:true, tab}). drawer.js select switches to that tab (or chat) and scrolls the last `.decision` into view. Clicking the row or title calls select(id). The e2e clicks "Review spec" and expects `#items .decision` to be in the viewport.
- ✓ **AC6**: workingRow: the phase text is summary.phase (coreSummary gives "Building" for the build phase) plus " · step i+1 of all.length". `<progress class=thin max=all.length value=i+1>`, and the time is ago(statusSince).
- ✓ **AC7**: githubRow takes #N from prUrl and the line from the summary. The ship prLine leaves out unknown parts and falls back to "PR open". The new ship_pr polling records the review decision, CI counts and auto-merge, and the time comes from prOpenedAt. This scope was added beyond the plan and is untested (see findings).
- ✓ **AC8**: doneSection: finished tickets are filtered by statusSince >= weekStart() and sorted descending. The heading reads "N done" plus " · M stopped" as a link button when M > 0. 8 chips show unless showAll is set. The Show all/Show less toggle reveals the rest. showStopped reveals the `chip stopped` chips, which open the ticket.
- ✓ **AC9**: renderBoard adds Working on it and On GitHub only when they have tickets.
- ✓ **AC10**: With state.tickets.size 0, the only section is `<p class=calm>No tickets yet. Start one with New ticket.</p>`.
- ✓ **AC11**: renderHeader builds segments for All plus each distinct repo, sorted, with aria-pressed, and saves the choice in localStorage. filterRepo falls back to "" when no ticket has the saved repo. The running count and updateTitle use all tickets. The e2e checks that aria-pressed survives a reload.
- ✓ **AC12**: `#today` reads `${running} running · ${money(spentToday)} today` and uses the `.muted` class. The cost_log logs cost increases, and spentSince(midnight) comes from GET /api/spend. Test "spentSince sums only cost increases at or after ts".
- ✓ **AC13**: runner.ts summaryOf returns null when the owner has no summary or it throws. The board falls back to status(t).label for the line and "Open" for the button. Test "summary is null when the owner has none or it throws".
- ✓ **AC14**: board.js maps only the core column names. Each feature's wording is in its own index.ts (gates, checks, review, ship). The core's coreSummary covers only core statuses.
- ✓ **AC15**: events.js re-renders the board on ticket events, which carry the summary through view. A module-level setInterval re-renders and reloads spend every 60 s.
- ✓ **AC16**: The row title is a `<button>`, so it is focusable and Enter clicks it; the click bubbles to the row, which calls select. The action is a `<button>`, so Enter and Space work. No test covers this (see findings).
- ✓ **AC17**: The `card` helpers in lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts now use `#board .row, #board .chip`, and tests find tickets through the "On GitHub" and "Needs you" regions. I could not confirm here that the e2e suite passes.

### Planned tests

- ✓ **store.test.ts: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store.test.ts: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts deletes the status_log rows through store.db
- ✓ **store.test.ts: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner.test.ts: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner.test.ts: view uses coreSummary for core statuses**: test/core/runner.test.ts checks needs_input → Answer and running → Building
- ✓ **runner.test.ts: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates.test.ts: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts: AC1–AC9 → "the spec is ready: 9 acceptance criteria", "Review spec"
- ✓ **checks.test.ts: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts covers 1 failure, 3 identical failures, and 4 failures with a different last error
- ✓ **lab.spec.ts: card helper by row/chip, Needs you first heading, no lane/board-head/steps**: test/e2e/lab.spec.ts: the card helper, `#board > section > h2` first is /^Needs you/, and `.lane, .board-head, .steps` have count 0
- ✓ **lab.spec.ts: Needs you region with waiting line, action button opens decision, repo filter persists across reload**: test/e2e/lab.spec.ts, the "Cancel on a ticket waiting for you closes it" test
- ✗ **lab.spec.ts: keyboard Tab/Enter on .row-title and the button (plan Verification, AC16)**: No keyboard interaction appears anywhere in the updated e2e specs

### Blocking

- **The e2e keyboard test the plan names for AC16 is missing** (`test/e2e/lab.spec.ts`): The plan's Verification maps AC16 to an "e2e keyboard Tab/Enter on `.row-title` and the button" test. The updated lab.spec.ts only clicks things: the row title, the Review spec button and the filter segment. It never presses Tab, Enter or Space. The code looks like it supports the keyboard: the title is a button whose click bubbles to the row's handler, and the action is a real button. But nothing checks it. Fix: add a step that focuses `.row-title` (or Tabs to it) and presses Enter, checks that the drawer opens, then focuses the action button, presses Space or Enter, and checks that `.decision` is in view.
- **lab.spec.ts: keyboard Tab/Enter on .row-title and the button (plan Verification, AC16) is missing**: No keyboard interaction appears anywhere in the updated e2e specs

### Suggestions

- **PR state polling goes past the plan and has no tests** (`src/features/ship/ship.ts`): The plan left CI and review state out (`pr_open` → "PR open") and asked whether to extend polling. This change extends it anyway. It adds a `ship_pr` migration, adds `reviewDecision` to PR_FIELDS, adds `ciCounts`, `prState` and `prLine`, adds an `opened_at` write in pushToGitHub, and adds a `prOpenedAt` field. That gives AC7 its full wording, which is a fair reason. But none of it is tested: `ciCounts`, the "Review passed · CI 3 of 4 · merges when green" line, leaving out unknown parts (R9a), and the upsert in `watch()`. "merges when green" is also inferred from not-draft plus pending or passed checks, and nothing checks that against when the lab really merges. Add unit tests in ship.test.ts: drive `watch` with a fake `gh pr view` that has reviewDecision and a rollup, then check the `pr_open` summary line with and without CI data. Also check that the e2e "PR open" assertion still holds if the e2e fake gh polls.
- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 says rows and sections have accessible names. Sections get `aria-label`, but a row is a plain `div` with no role or label. Screen readers will still announce the ticket through the title button, so this mostly works. If you want the row itself announced, add `role: "group", ariaLabel: t.title` (or `aria-labelledby` pointing at the title) in `row()`.

## Round 1: passed

2026-12-13 07:21:43 UTC · strong (high), opus

The change replaces the kanban board with the four-section inbox. Each status's wording comes from its owner through the new `summary` hook, and the server now records when each ticket entered its status (`statusSince`) and what was spent today (`cost_log`). The plan expected the CI part of AC7 to be unreachable, but the change also records the PR's review verdict, CI counts and opening time in a `ship_pr` table, so AC7 is fully met, with tests. Every acceptance criterion and every test the plan named is present. I found nothing blocking, only two small suggestions.

### Acceptance criteria

- ✓ **AC1**: board.js `renderBoard` builds the sections in the order Needs you, Working on it, On GitHub, Done this week. board.css limits `#board > *` to 920px, centred. Steps, nextActor, lanes and cards are removed. The e2e test checks the first h2 is Needs you and that no `.lane, .board-head, .steps` exist.
- ✓ **AC2**: `needsRow` builds the line as repo · #issue · summary line · waiting ago(statusSince), and sorts by statusSince ascending. The count turns danger when any waiting ticket has a danger tone. The gates `spec_review` summary gives 'the spec is ready: N acceptance criteria' / 'Review spec'. The checks `checks_failed` summary gives 'checks failed N times on the same error' / 'See what failed'.
- ✓ **AC3**: renderBoard uses `tone-attention` when no waiting ticket is danger-toned. When nothing waits, the section shows `<p class=calm>Nothing needs you</p>` with no count.
- ✓ **AC4**: store.ts takes `status_since` from MAX(ts) in status_log, which is persisted. Test 'statusSince is when the current status began, and survives reopening the store'.
- ✓ **AC5**: The action button calls stopPropagation, then `select(id,{decision:true,tab})`. drawer.js shows the chosen tab (or chat), scrolls the last `.decision` into view and focuses it. The title click bubbles to the row, which calls `select(t.id)`. Covered by the e2e Needs-you test.
- ✓ **AC6**: `workingRow` shows `summary.phase` (coreSummary gives 'Building' for the build phase) plus ' · step i+1 of n' from stepOf/allSteps, a `progress.thin` with value i+1 out of n, and ago(statusSince).
- ✓ **AC7**: `githubRow` shows the #N parsed from prUrl and 'opened' ago(prOpenedAt). The ship `prLine` builds review · CI x of y · merges when green from the ship_pr row the polling fills, and leaves out unknown parts. Test 'the PR line: review, CI count and merging, each left out when unknown'.
- ✓ **AC8**: `doneSection` keeps tickets with statusSince >= weekStart() (local Monday), newest first. The heading reads 'N done' plus a ' · M stopped' link button. The first 8 done chips show, and a Show all / Show less toggle reveals the rest. Stopped chips appear when showStopped or showAll is on, with class `chip stopped`, and open the ticket on click.
- ✓ **AC9**: renderBoard adds Working on it, On GitHub and Done this week only when they have tickets.
- ✓ **AC10**: When `state.tickets.size` is 0, only the calm 'No tickets yet. Start one with New ticket.' line renders.
- ✓ **AC11**: `renderHeader` builds the segments: All, then one per repo that has tickets, sorted by short name, with aria-pressed, remembered in localStorage. `filterRepo` falls back to All when the saved repo has no tickets. Running count and `updateTitle` use all tickets. The e2e test checks the choice survives a reload.
- ✓ **AC12**: `#today.muted` shows `${running} running · ${money(spentToday)} today`. Running counts only the Running column. Spend comes from `/api/spend?since=midnight`, backed by the cost_log of cost increases. Test 'spentSince sums only cost increases at or after ts'.
- ✓ **AC13**: Without a summary, the line falls back to `status(t).label` and the button to 'Open'. runner `summaryOf` returns null when the owner has no summary or it throws. Test 'summary is null when the owner has none or it throws'.
- ✓ **AC14**: board.js uses only the core column names and `t.summary`. Every feature status's wording lives in that feature's index.ts (gates, checks, review, ship).
- ✓ **AC15**: events.js re-renders on each ticket event, and the view includes `summary`. A module-level setInterval redraws and reloads spend every 60 s.
- ✓ **AC16**: The title button is focusable, and Enter clicks it and bubbles to the row. The action button is a native button (Enter/Space). Sections have aria-label. Covered by the new e2e test 'keyboard only: …'.
- ✓ **AC17**: In lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts, the `card` locator now finds `#board .row, #board .chip`. Tests use the regions 'On GitHub' and 'Needs you'. Not run here: e2e needs Playwright browsers.

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts (deletes the status_log rows through store.db)
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner: view uses coreSummary for core statuses**: test/core/runner.test.ts (needs_input → Answer, running → Building)
- ✓ **runner: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts: AC1–AC9 gives 'the spec is ready: 9 acceptance criteria' / 'Review spec'
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts: 1 failure gives 'checks failed', 3 identical give '…3 times on the same error', a different 4th gives '4 times'
- ✓ **e2e: card helper uses #board .row, #board .chip**: test/e2e/lab.spec.ts `card`
- ✓ **e2e: first section heading is Needs you, and no .lane/.board-head/.steps**: test/e2e/lab.spec.ts first test
- ✓ **e2e: Needs you region contains title with waiting line; action button brings .decision into view; repo filter aria-pressed persists across reload**: test/e2e/lab.spec.ts 'Cancel on a ticket waiting for you closes it'
- ✓ **e2e: axe scans of #board remain**: The accessibility test in lab.spec.ts is unchanged

### Suggestions

- **The once-a-minute redraw drops keyboard focus** (`public/js/core/board.js`): The 60-second timer (and every ticket event) calls `renderBoard()`, which rebuilds `#board` and the filter segments with `replaceChildren`. Whatever row title, action button or filter segment has keyboard focus is removed, so focus falls back to `body`. Someone using only the keyboard (R20) loses their place every minute. To fix it, either refresh only the time text on the timer, or note which element has focus (for example by ticket id and role) and focus it again after the redraw.
- **On GitHub is sorted by statusSince, not by when the PR opened** (`public/js/core/board.js`): R9 asks for oldest-opened first, and each row's time already uses `prOpenedAt`. But `of("github")` sorts by `statusSince`, which resets on every pr_open → running → pr_open cycle (a CI or comment fix). After a fix, a PR opened long ago can sort after newer ones, and the order no longer matches the times shown. Sorting github rows by `prOpenedAt ?? statusSince` would fix it.

## Round 1: 1 blocking, sent back to the build

2026-12-13 07:26:29 UTC · strong (high), opus

The inbox itself matches the spec and the plan. It has four sections in order, wording supplied by each feature through the new `summary` hook with fallbacks, a persisted `statusSince`, a `cost_log` table with `spentSince`, the repo filter, chips for finished tickets, and live and timed refreshes. Every test the plan named is present. The ship PR polling goes beyond the plan, for a stated reason: it is what makes AC7's full line possible. The change also includes a rework of the new-ticket dialog and edits to the issue templates and design notes, none of it in the plan, and that is the one blocking problem.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard pushes Needs you, Working on it, On GitHub, Done this week in that order. board.css sets `#board > * { max-width: 920px; margin: 0 auto }`. The lanes, step dashes, nextActor and 'now' label are removed. e2e: `#board > section > h2` first is /^Needs you/, and `.lane, .board-head, .steps` has count 0.
- ✓ **AC2**: needsRow builds the line as repoName · #issue · summary.line · waiting ago(statusSince), and the count tone is danger when any ticket is danger-toned. gates summary gives 'the spec is ready: N acceptance criteria'/'Review spec' (tested in gates.test). checks summary gives 'checks failed N times on the same error'/'See what failed' (tested in checks.test). Rows are sorted by statusSince ascending.
- ✓ **AC3**: renderBoard uses `count tone-attention` when no row is danger-toned. When Needs you is empty, the section shows `<p class=calm>Nothing needs you</p>` with no count.
- ✓ **AC4**: store.ts SELECT takes MAX(ts) from status_log as status_since, falling back to created_at. Test 'statusSince is when the current status began, and survives reopening the store'.
- ✓ **AC5**: In needsRow, the action button calls stopPropagation, then select(id, {decision:true, tab}). drawer.js select shows the tab, scrolls the last .decision into view and focuses it. The title or row click calls select(id) as before. e2e 'Cancel on a ticket waiting for you' clicks 'Review spec' and expects `#items .decision` to be in the viewport.
- ✓ **AC6**: workingRow shows the phase as summary.phase ('Building' from coreSummary for the build phase) + ' · step i+1 of n' from stepOf/allSteps, a progress.thin bar with value i+1 and max n, and ago(statusSince).
- ✓ **AC7**: githubRow takes #N from prUrl, the line from summary, and 'opened' + ago(prOpenedAt ?? statusSince). ship prLine joins review, 'CI p of t' and 'merges when green', leaving out unknown parts; with nothing known it reads 'PR open'. Test 'the PR line: review, CI count and merging, each left out when unknown'.
- ✓ **AC8**: doneSection shows the heading 'N done' and, when M > 0, ' · ' plus an 'M stopped' link button. Tickets are filtered to statusSince >= weekStart() (Monday 00:00 local) and sorted descending. It shows the first 8 done chips, a Show all/Show less toggle, and stopped chips with class 'stopped' when showStopped or showAll is set. Chips call select.
- ✓ **AC9**: renderBoard pushes Working on it, On GitHub and Done only when they have tickets.
- ✓ **AC10**: With state.tickets.size === 0, only `<p class=calm>No tickets yet. Start one with New ticket.</p>` is rendered, under the header.
- ✓ **AC11**: renderHeader shows an 'All' segment plus one per distinct repo, using aria-pressed, and stores the choice in localStorage 'repo-filter'. filterRepo falls back to '' when the repo has no tickets. The running count and updateTitle cover all repos. e2e checks that 'demo' stays aria-pressed=true after a reload.
- ✓ **AC12**: #today (class muted) shows `${running} running · ${money(spentToday)} today`. running counts column 'Running' across all tickets. GET /api/spend?since=midnight uses cost_log deltas, so spend today on older tickets counts. Test 'spentSince sums only cost increases at or after ts'.
- ✓ **AC13**: needsRow falls back to status(t).label for the line and 'Open' for the button. runner summaryOf catches throws and returns null. Test 'summary is null when the owner has none or it throws'.
- ✓ **AC14**: board.js uses only core column names and summary fields. Each feature's wording lives in its own index.ts summary (gates, checks, review, ship). coreSummary covers core statuses only.
- ✓ **AC15**: view() adds summary and statusSince to every event payload. events.js calls renderBoard and loadSpend on each ticket event. board.js runs setInterval(renderBoard + loadSpend, 60s).
- ✓ **AC16**: The row title, action buttons and chips are all <button>s. New e2e 'keyboard only: Enter on a row's title opens the ticket; its button, with Space, brings the decision into view'.
- ✓ **AC17**: lab.spec.ts, screenshots.spec.ts and real-sdk.spec.ts use `#board .row, #board .chip`, and the tests use the Needs you and On GitHub regions. These can't be run here (no Playwright browsers); the axe scans of #board are kept.

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts, which deletes status_log rows through store.db
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner: view uses coreSummary for core statuses**: test/core/runner.test.ts (needs_input → Answer; running → Building)
- ✓ **runner: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts, AC1–AC9 → 'the spec is ready: 9 acceptance criteria', 'Review spec'
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts: 1 failure, then 3 identical, then a 4th that differs
- ✓ **e2e: card helper becomes #board .row, #board .chip**: test/e2e/lab.spec.ts card(); also in screenshots.spec.ts and real-sdk.spec.ts
- ✓ **e2e: section order (first h2 is Needs you) and no .lane/.board-head/.steps**: lab.spec.ts lines 49–50
- ✓ **e2e: Needs you region contains the title and the waiting line; the action button brings a .decision into view; the repo filter persists across a reload**: lab.spec.ts 'Cancel on a ticket waiting for you closes it'
- ✓ **e2e: axe scans of #board remain**: lab.spec.ts lines 183 and 186, scan('#board')
- ✓ **e2e: keyboard Tab/Enter on .row-title and the button (Verification AC16)**: lab.spec.ts 'keyboard only: …' test

### Blocking

- **The diff includes a new-ticket dialog rework and other changes the plan doesn't name**: Besides the inbox, the diff rewrites the issue picker (public/js/features/issues.js and css/features/issues.css). It also changes the dialog: an 'Add a repo…' menu entry in public/js/features/tickets/repos.js, a Cancel button, reordered fields and a 'More' section in index.html, models.js and forms.js, plus tickets.css. It also edits the placeholders in .github/ISSUE_TEMPLATE/* and templates/intent/*, and adds docs/design-notes/steps/11-ui-redesign.md with its docs test. It adds e2e tests for the dialog ('the dialog asks only what it needs', 'Add a repo…', 'unlinking an issue…', 'More: …') and a placeholder test in issues.test.ts. None of this is in the plan, and the spec's non-goals rule out 'a new New ticket flow' and 'the other parts of #66'. If the branch is stacked on another ticket's unmerged work, rebase it onto main once that work has merged. Otherwise, move these changes into their own tickets (#70 and the design note).

### Suggestions

- **PR state polling (ship_pr, reviewDecision, ciCounts) goes beyond the plan, for a reason** (`src/features/ship/ship.ts`): The plan's ship summary for pr_open was just "PR open", and its Risks section asked whether to extend polling. The change does extend it: a ship_pr table, reviewDecision added to PR_FIELDS, and ciCounts. That makes AC7's 'Review passed · CI 3 of 4 · merges when green' possible, and new ship tests cover it. This is justified by the spec, but the PR description should say that the plan's open question was settled this way. Note that 'merges when green' is derived as !isDraft && the checks are pending or passed; it is not read from an auto-merge setting on GitHub.
- **A remembered repo with no tickets left stays stored** (`public/js/core/board.js`): filterRepo() falls back to All when the saved repo has no tickets, but localStorage keeps 'repo-filter'. If a ticket is later created in that repo, the filter jumps back to it without the user choosing it. Clearing the stored value when the fallback happens would make R3a's fallback stick.
- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 asks for rows with accessible names. A row is a plain div; only its title button (named by the title) and the section's aria-label are announced. In practice that is probably enough, but role="group" with aria-label set to the title on the row would match the wording of R20 exactly.

## Round 2: passed

2026-12-13 07:29:30 UTC · strong (high), opus

The change does what the spec and plan ask for. The board is now a single-column inbox with Needs you, Working on it, On GitHub and Done this week. Each status's wording comes from a new `summary` hook owned by the core or by the feature that defines the status. The store records `statusSince` and a `cost_log`, and there is a new `/api/spend` route. The one departure from the plan is that ship also stores the PR's review verdict and CI counts (`ship_pr`), which was agreed during plan approval and makes AC7 fully met. Every acceptance criterion and every named test is present; nothing blocks.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard builds the sections in order Needs you, Working on it, On GitHub, Done this week. board.css sets `#board > * { max-width: 920px; margin: 0 auto }`. Lanes, step dashes, nextActor and "now" are removed. The e2e test asserts the first h2 is Needs you and that `.lane, .board-head, .steps` have count 0.
- ✓ **AC2**: needsRow builds the line as repo · #issue · summary.line · waiting ago(statusSince). Rows sort by statusSince ascending. The count turns danger when any ticket has a danger tone. The gates spec_review summary counts ACs (gates.test.ts), and the checks_failed summary gives "checks failed 3 times on the same error" with "See what failed" (checks.test.ts).
- ✓ **AC3**: The count class is `tone-attention` when no ticket is danger-toned. An empty Needs you section shows `<p class=calm>Nothing needs you</p>` with no count span.
- ✓ **AC4**: store.ts takes `status_since` from MAX(status_log.ts), which survives a restart and falls back to created_at. Covered by the store.test.ts tests for reopening and for the fallback.
- ✓ **AC5**: The action button calls stopPropagation and then `select(id, {decision:true, tab})`. drawer.js shows the tab and scrolls the last `.decision` to the centre. The e2e test clicks "Review spec" and asserts `#items .decision` is in the viewport. Clicking the row title calls select(t.id) as before.
- ✓ **AC6**: workingRow shows the title, repo line, `summary.phase` (coreSummary gives "Building" for running/build) plus " · step i+1 of n" from stepOf/allSteps, a `progress.thin` bar with value i+1 out of n, and ago(statusSince).
- ✓ **AC7**: ship stores reviewDecision and ciCounts in `ship_pr` on each poll. prLine joins the known parts and falls back to "PR open". githubRow shows #N from prUrl and "opened" from prOpenedAt. ship.test.ts "the PR line…" covers the full line and leaving the CI part out.
- ✓ **AC8**: doneSection keeps done and stopped tickets with statusSince >= weekStart() (local Monday), newest first. It shows 8 done chips unless showAll, a "N done · M stopped" heading with a stopped toggle, `.chip.stopped` chips that open the ticket, and a Show all/Show less toggle.
- ✓ **AC9**: renderBoard adds Working on it, On GitHub and Done this week only when they have tickets.
- ✓ **AC10**: `if (!state.tickets.size)` the board shows only the "No tickets yet. Start one with New ticket." paragraph.
- ✓ **AC11**: renderHeader shows All plus one segment per distinct repo, with aria-pressed and the choice stored in localStorage. filterRepo falls back to "" when no ticket has the saved repo. The running count and updateTitle use all tickets. The e2e test checks that aria-pressed survives a reload.
- ✓ **AC12**: cost_log records cost increases in updateTicket, and spentSince plus `/api/spend?since=midnight` give the day's spend, including tickets created earlier (store test 'spentSince sums only cost increases…'). The header `#today.muted` shows "N running · money today".
- ✓ **AC13**: runner summaryOf returns null when the owner has no summary or it throws (runner.test.ts). needsRow falls back to status(t).label for the line and "Open" for the button.
- ✓ **AC14**: board.js uses only core column names and `t.summary`. All feature wording lives in each feature's index.ts `summary`, and coreSummary covers only core statuses.
- ✓ **AC15**: `view` adds the summary, so ticket events carry it, and events.js re-renders the board. A module-level 60-second setInterval redraws the board and reloads spend.
- ✓ **AC16**: The row title is a button that opens the ticket on Enter, and the action button follows it in tab order. The new e2e test 'keyboard only…' covers Enter on the title, then Tab and Space on the button.
- ✓ **AC17**: lab.spec.ts, screenshots.spec.ts and real-sdk.spec.ts now find tickets with `#board .row, #board .chip` and by section region. The e2e suite isn't part of the agreed checks and wasn't run here.

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts (deletes status_log rows through store.db)
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **view uses coreSummary for core statuses**: test/core/runner.test.ts (needs_input → Answer, running → Building)
- ✓ **summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts (AC1–AC9 gives "the spec is ready: 9 acceptance criteria", "Review spec")
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts (1 failure, 3 identical failures, then a different error)
- ✓ **e2e lab.spec.ts: card helper, section order and no lanes/steps, Needs you row + action button + repo filter persistence**: test/e2e/lab.spec.ts: card helper updated, `#board > section > h2` first is Needs you, `.lane, .board-head, .steps` count 0, Needs you region and waiting line, Review spec button puts the decision in view, demo segment aria-pressed after reload, plus a keyboard-only test. The axe scans are kept.

### Suggestions

- **The diff includes changes outside this ticket (new-ticket dialog, issue picker, step-11 note, issue templates)**: Several changes in the diff belong to other work, and the spec lists the new-ticket flow and the rest of #66 as non-goals. They are: the rewrite of issues.js and repos.js ("Add a repo…"), forms.js, models.js, the tickets.css and issues.css changes, the dialog markup in index.html, docs/design-notes/steps/11-ui-redesign.md with its docs test, the issue-template placeholders, and four dialog e2e tests. The worktree was created from 8a822a2, while main is at b0650aa, so these probably come from the branch base and were not written for this ticket. Check this before merging. If they really are part of this branch, move them to their own PR (#70 / step 11).
- **The one-minute redraw and every event rebuild the board, so keyboard focus on a row is lost** (`public/js/core/board.js`): `setInterval(() => renderBoard(), 60_000)` and each ticket event call `$("board").replaceChildren(...)`. If a keyboard user is sitting on a row's title or button, focus drops back to the body. Rebuilding on events is old behaviour, but the timer is new and fires even when nothing changed. Rule R9 in the step-11 note says live updates must not disturb the user. Possible fixes: update only the `.line` and `.when` text on the timer, or save the focused ticket id and focus its element again after rendering.
- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 asks that rows and sections have accessible names. Sections get `aria-label`, but a row is a plain `div` with no role or label. The title button does announce the ticket, so screen-reader use is mostly covered. Giving the row `role="group"` with `aria-label` set to the title would meet R20 literally.
- **loadSpend skips calls made while one is already running** (`public/js/core/board.js`): When a cost-changing event arrives while a fetch is in flight, the second call returns early, so "$X today" can stay stale until the next event or the one-minute timer. A 'pending again' flag that re-runs once after the current fetch finishes would keep the figure current without stacking requests.

## Round 1: passed

2026-12-13 07:44:59 UTC · strong (high), opus

The change does what the spec asks and nothing blocks. The six-column board is now a single 920px column with four sections: Needs you, Working on it, On GitHub and Done this week. Each status's wording now comes from whichever part of the product defines it, through a new `summary` hook. The store records when each ticket entered its current status and logs every cost increase, so the header can show today's spend. Every test the plan named is in the diff. The change goes past the plan in two places. Ship now reads the PR's review and CI state when it polls, so AC7 is fully met rather than the "PR open" fallback the plan expected. Several unrelated lab changes are also bundled in.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard pushes the sections in the order Needs you, Working on it, On GitHub, Done this week. board.css sets `#board > * { max-width: 920px; margin: 0 auto }`. The lane, column, steps and nextActor code is gone, and e2e asserts that `.lane, .board-head, .steps` have count 0.
- ✓ **AC2**: needsRow builds [repoName, #issue (from the issues feature's `issue` field), summary.line, 'waiting ' + ago(statusSince)]. Rows are sorted by statusSince, oldest first. The count is danger-toned when any row's tone is danger. gates.summary counts ACs ('the spec is ready: 9 acceptance criteria' / 'Review spec'); checks.summary gives 'checks failed 3 times on the same error' / 'See what failed'. Both have unit tests.
- ✓ **AC3**: The count gets `tone-attention` when no row is danger-toned. An empty Needs you renders `<p class=calm>Nothing needs you</p>` with no count span.
- ✓ **AC4**: store.ts takes statusSince from MAX(ts) in status_log, falling back to created_at. Covered by the store test 'statusSince ... survives reopening the store'.
- ✓ **AC5**: The action button calls stopPropagation, then `select(id, {decision:true, tab})`. drawer.js shows the tab, scrolls the last `.decision` to the centre and focuses it. Clicking the row or its title calls plain `select(id)`. e2e checks that `#items .decision` is in the viewport after 'Review spec'.
- ✓ **AC6**: workingRow: coreSummary gives 'Building' for the build phase, followed by ' · step i+1 of all.length' from stepOf/allSteps. `progress.thin` has value i+1 and max all.length (3 of 5 = 60%), and the time is ago(statusSince).
- ✓ **AC7**: ship polls `reviewDecision` and `ciCounts` into the ship_pr table. prLine builds 'Review passed · CI 3 of 4 · merges when green' and drops the parts that aren't known. githubRow shows '#N' from prUrl and 'opened <ago(prOpenedAt)>'. ship.test.ts covers the full line, the line without CI and the nothing-known 'PR open'.
- ✓ **AC8**: doneSection keeps finished tickets with statusSince >= weekStart() (local Monday), newest first. The heading is 'N done' plus ' · M stopped' as a toggle button, left out when M is 0. 8 done chips show until Show all; stopped chips get the `.stopped` class (dashed border) and appear on showStopped or showAll, and clicking one opens the ticket.
- ✓ **AC9**: renderBoard adds Working on it, On GitHub and Done this week only when they have tickets.
- ✓ **AC10**: When state.tickets is empty, the board renders only 'No tickets yet. Start one with New ticket.' and no Needs you section.
- ✓ **AC11**: renderHeader shows 'All' plus one segment per distinct repo, sorted by repoName, with aria-pressed, stored in localStorage. filterRepo falls back to All when the repo has no tickets. The running count and updateTitle use all tickets. e2e checks aria-pressed after a reload.
- ✓ **AC12**: The cost_log delta is written in updateTicket, which runner.ts already calls with priorCost + the session total. spentSince(midnight) is served by GET /api/spend, and `#today` (class `.muted`, defined in base.css) shows `${running} running · ${money} today`. Covered by the store test for spentSince.
- ✓ **AC13**: runner summaryOf returns null when the summary is missing or throws. needsRow falls back to status(t).label for the line and 'Open' for the button. runner.test 'summary is null when the owner has none or it throws'.
- ✓ **AC14**: board.js maps only core column names to sections. All per-status wording is in each feature's `summary` (gates, checks, review, ship) or in coreSummary for core statuses.
- ✓ **AC15**: events.js calls renderBoard() and loadSpend() on each ticket event. Tickets carry `summary` through view. A module-level setInterval re-renders every 60 s.
- ✓ **AC16**: The row title and the action are real buttons, so they are focusable and respond to Enter and Space. The sections have aria-label. The new e2e 'keyboard only' test covers Enter on the title and Tab then Space on the button.
- ✓ **AC17**: lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts now find tickets with `#board .row, #board .chip` and by section region. Not run here: Playwright isn't in the agreed checks.

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts (deletes status_log rows through store.db)
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner: view uses coreSummary for core statuses**: test/core/runner.test.ts
- ✓ **runner: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts: AC1–AC9 give 'the spec is ready: 9 acceptance criteria' and 'Review spec'
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts: 1 failure gives 'checks failed'; 3 identical failures give '... 3 times on the same error'
- ✓ **e2e: card helper uses #board .row, #board .chip**: test/e2e/lab.spec.ts card()
- ✓ **e2e: first section heading is Needs you; .lane/.board-head/.steps count 0**: test/e2e/lab.spec.ts first test
- ✓ **e2e: Needs you region contains the ticket with a 'waiting …' line; its action button opens the drawer with a .decision in view**: test/e2e/lab.spec.ts 'Cancel on a ticket waiting for you closes it'
- ✓ **e2e: repo filter segment demo aria-pressed=true after a click and after a reload**: test/e2e/lab.spec.ts 'Cancel on a ticket…'
- ✓ **e2e: axe scans of #board remain**: The accessibility test is unchanged in test/e2e/lab.spec.ts

### Suggestions

- **Unrelated lab changes are bundled into this ticket**: These changes have nothing to do with the home screen and aren't in the plan: the new core status `needs_decision` and `leftForYou` in runner.ts, new wording in the fix prompts, the Write-creates-new-test exception in `changesTest`, the `utimesSync` change in `treeOf`, the readable diff view for Edit/Write requests (`editdiff.js`, requests.js/css), the review status label changing from "In review" to "Reviewing", and the docs/guide/review.md text. They look correct and come with tests, but they make this change harder to review and to revert. Splitting them into their own tickets or PRs would be better.
- **Repo filter falls back to All on screen but keeps the old choice in storage** (`public/js/core/board.js`): When the remembered repo has no tickets, `filterRepo()` returns "", but `localStorage["repo-filter"]` still holds that repo. If a ticket for it appears later, the filter jumps back to that repo without the user choosing it. Clearing the stored value at the moment of fallback would make All stick.
- **Several criteria are checked by hand only** (`public/js/core/board.js`): The plan leaves these to manual or screenshot checks: the count tone (AC3), 'step n of m' and the progress bar (AC6), the week boundary and the 8 chips / Show all (AC8), hidden empty sections (AC9) and the no-tickets message (AC10). Nothing tests `weekStart`, `ago` or `sectionOf` automatically. They have no DOM dependency, so a small pure-function test could cover them, the way `editdiff.js` is tested in node.

## Round 1: passed

2026-12-13 07:50:05 UTC · strong (high), opus

The change replaces the kanban board with the four-section inbox. Statuses get their wording from the core or the feature that owns them, through the new summary hook. Waiting times come from status_log, so they survive a restart, and today's spend comes from a new cost_log. Every acceptance criterion and every planned test is in the change. The implementer went beyond the plan on AC7: it now reads the PR's review verdict and CI counts and records when the PR opened, so "Review passed · CI 3 of 4 · merges when green" can appear. That was the plan's open question, and the extension has its own tests. I found nothing blocking.

### Acceptance criteria

- ✓ **AC1**: board.js renderBoard pushes the sections in the order Needs you, Working on it, On GitHub, Done this week. board.css sets `#board > * { max-width: 920px; margin: 0 auto }`. Lanes, steps, nextActor and 'now' are removed. The e2e test asserts that .lane, .board-head and .steps have count 0.
- ✓ **AC2**: needsRow builds the line as repoName · #issue · summary.line · 'waiting ' + ago(statusSince), and the count gets tone-danger when any ticket is danger-toned. The gates spec_review summary counts the ACs; the checks checks_failed summary gives the 'N times on the same error' wording and 'See what failed'. Rows are sorted by statusSince ascending.
- ✓ **AC3**: renderBoard uses the attention tone unless some ticket is danger-toned. An empty Needs you shows `<p class=calm>Nothing needs you</p>` with no count.
- ✓ **AC4**: store.ts SELECT takes MAX(ts) from status_log as status_since. Test 'statusSince is when the current status began, and survives reopening the store'.
- ✓ **AC5**: The needsRow action button calls stopPropagation, then select(id, {decision:true, tab}). drawer.js select shows the tab, scrolls the last .decision into view and focuses it. The row's onclick calls select(id). The e2e test clicks 'Review spec' and expects the .decision to be in the viewport.
- ✓ **AC6**: coreSummary gives 'Building' for running/build. workingRow appends ' · step i+1 of n' from stepOf/allSteps, draws a progress bar with max=n and value=i+1, and shows ago(statusSince).
- ✓ **AC7**: Goes beyond the plan: the ship_pr table, reviewDecision added to PR_FIELDS, ciCounts and prLine. Unknown parts are left out, falling back to 'PR open'. githubRow shows #N from prUrl and 'opened' using prOpenedAt. Tests 'the PR line: review, CI count and merging, each left out when unknown' and the ship_pr row test.
- ✓ **AC8**: doneSection keeps statusSince >= weekStart() (Monday 00:00 local), sorted newest first. The heading reads 'N done' plus the '· M stopped' link only when M > 0. Shows 8 chips, with Show all / Show less. Stopped chips get the .stopped class and appear on the stopped toggle or Show all; chips open the ticket.
- ✓ **AC9**: renderBoard pushes Working on it, On GitHub and Done this week only when they have tickets.
- ✓ **AC10**: With state.tickets.size === 0, only `<p class=calm>No tickets yet. Start one with New ticket.</p>` is rendered.
- ✓ **AC11**: renderHeader shows an All segment plus one segment per repo with tickets, and sets aria-pressed. The choice is stored in localStorage 'repo-filter'. filterRepo falls back to '' when no ticket has the saved repo. The running count and updateTitle use all tickets. The e2e test checks that the choice survives a reload.
- ✓ **AC12**: #today has class muted (base.css) and reads `${running} running · ${money(spentToday)} today`. GET /api/spend uses store.spentSince(midnight). cost_log records cost increases per update, so spend today on older tickets counts. Test 'spentSince sums only cost increases at or after ts'.
- ✓ **AC13**: runner.ts summaryOf gives null when the owner returns nothing or throws. needsRow falls back to status(t).label and 'Open'. Test 'summary is null when the owner has none or it throws'.
- ✓ **AC14**: board.js maps only core column names. Each feature's wording lives in its own index.ts through the Feature.summary hook.
- ✓ **AC15**: The events.js ticket handler calls renderBoard and loadSpend. Events carry view(), which includes the summary. board.js sets a module-level 60 s timer that re-renders.
- ✓ **AC16**: Row titles and action buttons are native <button> elements and chips are buttons. A new e2e test, 'keyboard only: Enter on a row's title…', covers Enter on the title, Tab to the button, and Space.
- ✓ **AC17**: lab.spec.ts, real-sdk.spec.ts and screenshots.spec.ts use the row/chip locator and the regions 'On GitHub' and 'Needs you'. I could not run e2e here.

### Planned tests

- ✓ **store: statusSince is when the current status began, and survives reopening the store**: test/core/store.test.ts
- ✓ **store: statusSince falls back to createdAt when the status log has no rows**: test/core/store.test.ts, which deletes the status_log rows through store.db
- ✓ **store: spentSince sums only cost increases at or after ts**: test/core/store.test.ts
- ✓ **runner: view adds the owning feature's summary**: test/core/runner.test.ts
- ✓ **runner: view uses coreSummary for core statuses**: test/core/runner.test.ts
- ✓ **runner: summary is null when the owner has none or it throws**: test/core/runner.test.ts
- ✓ **gates: spec_review summary counts the spec's acceptance criteria**: test/features/gates/gates.test.ts: AC1–AC9 give 'the spec is ready: 9 acceptance criteria' and 'Review spec'
- ✓ **checks: checks_failed summary counts consecutive failures and detects the same error**: test/features/checks/checks.test.ts: 1 failure, then 3 identical failures, then 4 with a different last error
- ✓ **e2e: card helper uses #board .row, #board .chip**: test/e2e/lab.spec.ts card()
- ✓ **e2e: first section h2 is Needs you; .lane/.board-head/.steps count 0**: test/e2e/lab.spec.ts, the spec-first test
- ✓ **e2e: Needs you region contains the title, the line matches waiting, the action button brings the decision into view, the repo filter persists across a reload**: test/e2e/lab.spec.ts 'Cancel on a ticket waiting for you closes it', plus the new keyboard test
- ✓ **e2e: axe scans of #board remain**: test/e2e/lab.spec.ts accessibility test, unchanged

### Suggestions

- **Unrelated change to treeOf, with no test** (`src/features/checks/index.ts`): The change to treeOf (copying the index file's timestamps so git doesn't treat it as racily clean) has nothing to do with the home screen and has no test. It may well be a real fix, but it changes how checks detect edits. It belongs in its own change, with a test that edits a file in the same second as the index.
- **On GitHub sorts by statusSince, not by when the PR opened** (`public/js/core/board.js`): R9 asks for oldest-opened first. githubRow shows the time since `prOpenedAt ?? statusSince`, but renderBoard sorts the github list by `statusSince`. That time restarts on every status change (pr_open → pr_needs_you → pr_open), so the order can disagree with the times shown. Sorting by `prOpenedAt ?? statusSince` would match R9.
- **Rows have no accessible name of their own** (`public/js/core/board.js`): R20 asks for rows with accessible names. The row is a plain div, and only its title button is named. A screen reader still announces the section and the ticket title, so this works in practice. Giving the row role="group" and aria-label set to the title would match the spec's wording more closely.
- **loadSpend skips calls while one is in flight** (`public/js/core/board.js`): The in-flight guard follows the plan. But a ticket event that arrives during a fetch is dropped rather than queued, so '$X today' can stay stale until the next event or the 60-second timer. Re-running once after the current fetch finishes would fix it.
