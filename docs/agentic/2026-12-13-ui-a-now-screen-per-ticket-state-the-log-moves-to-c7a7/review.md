# Review: UI: a "Now" screen per ticket state; the log moves to History

| | |
|---|---|
| Ticket | `t-mxlhdmib-c7a7` |
| Rounds | 3 |

## Round 1: 10 blocking, sent back to the build

2026-12-13 07:12:29 UTC · strong (high), opus

The server work is mostly there (CI kept in `ship_ci`, hold and release, checks retry, `fileStats`), and so are the client Now, History and Debug screens. The change isn't ready to count as done. `review.js` imports `md` twice, which is a syntax error, so that file won't load in the browser. The checks retry has no tests. Most of the end-to-end tests and two of the ship tests the plan named are missing.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e "a ticket opens on Now, whatever tab was open before"
- ✓ **AC2**: renderNow writes #d-turn as `turn you`, then the title and the muted #d-sub line; renderHead no longer shows the branch, model tier or composer; asserted in the opens-on-Now e2e
- ✓ **AC3**: gates.js docNow: ol.criteria with code ids, more than 8 shows 5 plus "Show N more"; parsing by doc.js criteria(). Only the 14-criteria case is touched in e2e, and only when E2E_LONG_TICKET is set
- ✓ **AC4**: #now-bar is a sticky footer outside the #now-body scroller; Send back sets custom validity when the note is empty (e2e "Send back on the spec")
- ✓ **AC5**: docNow puts the editable cmd input in the body and sends checkCommand; plancheck findings shown when !approved && !passed. No e2e
- ✓ **AC6**: requests.js registerNow("needs_input") renders renderRequest(live: true); covered by the updated requests e2e
- ✓ **AC7**: checks.js checks_failed shows the last 20 lines and the full output; checks/index.ts retry route calls verify with fixRound=maxFixRounds. Untested (see findings)
- ✓ **AC8**: ship.js prRows, Decided without you, changesList, Hold/Ask bar, costLine; review/index.ts now stores criteria in meta. No e2e
- ✓ **AC9**: prRows ciCell: "not checked yet" when there is no ci or readAt is 0; empty checks give the no-CI text
- ✓ **AC10**: shipper.hold with the gh pr ready (--undo) calls, the /hold and /release routes, the existing isDraft guard; tested in ship.test "hold makes the PR a draft…" and "a draft PR with green CI is not merged"
- ✓ **AC11**: saveCi in watch() and the ship_ci table make the CI survive a restart; the test doesn't exercise a restart
- ✓ **AC12**: ship.js pr_needs_you shows the last stuck/merge/conflict ship note as p.reason; pr_needs_you allows a reply
- ✓ **AC13**: drawer.js activityNow/activity(); running, queued, checking, reviewing, shipping and plan_checking registered
- ✓ **AC14**: merged screen: "Merged.", PR link, changesList with changesError and no Open diff, costLine; ship/index.ts detail checks the worktree exists. Unit test missing
- ✓ **AC15**: gates.js renderDoc folds older versions; tool items registered as null; the Debug tab still lists them; e2e long ticket checks one .old-doc
- ✓ **AC16**: drawer.js placeReply hides #followup unless status.followUp and moves it into Now or History; e2e checks only the Approve spec half
- ✓ **AC17**: index.html #d-menu details holding #d-cancel; hidden unless cancellable; Cancel e2e updated
- ✓ **AC18**: renderHead adds `unseen` to #tab-now on a status change into Needs you while another tab is open; show("now") clears it. No e2e
- ✓ **AC19**: serve.ts seeds the long ticket when E2E_LONG_TICKET=1; e2e "the long ticket" (skipped otherwise)
- ✗ **AC20**: Most of the e2e tests for the R22 actions are absent, and review.js has a syntax error that breaks the client

### Planned tests

- ≠ **16 test/features/ship/ship.test.ts**: fileStats, CI kept, hold/release and draft-not-merged are present. The restart half of the CI test is missing, the 409/502 statuses aren't asserted, and the worktree-removed detail test is missing
- ✗ **17 test/features/checks/checks.test.ts**: No retry tests in the diff
- ✓ **18 test/core/ui-doc.test.ts**: sections and criteria tests, including continuation lines
- ✓ **19 test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET seed: 2 specs (v1 sent back), a plan with 14 criteria, 250 tool pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ≠ **20 test/e2e/lab.spec.ts**: Selectors updated; only "opens on Now" and "long ticket" added. Spec review, plan review, question, checks failed, PR open, running, reply box, menu and marker tests are missing
- ≠ **21 test/e2e/screenshots.spec.ts**: Selectors updated; no screenshots of the Now screens or the long ticket

### Blocking

- **`md` is imported twice, a syntax error** (`public/js/features/review.js`): Lines 3 and 5 are both `import { md } from "../core/markdown.js";`. Declaring the same import twice is a SyntaxError, so the browser won't load this file at all. The Review failed screen, the reviewing activity line and the review cards in History all depend on it. If the file is loaded through a static import chain, the whole client fails to start. `npm run check` doesn't type-check `public/js`, so the agreed checks don't catch it. Fix: delete the second import.
- **Retry has no tests, and Cancel during a retry probably doesn't end in Cancelled** (`src/features/checks/index.ts`): Plan item 17 names two tests in `checks.test.ts`: Retry runs the checks with no agent run (pass moves on, fail returns to Checks failed), and Retry is refused with 409 when the checks haven't failed. Neither is in the diff. On cancel: the new branch in `runner.cancel` only aborts the retry and returns true. It never sets the status to cancelled. The retry's `.catch` then sets Checks failed, or the ticket stays in checking. Today, cancelling a ticket in checking ends in Cancelled. The plan flagged this exact risk for review, and nothing tests it.
- **Most of the end-to-end tests the plan names are missing** (`test/e2e/lab.spec.ts`): Only two of the plan's new tests are here: "opens on Now" (which also covers part of AC15) and "the long ticket". Missing: spec review (whose turn, Show more, bar in view, Send back needs a note), plan review (editable check command), question on Now, checks failed (last 20 lines, Retry), PR open (rows, decided, changes, hold and release), running activity, reply box per status, Cancel in the menu (only an existing test was rewired), and the Now marker. AC20 and R24 ask for every Now screen and every action in R22 to be covered.
- **Ship tests are missing or weaker than the plan** (`test/features/ship/ship.test.ts`): The CI test never creates a second lab on the same database, so it doesn't show the CI survives a restart (AC11). There is no test that `detail` reports no changes and the reason once the worktree is removed (AC14). The hold test checks only the error message on a merged PR, not the 409 status. The gh-error case doesn't check the 502 status.
- **No screenshots of the Now screens or the long ticket** (`test/e2e/screenshots.spec.ts`): Plan item 21 asks for a screenshot of each Now screen and of the long ticket. Only the selectors were updated.
- **AC20 is missing**: Most of the e2e tests for the R22 actions are absent, and review.js has a syntax error that breaks the client
- **16 test/features/ship/ship.test.ts is changed**: fileStats, CI kept, hold/release and draft-not-merged are present. The restart half of the CI test is missing, the 409/502 statuses aren't asserted, and the worktree-removed detail test is missing
- **17 test/features/checks/checks.test.ts is missing**: No retry tests in the diff
- **20 test/e2e/lab.spec.ts is changed**: Selectors updated; only "opens on Now" and "long ticket" added. Spec review, plan review, question, checks failed, PR open, running, reply box, menu and marker tests are missing
- **21 test/e2e/screenshots.spec.ts is changed**: Selectors updated; no screenshots of the Now screens or the long ticket

### Suggestions

- **History cards lost their backgrounds** (`public/css/core/drawer.css`): The `#chat .item` background rules were deleted when `#chat` was renamed. They weren't moved to `#history`, so user, tool and assistant cards in History lose their look.
- **Review failed shows the evidence, not the criterion** (`public/js/features/review.js`): Each unmet row shows `c.evidence ?? c.status` beside the id. R9 asks for the criteria that aren't met; showing the criterion's own text, or its missing/changed status with the evidence, would be clearer.
- **Dead code in the PR screen's return** (`public/js/features/ship.js`): `next: held ? "" : t.status === "pr_open" ? "" : ""` is always an empty string, and `say` repeats the logic already computed in `next`. Simplify both.

## Round 1: 4 blocking, sent back to the build

2026-12-13 07:26:16 UTC · strong (high), opus

The server work matches the plan: the CI result is kept in `ship_ci`, Hold and Release are backed by gh `pr ready` / `pr ready --undo`, and checks Retry runs with no agent run and can be cancelled through a runner change. The client gives each status its own Now screen through `registerNow`, and the History and Debug changes are in. Two things block. The end-to-end suite doesn't cover every Now screen (R24), and it doesn't reach every R22 action (AC20). The plan's new screenshots also cover only some of the Now screens.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e "a ticket opens on Now, whatever tab was open before…"
- ✓ **AC2**: renderNow sets #d-turn with the class turn you/lab and #d-sub with repo · heads · next; renderHead dropped the branch, tier and composer; e2e checks #d-turn and that there is no #d-sub code
- ✓ **AC3**: gates.js docNow: more than 8 criteria shows 5 plus "Show N more"; e2e long ticket (14 → Show 9 more → 14 visible); ui-doc.test.ts
- ✓ **AC4**: #now-bar sits outside the scrolling #now-body; revise.onclick keeps the setCustomValidity check; e2e spec screen and "Send back on the spec"
- ✓ **AC5**: docNow cmd input and plancheck-findings; e2e "plan review: the check command is editable" and the long ticket's findings
- ✓ **AC6**: requests.js renderRequest live:true on Now via registerNow("needs_input"); the updated e2e requests test
- ✓ **AC7**: checks.js checks_failed screen (tail -20, Full output, Retry/Reply/Cancel); checks/index.ts retry route with fixRound=maxFixRounds; checks.test retry tests; e2e checks failed
- ✓ **AC8**: ship.js prRows, decided, changesList, Hold/Ask, costLine; e2e "PR open: the rows, decided, changes, cost; no spec and no raw diff"
- ✓ **AC9**: prRows ciCell "not checked yet" / "No CI…"; e2e "CI not read yet, and no CI at all"
- ✓ **AC10**: ship.ts hold() with 409/502 handling and the ship_ci.draft update; routes /hold and /release; ship.test hold and draft tests; e2e hold/release
- ✓ **AC11**: saveCi in watch(), ciOf, and detail.ci; ship.test "an open PR's CI is kept per check…" with a new lab on the same db
- ✓ **AC12**: ship.js shows a p.reason from the stuck/merge/conflict ship item; e2e "PR needs you: the reason is at the top"
- ✓ **AC13**: activityNow/activity() in drawer.js, re-rendered through renderItems; queued body "Waiting for a free slot."; e2e running/queued (static seed only)
- ✓ **AC14**: detail changesError "The worktree is removed"; merged screen; ship.test worktree test; e2e merged has no Open diff
- ✓ **AC15**: gates.js renderDoc folds earlier versions as old-doc; registerItem("tool", null); e2e long ticket checks the History fold, 0 tools and Debug's "Tool calls (250)"
- ✓ **AC16**: placeReply hides #followup unless followUp; e2e spec screen (hidden on Now and History) and checks failed (visible)
- ✓ **AC17**: index.html #d-menu with #d-cancel; d-menu hidden unless cancellable; e2e Cancel via the menu, and merged has #d-menu hidden
- ✓ **AC18**: renderHead adds the unseen class and aria-label when it becomes your turn off Now; show("now") clears it; e2e marker test
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed shaped like #27; e2e long ticket: Approve and build in the viewport, History and Debug render (the manual check of the real #27 is still pending, as the plan says)
- ≠ **AC20**: Several R22 actions are never performed in the e2e tests: Deny a tool, Decline a question, Open/Retry pull request, Merge into the base branch, and the Review failed screen's actions

### Planned tests

- ✓ **16 ship.test: CI kept and read back after a restart**: "an open PR's CI is kept per check, with when it was read"
- ✓ **16 ship.test: hold/release and no merge when draft**: "hold makes the PR a draft and release marks it ready…" plus "a draft PR with green CI is not merged"
- ✓ **16 ship.test: hold on merged PR 409; gh error 502 unchanged**: inside the combined hold test
- ✓ **16 ship.test: fileStats**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **16 ship.test: detail has no changes once worktree removed**: "the detail has no changes and says why once the worktree is removed"
- ✓ **17 checks.test: retry pass/fail without agent run**: "retry runs the agreed checks again without an agent run: a pass moves on" and "a retry that fails again returns to checks_failed…"
- ✓ **17 checks.test: retry refused unless failed**: "retry is refused unless the checks failed" (409)
- ✓ **18 test/core/ui-doc.test.ts**: sections and criteria tests, including continuation lines
- ✓ **19 test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 specs, 1 plan with 14 ACs, 250 tool pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ✓ **20 test/e2e/lab.spec.ts selector updates and new tests**: All the named scenarios are present (opens on Now, spec review, plan review, question, checks failed, PR open/hold, running, History fold, reply box, menu, marker, long ticket)
- ≠ **21 test/e2e/screenshots.spec.ts each Now screen + long ticket**: "Now screens" skips spec review, question, review failed, done/ship failed and queued

### Blocking

- **E2E doesn't cover every Now screen or every R22 action (R24, AC20)** (`test/e2e/lab.spec.ts`): No seed or test opens the Review failed screen, the Ready to merge (`done`) screen, the Ship failed screen, or the Failed and Interrupted screens. R24 says the e2e tests must cover each Now screen. AC20 says every R22 action must be performed through the new screens, but nothing in test/e2e clicks Deny, Decline, Open/Retry pull request or Merge into the base branch (a grep finds none of them). Fix: add seeds for review_failed, done (a local repo and a GitHub one), ship_failed and failed. Then add tests that click Deny, Decline, the ship button (Open, Retry, Merge with its confirm) and Cancel on the review screen.
- **The plan asked for a screenshot of each Now screen; only some are taken** (`test/e2e/screenshots.spec.ts`): Plan step 21 asks for a screenshot of each Now screen plus the long ticket. The new "Now screens" test only covers PR open, PR needs you, checks failed, running, merged and the long ticket (plan review). Spec review, question/tool approval, review failed, done/ship failed and queued have none. Add the missing seeds and shots.
- **AC20 is changed**: Several R22 actions are never performed in the e2e tests: Deny a tool, Decline a question, Open/Retry pull request, Merge into the base branch, and the Review failed screen's actions
- **21 test/e2e/screenshots.spec.ts each Now screen + long ticket is changed**: "Now screens" skips spec review, question, review failed, done/ship failed and queued

### Suggestions

- **Lines in the Acceptance criteria section that aren't criteria are dropped** (`public/js/features/gates.js`): docNow replaces the whole criteria section with `criteria(sec.text)`. `criteria()` keeps only lines that match an AC id, plus indented continuation lines. An intro sentence, an unindented continuation or a sub-list in that section silently disappears, which goes against R6's "Nothing from the document is left out". Fix: render the lines that don't match as md under the list.
- **Item background rules were deleted instead of moved to #history** (`public/css/core/drawer.css`): The `#chat .item` rules (surface background, accent tint for user messages, transparent assistant and thinking) were removed, and no `#history .item` rules replace them. History items lose their old backgrounds. The `.item.decision` rule above is now dead code.
- **CI row reads "read now ago" right after a poll** (`public/js/features/ship.js`): `ago()` returns "now" when less than a minute has passed, and the template appends " ago" to it. Special-case "now".
- **The PR screen's `next` is always empty, behind a dead ternary** (`public/js/features/ship.js`): `next: held ? "" : t.status === "pr_open" ? "" : ""` is always "". The R4 muted line therefore never says what happens next on the PR screens. Done, Ship failed, Failed and Merged also pass an empty `next`. Either drop the ternary, or put the next step into `next`.
- **Now is rebuilt on every ticket or item event, which loses what the user has typed** (`public/js/core/drawer.js`): renderHead (on every ticket SSE event) and renderItems now call renderNow, which rebuilds the body and the bar. A note being typed in the spec or plan feedback box, an edited check command, an expanded "Show N more" list and a half-answered question are all reset whenever an event arrives. Before this change, the header refresh didn't touch the cards. Consider rebuilding Now only when the status or the relevant item changes.
- **Two tests share and change the same seeded PR ticket** (`test/e2e/lab.spec.ts`): "hold the merge…" and "PR open: the rows…" both use "Seed PR open", and the hold test changes its draft state. If the tests run in parallel, the PR-open assertion "it merges when CI is green" can see a held PR. Give the hold test its own seed.
- **The hold/release test doesn't check the release command; the draft test has no positive control** (`test/features/ship/ship.test.ts`): Release only checks `draft === false` and never asserts that `pr ready <url>` was called without `--undo`. "a draft PR with green CI is not merged" would also pass if this setup never merged anyway. Assert the release gh call, and run the same poll with `isDraft: false` to show that it merges.

## Round 2: passed

2026-12-13 07:30:16 UTC · strong (high), opus

The change builds what the spec and plan describe. The drawer now has Now, History and Debug tabs, and each status has its own Now screen, registered by the feature that owns it. On the server, the lab now saves the last CI result in `ship_ci`, adds hold and release routes, and can retry failed checks without an agent run (the runner's cancel path was extended so that a retry can be cancelled). Every acceptance criterion and every test the plan names is in the change. Nothing blocks. What I found are small gaps: one edge case against R6's "nothing left out", an awkward "read now ago" label, and empty "what happens next" text on several screens.

### Acceptance criteria

- ✓ **AC1**: drawer.js `select()` calls `show("now")`. e2e test "a ticket opens on Now, whatever tab was open before…"
- ✓ **AC2**: `renderNow` writes `#d-turn` with class `turn you` (attention colour in drawer.css), then the title, then `#d-sub` with the repo, the heads (issue/PR links) and `next`. The branch, tier and composer were removed from `renderHead`. e2e tests check `#d-turn` text, that there is no `#d-sub code`, and that the follow-up box is hidden
- ✓ **AC3**: gates.js `docNow`: `ol.criteria` with `code` ids. When there are more than 8, it shows 5 plus "Show N more". e2e long ticket: Show 9 more, then 14. An 8-criteria list shows all 8 by code (`list.length > 8`)
- ✓ **AC4**: `#now-bar` is sticky and outside `#now-body`'s scroll. The Send back validity check is kept. e2e "spec review…" scrolls to the top and checks the buttons are in view; e2e "Send back on the spec" covers the empty note
- ✓ **AC5**: The `cmd` input in `docNow` is sent as `checkCommand`. Plancheck findings appear when `!approved && !passed`. e2e "plan review" and the long-ticket test (`.plancheck-findings`)
- ✓ **AC6**: requests.js `registerNow("needs_input")` renders `renderRequest(it, {live:true})` (today's form). e2e requests test updated, plus "a tool request is denied and a question declined, both on Now"
- ✓ **AC7**: checks.js `checks_failed` screen: command, exit code, `pre.tail` with the last 20 lines, Full output details. Retry route in checks/index.ts with `fixRound=maxFixRounds`. Unit tests for retry pass and fail; e2e "checks failed"
- ✓ **AC8**: ship.js `prRows`, decided, `changesList`, Hold/Ask bar, `costLine`. review/index.ts now stores `criteria` in meta. e2e "PR open: the rows, decided, changes, cost; no spec and no raw diff"
- ✓ **AC9**: `ciCell` shows "not checked yet" or "No CI: the lab won't merge; merge it on GitHub". e2e "PR open: CI not read yet, and no CI at all"
- ✓ **AC10**: `shipper.hold` (409 when merged or closed, 502 on a gh error, row unchanged), `/hold` and `/release` routes, client Hold/Release. The existing isDraft guard stops the merge. Unit hold test and "a draft PR with green CI is not merged"; e2e hold/release
- ✓ **AC11**: `saveCi` in `watch()`, the `ship_ci` migration, `ciOf` in detail. Unit test "an open PR's CI is kept per check…" reads the result back with a new lab on the same db
- ✓ **AC12**: `pr_needs_you` shows the `stuck`/`merge`/`conflict` ship note as `p.reason` at the top. e2e "PR needs you: the reason is at the top, with the reply box"
- ✓ **AC13**: `activityNow`/`activity()` in drawer.js; renderItems re-renders on item and delta events. The queued screen says "Waiting for a free slot." e2e "running shows the current activity; queued…"
- ✓ **AC14**: The merged screen shows "Merged.", the PR link and `costLine`. Detail gives `changes` null and `changesError` once the worktree is gone, and Open diff is hidden. Unit "the detail has no changes…"; e2e merged checks that there is no Open diff
- ✓ **AC15**: gates.js `renderDoc` folds older versions under "Spec vN · sent back: feedback". `registerItem("tool", null)`. e2e long-ticket test checks the old-doc summary, that History has no `.item.tool`, and "Tool calls (250)" in Debug
- ✓ **AC16**: `placeReply` hides `#followup` unless `status.followUp`. e2e spec review checks it is hidden on Now and History, and the checks failed test checks it is visible
- ✓ **AC17**: index.html `#d-menu` holds `#d-cancel`, hidden unless cancellable. The Cancel e2e test uses the menu; the merged e2e test checks `#d-menu` is hidden
- ✓ **AC18**: `renderHead` adds `unseen` to `#tab-now` when the turn becomes "you" off Now; `show("now")` clears it. e2e "the Now tab is marked…"
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed (518 items, shaped like #27). e2e long-ticket test checks Approve and build is in view and that History and Debug render. Opening the real #27 is left as a manual check (see the R23 finding)
- ✓ **AC20**: lab.spec.ts covers spec/plan approve and send back, the check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR, the diff dialog, the PR link and Debug. The e2e suite has to be run locally

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read" (with a new lab on the same db)
- ✓ **ship.test: hold makes a draft, no merge while draft, release marks ready**: "hold makes the PR a draft and release marks it ready…" plus "a draft PR with green CI is not merged". The release `pr ready` call is checked only in e2e
- ✓ **ship.test: hold on merged PR 409, no pr ready; gh error 502 leaves held unchanged**: Covered inside the combined hold test
- ✓ **ship.test: fileStats counts lines ignoring +++/---**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **ship.test: detail has no changes once worktree removed**: "the detail has no changes and says why once the worktree is removed"
- ✓ **checks.test: retry pass moves on, fail returns with new output, no agent run**: Two tests: "retry runs the agreed checks again without an agent run: a pass moves on" and "a retry that fails again returns to checks_failed with the new output". A cancel test was also added
- ✓ **checks.test: retry refused unless checks failed (409)**: "retry is refused unless the checks failed"
- ✓ **test/core/ui-doc.test.ts**: New file: `sections` split and the three `criteria` shapes with a continuation line
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 spec versions (v1 sent back), a plan with 14 ACs, 250 tool pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck. E2E_SEED adds the status seeds
- ✓ **test/e2e/lab.spec.ts selector updates and new tests (AC1, AC2-4, AC5, AC6, AC7, AC8-10, AC13, AC15, AC16, AC17, AC18, AC19)**: Selectors updated (History tab, Send back, the `#d-menu` cancel), and each named test was added, some merged into combined tests
- ✓ **test/e2e/screenshots.spec.ts**: Selectors updated. The "Now screens" test takes a screenshot of each seeded screen, the long ticket and its History, and the live spec, tool and question screens

### Suggestions

- **Text in the acceptance-criteria section that isn't an AC line is dropped** (`public/js/features/gates.js`): `docNow` replaces the whole `/acceptance criteria/i` section with `ol.criteria`, built from `criteria(sec.text)`. Any line in that section that doesn't match the AC pattern and isn't indented is lost: an intro sentence, a Given/When/Then line that isn't indented, or a whole section written without AC ids (that one renders as an empty list). R6 says nothing from the document may be left out. Fix: when `criteria()` returns nothing, render the section with `md` as before; otherwise also render the lines that didn't match.
- **The CI row says "read now ago" when CI was read less than a minute ago** (`public/js/features/ship.js`): `prRows` renders `read ${ago(ci.readAt)} ago`. `ago()` in board.js returns "now" for anything under a minute, so the row reads "read now ago". Fix: special-case "now", or reword the label, e.g. "read: 5m ago" / "read just now".
- **Many screens leave "what happens next" empty in the muted line** (`public/js/features/ship.js`): R4 says the muted line ends with what happens next. The PR open and PR needs you screens, done, ship failed, merged/closed, failed, interrupted and cancelled all return `next: ""`. On the PR screen it is a dead ternary: `next: held ? "" : t.status === "pr_open" ? "" : ""`. For pr_open the `say` text partly covers it. Give each screen a real `next` (for example "Release hold to let it merge" or "reply to send the agent back"), and remove the dead ternary.
- **Clicking Retry twice can start two check runs** (`src/features/checks/index.ts`): The retry route only checks that the status is `checks_failed`. `verify` sets `checking` itself, so a quick second POST may get past the guard before that happens. The second call would then overwrite the AbortController in `retries`, and Cancel could no longer stop the first run. Fix: refuse when `retries.has(id)`, or set the status to `checking` before calling `verify`. The client could also disable the Retry button while the request is in flight.
- **The release unit test doesn't check that `pr ready` (without --undo) was called** (`test/features/ship/ship.test.ts`): The hold/release test only checks that `ciOf().draft` becomes false after release. The plan says the test checks both gh calls. The e2e hold test does check `["pr","ready",url]`, so this is covered, but the unit test could assert it too.
- **R23 still needs a manual check against #27's real data**: The long-ticket e2e seed has #27's shape but not its real data (the sandbox can't read lab.db). The plan says so too. Before merging, the user should open #27 in their own lab and look at the plan, PR and History screens.
