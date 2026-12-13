# Review: Fix: A half-answered question goes back to question 1 when the Now screen redraws

| | |
|---|---|
| Ticket | `t-mxlwtpeg-4020` |
| Rounds | 3 |

## Round 1: passed

2026-12-13 14:15:15 UTC · strong (high), opus

The change does what the plan describes. `keep.js` is a pure module that swaps a card still waiting for you back to its old DOM node when the item hasn't changed. `drawer.js` uses it on every redraw, puts focus and the cursor back afterwards, and drops kept cards when you open another ticket or close the view. The six unit tests and three e2e tests the plan names are all there, and the existing flaky e2e test is byte-for-byte unchanged. I found nothing blocking. The browser-dependent criteria (all except AC8) are covered by e2e tests, but those can't run in the sandbox, so I checked them by reading the code and the tests. Their passing in CI has not been seen. The same goes for AC9's 10-run loop.

### Acceptance criteria

- ✓ **AC1**: `renderConversation` in `drawer.js` calls `keepDecisions(kept, shown, …)`, so the pending question card keeps its node and with it the `step` closure, the hidden fieldsets and Back's visibility (`requests.js` `go`). Covered by the e2e test "a half-answered question keeps its place…" (2 of 2, math.js and Back after 3 redraws) and the unit test "a card still waiting, from an unchanged item, keeps its node".
- ✓ **AC2**: The same node keeps "+" checked and "foo" in Other, and `form.onsubmit` reads the live form. The same e2e test sends after the redraws and expects "→ +" and "→ foo".
- ✓ **AC3**: The same e2e test clicks Back after the redraws and the tab switch, then expects "1 of 2 ·" with radio "+" checked.
- ✓ **AC4**: The gates card (`gates.js` `renderDoc`) carries the class "decision", so it is kept, and `send` reads `note.value` and `cmd.value` from that same node. Covered by the e2e test "a waiting plan keeps its feedback, edited check command and cursor through a redraw".
- ✓ **AC5**: `drawer.js` saves `document.activeElement` and the selection before `replaceChildren`, then calls `focus({preventScroll:true})` and `setSelectionRange` if focus was lost. The plan e2e test checks focus and that typing "X" gives "LooksX good". The reply box (`#followup`) is outside `#items`, so redraws don't touch it. Other uses the same code path, but no test puts the cursor in Other.
- ✓ **AC6**: `show()` only re-renders the tab that's open, and `kept` lives in module state, so coming back to Conversation swaps in the kept node. The e2e test runs Debug → Conversation and then checks the same things again.
- ✓ **AC7**: `select()` calls `forgetDrafts()` when `id !== state.selectedId`, and `d-close.onclick` calls `forgetDrafts()`. Covered by the e2e test "leaving the ticket forgets a half-answered question" (Close, reopen, "1 of 2" with "+" not checked).
- ✓ **AC8**: `keepDecisions` uses the fresh node and stores nothing when the freshly rendered node isn't a decision. Covered by the unit test "a resolved card renders fresh and is forgotten" (a third render gets its own fresh node) and the e2e Decline → "(no answer)".
- ✓ **AC9**: The diff only adds lines to `lab.spec.ts`: the helpers after `unique` and the new tests at the end. The existing test (lines 104–133) is unchanged with no waits added. Because the card's node is kept, a redraw no longer resets the form. The 10-run loop needs Chromium and couldn't be run here.

### Planned tests

- ✓ **keepDecisions: a card still waiting, from an unchanged item, keeps its node**: test/core/keep.test.ts
- ✓ **keepDecisions: a changed item gets its fresh node**: test/core/keep.test.ts: `meta.why` changed; checks both the returned node and the stored one
- ✓ **keepDecisions: a resolved card renders fresh and is forgotten**: test/core/keep.test.ts: checks the map is empty and that a third render returns c, not a
- ✓ **keepDecisions: a card that isn't waiting for you is never kept**: test/core/keep.test.ts
- ✓ **keepDecisions: two waiting cards keep their own nodes**: test/core/keep.test.ts: each node comes back in its own position
- ✓ **keepDecisions: an item gone from the list is forgotten**: test/core/keep.test.ts: checks the map keys are ["a"] and the passed-in map is unchanged
- ✓ **e2e: a half-answered question keeps its place, choices and Other text through redraws and tab switches**: test/e2e/lab.spec.ts, appended; uses the `redraw` and `askedTicket` helpers as the plan describes
- ✓ **e2e: leaving the ticket forgets a half-answered question**: test/e2e/lab.spec.ts, appended
- ✓ **e2e: a waiting plan keeps its feedback, edited check command and cursor through a redraw**: test/e2e/lab.spec.ts, appended; ends with Cancel run
- ✓ **existing e2e: the agent's requests: approve a command, answer a question, and the build goes on (unchanged)**: test/e2e/lab.spec.ts lines 104–133, not touched by the diff

No findings.

## Round 1: 8 blocking, sent back to the build

2026-12-13 18:28:22 UTC · strong (high), opus

The fix is in renderNow, not renderConversation as the plan said: the Now screen is now where answers are entered, so the move makes sense. renderNow treats the whole screen as one kept unit with the id "now". The keep.js module and its unit tests match the plan. The drafts are dropped when another ticket is opened or the view is closed (select and d-close), as planned. Three things block. The new e2e "redraw" helper skips the rebuild, because renderNow's nowSig check sees nothing changed, so those tests would pass without the fix. Every redraw still blurs the reply box, which breaks AC5. And AC9's test name matches no test in lab.spec.ts.

### Acceptance criteria

- ✓ **AC1**: drawer.js renderNow: when the waiting item is unchanged, keepDecisions returns the old body/bar nodes, so the step closure and the Back/Next state carry over. The e2e test for it skips the rebuild (see findings).
- ✓ **AC2**: The same nodes are reused, so the requests.js send code reads what is shown. The e2e test checks for '→ +' and '→ foo' in History after Send answers, but its redraws are no-ops.
- ✓ **AC3**: The kept node keeps its radio state. The e2e test clicks Back and expects '+' to still be checked.
- ✓ **AC4**: The gates.js docNow bar and body (textarea, cmd input) are kept while the plan item and status are unchanged. Approve and Send back read note.value/cmd.value from those same nodes. The e2e test redraw skips the rebuild.
- ≠ **AC5**: Focus and selection are restored for fields in #now-body/#now-bar (renderNow). But placeReply() re-inserts #followup on every render, which blurs the reply box. The e2e test redraw skips the rebuild, so the restore code isn't tested.
- ✓ **AC6**: show() → renderItems → renderNow keeps the `kept` map across tab switches. The e2e test switches Debug → Now and checks the step, choices and Other text.
- ✓ **AC7**: select(): `if (id !== state.selectedId) forgetDrafts()`. d-close calls forgetDrafts(). e2e 'leaving the ticket forgets a half-answered question'.
- ✓ **AC8**: When the item or status changes, the sig changes or the screen isn't waiting, so the screen is built fresh and dropped from the map. Unit test 'a resolved card renders fresh and is forgotten'. The e2e test's Decline shows '(no answer)'.
- ≠ **AC9**: No test called "the agent's requests: approve…" exists in lab.spec.ts (only "…: the spec asks questions, the build asks to run a command"), so the loop selects nothing. The 10-run proof isn't there.

### Planned tests

- ✓ **keepDecisions: a card still waiting, from an unchanged item, keeps its node**: test/core/keep.test.ts
- ✓ **keepDecisions: a changed item gets its fresh node**: test/core/keep.test.ts
- ✓ **keepDecisions: a resolved card renders fresh and is forgotten**: test/core/keep.test.ts, including the third render
- ✓ **keepDecisions: a card that isn't waiting for you is never kept**: test/core/keep.test.ts
- ✓ **keepDecisions: two waiting cards keep their own nodes**: test/core/keep.test.ts
- ✓ **keepDecisions: an item gone from the list is forgotten**: test/core/keep.test.ts checks the new map's keys and that the old map is unchanged
- ≠ **a half-answered question keeps its place, choices and Other text through redraws and tab switches**: lab.spec.ts:401. It's there, but redraw() doesn't change renderNow's signature, so the screen is never rebuilt and the test passes without the fix.
- ✓ **leaving the ticket forgets a half-answered question**: lab.spec.ts:436
- ≠ **a waiting plan keeps its feedback, edited check command and cursor through a redraw**: lab.spec.ts:450. redraw() never runs the rebuild, so focus, cursor and value are never put at risk. The test doesn't check the restore code.
- ≠ **existing test "the agent's requests: approve a command, answer a question, and the build goes on" unchanged**: No test by that name in lab.spec.ts. Only "the agent's requests: the spec asks questions, the build asks to run a command" (line 136). Can't confirm it's unchanged.

### Blocking

- **The e2e redraw() doesn't rebuild the screen, so the new tests don't check the fix** (`test/e2e/lab.spec.ts`): redraw() calls renderItems(). With the Now tab open, that calls renderNow(). renderNow compares signature(t) with nowSig and only rebuilds #now-body/#now-bar when they differ (`if (!same)`). redraw() changes nothing in state, so the signature is the same and nothing is rebuilt: keepDecisions and the focus-restore code never run. The tests 'a half-answered question keeps its place…' and 'a waiting plan keeps its feedback, edited check command and cursor…' would pass with keep.js removed, so they don't prove AC1–AC5. A real item event does change the signature, because it includes state.items.length. Fix: make redraw act like a real event. For example, push a harmless item (kind 'tool', which isn't shown) into the page's state.items through import('/js/core/state.js') before calling renderItems(), or reset nowSig through a test hook. Then check that the tests fail without the keep logic.
- **Every redraw takes focus out of the reply box (breaks R4/AC5)** (`public/js/core/drawer.js`): renderNow() calls placeReply() on every render, even when nothing changed. placeReply then runs `$("now-body").after(f)` (or `$("items").after(f)`). Inserting a node first removes it from the DOM, even when it's already in that spot, and the browser takes focus off an element that is removed. Every item and delta event calls renderItems() → renderNow() (events.js lines 27, 36, 43). So when you're typing a reply (checks_failed, review_failed, pr_open…), an event blurs the box and the next key you press is lost. The text survives, but AC5 says focus and cursor must stay in the reply box too. The plan said '#followup sits outside #items, so redraws already leave it alone', which isn't true of this code. Fix: only move the form when it isn't already in place, e.g. `if (target.nextElementSibling !== f) target.after(f)`. Also add an e2e check that the reply box keeps focus and cursor through a redraw that changes the signature.
- **AC9's flake loop matches no test** (`test/e2e/lab.spec.ts`): No test in lab.spec.ts is called "the agent's requests: approve…". The closest is "the agent's requests: the spec asks questions, the build asks to run a command" (line 136). So `npx playwright test -g "the agent's requests: approve"` selects no tests, and it can't show that the test this fix is for now passes reliably. Find out whether this change renamed it, which would break 'existing test byte-for-byte unchanged'. If it was renamed earlier, run the 10-run loop with the real name and record the result.
- **AC5 is changed**: Focus and selection are restored for fields in #now-body/#now-bar (renderNow). But placeReply() re-inserts #followup on every render, which blurs the reply box. The e2e test redraw skips the rebuild, so the restore code isn't tested.
- **AC9 is changed**: No test called "the agent's requests: approve…" exists in lab.spec.ts (only "…: the spec asks questions, the build asks to run a command"), so the loop selects nothing. The 10-run proof isn't there.
- **a half-answered question keeps its place, choices and Other text through redraws and tab switches is changed**: lab.spec.ts:401. It's there, but redraw() doesn't change renderNow's signature, so the screen is never rebuilt and the test passes without the fix.
- **a waiting plan keeps its feedback, edited check command and cursor through a redraw is changed**: lab.spec.ts:450. redraw() never runs the rebuild, so focus, cursor and value are never put at risk. The test doesn't check the restore code.
- **existing test "the agent's requests: approve a command, answer a question, and the build goes on" unchanged is changed**: No test by that name in lab.spec.ts. Only "the agent's requests: the spec asks questions, the build asks to run a command" (line 136). Can't confirm it's unchanged.

### Suggestions

- **askedTicket asks during the spec phase, not after 'Approve and build' as the plan said** (`test/e2e/lab.spec.ts`): The plan's helper unticked Spec first and asked after the build's Bash approval. The code leaves Spec first ticked and expects the question in the spec phase, so the test also approves the spec and plan later on. That still tests the requirement, but the plan doesn't explain why it changed. Note in the plan why, e.g. the fake agent's [asks] fires in the spec phase.
- **The comment says keep.js is used per card, but the code keeps the whole screen as one unit** (`public/js/core/drawer.js`): keepDecisions is called with one fake 'unit' ({ id: 'now', status, item }), whose classList is built only to pass the check in keep.js. It works, and R5 holds because Now shows one pending card. A short comment saying the Now screen shows at most one waiting card, so it's kept as one unit, would make the departure from the plan clear.

## Round 2: 3 blocking, sent back to the build

2026-12-13 20:10:29 UTC · strong (high), opus

The fix works on the new Now screen. `keep.js` matches the plan exactly, and `renderNow` in `drawer.js` keeps the waiting screen's body and bar nodes (step, choices, typed text) across redraws. It puts focus and the selection back after a redraw, and forgets kept entries on a ticket switch or close. All six unit tests and three e2e tests the plan names are there, adapted to Now, plus an extra test for the reply box. One thing blocks: the flaky e2e test named in the spec and plan ("the agent's requests: approve a command, answer a question, and the build goes on") no longer exists under that name, so AC9's `-g "the agent's requests: approve"` loop selects no test and I couldn't confirm the test is unchanged.

### Acceptance criteria

- ✓ **AC1**: drawer.js renderNow: keepDecisions(kept, [{id:"now", status, item}], [unit]) reuses the kept body and bar when the pending request is unchanged, so the question card's step closure and Back/Next state survive. e2e "a half-answered question keeps its place…" checks 2 of 2, math.js and Back after 3 redraws; unit test "a card still waiting… keeps its node".
- ✓ **AC2**: The same form node is reused, and its submit reads the live inputs. The e2e test sends after the redraws and expects History #items to contain "→ +" and "→ foo".
- ✓ **AC3**: The e2e test clicks Back after the redraws and tab switch, then expects "1 of 2 ·" with radio "+" checked.
- ✓ **AC4**: docNow's body (cmd input) and bar (note textarea, buttons whose send closure reads note.value and cmd.value) are kept as one unit while the plan item is unchanged. e2e "a waiting plan keeps its feedback, edited check command and cursor" covers this.
- ✓ **AC5**: renderNow saves activeElement and its selection from #now-body or #now-bar, then after replaceChildren calls focus({preventScroll}) and setSelectionRange. placeReply moves the reply box only when it isn't already in place. The plan e2e test checks "LooksX good", and the reply e2e test checks "helloX world".
- ✓ **AC6**: `kept` is module state. show() calls renderItems, so renderNow swaps the kept unit back in. The e2e test goes Debug → Now and repeats the same checks.
- ✓ **AC7**: select(): `if (id !== state.selectedId) forgetDrafts()`. d-close.onclick calls forgetDrafts(). e2e "leaving the ticket forgets a half-answered question" checks 1 of 2 with "+" unchecked after Close and reopen.
- ✓ **AC8**: If the screen isn't waiting (turn isn't "you" or there's no pending item), keepDecisions returns the fresh unit and stores nothing. A new item id changes the signature. Unit test "a resolved card renders fresh and is forgotten"; e2e Decline then History shows "(no answer)".
- ≠ **AC9**: The test named in the spec no longer exists. The only matching test is "the agent's requests: the spec asks questions, the build asks to run a command" (lab.spec.ts:143), rewritten for Now, so `-g "the agent's requests: approve"` selects no test, and I couldn't confirm the test is unchanged.

### Planned tests

- ✓ **keepDecisions: a card still waiting, from an unchanged item, keeps its node**: test/core/keep.test.ts
- ✓ **keepDecisions: a changed item gets its fresh node**: test/core/keep.test.ts: meta.why changed; checks the returned and stored node
- ✓ **keepDecisions: a resolved card renders fresh and is forgotten**: test/core/keep.test.ts: checks the empty map and that the third render returns c
- ✓ **keepDecisions: a card that isn't waiting for you is never kept**: test/core/keep.test.ts
- ✓ **keepDecisions: two waiting cards keep their own nodes**: test/core/keep.test.ts
- ✓ **keepDecisions: an item gone from the list is forgotten**: test/core/keep.test.ts: keys ["a"], input map still size 2
- ✓ **e2e: a half-answered question keeps its place, choices and Other text through redraws and tab switches**: lab.spec.ts:408, adapted to Now/History tabs; the redraw helper also pushes a tool item so the signature changes
- ✓ **e2e: leaving the ticket forgets a half-answered question**: lab.spec.ts:443
- ✓ **e2e: a waiting plan keeps its feedback, edited check command and cursor through a redraw**: lab.spec.ts:457, cancels through the ⋯ menu
- ≠ **existing e2e: the agent's requests: approve a command, answer a question, and the build goes on (unchanged)**: No test with this name exists. Its successor, "the agent's requests: the spec asks questions, the build asks to run a command" (lab.spec.ts:143), is rewritten for Now, so it isn't byte-for-byte unchanged and AC9's -g pattern no longer selects it.

### Blocking

- **AC9's flaky-test loop matches no test; the named test is now a rewritten, renamed test** (`test/e2e/lab.spec.ts`): The spec and plan say the existing test "the agent's requests: approve a command, answer a question, and the build goes on" must stay byte-for-byte unchanged, and AC9 checks it with `npx playwright test -g "the agent's requests: approve"`. In the working tree, the only test with that prefix is "the agent's requests: the spec asks questions, the build asks to run a command" (line 143), rewritten for the Now screen (#now-body, History tab). The `-g` pattern matches nothing, so the 10-run loop proves nothing. Playwright reports no tests found, and the grep for passed/failed prints nothing. The rename most likely came with the Now-screen redesign merged into this branch, but the truncated diff doesn't show who changed it. Either point AC9 and the plan at the current test name and confirm that test wasn't touched by this ticket, or restore the name, then run the 10-run loop against the real test.
- **AC9 is changed**: The test named in the spec no longer exists. The only matching test is "the agent's requests: the spec asks questions, the build asks to run a command" (lab.spec.ts:143), rewritten for Now, so `-g "the agent's requests: approve"` selects no test, and I couldn't confirm the test is unchanged.
- **existing e2e: the agent's requests: approve a command, answer a question, and the build goes on (unchanged) is changed**: No test with this name exists. Its successor, "the agent's requests: the spec asks questions, the build asks to run a command" (lab.spec.ts:143), is rewritten for Now, so it isn't byte-for-byte unchanged and AC9's -g pattern no longer selects it.

### Suggestions

- **A kept Now screen freezes all of its body, not just the form** (`public/js/core/drawer.js`): `renderNow` keys one unit `{ id: "now", status, item }` and reuses the whole `body` and `bar` while the pending item is unchanged. Anything else on that screen that comes from other items (for example the plan-check findings or the "Run details" line in `docNow`) won't update until the item or status changes. Today's flows don't change those while a document waits, so nothing breaks. A short comment, or adding the plancheck item to the unit's signature, would make this safer.
- **The redraw helper pushes a fake item into the page's state** (`test/e2e/lab.spec.ts`): `redraw` now pushes a `tool` item into `state.items` before calling `renderItems()`. It has to, because `renderNow` skips the rebuild when the screen's signature hasn't changed, which makes this a reasonable departure from the plan's plain `renderItems()`. The fake item stays in `state.items` for the rest of the page's life and changes `activity()`. A comment saying why (the signature check) is there in part; noting that the item is never removed would help whoever reads the test later.
