# Review: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time

| | |
|---|---|
| Ticket | `t-mxlwtc04-7693` |
| Rounds | 1 |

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
