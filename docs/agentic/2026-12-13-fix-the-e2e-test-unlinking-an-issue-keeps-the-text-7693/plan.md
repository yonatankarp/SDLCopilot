# Plan: Fix: The e2e test "unlinking an issue keeps the text, and a new form unlinks it" fails about half the time

| | |
|---|---|
| Ticket | `t-mxlwtc04-7693` |
| State | approved |
| Checks | `npx tsc` |
| Versions | 1 |

## Plan

## Goal
Make an issue pick count only while it is still the latest thing the user did. Choosing a form, changing the repo, resetting the dialog or picking another issue cancels a pick that is still loading, and a cancelled pick that arrives later is ignored, whether it succeeded or failed. Add e2e tests that hold the issue response back on purpose, so the race is reproduced on every run.

## Changes

### 1. `public/js/features/issues.js` (the fix)
- Add a module-level counter after `let issues = [];`:
  ```js
  let pick = 0; // the latest issue pick; one that isn't, when its issue arrives, was taken back (another form, repo, reset, issue)
  ```
- `unlink()`: add `pick++;` as its first line. Every way of cancelling already calls `unlink()`:
  - choosing a form: the `$("pick")` click listener
  - changing the repo: the `f.repo` change listener
  - resetting the dialog: the `f` `reset` listener, which runs after a ticket is created
  - `load()` failing, or the repo not being on GitHub
  
  The "Unlink the issue" button also calls it. Nothing else changes in `unlink()`.
- In the `list` click handler, in this order:
  - after `list.hidden = true;`, add `const mine = ++pick;`. This makes a later pick of another issue cancel this one.
  - after the `await api(...)` resolves, add `if (mine !== pick) return;` before `issue.value = n;`. A cancelled pick returns without linking, without dispatching `prefill` and without moving focus.
  - in `catch (err)`, add `if (mine !== pick) return;` as the first line. A cancelled pick that fails shows no alert and changes nothing.
  - everything else stays as it is: a current pick that fails still calls `unlink()` and `report(err)`.
- Closing the dialog does not touch `pick`, and reopening it runs `load()`, which keeps `issue.value`. So a pick still loading when the dialog closes still lands (R6).
- `public/js/features/tickets/forms.js` does not change.

### 2. `test/e2e/lab.spec.ts` (tests)
- Do not change the existing test "unlinking an issue keeps the text, and a new form unlinks it".
- Add a helper after `unique`:
  ```ts
  /** Holds issue n's response until the returned release() (a 500 "GitHub is down" if fail): a pick that lands late, without sleeping. */
  async function holdIssue(page: Page, n: number, { fail = false } = {}) {
    const url = new RegExp(`/api/issues/${n}\\?`);
    let open!: () => void;
    const held = new Promise<void>((r) => (open = r));
    await page.route(url, async (route) => {
      await held;
      await (fail ? route.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ error: "GitHub is down" }) }) : route.continue());
    });
    return async () => {
      const done = page.waitForEvent("requestfinished", (r) => url.test(r.url()));
      open();
      await done;
      await page.evaluate(() => new Promise((r) => setTimeout(r, 0))); // the page has handled it
    };
  }
  ```
- Add constants for the new tests. Use them only in the new tests:
  - `const issueInput = (dialog) => dialog.locator("input[name=issue]")`: the hidden field that `options()` sends with the ticket.
  - `const pickFive = async (dialog) => { await dialog.getByRole("button", { name: "Start from an issue" }).click(); await dialog.getByRole("button", { name: "#5 Fix: add() subtracts" }).click(); }`
- Add `test.describe("an issue that loads late", () => { ... })` right after the existing test, with these tests. Each one calls `holdIssue` before `openDialog`.
  1. **"a form chosen meanwhile keeps it unlinked and your text" (AC2, AC10)**: hold #5, open the dialog, `pickFive`, then click "Feature".
     - Fill Title with "Mine" and the first `#fields` input or textarea (`dialog.locator("#fields").locator("input, textarea").first()`) with "Typed while it loaded."
     - Release. Expect: "Start from an issue" visible; `getByText("From #5")` hidden; "Feature" `aria-pressed="true"`; "Bug" `aria-pressed="false"`; Title "Mine"; that field "Typed while it loaded."; `issueInput` value "".
  2. **"a repo chosen meanwhile keeps it unlinked" (AC3)**: hold #5, open the dialog, `pickFive`.
     - In `Promise.all`, wait for the `/api/issues?` response and run `dialog.getByLabel("Repository", { exact: true }).selectOption({ label: "demo" })` (this fires `change`).
     - Release. Expect: link visible; `getByText("From #5")` hidden; "Bug" `aria-pressed="false"`; Title ""; `issueInput` "".
  3. **"a ticket created meanwhile: the next one starts clean" (AC4)**: hold #5, open the dialog, click "Blank", fill Title with `unique("Created while it loaded")` and "Intent" with "add() subtracts.", uncheck "Spec first", `pickFive`.
     - Create the ticket with `Promise.all([page.waitForRequest(POST /api/tickets), click "Create ticket"])`. Expect `postDataJSON().issue` to be undefined and the dialog hidden.
     - Release. Reopen with `Promise.all([waitForResponse "/api/issues?", page.getByRole("button", { name: "New ticket" }).click()])`.
     - Expect: link visible; `getByText("From #5")` hidden; Title ""; "Intent" ""; "Bug" `aria-pressed="false"`; `issueInput` "".
  4. **"of two picks, the last one wins whatever order they land in" (AC5)**:
     - Hold #5. Route `/\/api\/issues\?repo=/` with `route.fetch()`, then `route.fulfill({ response, json: { ...json, issues: [...json.issues, { ...json.issues[0], number: 6, title: "Fix: add() is slow" }] } })`.
     - Route `/\/api\/issues\/6\?/` the same way, fulfilling `{ ...json, number: 6, title: "Fix: add() is slow" }`.
     - Open the dialog, `pickFive`, then click "Start from an issue" and "#6 Fix: add() is slow". Expect `getByText("From #6 Fix: add() is slow")` visible.
     - Release #5. Expect: the #6 chip still visible; `getByText("From #5")` hidden; Title "Fix: add() is slow"; `issueInput` "6".
  5. **"a pick taken back that fails says nothing" (AC6)**: hold #5 with `{ fail: true }`. Before releasing, register `page.on("dialog", (d) => { alerts.push(d.message()); void d.dismiss(); })`.
     - Open the dialog, `pickFive`, click "Feature", release.
     - Expect: `alerts` equals `[]`; link visible; "Feature" `aria-pressed="true"`; `issueInput` "".
  6. **"the current pick failing unlinks and says why" (AC7)**: hold #5 with `{ fail: true }`, open the dialog, `pickFive`.
     - Start `const alert = page.waitForEvent("dialog")`, then release. Expect `(await alert).message()` to be "GitHub is down", then dismiss it.
     - Expect: link visible; `getByText("From #5")` hidden; `issueInput` "".
  7. **"closing the dialog meanwhile keeps the pick" (AC8)**: hold #5, open the dialog, `pickFive`, click the dialog's "Close" button, and expect the dialog hidden.
     - Release. Reopen as in test 3.
     - Expect: `getByText("From #5 Fix: add() subtracts")` visible; "Bug" `aria-pressed="true"`; "What happens" "add(2, 3) returns -1."; `issueInput` "5".

## Verification
- `npx tsc` type-checks the new tests (`tsconfig` includes `test`). This is the `checkCommand`.
- The e2e tests need Chromium, which the sandbox doesn't have, so run them locally or in CI (`npm run e2e`):
  - AC1: `npx playwright test --project=lab -g "unlinking an issue" --repeat-each=30` passes 30 of 30, with the test unchanged. Before the fix, about half of the runs fail.
  - AC2 and AC10: test 1. Before the fix it fails on every run, because the held response always arrives after the click.
  - AC3: test 2.
  - AC4: test 3.
  - AC5: test 4.
  - AC6: test 5.
  - AC7: test 6.
  - AC8: test 7.
  - AC9: `npm run e2e` passes in full, including "from an issue: the Bug form is filled…" and the other dialog tests.
- Check the new tests are stable: `npx playwright test --project=lab -g "loads late" --repeat-each=10`.

## Risks and open questions
- **"Not linked" checks run after the release.** Tests 1, 2, 3 and 5 check that nothing changed after the held response is handled. They rely on `requestfinished` plus one page round trip to be sure the page has processed the response. If the page handled it even later, those tests could pass when they shouldn't, but they could not fail when the fix is right. Before the fix they fail reliably.
- **Test 2 and re-selecting the same repo.** Test 2 re-selects "demo" because the e2e lab has only one repo. That relies on Playwright's `selectOption` firing `change` even when the value doesn't change, which it does today.
- **Tests 4 and 5 check the hidden field, not a created ticket.** Test 4 checks the hidden issue field instead of creating a ticket, because the fake `gh` returns issue #5 for any number. Test 1 does the same, because clicking "Blank" to create a ticket would unlink and hide a regression. The hidden field is exactly what gets sent with the ticket.

## Plan check: handed to you

The fix itself is sound and every AC has a matching test: a pick counter bumped in `unlink()` and checked after the await and in the catch. All four cancel paths already go through `unlink()`, and closing the dialog doesn't. It can't be built as is, though. The check command `npx tsc` runs no tests at all, the new helpers as written fail strict `tsc`, and the AC7 test as described is likely to hang on the alert it waits for.

- ✓ **AC1**: Step 1 adds the `pick` counter to issues.js, so a late #5 response can no longer re-link and prefill Bug after "Feature" is clicked. That late response is the race in lines 278-289 of the existing test. The test is left unchanged. Verification runs `npx playwright test --project=lab -g "unlinking an issue" --repeat-each=30`, and the `lab` project exists in playwright.config.ts.
- ✓ **AC2**: Test 1 holds #5, picks it, clicks Feature, types a title and a field, then releases. It checks the link is visible, there is no From #5 chip, Feature is pressed and Bug is not, the typed values stay, and the hidden `input[name=issue]` is "". `options()` in forms.js drops empty data-option fields, so an empty field means no `issue` is sent. It fails before the fix because the late prefill selects Bug.
- ✓ **AC3**: Test 2 holds #5, re-selects the repo (which fires change → `unlink()` → `pick++`), then releases. It checks there is no chip, Bug is not pressed, the title is empty and the hidden issue field is empty.
- ✓ **AC4**: Test 3 creates the ticket while #5 is held and checks the POST has no `issue`. The `reset` listener calls `unlink()`, which bumps `pick`. After the release it reopens the dialog and checks there is no chip, Title and Intent are empty, Bug is not pressed and the hidden field is empty.
- ✓ **AC5**: Test 4 holds #5, routes a fake #6, picks #5 then #6 (each pick does `++pick`), and releases #5. It checks the #6 chip, the #6 title and hidden field = "6". It doesn't intercept the create POST. It checks the hidden field that `options()` sends instead, which is equivalent.
- ✓ **AC6**: Test 5 holds #5 with a 500 and clicks Feature before releasing. The catch returns early when `mine !== pick`. The test checks no alert was collected, the link is visible, Feature is pressed and the hidden field is empty.
- ✓ **AC7**: Test 6: the current pick fails, the catch still runs `unlink()` + `report(err)`, and the test checks for the "GitHub is down" alert, the visible link and the empty hidden field. Its alert handling may deadlock, though (see problems).
- ✓ **AC8**: Test 7 closes the dialog with "Close" (#new-close has aria-label Close) and then releases. Closing doesn't touch `pick`, and `load()` on reopen keeps `issue.value`. The test checks the From #5 chip, that Bug is pressed, the prefilled "What happens" and hidden field = "5".
- ✓ **AC9**: `npm run e2e` runs in full. `unlink()` changes only by the `pick++`, and the existing dialog and issue tests are left as they are.
- ✓ **AC10**: `holdIssue` makes the `page.route` handler wait on a promise the test releases, so the response always arrives after the Feature click, with no sleeping.

### Problems

- The check command `npx tsc` only type-checks and runs no tests. The repository has a unit suite (`npm test` = `node --test "test/**/*.test.ts"`) and e2e (`npm run e2e`). Since the build is judged by the check command, nothing in it would show the fix works or that existing tests still pass. At minimum it should be `npx tsc && npm test`, with the e2e run named as the real gate for the ACs.
- The planned helpers `const issueInput = (dialog) => …` and `const pickFive = async (dialog) => …` have untyped parameters. tsconfig has `strict: true`, so they are implicit-any errors (TS7006), and `npx tsc` (the plan's own check command) fails unless they are typed `(dialog: Locator)` (Locator must also be imported from @playwright/test).
- Test 6 (AC7) is likely to hang. `report` is `alert(err.message)` (core/dom.js), and `release()` ends with `page.evaluate(() => new Promise(r => setTimeout(r, 0)))`. The plan starts `page.waitForEvent("dialog")`, then releases, then dismisses the alert. Because a dialog listener is registered, Playwright doesn't auto-dismiss the alert. If `await release()` finishes before the alert is dismissed, the evaluate blocks behind the open modal and the test times out. The plan needs to dismiss the alert concurrently, for example a `page.once('dialog', …)` handler that records and dismisses, or awaiting the alert before awaiting `release()`.
