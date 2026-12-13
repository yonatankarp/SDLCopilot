# Review: UI: a "Now" screen per ticket state; the log moves to History

| | |
|---|---|
| Ticket | `t-mxlhdmib-c7a7` |
| Rounds | 14 |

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

## Round 1: 2 blocking, sent back to the build

2026-12-13 07:38:33 UTC · strong (high), opus

The change mostly does what the spec and plan ask. It adds the Now, History and Debug tabs, gives each status its own Now screen, keeps the CI result in `ship_ci`, adds hold/release and retrying failed checks, and adds the unit and e2e tests the plan names. One bug blocks: the spec/plan review screen replaces the whole "Acceptance criteria" section with whatever the strict AC regex picks up, so any other text in that section is silently dropped. That breaks R6's "nothing from the document is left out". I checked the code by reading it, within a tight budget; I did not run anything. Each row cites where its evidence is.

### Acceptance criteria

- ✓ **AC1**: `drawer.js` `select()` calls `show("now")`; e2e test 'a ticket opens on Now, whatever tab was open before…'
- ✓ **AC2**: `renderNow` builds `#d-turn` with the `.turn.you` style, `#d-title`, and `#d-sub` with repo · issue · next. The branch, tier and composer were removed from `index.html` and `renderHead`. e2e 'spec review…' and 'opens on Now' (`#d-sub code` count 0)
- ≠ **AC3**: `gates.js` `docNow` shows 5 of more than 8 criteria plus 'Show N more', and all criteria when there are 8 or fewer. However, any text in the AC section that isn't a parsed criterion is dropped (see the blocking finding). e2e long ticket: Show 9 more, 5→14
- ✓ **AC4**: `#now-bar` is sticky, holding the note, Approve and Send back. Send back with an empty note calls `setCustomValidity`. e2e 'spec review…' (in viewport after scrollTop=0) and 'Send back on the spec…'
- ✓ **AC5**: `docNow` has the `cmd` input, sends `checkCommand`, and shows `.plancheck-findings`. e2e 'plan review…' and the long ticket
- ✓ **AC6**: `requests.js` `registerNow("needs_input")` uses `renderRequest(live:true)`. e2e 'the agent's requests…' and 'a tool request is denied and a question declined'
- ✓ **AC7**: `checks.js` `checks_failed` screen (tail of 20 lines, Full output, Retry/Reply/Cancel). `checks/index.ts` retry route. Unit tests for retry pass and fail. e2e 'checks failed…'
- ✓ **AC8**: `ship.js` `prRows`, decided, `changesList`, Hold and Ask for a change, `costLine`. e2e 'PR open: the rows…' checks there is no pre and no spec
- ✓ **AC9**: `prRows` CI cell 'not checked yet' and 'No CI: the lab won't merge; merge it on GitHub'. e2e 'PR open: CI not read yet, and no CI at all'
- ✓ **AC10**: `ship.ts` `hold()`, the routes in `ship/index.ts`, and the existing `isDraft` guard. Unit tests for hold/release, 502 and 409, and 'a draft PR with green CI is not merged'. e2e hold/release
- ✓ **AC11**: `saveCi` in `watch()` and `ciOf`, `ship_ci` migration. ship.test 'an open PR's CI is kept per check' checks a new lab on the same db
- ✓ **AC12**: `ship.js` `pr_needs_you` shows `p.reason` from a stuck/merge/conflict ship item. e2e 'PR needs you: the reason is at the top'
- ✓ **AC13**: `drawer.js` `activityNow`/`activity()`; running and queued registrations. e2e 'running shows the current activity; queued…'
- ✓ **AC14**: `ship/index.ts` detail sets `changesError` 'The worktree is removed'; the merged Now screen in `ship.js`. Unit test and e2e (no Open diff)
- ✓ **AC15**: `gates.js` `renderDoc` folds old versions as 'Spec vN · sent back: …'; `registerItem("tool", null)`. e2e long ticket: History old-doc, no `.item.tool`, Debug lists calls
- ✓ **AC16**: `placeReply()` hides `#followup` unless `followUp`. e2e: spec review hidden on Now and History, checks failed visible; follow-up sending covered by the first e2e
- ✓ **AC17**: `index.html` `#d-menu` with `#d-cancel`; `renderHead` hides it when not cancellable. e2e 'Cancel on a ticket…' through the menu; merged: `#d-menu` hidden
- ✓ **AC18**: `renderHead` adds `unseen` to `#tab-now` when it becomes the user's turn off Now; `show("now")` clears it. e2e 'the Now tab is marked…'
- ✓ **AC19**: The `E2E_LONG_TICKET` seed and the e2e long-ticket test (Approve in viewport, History and Debug render). A manual check on real #27 is still needed, as the plan notes
- ✓ **AC20**: `lab.spec.ts` covers approve/send back, check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR, diff, links and Debug. The checks pass; the e2e suite needs a local run

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: test/features/ship/ship.test.ts:476
- ✓ **ship.test: hold/release gh calls; a draft with green CI is not merged**: ship.test.ts:505 and :525
- ✓ **ship.test: hold on merged PR 409, no pr ready; gh error 502, held unchanged**: combined into ship.test.ts:505
- ✓ **ship.test: fileStats counts added/removed ignoring +++/---**: ship.test.ts:466
- ✓ **ship.test: detail has no changes once worktree removed**: ship.test.ts:494
- ✓ **checks.test: retry pass moves on / fail returns to checks_failed, no agent run**: checks.test.ts:176 and :193 (split into two tests)
- ✓ **checks.test: retry refused unless checks failed (409)**: checks.test.ts:208
- ✓ **test/core/ui-doc.test.ts**: new file: sections, and criteria shapes with continuation lines
- ✓ **test/e2e/serve.ts long-ticket seed (E2E_LONG_TICKET)**: set in playwright.config.ts env; used by the long-ticket e2e ('Long ticket', lab/long, 14 ACs, Spec v1 sent back)
- ✓ **lab.spec.ts selector updates**: History/Now tabs, #now-body, Send back, #d-menu then #d-cancel
- ✓ **e2e: opens on Now (AC1)**: lab.spec.ts:307
- ✓ **e2e: spec review (AC2–AC4)**: lab.spec.ts:347 and :76
- ✓ **e2e: plan review editable command (AC5)**: lab.spec.ts:370
- ✓ **e2e: question answered on Now (AC6)**: lab.spec.ts:96 and :550
- ✓ **e2e: checks failed (AC7)**: lab.spec.ts:386
- ✓ **e2e: PR open rows, decided, changes, hold/release (AC8–AC10)**: lab.spec.ts:405, :428, :436
- ✓ **e2e: running shows activity (AC13)**: lab.spec.ts:455
- ✓ **e2e: History folds old spec, no tool calls; Debug lists them (AC15)**: lab.spec.ts:327
- ✓ **e2e: reply box only where possible (AC16)**: spread across :307, :347, :386, :455
- ✓ **e2e: Cancel lives in the menu (AC17)**: lab.spec.ts:126 and :455
- ✓ **e2e: Now tab marked (AC18)**: lab.spec.ts:471
- ✓ **e2e: long ticket (AC19)**: lab.spec.ts:327
- ✓ **screenshots.spec.ts: selectors updated, Now screens and long ticket**: screenshots.spec.ts:89 'Now screens' with its own seeded server in playwright.screenshots.config.ts

### Blocking

- **Review screen drops any acceptance-criteria text the regex doesn't parse** (`public/js/features/gates.js`): `docNow` replaces the whole section whose title matches /acceptance criteria/ with `ol.criteria` built from `criteria(sec.text)`. In `doc.js`, `criteria()` keeps only lines that match the `AC\d+` pattern, plus indented continuation lines. It throws away everything else: intro text, unindented wrapped lines, sub-headings, and criteria written as `- Given …` without ids. If no line matches, the whole section disappears and nothing replaces it. R6 says "Nothing from the document is left out", and R23 asks for checking against real data like #27's. Fix: when `criteria()` finds nothing, render the section as markdown. Otherwise, keep the lines that don't parse, either as their own paragraphs or appended to the previous criterion, and add a unit test for that case.
- **AC3 is changed**: `gates.js` `docNow` shows 5 of more than 8 criteria plus 'Show N more', and all criteria when there are 8 or fewer. However, any text in the AC section that isn't a parsed criterion is dropped (see the blocking finding). e2e long ticket: Show 9 more, 5→14

### Suggestions

- **Now is rebuilt from scratch on every render, which loses the note being typed and the 'Show more' expansion** (`public/js/core/drawer.js`): `renderNow()` calls `replaceChildren` on `#now-body` and `#now-bar` every time `renderItems` or `renderHead` runs, for example on a ticket SSE event. On the review screen this throws away text in the note textarea and re-hides criteria the user expanded. On the question screen it resets the question index and the 'Other' text. The design note's R9 asks that live updates keep typed text and open sections. Fix: re-render Now only when the status or the relevant item changes, or carry the form state across renders.
- **`secs` was not moved into dom.js as the plan says** (`public/js/features/debug.js`): Plan step 6 moves `secs` to `dom.js` as `duration` and uses it in both places. `duration` was added to `dom.js`, but `debug.js` keeps its own, longer `secs`, so two duration formatters now exist.
- **The diff includes work outside this ticket's scope**: The diff also covers: the new-ticket dialog redesign (issue chip, 'Add a repo…', 'More'), the Debug tab rebuilt as a run explorer (`debug/model.js`, cards, filters), runner/sdk/recorder changes for Debug, issue-template placeholders and the design note for step 11. The spec's non-goals exclude changing the new-ticket dialog and redesigning Debug. If this is drift from the base branch (#69/#70 merged), ignore it. Otherwise, split it out.
- **Review failed lists unmet criteria by evidence, not by criterion text, and shows the whole review** (`public/js/features/review.js`): Unmet rows show `c.evidence ?? c.status` next to the id, not what the criterion says. The 'Blocking findings' heading is followed by the full rendered review (`md(it.text)`), which also includes suggestions. R9 asks for the blocking findings only.

## Round 1: 1 blocking, sent back to the build

2026-12-13 07:41:13 UTC · strong (high), opus

The drawer rebuild matches the spec and plan. There are three tabs, the Now screen comes from whichever feature owns the status, and the header is slimmer. On the server, the last CI result is now saved (`ship_ci`), there are hold and release routes, checks can be retried without an agent run, and `fileStats` gives the per-file changes. Every unit and e2e test the plan names is there. One thing blocks: the diff also carries a large amount of unrelated work, including a redesign of the new-ticket dialog and a rewrite of the Debug tab, and the spec rules both out.

### Acceptance criteria

- ✓ **AC1**: drawer.js `select()` calls `show("now")`; e2e "a ticket opens on Now, whatever tab was open before…"
- ✓ **AC2**: drawer.js `renderNow` renders #d-turn and #d-sub (repo · issue/PR links · next); gates.js says "approve the spec"; `renderHead` no longer shows branch, tier or composer; .turn.you uses the attention colour; e2e spec review test
- ✓ **AC3**: gates.js `docNow` uses `blocks()`, hides from 5 when there are more than 8, and adds a "Show N more" button; e2e long ticket checks Show 9 more and 5→14 visible; ui-doc.test.ts
- ✓ **AC4**: #now-bar sits outside the #now-body scroller (sticky); Send back with an empty note calls setCustomValidity/reportValidity; e2e "Send back on the spec" and the spec review test
- ✓ **AC5**: gates.js shows the cmd input and sends `checkCommand`; .plancheck-findings appear when `!approved && !passed`; e2e plan review and long ticket
- ✓ **AC6**: requests.js `renderRequest(it,{live:true})` keeps today's form, registered on needs_input; e2e agent requests and "a tool request is denied and a question declined, both on Now"
- ✓ **AC7**: checks.js checks_failed screen (command, exit/timed out, last 20 lines, Full output, Retry/Reply/Cancel); checks/index.ts retry route with fixRound=maxFixRounds; checks.test retry tests; e2e checks failed
- ✓ **AC8**: ship.js `prRows` (Checks/Review/CI), Decided without you, `changesList` (+/−, GitHub /files link, Open diff), Hold/Ask, `costLine`; no spec or raw diff; e2e "PR open: the rows…"
- ✓ **AC9**: `prRows` shows "not checked yet" when ci is null or readAt is 0, and the No CI text when checks are empty; e2e "PR open: CI not read yet, and no CI at all"
- ✓ **AC10**: ship.ts `hold()` (gh pr ready --undo / ready, 409 when merged or closed, 502 on gh error, draft saved only on success); the existing isDraft check stops the merge; ship.test hold and draft tests; e2e hold/release
- ✓ **AC11**: `ship_ci` migration, `saveCi` in `watch()`, `ciOf`, and the detail returns `ci`; ship.test reads it back from a new lab on the same db
- ✓ **AC12**: ship.js shows the reason from the last stuck/merge/conflict ship item for pr_needs_you; e2e "PR needs you: the reason is at the top"
- ✓ **AC13**: drawer.js `activityNow`/`activity()` (writing…/last tool/starting…), the queued screen says "Waiting for a free slot."; e2e running/queued test
- ✓ **AC14**: The detail returns changes null and changesError "The worktree is removed"; the merged screen shows Merged + PR link + changesList (no Open diff) + costLine; ship.test worktree test
- ✓ **AC15**: gates.js `renderDoc` folds older versions as "Spec vN · sent back: feedback"; `registerItem("tool", null)`; debug.js still lists the calls; e2e long ticket test
- ✓ **AC16**: `placeReply()` hides #followup unless status allows a follow-up; e2e spec review (no reply box) and checks failed (reply box)
- ✓ **AC17**: #d-menu details holds #d-cancel and is hidden when not cancellable; e2e Cancel test uses the menu; e2e merged has no menu
- ✓ **AC18**: `renderHead` adds the `unseen` class and aria-label when the turn becomes the user's off Now; `show("now")` clears it; e2e marker test
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed plus the e2e long ticket test; the manual check on the real #27 is left to the user, as the plan states
- ✓ **AC20**: lab.spec.ts updated to the new tabs and selectors, with tests covering each Now screen and the R22 actions

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read" (makes a new lab on the same store)
- ✓ **ship.test: hold/release, draft not merged**: "hold makes the PR a draft and release marks it ready…" and "a draft PR with green CI is not merged"
- ✓ **ship.test: hold on merged PR 409 / gh error 502**: Combined into the hold test: a 502 leaves draft unchanged, a 409 makes no pr ready call
- ✓ **ship.test: fileStats**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **ship.test: worktree removed**: "the detail has no changes and says why once the worktree is removed"
- ✓ **checks.test: retry pass/fail without agent run**: "retry runs the agreed checks again without an agent run: a pass moves on" and "a retry that fails again returns to checks_failed…"
- ✓ **checks.test: retry refused unless failed**: "retry is refused unless the checks failed" (409)
- ✓ **test/core/ui-doc.test.ts**: Tests for sections, criteria (3 shapes plus a continuation line) and blocks
- ✓ **test/e2e/serve.ts long ticket seed**: Used through E2E_LONG_TICKET in playwright.config.ts and the "Long ticket" e2e (spec v1 sent back, 14 ACs, plancheck findings, branch lab/long)
- ✓ **lab.spec.ts selector updates and new Now-screen tests**: The tests at lines 307–550 cover Now on open, long ticket, spec/plan review, checks failed, PR open/CI/hold, needs you, running, marker, review failed, failed/interrupted, ship screens, deny/decline
- ✓ **screenshots.spec.ts Now screens**: The "Now screens" test plus the second server in playwright.screenshots.config.ts

### Blocking

- **The diff includes the new-ticket dialog redesign, the Debug explorer rewrite and other unrelated changes, which the spec's non-goals rule out**: Beyond the drawer rebuild, the change carries a lot of other work: the issue picker becomes a button list with a chip (issues.js/.css), an "Add a repo…" flow replaces the inline GitHub field (repos.js, index.html), and the Models section is renamed "More" (models.js, forms.js). The Debug tab is rewritten with cards, filters and a run tree (debug.js, debug/model.js, debug.css). The run recorder, sdk.ts, runner.ts and the context feature record new meta (`loaded`, `parentToolUseId`, `runId`, `startedAt`). The issue-template placeholders change, and there is a step-11 design note with its docs test, plus 4 new e2e tests for the dialog. The spec's non-goals say "Changing … the new-ticket dialog" and "Redesigning the Debug tab, beyond taking the branch and model tier from the header", and the plan names none of these files. If this is #69/#70 work leaking in from a stale base, rebase onto main so that only #68's change is left. Otherwise, take it out of this PR.

### Suggestions

- **The PR, ready-to-merge and finished screens never fill in "what happens next"** (`public/js/features/ship.js`): R4 asks for the muted line to say what happens next. On the PR screen, `next` is `held ? "" : t.status === "pr_open" ? "" : ""`, which is always empty and is dead code. The done, ship_failed, merged and pr_closed screens also pass `next: ""`, so for those statuses the muted line shows only the repo and the links. Give each screen a short next step, for example "merges once CI and review pass" or "opens a PR on GitHub".
- **With no CI, the turn line reads "Nothing for you: merge it on GitHub when you're ready"** (`public/js/features/ship.js`): When `ci.checks` is empty, the turn stays "lab" and the line becomes "Nothing for you: merge it on GitHub…", which contradicts itself: the user does have to act. Either make it "Your turn: merge it on GitHub", or keep the neutral colour and put the instruction in `next`.
- **The item backgrounds for the conversation were deleted, not moved to #history** (`public/css/core/drawer.css`): The `#chat .item`, `#chat .item.user`, `#chat .item.tool` and `#chat .item.assistant/.thinking` background rules were removed, and no `#history` versions were added. In History, user messages lose their accent tint and the cards lose their surface background. Rename the selectors to `#history` instead of dropping them.
- **Now is rebuilt on every item or ticket event, so a typed Send back note and an opened "Show N more" are lost** (`public/js/core/drawer.js`): `renderItems()` and `renderHead()` always call `renderNow()`, which replaces `#now-body` and `#now-bar` with fresh nodes. If an item or ticket event arrives while the user is typing a note on spec or plan review, or after they opened Show more, the note text and the expansion are thrown away. Examples are a plancheck item, a ship note from a poll, or a status update. Keep the bar and the expansion when the status and document haven't changed, or keep the note's value across renders.

## Round 2: passed

2026-12-13 07:43:58 UTC · strong (high), opus

The change does what the spec and plan ask. The drawer has Now, History and Debug tabs, each status gets its Now screen from the feature that owns it, and the server work is in place: CI results kept in ship_ci, Hold and Release through gh pr ready, a checks retry with no agent run, and a cancel path for that retry. Every acceptance criterion and every planned test is present. Nothing blocks. The suggestions cover a diff that seems to include other issues' work, the manual check on #27, and a few UI details.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e 'a ticket opens on Now, whatever tab was open before'
- ✓ **AC2**: renderNow builds #d-turn/#d-title/#d-sub; the branch, tier and composer are gone from renderHead; e2e 'spec review…' and 'opens on Now' check #d-turn, #d-sub with no code, and the follow-up hidden
- ✓ **AC3**: gates.js docNow uses blocks() and hides from 5 when there are more than 8; the long-ticket e2e checks 'Show 9 more' with 5→14 visible; ui-doc.test.ts
- ✓ **AC4**: #now-bar is a sticky footer outside the #now-body scroll; e2e scrolls to the top and asserts the buttons are in viewport; 'Send back on the spec' asserts the validation message
- ✓ **AC5**: docNow has an editable cmd input and the plancheck findings block; e2e 'plan review' sends the edited command; the long-ticket e2e checks .plancheck-findings
- ✓ **AC6**: requests.js renderRequest(live:true) on Now via registerNow('needs_input'); e2e 'the agent's requests' plus 'a tool request is denied and a question declined'
- ✓ **AC7**: checks.js checks_failed screen with tail, Full output, Retry/Reply/Cancel; checks/index.ts retry route; checks.test.ts covers retry pass, fail, 409 and cancel; e2e 'checks failed…'
- ✓ **AC8**: ship.js prRows, decided, changesList, hold/ask bar, costLine; e2e 'PR open: the rows, decided, changes, cost; no spec and no raw diff'
- ✓ **AC9**: prRows shows 'not checked yet' or 'No CI: the lab won't merge…'; e2e 'PR open: CI not read yet, and no CI at all'
- ✓ **AC10**: ship.ts hold() with the 409/502 handling and the draft row; ship.test hold/release plus 'a draft PR with green CI is not merged'; e2e hold/release
- ✓ **AC11**: saveCi in watch(), ciOf, detail.ci; ship.test 'an open PR's CI is kept…' reads it back from a new lab on the same db
- ✓ **AC12**: pr_needs_you shows a p.reason from the stuck/merge/conflict ship note; e2e 'PR needs you: the reason is at the top'
- ✓ **AC13**: activityNow/activity() in drawer.js, registered for running/checking/reviewing/shipping/plan_checking; queued screen; e2e 'running shows the current activity…'
- ✓ **AC14**: detail sets changesError 'The worktree is removed'; the merged screen has prLink, changesList and costLine; ship.test 'worktree is removed'; e2e merged has no Open diff
- ✓ **AC15**: gates.js renderDoc folds older versions as old-doc; registerItem('tool', null); long-ticket e2e checks 'Spec v1 · sent back: Be shorter', no .item.tool, and Debug lists the calls
- ✓ **AC16**: placeReply hides #followup unless followUp; the e2e spec review checks both tabs; checks failed shows the reply box
- ✓ **AC17**: #d-menu details holds #d-cancel and is hidden when not cancellable; e2e 'Cancel on a ticket waiting for you' uses the menu; the merged e2e checks the menu is hidden
- ✓ **AC18**: renderHead adds the 'unseen' class on a status change to 'your turn' while tab !== now, and show('now') clears it; e2e 'the Now tab is marked…'
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed (about 250 tool pairs, 2 spec versions, 14 ACs); the long-ticket e2e checks Approve in viewport, History and Debug. The manual check on #27 is still due per the plan
- ✓ **AC20**: lab.spec.ts covers approve/send back, check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR (ready to merge, ship failed, local merge tests), view diff, links, Debug

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: test/features/ship/ship.test.ts:476
- ✓ **ship.test: hold/release gh calls; a draft with green CI is not merged**: ship.test.ts:505 (hold/release) and :525 'a draft PR with green CI is not merged'
- ✓ **ship.test: hold on a merged PR → 409, no pr ready; gh error → 502, held unchanged**: Folded into ship.test.ts:505, which asserts both cases
- ✓ **ship.test: fileStats counts added/removed ignoring +++/---**: ship.test.ts:466
- ✓ **ship.test: detail has no changes once worktree removed**: ship.test.ts:494
- ✓ **checks.test: retry without agent run, pass moves on / fail returns with new output**: checks.test.ts:176 and :193 (split in two)
- ✓ **checks.test: retry refused unless checks failed**: checks.test.ts:208
- ✓ **test/core/ui-doc.test.ts**: New file covering sections, criteria shapes and continuation, and blocks
- ✓ **test/e2e/serve.ts E2E_LONG_TICKET seed**: serve.ts:171, 'Long ticket' in plan_review with spec v1 sent back 'Be shorter'
- ✓ **lab.spec.ts selector updates**: History tab, #now-body, Send back, #d-menu cancel
- ✓ **e2e: opens on Now (AC1)**: lab.spec.ts:307
- ✓ **e2e: spec review (AC2–AC4)**: lab.spec.ts:347 and :76
- ✓ **e2e: plan review editable check command (AC5)**: lab.spec.ts:370
- ✓ **e2e: question answered on Now (AC6)**: lab.spec.ts:96 and :550
- ✓ **e2e: checks failed last 20 lines, full output, Retry (AC7)**: lab.spec.ts:386
- ✓ **e2e: PR open rows, decided, changes, hold and release (AC8–AC10)**: lab.spec.ts:405, :428, :436
- ✓ **e2e: running shows current activity (AC13)**: lab.spec.ts:455
- ✓ **e2e: History folds old spec, no tool calls; Debug lists them (AC15)**: lab.spec.ts:327
- ✓ **e2e: reply box only where possible (AC16)**: lab.spec.ts:347 (absent), :386/:405 (present)
- ✓ **e2e: Cancel lives in the menu (AC17)**: lab.spec.ts:126 and the merged case in :455
- ✓ **e2e: Now tab marked when your turn (AC18)**: lab.spec.ts:471
- ✓ **e2e: long ticket decision in view (AC19)**: lab.spec.ts:327
- ✓ **screenshots.spec.ts: selectors and Now screens**: screenshots.spec.ts:89 'Now screens'; playwright.screenshots.config.ts adds the seeded server

### Suggestions

- **The diff includes work from other issues (Debug explorer, new-ticket dialog, design note, issue templates)**: The diff rewrites debug.js and adds debug/model.js, redesigns the issue picker and repo menu, adds step 11's design note and changes the issue templates. The spec's non-goals exclude all of these. debug/model.js already exists in the main checkout, so this looks like a stale diff base, not new scope. Before merging, check that the PR against main contains only #68's changes.
- **R23 still needs the manual check on #27**: The e2e suite covers this with a seeded ticket shaped like #27. The plan says the user should open #27 in their own lab before merging. Record which ticket was used and what showed above the fold (design-note rule R8).
- **The unmet criteria show the review's evidence, not the criterion's text** (`public/js/features/review.js`): review_failed shows each unmet criterion as its id plus `c.evidence ?? c.status`. The plan asked for 'code id plus text'. The review meta has no criterion text, so the id plus evidence is reasonable. You could add the criterion text from the spec item so the user can read what the criterion was.
- **Hold and Release errors (including 'already merged/closed') appear only in an alert** (`public/js/features/ship.js`): R11 says the screen says so when the PR has already merged or closed. Today the 409 or 502 message goes through report(), which calls alert(). It works, but showing it inline on the PR screen would match R10 of the design note ('Errors are readable' on the Now screen).
- **'Show N more' collapses again when Now re-renders** (`public/js/features/gates.js`): renderNow rebuilds #now-body on every item or ticket event. If the user has expanded the criteria and an event arrives during review, the list folds back to 5. Keep the expanded state in a module variable, keyed by the item id.

## Round 1: 1 blocking, sent back to the build

2026-12-13 07:47:54 UTC · strong (high), opus

The drawer rebuild follows the plan closely. It adds Now, History and Debug tabs, a Now screen for each status, the menu in the header, the stored CI result, Hold/Release and checks Retry, and tests for every AC. However, the diff also carries a separate change that the spec rules out: a new needs_decision status that alters how statuses move after a fix run, plus edit-diff request rendering, new test-file permissions, fix-prompt rewrites and a status label rename. That blocks until it is split out. A few smaller UI issues are left as suggestions.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"), which sets tab; e2e 'a ticket opens on Now, whatever tab was open before'
- ✓ **AC2**: renderNow builds #d-turn with .turn.you (attention colour), the title, and #d-sub with the repo, heads (issue/PR links) and next; renderHead no longer shows branch, tier or composer; e2e checks #d-turn and that #d-sub has no code element
- ✓ **AC3**: gates.js docNow: hideFrom = total>8 ? 5 : Infinity, a 'Show N more' button, code ids; doc.js blocks(); e2e long ticket checks 'Show 9 more' and 5→14 rows. The 8-criteria case is only covered by the code path, not by a test
- ✓ **AC4**: #now-bar is a sibling of the scrolling #now-body (sticky); e2e scrolls #now-body to the top and Approve and the feedback field stay in view; 'Send back on the spec' e2e checks the validity message
- ✓ **AC5**: docNow plan: editable cmd input sent with approve; plancheck findings shown when !approved && !passed; e2e 'plan review' and long ticket .plancheck-findings
- ✓ **AC6**: requests.js renderRequest(live:true) and registerNow('needs_input'); e2e 'the agent's requests' and 'a tool request is denied and a question declined'
- ✓ **AC7**: checks.js checks_failed screen (tail of 20 lines, Full output details, Retry/Reply/Cancel); checks/index.ts retry route with fixRound=maxFixRounds; checks.test retry pass/fail tests; e2e checks failed
- ✓ **AC8**: ship.js prRows (Checks/Review/CI), Decided without you, changesList with +/− and GitHub/Open diff links, Hold/Ask for a change bar, costLine; review meta now stores criteria; e2e 'PR open: the rows...'
- ✓ **AC9**: detail returns ci null when readAt is 0 → 'not checked yet'; empty checks → 'No CI: the lab won't merge; merge it on GitHub'; e2e 'CI not read yet, and no CI at all'
- ✓ **AC10**: shipper.hold (gh pr ready --undo / pr ready, 409 when merged/closed, 502 on gh error with draft unchanged); hold/release routes; existing isDraft guard; ship.test hold and 'a draft PR with green CI is not merged'; e2e hold/release
- ✓ **AC11**: ship_ci migration, saveCi in watch(), ciOf; ship.test "an open PR's CI is kept per check" reads it back via a new lab on the same store
- ✓ **AC12**: ship.js pr_needs_you shows p.reason from the last stuck/merge/conflict ship item; e2e 'PR needs you: the reason is at the top'
- ✓ **AC13**: activityNow/activity() in drawer.js, re-rendered on item/delta events; registered for running, checking, reviewing, plan_checking and shipping; queued says 'Waiting for a free slot.'; e2e 'running shows the current activity'
- ✓ **AC14**: merged screen: 'Merged.' with PR link, changesList (no Open diff, changesError shown), costLine; ship.test 'the detail has no changes and says why once the worktree is removed'; e2e merged
- ✓ **AC15**: gates.js renderDoc folds older versions as 'Spec vN · sent back: feedback'; registerItem('tool', null); thinking in details; e2e long ticket checks old-doc, no .item.tool, and Debug lists calls
- ✓ **AC16**: placeReply hides #followup unless status(t).followUp; e2e spec review checks it is hidden on Now and History, and the checks-failed test checks it is visible
- ✓ **AC17**: index.html #d-menu details holding #d-cancel; renderHead hides it unless cancellable; e2e 'Cancel on a ticket waiting for you' via the menu; merged test expects #d-menu hidden
- ✓ **AC18**: renderHead compares lastStatus and adds .unseen when it becomes your turn off Now; show('now') clears it; e2e 'the Now tab is marked...'
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seeds about 500 items shaped like #27; e2e long ticket checks Approve and build is in view without scrolling, History and Debug render. The manual check on the real #27 is left to the user, as the plan notes
- ✓ **AC20**: lab.spec.ts updated and extended over all R22 actions (approve/send back, check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR, diff, PR link, Debug). Per the plan the suite runs locally, not in the sandbox

### Planned tests

- ✓ **ship.test: an open PR's CI is kept per check and read back after a restart**: test "an open PR's CI is kept per check, with when it was read" (new lab on the same store reads detail.ci)
- ✓ **ship.test: hold turns the PR into a draft and the lab doesn't merge it; release marks it ready**: Split into 'hold makes the PR a draft and release marks it ready...' and 'a draft PR with green CI is not merged'. Release is checked through ciOf draft=false rather than through the gh args
- ✓ **ship.test: hold on a merged PR answers 409 and calls no pr ready**: Inside the combined hold test: 409 'already merged' and no 'ready' calls after it
- ✓ **ship.test: a gh error on hold answers 502 and leaves held unchanged**: Inside the combined hold test: failReady('boom') → 502, draft unchanged
- ✓ **ship.test: fileStats counts added and removed lines per file, ignoring +++ and ---**: test of the same name
- ✓ **ship.test: the detail has no changes and says why once the worktree is removed**: test of the same name
- ✓ **checks.test: retry runs the agreed checks again without an agent run (pass moves on, fail returns to checks_failed)**: Two tests: 'retry runs the agreed checks again without an agent run: a pass moves on' and 'a retry that fails again returns to checks_failed with the new output' (calls.length 1)
- ✓ **checks.test: retry is refused unless the checks failed**: test of the same name, expects status 409
- ✓ **test/core/ui-doc.test.ts**: New file testing sections, criteria in the three shapes plus continuation lines, and blocks
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 spec versions (v1 sent back), plan with 14 ACs, 250 tool/tool_result pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck; plus E2E_SEED tickets
- ✓ **lab.spec.ts: selector updates**: History tab, #now-body/#now-bar, 'Send back', #d-menu + #d-cancel
- ✓ **lab.spec.ts: a ticket opens on Now, whatever tab was open before**: test 'a ticket opens on Now, whatever tab was open before; History has no tool calls and Debug does'
- ✓ **lab.spec.ts: spec review (whose turn, Show more, bar in view, Send back needs a note)**: 'spec review: whose turn, compact criteria with Show more, a bar that stays in view, no reply box', with the note check in 'Send back on the spec'
- ✓ **lab.spec.ts: plan review: editable check command**: test 'plan review: the check command is editable and the approved one is kept'
- ✓ **lab.spec.ts: a question is answered on Now**: updated 'the agent's requests' test, plus 'a tool request is denied and a question declined, both on Now'
- ✓ **lab.spec.ts: checks failed: last 20 lines, full output, Retry**: test 'checks failed: the command, the last 20 lines, the full output, the reply box and Retry'
- ✓ **lab.spec.ts: PR open: rows, decided, changes, hold and release**: tests 'PR open: the rows...', 'PR open: CI not read yet, and no CI at all', 'hold the merge turns the PR into a draft; release hold marks it ready'
- ✓ **lab.spec.ts: running shows the current activity**: test 'running shows the current activity; queued...; merged...'. It checks the activity text, not live updates
- ✓ **lab.spec.ts: History folds the old spec and has no tool calls; Debug lists them**: in the long ticket test
- ✓ **lab.spec.ts: the reply box only where a reply is possible**: Spread over the spec review (hidden on Now and History), checks failed, PR open and running/merged tests rather than one named test
- ✓ **lab.spec.ts: Cancel lives in the menu**: 'Cancel on a ticket waiting for you closes it' uses #d-menu; the merged test expects the menu hidden
- ✓ **lab.spec.ts: the Now tab is marked when it becomes your turn**: test 'the Now tab is marked when it becomes your turn while you are on History'
- ✓ **lab.spec.ts: the long ticket**: test 'the long ticket: the decision is in view on Now without scrolling...'
- ✓ **screenshots.spec.ts: selectors and a screenshot per Now screen plus the long ticket**: 'Now screens' test with a second server in playwright.screenshots.config.ts

### Blocking

- **Out-of-scope change: new needs_decision status and fix-run 'Needs you' stop** (`src/core/runner.ts`): The diff adds a core status `needs_decision` (src/core/statuses.ts) and a runner branch: after a fix run, `leftForYou()` stops the ticket there instead of going on to the checks and review. It also changes `changesTest` so a Write that creates a new test file no longer asks, rewrites the fix prompts (checks/prompts.ts, review/prompts.ts), renames the 'In review' label to 'Reviewing', adds the Edit/Write diff view for requests (editdiff.js), and updates docs/guide/review.md. None of this is in the spec or the plan. The spec's Non-goals say 'Changing ... how statuses move' is out of scope, and this changes exactly that. It also loosens a safety rule (test protection) without review against a spec. Move it to its own ticket or PR (the test mentions #67).

### Suggestions

- **CI row can read 'read now ago'** (`public/js/features/ship.js`): `ago()` returns "now" when less than a minute has passed, and prRows prints `read ${ago(ci.readAt)} ago`. The result is 'read now ago'. Special-case 'now', or drop the trailing 'ago' in that case.
- **state.detail (ci, held, changes, decided) is not refreshed when the status changes while the drawer is open** (`public/js/core/events.js`): SSE `ticket` events update the ticket and re-render Now, but `state.detail` is only loaded in `select()`. A ticket that moves done → pr_open, or gets its CI read by a poll, keeps showing stale CI rows, Changes and held state until it is reopened. R2 asks that Now updates to the new status. Reload the detail when the status changes.
- **History item backgrounds dropped with #chat rules** (`public/css/core/drawer.css`): The `#chat .item` rules (surface background, tinted user bubble, transparent assistant/thinking) were removed and not re-added as `#history .item`. History cards lose their previous styling. The dead `#items .item.decision` rules also remain.
- **Now is rebuilt on every ticket/item/delta event, resetting typed input** (`public/js/core/drawer.js`): renderItems/renderHead replace `#now-body` and `#now-bar` on each SSE event for the selected ticket. Any event during spec/plan review or a question wipes a typed note, an edited check command, an expanded 'Show N more' or the question step. The old conversation also re-rendered on events, but the decision now lives only on Now. Consider skipping the re-render when the status has not changed.
- **Retry can be started twice and runs outside a runner slot** (`src/features/checks/index.ts`): The 409 guard depends on the status being `checks_failed`. If `verify` sets `checking` only after an await, a double-click starts two retries, and the second overwrites the AbortController in `retries`. The Retry button is also never disabled. Disable the button while the request runs, and set `checking` synchronously in the route.
- **duration() added but debug.js still has its own secs** (`public/js/core/dom.js`): Plan step 6 says to move `secs` from debug.js into dom.js and use it in both places. Only the dom.js half was done.

## Round 2: 1 blocking, sent back to the build

2026-12-13 07:50:11 UTC · strong (high), opus

The drawer rebuild does what the spec and plan ask. It adds the three tabs, a Now screen for each status, read-only History with old versions folded, the branch and model tiers on Debug, Cancel in the header menu, saved CI results, Hold and Release, and Retry for failed checks, and every named test is there. It blocks on one thing: the change also carries work from other tickets (#67, #69) that isn't in the plan. That work adds a new `needs_decision` status and changes when a fix run must ask you before touching tests. The spec rules out changing how statuses move.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"). e2e: "a ticket opens on Now, whatever tab was open before..."
- ✓ **AC2**: renderNow builds #d-turn with the turn.you/.lab class, #d-title, and #d-sub (repo, issue/PR links from the head functions, next). renderHead no longer shows branch, tier or composer, and the reply box is hidden for spec_review. Checked in the e2e spec review test.
- ✓ **AC3**: gates.js docNow: hideFrom = total > 8 ? 5 : Infinity, AC ids in <code> inside ol.criteria, and a "Show N more" button. Long-ticket e2e checks Show 9 more → 14 items.
- ✓ **AC4**: #now-bar sits outside the scrolling #now-body (sticky). Send back with an empty note sets a custom validity message and sends nothing. e2e spec screen and Send back tests.
- ✓ **AC5**: The plan screen has an editable cmd input that is sent on approve. The plan check's findings show when !approved && !passed. e2e plan review and long-ticket tests.
- ✓ **AC6**: requests.js registerNow("needs_input") renders renderRequest(it, { live: true }) with today's form. e2e requests test and the deny/decline test.
- ✓ **AC7**: checks.js checks_failed screen shows the command, exit code, a 20-line tail and the full output. checks/index.ts adds the retry route (verify with fixRound = maxFixRounds). Unit tests cover retry pass and fail with no agent run; e2e checks-failed test.
- ✓ **AC8**: ship.js prRows (Checks / Review X of Y / CI pills), Decided, changesList with +/− counts and both links, Hold and Ask buttons, costLine. e2e "PR open: the rows..." asserts no spec text and no pre.
- ✓ **AC9**: The details return ci = null until read_at > 0, shown as "not checked yet". Empty checks show "No CI: the lab won't merge; merge it on GitHub". e2e "CI not read yet, and no CI at all".
- ✓ **AC10**: shipper.hold: checks state, then gh pr ready [--undo]; 409 for merged/closed, 502 when gh fails, draft row left unchanged. Hold/release routes. The existing isDraft check stops the merge. Unit tests plus the e2e hold test.
- ✓ **AC11**: ship_ci migration, and saveCi in watch(). Unit test "an open PR's CI is kept per check..." reads the result back through a new lab on the same db.
- ✓ **AC12**: The pr_needs_you screen puts the last stuck/merge/conflict ship note at the top as p.reason. e2e "PR needs you".
- ✓ **AC13**: activityNow/activity() in drawer.js, re-rendered on delta and item events. Queued shows "Waiting for a free slot." e2e running/queued test.
- ✓ **AC14**: Merged screen: "Merged.", PR link, changesList (no Open diff when the worktree is gone; changesError shown), costLine. Unit test for the removed worktree; e2e merged checks.
- ✓ **AC15**: gates.js renderDoc folds older versions into details.old-doc "Spec vN · sent back: …". Tool items registered as null in History; Debug reads state.items. Long-ticket e2e.
- ✓ **AC16**: placeReply hides #followup unless status().followUp. e2e: hidden on spec review (Now and History), shown on checks failed. The follow-up submit is unchanged.
- ✓ **AC17**: #d-menu details holds #d-cancel; hidden = !cancellable. e2e cancel test uses the menu; merged test checks the menu is hidden.
- ✓ **AC18**: renderHead compares lastStatus and adds .unseen and an aria-label when it becomes your turn off Now; show("now") clears it. e2e marker test.
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seeds about 500 items shaped like #27. e2e long-ticket test checks the decision is in the viewport and that History and Debug render. A manual check of the real #27 is still left to the user, as the plan says.
- ✓ **AC20**: lab.spec.ts covers approve/send back of spec and plan, editing the check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR, the diff dialog, and links, across the new screens.

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read"
- ✓ **ship.test: hold makes a draft, lab doesn't merge it; release marks ready**: "hold makes the PR a draft and release marks it ready..." and "a draft PR with green CI is not merged". The release call itself is only checked in e2e.
- ✓ **ship.test: hold on merged PR 409 no pr ready; gh error 502 leaves held unchanged**: Covered inside the combined hold test (502 tested on release, 409 on hold of a merged PR).
- ✓ **ship.test: fileStats counts lines ignoring +++/---**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **ship.test: detail has no changes once worktree removed**: "the detail has no changes and says why once the worktree is removed"
- ✓ **checks.test: retry without agent run, pass moves on, fail returns with new output**: Split into "retry runs the agreed checks again without an agent run: a pass moves on" and "a retry that fails again returns to checks_failed with the new output"
- ✓ **checks.test: retry refused unless checks failed**: "retry is refused unless the checks failed" asserts 409
- ✓ **test/core/ui-doc.test.ts**: sections and criteria shapes plus continuation lines; adds blocks tests
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 spec versions, plan with 14 ACs, 250 tool/tool_result pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ✓ **test/e2e/lab.spec.ts selector updates and new tests**: Selectors moved to History/#now-bar/#d-menu. New tests for Now on open, spec review, plan review, question, checks failed, PR open/CI/hold, running, History/Debug, reply box, menu, marker, long ticket
- ✓ **test/e2e/screenshots.spec.ts**: Selectors updated. "Now screens" test screenshots each Now screen and the long ticket

### Blocking

- **Out-of-scope work from other tickets is bundled in: a new needs_decision status and a looser test-change rule** (`src/core/runner.ts`): The plan doesn't mention any of these, and two go against the spec's non-goal "Changing ... how statuses move. The only new actions are Hold, Release hold and Retry for checks."
- A new core status `needs_decision` (statuses.ts), plus the `leftForYou` routing in runner.ts that stops a fix run there.
- `changesTest` in checks/tests.ts no longer asks before a Write creates a new test file. That loosens a safety rule.
- New fix-run prompt text in checks/prompts.ts and review/prompts.ts.
- The review status label changed from "In review" to "Reviewing".
- `editdiff.js`, which shows Edit/Write requests as diffs, with its test.
- A docs/guide/review.md update.

Their own tests point to tickets #67 and #69. Either rebase so the diff holds only this ticket's work (if that work merged elsewhere), or split it into its own change.

### Suggestions

- **The CI row can read "read now ago"** (`public/js/features/ship.js`): `ago()` returns "now" when less than a minute has passed, and prRows adds " ago" after it (`read ${ago(ci.readAt)} ago`). Right after a poll, the row reads "read now ago". Fix: handle "now" separately, e.g. `read just now`.
- **Ticket details aren't reloaded when the status changes while the drawer is open** (`public/js/core/drawer.js`): `state.detail` (ci, held, changes, decided, github) is only loaded in `select()`. When a ticket moves to pr_open or done over the live event stream, the PR screen and the Changes list keep the details from when the ticket was opened. Reopening the ticket fixes it. R2 asks that Now update to the new status. Consider calling `select()` again, or re-fetching the details, when the status changes.
- **The PR screen's muted line never says what happens next** (`public/js/features/ship.js`): The PR screen sets `next` to "" in every case (`held ? "" : t.status === "pr_open" ? "" : ""`, which is dead code). What happens next only appears in the whose-turn line, while R4 puts it in the muted line. Either fill in `next` or drop the dead ternary.
- **The unit test doesn't check the release command** (`test/features/ship/ship.test.ts`): The plan says the hold/release test checks both gh calls, `pr ready --undo` and `pr ready`. The unit test only checks `--undo` and the draft flag after release. The e2e hold test does check the plain `pr ready` call. Adding the same check to the unit test would be cheap.

## Round 3: 1 blocking, sent back to the build

2026-12-13 07:55:42 UTC · strong (high), opus

The change builds the three tabs, a Now screen for each status, the stored CI result, Hold/Release and checks Retry, all close to the plan, and every acceptance criterion has code and a test. One bug blocks it: the drawer only loads the ticket's detail (CI, held, decided, changes) when the ticket is opened. A ticket that reaches PR open while you're watching shows out-of-date rows until you reopen it, which breaks R2 and R10. The other changes in the diff (needs_decision, leftForYou, the fix prompts, editdiff) are already on main, so I didn't review them as part of this ticket.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e "a ticket opens on Now, whatever tab was open before…"
- ✓ **AC2**: renderNow writes #d-turn as `turn you|lab` plus say, then the title, then #d-sub (repo · head links · next). renderHead no longer shows the branch, the tier or the composer. e2e checks the turn line, #d-sub and that no code element is present
- ✓ **AC3**: gates.js docNow uses blocks() with hideFrom 5 when there are more than 8 criteria, a "Show N more" button, and `code` ids. Long-ticket e2e: Show 9 more, then 14 visible. With 8 or fewer, hideFrom is Infinity
- ✓ **AC4**: The bar is in #now-bar, outside the scrolling #now-body. e2e scrolls #now-body to the top and finds Approve and the feedback field in view. The Send back test checks the "Say what to change" validity message
- ✓ **AC5**: docNow shows a `cmd` input and sends checkCommand. The plancheck findings box appears when !approved && !passed. e2e "plan review…" and the long-ticket .plancheck-findings check
- ✓ **AC6**: requests.js registerNow("needs_input") renders renderRequest(live: true) with today's form. e2e requests test (1 of 2, multi-select, Send answers) plus the deny/decline test
- ✓ **AC7**: checks.js checks_failed screen (command, exit, `.tail` of 20 lines, Full output) and the server route checks/retry with fixRound = maxFixRounds. Unit tests for pass and fail with no agent run; e2e for the 200-line output
- ✓ **AC8**: ship.js prRows, then Decided, then changesList, the Hold/Ask bar, then costLine; no pre or spec. e2e "PR open: the rows…". The per-file counts and Open diff aren't exercised on this screen (see findings)
- ✓ **AC9**: detail returns ci null when read_at is 0, so the row says "not checked yet". Empty checks say "No CI: the lab won't merge; merge it on GitHub". e2e "CI not read yet, and no CI at all"
- ✓ **AC10**: shipper.hold runs gh pr ready --undo or gh pr ready, checks the PR state first (409), turns gh errors into 502 and leaves the row unchanged; the isDraft early return is kept. Unit tests for hold/release/409/502 and the draft not merging; e2e hold/release
- ✓ **AC11**: The ship_ci migration, plus saveCi in watch() and ciOf. Unit test "an open PR's CI is kept per check…" reads it back from a new lab on the same db
- ✓ **AC12**: pr_needs_you shows the last stuck, merge or conflict ship note as p.reason first; followUp shows the reply box. e2e "PR needs you"
- ✓ **AC13**: activityNow and activity() redraw on every item or delta event through renderItems, then renderNow. Queued says "Waiting for a free slot." e2e running/queued (static seed)
- ✓ **AC14**: The merged screen shows "Merged.", the PR link, changesList (only changesError and the GitHub link when the worktree is gone) and costLine. Unit test "detail has no changes…"; e2e merged checks Open diff count 0
- ✓ **AC15**: renderDoc folds earlier versions into an old-doc "Spec vN · sent back: feedback". registerItem("tool", null). Long-ticket e2e checks the fold, no tool items in History, and the Debug list
- ✓ **AC16**: placeReply hides #followup unless status.followUp and moves it under the open panel. e2e: hidden on spec review on Now and History, visible on checks failed
- ✓ **AC17**: #d-menu (a details element) holds #d-cancel and is hidden when not cancellable. e2e Cancel through the menu; merged has #d-menu hidden
- ✓ **AC18**: renderHead marks #tab-now "unseen" when the status changes into a your-turn status while another tab is open; show("now") clears it. e2e "the Now tab is marked…"
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seeds a ticket shaped like #27 (about 510 items). e2e checks Approve and build is in view and History/Debug render. The manual check on the real #27 (R23) is still for the user to do
- ✓ **AC20**: lab.spec.ts covers spec/plan approve and send back, the command edit, answer/decline, approve/deny, reply, cancel, open/retry/merge, the diff, and the PR link. I could not run the e2e suite here; `npm test` doesn't include it

### Planned tests

- ✓ **ship.test: an open PR's CI is kept per check and read back after a restart**: test "an open PR's CI is kept per check, with when it was read" (includes a new lab on the same store)
- ✓ **ship.test: hold turns the PR into a draft and the lab doesn't merge it; release marks it ready**: Split between "hold makes the PR a draft and release marks it ready…" and "a draft PR with green CI is not merged"
- ✓ **ship.test: hold on a merged PR answers 409 and calls no pr ready**: Inside the combined hold test: setPrState(MERGED), then a 409 check and no `ready` call
- ✓ **ship.test: a gh error on hold answers 502 and leaves held unchanged**: Inside the combined hold test: failReady("boom"), then 502, and draft stays true
- ✓ **ship.test: fileStats counts added and removed lines per file, ignoring +++ and ---**: test of the same name
- ✓ **ship.test: the detail has no changes and says why once the worktree is removed**: test of the same name
- ✓ **checks.test: retry runs the agreed checks again without an agent run: pass moves on, fail returns to checks_failed**: Split into "retry runs … a pass moves on" and "a retry that fails again returns to checks_failed with the new output". Both assert calls.length 1
- ✓ **checks.test: retry is refused unless the checks failed**: test of the same name, asserting 409
- ✓ **test/core/ui-doc.test.ts**: Tests sections and criteria (the three shapes plus continuation lines), plus blocks
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 specs (v1 sent back), a plan with 14 ACs, 250 tool/tool_result pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ✓ **lab.spec: selectors updated (History, #now-bar, Send back, menu Cancel)**: Existing tests updated to the History tab, Send back, #d-menu summary + #d-cancel, #now-body .request, and #diff-dialog
- ✓ **lab.spec: a ticket opens on Now, whatever tab was open before**: test of the same name (with History and Debug)
- ✓ **lab.spec: spec review: whose turn, compact criteria, bar in view, Send back needs a note**: "spec review: whose turn, compact criteria…" plus the renamed "Send back on the spec" test for the note
- ✓ **lab.spec: plan review: editable check command**: "plan review: the check command is editable…"
- ✓ **lab.spec: a question is answered on Now**: The updated "the agent's requests…" test on #now-body
- ✓ **lab.spec: checks failed: last 20 lines, full output, Retry**: test "checks failed: the command, the last 20 lines…"
- ✓ **lab.spec: PR open: rows, decided, changes, hold and release**: "PR open: the rows…", "CI not read yet…" and "hold the merge…" (the seed has no worktree, so the counts and Open diff aren't exercised)
- ✓ **lab.spec: running shows the current activity**: "running shows the current activity; queued…; merged…"
- ✓ **lab.spec: History folds the old spec and has no tool calls; Debug lists them**: Covered in the long-ticket test
- ✓ **lab.spec: the reply box only where a reply is possible**: Checked inside the spec review, checks failed, PR, running and merged tests
- ✓ **lab.spec: Cancel lives in the menu**: "Cancel on a ticket waiting for you closes it" uses #d-menu; merged checks the menu is hidden
- ✓ **lab.spec: the Now tab is marked when it becomes your turn**: test of the same name
- ✓ **lab.spec: the long ticket: decision in view on Now; History and Debug render**: test "the long ticket: …"
- ✓ **test/e2e/screenshots.spec.ts: selectors updated, screenshot of each Now screen and the long ticket**: README test selectors updated; new "Now screens" test with a second seeded server in playwright.screenshots.config.ts

### Blocking

- **The PR screen's data never reloads while the drawer is open** (`public/js/core/events.js`): `state.detail` (ci, held, decided, changes, changesError) is fetched only in `select()`. The `ticket` and `item` SSE handlers call `renderHead()`/`renderItems()`, which redraw Now from that old detail. Example: you watch a ticket go reviewing → shipping → pr_open. The PR screen then shows "Decided without you: none", the file list from before the build finished, and CI "not checked yet". Later polls that save a new CI result or draft flag never reach the open screen either. This breaks R2 ("Now updates to the new status") and R10 for the most common way you arrive at PR open. Fix: when `renderHead` sees `lastStatus !== t.status`, re-fetch `/api/tickets/:id` and replace `state.detail`. Do the same after a poll changes the PR, for example by emitting a ticket event when `saveCi` writes.

### Suggestions

- **The CI row says "read now ago" for a fresh read** (`public/js/features/ship.js`): `ago()` returns "now" when the read is under a minute old, and `prRows` appends " ago", which gives "read now ago". Use "read just now" for that case.
- **The PR, ship and finished screens leave "what happens next" out of the muted line** (`public/js/features/ship.js`): In the PR screen, `next: held ? "" : t.status === "pr_open" ? "" : ""` always comes out empty, and done/ship_failed/merged/pr_closed also pass `next: ""`. R4 asks for every Now screen's muted line to end with what happens next. Right now that only appears in the turn line. Also, the no-CI case is labelled "Nothing for you" although you're the one who merges it on GitHub.
- **The core's cancel path hard-codes the checks feature's "checking" status** (`src/core/runner.ts`): `if (status !== "checking") return false` puts a feature status inside the core runner. A status flag (for example `selfRun`), or asking the features through the `cancelling` hook whether they own work, would keep checks inside its own feature.
- **During a checks retry, the activity line shows a tool call from the previous run** (`public/js/core/drawer.js`): A retry adds no `run` item, so `activity()` shows the last tool call of the earlier agent run under "Checks is running". R14 asks for the current activity. Show something like "running <command>…" for checking instead.
- **The PR-open seed has no worktree, so the e2e never checks the +/− counts or Open diff on the PR screen** (`test/e2e/serve.ts`): "Seed PR open" uses a worktree path that doesn't exist. The e2e only finds the Changes heading and the GitHub link, so the file counts and "Open diff" required by AC8 are only checked by the `fileStats` unit test. Seeding it with `real: true` would cover them. Separately, the hold, retry and cancel tests change shared seed tickets, so a Playwright retry or parallel workers could make tests flaky.
- **Small departures from the plan: `secs` stays in debug.js, and `criteriaMet` lives in ship.js** (`public/js/features/debug.js`): Plan step 6 moves `secs` into dom.js as `duration` and uses it in both places, but debug.js still has its own copy. Plan step 12 exports `criteriaMet` from review.js; it's private to ship.js instead. Neither changes behaviour.

## Round 1: passed

2026-12-13 08:11:47 UTC · strong (high), opus

I found nothing that blocks this change. It covers all 20 acceptance criteria and every test the plan names. On the server it adds the `ship_ci` table that saves CI results, Hold and Release routes, a checks-retry route that cancel can stop, and changed-file stats in the ticket detail. In the browser, the drawer now has Now, History and Debug tabs, and each feature registers its own Now screen. A few planned tests were split or merged, and the e2e seeds cover the screens a live ticket can't reach. I have two small suggestions.

### Acceptance criteria

- ✓ **AC1**: drawer.js `select()` calls `show("now")`. e2e: 'a ticket opens on Now, whatever tab was open before…'
- ✓ **AC2**: `renderNow` builds `#d-turn` with `.turn.you`, `#d-title`, and `#d-sub` (repo, head links, next). The branch, tier and composer are gone from `renderHead`. gates.js docNow says 'approve the spec'. e2e spec-review and opens-on-Now tests.
- ✓ **AC3**: gates.js docNow: `hideFrom = total > 8 ? 5 : Infinity`, ids in `code`, plus a 'Show N more' button. e2e covers 14 criteria (long ticket, Show 9 more) and 41 criteria (Show 36 more). The 8-criteria case follows from the code but has no test.
- ✓ **AC4**: `#now-bar` is a sticky sibling of the scrolling `#now-body`. e2e scrolls `#now-body` to the top and asserts the bar is in the viewport. The 'Send back on the spec' test checks the validity message.
- ✓ **AC5**: docNow plan: `input.cmd` is sent as `checkCommand`. Plan-check findings show when `!approved && !passed`. e2e plan-review test and long-ticket test (`.plancheck-findings`).
- ✓ **AC6**: requests.js: `registerNow("needs_input")` renders with `live: true` (today's form). e2e 'the agent's requests…' and 'a tool request is denied and a question declined'.
- ✓ **AC7**: checks.js checks_failed screen shows `.tail` (last 20 lines), a Full output details block, and Retry/Reply/Cancel. The checks/index.ts retry route runs `verify` with `fixRound=maxFixRounds`. checks.test.ts retry pass and fail tests, plus the e2e checks-failed test.
- ✓ **AC8**: ship.js `prRows`, decided, `changesList` (+/− counts, GitHub `/files` link, Open diff), Hold/Ask, `costLine`, and no spec or pre. e2e 'PR open: the rows…'. Open diff is exercised in the first e2e test.
- ✓ **AC9**: ship.js `ciCell` shows 'not checked yet' or 'No CI: the lab won't merge; merge it on GitHub'. e2e 'PR open: CI not read yet, and no CI at all'.
- ✓ **AC10**: ship.ts `hold()` checks the state, then runs `pr ready --undo` or `pr ready`. A gh failure gives 502 and leaves draft unchanged. The poll's existing `isDraft` return stops the merge. ship.test hold/release and draft-not-merged tests, plus the e2e hold test.
- ✓ **AC11**: `saveCi` in `watch()` writes the `ship_ci` table, and `ciOf` reads it back. ship.test 'an open PR's CI is kept per check…' reads it through a new lab.
- ✓ **AC12**: ship.js shows the `pr_needs_you` reason from the last stuck/merge/conflict ship item as `p.reason` at the top. e2e 'PR needs you: the reason is at the top'.
- ✓ **AC13**: drawer.js `activityNow`/`activity()` (writing… or the last tool call), re-rendered on every SSE item and delta. Queued shows 'Waiting for a free slot.'. e2e running/queued test.
- ✓ **AC14**: ship/index.ts detail sets changes null and changesError 'The worktree is removed'. The merged screen shows the PR link and cost line, without Open diff. ship.test worktree-removed test and e2e merged assertions.
- ✓ **AC15**: gates.js `renderDoc` folds earlier versions as 'Spec vN · sent back: …'. `registerItem("tool", null)`. e2e long-ticket test checks the History fold, no tool calls, and Debug.
- ✓ **AC16**: `placeReply` hides `#followup` unless `status.followUp`. e2e checks it is hidden on spec review (Now and History) and visible on checks failed. The submit handler is unchanged.
- ✓ **AC17**: index.html `#d-menu` contains `#d-cancel`, and `renderHead` hides the menu unless `cancellable`. e2e Cancel test uses the menu, and the merged test asserts the menu is hidden.
- ✓ **AC18**: `renderHead` adds `unseen` when the status changes into your turn while another tab is open, and `show("now")` clears it. e2e 'the Now tab is marked…'.
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seeds about 520 items shaped like #27. e2e asserts Approve and build is in the viewport and that History and Debug render. The check on the real #27 is left as a manual step, as the plan said.
- ✓ **AC20**: lab.spec.ts updated and extended: approve/send back, check command, answer/decline, approve/deny, reply, cancel, open/retry/merge PR, diff, Debug. The PR link is asserted. The issue link comes unchanged from the issues feature's head.

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: 'an open PR's CI is kept per check, with when it was read' (new makeLab on the same store)
- ✓ **ship.test: hold → draft, no merge; release → ready**: 'hold makes the PR a draft and release marks it ready…' plus 'a draft PR with green CI is not merged'. The `pr ready` call on release is asserted in e2e.
- ✓ **ship.test: hold on merged PR 409, no pr ready; gh error 502 leaves held unchanged**: Folded into the combined hold test: the 409 asserts no `ready` call, and the 502 asserts draft is unchanged.
- ✓ **ship.test: fileStats counts lines ignoring +++/---**: 'fileStats counts added and removed lines per file, ignoring +++ and ---'
- ✓ **ship.test: detail has no changes once the worktree is removed**: 'the detail has no changes and says why once the worktree is removed'
- ✓ **checks.test: retry without an agent run, pass moves on / fail returns**: Split into 'retry runs the agreed checks again…: a pass moves on' and 'a retry that fails again returns to checks_failed…', both asserting calls.length 1
- ✓ **checks.test: retry refused unless checks failed**: 'retry is refused unless the checks failed' (409)
- ✓ **test/core/ui-doc.test.ts**: New file: sections, criteria (three shapes plus continuation lines), and blocks
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 spec versions, a plan with 14 ACs, 250 tool/tool_result pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ✓ **e2e: opens on Now (AC1)**: 'a ticket opens on Now, whatever tab was open before…'
- ✓ **e2e: spec review (AC2–AC4)**: 'spec review: whose turn, compact criteria with Show more…' plus 'Send back on the spec…'
- ✓ **e2e: plan review editable check command (AC5)**: 'plan review: the check command is editable…'
- ✓ **e2e: question answered on Now (AC6)**: 'the agent's requests…' updated, plus the deny/decline test
- ✓ **e2e: checks failed (AC7)**: 'checks failed: the command, the last 20 lines…'
- ✓ **e2e: PR open rows/decided/changes/hold/release (AC8–AC10)**: 'PR open: the rows…', 'PR open: CI not read yet…', 'hold the merge…'
- ✓ **e2e: running activity (AC13)**: 'running shows the current activity; queued…; merged…'
- ✓ **e2e: History folds old spec, Debug lists tools (AC15)**: Long-ticket test
- ✓ **e2e: reply box only where possible (AC16)**: Assertions in the spec-review, checks-failed, PR and merged tests
- ✓ **e2e: Cancel in the menu (AC17)**: 'Cancel on a ticket waiting for you closes it' uses `#d-menu`, and the merged test asserts the menu is hidden
- ✓ **e2e: Now tab marker (AC18)**: 'the Now tab is marked when it becomes your turn…'
- ✓ **e2e: long ticket (AC19)**: 'the long ticket: the decision is in view on Now without scrolling…'
- ✓ **test/e2e/screenshots.spec.ts**: Selectors updated; the 'Now screens' test captures each seeded screen, the long ticket and its History, plus spec/tool/question

### Suggestions

- **Re-rendering Now throws away the note, the edited check command and an answer in progress** (`public/js/core/drawer.js`): `renderItems()` and `renderHead()` rebuild `#now-body` and `#now-bar` on every SSE item, delta or ticket event, and `renderHead` calls `renderNow` a second time. On the review screens this clears the note textarea, an edited Check command and the opened 'Show N more' list. On the question screen it resets the step and the choices made so far. The old conversation cards had the same problem, so this isn't a regression. Still, Now is now the only place to decide. Two fixes would work: skip the rebuild when the status and the document or request id haven't changed, or keep the bar's field values across the rebuild.
- **Retry stays clickable while its request is in flight** (`public/js/features/checks.js`): Hold disables its button while the request runs, but the Retry button doesn't. If `verify` doesn't set `checking` before its first await, two quick clicks could both pass the `checks_failed` guard and start two check runs. Disabling the button until the POST returns, or having the route refuse when `retries.has(id)`, would close that gap.

## Round 1: 3 blocking, sent back to the build

2026-12-13 08:16:01 UTC · strong (high), opus

The server side and most of the new screens match the spec and plan: the stored CI result, hold and release, check retry with cancel, file stats, the per-status Now screens, History folding, the header menu and Debug's ticket block. But two existing e2e tests in lab.spec.ts still use selectors this change removes, so the suite can't pass. That breaks AC20 and R24. There is also a small text bug in the CI row.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e "a ticket opens on Now, whatever tab was open before".
- ✓ **AC2**: drawer.js renderNow builds #d-turn, #d-title and #d-sub (repo, issue/PR heads, next); renderHead dropped the branch, model tier and composer; gates.js says "approve the spec"; e2e spec review checks #d-turn and that there is no code element in #d-sub.
- ✓ **AC3**: gates.js docNow: hideFrom=5 when total>8, "Show N more" button, AC ids in `code`; with exactly 8, nothing is hidden. The long-ticket e2e checks Show 9 more (5 → 14).
- ✓ **AC4**: #now-bar is outside the scrolling #now-body (and sticky); e2e scrolls to top and checks the buttons and note are in view. Send back with an empty note calls setCustomValidity; covered by e2e "Send back on the spec".
- ✓ **AC5**: gates.js docNow: cmd input sent with approve; plancheck findings when !approved && !passed. e2e plan review and long ticket (.plancheck-findings).
- ✓ **AC6**: requests.js registerNow("needs_input") renders renderRequest(it, {live:true}) with today's form; e2e requests test and "a tool request is denied and a question declined".
- ✓ **AC7**: checks.js checks_failed screen (command, exit, last 20 lines, Full output, Retry/Reply/Cancel); checks/index.ts retry route with fixRound=maxFixRounds; checks.test retry pass and fail tests; e2e checks failed.
- ✓ **AC8**: ship.js pr_open: prRows (Checks, Review X of Y, CI per check), Decided without you, changesList (+/−, GitHub link, Open diff), Hold/Ask, costLine; review/index.ts now stores criteria. e2e "PR open: the rows…".
- ✓ **AC9**: prRows: "not checked yet" when detail.ci is null (index.ts returns null when readAt is 0); with empty checks, "No CI: the lab won't merge; merge it on GitHub". e2e "CI not read yet, and no CI at all".
- ✓ **AC10**: ship.ts hold(): 409 when merged/closed, gh pr ready [--undo], 502 on gh error with the row unchanged; the draft check in watch is unchanged. ship.test hold/release and draft-not-merged tests; e2e hold and release.
- ✓ **AC11**: ship.ts saveCi/ciOf with the ship_ci table; ship.test "an open PR's CI is kept per check…" reads it back through a new lab's detail.
- ✓ **AC12**: ship.js pr_needs_you puts p.reason first, from the stuck/merge/conflict ship item; e2e "PR needs you: the reason is at the top".
- ✓ **AC13**: drawer.js activityNow/activity ("writing…" or the last tool after the last run), re-rendered through renderItems; queued says "Waiting for a free slot." e2e running/queued.
- ✓ **AC14**: ship/index.ts detail returns changes null and changesError "The worktree is removed"; ship.js merged screen has no Open diff; ship.test worktree test and e2e Seed merged.
- ✓ **AC15**: gates.js renderDoc folds earlier versions as "Spec vN · sent back: feedback"; registerItem("tool", null); e2e long ticket checks the fold, no .item.tool, and Debug lists calls.
- ✓ **AC16**: drawer.js placeReply hides #followup unless status.followUp; e2e spec review (hidden on Now and History) and checks failed (visible). Sending uses the existing follow-up handler.
- ✓ **AC17**: index.html #d-menu details holding #d-cancel; renderHead hides the menu unless cancellable; e2e Cancel test uses the menu and Seed merged checks the menu is hidden.
- ✓ **AC18**: drawer.js renderHead adds .unseen and an aria-label when the status changes to Needs you off Now; show("now") clears it; e2e "the Now tab is marked…".
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed (~520 items) and the e2e long-ticket test checks Approve and build is in view and that History and Debug render. Checking #27's real data is left to the user, as the plan says.
- ≠ **AC20**: New tests cover the R22 actions, but the existing tests at lab.spec.ts:154, 194 and 196 still use `#items .decision` and the old "Cancel run" button. They will fail, so the suite can't pass.

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read".
- ✓ **ship.test: hold turns the PR into a draft and the lab doesn't merge it; release marks it ready**: Split into "hold makes the PR a draft and release marks it ready…" and "a draft PR with green CI is not merged".
- ✓ **ship.test: hold on a merged PR answers 409 and calls no pr ready**: Inside the hold/release test: MERGED → 409 /already merged/, no ready call.
- ✓ **ship.test: a gh error on hold answers 502 and leaves held unchanged**: Inside the hold/release test: failReady("boom") → 502 and draft stays true.
- ✓ **ship.test: fileStats counts added and removed lines**: "fileStats counts added and removed lines per file, ignoring +++ and ---".
- ✓ **ship.test: detail has no changes once worktree removed**: "the detail has no changes and says why once the worktree is removed".
- ✓ **checks.test: retry pass/fail without an agent run**: "retry runs the agreed checks again…: a pass moves on" and "a retry that fails again returns to checks_failed…", plus a cancel test.
- ✓ **checks.test: retry refused unless checks failed**: "retry is refused unless the checks failed" (409).
- ✓ **test/core/ui-doc.test.ts**: New file tests sections, criteria (three shapes plus continuation) and blocks.
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET seeds plan_review with 2 spec versions, a 14-AC plan, 250 tool pairs, 8 runs, 4 checks, 2 reviews and 1 plancheck; E2E_SEED adds a ticket per status.
- ≠ **lab.spec.ts: update every selector**: Most are updated, but lines 154 and 194 still use `#items .decision` and line 196 still clicks the "Cancel run" button directly.
- ✓ **lab.spec.ts: opens on Now (AC1)**: "a ticket opens on Now, whatever tab was open before…".
- ✓ **lab.spec.ts: spec review (AC2–AC4)**: "spec review: whose turn, compact criteria…" plus "Send back on the spec".
- ✓ **lab.spec.ts: plan review editable check command (AC5)**: "plan review: the check command is editable…".
- ✓ **lab.spec.ts: question answered on Now (AC6)**: Updated requests test and the deny/decline test.
- ✓ **lab.spec.ts: checks failed (AC7)**: "checks failed: the command, the last 20 lines…".
- ✓ **lab.spec.ts: PR open rows, decided, changes, hold/release (AC8–AC10)**: PR open, CI not read/no CI, and hold/release tests.
- ✓ **lab.spec.ts: running shows activity (AC13)**: "running shows the current activity; queued…; merged…".
- ✓ **lab.spec.ts: History folds old spec, Debug lists tools (AC15)**: Long ticket test.
- ✓ **lab.spec.ts: reply box only where possible (AC16)**: Spec review and checks failed tests assert the follow-up box is hidden or visible.
- ✓ **lab.spec.ts: Cancel in the menu (AC17)**: The Cancel test uses #d-menu and #d-cancel; Seed merged checks the menu is hidden.
- ✓ **lab.spec.ts: Now tab marked (AC18)**: "the Now tab is marked when it becomes your turn…".
- ✓ **lab.spec.ts: long ticket (AC19)**: "the long ticket: the decision is in view on Now…".
- ✓ **screenshots.spec.ts: selectors updated plus each Now screen and long ticket**: "Now screens" test with a second seeded server in playwright.screenshots.config.ts.

### Blocking

- **Two existing e2e tests still use the removed `.decision` class and the old Cancel button** (`test/e2e/lab.spec.ts`): Line 154 ("Cancel on a ticket waiting for you closes it") and line 194 ("keyboard only: … brings the decision into view") still assert `page.locator("#items .decision").last()).toBeInViewport()`. drawer.js and requests.js no longer add the `decision` class, and `#items` sits in the hidden History panel because the drawer opens on Now. Line 196 also still clicks `getByRole("button", { name: "Cancel run" })`, which is now inside a closed `<details id="d-menu">` and can't be clicked. Both tests will fail. That breaks R24 and AC20 ("the suite passes"), and the plan's step 20 says every selector must be updated. Fix: assert that the Now decision (for example the Approve and plan button or the `#now-bar` textarea) is in view and focused, and cancel by opening `#d-menu` and then clicking `#d-cancel`.
- **AC20 is changed**: New tests cover the R22 actions, but the existing tests at lab.spec.ts:154, 194 and 196 still use `#items .decision` and the old "Cancel run" button. They will fail, so the suite can't pass.
- **lab.spec.ts: update every selector is changed**: Most are updated, but lines 154 and 194 still use `#items .decision` and line 196 still clicks the "Cancel run" button directly.

### Suggestions

- **CI row can say "read just now ago"** (`public/js/features/ship.js`): `ago()` in board.js returns "just now", "N min", "N h" and so on, and prRows prints `read ${ago(ci.readAt)} ago`. A CI result read less than a minute ago shows "read just now ago". Handle the "just now" case separately.
- **PR screen never fills the muted "what happens next" part; the ternary is dead code** (`public/js/features/ship.js`): `next: held ? "" : t.status === "pr_open" ? "" : ""` is always empty, and `say` repeats the same branching. What happens next only appears in the whose-turn line, so the muted line R4 describes lacks it on the PR, ship, failed and finished screens. Collapse the ternary, and consider putting a short next step in `next` (for example "merges when CI is green").
- **`secs` was not replaced by the shared `duration` helper** (`public/js/features/debug.js`): Plan step 6 moves `secs` from debug.js into dom.js as `duration` and uses it in both places. `duration` was added, but debug.js still has its own `secs`, so the helper is now duplicated.
- **select() no longer takes `tab`, but the board still passes one** (`public/js/core/board.js`): board.js line 72 calls `select(t.id, { decision: true, tab: t.summary?.tab })`. The option is ignored now, which is correct because a ticket always opens on Now. Drop it so nobody thinks it still has an effect.

## Round 1: passed

2026-12-13 12:32:25 UTC · strong (high), opus

The change does what the spec and plan ask. The drawer now has Now, History and Debug tabs, and each feature registers a Now screen for the statuses it owns. The header is slimmed down and Cancel sits in a menu. On the server, ship keeps the last CI result in `ship_ci` and can hold or release the merge, and checks gained a retry route that runs without an agent (plus a cancel path in the runner). The unit and e2e tests the plan named are all there, in some cases split or merged differently. Departures from the plan all have a reason: `blocks()` in doc.js keeps non-criterion lines so nothing in the document is dropped, the runner cancels a retry in `checking`, and the e2e server seeds a ticket in each state. I found nothing blocking, only a few suggestions.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"); e2e 'a ticket opens on Now, whatever tab was open before…'
- ✓ **AC2**: renderNow builds #d-turn/#d-title/#d-sub; renderHead no longer shows branch, tier or composer; gates docNow say 'approve the spec'; e2e checks #d-turn and that #d-sub has no code element
- ✓ **AC3**: gates.js docNow: hideFrom = total > 8 ? 5 : Infinity, 'Show N more' button, ids in <code>; e2e long ticket (Show 9 more → 14) and spec screen test
- ✓ **AC4**: #now-bar is sticky and outside #now-body's scroll; e2e scrolls #now-body to its top and the buttons stay in viewport; 'Send back on the spec' test checks the validity message
- ✓ **AC5**: docNow plan: cmd input sent with checkCommand, and plancheck findings shown when !approved && !passed; e2e 'plan review…' and long ticket (.plancheck-findings)
- ✓ **AC6**: requests.js registerNow('needs_input') renders renderRequest(live:true); e2e 'the agent's requests…' and 'a tool request is denied and a question declined'
- ✓ **AC7**: checks.js checks_failed screen (tail of 20 lines, Full output, Retry/Reply/Cancel); checks/index.ts retry route; checks.test retry pass and fail; e2e checks failed
- ✓ **AC8**: ship.js pr_open: prRows, Decided without you, changesList, hold/ask bar, costLine; e2e 'PR open: the rows…' asserts no pre and no criteria
- ✓ **AC9**: prRows ciCell shows 'not checked yet' or 'No CI: the lab won't merge…'; e2e 'PR open: CI not read yet, and no CI at all'
- ✓ **AC10**: ship.ts hold() (409/502 handling, ship_ci.draft); routes /hold and /release; ship.test hold/release and 'a draft PR with green CI is not merged'; e2e hold/release
- ✓ **AC11**: saveCi in watch(), ciOf, detail.ci; ship.test 'an open PR's CI is kept per check' with a new lab on the same store
- ✓ **AC12**: ship.js pr_needs_you shows .reason from the stuck/merge/conflict ship item; e2e 'PR needs you: the reason is at the top'
- ✓ **AC13**: activityNow / activity() in drawer.js, registered for running/checking/reviewing/shipping/plan_checking, plus queued; e2e running/queued test
- ✓ **AC14**: ship index.ts detail changesError 'The worktree is removed'; merged screen; ship.test 'worktree is removed'; e2e merged checks there is no Open diff
- ✓ **AC15**: gates.js renderDoc folds older versions as old-doc; registerItem('tool', null); e2e long ticket checks 'Spec v1 · sent back: Be shorter', no .item.tool, and Debug lists calls
- ✓ **AC16**: placeReply hides #followup unless status.followUp; e2e spec screen (hidden on Now and History) and checks failed (visible); sending reuses the existing followup submit
- ✓ **AC17**: index.html #d-menu holds #d-cancel, hidden when not cancellable; e2e Cancel via the menu, and merged hides #d-menu
- ✓ **AC18**: renderHead lastStatus comparison adds .unseen when tab !== now; show('now') clears it; e2e 'the Now tab is marked…'
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seeds about 500 items shaped like #27; e2e long ticket checks Approve and build in viewport and that History and Debug render (real #27 is a manual check, as the plan notes)
- ✓ **AC20**: lab.spec.ts updated and extended to cover each R22 action (approve/send back, check command, answer/decline, approve/deny, reply, cancel, open/retry/merge, diff, links, Debug)

### Planned tests

- ✓ **ship.test: CI kept per check and read back after a restart**: 'an open PR's CI is kept per check, with when it was read' (new makeLab on the same store)
- ✓ **ship.test: hold makes draft, no merge; release marks ready**: 'hold makes the PR a draft and release marks it ready…' plus 'a draft PR with green CI is not merged'
- ✓ **ship.test: hold on merged PR 409, no pr ready; gh error 502 leaves held unchanged**: Covered in the combined hold/release test
- ✓ **ship.test: fileStats counts added/removed ignoring +++/---**: 'fileStats counts added and removed lines per file, ignoring +++ and ---'
- ✓ **ship.test: detail has no changes once worktree removed**: 'the detail has no changes and says why once the worktree is removed'
- ✓ **checks.test: retry without agent run, pass moves on, fail returns**: Split into 'retry runs the agreed checks again without an agent run: a pass moves on' and 'a retry that fails again returns to checks_failed…'
- ✓ **checks.test: retry refused unless checks failed (409)**: 'retry is refused unless the checks failed'
- ✓ **test/core/ui-doc.test.ts**: sections, criteria (three shapes plus continuation lines) and blocks tests
- ✓ **test/e2e/serve.ts long ticket seed**: E2E_LONG_TICKET block: 2 spec versions, plan with 14 ACs, 250 tool/tool_result pairs, runs, checks, reviews, plancheck
- ✓ **e2e: opens on Now (AC1)**: 'a ticket opens on Now, whatever tab was open before…'
- ✓ **e2e: spec review (AC2–AC4)**: 'spec review: whose turn, compact criteria…' plus 'Send back on the spec…'
- ✓ **e2e: plan review editable check command (AC5)**: 'plan review: the check command is editable…'
- ✓ **e2e: question answered on Now (AC6)**: 'the agent's requests…' updated to #now-body
- ✓ **e2e: checks failed (AC7)**: 'checks failed: the command, the last 20 lines…'
- ✓ **e2e: PR open rows/decided/changes/hold/release (AC8–AC10)**: 'PR open: the rows…', 'PR open: CI not read yet…', 'hold the merge turns the PR into a draft…'
- ✓ **e2e: running activity (AC13)**: 'running shows the current activity; queued…; merged…'
- ✓ **e2e: History folds old spec, Debug lists tools (AC15)**: 'the long ticket: …History folds the old spec…'
- ✓ **e2e: reply box only where possible (AC16)**: Spec screen test (hidden) and checks failed / PR open tests (visible)
- ✓ **e2e: Cancel lives in the menu (AC17)**: 'Cancel on a ticket waiting for you closes it' uses #d-menu; merged hides #d-menu
- ✓ **e2e: Now tab marker (AC18)**: 'the Now tab is marked when it becomes your turn while you are on History'
- ✓ **e2e: long ticket (AC19)**: 'the long ticket: the decision is in view on Now without scrolling…'
- ✓ **test/e2e/screenshots.spec.ts updated with Now screens and long ticket**: Selectors updated; new 'Now screens' test with a second seeded server in playwright.screenshots.config.ts

### Suggestions

- **History lost the message styling the conversation had** (`public/css/core/drawer.css`): The rules `#chat .item`, `#chat .item.user`, `#chat .item.tool` and `#chat .item.assistant, #chat .item.thinking` were deleted rather than renamed to `#history`. In History, user messages no longer get the accent tint, and assistant and thinking items now show as surface cards instead of plain text. R16 asks for the conversation 'as the drawer shows it today'. Fix: re-add these rules under `#history .item…`.
- **state.detail (CI, held, changes) only refreshes when the ticket is reopened** (`public/js/core/drawer.js`): The SSE `ticket` and `item` handlers re-render Now from `state.detail`, but only `select()` reloads it. Two cases: a ticket that moves into pr_open while open keeps showing 'not checked yet' (or stale changes) until it is reopened. A PR made a draft on GitHub doesn't show as held until reopen. One fix is to reload the detail when the status changes in `renderHead`.
- **The release unit test checks the stored draft flag, not the gh call** (`test/features/ship/ship.test.ts`): The plan's test checks both gh calls (`pr ready --undo` and `pr ready`). The unit test asserts `--undo` for hold, but for release it only checks that `ciOf().draft` is false. The e2e test does assert `["pr","ready",url]`, so this is only a gap at the unit level.
- **AC16's follow-up from Checks failed isn't sent in e2e** (`test/e2e/lab.spec.ts`): The checks-failed e2e test checks that the reply box is visible and gets focus, but never submits it. That sending it 'resumes the session as a follow-up does today' rests on the existing PR-open follow-up test. Sending a reply from the seeded Checks failed ticket would cover it directly.

## Round 1: passed

2026-12-13 12:39:40 UTC · strong (high), opus

I found no blocking problems: the change matches the spec and the plan. The drawer now has the Now, History and Debug tabs. Each status has its own Now screen, registered through `registerNow` by the feature that owns it. The server keeps the last CI result in `ship_ci` and adds hold/release routes (the PR becomes a draft or ready) and a checks retry that starts no agent run, each with unit tests. The e2e and screenshot specs were rewritten to cover every Now screen, but they haven't been run here because the sandbox has no browsers, so AC19 and AC20 depend on a local `npm run e2e`. My findings are suggestions only: History loses its message styling, the PR screen's muted line never says what happens next, and some test gaps.

### Acceptance criteria

- ✓ **AC1**: drawer.js `select()` calls `show("now")`; e2e test "a ticket opens on Now, whatever tab was open before"
- ✓ **AC2**: drawer.js `renderNow` renders `#d-turn` with the turn.you class, then the title and `#d-sub` (repo, heads, next); `renderHead` no longer shows the branch, the tier or the composer; gates.js `say` "approve the spec"; e2e spec screen and opens-on-Now tests
- ✓ **AC3**: gates.js `docNow`: `blocks()` plus `ol.criteria` with a `code` id, 5 shown when there are more than 8, then a "Show N more" button; e2e "Show 9 more" on the long ticket and "Show 36 more" on the spec screen. The 8-criteria boundary is untested.
- ✓ **AC4**: `#now-bar` sits outside the scrolling `#now-body` (sticky); revise.onclick calls setCustomValidity when the note is empty; e2e "Send back on the spec" and the spec screen test that scrolls to the top
- ✓ **AC5**: gates.js: a `cmd` input sends `checkCommand`; plancheck findings are shown when the check didn't approve or pass; e2e plan review test and the long ticket's `.plancheck-findings`
- ✓ **AC6**: requests.js `registerNow("needs_input")` renders `renderRequest(it,{live:true})` with today's form; e2e requests test (Next, multi-select, Send answers, Approve) and the deny/decline test
- ✓ **AC7**: checks.js shows the command, exit or timed out, `pre.tail` with the last 20 lines and a Full output details element; checks/index.ts retry route with fixRound=maxFixRounds; checks.test retry pass and retry fail tests; e2e checks failed test
- ✓ **AC8**: ship.js `prRows`, decided, `changesList` with +/− and both links, Hold and Ask buttons, `costLine`; no pre or spec; e2e "PR open: the rows, decided, changes, cost"
- ✓ **AC9**: ship.js ciCell shows "not checked yet" when ci is null and the No CI text when checks is empty; detail nulls ci when readAt is 0; e2e "CI not read yet, and no CI at all"
- ✓ **AC10**: ship.ts `hold()` checks the PR state, calls `gh pr ready [--undo]`, returns 409/502 and leaves the row unchanged on error; the existing isDraft guard stops the merge; ship.test hold and draft tests; e2e hold/release test; the client reports errors and the screen stays as it was
- ✓ **AC11**: `saveCi` in `watch()`, `ciOf`, the `ship_ci` migration; ship.test "an open PR's CI is kept per check" reads it back from a new lab on the same store
- ✓ **AC12**: ship.js shows the last stuck/merge/conflict ship item as `p.reason` for pr_needs_you; e2e "PR needs you: the reason is at the top"
- ✓ **AC13**: drawer.js `activityNow`/`activity()` (writing…, or the last tool since the last run), re-rendered on every renderItems; queued says "Waiting for a free slot."; e2e running/queued test (static only)
- ✓ **AC14**: ship/index.ts detail sets changesError "The worktree is removed"; ship.js merged screen with the PR link, changesList without Open diff, and costLine; ship.test worktree-removed test; e2e merged checks
- ✓ **AC15**: gates.js `renderDoc` folds earlier versions under "Spec vN · sent back: feedback"; `registerItem("tool", null)`; e2e long-ticket History and Debug assertions
- ✓ **AC16**: drawer.js `placeReply` hides `#followup` unless status.followUp and moves it into Now or History; e2e: hidden on spec review in both tabs, visible on checks failed
- ✓ **AC17**: index.html `#d-menu` details with `#d-cancel`; `renderHead` sets `d-menu.hidden = !cancellable`; e2e Cancel test through the menu, and the merged ticket's `#d-menu` is hidden
- ✓ **AC18**: drawer.js `renderHead` adds the `unseen` class and an aria-label when the ticket turns "you" while off Now; `show("now")` clears it; e2e marker test
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed shaped like #27; e2e long ticket test (Approve and build in viewport, History and Debug render). Checking the real #27 by hand is left to the user, as the plan says
- ✓ **AC20**: lab.spec.ts covers every R22 action through the new screens; the suite is written but was not run in the sandbox (no browsers). It needs a local `npm run e2e`

### Planned tests

- ✓ **ship.test: an open PR's CI is kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read" (new lab on the same store)
- ✓ **ship.test: hold turns the PR into a draft and the lab doesn't merge it; release marks it ready**: "hold makes the PR a draft and release marks it ready…" plus "a draft PR with green CI is not merged"
- ✓ **ship.test: hold on a merged PR answers 409 and calls no pr ready**: in the combined hold test (setPrState MERGED → 409, no ready call)
- ✓ **ship.test: a gh error on hold answers 502 and leaves held unchanged**: in the combined hold test (failReady → 502, draft unchanged; exercised on release)
- ✓ **ship.test: fileStats counts added and removed lines per file**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **ship.test: the detail has no changes and says why once the worktree is removed**: same name in ship.test.ts
- ✓ **checks.test: retry runs the agreed checks again without an agent run; pass moves on, fail returns with new output**: split into "retry runs the agreed checks again…: a pass moves on" and "a retry that fails again returns to checks_failed with the new output"; also adds a cancel test
- ✓ **checks.test: retry is refused unless the checks failed**: "retry is refused unless the checks failed" (409)
- ✓ **test/core/ui-doc.test.ts**: new file: sections, criteria (three shapes plus continuation), blocks
- ✓ **test/e2e/serve.ts E2E_LONG_TICKET seed**: seeds t-long-0001 in plan_review: 2 specs (v1 sent back), 14 criteria, 250 tool/result pairs, 8 runs, 4 checks, 2 reviews, 1 plancheck
- ✓ **lab.spec.ts: selector updates**: History tab, #now-body/#now-bar, Send back, and #d-menu → #d-cancel throughout
- ✓ **lab.spec.ts: a ticket opens on Now (AC1)**: "a ticket opens on Now, whatever tab was open before…"
- ✓ **lab.spec.ts: spec review (AC2–AC4)**: "spec review: whose turn, compact criteria…" plus "Send back on the spec" (note required)
- ✓ **lab.spec.ts: plan review editable check command (AC5)**: "plan review: the check command is editable…"
- ✓ **lab.spec.ts: a question is answered on Now (AC6)**: the updated requests test plus "a tool request is denied and a question declined"
- ✓ **lab.spec.ts: checks failed (AC7)**: "checks failed: the command, the last 20 lines, the full output, the reply box and Retry"
- ✓ **lab.spec.ts: PR open rows, decided, changes, hold and release (AC8–AC10)**: "PR open: the rows…", "CI not read yet, and no CI at all", "hold the merge…release"
- ✓ **lab.spec.ts: running shows the current activity (AC13)**: "running shows the current activity; queued…; merged…" (static seed, no live update)
- ✓ **lab.spec.ts: History folds the old spec, no tool calls; Debug lists them (AC15)**: long ticket test plus the opens-on-Now test
- ✓ **lab.spec.ts: the reply box only where a reply is possible (AC16)**: covered across the spec screen, checks failed, PR open and running tests
- ✓ **lab.spec.ts: Cancel lives in the menu (AC17)**: "Cancel on a ticket waiting for you" via #d-menu, and the merged ticket's menu is hidden
- ✓ **lab.spec.ts: the Now tab is marked (AC18)**: "the Now tab is marked when it becomes your turn while you are on History"
- ✓ **lab.spec.ts: the long ticket (AC19)**: "the long ticket: the decision is in view on Now without scrolling…"
- ✓ **test/e2e/screenshots.spec.ts**: selectors updated; "Now screens" test shoots each seeded screen, the long ticket and its History, plus spec, tool approval and question

### Suggestions

- **History lost the conversation's per-kind backgrounds** (`public/css/core/drawer.css`): The `#chat .item` rules were deleted instead of being renamed to `#history`: the accent tint on user messages, the fill on tool items, and `background: none` on assistant and thinking items. Every item now falls back to the plain `.item` surface card, so History doesn't look the way the conversation does today (R16). Fix: rename those four rules to `#history .item...`. The `#items .item.decision` rules are now dead and could be removed too.
- **The PR screen's muted line never says what happens next** (`public/js/features/ship.js`): In the `pr_open`/`pr_needs_you` render, `next` is `held ? "" : t.status === "pr_open" ? "" : ""`, so it is always empty. R4 asks for the muted line to say what happens next. The whose-turn line does carry it, but the ternary is dead code. Either set a real `next` (for example "the lab polls CI") or replace the ternary with `""`. Also, with no CI, `turn` is "lab", so the screen reads "Nothing for you: merge it on GitHub when you're ready", which contradicts itself.
- **Review failed shows the evidence instead of the status for unmet criteria** (`public/js/features/review.js`): Each row is `code id` plus `c.evidence ?? c.status`, so the user can't see whether a criterion is missing or changed. Showing the status next to the evidence would match R9 more closely.
- **Some acceptance-criteria edges have no test** (`test/e2e/lab.spec.ts`): AC3: no test shows that exactly 8 criteria appear with no "Show more" (the code's `total > 8 ? 5 : Infinity` is correct). AC13: the running test only reads a seeded static line; nothing checks that the line updates as new tool or text events arrive. AC16: sending the reply box on checks_failed is not exercised. AC10: the unit test does not assert the `pr ready` call made on release (the e2e test does).
- **Show more and the note field reset on every re-render** (`public/js/features/gates.js`): `renderNow` rebuilds the body and the bar on every SSE event (`renderItems` always calls it). Any event that arrives while a document is in review collapses the expanded criteria and clears a note being typed. The old card behaved the same way and statuses rarely stream while in review, so this is low risk, but keeping the bar node across renders while the ticket and status are unchanged would avoid it.

## Round 1: passed

2026-12-13 12:45:02 UTC · strong (high), opus

I found nothing blocking. Every acceptance criterion and every test the plan names is in the change. It splits the drawer into Now, History and Debug, and each status's Now screen is registered by the feature that owns that status. The server now keeps the last CI result it read, can hold or release the merge, and can re-run failed checks without an agent run. The agreed checks don't run the end-to-end tests, so I checked those by reading the code. A few things should still be fixed: one display bug in the CI row, some History styling that was removed, and two small gaps against the plan.

### Acceptance criteria

- ✓ **AC1**: drawer.js select() calls show("now"). e2e "a ticket opens on Now, whatever tab was open before…"
- ✓ **AC2**: renderNow builds #d-turn with the turn colour, the title and #d-sub (repo, issue/PR links from registerHead, next). renderHead no longer has the branch, tier or composer; placeReply hides #followup. e2e spec review and opens-on-Now tests
- ✓ **AC3**: gates.js docNow: hideFrom = total > 8 ? 5 : Infinity, "Show N more" button. e2e long ticket (Show 9 more → 14) and spec review (Show 36 more)
- ✓ **AC4**: The bar sits in #now-bar outside the scrolling #now-body. Send back sets setCustomValidity. e2e "Send back on the spec" and spec review scrollTop=0 test
- ✓ **AC5**: docNow plan: editable .cmd input sent as checkCommand; plancheck-findings shown when !approved && !passed. e2e plan review and long ticket
- ✓ **AC6**: requests.js renderRequest live:true plus registerNow("needs_input"). e2e agent's requests test and deny/decline test
- ✓ **AC7**: checks.js checks_failed screen (code, exit, pre.tail of the last 20 lines, Full output). POST checks/retry in checks/index.ts. checks.test retry pass/fail tests (calls.length stays 1). e2e checks failed
- ✓ **AC8**: ship.js pr_open: prRows, Decided without you, changesList, Hold/Ask bar, costLine; no pre or spec. e2e "PR open: the rows…"
- ✓ **AC9**: detail returns ci null when readAt is 0, which shows "not checked yet"; empty checks shows the No CI text. e2e "CI not read yet, and no CI at all"
- ✓ **AC10**: shipper.hold (gh pr ready --undo / ready, 409 for merged/closed, 502 on gh error, row unchanged). The existing isDraft guard stops the merge. ship.test hold test and draft-not-merged test; e2e hold/release
- ✓ **AC11**: saveCi in watch() into ship_ci, ciOf. ship.test "an open PR's CI is kept…" reads it back through a new lab on the same db
- ✓ **AC12**: pr_needs_you puts p.reason from the stuck/merge/conflict ship item first; reply box via followUp. e2e "PR needs you"
- ✓ **AC13**: activityNow/activity() in drawer.js; activity() is in the render signature so the line updates live. queued screen. e2e running/queued test
- ✓ **AC14**: merged screen: Merged., PR link, changesList (only changesError when the worktree is gone), costLine. ship.test worktree removed; e2e Seed merged has no Open diff
- ✓ **AC15**: gates.js renderDoc folds non-last versions as old-doc "Spec vN · sent back: …"; registerItem("tool", null); Debug reads state.items. e2e long ticket
- ✓ **AC16**: placeReply hides #followup unless status.followUp. e2e spec review (hidden on Now and History), checks failed (visible, Reply focuses it)
- ✓ **AC17**: index.html #d-menu details holding #d-cancel; d-menu.hidden = !cancellable; runner.ts cancel handles checking. e2e Cancel via menu; Seed merged menu hidden
- ✓ **AC18**: renderHead adds unseen and aria-label when the status changes to Needs you while tab !== now; show("now") clears it. e2e "the Now tab is marked…"
- ✓ **AC19**: serve.ts E2E_LONG_TICKET seed (8 runs, 250 tool pairs, 4 checks, 2 reviews, 1 plancheck, 2 specs, plan with 14 ACs). e2e long ticket checks Approve and build in viewport, History and Debug. The check against the real #27 stays manual, as the plan says
- ✓ **AC20**: e2e covers approve/send back spec and plan, check command, answer/decline, approve/deny, reply, cancel menu, open/retry PR, local merge, Open diff, PR link, Debug. The suite isn't part of the agreed checks, so I couldn't confirm it passes

### Planned tests

- ✓ **ship.test: an open PR's CI is kept per check and read back after a restart**: "an open PR's CI is kept per check, with when it was read" (includes a new lab on the same store)
- ✓ **ship.test: hold turns the PR into a draft and the lab doesn't merge it; release marks it ready**: Split into "hold makes the PR a draft and release marks it ready…" and "a draft PR with green CI is not merged". The plain `pr ready` call is asserted in the e2e hold test
- ✓ **ship.test: hold on a merged PR answers 409 and calls no pr ready**: Inside the combined hold test: 409 /already merged/ and no ready call after it
- ✓ **ship.test: a gh error on hold answers 502 and leaves held unchanged**: Inside the combined hold test: failReady("boom") → 502, draft stays true
- ✓ **ship.test: fileStats counts added and removed lines per file**: "fileStats counts added and removed lines per file, ignoring +++ and ---"
- ✓ **ship.test: the detail has no changes and says why once the worktree is removed**: Test of the same name
- ✓ **checks.test: retry runs the agreed checks again without an agent run (pass moves on, fail returns)**: Split into "retry runs the agreed checks again… a pass moves on" and "a retry that fails again returns to checks_failed with the new output"
- ✓ **checks.test: retry is refused unless the checks failed**: Test of the same name, asserts status 409
- ✓ **test/core/ui-doc.test.ts**: New file: sections, criteria shapes plus continuation lines, and blocks
- ✓ **test/e2e/serve.ts E2E_LONG_TICKET seed**: serve.ts E2E_LONG_TICKET block, plus E2E_SEED tickets for each status
- ✓ **lab.spec.ts selector updates**: History tab, #now-body/#now-bar, Send back, #d-menu then #d-cancel
- ✓ **e2e: a ticket opens on Now (AC1)**: "a ticket opens on Now, whatever tab was open before…"
- ✓ **e2e: spec review (AC2–AC4)**: "spec review: whose turn, compact criteria…" plus "Send back on the spec"
- ✓ **e2e: plan review editable check command (AC5)**: "plan review: the check command is editable…"
- ✓ **e2e: a question is answered on Now (AC6)**: Updated "the agent's requests…" plus "a tool request is denied and a question declined"
- ✓ **e2e: checks failed (AC7)**: "checks failed: the command, the last 20 lines…"
- ✓ **e2e: PR open rows, decided, changes, hold and release (AC8–AC10)**: "PR open: the rows…", "PR open: CI not read yet…", "hold the merge…"
- ✓ **e2e: running shows the current activity (AC13)**: "running shows the current activity; queued…; merged…"
- ✓ **e2e: History folds the old spec, no tool calls; Debug lists them (AC15)**: "the long ticket…" test
- ✓ **e2e: the reply box only where a reply is possible (AC16)**: Covered in the spec review, checks failed, PR and running tests
- ✓ **e2e: Cancel lives in the menu (AC17)**: "Cancel on a ticket waiting for you closes it" via #d-menu; merged has the menu hidden
- ✓ **e2e: the Now tab is marked (AC18)**: "the Now tab is marked when it becomes your turn…"
- ✓ **e2e: the long ticket (AC19)**: "the long ticket: the decision is in view on Now…"
- ✓ **screenshots.spec.ts updates**: Selectors updated; new "Now screens" test with a second seeded server in playwright.screenshots.config.ts

### Suggestions

- **CI row reads "read just now ago"** (`public/js/features/ship.js`): prRows renders `read ${ago(ci.readAt)} ago`. `ago()` in board.js returns "just now", "5 min" or "2 h", so a fresh read shows "read just now ago". Add " ago" only when the result isn't "just now", or change the wording. The e2e test only checks for "read ", so it doesn't catch this.
- **History cards lost their background styling** (`public/css/core/drawer.css`): The `#chat .item` rules were deleted instead of renamed to `#history`. These were the surface background, the accent tint on user messages and the no-background style for assistant and thinking messages. History now shows user messages without a tint and cards without the surface colour. Rename the selectors to `#history .item…`. The `#items .item.decision` rules are now dead and can go.
- **The PR screens leave "what happens next" empty in the muted line** (`public/js/features/ship.js`): R4 asks for a muted line that says what happens next. On pr_open and pr_needs_you, `next` is always "" (the expression `held ? "" : … ? "" : ""`), and the next-step text goes in `say` instead. The done, ship_failed, merged, failed and other finished screens also pass an empty `next`. The whose-turn line carries the information, but the muted line on these screens doesn't say what comes next.
- **Criteria not met show the evidence, not the criterion text** (`public/js/features/review.js`): review_failed lists `c.evidence ?? c.status` next to each AC id. Review criteria carry no text, so the user sees, for example, "AC2 no test" without the criterion itself. Looking up each id's text in the approved spec with `criteria()` from doc.js would make the list readable.
- **The full diff runs on every ticket open and every status change** (`src/features/ship/index.ts`): `detail()` now runs `diff(t)` on each GET of a ticket. The client also fetches the detail again on every status change (refreshDetail). The plan accepted this risk. For large worktrees, a lazily loaded `/changes` route would keep opening a ticket fast.
