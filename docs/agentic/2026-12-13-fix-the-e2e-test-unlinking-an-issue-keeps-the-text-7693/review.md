# Review: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time

| | |
|---|---|
| Ticket | `t-mxlwtc04-7693` |
| Rounds | 6 |

## Round 1: passed

2026-12-13 14:11:51 UTC · strong (high), opus

The change does what the spec and plan ask, and I found no problems. `issues.js` now has a `pick` counter. `unlink()` increments it, which covers choosing a form, changing the repo, resetting the dialog and a failed load. Each pick of an issue also increments it, and a pick that is no longer the latest is dropped on both success and failure. Closing the dialog doesn't touch the counter. The seven new tests in `lab.spec.ts` match the plan. The existing test is unchanged and has no added waits. Only `npx tsc` has been run: AC1's 30-run loop and AC9's full e2e run still need Chromium (locally or in CI).

### Acceptance criteria

- ✓ **AC1**: The existing test at `lab.spec.ts:279-307` is unchanged and has no added waits. The race it hit (pick #5, then click Feature before the issue arrives) is fixed in `issues.js`: the `$("pick")` click calls `unlink()`, which increments `pick`, and the late response then returns at `if (mine !== pick) return`. Whether it passes 30 runs in a row needs a run in CI or locally, since the sandbox has no Chromium.
- ✓ **AC2**: Fix: `issues.js:80` returns before linking or dispatching `prefill`. Test: "a form chosen meanwhile keeps it unlinked and your text" checks the link is visible, no #5 chip, Feature pressed and Bug not, Title "Mine", the typed field value, and an empty `issueInput`. As the plan explains, it checks the hidden field instead of creating a ticket.
- ✓ **AC3**: The `f.repo` change listener calls `unlink()`, which increments `pick`. Test: "a repo chosen meanwhile keeps it unlinked" checks the link, no chip, Bug not pressed, an empty Title and an empty `issueInput`.
- ✓ **AC4**: `f.reset()` in `forms.js` onsubmit fires `reset`, which runs `unlink()` and increments `pick`. Test: "a ticket created meanwhile: the next one starts clean" asserts the POST has no `issue`, then after release and reopen checks a clean dialog and an empty `issueInput`.
- ✓ **AC5**: `const mine = ++pick` in the list click handler means the later pick wins. Test: "of two picks, the last one wins whatever order they land in" checks the #6 chip, no #5, Title from #6, and `issueInput` "6" (the hidden field, as the plan explains).
- ✓ **AC6**: `issues.js:89` makes the catch return early for a pick that was taken back. Test: "a pick taken back that fails says nothing" checks no alerts, the link visible, Feature pressed and an empty `issueInput`.
- ✓ **AC7**: For the current pick, the catch still calls `unlink()` and then `report(err)`. Test: "the current pick failing unlinks and says why" checks the alert says "GitHub is down", the link is visible, there is no chip and `issueInput` is empty.
- ✓ **AC8**: Closing (`new-close` and the backdrop) only calls `dialog.close()` and doesn't touch `pick`. Reopening runs `load()`, which keeps `issue.value` and only hides the link and chip based on it. Test: "closing the dialog meanwhile keeps the pick" checks the #5 chip, Bug pressed, What happens prefilled and `issueInput` "5".
- ✓ **AC9**: The only behaviour change is the early returns for a pick that is no longer the latest, so a pick with nothing pending behaves as before. The full `npm run e2e` run still needs to be done in CI or locally.
- ✓ **AC10**: `holdIssue` holds the response with `page.route` on a promise, and release waits for `requestfinished` plus a `setTimeout(0)` round trip on the page. Nothing sleeps. Used by test 1.

### Planned tests

- ✓ **holdIssue helper**: `lab.spec.ts`, added after `unique`, matches the plan word for word.
- ✓ **issueInput / pickFive constants**: Defined inside `test.describe("an issue that loads late")`, alongside a small `reopen` helper that matches the reopen step the plan spells out.
- ✓ **1. a form chosen meanwhile keeps it unlinked and your text**: Present, with every assertion the plan lists.
- ✓ **2. a repo chosen meanwhile keeps it unlinked**: Present. It waits on `/api/issues?` and `selectOption` together in `Promise.all`, with every assertion the plan lists.
- ✓ **3. a ticket created meanwhile: the next one starts clean**: Present. It checks the POST has no `issue` and the dialog is hidden, then releases, reopens and asserts a clean dialog.
- ✓ **4. of two picks, the last one wins whatever order they land in**: Present, with both extra routes for #6 and every assertion the plan lists.
- ✓ **5. a pick taken back that fails says nothing**: Present. The dialog listener is registered before the release and alerts are expected to be `[]`.
- ✓ **6. the current pick failing unlinks and says why**: Present. It waits for the dialog event, expects "GitHub is down", dismisses it, then checks the dialog is unlinked.
- ✓ **7. closing the dialog meanwhile keeps the pick**: Present. It closes with the "Close" button (`aria-label` on `#new-close`), releases, reopens and checks the dialog is linked and prefilled.
- ✓ **existing test unchanged**: The diff doesn't touch `lab.spec.ts:279-307`.

No findings.

## Round 1: passed

2026-12-13 14:13:39 UTC · strong (high), opus

The fix in public/js/features/issues.js matches the plan. A module-level `pick` counter goes up in `unlink()`, which runs on form pick, repo change, reset, load failure and the Unlink button. Each list click takes `const mine = ++pick`, and both the success path and the catch return early when `mine !== pick`. Closing the dialog leaves `pick` alone. The seven tests in test/e2e/lab.spec.ts under "an issue that loads late" match the plan's steps and assertions, use the `holdIssue` helper instead of sleeps, and the existing "unlinking an issue…" test is left as it was. One caveat: I couldn't run the e2e suite, so the 30-runs and full-suite criteria rest on the plan's reasoning rather than a run.

### Acceptance criteria

- ✓ **AC1**: lab.spec.ts:335-363: the steps are unchanged and no waits were added. issues.js now drops a pick that has been taken back, which removes the race. I couldn't do the 30-run check here (no browser).
- ✓ **AC2**: issues.js: the `$("pick")` click calls unlink() → pick++, and the click handler returns at `if (mine !== pick) return;` before setting issue.value, dispatching prefill or moving focus. Covered by the test "a form chosen meanwhile keeps it unlinked and your text".
- ✓ **AC3**: The `f.repo` change listener calls unlink() → pick++. Covered by the test "a repo chosen meanwhile keeps it unlinked".
- ✓ **AC4**: forms.js calls f.reset() after creating a ticket, and the `reset` listener calls unlink() → pick++. Covered by the test "a ticket created meanwhile: the next one starts clean".
- ✓ **AC5**: Each click takes `const mine = ++pick`, so an earlier pick's response is ignored. Covered by the test "of two picks, the last one wins whatever order they land in".
- ✓ **AC6**: The catch starts with `if (mine !== pick) return;`, so no report and no unlink. Covered by the test "a pick taken back that fails says nothing".
- ✓ **AC7**: When the failing pick is still current, the catch still calls unlink() and report(err). Covered by the test "the current pick failing unlinks and says why".
- ✓ **AC8**: Closing doesn't touch `pick`, and load() on reopen keeps issue.value and the chip. Covered by the test "closing the dialog meanwhile keeps the pick".
- ✓ **AC9**: Nothing changes when no pick is pending, and forms.js is untouched. I couldn't run the full e2e suite here.
- ✓ **AC10**: holdIssue() (lab.spec.ts:49) holds the `/api/issues/5?` route until release() and waits for requestfinished plus one setTimeout round trip, with no sleeps.

### Planned tests

- ✓ **Existing test "unlinking an issue keeps the text, and a new form unlinks it" unchanged**: lab.spec.ts:335-363, no waits added
- ✓ **holdIssue helper**: lab.spec.ts:49-63, as in the plan
- ✓ **issueInput / pickFive constants**: lab.spec.ts:366-370, used only inside the new describe block
- ✓ **1. a form chosen meanwhile keeps it unlinked and your text**: lab.spec.ts:374-390, all assertions from the plan present
- ✓ **2. a repo chosen meanwhile keeps it unlinked**: lab.spec.ts:392-406, Promise.all with waitForResponse plus selectOption "demo"
- ✓ **3. a ticket created meanwhile: the next one starts clean**: lab.spec.ts:408-430, POST has no issue, then reopens and checks the dialog is clean
- ✓ **4. of two picks, the last one wins whatever order they land in**: lab.spec.ts:432-454, routes add #6, then checks the chip, title and issueInput "6"
- ✓ **5. a pick taken back that fails says nothing**: lab.spec.ts:456-471, alerts is [] and the dialog is unchanged
- ✓ **6. the current pick failing unlinks and says why**: lab.spec.ts:473-485, the alert says "GitHub is down" and the issue is unlinked
- ✓ **7. closing the dialog meanwhile keeps the pick**: lab.spec.ts:487-499, after reopen: chip shown, Bug pressed, "What happens" prefilled, issueInput "5"

### Suggestions

- **The diff holds a lot of work that has nothing to do with this ticket**: Besides issues.js and the new lab.spec.ts tests, the diff changes the drawer (Now/History tabs, registerNow), adds `npm run link` and the no-key page, adds `gh run view` branch lookups in permissions.ts, ship hold/CI storage, sendError/tableCell, store.markInterrupted's return type, docs, and several existing e2e tests ("Request changes" → "Send back", the Changes diff dialog). The spec and plan cover none of it. Most likely the diff was taken against an old base rather than this ticket's branch point. Check the base before merging, so that unreviewed changes, and the edits to other e2e tests, don't go in under this ticket.

## Round 1: passed

2026-12-13 17:24:43 UTC · strong (high), opus

The fix in `public/js/features/issues.js` matches the plan exactly. It adds a module-level `pick` counter, and `unlink()` increments it. The issue-list click handler takes `const mine = ++pick` and returns early on both the success path and the error path if the pick is no longer current. Since choosing a form, changing the repo, resetting the dialog and picking another issue all go through `unlink()` or a new pick, every case the spec lists is covered, while closing the dialog leaves the pick alone (R6). All seven new e2e tests are in `test/e2e/lab.spec.ts` as the plan describes, the existing test is untouched, and I found nothing blocking.

### Acceptance criteria

- ✓ **AC1**: The test "unlinking an issue keeps the text, and a new form unlinks it" (lab.spec.ts:335) is unchanged and has no waits. The race behind the flakiness (pick #5, then click Feature before the issue arrives) is now discarded by `mine !== pick` in issues.js. "Unlink the issue" is only visible once the response has landed, so the first unlink still keeps the prefilled text. I couldn't run the 30 repetitions here.
- ✓ **AC2**: issues.js: clicking a form calls `$("pick")` → `unlink()` → `pick++`, so the late success returns before linking or prefilling. Checked by the test "a form chosen meanwhile keeps it unlinked and your text".
- ✓ **AC3**: The `f.repo` change listener calls `unlink()`, which increments `pick`. Checked by the test "a repo chosen meanwhile keeps it unlinked".
- ✓ **AC4**: forms.js onsubmit calls `f.reset()`, which fires the `reset` listener → `unlink()`. Checked by the test "a ticket created meanwhile: the next one starts clean", which also asserts that the POST has no `issue`.
- ✓ **AC5**: Each pick takes `++pick`, so the earlier pick's late response fails `mine !== pick`. Checked by the test "of two picks, the last one wins whatever order they land in".
- ✓ **AC6**: The catch block returns early when `mine !== pick`, so there is no `report` and no `unlink`. Checked by the test "a pick taken back that fails says nothing".
- ✓ **AC7**: For a current pick, the catch block still runs `unlink()` and `report(err)`. Checked by the test "the current pick failing unlinks and says why".
- ✓ **AC8**: Closing the dialog doesn't touch `pick`. On reopen, `load()` keeps `issue.value` and shows the chip. Checked by the test "closing the dialog meanwhile keeps the pick".
- ✓ **AC9**: With no pending pick, the dialog's behaviour is unchanged: the only new code is the counter checks, and `unlink()` otherwise works as before. I couldn't run the e2e suite in this review.
- ✓ **AC10**: The `holdIssue` helper uses `page.route` to hold the response until `release()`. That is deterministic and involves no sleeps. It is used by the test "a form chosen meanwhile keeps it unlinked and your text".

### Planned tests

- ✓ **holdIssue helper**: lab.spec.ts:49, same as in the plan
- ✓ **issueInput / pickFive constants**: lab.spec.ts:366-370, inside the describe block, so only the new tests use them
- ✓ **1. a form chosen meanwhile keeps it unlinked and your text**: lab.spec.ts:374
- ✓ **2. a repo chosen meanwhile keeps it unlinked**: lab.spec.ts:392
- ✓ **3. a ticket created meanwhile: the next one starts clean**: lab.spec.ts:408
- ✓ **4. of two picks, the last one wins whatever order they land in**: lab.spec.ts:432
- ✓ **5. a pick taken back that fails says nothing**: lab.spec.ts:456
- ✓ **6. the current pick failing unlinks and says why**: lab.spec.ts:473
- ✓ **7. closing the dialog meanwhile keeps the pick**: lab.spec.ts:487
- ✓ **existing test "unlinking an issue keeps the text, and a new form unlinks it" unchanged**: lab.spec.ts:335-363, no waits added

### Suggestions

- **The diff includes a lot of work this ticket didn't plan**: The plan changes only `public/js/features/issues.js` and `test/e2e/lab.spec.ts`. The diff also carries the Now/History drawer redesign, the `npm run link` key flow, the `gh run view` branch lookup, ship's hold/CI screen, restart relabelling, `http.ts` error bodies, docs and more. This looks like the base branch merged into this branch rather than work done for this ticket, but it makes the change hard to review as a unit. Before merging, check the PR diff against current `main` and confirm it contains only the two planned files.

## Round 1: passed

2026-12-13 18:01:05 UTC · strong (high), opus

The fix in `public/js/features/issues.js` matches the plan exactly. It adds a `pick` counter. `unlink()` increments it, and that covers choosing a form, changing the repo, a dialog reset and a failed list load. A new issue pick takes its own number with `++pick`. When an issue arrives, or fails, after its pick has been cancelled, it is dropped before it can link, prefill or report anything. Closing the dialog doesn't touch the counter. `forms.js` is unchanged. The seven planned e2e tests are in `test/e2e/lab.spec.ts` with the planned `holdIssue` helper, and the existing flaky test looks untouched with no waits added. The e2e runs themselves (AC1, AC9) couldn't be run here; those rows are judged from the code.

### Acceptance criteria

- ✓ **AC1**: issues.js: choosing a form calls `unlink()` (pick++), and the late response then returns at `if (mine !== pick) return;` (line 80), so the race behind the flaky test is gone. The test at lab.spec.ts:335 has its original steps and no waits. I couldn't run the 30 repeats here (no Chromium).
- ✓ **AC2**: Form-picker click → `unlink()` → pick++; the late success returns before `issue.value`, the chip and `prefill`. Covered by the test 'a form chosen meanwhile keeps it unlinked and your text' (lab.spec.ts:374).
- ✓ **AC3**: The `f.repo` change listener calls `unlink()`, which cancels the pick. Test 'a repo chosen meanwhile keeps it unlinked' (lab.spec.ts:392).
- ✓ **AC4**: `f.reset()` after create triggers the reset listener, which calls `unlink()`; the late response is ignored. Test 'a ticket created meanwhile: the next one starts clean' (lab.spec.ts:408) checks that the POST has no `issue` and that the reopened dialog is clean.
- ✓ **AC5**: Each pick takes `const mine = ++pick`, so A's late response fails the `mine !== pick` check. Test 'of two picks, the last one wins…' (lab.spec.ts:432) checks the #6 chip, title and `issueInput` = "6".
- ✓ **AC6**: The catch block starts with `if (mine !== pick) return;` (line 89), so there's no `report` or `unlink`. Test 'a pick taken back that fails says nothing' (lab.spec.ts:456) checks that no alert appears.
- ✓ **AC7**: A current pick that fails still calls `unlink()` and `report(err)`. Test 'the current pick failing unlinks and says why' (lab.spec.ts:473).
- ✓ **AC8**: Closing the dialog (`new-close`) doesn't touch `pick`. On reopen, `load()` keeps `issue.value` and the chip. Test 'closing the dialog meanwhile keeps the pick' (lab.spec.ts:487).
- ✓ **AC9**: The behavior change is limited to cancelled picks, so successful picks, unlinking, form choice and repo change work as before. I couldn't run the full e2e suite here.
- ✓ **AC10**: The `holdIssue` helper holds the response with `page.route` until `release()`; no sleeps. The AC2 test uses it.

### Planned tests

- ✓ **holdIssue helper**: lab.spec.ts:49, as planned (route held on a promise, optional 500 'GitHub is down', requestfinished plus one setTimeout round trip).
- ✓ **existing test 'unlinking an issue keeps the text, and a new form unlinks it' unchanged**: lab.spec.ts:335: original steps, no waits added.
- ✓ **a form chosen meanwhile keeps it unlinked and your text**: lab.spec.ts:374: every assertion the plan lists.
- ✓ **a repo chosen meanwhile keeps it unlinked**: lab.spec.ts:392: Promise.all of the waitForResponse and selectOption('demo'), then the planned checks.
- ✓ **a ticket created meanwhile: the next one starts clean**: lab.spec.ts:408: POST issue undefined, dialog hidden, reopen helper, then the clean-state checks.
- ✓ **of two picks, the last one wins whatever order they land in**: lab.spec.ts:432: routes add issue #6, then the chip, title and issueInput '6' are checked after #5 is released.
- ✓ **a pick taken back that fails says nothing**: lab.spec.ts:456: dialog listener registered before release; alerts == [] and Feature pressed.
- ✓ **the current pick failing unlinks and says why**: lab.spec.ts:473: alert 'GitHub is down' dismissed, link visible, issueInput ''.
- ✓ **closing the dialog meanwhile keeps the pick**: lab.spec.ts:487: chip #5, Bug pressed, 'What happens' prefilled, issueInput '5'.

### Suggestions

- **The diff carries much more than this fix**: Besides issues.js and the new tests in lab.spec.ts, the diff includes the Now/History drawer, `npm run link`, the `gh run view` permission lookup, ship hold/CI, `markInterrupted` returning ids, doc edits and more, none of which the plan mentions. It's likely the diff was taken against an older base and these changes come from other PRs already on `main`. Before merging, confirm that this branch adds only issues.js and the `an issue that loads late` tests, so unrelated changes don't ride along unreviewed.
- **The existing test couldn't be compared with main** (`test/e2e/lab.spec.ts`): The test 'unlinking an issue keeps the text, and a new form unlinks it' (line 335) has the same steps as the spec describes and no waits. The diff was cut off before this part of the file, though, so I couldn't confirm it's byte-for-byte the same as on `main`. A quick `git diff main -- test/e2e/lab.spec.ts` would settle AC1's 'steps unchanged' condition.

## Round 1: passed

2026-12-13 18:23:36 UTC · strong (high), opus

The fix in public/js/features/issues.js follows the plan exactly. There is a `pick` counter, `unlink()` bumps it, and the list click handler captures `mine = ++pick` and returns early on success and on failure once the pick is no longer current. Every way of cancelling (form picker, repo change, reset, another pick) goes through `unlink()` or `++pick`, and closing the dialog doesn't touch the counter. The seven "an issue that loads late" e2e tests and the `holdIssue` helper match the plan step by step, and the existing flaky test is unchanged with no waits. I found nothing blocking. The 30-run and full-suite results (AC1, AC9) can only be confirmed by running Playwright, and nothing in the review shows such a run.

### Acceptance criteria

- ✓ **AC1**: The test "unlinking an issue keeps the text, and a new form unlinks it" (lab.spec.ts:335) keeps its steps with no waits added. The fix (issues.js `if (mine !== pick) return` after the await, plus `pick++` in unlink) means a Feature click before #5 arrives discards the late pick. The 30-run result itself isn't shown.
- ✓ **AC2**: The `$("pick")` click listener calls unlink() (pick++), and the stale success returns before setting issue.value, the chip or the prefill. Covered by the test "a form chosen meanwhile keeps it unlinked and your text".
- ✓ **AC3**: The f.repo change listener calls unlink() and then load(). Covered by the test "a repo chosen meanwhile keeps it unlinked".
- ✓ **AC4**: `f.addEventListener("reset", unlink)` cancels the pick. Covered by "a ticket created meanwhile: the next one starts clean", which checks the POST has no issue and the reopened dialog is clean.
- ✓ **AC5**: `const mine = ++pick` on each list click, so only the last pick can link. Covered by "of two picks, the last one wins whatever order they land in" (B lands first, then A is released; chip, title and issueInput all show 6).
- ✓ **AC6**: `if (mine !== pick) return;` is the first line of the catch block. Covered by "a pick taken back that fails says nothing" (alerts equal [] and Feature stays pressed).
- ✓ **AC7**: For a current pick, the catch block still calls unlink() and report(err). Covered by "the current pick failing unlinks and says why".
- ✓ **AC8**: Closing doesn't touch pick, and load() keeps issue.value (link and chip are set from it). Covered by "closing the dialog meanwhile keeps the pick".
- ✓ **AC9**: The fix only adds guards in issues.js, and the paths with no pending pick behave as before. No full e2e run is shown.
- ✓ **AC10**: holdIssue() holds the route on a promise until release() and waits on requestfinished plus one setTimeout(0) round trip, with no sleeps. Test 1 covers AC2.

### Planned tests

- ✓ **holdIssue helper**: lab.spec.ts:49, matching the plan's code.
- ✓ **existing test "unlinking an issue keeps the text, and a new form unlinks it" unchanged**: lab.spec.ts:335-363: the steps match the spec, and no waits were added.
- ✓ **a form chosen meanwhile keeps it unlinked and your text**: lab.spec.ts:374, with all the checks the plan lists.
- ✓ **a repo chosen meanwhile keeps it unlinked**: lab.spec.ts:392: Promise.all with the /api/issues? response and selectOption "demo".
- ✓ **a ticket created meanwhile: the next one starts clean**: lab.spec.ts:408
- ✓ **of two picks, the last one wins whatever order they land in**: lab.spec.ts:432: the list and #6 routes are set up as planned.
- ✓ **a pick taken back that fails says nothing**: lab.spec.ts:456
- ✓ **the current pick failing unlinks and says why**: lab.spec.ts:473
- ✓ **closing the dialog meanwhile keeps the pick**: lab.spec.ts:487

### Suggestions

- **The diff has a lot of work that isn't this ticket's**: Besides issues.js and the new e2e tests, the diff changes much more: the drawer's Now/History redesign, `npm run link` and the new token handling, the gh run view lookup, ship hold/CI, the checks retry route, the restart relabel, plus edits to many other e2e tests (for example "Request changes" renamed to "Send back"). The plan says only issues.js and lab.spec.ts change. This is probably a stale diff base rather than work done on this branch, but check that the branch carries only the issue-pick fix before it counts as done.
- **AC1 and AC9 still need a real run** (`test/e2e/lab.spec.ts`): The fix closes the race the existing test hits: clicking Feature before #5 arrives now discards the late pick. Even so, the spec's evidence for AC1 is 30 runs in a row, and for AC9 a full `npm run e2e`. Neither can run in the sandbox (no Chromium). Run `npx playwright test --project=lab -g "unlinking an issue" --repeat-each=30`, `-g "loads late" --repeat-each=10` and `npm run e2e` locally or in CI before merging.

## Round 1: passed

2026-12-13 18:30:55 UTC · strong (high), opus

The fix in `public/js/features/issues.js` follows the plan exactly. A `pick` counter is incremented in `unlink()` and on every pick. A pick that is no longer current is dropped when it arrives, on success and on failure. All seven planned regression tests are in a new `describe("an issue that loads late")` block in `test/e2e/lab.spec.ts`, and the existing flaky test is unchanged. Every acceptance criterion and every planned test is met in code; nothing blocks. The e2e runs themselves (AC1, AC9) can only be confirmed in CI or locally.

### Acceptance criteria

- ✓ **AC1**: The test "unlinking an issue keeps the text, and a new form unlinks it" (`lab.spec.ts` lines 335-363) is unchanged, with no waits added. The race it hit is removed in `issues.js`: a pick cancelled by clicking Feature returns at `mine !== pick`. Whether it passes 30 runs in a row has to be confirmed in CI or locally.
- ✓ **AC2**: `issues.js`: the `$("pick")` listener calls `unlink()`, which runs `pick++`. When the response then arrives, the click handler returns before `issue.value`, the chip or the `prefill` event are touched. Covered by test "a form chosen meanwhile keeps it unlinked and your text".
- ✓ **AC3**: The `f.repo` change listener calls `unlink()`, which runs `pick++`. Covered by test "a repo chosen meanwhile keeps it unlinked".
- ✓ **AC4**: `f.reset()` in `forms.js` onsubmit fires the reset listener, which calls `unlink()` and runs `pick++`. Covered by test "a ticket created meanwhile: the next one starts clean", which also asserts the POST has no `issue`.
- ✓ **AC5**: `const mine = ++pick` in the click handler cancels the earlier pick. Covered by test "of two picks, the last one wins whatever order they land in": #6's chip, its title and an `issue` value of "6".
- ✓ **AC6**: `catch` begins with `if (mine !== pick) return;`. Covered by test "a pick taken back that fails says nothing": no alerts, Feature still selected, issue field empty.
- ✓ **AC7**: A current pick that fails still calls `unlink()` and `report(err)`. Covered by test "the current pick failing unlinks and says why".
- ✓ **AC8**: Closing the dialog (`new-close` → `dialog.close()`) never touches `pick`, and `load()` keeps `issue.value`. Covered by test "closing the dialog meanwhile keeps the pick".
- ✓ **AC9**: With nothing pending, behaviour is unchanged: `pick` only gates late arrivals. The full e2e suite can't run here (no Chromium), so this has to be confirmed with `npm run e2e`.
- ✓ **AC10**: `holdIssue()` holds the response behind `page.route` and a promise that `release()` opens, so the timing is controlled without sleeping. Used by test "a form chosen meanwhile keeps it unlinked and your text".

### Planned tests

- ✓ **holdIssue helper**: `lab.spec.ts` lines 49-64, matching the plan word for word.
- ✓ **Existing test "unlinking an issue keeps the text, and a new form unlinks it" left unchanged**: `lab.spec.ts` lines 335-363.
- ✓ **1. a form chosen meanwhile keeps it unlinked and your text**: `lab.spec.ts` line 374. All the assertions the plan lists are there.
- ✓ **2. a repo chosen meanwhile keeps it unlinked**: `lab.spec.ts` line 392. The `Promise.all` waits for the `/api/issues?` response while `selectOption` runs.
- ✓ **3. a ticket created meanwhile: the next one starts clean**: `lab.spec.ts` line 408. Checks the POST has no `issue`, then reopens and checks the dialog is clean.
- ✓ **4. of two picks, the last one wins whatever order they land in**: `lab.spec.ts` line 432. Routes the issue list and #6 as planned and checks the #6 chip, its title and an `issue` value of "6".
- ✓ **5. a pick taken back that fails says nothing**: `lab.spec.ts` line 456.
- ✓ **6. the current pick failing unlinks and says why**: `lab.spec.ts` line 473. `release()` is started before the alert is handled, because `alert()` blocks the page; the assertions are the planned ones.
- ✓ **7. closing the dialog meanwhile keeps the pick**: `lab.spec.ts` line 488.

### Suggestions

- **The diff carries many changes that have nothing to do with this ticket**: Besides `issues.js` and the new tests, the diff touches the drawer (new Now/History tabs), permissions (`gh run` branch lookup), token linking (`npm run link`), ship (hold, CI rows), checks retry, docs and more. None of it is in the plan, which names only `issues.js` and `lab.spec.ts`. The likeliest cause is that the diff was taken against an old base rather than work done here. Check that the branch is rebased on current `main`, so the PR holds only the issue-pick fix and its tests.
- **Test 6 releases the response without awaiting it first (a justified change to how it runs)** (`test/e2e/lab.spec.ts`): The plan says to start waiting for the alert and then release. The test starts `release()` without awaiting it, handles the alert, then awaits `release()`. This is needed: the page's `alert()` blocks the `page.evaluate` round trip inside `release()` until the alert is dismissed. The test still checks exactly what the plan asks.
