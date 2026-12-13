# Plan: UI: the new-ticket dialog asks only what it needs

| | |
|---|---|
| Ticket | `t-mxlhe0wd-4c56` |
| State | approved |
| Checks | `npm run check && npm test` |
| Versions | 1 |

## Plan

## Goal
The new-ticket dialog will show, from top to bottom: the repo menu, a "Start from an issue" link, the form choice, the title, the form's fields, a closed "More", and Spec first beside Create. Adding a repo moves into the repo menu, the issue select becomes a link that opens a picker and leaves a chip, and the models go behind "More". The add/subtract placeholders become neutral text.

## Changes

1. **`public/index.html`** (the new-ticket dialog)
   - In `#repo-row`, replace `<span id="github">…</span>` with:
     `<span id="repo-add" hidden><input name="github" placeholder="owner/name or github.com link" aria-label="GitHub repository to add"><button type="button" id="clone">Add</button><button type="button" id="clone-cancel">Cancel</button></span>`
     Keep the `select[name=repo]` and `#repo-hint` as they are.
   - Move `<div id="pick" …>` above `<input name="title">`. The order becomes: repo-row, pick, title, fields, models, foot.
   - Change `<details id="models"><summary>Models</summary>…` to `<details id="models"><summary>More</summary><div class="muted">Models per phase</div><div id="model-rows"></div></details>`.

2. **`public/js/core/models.js`**: delete the line in `renderModels` that rewrites the summary text (line 17). The summary stays "More".

3. **`public/js/features/tickets/repos.js`**
   - Add `const ADD = "__add__";` and `let current = "";` (the repo that is really chosen).
   - `renderRepos(selected)`: after the repo options, append `el("option", { value: ADD }, "Add a repo…")` to `f.repo` only, not to `#repo-filter`. After setting the value, set `current = f.repo.value`.
   - Split loading:
     - `async function fetchRepos(selected)`: calls `GET /api/repos`, sets `state.repos`, then `renderRepos(selected ?? localStorage.getItem("repo") ?? serverSelected)`. When there are no repos, it sets the hint to `No git repositories in ${roots}: choose "Add a repo…" in the menu, or set REPO_ROOTS.`
     - `export async function loadRepos()` becomes `await fetchRepos(); await formsFor();`. Its signature is unchanged.
   - Replace `$("new").repo.onchange` with a capture-phase listener on the form: `$("new").addEventListener("change", onRepoChange, true)`. `onRepoChange` does nothing unless `e.target === f.repo`.
     - If the value is `ADD`: call `e.stopPropagation()`, so that issues.js's change listener never sees it. Then set `f.repo.value = current` and call `openAdd()`.
     - Otherwise: `current = value`, save it to localStorage, clear the hint, and call `formsFor()`. This is the same as today.
   - `openAdd()`: hide `f.repo` (`hidden = true`), show `#repo-add`, focus `f.github`.
   - `closeAdd({ clear })`: hide `#repo-add`, show `f.repo`, clear the input if `clear` is set, focus `f.repo`.
   - `#clone-cancel` onclick: `closeAdd({ clear: true })`.
   - keydown on `#repo-add`:
     - `Escape`: `e.preventDefault()` (this keeps the dialog open), `e.stopPropagation()`, `closeAdd({ clear: true })`.
     - `Enter` in the input: `preventDefault()` (so the form isn't submitted), then `$("clone").click()`.
   - `$("clone").onclick`:
     - Before the request: disable Add and Cancel, and set the label to "Adding…".
     - On success: save `repo.path` to localStorage, `await fetchRepos(repo.path)`, `closeAdd({ clear: true })`, then `f.repo.dispatchEvent(new Event("change", { bubbles: true }))`. That event saves the repo, loads its forms, and makes issues.js reload the issues.
     - On error: `report(err)`. The field and its text stay.
     - In `finally`: enable both buttons and set the label back to "Add".
   - `#repo-filter` is unchanged.

4. **`public/js/features/issues.js`**: rewrite the dialog part. The drawer's `registerHead` stays as it is.
   - Elements, all in `#issue-row` (still inserted after `#repo-row`, hidden at first):
     - `link`: `<button type="button" class="link-button">Start from an issue</button>`.
     - `chip`: `<span class="issue-chip" hidden>` containing a `label` span and an unlink button: `<button type="button" aria-label="Unlink the issue">✕</button>`.
     - `list`: `<div id="issue-list" role="group" aria-label="Open issues" hidden>` holding one `<button type="button">#N title</button>` per issue.
     - `issue`: `<input type="hidden" name="issue" data-option>`, the value that forms.js sends.
   - `let issues = [];`
   - `unlink()`: sets `issue.value = ""`, hides the chip, shows the link (unless the row has no issues), hides the list.
   - `load()`:
     - Hide the row and the list, empty the list.
     - If there is no repo, stop. Otherwise fetch `/api/issues`, ignoring the answer if the repo changed meanwhile.
     - If there is no `github`, keep the row hidden.
     - Otherwise fill `issues` and the list's buttons.
       - With no issues: the link is disabled and reads "No open issues".
       - Otherwise the link is enabled and reads "Start from an issue".
     - The link is hidden while `issue.value` is set; the chip is shown then. Show the row.
     - Errors: `report(err)`.
   - `link.onclick`: show the list and focus its first button.
   - keydown `Escape` on the list: `preventDefault()`, `stopPropagation()`, hide the list, focus the link.
   - Clicking an issue button with number `n`:
     - Hide the list and fetch `/api/issues/${n}?repo=…`.
     - On success: set `issue.value = String(n)` and the chip label to `From #${n} ${title}`. Show the chip, hide the link, dispatch the same `prefill` event as today, then focus the first input, textarea or select in `#fields`.
     - On error: `unlink()` and `report(err)`.
   - The chip's ✕ calls `unlink()` and focuses the link. The text that was filled in stays.
   - Listeners:
     - `f.repo` change: `unlink()`, then `load()`. A change that picks "Add a repo…" never gets here (see 3).
     - `$("new-open")` click: `load()` only, so a linked issue survives closing and reopening the dialog.
     - `$("pick")` click on a button: `unlink()`.
     - `f` "reset" event, which `f.reset()` fires after a ticket is created: `unlink()`.

5. **`public/js/features/tickets/forms.js`**: in `$("new-open").onclick`, set `$("models").open = false` before `showModal()`. Nothing else changes: `options()` already sends `[data-option]` fields that have a value.

6. **`public/css/features/tickets.css`**
   - Replace the `#github` rule with `#repo-add { display: flex; gap: 6px; }`.
   - Add `#repo-add[hidden], #repo-row select[hidden] { display: none; }`.
   - Add `#models .muted { margin-top: 6px; }`.

7. **`public/css/features/issues.css`**: keep `#issue-row[hidden]` and drop the `select` rule. Add:
   - `.link-button { background: none; color: var(--accent); padding: 0; min-height: auto; }` and `.link-button:disabled { color: var(--label-2); }`
   - `.issue-chip { display: inline-flex; align-items: center; gap: 6px; background: var(--fill); border-radius: var(--r-pill); padding: 2px 4px 2px 10px; }` and `.issue-chip[hidden] { display: none; }`
   - `#issue-list { display: flex; flex-direction: column; margin-top: 6px; max-height: 240px; overflow-y: auto; border: .5px solid var(--separator); border-radius: var(--r-md); }` and `#issue-list[hidden] { display: none; }`
   - `#issue-list button { text-align: left; border-radius: 0; background: none; }`

8. **`templates/intent/feature.yml`, `templates/intent/bug.yml`, and the same edits in `.github/ISSUE_TEMPLATE/feature.yml` and `bug.yml`.** The reviewer chose to keep the two pairs identical, so the existing equality test stays.
   - feature `problem` placeholder: `Who runs into this, and what it costs them.`
   - feature `constraints` placeholder: `What must stay as it is.`
   - bug `actual`: `What you see, and where.`
   - bug `expected`: `What you expected instead.`
   - bug `steps`: `|` block with `1. …` and `2. …`

9. **`test/features/issues/issues.test.ts`**: add the test `"the lab's built-in forms have no example placeholders"`. For `feature` and `bug`, it asserts that `templates/intent/${f}.yml` does not match `/subtract|add\(/i`.

10. **`test/e2e/lab.spec.ts`**
    - Change `"from an issue…"`:
      - Instead of `selectOption`: click the "Start from an issue" button, then the button "#5 Fix: add() subtracts".
      - Expect the text "From #5 Fix: add() subtracts" to be visible.
      - Expect `req.postDataJSON().issue` to be `"5"`. The other assertions stay.
    - Add `"the dialog asks only what it needs"` (AC1, AC10 label):
      - Expect "GitHub repository to add" and the "Open issues" group to be hidden, and the "Start from an issue" button to be visible.
      - Expect `#models` not to have the `open` attribute and its summary to have the text "More".
      - Expect the bounding box y of Repository < the link < the "Blank" button < Title < "Create ticket".
    - Add `"Add a repo…: Cancel and Esc go back to the repo you had; a failed add keeps what you typed"` (AC3, AC4):
      - `selectOption({ label: "Add a repo…" })`. Expect "GitHub repository to add" to be focused.
      - Click Cancel. Expect `Repository option:checked` to have the text "demo".
      - Choose it again, press Escape. Expect the dialog to be visible and the menu to show "demo".
      - Choose it again and fill "not a repo!". Use `page.once("dialog", d => d.accept())`, click "Add", and expect the field to still have the value "not a repo!" and "Add" to be enabled.
    - Add `"unlinking an issue keeps the text, and a new form unlinks it"` (AC8, AC9):
      - Click the link, press Escape. Expect the list to be hidden, the dialog visible, and the link visible.
      - Pick #5, then click ✕ ("Unlink the issue"). Expect the link to be back and "What happens" to still be "add(2, 3) returns -1.".
      - Pick #5 again, click "Feature". Expect the link to be visible.
      - Click "Bug", fill the required fields, untick Spec first, and create. Expect the POST body to have no `issue`.
    - Add `"More: the models you choose go with the ticket"` (AC10):
      - Click "More". Select `"spec tier"`, using the value of the select's last option.
      - Click Blank, fill Intent, create. Expect `models.spec.tier` in the POST body to equal that value.
      - Reopen the dialog. Expect "More" closed, with the text "More".
    - The axe test runs unchanged and now scans the new elements too.

11. **`test/e2e/screenshots.spec.ts`**: no change is needed; its `openDialog` and `blankTicket` still work.

## Verification
- `npm run check && npm test`: type check, and the unit tests, including the new placeholder test and the existing `.github` ↔ `templates` equality test.
- `npm run e2e`, run by the human or CI, because the sandbox has no Playwright browser:

| AC | Proven by |
|---|---|
| AC1 | "the dialog asks only what it needs" |
| AC2 | Manual: add a real GitHub repo. The e2e server can't clone from the network. |
| AC3, AC4 | "Add a repo…" test |
| AC5 | Manual: start with REPO_ROOTS empty; the menu offers "Add a repo…" and the hint names it. |
| AC6 | Manual: a local repo without a GitHub origin shows no link. A GitHub repo with no open issues shows "No open issues", disabled. The fake gh always has #5. |
| AC7 | Changed "from an issue" test |
| AC8, AC9 | "unlinking…" test |
| AC10 | "More…" test, plus the summary check in the AC1 test |
| AC11 | Unit placeholder test. Repo forms still use `a.placeholder` unchanged. |
| AC12 | The existing tests that untick Spec first go straight to the plan. |
| AC13 | The whole of `npm run e2e` passes. |

- Accessibility: the axe test passes with the dialog's new elements.

## Risks and open questions
- Esc inside the add-repo field or the issue list relies on `preventDefault()` on keydown to keep the `<dialog>` from closing. The e2e tests check this; if a browser ignores it, also handle the dialog's `cancel` event.
- At the reviewer's choice, `.github/ISSUE_TEMPLATE/*.yml` get the same neutral placeholders. This overrides the spec's non-goal about that folder, so that the files stay identical.
- AC2, AC5 and AC6 are checked by hand: the e2e fixtures have one GitHub repo with one issue and no network clone.
- The checkCommand leaves out `npm run e2e` (it needs a Playwright browser and bubblewrap); it must pass in CI before merge.

## Plan check: handed to you

Not as is. The plan rewrites the placeholders in `.github/ISSUE_TEMPLATE/feature.yml` and `bug.yml`, and the spec's non-goals rule that out. It also leaves AC2, AC5 and AC6 to manual checks only. The rest of the dialog work matches the code (repos.js, issues.js, models.js, forms.js, index.html) and is well covered by the new e2e tests.

- ✓ **AC1**: Steps 1, 2, 4 and 5 change the layout: the add field is hidden, the issue select becomes a link, the issue row sits above #pick, "More" replaces the model summary and is closed on open. The new e2e test "the dialog asks only what it needs" checks the hidden and visible elements, that "More" is closed with that text, and the top-to-bottom order.
- ✗ **AC2**: Steps 3 and 1 build "Add a repo…" and the clone flow, but AC2 is checked only by hand ("the e2e server can't clone"). No automated test covers a successful add: the new repo selected, its forms loaded, and still selected after reopening the dialog. The Add a repo… test only checks that the entry exists and the field gets focus.
- ✓ **AC3**: Step 3 adds the capture-phase listener that stops the change event and restores `current`, plus closeAdd for Cancel and Esc. The e2e test "Add a repo…: Cancel and Esc…" checks that the menu shows demo again and the dialog stays visible.
- ✓ **AC4**: Step 3: on error the clone handler calls report, the field keeps its text, and `finally` re-enables the buttons. The e2e test fills "not a repo!", accepts the alert, and checks that the value stays and Add is enabled.
- ✗ **AC5**: Step 3 changes the hint text and keeps "No repositories yet" with the Add entry after it, but this is only checked by hand. No test runs with zero repositories.
- ✗ **AC6**: Step 4 hides the row when there is no `github` and disables the link as "No open issues" when the list is empty. Both cases are only checked by hand; no unit or e2e test exercises a non-GitHub repo or an empty issue list.
- ✓ **AC7**: Step 4 adds the link, the picker and the chip, and keeps the prefill event. The changed e2e test "from an issue…" clicks the link, picks #5, expects the chip "From #5 Fix: add() subtracts", and checks that issue "5" is sent and the existing gh comment calls happen.
- ✓ **AC8**: Step 4: unlink() clears the hidden issue input, and the repo-change and #pick listeners call it. The e2e test "unlinking an issue…" checks ✕, that the text stays, that choosing a new form unlinks, and that the POST has no issue. Changing the repo is not tested (the fixture has only one repo), but the code handles it.
- ✓ **AC9**: Step 4: the Escape keydown on the list calls preventDefault and stopPropagation. The e2e "unlinking" test presses Escape and checks that the list is hidden, the dialog visible and the link visible.
- ✓ **AC10**: Steps 1, 2 and 5 rename the summary to "More", remove the summary rewrite and close it on open. The e2e test "More: the models you choose go with the ticket" changes the spec tier, checks it in the POST body, and checks that "More" is closed with that text after reopening.
- ✓ **AC11**: Step 8 neutralizes templates/intent/feature.yml and bug.yml. The new unit test in issues.test.ts checks that they don't match /subtract|add\(/i. Repo forms keep a.placeholder unchanged.
- ✓ **AC12**: Nothing changes in the Spec first path. The existing e2e test "Bug form without the spec…" covers it.
- ✓ **AC13**: Step 10 updates lab.spec.ts and step 11 says screenshots.spec.ts still works. npm run e2e is to be run in CI, because it isn't in the check command.

### Problems

- Step 8 edits `.github/ISSUE_TEMPLATE/feature.yml` and `bug.yml`, and the risks section admits this overrides a non-goal ("Rewording the lab repo's own GitHub issue templates (.github/ISSUE_TEMPLATE)"). The plan can't override the spec. Leave the .github files as they are and change the equality test in test/features/issues/issues.test.ts:62 to cover only the change the spec requires. For example, compare the two files with placeholder lines ignored, so the structure check stays and only the required divergence is allowed.
- AC2 (successful add, the repo selected and remembered after reopening), AC5 (no repos) and AC6 (non-GitHub repo / no open issues) are only checked by hand, so nothing in the build would fail if they broke. AC6 could be tested, for example with a second local repo without a GitHub origin in test/e2e/serve.ts, or by stubbing /api/issues with page.route. AC5 could be tested by stubbing /api/repos with page.route.
- The check command `npm run check && npm test` doesn't run the e2e suite. Most dialog criteria (AC1, AC3, AC4, AC7–AC10, AC13) are proven only by Playwright tests, so the build's own check proves only AC11.
