# Review: Fix: A half-answered question goes back to question 1 when the Now screen redraws

| | |
|---|---|
| Ticket | `t-mxlwtpeg-4020` |
| Rounds | 1 |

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
